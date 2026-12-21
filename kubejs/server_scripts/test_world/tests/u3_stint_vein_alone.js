// Stint 0.2.0's vein across a restart (B-149; suite/stint/docs/testing.md), in module U: it restarts Stint's engine for
// the whole server (/stint test restart's stand-in), so it runs alone, by naming it (--test-world U3). Needs
// -Dstint.test=true and -Dheddle.test=true. Helpers: v0a_stint_vein_common.js.
//   U3 a restart  a honeycomb vein with two of three spikes set survives a restart (0.3.1: the old engine's place claim
//                 stopped, the new engine claiming the record again; its props and the drawn spikes still
//                 in the record); taken up again, the third is set and the beat runs out; a second restart mid-drive
//                 ends the drive on its first tick past its end with nobody holding the stint, which then waits,
//                 complete, for a touch; the touch harvests it and returns the spikes
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_u3_forced'] = ['execute in minecraft:overworld run forceload remove 1728 0 1743 15']

TEST_WORLD_TESTS['U3'] = {
  id: 'U3', title: 'Stint 0.2.0: a tier-2 vein across two restarts, one mid-drive', from: 'systems suite phase 2b, segment 4 (B-149)',
  timeout: 60 * 20, expect: 25,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_u3_forced', 1728, 0, 1743, 15)
    var a = e.standIn('u3_player', '0000000000f8', 1732.5, 151, 6.5)
    t.data.cleanup = function () { e.endAll(a); unforce() }
    var X = 1730, Y = 150, Z = 4
    var key = null
    function rec() { return e.record(X, Y, Z) }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(X, Y, Z))) return false
      e.floor(1728, 0, 1741, 12)
      for (var i = 0; i < 5; i++) e.put(X + i, Y, Z, e.Blocks.HONEYCOMB_BLOCK)
      e.give(a, e.Items.POINTED_DRIPSTONE, 3)
      e.markBlock(a, X, Y, Z)
      if (!rec().isPresent()) { t.row('begun', 'fail', 'no record'); t.fromRows('Stint 0.2.0 restart'); return true }
      key = e.key(rec().get())
      e.click(a, rec().get(), 0, e.Direction.UP, 0.25, 0.25)
      e.click(a, rec().get(), 4, e.Direction.UP, 0.75, 0.75)
      // the stand-in's session is not part of a restart (sessions are never saved): end it as a restart would
      e.endSession(a, rec().get())
      var oldEngine = e.StintMod.engine()
      var oldRec = oldEngine.file().get(rec().get().identity()).get()
      var claimedBefore = oldEngine.places().claimed(oldRec)
      var back = e.StintMod.restartForTest()
      e.check('claims across a restart', function () {
        // 0.3.1 (B-168): the old engine's claims stop with it; the new engine claims the record in play again
        var PickButton = Java.loadClass('dev.acemagex.heddle.api.PickButton')
        var now = e.StintMod.engine().file().get(rec().get().identity())
        var attack = e.HeddleApi.inputClaims().at(e.level, e.at(X, Y, Z), PickButton.ATTACK)
        return claimedBefore && !oldEngine.places().claimed(oldRec) && now.isPresent() && e.StintMod.engine().places().claimed(now.get()) && attack.isPresent() && attack.get().band() == 20 ? true
          : 'before ' + claimedBefore + ', old still ' + oldEngine.places().claimed(oldRec) + ', new ' + (now.isPresent() && e.StintMod.engine().places().claimed(now.get())) + ', attack ' + (attack.isPresent() ? attack.get().band() : -1)
      }, 'Stint 0.3.1: across a restart the old engine\'s place claim stops and the new engine claims the record again')
      e.check('props kept', function () {
        var v = rec()
        return back >= 1 && v.isPresent() && e.VeinTest.props(key, 'spikes').size() == 2 && v.get().inputs().size() == 1 && v.get().inputs().get(0).getCount() == 3
          && e.state(v.get(), 'spikes') == 'PENDING' ? true : 'read back ' + back + ', props ' + e.VeinTest.props(key, 'spikes') + ', inputs ' + (v.isPresent() ? v.get().inputs() : '-')
      }, 'across a restart the record keeps its two spikes (Heddle\'s prop lines, read back through the record file) and the three spikes drawn')
      e.markBlock(a, X, Y, Z)
      e.click(a, rec().get(), 2, e.Direction.SOUTH, 0.25, 0.75)
      e.check('resumed', function () {
        return e.state(rec().get(), 'spikes') == 'PASSED' && e.beatInput(a) != null ? true : 'spikes ' + e.state(rec().get(), 'spikes') + ', beat ' + (e.beatInput(a) != null)
      }, 'taken up again, the third spike is set and the beat begins')
      var restarted = false
      t.poll(1, function () {
        e.heddleTick(a)
        var r = rec()
        if (!r.isPresent()) return false
        if (!restarted && e.state(r.get(), 'strike') != 'PENDING') {
          restarted = true
          var driven = e.VeinTest.props(key, 'spikes')
          e.endSession(a, r.get())
          e.StintMod.restartForTest()
          t.after(40, function () {
            e.check('drive ended, waiting', function () {
              var v = rec()
              return v.isPresent() && e.state(v.get(), 'drive') == 'PASSED' && e.items(a, e.Items.HONEYCOMB_BLOCK) == 0 ? true
                : 'record ' + v.isPresent() + ', drive ' + (v.isPresent() ? e.state(v.get(), 'drive') : '-') + ', props before ' + driven
            }, 'restarted mid-drive, the drive ends on its first tick past its end (its choreography kept in the record), with nobody holding the stint: it waits, complete, unharvested')
            e.markBlock(a, X, Y, Z)
            e.check('harvested on the touch', function () {
              return !rec().isPresent() && e.items(a, e.Items.HONEYCOMB_BLOCK) == 5 && e.items(a, e.Items.POINTED_DRIPSTONE) == 3 ? true
                : 'record ' + rec().isPresent() + ', honeycomb ' + e.items(a, e.Items.HONEYCOMB_BLOCK) + ', spikes ' + e.items(a, e.Items.POINTED_DRIPSTONE)
            }, 'the next touch harvests the vein and returns the three spikes')
            t.fromRows('Stint 0.2.0 restart')
          })
          return true
        }
        return false
      })
      return true
    })
  }
}
