// L2, Lode's veins after the chunks have ticked (B-166; suite/lode/docs/testing.md). Generates an 8 by 8 square of
// chunks at chunk 470, 470 (apart from L1's), force-loads its inner 6 by 6 and ticks them 2,400 ticks at random tick
// speed 300 (lava lighting fires, fluids flowing, blocks updating after generation), then requires every vein there still
// enclosed by Lode's rule and by the plain rule (LODE_TEST, l0_lode_common.js). No player is near, so no mob spawns: what
// mobs do is not tested here. Control: with the cover-0 overlay the rows fail.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
// What L2 changes, put back at the next load if it was cut off (runner.js): chunks 471 to 476, as x1 to z2 below.
TEST_WORLD_RESTORES['tw_l2_ticked'] = ['gamerule randomTickSpeed 3', 'execute in minecraft:overworld run forceload remove 7536 7536 7631 7631']

TEST_WORLD_TESTS['L2'] = {
  id: 'L2', title: 'Lode: veins stay enclosed after their chunks tick hard', from: 'B-166',
  timeout: 20 * 60 * 6, expect: 1,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var level = t.server.overworld()
    var base = 470, side = 8, tickFor = 2400
    var x1 = (base + 1) * 16, z1 = (base + 1) * 16, x2 = (base + side - 1) * 16 - 1, z2 = (base + side - 1) * 16 - 1
    var s = { stage: 'gen', next: 0 }
    function gameTime() { return Number(level.getLevelData().getGameTime()) }
    t.data.cleanup = function () {
      t.cmd('gamerule randomTickSpeed 3')
      t.cmd('execute in minecraft:overworld run forceload remove ' + x1 + ' ' + z1 + ' ' + x2 + ' ' + z2)
      t.server.persistentData.remove('tw_l2_ticked')
    }
    t.poll(1, function () {
      if (s.stage == 'gen') {
        for (var n = 0; n < 6 && s.next < side * side; n++, s.next++) level.getChunk(base + s.next % side, base + Math.floor(s.next / side))
        if (s.next < side * side) return false
        var before = LODE_TEST.judge(level, LODE_TEST.scan(level, base, base, side), true)
        s.before = before.counted.length
        s.openBefore = before.open.length + before.plain.length
        t.server.persistentData.putBoolean('tw_l2_ticked', true)
        t.cmd('gamerule randomTickSpeed 300')
        t.cmd('execute in minecraft:overworld run forceload add ' + x1 + ' ' + z1 + ' ' + x2 + ' ' + z2)
        s.from = gameTime()
        s.stage = 'tick'
        return false
      }
      if (gameTime() - s.from < tickFor) return false
      var j = LODE_TEST.judge(level, LODE_TEST.scan(level, base, base, side), true)
      t.data.cleanup()
      t.row('enclosed after ticking', j.open.length == 0 && j.plain.length == 0 && s.openBefore == 0 ? 'pass' : 'fail',
        j.counted.length + ' veins (' + s.before + ' before) in the inner ' + ((side - 2) * (side - 2)) + ' chunks ticked ' + tickFor
        + ' ticks at random tick speed 300: ' + j.open.length + ' open by Lode\'s rule, ' + j.plain.length + ' by the plain rule ('
        + s.openBefore + ' open before ticking)'
        + (j.open.length ? '; first: ' + j.open.slice(0, 3).join('; ') : '') + (j.plain.length ? '; plain: ' + j.plain.slice(0, 3).join('; ') : ''))
      t.fromRows('lode after ticking')
      return true
    })
  }
}
