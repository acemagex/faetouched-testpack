// Cantrip's play stop in the test world (B-212; suite/cantrip/docs/api-sketch-0.4.md, section 10):
//   /cantrip test pens          builds four pens, puts you on the lane above them in survival, and keeps them stocked
//   /cantrip test pens again    the pens filled anew
//   /cantrip test pens clear    the creatures gone, your game mode back
//   /cantrip test staff 1|2|3   a ready staff in your hand: attuned, full; the third holds the two spells one holds the button for
//   /cantrip test station       a workstation on the lane with both ready staves in it, raw gems, the curios and the spellbook for you,
//                               and every cut known but S6 (B-220)
//   /cantrip test workshop      two staff stands on the lane with a ready staff on each, the first one yours (0.19.0), and a cutting block
//                               with raw gems (0.20.0), an attuning stone (0.21.0) and a reading stand (0.24.0) beside them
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
var CP_ARRIVE = 20             // ticks until you are put on the lane: a chunk sent before its light is worked out stays dark for you
var CP_PENS = [
  { id: 'faetouched:cantrip_e1', count: 1, says: 'E1, quick, and it blinks away from a blow (out of its pen, it is put back)' },
  { id: 'faetouched:cantrip_e2', count: 1, says: 'E2, heavy' },
  { id: 'faetouched:cantrip_e3', count: 6, says: 'E3, a swarm' },
  { id: 'faetouched:cantrip_e4', count: 1, says: 'E4, large, and it turns bolts of fire aside' }
]
var CP_STAVES = {
  '1': { frame: 'faetouched:f1', wood: 'faetouched:w1', enchantment: 'faetouched:n1',
    faces: [['faetouched:s1', 'faetouched:l1'], ['faetouched:s2', 'faetouched:l4'], ['faetouched:s3', 'faetouched:l2'], ['faetouched:s4', 'faetouched:l6']] },
  '2': { frame: 'faetouched:f2', wood: 'faetouched:w2', enchantment: 'faetouched:n1',
    faces: [['faetouched:s1', 'faetouched:l5'], ['faetouched:s2', 'faetouched:l3'], ['faetouched:s3', 'faetouched:l1'], ['faetouched:s5', 'faetouched:l1']] },
  // The two held spells: S7 is wound up, and has every moment of one effect (Cantrip 0.14.0), S8 is a stream. S9 is a zone, which hangs where you
  // look, in the air too (0.15.0); staff 1's S4 is a pool, on the ground. No glyphs.
  '3': { frame: 'faetouched:f1', wood: 'faetouched:w1', enchantment: 'faetouched:n1', faces: [['faetouched:s7'], ['faetouched:s8'], ['faetouched:s9']] }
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

// Everything alive that this script put in a pen, wherever it is now: a blink goes through walls.
function cpAlive(level, i) {
  var all = level.getEntitiesWithin(AABB.of(CP_X - 16, CP_Y - 8, CP_Z - 24, CP_X + CP_PENS.length * CP_PITCH + 16, CP_Y + 24, CP_Z + 28))
  var out = []
  for (var k = 0; k < all.size(); k++) {
    var e = all.get(k)
    if (e.isAlive() && e.getTags().contains('cantrip_pen_' + i)) out.push(e)
  }
  return out
}

// One that has left its pen goes back to the middle of it.
function cpBack(alive, i) {
  var c = cpCorner(i)
  alive.forEach(function (e) {
    if (e.getX() < c.x - 1 || e.getX() > c.x + 10 || e.getZ() < c.z - 1 || e.getZ() > c.z + 10) e.teleportTo(c.x + 4.5, CP_Y, c.z + 4.5)
  })
}

function cpFill(server, level, i) {
  cpAlive(level, i).forEach(function (e) { e.discard() })
  var c = cpCorner(i)
  var pen = CP_PENS[i]
  for (var n = 0; n < pen.count; n++) {
    var x = c.x + 4.5 + (pen.count == 1 ? 0 : (n % 3 - 1) * 2)
    var z = c.z + 4.5 + (pen.count == 1 ? 0 : (n < 3 ? -1 : 1) * 1.5)
    twCmd(server, CP_LAB, 'summon ' + pen.id + ' ' + x + ' ' + CP_Y + ' ' + z + ' {Tags:["cantrip_pen_' + i + '"],PersistenceRequired:1b}')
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
    cpBuild(server)
    if (!cpHasSword(player)) player.give(Item.of('minecraft:iron_sword'))
    server.scheduleInTicks(CP_ARRIVE, function () {
      if (!cpState(server).contains('on')) return           // emptied again meanwhile
      player.resetFallDistance()
      twCmd(server, CP_LAB, 'gamemode survival ' + name)
      twTeleport(server, name, { dim: CP_LAB, x: CP_X + 17.5, y: CP_Y + 3, z: CP_Z - 1.5, look: ' 0 35' })
    })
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
    if (f[1]) say('set glyph ' + (n + 1) + ' ' + f[1])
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
  if (!Item.exists('faetouched:cantrip_workstation')) { cpTell(player, 'The old station is gone. /cantrip test workshop sets up the workshop.'); return 0 }
  var server = ctx.source.getServer()
  var name = String(player.getGameProfile().getName())
  var wait = 0                                              // where the pens come up first, all of it waits until you stand there
  if (!cpState(server).contains('on')) {
    if (cpPens(ctx, 'up') == 0) return 0
    wait = CP_ARRIVE
  }
  var x = CP_X + 20, y = CP_Y + 3, z = CP_Z - 4
  twCmd(server, CP_LAB, 'setblock ' + x + ' ' + y + ' ' + z + ' faetouched:cantrip_workstation')
  var station = null
  // The staff just made goes from the hand into the station.
  var take = function (place) {
    var inv = player.getInventory()
    station.stacks().setItem(place, inv.getItem(inv.selected))
    inv.setItem(inv.selected, Item.of('minecraft:air'))
  }
  server.scheduleInTicks(wait + 2, function () {
    station = twLevel(server, CP_LAB).getBlockEntity(new (Java.loadClass('net.minecraft.core.BlockPos'))(x, y, z))
    if (station == null) { cpTell(player, 'No workstation could be put there: this needs Cantrip 0.5.0.'); return }
    if (cpStaff(ctx, '2') == 0) station = null
  })
  server.scheduleInTicks(wait + 4, function () {
    if (station == null) return
    take(1)
    if (cpStaff(ctx, '1') == 0) station = null
  })
  server.scheduleInTicks(wait + 6, function () {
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

// The workshop: two stands near enough to be compared, and between them a cutting block, near enough to read the staves on both. Staff 1 is made last, so it is the one that is yours. A stand that is there
// already keeps its place and gets the new staff for its old one.
function cpWorkshop(ctx) {
  var player = cpPlayer(ctx)
  if (player == null) return 0
  if (!Item.exists('faetouched:cantrip_staff_stand')) {
    ctx.source.sendFailure(Text.of('Cantrip: the staff stand needs Cantrip 0.19.0'))
    return 0
  }
  var server = ctx.source.getServer()
  var name = String(player.getGameProfile().getName())
  var wait = 0
  if (!cpState(server).contains('on')) {
    if (cpPens(ctx, 'up') == 0) return 0
    wait = CP_ARRIVE
  }
  var y = CP_Y + 3, z = CP_Z - 4
  var xs = [CP_X + 12, CP_X + 8]
  xs.forEach(function (x) { twCmd(server, CP_LAB, 'setblock ' + x + ' ' + y + ' ' + z + ' faetouched:cantrip_staff_stand[facing=south]') })
  var cuts = Item.exists('faetouched:cantrip_cutting_block')
  if (Item.exists('faetouched:cantrip_attuning_stone')) twCmd(server, CP_LAB, 'setblock ' + (CP_X + 5) + ' ' + y + ' ' + z + ' faetouched:cantrip_attuning_stone[facing=south]')
  if (Item.exists('faetouched:cantrip_reading_stand')) twCmd(server, CP_LAB, 'setblock ' + (CP_X + 15) + ' ' + y + ' ' + z + ' faetouched:cantrip_reading_stand[facing=south]')
  if (cuts) twCmd(server, CP_LAB, 'setblock ' + (CP_X + 10) + ' ' + y + ' ' + z + ' faetouched:cantrip_cutting_block[facing=south]')
  var made = 0
  xs.forEach(function (x, i) {
    server.scheduleInTicks(wait + 2 + 2 * i, function () { if (made == i && cpStaff(ctx, String(2 - i)) != 0) made++ })
    server.scheduleInTicks(wait + 4 + 2 * i, function () {
      if (made <= i) return
      var stand = twLevel(server, CP_LAB).getBlockEntity(new (Java.loadClass('net.minecraft.core.BlockPos'))(x, y, z))
      if (stand == null) { cpTell(player, 'No staff stand could be put there.'); return }
      var inv = player.getInventory()
      stand.lay(inv.getItem(inv.selected).copy())
      inv.setItem(inv.selected, Item.of('minecraft:air'))
    })
  })
  server.scheduleInTicks(wait + 7, function () {
    if (made < 2) return
    server.runCommandSilent('execute as ' + name + ' at @s run cantrip learn all')
    server.runCommandSilent('execute as ' + name + ' at @s run cantrip forget faetouched:s6')
    if (cuts) {
      ;['faetouched:cantrip_raw_j2', 'faetouched:cantrip_raw_j3', 'faetouched:cantrip_raw_j4', 'faetouched:cantrip_raw_j5'].forEach(function (i) { player.give(Item.of(i, 8)) })
      var block = twLevel(server, CP_LAB).getBlockEntity(new (Java.loadClass('net.minecraft.core.BlockPos'))(CP_X + 10, y, z))
      if (block != null && block.raw().isEmpty()) block.lay(Item.of('faetouched:cantrip_raw_j1', 8))
    }
    twTeleport(server, name, { dim: CP_LAB, x: CP_X + 10, y: y, z: z + 3, look: ' 180 20' })
    cpTell(player, 'Two staff stands are in front of you. The staff on the left is yours; the gems on both can be taken off and set by hand.' + (cuts ? ' The cutting block between them has raw gems on it, and more are in your bag.' : ''))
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
    .then(TwCommands.literal('workshop').executes(function (ctx) { return cpWorkshop(ctx) }))
    .then(TwCommands.literal('staff')
      .then(TwCommands.argument('which', CpNumber.integer(1, 3)).executes(function (ctx) { return cpStaff(ctx, String(CpNumber.getInteger(ctx, 'which'))) })))))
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
      var alive = cpAlive(level, i)
      cpBack(alive, i)
      if (alive.length > 0) state.putInt('empty' + i, 0)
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
