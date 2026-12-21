// Heddle 0.13.0's carving release on the server (B-178, suite/heddle/docs/scenes.md "Bodies of cells", api-sketch-0.13.md
// sections 2, 7 and 8), through the carve test round's server half (heddle:test_carve). A row of blocks at y 150 in chunk
// (14, 0), x 224 to 239, forceloaded for the run. A headless server has no client, so stand-in players watch and pick:
//   whole then changes  a workpiece reaches a watcher whole, then by changes; a late watcher gets it whole at the version it
//                       has reached, then the next change
//   a chip replayed     a 3x3x3 chip at an open face takes its 27 cells from the server's grid, as one change
//   forged chips        a chip at a covered face, one outside the grid and one out of reach are refused with their reasons;
//                       the grid does not change
//   the staff ruined    a chip that takes staff cells is kept (nothing refuses a staff cell) and marks the workpiece ruined
//   a plane replayed    0.14.0 (B-183): a plane at a log's front face takes the whole layer behind it (16 x 32 cells) as
//                       one change and leaves the next layer whole; a second plane then takes that one
//   collision           two walkable test blocks: an armor stand over a carved column falls through it, one over the solid
//                       half of a half-carved block stands on it
// Suite rule 8 (B-179): no data key is behind these, so Heddle marks four behaviours acted on in the world in
// suite/heddle/testing/behaviours.json, and this test watches them (watches, below): chips replayed into the server's
// grid (row "a chip replayed"), a plane replayed into it ("a plane replayed"), a forged chip refused with the grid left
// as it was ("forged chips"), a carved shape stopping an entity ("collision", broken both ways: a carved block stopping
// nothing, and one left whole). Their faults are in suite/heddle/testing/world-faults.json, proven by node
// tools/suite.js world-faults --mod heddle; renaming one of those rows fails suite.js check.
// Needs Heddle's test switch (the carve test, the test block and the stand-ins): -Dheddle.test=true, or since 0.14.0 the
// file /heddle test on writes (local/heddle-test.json), read at launch.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_H25_KEY = 'tw_h25_forced'
TEST_WORLD_RESTORES[TW_H25_KEY] = ['execute in minecraft:overworld run forceload remove 224 0 239 15']

TEST_WORLD_TESTS['H25'] = {
  id: 'H25',
  title: 'Heddle 0.13.0 and 0.14.0: a grid of cells carved and planed on the server, and its collision',
  from: 'systems suite, Heddle 0.13.0 (B-178), planing 0.14.0 (B-183)',
  timeout: 60 * 20,
  expect: 6,
  watches: ['heddle/chip-replay', 'heddle/plane-replay', 'heddle/forged-chip-refused', 'heddle/carved-collision'],
  run: function (t) {
    var TestCarve
    try { TestCarve = Java.loadClass('dev.acemagex.heddle.scene.TestCarve') } catch (err) { t.done('skipped', 'Heddle 0.13.0\'s carve test is not there: ' + err); return }
    var testRun = false
    // 0.14.0: Heddle's own switch (the property, or /heddle test's file); before it, the property alone
    try { testRun = Java.loadClass('dev.acemagex.heddle.api.TestSwitch').on() } catch (err) {
      try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('heddle.test') } catch (err2) { testRun = false }
    }
    if (!testRun) { t.done('skipped', 'the server runs with Heddle\'s test switch off (no -Dheddle.test=true, no /heddle test on)'); return }
    var carve = TestCarve.instance()
    if (carve == null) { t.done('skipped', 'the carve test is not registered'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
    var ArrayList = Java.loadClass('java.util.ArrayList')
    var StrokeTally = Java.loadClass('dev.acemagex.heddle.api.CellReplay$StrokeTally')
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    function at(x, y, z) { return new BlockPos(x, y, z) }
    function put(p, b) { level.setBlockAndUpdate(p, b.defaultBlockState()) }
    var spawned = []
    function cleanup() {
      spawned.forEach(function (e) { try { e.discard() } catch (err) { } })
      // the run's workpieces and stand-ins go from the carve test too, so no later watcher is sent them (it also takes the test blocks away)
      try { carve.clearAll() } catch (err) { }
      try { t.cmd('execute in minecraft:overworld run fill 224 150 0 239 154 15 minecraft:air') } catch (err) { }
      server.persistentData.remove(TW_H25_KEY)
      t.cmd('execute in minecraft:overworld run forceload remove 224 0 239 15')
    }
    // a sample carrying chips, its hit cell the first chip's (made in Java: Rhino takes a script's new Anchor$Face(pos, dir,
    // 0.5, 0.5) for a wrapped Vec3 overload and throws past the script's catch, which stalled the first two runs)
    function sample(chips) {
      var list = new ArrayList()
      chips.forEach(function (c) { list.add(c) })
      return TestCarve.sample(chips[0].cell(), list)
    }
    function chip(grid, x, y, z, face, size) {
      return TestCarve.chipAt(grid.index(x, y, z), face, size)
    }
    function tail(from) { var l = carve.log(); var out = []; for (var i = from; i < l.size(); i++) out.push(String(l.get(i))); return out }

    server.persistentData.putString(TW_H25_KEY, '1')
    t.cmd('execute in minecraft:overworld run forceload add 224 0 239 15')
    var waited = 0
    var stands = null
    var phase = 0
    t.poll(2, function () {
      if (!level.isPositionEntityTicking(at(230, 150, 6))) return false
      if (phase == 0) {
        for (var x = 224; x <= 239; x++) for (var z = 0; z <= 15; z++) { put(at(x, 149, z), Blocks.STONE); for (var y = 150; y <= 154; y++) put(at(x, y, z), Blocks.AIR) }
        try {
          rows()
          stands = collisionSetUp()
        } catch (err) {
          t.row('carving', 'error', String(err))
          cleanup()
          t.fromRows('Heddle: carving and planing')
          return true
        }
        phase = 1
        return false
      }
      waited += 2
      if (waited < 60) return false
      try {
        collisionCheck(stands)
      } catch (err) {
        t.row('collision', 'error', String(err))
      }
      cleanup()
      t.fromRows('Heddle: carving and planing')
      return true
    })

    function rows() {
      var eyeNear = new Vec3(226.5, 150.5, 4.5)
      // whole then changes
      var w = carve.place(level, at(226, 150, 4), null, false, 0)
      var g = w.grid()
      var where = w.where().get()
      var watcher = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000d1'), 'h25_watcher'))
      var late = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000d2'), 'h25_late'))
      var from = carve.log().size()
      carve.watch(w, watcher)
      var first = carve.replay(w, watcher, sample([chip(g, 8, 8, 0, Direction.NORTH, 1)]), where, eyeNear, 4.5, new StrokeTally())
      carve.watch(w, late)
      carve.replay(w, watcher, sample([chip(g, 9, 8, 0, Direction.NORTH, 1)]), where, eyeNear, 4.5, new StrokeTally())
      var seen = tail(from)
      var want = ['whole h25_watcher v0', 'change h25_watcher v0-1', 'whole h25_late v1', 'change h25_watcher v1-2', 'change h25_late v1-2']
      t.row('whole then changes', JSON.stringify(seen) == JSON.stringify(want) && first.changes().removed().size() == 1 ? 'pass' : 'fail',
        'sent: ' + JSON.stringify(seen) + ' (expected ' + JSON.stringify(want) + ')')
      // a chip replayed: 3x3x3 at the front face of cell (4, 4, 0)
      var before = g.solidCount()
      var cube = carve.replay(w, watcher, sample([chip(g, 4, 4, 0, Direction.NORTH, 3)]), where, eyeNear, 4.5, new StrokeTally())
      var allGone = true
      for (var x = 3; x <= 5; x++) for (var y = 3; y <= 5; y++) for (var z = 0; z <= 2; z++) if (g.solid(x, y, z)) allGone = false
      t.row('a chip replayed', cube.changes().removed().size() == 27 && before - g.solidCount() == 27 && allGone && cube.refused().isEmpty() ? 'pass' : 'fail',
        '3x3x3 at an open face: ' + cube.changes().removed().size() + ' cells in one change (version ' + g.version() + '), solid ' + before + ' -> ' + g.solidCount())
      // forged chips: a covered face, outside the grid, out of reach
      var v = g.version()
      var forged = carve.replay(w, watcher, sample([chip(g, 8, 8, 8, Direction.NORTH, 1)]), where, eyeNear, 4.5, new StrokeTally())
      var outside = carve.replay(w, watcher, sample([TestCarve.chipAt(9999, Direction.NORTH, 1)]), where, eyeNear, 4.5, new StrokeTally())
      var far = carve.replay(w, watcher, sample([chip(g, 12, 12, 0, Direction.NORTH, 1)]), where, new Vec3(226.5, 150.5, 24.5), 4.5, new StrokeTally())
      function reason(r) { return r.refused().isEmpty() ? 'kept' : String(r.refused().get(0).reason()) }
      t.row('forged chips', reason(forged) == 'FACE_COVERED' && reason(outside) == 'OUTSIDE' && reason(far) == 'OUT_OF_REACH' && g.version() == v ? 'pass' : 'fail',
        'a covered face ' + reason(forged) + ', outside the grid ' + reason(outside) + ', 20 blocks away ' + reason(far) + '; the grid at version ' + g.version() + ' (was ' + v + ')')
      // the staff ruined: a 3x3x3 chip from the top face over the knob
      var top = carve.replay(w, watcher, sample([chip(g, 8, 15, 8, Direction.UP, 3)]), where, eyeNear, 4.5, new StrokeTally())
      t.row('the staff ruined', top.refused().isEmpty() && w.guideLost() > 0 && w.ruined() ? 'pass' : 'fail',
        'a chip over the knob: kept (' + top.changes().removed().size() + ' cells), staff cells lost ' + w.guideLost() + ', ruined ' + w.ruined())
      // a plane replayed: a log, planed twice from its front face
      var log = carve.place(level, at(229, 150, 4), null, true, 0)
      var lg = log.grid()
      var lwhere = log.where().get()
      var eyeLog = new Vec3(229.5, 150.5, 4.5)
      var p1 = carve.replay(log, watcher, sample([TestCarve.planeAt(lg.index(8, 8, 0), Direction.NORTH)]), lwhere, eyeLog, 4.5, new StrokeTally())
      var front = 0
      var next = 0
      for (var px = 0; px < 16; px++) for (var py = 0; py < 32; py++) { if (lg.solid(px, py, 0)) front++; if (lg.solid(px, py, 1)) next++ }
      var v1 = lg.version()
      var p2 = carve.replay(log, watcher, sample([TestCarve.planeAt(lg.index(3, 20, 1), Direction.NORTH)]), lwhere, eyeLog, 4.5, new StrokeTally())
      t.row('a plane replayed', p1.refused().isEmpty() && p1.changes().removed().size() == 512 && v1 == 1 && front == 0 && next == 512
        && p2.refused().isEmpty() && p2.changes().removed().size() == 512 && lg.solidCount() == 16 * 32 * 14 && !log.ruined() ? 'pass' : 'fail',
        'the first plane took ' + p1.changes().removed().size() + ' cells in one change (version ' + v1 + '), layer z 0 left ' + front + ', z 1 left ' + next
        + '; the second took ' + p2.changes().removed().size() + ' (refused ' + p2.refused().size() + '), solid now ' + lg.solidCount() + ', ruined ' + log.ruined())
    }

    function collisionSetUp() {
      // A: a column 10 cells square straight through the middle; B: its west half carved away top to bottom
      var a = carve.placeBlock(level, at(232, 150, 8))
      carve.carveColumn(a, 3, 3, 10)
      var b = carve.placeBlock(level, at(235, 150, 8))
      carve.carveColumn(b, 0, 0, 8)
      carve.carveColumn(b, 0, 8, 8)
      function stand(x, z) {
        var s = EntityType.ARMOR_STAND.create(level)
        s.setPos(x, 151.2, z)
        level.addFreshEntity(s)
        spawned.push(s)
        return s
      }
      // a stand is 0.5 wide: over A's hollow (x 232.19 to 232.81) it fits; over B's solid half (x 235.5 to 236.0) it does not
      return { overHollow: stand(232.5, 8.5), overSolid: stand(235.75, 8.5), aShape: String(level.getBlockState(at(232, 150, 8)).getCollisionShape(level, at(232, 150, 8))) }
    }

    function collisionCheck(s) {
      var y1 = s.overHollow.getY()
      var y2 = s.overSolid.getY()
      t.row('collision', y1 < 150.5 && y2 > 150.99 && y2 < 151.2 ? 'pass' : 'fail',
        'after 3 s: the stand over the carved column at y ' + y1.toFixed(3) + ' (fell through, below 150.5), the stand over the solid half at y ' + y2.toFixed(3)
        + ' (on the block, 151); A\'s shape ' + s.aShape.substring(0, 80))
    }
  }
}
