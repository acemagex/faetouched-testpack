// Heddle 0.16.0's pick over a set of block faces on the server (B-187, suite/heddle/docs/scenes.md "Picking";
// PickShape.Faces), through the test handler heddle:test_faces (TestFacesPick). The server knows no volume's shape: a pick
// report names its volume by key, so the server's part is sending the scene and passing each sample through the pick
// service's gate (place loaded, within reach) to the handler. A headless server has no client, so a stand-in player clicks:
//   sent and read back   a scene holding one volume of 120 faces (Stint's web over a vein) is written as the server sends
//                        it and read back as a client reads it, equal
//   a face-exact sample  a click on the 8th face (index 7, the north face of x 243), at u 0.25 v 0.6 of that face, reaches the handler with that
//                        face's own block and direction and those u and v (to the report's step on the wire, 1/65535 of
//                        the face), not the volume's anchor face
//   a held stroke        a press, a report of samples and a release (the stroke a trace makes), five samples on faces of
//                        four blocks, tops and north faces, each at its own u and v, all reach the handler in order with
//                        their own face, block, part, u and v
//   out of reach         the same click by a stand-in 40 blocks away is refused by the gate and never reaches the handler
// The faces run east from (240, 150, 4) in chunk (15, 0), forceloaded for the run.
// Rule 8: a faces pick acts on nothing in the world in Heddle (the handler that acts is Stint's), so no row watches a
// world change and no fault applies; a fault for "a face-exact sample" is in testing.md all the same.
// Needs Heddle's test switch: -Dheddle.test=true, or the file /heddle test on writes (local/heddle-test.json), read at launch.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_H26_KEY = 'tw_h26_forced'
TEST_WORLD_RESTORES[TW_H26_KEY] = ['execute in minecraft:overworld run forceload remove 240 0 255 15']

TEST_WORLD_TESTS['H26'] = {
  id: 'H26',
  title: 'Heddle 0.16.0: a pick over a set of block faces, on the server',
  from: 'systems suite, Heddle 0.16.0 (B-187)',
  timeout: 30 * 20,
  expect: 4,
  run: function (t) {
    var TestFacesPick
    try { TestFacesPick = Java.loadClass('dev.acemagex.heddle.scene.TestFacesPick') } catch (err) { t.done('skipped', 'Heddle 0.16.0\'s faces pick test is not there: ' + err); return }
    var testRun = false
    try { testRun = Java.loadClass('dev.acemagex.heddle.api.TestSwitch').on() } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs with Heddle\'s test switch off (no -Dheddle.test=true, no /heddle test on)'); return }
    var handler = TestFacesPick.instance()
    if (handler == null) { t.done('skipped', 'the faces pick handler is not registered'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    function cleanup() {
      try { handler.forget() } catch (err) { }
      try { t.cmd('execute in minecraft:overworld run fill 240 150 0 255 152 15 minecraft:air') } catch (err) { }
      server.persistentData.remove(TW_H26_KEY)
      t.cmd('execute in minecraft:overworld run forceload remove 240 0 255 15')
    }
    server.persistentData.putString(TW_H26_KEY, '1')
    t.cmd('execute in minecraft:overworld run forceload add 240 0 255 15')
    t.poll(2, function () {
      if (!level.isPositionEntityTicking(new BlockPos(245, 150, 4))) return false
      try {
        // a row of stone at y 150, x 240 to 255: the web's blocks, air above and to the north
        for (var x = 240; x <= 255; x++) {
          level.setBlockAndUpdate(new BlockPos(x, 150, 4), Blocks.STONE.defaultBlockState())
          level.setBlockAndUpdate(new BlockPos(x, 151, 4), Blocks.AIR.defaultBlockState())
          level.setBlockAndUpdate(new BlockPos(x, 150, 3), Blocks.AIR.defaultBlockState())
        }
        var faces = TestFacesPick.web(new BlockPos(240, 150, 4), 120)
        var scene = TestFacesPick.scene(level, faces)
        t.row('sent and read back', TestFacesPick.sentAndReadBack(level, scene) ? 'pass' : 'fail',
          'a scene with one volume of ' + faces.size() + ' faces, written as the server sends it and read back')
        // a stand-in north of the 8th face (index 7: two faces a block from x 240, so the north face of x 243, in the forceloaded chunk)
        var f = faces.get(7)
        var near = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000e1'), 'h26_near'))
        near.setPos(f.pos().getX() + 0.5, 150.5, 1.5)
        handler.forget()
        handler.click(near, scene, 7, 0.25, 0.6)
        var s = handler.last()
        var ok = s != null && s.at().isPresent() && s.part() == 7
        var at = ok ? s.at().get() : null
        ok = ok && String(at.pos()) == String(f.pos()) && String(at.face()) == String(f.face()) && Math.abs(at.u() - 0.25) <= 1 / 65535 && Math.abs(at.v() - 0.6) <= 1 / 65535
        t.row('a face-exact sample', ok ? 'pass' : 'fail',
          s == null ? 'the handler heard nothing (' + handler.heard() + ' reports)' : 'heard part ' + s.part() + ' at ' + (at == null ? 'none' : String(at.pos()) + ' ' + at.face() + ' u ' + at.u() + ' v ' + at.v())
            + ' (sent ' + String(f.pos()) + ' ' + f.face() + ' u 0.25 v 0.6)')
        // a held stroke: faces 1 (north of x 240), 2 (top of x 241), 4 (top of x 242), 5 (north of x 242), 7 (north of x 243)
        var idx = [1, 2, 4, 5, 7]
        var us = [0.1, 0.3, 0.5, 0.7, 0.9]
        var vs = [0.9, 0.2, 0.4, 0.6, 0.15]
        handler.forget()
        var spec = []
        for (var k = 0; k < idx.length; k++) spec.push(idx[k] + ':' + us[k] + ':' + vs[k])
        handler.stroke(near, scene, spec.join(','))
        var got = handler.all()
        var bad = []
        if (got.size() != idx.length) bad.push('heard ' + got.size() + ' samples in ' + handler.heard() + ' reports, not ' + idx.length)
        for (var i = 0; i < Math.min(got.size(), idx.length); i++) {
          var g = got.get(i)
          var want = faces.get(idx[i])
          var ga = g.at().isPresent() ? g.at().get() : null
          if (ga == null || g.part() != idx[i] || String(ga.pos()) != String(want.pos()) || String(ga.face()) != String(want.face())
            || Math.abs(ga.u() - us[i]) > 1 / 65535 || Math.abs(ga.v() - vs[i]) > 1 / 65535) {
            bad.push('sample ' + i + ': part ' + g.part() + ' at ' + (ga == null ? 'none' : String(ga.pos()) + ' ' + ga.face() + ' u ' + ga.u() + ' v ' + ga.v()))
          }
        }
        t.row('a held stroke', bad.length == 0 && handler.heard() == 3 ? 'pass' : 'fail',
          bad.length == 0 ? got.size() + ' samples on 5 faces of 4 blocks heard in ' + handler.heard() + ' reports (press, samples, release), each on its own face at its u and v' : bad.join('; '))
        // out of reach: a stand-in 40 blocks off
        var far = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000e2'), 'h26_far'))
        far.setPos(f.pos().getX() + 0.5, 150.5, 44.5)
        handler.forget()
        handler.click(far, scene, 7, 0.25, 0.6)
        t.row('out of reach', handler.heard() == 0 ? 'pass' : 'fail', 'the handler heard ' + handler.heard() + ' reports from 40 blocks away (expected none: the gate refuses past the reach)')
      } catch (err) {
        t.row('faces pick', 'error', String(err))
      }
      cleanup()
      t.fromRows('Heddle: a pick over a set of block faces')
      return true
    })
  }
}
