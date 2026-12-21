// Stint 0.2.0's vein mechanics on a headless server (B-149; suite/stint/docs/testing.md, module V). Each test has a chunk
// of its own at y 150 in the overworld, forceloaded for the run, and stand-ins of its own (the runner starts every test
// at once). Its files are v0_stint_vein_data.js's; its helpers v0a_stint_vein_common.js's. Needs -Dstint.test=true and
// -Dheddle.test=true; without them every row says skipped.
//   V1 tier 1     a moss vein marked; a beat of 6 started on the session; a hit on a block off the vein is not a strike;
//                 three beats hit on the members, three left: the step passes with 0.5, its tally three hits; the stint
//                 completes and the vein is harvested into the inventory
//   V2 tier 2     a honeycomb vein: without spikes the spikes step does not begin and draws nothing; with three, all
//                 three are drawn; a click on a buried face, one too close to a spike and an act off the vein are
//                 refused; three spikes set by clicks (Heddle's pick path); the web made with six notches; five beats hit
//                 on their notches and one at another member, counted missed: 5 of 6; the spikes driven, staggered by 4
//                 ticks; the split effect played at each spike when the drive ends; the vein harvested, the spikes
//                 returned. And V5's rows on the same stint: a second stand-in watching receives a summary for each
//                 spike set, for the beat's hits, for the drive and the choreography's one start message, and a forget
//                 at the end, each read back with the client's own decoder; one that never watched receives nothing
//   V3 failing    a packed mud stint with two spikes set fails at its last step: the spikes are lost (not returned, not
//                 dropped)
//   V4 resuming   a first stand-in draws three spikes, sets one and leaves; a second takes over, finds the spike, sets
//                 the other two, plays the beat (nothing hit), and the vein and all three spikes go to the second
//   V6 leaving    a moss vein: one beat hit, then the session ends: the run ends, the step passes with 1 of 6
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_v1_forced'] = ['execute in minecraft:overworld run forceload remove 1600 0 1615 15']
TEST_WORLD_RESTORES['tw_v2_forced'] = ['execute in minecraft:overworld run forceload remove 1632 0 1647 15']
TEST_WORLD_RESTORES['tw_v3_forced'] = ['execute in minecraft:overworld run forceload remove 1664 0 1679 15']
TEST_WORLD_RESTORES['tw_v4_forced'] = ['execute in minecraft:overworld run forceload remove 1696 0 1711 15']
TEST_WORLD_RESTORES['tw_v6_forced'] = ['execute in minecraft:overworld run forceload remove 1760 0 1775 15']

TEST_WORLD_TESTS['V1'] = {
  id: 'V1', title: 'Stint 0.2.0: the tier-1 vein, marked, struck and harvested', from: 'systems suite phase 2b, segment 4 (B-149)',
  timeout: 40 * 20, expect: 15,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_v1_forced', 1600, 0, 1615, 15)
    var a = e.standIn('v1_player', '0000000000f1', 1603.5, 151, 6.5)
    t.data.cleanup = function () { e.endAll(a); unforce() }
    var key = null
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(1603, 150, 4))) return false
      e.floor(1600, 0, 1610, 10)
      e.put(1602, 150, 4, e.Blocks.MOSS_BLOCK); e.put(1603, 150, 4, e.Blocks.MOSS_BLOCK); e.put(1604, 150, 4, e.Blocks.MOSS_BLOCK)
      e.markBlock(a, 1602, 150, 4)
      e.check('begun', function () {
        var r = e.record(1603, 150, 4)
        if (!r.isPresent()) return 'no record'
        key = e.key(r.get())
        return e.state(r.get(), 'mark') == 'PASSED' && e.state(r.get(), 'strike') == 'PENDING' && e.beatInput(a) != null ? true
          : 'strike ' + e.state(r.get(), 'strike') + ', beat running ' + (e.beatInput(a) != null)
      }, 'the mark begins the stint, and the beat begins on the session: a timed input of kind stint:beat runs')
      if (key == null) { t.fromRows('Stint 0.2.0 tier 1'); return true }
      e.check('off the vein', function () {
        var why = e.hit(a, 0, e.at(1602, 149, 4))
        return String(why).indexOf('does not apply') >= 0 ? true : 'answered ' + why
      }, 'a hit at the stone under the vein is not a strike: Heddle asks Stint\'s handler, which applies only at the record\'s members')
      var next = 0
      var answers = []
      t.poll(1, function () {
        e.heddleTick(a)
        if (next < 3 && e.due(a) >= next) {
          answers.push(String(e.hit(a, next, e.at(1602 + next, 150, 4))))
          next++
        }
        var r = e.record(1603, 150, 4)
        if (!r.isPresent() || e.state(r.get(), 'strike') == 'PENDING') return false
        e.check('share', function () {
          var s = e.step(r.get(), 'strike')
          var score = s.score().isPresent() ? s.score().getAsDouble() : -1
          return Math.abs(score - 0.5) < 1e-9 && e.VeinTest.hits(key, 'strike') == 3 ? true : 'score ' + score + ', hits ' + e.VeinTest.hits(key, 'strike') + ', answers ' + answers
        }, 'three beats of six hit on the members and three left: the step passes with the share hit, 0.5, its tally three hits')
        // the second beat, straight after: its own run starts (Heddle holds one run per owner), and its one beat is hit
        var second = null
        t.poll(1, function () {
          e.heddleTick(a)
          var v = e.record(1603, 150, 4)
          if (!v.isPresent()) return false
          if (second == null && e.beatInput(a) != null && e.state(v.get(), 'strike2') == 'PENDING') second = String(e.hit(a, 0, e.at(1603, 150, 4)))
          if (e.state(v.get(), 'strike2') == 'PENDING') return false
          e.check('beat after beat', function () {
            var s = e.step(v.get(), 'strike2')
            var score = s.score().isPresent() ? s.score().getAsDouble() : -1
            return score == 1 && second == 'null' ? true : 'strike2 ' + e.state(v.get(), 'strike2') + ' ' + score + ', hit answered ' + second
          }, 'a second beat straight after the first starts its own run (the first\'s leftover run stopped) and passes with its one beat hit')
          e.check('harvest', function () {
            e.act(a, v.get(), 'finish', 1.0)
            return !e.record(1603, 150, 4).isPresent() && e.items(a, e.Items.MOSS_BLOCK) == 3 ? true
              : 'record there ' + e.record(1603, 150, 4).isPresent() + ', moss ' + e.items(a, e.Items.MOSS_BLOCK)
          }, 'the stint completes and the vein is harvested with no tool into the inventory (three moss blocks)')
          t.fromRows('Stint 0.2.0 tier 1')
          return true
        })
        return true
      })
      return true
    })
  }
}

TEST_WORLD_TESTS['V6'] = {
  id: 'V6', title: 'Stint 0.2.0: leaving mid-beat keeps what was hit', from: 'systems suite phase 2b, segment 4 (B-149)',
  timeout: 30 * 20, expect: 10,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_v6_forced', 1760, 0, 1775, 15)
    var a = e.standIn('v6_player', '0000000000f9', 1763.5, 151, 6.5)
    t.data.cleanup = function () { e.endAll(a); unforce() }
    var key = null
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(1763, 150, 4))) return false
      e.floor(1760, 0, 1770, 10)
      e.put(1762, 150, 4, e.Blocks.MOSS_BLOCK); e.put(1763, 150, 4, e.Blocks.MOSS_BLOCK)
      e.markBlock(a, 1762, 150, 4)
      var r = e.record(1762, 150, 4)
      if (!r.isPresent() || e.beatInput(a) == null) { t.row('begun', 'fail', 'record ' + r.isPresent() + ', beat ' + (e.beatInput(a) != null)); t.fromRows('Stint 0.2.0 leaving'); return true }
      key = e.key(r.get())
      var hit = String(e.hit(a, 0, e.at(1762, 150, 4)))
      e.endSession(a, r.get())
      e.check('left', function () {
        var v = e.record(1762, 150, 4)
        if (!v.isPresent()) return 'no record'
        var s = e.step(v.get(), 'strike')
        var score = s.score().isPresent() ? s.score().getAsDouble() : -1
        return e.state(v.get(), 'strike') == 'PASSED' && Math.abs(score - 1 / 6) < 1e-9 && e.beatInput(a) == null && e.state(v.get(), 'finish') == 'PENDING'
          ? true : 'strike ' + e.state(v.get(), 'strike') + ' ' + score + ', beat running ' + (e.beatInput(a) != null) + ', hit ' + hit
      }, 'one beat hit, then the session ends: the run ends with it, the step passes with 1 of 6 (the beats left missed), and the stint waits at its next step')
      t.fromRows('Stint 0.2.0 leaving')
      return true
    })
  }
}

TEST_WORLD_TESTS['V2'] = {
  id: 'V2', title: 'Stint 0.2.0: the tier-2 vein, spikes, the web, the drive, a watcher', from: 'systems suite phase 2b, segment 4 (B-149)',
  timeout: 60 * 20, expect: 25,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_v2_forced', 1632, 0, 1647, 15)
    var a = e.standIn('v2_player', '0000000000f2', 1636.5, 151, 6.5)
    var w = e.standIn('v2_watch', '0000000000f3', 1637.5, 151, 7.5)
    var none = e.standIn('v2_nowatch', '0000000000f4', 1638.5, 151, 7.5)
    e.Sender.clearForTest('v2_watch')
    e.Sender.clearForTest('v2_nowatch')
    t.data.cleanup = function () { e.endAll(a); unforce() }
    var X = 1634, Y = 150, Z = 4
    var key = null
    function rec() { return e.record(X, Y, Z) }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(X, Y, Z))) return false
      e.floor(1632, 0, 1645, 12)
      for (var i = 0; i < 5; i++) e.put(X + i, Y, Z, e.Blocks.HONEYCOMB_BLOCK)
      e.markBlock(a, X, Y, Z)
      e.check('no spikes, no begin', function () {
        var r = rec()
        if (!r.isPresent()) return 'no record'
        key = e.key(r.get())
        return e.state(r.get(), 'spikes') == 'PENDING' && r.get().inputs().isEmpty() && e.VeinTest.state(key, 'spikes') == null ? true
          : 'spikes ' + e.state(r.get(), 'spikes') + ', inputs ' + r.get().inputs().size() + ', begun ' + (e.VeinTest.state(key, 'spikes') != null)
      }, 'without spikes the required spikes step does not begin: pending, nothing drawn, no state')
      if (key == null) { t.fromRows('Stint 0.2.0 tier 2'); return true }
      // the watcher starts watching the vein's chunk, as ChunkWatchEvent.Sent would make it (V5)
      e.StintMod.senderForTest().watchForTest(w, e.level, new e.ChunkPos(e.at(X, Y, Z)))
      e.give(a, e.Items.POINTED_DRIPSTONE, 3)
      e.markBlock(a, X, Y, Z)
      e.check('drawn', function () {
        var r = rec().get()
        return r.inputs().size() == 1 && r.inputs().get(0).getCount() == 3 && e.items(a, e.Items.POINTED_DRIPSTONE) == 0 && e.VeinTest.state(key, 'spikes') != null
          ? true : 'inputs ' + r.inputs() + ', in hand ' + e.items(a, e.Items.POINTED_DRIPSTONE)
      }, 'with three spikes the step begins and draws all three into the record')
      var U = e.Direction.UP, S = e.Direction.SOUTH, D = e.Direction.DOWN
      e.check('refusals', function () {
        var r = rec().get()
        e.click(a, r, 1, D, 0.5, 0.5)                         // the stone floor buries the down face
        var buried = e.VeinTest.props(key, 'spikes').size()
        e.click(a, r, 0, U, 0.25, 0.25)                       // the first spike, cell (0, 0) of the first member's top
        e.click(a, r, 0, U, 0.75, 0.75)                       // cell (1, 1), 0.71 blocks from it: too close (1.5)
        var close = e.VeinTest.props(key, 'spikes').size()
        var off = e.StintApi.stints().act(a, r.identity(), 'spikes', new e.Place(e.at(X + 9, Y, Z), U, 0.25, 0.25))
        var offProps = e.VeinTest.props(key, 'spikes').size()
        return buried == 0 && close == 1 && offProps == 1 ? true : 'after buried ' + buried + ', after too close ' + close + ', after off the vein ' + offProps + ' (' + off + ')'
      }, 'a click on a buried face, one too close to a spike, and an act off the vein each set nothing')
      // the other two spikes a few ticks apart, as a player sets them: Stint sends a record's changes once a tick, so a
      // watcher sees one summary for each (three clicks in one tick would reach it as one summary with three props)
      t.after(3, function () {
      e.click(a, rec().get(), 4, U, 0.75, 0.75)                // the last member's top, cell (1, 1)
      t.after(3, function () {
      e.click(a, rec().get(), 2, S, 0.25, 0.75)                // the middle member's south face, cell (0, 1)
      e.check('set', function () {
        var v = rec().get()
        return e.VeinTest.props(key, 'spikes').size() == 3 && e.state(v, 'spikes') == 'PASSED' && e.state(v, 'strike') == 'PENDING' && e.beatInput(a) != null
          ? true : 'props ' + e.VeinTest.props(key, 'spikes') + ', spikes ' + e.state(v, 'spikes') + ', beat running ' + (e.beatInput(a) != null)
      }, 'three spikes set by clicks through Heddle\'s pick path: the step passes, and the beat begins along their web')
      e.check('web', function () {
        var web = e.VeinTest.web(key, 'strike')
        return web != null && web.notches().size() == 6 ? true : 'web ' + web
      }, 'the web joins the three spikes over the vein\'s faces in a loop, with two notches a gap: six')
      var next = 0
      var answers = []
      var drove = false
      t.poll(1, function () {
        e.heddleTick(a)
        if (next < 6 && e.due(a) >= next) {
          var right = e.VeinTest.notchBlock(key, 'strike', next)
          var pos = right
          if (next == 1) {
            // beat 1 at another member than its notch: Heddle takes it, Stint's tally counts it missed
            for (var m = 0; m < 5; m++) if (!e.at(X + m, Y, Z).equals(right)) { pos = e.at(X + m, Y, Z); break }
          }
          answers.push(next + ':' + e.hit(a, next, pos))
          next++
        }
        var r = rec()
        if (!r.isPresent()) return false
        if (!drove && e.state(r.get(), 'strike') != 'PENDING') {
          drove = true
          e.check('five of six', function () {
            var s = e.step(r.get(), 'strike')
            var score = s.score().isPresent() ? s.score().getAsDouble() : -1
            return Math.abs(score - 5 / 6) < 1e-9 ? true : 'score ' + score + ', hits ' + e.VeinTest.hits(key, 'strike') + ', answers ' + answers
          }, 'five beats hit on their notches, one at another member counted missed: the step passes with 5 of 6')
          e.check('staggered', function () {
            var p = e.VeinTest.props(key, 'spikes')
            if (p.size() != 3) return 'props ' + p
            var starts = []
            for (var i = 0; i < 3; i++) {
              var f = String(p.get(i)).split(' ')
              if (f[1] != 'driven') return 'props ' + p
              starts.push(Number(f[2]))
            }
            return starts[1] - starts[0] == 4 && starts[2] - starts[1] == 4 ? true : 'starts ' + starts
          }, 'the drive moves each spike in, staggered by 4 ticks from one start, as every watcher draws them')
          t.after(30, function () {
            e.check('split and harvest', function () {
              return !rec().isPresent() && e.VeinTest.effects(key) == 3 && e.items(a, e.Items.HONEYCOMB_BLOCK) == 5 && e.items(a, e.Items.POINTED_DRIPSTONE) == 3
                ? true : 'record there ' + rec().isPresent() + ', effects ' + e.VeinTest.effects(key) + ', honeycomb ' + e.items(a, e.Items.HONEYCOMB_BLOCK) + ', spikes ' + e.items(a, e.Items.POINTED_DRIPSTONE)
            }, 'when the drive ends the split plays at each spike (three effect calls), the vein is harvested and the three spikes come back')
            var log = e.Sender.sentForTest('v2_watch')
            var lines = []
            for (var i = 0; i < log.size(); i++) lines.push(String(log.get(i)))
            t.log('watcher: ' + lines.join(' | '))
            function seen(fn) { for (var i = 0; i < lines.length; i++) if (fn(lines[i])) return true; return false }
            e.check('V5 spikes seen', function () {
              return seen(function (l) { return l.indexOf('props=1 ') >= 0 }) && seen(function (l) { return l.indexOf('props=2 ') >= 0 }) && seen(function (l) { return l.indexOf('props=3 ') >= 0 })
                ? true : lines.length + ' lines'
            }, 'the watcher received a summary as each spike was set (one, two, three props), read back with the client\'s decoder')
            e.check('V5 beat seen', function () {
              return seen(function (l) { return l.indexOf('hits=5') >= 0 }) && seen(function (l) { return l.indexOf('hits=1') >= 0 }) ? true : lines.length + ' lines'
            }, 'the watcher received the beat\'s tally as it grew (a summary with one hit, and with five)')
            e.check('V5 drive seen', function () {
              return seen(function (l) { return l.indexOf('choreography stint:drive') == 0 }) && seen(function (l) { return l.indexOf('playing=stint:drive') >= 0 }) && seen(function (l) { return l.indexOf('forget') == 0 })
                ? true : lines.length + ' lines'
            }, 'the watcher received the drive\'s one start message, a summary while it played, and a forget when the stint ended')
            e.check('V5 control', function () {
              return e.Sender.sentForTest('v2_nowatch').isEmpty() ? true : 'got ' + e.Sender.sentForTest('v2_nowatch')
            }, 'a stand-in that never watched the chunk received nothing')
            t.fromRows('Stint 0.2.0 tier 2')
          })
          return true
        }
        return false
      })
      })
      })
      return true
    })
  }
}

TEST_WORLD_TESTS['V3'] = {
  id: 'V3', title: 'Stint 0.2.0: a stint failed loses its spikes', from: 'systems suite phase 2b, segment 4 (B-149)',
  timeout: 20 * 20, expect: 5,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_v3_forced', 1664, 0, 1679, 15)
    var a = e.standIn('v3_player', '0000000000f5', 1666.5, 151, 6.5)
    t.data.cleanup = function () { e.endAll(a); unforce() }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(1666, 150, 4))) return false
      e.floor(1664, 0, 1675, 10)
      e.put(1666, 150, 4, e.Blocks.PACKED_MUD); e.put(1667, 150, 4, e.Blocks.PACKED_MUD)
      e.give(a, e.Items.POINTED_DRIPSTONE, 2)
      e.markBlock(a, 1666, 150, 4)
      var r = e.record(1666, 150, 4)
      e.check('set', function () {
        if (!r.isPresent()) return 'no record'
        e.click(a, r.get(), 0, e.Direction.UP, 0.25, 0.25)
        e.click(a, e.record(1666, 150, 4).get(), 1, e.Direction.UP, 0.75, 0.75)
        var v = e.record(1666, 150, 4).get()
        return e.state(v, 'spikes') == 'PASSED' && e.items(a, e.Items.POINTED_DRIPSTONE) == 0 ? true : 'spikes ' + e.state(v, 'spikes') + ', in hand ' + e.items(a, e.Items.POINTED_DRIPSTONE)
      }, 'two spikes drawn and set')
      if (!r.isPresent()) { t.fromRows('Stint 0.2.0 failing'); return true }
      e.act(a, e.record(1666, 150, 4).get(), 'finish', -1)
      t.after(3, function () {
        e.check('lost', function () {
          var floor = e.onFloor(1660, 145, 0, 1675, 160, 12, e.Items.POINTED_DRIPSTONE)
          return !e.record(1666, 150, 4).isPresent() && e.items(a, e.Items.POINTED_DRIPSTONE) == 0 && floor == 0 ? true
            : 'record there ' + e.record(1666, 150, 4).isPresent() + ', in hand ' + e.items(a, e.Items.POINTED_DRIPSTONE) + ', on the floor ' + floor
        }, 'the last step fails the stint: the record ends and the spikes are lost, neither returned nor dropped')
        t.fromRows('Stint 0.2.0 failing')
      })
      return true
    })
  }
}

TEST_WORLD_TESTS['V4'] = {
  id: 'V4', title: 'Stint 0.2.0: a second stand-in resumes a tier-2 vein', from: 'systems suite phase 2b, segment 4 (B-149)',
  timeout: 50 * 20, expect: 20,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_v4_forced', 1696, 0, 1711, 15)
    var a = e.standIn('v4_first', '0000000000f6', 1700.5, 151, 6.5)
    var b = e.standIn('v4_second', '0000000000f7', 1700.5, 151, 7.5)
    t.data.cleanup = function () { e.endAll(a); e.endAll(b); unforce() }
    var X = 1698, Y = 150, Z = 4
    var key = null
    function rec() { return e.record(X, Y, Z) }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(X, Y, Z))) return false
      e.floor(1696, 0, 1709, 12)
      for (var i = 0; i < 5; i++) e.put(X + i, Y, Z, e.Blocks.HONEYCOMB_BLOCK)
      e.give(a, e.Items.POINTED_DRIPSTONE, 3)
      e.markBlock(a, X, Y, Z)
      if (!rec().isPresent()) { t.row('begun', 'fail', 'no record'); t.fromRows('Stint 0.2.0 resuming'); return true }
      key = e.key(rec().get())
      e.click(a, rec().get(), 0, e.Direction.UP, 0.25, 0.25)
      e.endSession(a, rec().get())
      e.markBlock(b, X + 1, Y, Z)
      e.check('taken over', function () {
        var v = rec().get()
        return v.holders().size() == 1 && v.holders().contains(b.getUuid()) && e.VeinTest.props(key, 'spikes').size() == 1 ? true
          : 'holders ' + v.holders() + ', props ' + e.VeinTest.props(key, 'spikes')
      }, 'the first stand-in sets one spike and leaves; the second takes over and finds the spike in the record')
      e.click(b, rec().get(), 4, e.Direction.UP, 0.75, 0.75)
      e.click(b, rec().get(), 2, e.Direction.SOUTH, 0.25, 0.75)
      e.check('set by the second', function () {
        var v = rec().get()
        return e.VeinTest.props(key, 'spikes').size() == 3 && e.state(v, 'spikes') == 'PASSED' && e.beatInput(b) != null ? true
          : 'props ' + e.VeinTest.props(key, 'spikes') + ', beat ' + (e.beatInput(b) != null)
      }, 'the second sets the other two from the spikes the first drew, and the beat begins on the second\'s session')
      t.poll(1, function () {
        e.heddleTick(b)
        if (rec().isPresent()) return false
        e.check('to the second', function () {
          return e.items(b, e.Items.HONEYCOMB_BLOCK) == 5 && e.items(b, e.Items.POINTED_DRIPSTONE) == 3 && e.items(a, e.Items.POINTED_DRIPSTONE) == 0 ? true
            : 'second: honeycomb ' + e.items(b, e.Items.HONEYCOMB_BLOCK) + ', spikes ' + e.items(b, e.Items.POINTED_DRIPSTONE) + '; first: spikes ' + e.items(a, e.Items.POINTED_DRIPSTONE)
        }, 'nothing hit, the beat still passes, the drive ends, and the vein and all three spikes go to the second, who finished it')
        t.fromRows('Stint 0.2.0 resuming')
        return true
      })
      return true
    })
  }
}
