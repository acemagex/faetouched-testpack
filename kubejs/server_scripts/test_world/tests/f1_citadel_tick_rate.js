// Faetouched Fixes, citadel_tick_rate (B-158; knowledge/playbooks/faetouched-fixes.md): does the game's own /tick rate
// hold beside Citadel 2.7.1, and does Citadel's own global time control still work?
// Without the fix, Citadel's CitadelEvents.onServerTick (ServerTickEvent.Pre) calls resetGlobalTickLengthMs() on every
// tick while it has no global modifier, which sets the rate back to 20: row "held" fails (the control).
//   held            /tick rate 10, then 60 ticks later the server still holds 10 and ran about 10 ticks a second
//   citadel_sets    a Citadel global modifier (x2 tick length, 60 master ticks) sets the rate to 10
//   citadel_holds   /tick rate 15 while that modifier runs: Citadel sets its 10 back within 3 ticks (as before the fix)
//   citadel_ends    when the modifier ends, Citadel puts back the rate it stored at its first global change (here 20)
// Changes the server's tick rate, so it runs alone, by naming it (--test-world F1); module F is off. About 30 s.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_F1_KEY = 'tw_f1_tick_rate'
TEST_WORLD_RESTORES[TW_F1_KEY] = ['tick rate 20']

TEST_WORLD_TESTS['F1'] = {
  id: 'F1',
  title: 'Faetouched Fixes: /tick rate holds beside Citadel, and Citadel\'s own rate still works',
  from: 'Faetouched Fixes, citadel_tick_rate (B-158)',
  timeout: 20 * 120,
  expect: 30,
  run: function (t) {
    if (!Platform.isLoaded('citadel')) { t.done('skipped', 'Citadel is not installed'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var Tracker = Java.loadClass('com.github.alexthe666.citadel.server.tick.ServerTickRateTracker')
    var Global = Java.loadClass('com.github.alexthe666.citadel.server.tick.modifier.GlobalTickRateModifier')
    var data = {}
    function rate() { return Number(server.tickRateManager().tickrate()) }
    function now() { try { return Date.now() } catch (err) { return null } }
    function finish() {
      t.cmd('tick rate 20')
      server.persistentData.remove(TW_F1_KEY)
      t.data(data)
      t.fromRows('the game\'s /tick rate beside Citadel 2.7.1')
    }
    server.persistentData.putBoolean(TW_F1_KEY, true)

    // held: set 10, let 20 ticks settle, then time 40 ticks
    t.cmd('tick rate 10')
    var n = 0, t0 = null, tick0 = 0
    t.poll(1, function () {
      n++
      if (n == 20) { t0 = now(); tick0 = Number(server.getTickCount()) }
      if (n < 60) return false
      var r = rate()
      var t1 = now()
      var tps = (t0 == null || t1 == null || t1 == t0) ? null : (Number(server.getTickCount()) - tick0) * 1000 / (t1 - t0)
      data.held = { rate: r, measuredTps: tps == null ? null : Math.round(tps * 10) / 10 }
      var ok = r == 10 && (tps == null || (tps > 8 && tps < 12))
      t.row('held', ok ? 'pass' : 'fail', 'rate ' + r + ' after 60 ticks, measured ' + (tps == null ? 'no clock' : tps.toFixed(1) + ' ticks a second'))
      citadelRows()
      return true
    })

    function citadelRows() {
      t.cmd('tick rate 20')
      var tracker = Tracker.getForServer(server)
      tracker.addTickRateModifier(new Global(120, 2.0))   // removed after 120 / 2 = 60 master ticks
      var m = 0, held = false, ended = false
      t.poll(1, function () {
        m++
        var r = rate()
        if (m == 5) {
          data.citadel_sets = r
          t.row('citadel_sets', r == 10 ? 'pass' : 'fail', 'rate ' + r + ' 5 ticks after a x2 global modifier')
          t.cmd('tick rate 15')
          return false
        }
        if (m == 8) {
          data.citadel_holds = r
          t.row('citadel_holds', r == 10 ? 'pass' : 'fail', 'rate ' + r + ' 3 ticks after /tick rate 15 during the modifier')
          return false
        }
        if (m > 8 && r != 10) {
          data.citadel_ends = { rate: r, tick: m }
          t.row('citadel_ends', r == 20 ? 'pass' : 'fail', 'rate ' + r + ' when the modifier ended, ' + m + ' ticks after it began')
          finish()
          return true
        }
        if (m > 400) {
          t.row('citadel_ends', 'fail', 'the modifier had not ended after 400 ticks; rate ' + r)
          finish()
          return true
        }
        return false
      })
    }
  }
}
