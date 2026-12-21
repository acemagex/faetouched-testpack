// Stint 0.3.0's memory step and set_props' second pass on a headless server (B-151; suite/stint/docs/testing.md, module
// V). Files: v0_stint_vein_data.js (t_v4, t_v5); helpers: v0a_stint_vein_common.js. Needs -Dstint.test=true and
// -Dheddle.test=true; without them every row says skipped.
//   V7 tier 1 memory   a dried kelp vein: four flashes on its faces; a click during the showing is refused; after it, four
//                      right answers pass the step with 1 (a touch by its holder first repeats nothing) and the vein is
//                      harvested; on a second vein one right, the holder leaves and comes back: the attempt open, not shown
//                      again (R7); then one more right and a
//                      wrong block ends the attempt ("in one shot"): 2 of 4, and a later click changes nothing
//   V9 tier 2 memory   a wet sponge vein: with no spike the spikes step does not begin; with three it begins drawing none;
//                      a buried face takes nothing; each spike set draws one (three, the minimum, though the input says two);
//                      a spike on an ideal place scores 1, a click on a set spike is refused (no take-back), a spike too close
//                      is set and scores 0 (lenient), so the step scores 2 of 3; the memory flashes the web's notches: a click
//                      within the radius is right, one just outside wrong, ending at 1 of 6; the drive harvests the vein and
//                      returns all three spikes. And V10's rows on the same stint: a watcher receives the ideal places and
//                      each accuracy, the flashes and each answer; a stand-in that never watched receives nothing
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_v7_forced'] = ['execute in minecraft:overworld run forceload remove 1792 0 1807 15']
TEST_WORLD_RESTORES['tw_v9_forced'] = ['execute in minecraft:overworld run forceload remove 1824 0 1839 15']

TEST_WORLD_TESTS['V7'] = {
  id: 'V7', title: 'Stint 0.3.0: the tier-1 memory, answered rightly and with a miss', from: 'systems suite phase 2b, the vein\'s second pass (B-151)',
  timeout: 40 * 20, expect: 15,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_v7_forced', 1792, 0, 1807, 15)
    var a = e.standIn('v7_player', '0000000000fa', 1795.5, 151, 6.5)
    var b = e.standIn('v7_second', '0000000000fb', 1795.5, 151, 10.5)
    t.data.cleanup = function () { e.endAll(a); e.endAll(b); unforce() }
    var X = 1793, Z = 4, Z2 = 8
    var key = null, key2 = null
    function rec(z) { return e.record(X, 150, z) }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(X, 150, Z))) return false
      e.floor(1792, 0, 1803, 12)
      for (var i = 0; i < 4; i++) { e.put(X + i, 150, Z, e.Blocks.DRIED_KELP_BLOCK); e.put(X + i, 150, Z2, e.Blocks.DRIED_KELP_BLOCK) }
      e.markBlock(a, X, 150, Z)
      e.markBlock(b, X, 150, Z2)
      e.check('shown', function () {
        if (!rec(Z).isPresent() || !rec(Z2).isPresent()) return 'records ' + rec(Z).isPresent() + ', ' + rec(Z2).isPresent()
        key = e.key(rec(Z).get())
        key2 = e.key(rec(Z2).get())
        return e.VeinTest.flashes(key, 'memory') == 4 && Number(e.VeinTest.showEnd(key, 'memory')) > Number(e.VeinTest.now()) ? true
          : 'flashes ' + e.VeinTest.flashes(key, 'memory') + ', show ends ' + e.VeinTest.showEnd(key, 'memory') + ', now ' + e.VeinTest.now()
      }, 'the mark begins the memory: four flashes on the vein\'s faces, the showing still ahead')
      if (key == null) { t.fromRows('Stint 0.3.0 tier 1 memory'); return true }
      e.check('watch first', function () {
        e.clickAt(a, rec(Z).get(), e.RECALL_SCENE, e.VeinTest.flash(key, 'memory', 0), false)
        return e.VeinTest.answers(key, 'memory') == '0/0' ? true : 'answers ' + e.VeinTest.answers(key, 'memory')
      }, 'a click during the showing is refused: no answer taken')
      t.poll(1, function () {
        if (Number(e.VeinTest.now()) < Math.max(Number(e.VeinTest.showEnd(key, 'memory')), Number(e.VeinTest.showEnd(key2, 'memory')))) return false
        e.check('own touch', function () {
          // a take-up by the holder who saw the showing (a held right-click after the mark) shows nothing again
          var before = String(e.VeinTest.showEnd(key, 'memory'))
          e.markBlock(a, X, 150, Z)
          var after = String(e.VeinTest.showEnd(key, 'memory'))
          return before == after ? true : 'show end ' + before + ' became ' + after
        }, 'a touch by the holder after the showing leaves it as it was: the showing is not repeated')
        e.check('all right', function () {
          for (var k = 0; k < 4; k++) e.clickAt(a, rec(Z).get(), e.RECALL_SCENE, e.VeinTest.flash(key, 'memory', k), false)
          var v = rec(Z).get()
          var s = e.step(v, 'memory')
          var score = s.score().isPresent() ? s.score().getAsDouble() : -1
          return e.state(v, 'memory') == 'PASSED' && score == 1 ? true : 'memory ' + e.state(v, 'memory') + ' ' + score + ', answers ' + e.VeinTest.answers(key, 'memory')
        }, 'after the showing, four right answers pass the step with 1')
        e.check('harvest', function () {
          e.act(a, rec(Z).get(), 'finish', 1.0)
          return !rec(Z).isPresent() && e.items(a, e.Items.DRIED_KELP_BLOCK) == 4 ? true : 'record ' + rec(Z).isPresent() + ', kelp ' + e.items(a, e.Items.DRIED_KELP_BLOCK)
        }, 'the stint completes and the vein is harvested into the inventory')
        e.check('left open', function () {
          // the author's R7: one right answer, then the holder leaves: the attempt stays open with its answer, and the
          // holder's take-up goes on where it stood, the showing not repeated
          e.clickAt(b, rec(Z2).get(), e.RECALL_SCENE, e.VeinTest.flash(key2, 'memory', 0), false)
          var end = String(e.VeinTest.showEnd(key2, 'memory'))
          e.endSession(b, rec(Z2).get())
          var afterLeave = e.state(rec(Z2).get(), 'memory') + ' ' + e.VeinTest.answers(key2, 'memory')
          e.markBlock(b, X, 150, Z2)
          var again = String(e.VeinTest.showEnd(key2, 'memory'))
          return afterLeave == 'PENDING 1/1' && again == end ? true : 'after leaving ' + afterLeave + ', show end ' + end + ' then ' + again
        }, 'one right answer, then the holder leaves: the attempt stays open with its answer, and taken up again it goes on, not shown again')
        e.check('one shot', function () {
          e.clickAt(b, rec(Z2).get(), e.RECALL_SCENE, e.VeinTest.flash(key2, 'memory', 1), false)
          var third = e.VeinTest.flash(key2, 'memory', 2)
          var wrong = null
          for (var m = 0; m < 4; m++) if (!e.at(X + m, 150, Z2).equals(third.pos())) { wrong = e.VeinTest.offset(new (Java.loadClass('dev.acemagex.heddle.api.Anchor$Face'))(e.at(X + m, 150, Z2), e.Direction.UP, 0.5, 0.5), 0); break }
          e.clickAt(b, rec(Z2).get(), e.RECALL_SCENE, wrong, false)
          var v = rec(Z2).get()
          var s = e.step(v, 'memory')
          var score = s.score().isPresent() ? s.score().getAsDouble() : -1
          return e.state(v, 'memory') == 'PASSED' && Math.abs(score - 0.5) < 1e-9 && e.VeinTest.answers(key2, 'memory') == '3/2' ? true
            : 'memory ' + e.state(v, 'memory') + ' ' + score + ', answers ' + e.VeinTest.answers(key2, 'memory')
        }, 'two right, then a click on another block: the attempt ends there, the step passes with 2 of 4')
        e.check('ended', function () {
          e.clickAt(b, rec(Z2).get(), e.RECALL_SCENE, e.VeinTest.flash(key2, 'memory', 3), false)
          return e.VeinTest.answers(key2, 'memory') == '3/2' ? true : 'answers ' + e.VeinTest.answers(key2, 'memory')
        }, 'a click after the attempt ended changes nothing')
        t.fromRows('Stint 0.3.0 tier 1 memory')
        return true
      })
      return true
    })
  }
}

TEST_WORLD_TESTS['V9'] = {
  id: 'V9', title: 'Stint 0.3.0: the tier-2 vein\'s second pass, spikes one at a time, accuracy, the memory on the notches, a watcher', from: 'systems suite phase 2b, the vein\'s second pass (B-151)',
  timeout: 60 * 20, expect: 25,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_v9_forced', 1824, 0, 1839, 15)
    var a = e.standIn('v9_player', '0000000000fc', 1828.5, 151, 6.5)
    var w = e.standIn('v9_watch', '0000000000fd', 1829.5, 151, 7.5)
    var none = e.standIn('v9_nowatch', '0000000000fe', 1830.5, 151, 7.5)
    e.Sender.clearForTest('v9_watch')
    e.Sender.clearForTest('v9_nowatch')
    t.data.cleanup = function () { e.endAll(a); unforce() }
    var X = 1826, Y = 150, Z = 4
    var key = null
    function rec() { return e.record(X, Y, Z) }
    var Face = Java.loadClass('dev.acemagex.heddle.api.Anchor$Face')
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(X, Y, Z))) return false
      e.floor(1824, 0, 1837, 12)
      for (var i = 0; i < 5; i++) e.put(X + i, Y, Z, e.Blocks.WET_SPONGE)
      e.markBlock(a, X, Y, Z)
      e.check('needs one', function () {
        var r = rec()
        if (!r.isPresent()) return 'no record'
        key = e.key(r.get())
        return e.state(r.get(), 'spikes') == 'PENDING' && e.VeinTest.state(key, 'spikes') == null ? true : 'spikes ' + e.state(r.get(), 'spikes') + ', begun ' + (e.VeinTest.state(key, 'spikes') != null)
      }, 'with no spike at all the spikes step (drawing one at a time) does not begin')
      if (key == null) { t.fromRows('Stint 0.3.0 tier 2'); return true }
      e.StintMod.senderForTest().watchForTest(w, e.level, new e.ChunkPos(e.at(X, Y, Z)))
      e.give(a, e.Items.POINTED_DRIPSTONE, 3)
      e.markBlock(a, X, Y, Z)
      e.check('begun, none drawn', function () {
        return e.VeinTest.state(key, 'spikes') != null && rec().get().inputs().isEmpty() && e.items(a, e.Items.POINTED_DRIPSTONE) == 3 ? true
          : 'inputs ' + rec().get().inputs() + ', in hand ' + e.items(a, e.Items.POINTED_DRIPSTONE)
      }, 'with spikes it begins, and draws none yet')
      var ideal0 = e.VeinTest.ideal(key, 'spikes', 0)
      var ideal1 = e.VeinTest.ideal(key, 'spikes', 1)
      e.check('one at a time', function () {
        e.clickAt(a, rec().get(), e.SPIKES_SCENE, new Face(e.at(X + 1, Y, Z), e.Direction.DOWN, 0.25, 0.25), true)   // buried: nothing
        var afterBuried = e.items(a, e.Items.POINTED_DRIPSTONE)
        e.clickAt(a, rec().get(), e.SPIKES_SCENE, ideal0, true)
        return afterBuried == 3 && e.items(a, e.Items.POINTED_DRIPSTONE) == 2 && rec().get().inputs().size() == 1 && e.VeinTest.accuracy(key, 'spikes') == '[1.0]' ? true
          : 'after buried ' + afterBuried + ', after one ' + e.items(a, e.Items.POINTED_DRIPSTONE) + ', accuracy ' + e.VeinTest.accuracy(key, 'spikes') + ', ideal ' + ideal0
      }, 'a buried face takes nothing; a spike on an ideal place draws one and scores 1')
      t.after(3, function () {
        e.check('no take-back', function () {
          e.clickAt(a, rec().get(), e.SPIKES_SCENE, ideal0, true)
          return e.VeinTest.props(key, 'spikes').size() == 1 && e.items(a, e.Items.POINTED_DRIPSTONE) == 2 ? true : 'props ' + e.VeinTest.props(key, 'spikes') + ', in hand ' + e.items(a, e.Items.POINTED_DRIPSTONE)
        }, 'a click on the set spike is refused: no take-back')
        e.check('too close, lenient', function () {
          // the other cell of the same face row, half a block away: too close for 1.5, set all the same; at least 1.5 from every
          // untaken marker (they stand 2 or more apart), so it scores 0 and takes none
          var close = new Face(ideal0.pos(), ideal0.face(), ideal0.u() < 0.5 ? 0.75 : 0.25, ideal0.v())
          e.clickAt(a, rec().get(), e.SPIKES_SCENE, close, true)
          return e.VeinTest.props(key, 'spikes').size() == 2 && e.items(a, e.Items.POINTED_DRIPSTONE) == 1 && e.VeinTest.accuracy(key, 'spikes') == '[1.0, 0.0]' ? true
            : 'props ' + e.VeinTest.props(key, 'spikes').size() + ', in hand ' + e.items(a, e.Items.POINTED_DRIPSTONE) + ', accuracy ' + e.VeinTest.accuracy(key, 'spikes')
        }, 'a spike too close is set under lenient placement, and scores 0 (the author\'s B)')
        t.after(3, function () {
          e.check('three, the minimum', function () {
            e.clickAt(a, rec().get(), e.SPIKES_SCENE, ideal1, true)
            var v = rec().get()
            var s = e.step(v, 'spikes')
            var score = s.score().isPresent() ? s.score().getAsDouble() : -1
            return e.state(v, 'spikes') == 'PASSED' && Math.abs(score - 2 / 3) < 1e-9 && e.items(a, e.Items.POINTED_DRIPSTONE) == 0 ? true
              : 'spikes ' + e.state(v, 'spikes') + ' ' + score + ', in hand ' + e.items(a, e.Items.POINTED_DRIPSTONE) + ', accuracy ' + e.VeinTest.accuracy(key, 'spikes')
          }, 'the third spike (the minimum, though the input says two) passes the step with its accuracy: 2 of 3')
          t.poll(1, function () {
            if (Number(e.VeinTest.now()) < Number(e.VeinTest.showEnd(key, 'memory'))) return false
            e.check('the radius', function () {
              var f0 = e.VeinTest.flash(key, 'memory', 0)
              var f1 = e.VeinTest.flash(key, 'memory', 1)
              if (f0 == null || f1 == null) return 'no flashes to answer (memory ' + e.state(rec().get(), 'memory') + ', flashes ' + e.VeinTest.flashes(key, 'memory') + ')'
              e.clickAt(a, rec().get(), e.RECALL_SCENE, e.VeinTest.offset(f0, f0.u() > 0.5 ? -0.2 : 0.2), false)    // 0.2 from the notch: right
              e.clickAt(a, rec().get(), e.RECALL_SCENE, e.VeinTest.offset(f1, f1.u() > 0.5 ? -0.4 : 0.4), false)    // 0.4 from it: wrong
              var v = rec().get()
              var s = e.step(v, 'memory')
              var score = s.score().isPresent() ? s.score().getAsDouble() : -1
              return e.state(v, 'memory') == 'PASSED' && Math.abs(score - 1 / 6) < 1e-9 ? true
                : 'memory ' + e.state(v, 'memory') + ' ' + score + ', answers ' + e.VeinTest.answers(key, 'memory') + ', flashes ' + e.VeinTest.flashes(key, 'memory')
            }, 'on the notches a click 0.2 from the flash is right and one 0.4 away wrong (radius 0.3): the attempt ends at 1 of 6')
            t.after(30, function () {
              e.check('harvested', function () {
                return !rec().isPresent() && e.items(a, e.Items.WET_SPONGE) == 5 && e.items(a, e.Items.POINTED_DRIPSTONE) == 3 ? true
                  : 'record ' + rec().isPresent() + ', sponge ' + e.items(a, e.Items.WET_SPONGE) + ', spikes ' + e.items(a, e.Items.POINTED_DRIPSTONE)
              }, 'the drive ends, the vein is harvested and all three spikes come back')
              var log = e.Sender.sentForTest('v9_watch')
              var lines = []
              for (var i = 0; i < log.size(); i++) lines.push(String(log.get(i)))
              t.log('watcher: ' + lines.join(' | '))
              function seen(s) { for (var i = 0; i < lines.length; i++) if (lines[i].indexOf(s) >= 0) return true; return false }
              e.check('V10 spikes seen', function () {
                return seen('accuracy=1 ideals=') && seen('accuracy=2 ') && seen('accuracy=3 ') ? true : lines.length + ' lines'
              }, 'the watcher received the ideal places and each spike\'s accuracy as it was set')
              e.check('V10 memory seen', function () {
                return seen('flashes=6 answers=0') && seen('flashes=6 answers=2') ? true : lines.length + ' lines'
              }, 'the watcher received the flashes (their sequence and showing time) and the answers as they were given')
              e.check('V10 control', function () {
                return e.Sender.sentForTest('v9_nowatch').isEmpty() ? true : 'got ' + e.Sender.sentForTest('v9_nowatch')
              }, 'a stand-in that never watched the chunk received nothing')
              t.fromRows('Stint 0.3.0 tier 2')
            })
            return true
          })
        })
      })
      return true
    })
  }
}
