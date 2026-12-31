// Sheeries that come by themselves (knowledge/world/creatures/sheerie.md): always one near each destination that a player is about, and by
// night a few that drift anywhere in the bog. Every number: data/faetouched/sheerie.json. Where one leads to: Instinct's tree.
//   - the one of a destination carries that building's place in its own data (sheerie_of), and is saved with the land like any creature. So no
//     list can come to disagree with the world: whether it is there is asked of the world, and only where all of its land is loaded
//   - a drifting one carries sheerie_drifts. startup_scripts/faetouched_sheerie.js takes it away by day, or once nobody is near
//   - each player has one row of chunks looked over every five ticks. It reads what a chunk says of its buildings, and never loads land
// Nothing comes while the game rule doMobSpawning is off.

var SheerieAppears = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/sheerie.json'))) || { appears: false }
var SHEERIE = 'faetouched:sheerie'
var SHEERIE_OF = 'sheerie_of', SHEERIE_DRIFTS = 'sheerie_drifts'
var SHEERIE_FINDS = 'faetouched:sheerie_finds', SHEERIE_BOGS = 'faetouched:sheerie_bogs'
var SHEERIE_LOOKS = 5       // ticks between two rows of chunks for one player
var SHEERIE_LAND = 4        // chunks round a building that hold its Sheerie, unless it is leading somebody
var SHEERIE_APART = 96      // blocks round a building within which its Sheerie is, even then
var SheerieChunkPos = Java.loadClass('net.minecraft.world.level.ChunkPos')
var SheerieBlockPos = Java.loadClass('net.minecraft.core.BlockPos')
var SheerieHeights = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
var SheerieRegistries = Java.loadClass('net.minecraft.core.registries.Registries')
var SheerieAABB = Java.loadClass('net.minecraft.world.phys.AABB')
var SheerieMob = Java.loadClass('net.minecraft.world.entity.Mob')
var SheerieRules = Java.loadClass('net.minecraft.world.level.GameRules')
var sheerieFinds = null     // kinds of building in the tag, by ID; read anew after each /reload
var sheerieSeen = {}        // by building: its Sheerie was there once since the server started
var sheerieGone = {}        // by building: the tick at which it was first missed

function sheerieTagged(holder, tag) {
  return holder.tags().anyMatch(function (key) { return String(key.location()) == tag })
}

function sheerieIsBog(level, x, y, z) { return sheerieTagged(level.getBiome(new SheerieBlockPos(x, y, z)), SHEERIE_BOGS) }

// The lowest free block over ground and water, or null where the land is not loaded.
function sheerieSurface(level, x, z) {
  if (level.getChunkSource().getChunkNow(x >> 4, z >> 4) == null) return null
  return Number(level.getHeight(SheerieHeights.MOTION_BLOCKING_NO_LEAVES, x, z))
}

// Every Sheerie in a square of so many blocks to each side, from the bottom of the world to its top.
function sheeriesRound(level, x, z, reach) {
  var list = level.getEntitiesOfClass(SheerieMob, new SheerieAABB(x - reach, -512, z - reach, x + reach, 1024, z + reach)), found = []
  for (var i = 0; i < list.size(); i++) {
    var mob = list.get(i)
    if (String(mob.getType()) == SHEERIE && mob.isAlive()) found.push(mob) // kubejs-lint-ignore getType: KubeJS's own, the ID string
  }
  return found
}

// Puts one down two blocks over the surface, or gives null where there is no room. It begins dark, and comes out by itself at night.
function sheeriePut(level, x, z, key, value) {
  var y = sheerieSurface(level, x, z)
  if (y == null) return null
  var mob = level.createEntity(SHEERIE)
  mob.setPosition(x + 0.5, y + 2, z + 0.5)
  if (!level.noCollision(mob, mob.getBoundingBox())) return null
  mob.persistentData.putString(key, value)
  return level.addFreshEntity(mob) ? mob : null
}

// The building's own box, if its Sheerie can lead there: on the list, not too deep, and in a bog where its kind says so.
function sheerieDestination(level, start) {
  var rules = SheerieAppears.destinations
  if (!start.isValid()) return null
  var id = String(level.registryAccess().registryOrThrow(SheerieRegistries.STRUCTURE).getKey(start.getStructure()))
  if (sheerieFinds[id] == null) return null
  var box = start.getBoundingBox()
  var b = { x0: Number(box.minX()), x1: Number(box.maxX()) + 1, z0: Number(box.minZ()), z1: Number(box.maxZ()) + 1 }
  b.x = Math.floor((b.x0 + b.x1) / 2)
  b.z = Math.floor((b.z0 + b.z1) / 2)
  var top = sheerieSurface(level, b.x, b.z)
  if (top == null || top - 1 - Number(box.maxY()) > rules.deep) return null
  if (rules.only_in_a_bog.indexOf(id) >= 0 && !sheerieIsBog(level, b.x, top, b.z)) return null
  b.key = b.x + ' ' + Number(box.minY()) + ' ' + b.z
  return b
}

// Sees to it that this building has its Sheerie, and only one.
function sheerieSeesTo(level, b, tick) {
  var rules = SheerieAppears.destinations, name = level.getDimension() + ' ' + b.key
  var there = sheeriesRound(level, b.x, b.z, SHEERIE_APART).filter(function (mob) { return String(mob.persistentData.getString(SHEERIE_OF)) == b.key })
  if (there.length > 0) {
    // a second one: its land was not loaded when the first was missed
    for (var i = 1; i < there.length; i++) there[i].discard()
    sheerieSeen[name] = true
    delete sheerieGone[name]
    return
  }
  // while any of its land is away it may be there
  for (var cx = (b.x >> 4) - SHEERIE_LAND; cx <= (b.x >> 4) + SHEERIE_LAND; cx++) {
    for (var cz = (b.z >> 4) - SHEERIE_LAND; cz <= (b.z >> 4) + SHEERIE_LAND; cz++) if (!level.areEntitiesLoaded(SheerieChunkPos.asLong(cx, cz))) return
  }
  if (sheerieSeen[name]) {
    if (sheerieGone[name] == null) sheerieGone[name] = tick
    if (tick - sheerieGone[name] < rules.next_after) return
  }
  for (var n = 0; n < 12; n++) {
    var turn = Math.random() * Math.PI * 2, far = rules.nearest + Math.random() * (rules.farthest - rules.nearest)
    // so far from the side of the building, not from its middle
    var x = Math.floor(b.x + Math.cos(turn) * ((b.x1 - b.x0) / 2 + far)), z = Math.floor(b.z + Math.sin(turn) * ((b.z1 - b.z0) / 2 + far))
    var dx = Math.max(b.x0 - x, 0, x - b.x1), dz = Math.max(b.z0 - z, 0, z - b.z1), off = Math.sqrt(dx * dx + dz * dz)
    if (off < rules.nearest || off > rules.farthest) continue
    var mob = sheeriePut(level, x, z, SHEERIE_OF, b.key)
    if (mob == null) continue
    global.leshyMind().tell(mob, 'belongs', true)
    sheerieSeen[name] = true
    delete sheerieGone[name]
    return
  }
}

// One row of the chunks round a player: every building in it is seen to.
function sheerieLooks(level, player, row, reach, tick) {
  var cx = Math.floor(Number(player.getX())) >> 4, cz = (Math.floor(Number(player.getZ())) >> 4) + row
  for (var x = cx - reach; x <= cx + reach; x++) {
    var chunk = level.getChunkSource().getChunkNow(x, cz)
    if (chunk == null) continue
    var starts = chunk.getAllStarts()
    if (starts.isEmpty()) continue
    var it = starts.values().iterator()
    while (it.hasNext()) {
      var b = sheerieDestination(level, it.next())
      if (b != null) sheerieSeesTo(level, b, tick)
    }
  }
}

// One try to have one more drift about a player.
function sheerieDrifts(level, player) {
  var rules = SheerieAppears.drifting, px = Number(player.getX()), pz = Number(player.getZ())
  if (level.isDay() || sheeriesRound(level, px, pz, rules.farthest + 16).length >= rules.most) return
  var turn = Math.random() * Math.PI * 2, far = rules.nearest + Math.random() * (rules.farthest - rules.nearest)
  var x = Math.floor(px + Math.cos(turn) * far), z = Math.floor(pz + Math.sin(turn) * far), y = sheerieSurface(level, x, z)
  if (y != null && sheerieIsBog(level, x, y, z)) sheeriePut(level, x, z, SHEERIE_DRIFTS, 'yes')
}

ServerEvents.tick(function (event) {
  if (!SheerieAppears.appears || global.leshyMind() == null) return
  // a fault would come again every tick: say it once, and let none come until the next /reload
  try { sheerieTick(event.server) } catch (err) {
    SheerieAppears.appears = false
    console.error('Sheeries come no more until /reload: ' + err)
  }
})

function sheerieTick(server) {
  var tick = Number(server.getTickCount()), players = server.getPlayerList().getPlayers()
  for (var i = 0; i < players.size(); i++) {
    var at = tick + i * 7 // not all players in one tick
    var looks = at % SHEERIE_LOOKS == 0, drifts = at % SheerieAppears.drifting.every == 1
    if (!looks && !drifts) continue
    var player = players.get(i), level = player.serverLevel()
    if (!server.getGameRules().getBoolean(SheerieRules.RULE_DOMOBSPAWNING)) return
    if (sheerieFinds == null) {
      sheerieFinds = {}
      level.registryAccess().registryOrThrow(SheerieRegistries.STRUCTURE).holders().toList().forEach(function (h) {
        if (sheerieTagged(h, SHEERIE_FINDS)) sheerieFinds[String(h.unwrapKey().get().location())] = true
      })
    }
    if (looks) {
      var reach = Math.ceil(SheerieAppears.destinations.player_within / 16)
      sheerieLooks(level, player, (at / SHEERIE_LOOKS) % (2 * reach + 1) - reach, reach, tick)
    }
    if (drifts) sheerieDrifts(level, player)
  }
}

ServerEvents.loaded(function (event) {
  // another world, in the same game
  sheerieSeen = {}
  sheerieGone = {}
  sheerieFinds = null
})
