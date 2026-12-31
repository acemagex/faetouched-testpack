// Wards (issue 27; the block and the tokens: startup_scripts/faetouched_wards.js; the page: knowledge/world/creatures/wards.md).
//
// A ward keeps the kinds imprinted on it from spawning naturally in a column round it, from the bottom of the world to its
// top, for everybody. Spawners, eggs, commands and all else still work. The radius and the tokens are in
// kubejs/data/faetouched/wards.json.
//
// Where it is kept:
//   - a ward's imprints: in its block entity (the names of its tokens, joined by commas). That is what counts;
//   - the list of all imprinted wards: server.persistentData, one text for each dimension, "x y z undead,spiders;x y z ...".
//     It is there so that a spawn needs no block entity but the one that refuses it. A ward compares its line with its
//     imprints on its first tick after loading and every 5 seconds, so one that a machine or a command put there is listed
//     as well. One whose block is gone leaves the list when it would refuse a spawn, or when a player is in its reach;
//   - an index of the list by squares of the map: in this script, made anew when the list has changed. KubeJS can load
//     server scripts twice, and the copies share no variables, so the count of changes lies in global.
// A ward counts only while its chunk is loaded. Nothing here ever loads one.

var WARD = 'faetouched:ward'
var WARD_TOKEN = WARD + '_token_'          // and the token's name in the file: its item
var WARD_LIST = 'faetouched_wards/'        // in server.persistentData, and the dimension
var WARD_IMPRINTS = 'faetouched_imprints'  // in the block entity's data
var WARD_IN = 'faetouched_in_ward'         // in a player's persistentData: what is kept away where they are
var WARD_LOOK = 20                         // ticks from one look at where the players are to the next
var WARD_HELD = 6                          // a click this many ticks after the last one is the button held down (it repeats every 4)
var WARD_KINDS_FOR = 1200                  // ticks after which the tags are read anew: a /reload can change them after this script was loaded

var WardFile = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/wards.json'))) || { radius: 0, tokens: {} }
var WARD_RADIUS = Number(WardFile.radius)
var WARD_TOKENS = WardFile.tokens
// The index's squares are as wide as a ward's area, so that each ward lies in four at most, whatever the radius is.
var WARD_SQUARE = Math.max(16, 2 * WARD_RADIUS)

var WardTypes = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE
var WardRegistries = Java.loadClass('net.minecraft.core.registries.Registries')
var WardTagKey = Java.loadClass('net.minecraft.tags.TagKey')
var WardId = Java.loadClass('net.minecraft.resources.ResourceLocation')

function wardTime(level) { return Number(level.getLevelData().getGameTime()) }

// --- Which creatures a token stands for ---

var WARD_KINDS = {}, WARD_KINDS_AT = 0
function wardKinds(token, now) {
  if (Math.abs(now - WARD_KINDS_AT) > WARD_KINDS_FOR) { WARD_KINDS = {}; WARD_KINDS_AT = now }
  var known = WARD_KINDS[token]
  if (known != null) return known
  known = {}
  var told = WARD_TOKENS[token]
  // a token that has left the file stays on its wards and stands for nothing
  if (told != null) told.kinds.forEach(function (kind) {
    if (kind.charAt(0) != '#') { known[kind] = true; return }
    WardTypes.getTagOrEmpty(WardTagKey.create(WardRegistries.ENTITY_TYPE, WardId.parse(kind.substring(1)))).forEach(function (one) {
      known[String(one.getRegisteredName())] = true
    })
  })
  WARD_KINDS[token] = known
  return known
}
function wardNames(tokens) {
  return tokens.map(function (one) { return WARD_TOKENS[one] == null ? one : WARD_TOKENS[one].name }).join(', ')
}

// --- The list and its index ---

var WARD_INDEX = {} // by dimension: { mark, count, at: { 'x y z': ward }, squares: { 'x,z': [ward] } }; a ward: { x, y, z, tokens }

function wardIndex(level) {
  var dim = String(level.getDimension()), mark = String(global.faetouchedWards.get(dim)), index = WARD_INDEX[dim]
  if (index != null && index.mark == mark) return index
  index = { mark: mark, count: 0, at: {}, squares: {} }
  var text = String(level.server.persistentData.getString(WARD_LIST + dim))
  if (text != '') text.split(';').forEach(function (line) {
    var w = line.split(' '), ward = { x: Number(w[0]), y: Number(w[1]), z: Number(w[2]), tokens: w[3].split(',') }
    index.at[w[0] + ' ' + w[1] + ' ' + w[2]] = ward
    index.count++
    for (var sx = Math.floor((ward.x + 0.5 - WARD_RADIUS) / WARD_SQUARE); sx <= Math.floor((ward.x + 0.5 + WARD_RADIUS) / WARD_SQUARE); sx++) {
      for (var sz = Math.floor((ward.z + 0.5 - WARD_RADIUS) / WARD_SQUARE); sz <= Math.floor((ward.z + 0.5 + WARD_RADIUS) / WARD_SQUARE); sz++) {
        if (index.squares[sx + ',' + sz] == null) index.squares[sx + ',' + sz] = []
        index.squares[sx + ',' + sz].push(ward)
      }
    }
  })
  WARD_INDEX[dim] = index
  return index
}

// Puts a ward on the list with these imprints, or takes it off when it has none.
function wardList(level, x, y, z, tokens) {
  var at = wardIndex(level).at, place = x + ' ' + y + ' ' + z, had = at[place]
  if ((had == null ? '' : had.tokens.join(',')) == tokens.join(',')) return
  if (tokens.length) at[place] = { x: x, y: y, z: z, tokens: tokens }
  else delete at[place]
  var dim = String(level.getDimension()), saved = level.server.persistentData
  var text = Object.keys(at).map(function (key) { return key + ' ' + at[key].tokens.join(',') }).join(';')
  if (text == '') saved.remove(WARD_LIST + dim)
  else saved.putString(WARD_LIST + dim, text)
  var count = String(Number(global.faetouchedWards.get('changes') || 0) + 1)
  global.faetouchedWards.put('changes', count)
  global.faetouchedWards.put(dim, count)
}

// Whether a listed ward counts now: its chunk is loaded and its block is there. One that is gone (a drill, an explosion or
// a command tells no script) leaves the list.
function wardStands(level, ward) {
  if (level.getChunkSource().getChunkNow(ward.x >> 4, ward.z >> 4) == null) return false
  if (String(level.getBlock(ward.x, ward.y, ward.z).id) == WARD) return true
  wardList(level, ward.x, ward.y, ward.z, [])
  return false
}

// The listed wards whose column holds this place, whether they count now or not.
function wardsOver(level, x, z) {
  var index = wardIndex(level)
  if (index.count == 0) return []
  var here = index.squares[Math.floor(x / WARD_SQUARE) + ',' + Math.floor(z / WARD_SQUARE)]
  if (here == null) return []
  return here.filter(function (ward) {
    var dx = x - ward.x - 0.5, dz = z - ward.z - 0.5
    return dx * dx + dz * dz <= WARD_RADIUS * WARD_RADIUS
  })
}

// The ward that keeps this kind (an entity type's ID) away from this place, or null. For other scripts too.
function wardAgainst(level, kind, x, z) {
  var over = wardsOver(level, x, z)
  if (over.length == 0) return null
  var now = wardTime(level)
  for (var i = 0; i < over.length; i++) {
    for (var j = 0; j < over[i].tokens.length; j++) {
      if (wardKinds(over[i].tokens[j], now)[kind] === true && wardStands(level, over[i])) return over[i]
    }
  }
  return null
}

// One spider in a hundred is given a skeleton to carry. The game asks about the skeleton first and sets it on the spider all
// the same: refused, it never comes into the world, and the spider waits for it to steer and stands still for good. So those
// refused get off whatever they sit on, at the end of the tick.
var WARD_REFUSED = []
EntityEvents.checkSpawn(function (e) {
  if (String(e.getType()) != 'NATURAL') return
  if (wardAgainst(e.level, String(e.entity.type), e.x, e.z) == null) return
  WARD_REFUSED.push(e.entity)
  e.cancel()
})
ServerEvents.tick(function (e) {
  if (WARD_REFUSED.length == 0) return
  WARD_REFUSED.forEach(function (one) { if (one.isPassenger()) one.stopRiding() })
  WARD_REFUSED = []
})

// Instinct asks here before it puts a creature of its choosing down, but only for one whose guardian file says "wards": true
// (suite/instinct/docs/places.md). An older Instinct has no such question: then only this part is missing.
try {
  Java.loadClass('dev.acemagex.instinct.api.InstinctApi').keepsAway(function (level, type, at) {
    return wardAgainst(level, String(type), at.getX() + 0.5, at.getZ() + 0.5) != null
  })
} catch (err) {
  console.warn('Wards: Instinct is not asking about them: ' + err)
}

// --- The ward's own data ---

function wardImprints(block) {
  var text = String(block.entity.data.getString(WARD_IMPRINTS))
  return text == '' ? [] : text.split(',')
}
function wardListItself(block) {
  wardList(block.level, block.pos.getX(), block.pos.getY(), block.pos.getZ(), wardImprints(block))
}
// Imprints a token, or takes its imprint off. True: it is on now.
function wardImprint(block, token) {
  var tokens = wardImprints(block), i = tokens.indexOf(token)
  if (i < 0) tokens.push(token)
  else tokens.splice(i, 1)
  block.entity.data.putString(WARD_IMPRINTS, tokens.join(','))
  block.entity.save()
  wardListItself(block)
  return i < 0
}

BlockEvents.blockEntityTick(WARD, function (e) { wardListItself(e.block) })
BlockEvents.broken(WARD, function (e) { wardList(e.block.level, e.block.pos.getX(), e.block.pos.getY(), e.block.pos.getZ(), []) })

// --- Clicks: a token imprints or takes its imprint off, anything else tells what the ward keeps away ---

var WARD_CLICK = {} // by player: when they last clicked with a token. A held button's clicks reach the same copy of this script
BlockEvents.rightClicked(WARD, function (e) {
  var player = e.entity
  if (player == null || player.isFake() || String(e.hand) != 'MAIN_HAND' || player.isCrouching()) return
  var id = e.item.isEmpty() ? '' : String(e.item.id)
  var held = id.indexOf(WARD_TOKEN) == 0 ? id.substring(WARD_TOKEN.length) : null
  if (held == null || WARD_TOKENS[held] == null) {
    var has = wardImprints(e.block)
    player.setStatusMessage(Text.of(has.length ? 'This ward keeps away: ' + wardNames(has) : 'This ward has no imprint yet: click it with a token'))
    return
  }
  var who = String(player.getStringUuid()), now = wardTime(player.level), last = WARD_CLICK[who]
  WARD_CLICK[who] = now
  if (last != null && now >= last && now - last < WARD_HELD) return
  var on = wardImprint(e.block, held), all = wardImprints(e.block)
  player.persistentData.putString(WARD_IN, wardAway(player)) // they read it here and now
  player.setStatusMessage(Text.of((on ? 'Imprinted: ' : 'Taken off: ') + WARD_TOKENS[held].name + '. This ward keeps away: ' + (all.length ? wardNames(all) : 'nothing')))
})

// --- The line above the hotbar for whoever comes in or goes out ---

// What wards keep away from where a player is, in the words they read.
function wardAway(player) {
  var level = player.level, tokens = []
  wardsOver(level, player.x, player.z).forEach(function (ward) {
    if (wardStands(level, ward)) ward.tokens.forEach(function (token) { if (tokens.indexOf(token) < 0) tokens.push(token) })
  })
  return wardNames(tokens.sort())
}
ServerEvents.tick(function (e) {
  if (e.server.getTickCount() % WARD_LOOK != 0) return
  e.server.getPlayerList().getPlayers().forEach(function (player) {
    var was = String(player.persistentData.getString(WARD_IN)), away = wardAway(player)
    if (away == was) return
    player.persistentData.putString(WARD_IN, away)
    player.setStatusMessage(away == '' ? Text.gold("You leave the ward's reach") : Text.green('Warded against: ' + away))
  })
})
