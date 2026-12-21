// Cantrip's play stop in the test world (B-212; suite/cantrip/docs/api-sketch-0.4.md, section 10):
//   /cantrip test pens          builds four pens, puts you on the lane above them in survival, and keeps them stocked
//   /cantrip test pens again    the pens filled anew
//   /cantrip test pens clear    the creatures gone, your game mode back
//   /cantrip test staff 1|2     a ready staff in your hand: attuned, full
//   /cantrip test station       a workstation on the lane with both ready staves in it, raw gems, the curios and the spellbook for you,
//                               and every cut known but S6 (B-220)
// Only in a world made as "Faetouched Test"; elsewhere each says so and does nothing.
//
// The pens stand in a row along x, 9 by 9 inside, walls of solid stone 3 high, a block of space between two. The lane runs
// along them at the height of the wall tops, so you cast down into them and nothing stands in a spell's way (iron bars would:
// they collide, and a spell's ray stops at what collides). Drop into a pen to strike by hand; the ladder leads back up.
//
// Commands and ticks may run in different copies of this script, so what they share is in server.persistentData.

var CpNumber = Java.loadClass('com.mojang.brigadier.arguments.IntegerArgumentType')
var CP_LAB = 'faetouched:testlab'
var CP_X = 0
var CP_Y = -60                 // the level you stand on inside a pen
var CP_Z = 1024                // far from the test plots and the showcase
var CP_PITCH = 12              // a pen's 9 inside, its two walls and the space after it
var CP_KEY = 'faetouched_cantrip_pens'
var CP_REFILL = 100            // ticks an emptied pen stays empty
var CP_PENS = [
  { id: 'faetouched:cantrip_e1', count: 1, says: 'E1, quick' },
  { id: 'faetouched:cantrip_e2', count: 1, says: 'E2, heavy' },
  { id: 'faetouched:cantrip_e3', count: 6, says: 'E3, a swarm' },
  { id: 'faetouched:cantrip_e4', count: 1, says: 'E4, large' }
]
var CP_STAVES = {
  '1': { frame: 'faetouched:f1', wood: 'faetouched:w1', enchantment: 'faetouched:n1',
    faces: [['faetouched:s1', 'faetouched:l1'], ['faetouched:s2', 'faetouched:l4'], ['faetouched:s3', 'faetouched:l2'], ['faetouched:s4', 'faetouched:l6']] },
  '2': { frame: 'faetouched:f2', wood: 'faetouched:w2', enchantment: 'faetouched:n1',
    faces: [['faetouched:s1', 'faetouched:l5'], ['faetouched:s2', 'faetouched:l3'], ['faetouched:s3', 'faetouched:l1'], ['faetouched:s5', 'faetouched:l1']] }
}

function cpTell(player, text) { player.tell(Text.joinSep(Text.empty(), [Text.of('[Cantrip] ').gold(), Text.of(text).white()])) }

function cpState(server) { return server.persistentData.getCompound(CP_KEY) }

function cpSave(server, tag) { server.persistentData.put(CP_KEY, tag) }

// A pen's corner inside, its lowest x and z.
function cpCorner(i) { return { x: CP_X + 1 + i * CP_PITCH, z: CP_Z + 1 } }

function cpChunks(server, add) {
  var last = CP_X + CP_PENS.length * CP_PITCH + 4
  twCmd(server, CP_LAB, 'forceload ' + (add ? 'add ' : 'remove ') + (CP_X - 8) + ' ' + (CP_Z - 8) + ' ' + last + ' ' + (CP_Z + 14))
}

function cpBuild(server) {
  var cmd = function (c) { twCmd(server, CP_LAB, c) }
  var x2 = CP_X + CP_PENS.length * CP_PITCH + 3
  var box = function (x, y, z, X, Y, Z, block) { cmd('fill ' + [x, y, z, X, Y, Z].join(' ') + ' ' + block) }
  // The ladders first: one whose wall goes before it would break and drop.
  CP_PENS.forEach(function (pen, i) { var l = cpCorner(i); box(l.x, CP_Y, l.z, l.x, CP_Y + 2, l.z, 'minecraft:air') })
  box(CP_X - 4, CP_Y, CP_Z - 6, x2, CP_Y + 8, CP_Z + 12, 'minecraft:air')
  box(CP_X - 4, CP_Y - 1, CP_Z - 6, x2, CP_Y - 1, CP_Z + 12, 'minecraft:smooth_stone')
  box(CP_X - 4, CP_Y, CP_Z - 5, x2, CP_Y + 2, CP_Z - 1, 'minecraft:smooth_stone')     // the lane, as high as the walls
  CP_PENS.forEach(function (pen, i) {
    var c = cpCorner(i)
    box(c.x - 1, CP_Y, c.z - 1, c.x + 9, CP_Y + 2, c.z + 9, 'minecraft:stone_bricks')
    box(c.x, CP_Y, c.z, c.x + 8, CP_Y + 2, c.z + 8, 'minecraft:air')
    box(c.x, CP_Y, c.z, c.x, CP_Y + 2, c.z, 'minecraft:ladder[facing=south]')
    cmd('setblock ' + (c.x + 4) + ' ' + (CP_Y + 2) + ' ' + (c.z - 2) + ' minecraft:sea_lantern')
  })
}

// Everything alive in a pen that this script put there.
function cpAlive(level, i) {
  var c = cpCorner(i)
  var all = level.getEntitiesWithin(AABB.of(c.x - 1, CP_Y - 1, c.z - 1, c.x + 10, CP_Y + 8, c.z + 10))
  var out = []
  for (var k = 0; k < all.size(); k++) {
    var e = all.get(k)
    if (e.isAlive() && e.getTags().contains('cantrip_pen')) out.push(e)
  }
  return out
}

function cpFill(server, level, i) {
  cpAlive(level, i).forEach(function (e) { e.discard() })
  var c = cpCorner(i)
  var pen = CP_PENS[i]
  for (var n = 0; n < pen.count; n++) {
    var x = c.x + 4.5 + (pen.count == 1 ? 0 : (n % 3 - 1) * 2)
    var z = c.z + 4.5 + (pen.count == 1 ? 0 : (n < 3 ? -1 : 1) * 1.5)
    twCmd(server, CP_LAB, 'summon ' + pen.id + ' ' + x + ' ' + CP_Y + ' ' + z + ' {Tags:["cantrip_pen"],PersistenceRequired:1b}')
  }
  if (pen.id != 'faetouched:cantrip_e2') return
  // The game's golem walks about every twelve seconds: this one strolls every second or so, so that a root shows.
  var Stroll = Java.loadClass('net.minecraft.world.entity.ai.goal.RandomStrollGoal')
  cpAlive(level, i).forEach(function (e) { e.goalSelector.addGoal(4, new Stroll(e, 0.6, 20)) })
}

function cpClear(server) {
  var level = twLevel(server, CP_LAB)
  if (level != null) CP_PENS.forEach(function (pen, i) { cpAlive(level, i).forEach(function (e) { e.discard() }) })
}

function cpPlayer(ctx) {
  if (twLevel(ctx.source.getServer(), CP_LAB) == null) {
    ctx.source.sendFailure(Text.of('Cantrip: only in a world made as "Faetouched Test"'))
    return null
  }
  return ctx.source.getPlayerOrException()
}

// For the golem's break by hand: one is given where he has none.
function cpHasSword(player) {
  var inv = player.getInventory()
  for (var i = 0; i < inv.getContainerSize(); i++) if (twItemId(inv.getItem(i)) == 'minecraft:iron_sword') return true
  return false
}

function cpPens(ctx, what) {
  var player = cpPlayer(ctx)
  if (player == null) return 0
  var server = ctx.source.getServer()
  var name = String(player.getGameProfile().getName())
  var state = cpState(server)
  if (what == 'clear') {
    cpClear(server)
    if (state.contains('mode')) twCmd(server, CP_LAB, 'gamemode ' + state.getString('mode') + ' ' + name)
    cpSave(server, new TwCompoundTag())
    cpChunks(server, false)
    cpTell(player, 'The pens are empty, and they stay so until /cantrip test pens.')
    return 1
  }
  if (what == 'again' && !state.contains('on')) {
    ctx.source.sendFailure(Text.of('Cantrip: the pens are not up: /cantrip test pens'))
    return 0
  }
  if (!state.contains('mode')) state.putString('mode', String(player.gameMode.getGameModeForPlayer().getName()))
  state.putString('player', name)
  state.putInt('fill', twTick(server) + 20)            // the tick handler fills them, once the chunks are there
  state.putInt('on', 1)
  cpSave(server, state)
  cpChunks(server, true)
  if (what != 'again') {
    twCmd(server, CP_LAB, 'gamemode survival ' + name)
    cpBuild(server)
    if (!cpHasSword(player)) player.give(Item.of('minecraft:iron_sword'))
    twTeleport(server, name, { dim: CP_LAB, x: CP_X + 17.5, y: CP_Y + 3, z: CP_Z - 1.5, look: ' 0 35' })
    cpTell(player, 'Four pens along the lane: ' + CP_PENS.map(function (p) { return p.says }).join('; ') + '. An emptied one fills again after 5 seconds, and your staff every 10.')
  }
  return 1
}

// A staff made by Cantrip's own commands, as the player would type them.
function cpStaff(ctx, which) {
  var player = cpPlayer(ctx)
  if (player == null) return 0
  var server = ctx.source.getServer()
  var inv = player.getInventory()
  var slot = -1
  var free = function (i) { var s = inv.getItem(i); return s.isEmpty() || twItemId(s) == 'faetouched:cantrip_staff' }
  if (free(inv.selected)) slot = inv.selected
  for (var i = 0; i < 9 && slot < 0; i++) if (inv.getItem(i).isEmpty()) slot = i
  if (slot < 0) {
    ctx.source.sendFailure(Text.of('Cantrip: no free place on your hotbar'))
    return 0
  }
  if (slot != inv.selected) {
    inv.selected = slot
    player.connection.send(new (Java.loadClass('net.minecraft.network.protocol.game.ClientboundSetCarriedItemPacket'))(slot))
  }
  inv.setItem(slot, Item.of('faetouched:cantrip_staff'))
  var made = CP_STAVES[which]
  var name = String(player.getGameProfile().getName())
  var say = function (c) { server.runCommandSilent('execute as ' + name + ' at @s run cantrip ' + c) }
  say('set frame ' + made.frame)
  say('set wood ' + made.wood)
  say('set enchantment ' + made.enchantment)
  made.faces.forEach(function (f, n) {
    say('set gem ' + (n + 1) + ' ' + f[0])
    say('set glyph ' + (n + 1) + ' ' + f[1])
  })
  say('attune')
  say('charges full')
  cpTell(player, 'Staff ' + which + ' is in your hand, yours and full.')
  return 1
}

// The station of the second play stop: its two staves are made by the same commands as the ones in hand. A command run inside a
// command is done only once that one has ended, so what needs the one before comes a few ticks later (C2 found it: the staves were
// taken before they were made).
function cpStation(ctx) {
  var player = cpPlayer(ctx)
  if (player == null) return 0
  var server = ctx.source.getServer()
  var name = String(player.getGameProfile().getName())
  if (!cpState(server).contains('on') && cpPens(ctx, 'up') == 0) return 0
  var x = CP_X + 20, y = CP_Y + 3, z = CP_Z - 4
  twCmd(server, CP_LAB, 'setblock ' + x + ' ' + y + ' ' + z + ' faetouched:cantrip_workstation')
  var station = null
  // The staff just made goes from the hand into the station.
  var take = function (place) {
    var inv = player.getInventory()
    station.stacks().setItem(place, inv.getItem(inv.selected))
    inv.setItem(inv.selected, Item.of('minecraft:air'))
  }
  server.scheduleInTicks(2, function () {
    station = twLevel(server, CP_LAB).getBlockEntity(new (Java.loadClass('net.minecraft.core.BlockPos'))(x, y, z))
    if (station == null) { cpTell(player, 'No workstation could be put there: this needs Cantrip 0.5.0.'); return }
    if (cpStaff(ctx, '2') == 0) station = null
  })
  server.scheduleInTicks(4, function () {
    if (station == null) return
    take(1)
    if (cpStaff(ctx, '1') == 0) station = null
  })
  server.scheduleInTicks(6, function () {
    if (station == null) return
    take(0)
    server.runCommandSilent('execute as ' + name + ' at @s run cantrip learn all')
    server.runCommandSilent('execute as ' + name + ' at @s run cantrip forget faetouched:s6')
    ;['faetouched:cantrip_raw_j1', 'faetouched:cantrip_raw_j2', 'faetouched:cantrip_raw_j3', 'faetouched:cantrip_raw_j4', 'faetouched:cantrip_raw_j5'].forEach(function (i) { player.give(Item.of(i, 8)) })
    ;['faetouched:cantrip_spellbook', 'faetouched:cantrip_o1', 'faetouched:cantrip_o2', 'faetouched:cantrip_o3', 'faetouched:cantrip_r1', 'faetouched:cantrip_r2', 'faetouched:cantrip_r3', 'faetouched:cantrip_r4'].forEach(function (i) { player.give(Item.of(i)) })
    twTeleport(server, name, { dim: CP_LAB, x: x + 0.5, y: y, z: z + 2.5, look: ' 180 35' })
    cpTell(player, 'The workstation is in front of you, with both staves in it. The raw gems, the curios and the spellbook are in your bag.')
  })
  return 1
}

ServerEvents.commandRegistry(function (event) {
  if (!Platform.isLoaded('cantrip')) return
  event.register(TwCommands.literal('cantrip').then(TwCommands.literal('test')
    .requires(function (src) { return src.hasPermission(2) })
    .then(TwCommands.literal('pens').executes(function (ctx) { return cpPens(ctx, 'up') })
      .then(TwCommands.literal('again').executes(function (ctx) { return cpPens(ctx, 'again') }))
      .then(TwCommands.literal('clear').executes(function (ctx) { return cpPens(ctx, 'clear') })))
    .then(TwCommands.literal('station').executes(function (ctx) { return cpStation(ctx) }))
    .then(TwCommands.literal('staff')
      .then(TwCommands.argument('which', CpNumber.integer(1, 2)).executes(function (ctx) { return cpStaff(ctx, String(CpNumber.getInteger(ctx, 'which'))) })))))
})

ServerEvents.tick(function (event) {
  var server = event.server
  var now = twTick(server)
  if (now % 10 != 0) return
  var state = cpState(server)
  if (!state.contains('on') || state.getInt('at') == now) return
  state.putInt('at', now)
  var level = twLevel(server, CP_LAB)
  if (level == null) return
  if (state.getInt('fill') > now + 1000) state.putInt('fill', now)                         // a tick of an earlier start of the server
  if (state.getInt('fill') > 0) {
    if (now >= state.getInt('fill')) {
      CP_PENS.forEach(function (pen, i) {
        cpFill(server, level, i)
        state.putInt('empty' + i, 0)
      })
      state.putInt('fill', 0)
    }
  } else {
    CP_PENS.forEach(function (pen, i) {
      if (cpAlive(level, i).length > 0) state.putInt('empty' + i, 0)
      else if (state.getInt('empty' + i) == 0 || state.getInt('empty' + i) > now) state.putInt('empty' + i, now)
      else if (now - state.getInt('empty' + i) >= CP_REFILL) {
        cpFill(server, level, i)
        state.putInt('empty' + i, 0)
      }
    })
  }
  // His staff is kept full while he is here.
  if (now % 200 == 0) server.runCommandSilent('execute as ' + state.getString('player') + ' at @s if dimension ' + CP_LAB + ' run cantrip charges full')
  cpSave(server, state)
})
