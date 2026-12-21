// Stint 0.1.0's core on a headless server (B-142; suite/stint/docs/testing.md, module T). Each test has a chunk of its
// own at y 150 in the overworld, forceloaded for the run, and stand-ins of its own (the runner starts every test at once).
// Needs -Dstint.test=true and -Dheddle.test=true; without them every row says skipped.
//   T1 files      the test files load; a target file with no floor and an ore file whose sequence can fail are refused
//   T2 the mark   a mark through Heddle's own path begins a stint (the note arrives as Stint's client builds it); the
//                 record opens from any member, with Richness drawn; a second stand-in is refused while the first holds,
//                 and takes over when the first's session ends; ending a session leaves the stint in play; the guard:
//                 a survival break of an ore record's bedrock refused, a creative one allowed and the record gone
//   T3 steps      inputs drawn, returned on completion where the step says so and not otherwise; a stint failing loses
//                 them; a step lacking its inputs is refused and stays pending; no return to pending; the live session
//                 stub fails its stint at its deadline
//   T4 the clock  a time-gated step (300 ticks) whose deadline passes while its chunk is unloaded resolves (deadline passed) when it
//                 loads again
//   T6 an entity  a cow's record survives its chunk unloading and ends (target gone) when the cow is killed
//   T7 a zone     a held zone: an unnamed change in its watched air does not fail it (C12), a changed ground block does;
//                 water flowing in fails another; a pig walking across fails nothing
//   T8 the yield  a completed pumpkin blob gives pumpkins carrying its Richness as faetouched:h3_purity (Qualia); with
//                 Qualia absent (--drop-mod qualia) the yield is plain
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_t2_forced'] = ['execute in minecraft:overworld run forceload remove 320 0 335 15']
TEST_WORLD_RESTORES['tw_t3_forced'] = ['execute in minecraft:overworld run forceload remove 352 0 367 15']
TEST_WORLD_RESTORES['tw_t4_forced'] = ['execute in minecraft:overworld run forceload remove 1216 0 1231 15']
TEST_WORLD_RESTORES['tw_t6_forced'] = ['execute in minecraft:overworld run forceload remove 1344 0 1359 15']
TEST_WORLD_RESTORES['tw_t7_forced'] = ['execute in minecraft:overworld run forceload remove 480 0 495 15']
TEST_WORLD_RESTORES['tw_t8_forced'] = ['execute in minecraft:overworld run forceload remove 512 0 527 15']

TEST_WORLD_TESTS['T1'] = {
  id: 'T1', title: 'Stint 0.1.0: target and sequence files, and the load checks', from: 'systems suite phase 2b, segment 3 (B-142)',
  timeout: 10 * 20, expect: 1,
  run: function (t) {
    var e = stintEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var data = e.StintMod.data()
    var want = ['t_clay', 't_hay', 't_pumpkin', 't_target', 't_sponge', 't_bedrock', 't_zone', 't_cow']
    e.check('loaded', function () {
      var missing = want.filter(function (n) { return !data.target(e.id('faetouched:' + n)).isPresent() })
      return missing.length == 0 ? true : 'missing ' + missing.join(', ') + '; refused ' + data.refused()
    }, 'the eight test target files and their sequences load')
    e.check('refused', function () {
      var text = String(data.refused())
      var noFloor = text.indexOf('faetouched:t_no_floor') >= 0 && text.indexOf('"floor" is required') >= 0
      var oreFails = text.indexOf('faetouched:t_ore_fails') >= 0 && text.indexOf('floor') >= 0 && text.indexOf('fail_stint') >= 0
      return noFloor && oreFails && !data.target(e.id('faetouched:t_no_floor')).isPresent() && !data.target(e.id('faetouched:t_ore_fails')).isPresent()
        ? true : text
    }, 'a target file with no floor, and an ore file whose sequence names fail_stint, are refused with their reasons')
    e.check('ore flag', function () { return data.target(e.id('faetouched:t_bedrock')).get().ore() === true ? true : 'not ore' }, 'the bedrock file is on the floor')
    t.fromRows('Stint 0.1.0 files')
  }
}

TEST_WORLD_TESTS['T2'] = {
  id: 'T2', title: 'Stint 0.1.0: the mark, the record, the session and the guard', from: 'systems suite phase 2b, segment 3 (B-142)',
  timeout: 30 * 20, expect: 4,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = stintEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_t2_forced', 320, 0, 335, 15)
    var a = e.standIn('t2_first', '0000000000d1', 324.5, 151, 4.5)
    var b = e.standIn('t2_second', '0000000000d2', 325.5, 151, 4.5)
    t.data.cleanup = function () {
      ;[a, b].forEach(function (p) { e.HeddleApi.activities().list(p).forEach(function (v) { e.HeddleApi.activities().get(p, v.kind(), v.key()).ifPresent(function (x) { x.end() }) }) })
      unforce()
    }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(324, 150, 4))) return false
      for (var x = 322; x <= 332; x++) for (var z = 2; z <= 8; z++) { e.put(x, 149, z, e.Blocks.STONE); e.put(x, 150, z, e.Blocks.AIR); e.put(x, 151, z, e.Blocks.AIR) }
      // a clay blob of three, and a bedrock blob of two
      e.put(324, 150, 4, e.Blocks.CLAY); e.put(325, 150, 4, e.Blocks.CLAY); e.put(325, 150, 5, e.Blocks.CLAY)
      e.put(330, 150, 4, e.Blocks.BEDROCK); e.put(331, 150, 4, e.Blocks.BEDROCK)
      rows()
      return true
    })
    function rows() {
      var dropped = e.markBlock(a, 324, 150, 4)
      e.check('begun', function () {
        var r = e.record(325, 150, 5)
        if (!r.isPresent()) return 'no record (Heddle dropped the report: ' + dropped + ')'
        var v = r.get()
        return v.target().members().size() == 3 && e.state(v, 'mark') == 'PASSED' && e.state(v, 'open') == 'PENDING' && v.numbers().containsKey('richness')
          ? true : 'members ' + v.target().members().size() + ', mark ' + e.state(v, 'mark') + ', open ' + e.state(v, 'open') + ', numbers ' + v.numbers()
      }, 'a mark through Heddle\'s own path begins a stint: the blob\'s three members, mark passed, the next step open, Richness drawn; the record opens from any member')
      e.check('note', function () {
        var n = e.StintMod.noteForTest('t2_first')   // the note the server received, which Stint records under its test switch
        return n != null && String(n) == String(e.MarkNote.text(e.Optional.empty())) ? true : 'the note seen was ' + n
      }, 'Stint\'s note (built by Stint\'s own MarkNote, 0: the stand-in held no record there) arrived with the report')
      e.check('held', function () {
        var before = e.record(324, 150, 4).get()
        e.markBlock(b, 325, 150, 4)
        var after = e.record(324, 150, 4).get()
        var holders = after.holders()
        return holders.size() == 1 && holders.contains(a.getUuid()) && e.state(after, 'open') == 'PENDING'
          ? true : 'holders ' + holders + ' (first ' + a.getUuid() + ')'
      }, 'a second stand-in\'s mark while the first holds the session is refused: the first stays the one holder')
      e.check('session ends, stint stays', function () {
        var v = e.record(324, 150, 4).get()
        e.endSession(a, v)
        var still = e.record(324, 150, 4)
        return still.isPresent() && still.get().holders().isEmpty() && !still.get().released() ? true : 'record ' + still.isPresent() + ', holders ' + (still.isPresent() ? still.get().holders() : '-')
      }, 'ending the holder\'s session (leaving) leaves the stint in play, with no holder: no act of a player\'s ends it')
      e.check('takes over', function () {
        e.markBlock(b, 325, 150, 4)
        var v = e.record(324, 150, 4).get()
        return v.holders().size() == 1 && v.holders().contains(b.getUuid()) ? true : 'holders ' + v.holders()
      }, 'once the first has left, the second stand-in takes the session over, the stint resumed')
      e.check('finishes', function () {
        var v = e.record(324, 150, 4).get()
        var r = e.act(b, v, 'open', 1.0)
        var gone = !e.record(324, 150, 4).isPresent()
        var clay = e.count(b, e.Items.CLAY_BALL)
        return gone && clay == 12 && String(e.level.getBlockState(e.at(324, 150, 4)).getBlock()) == String(e.Blocks.AIR) ? true : 'act ' + r + ', record gone ' + gone + ', clay balls ' + clay
      }, 'the resumed stint completes: the blob harvested with no tool (12 clay balls for 3 clay) into the inventory of the player who finished it, the record gone')
      // the guard, on an ore record of bedrock (the stand-in steps within reach of it first)
      a.setPos(330.5, 151, 5.5)
      e.markBlock(a, 330, 150, 4)
      e.check('guard', function () {
        var v = e.record(330, 150, 4)
        if (!v.isPresent()) return 'no record on the bedrock'
        a.gameMode.destroyBlock(e.at(331, 150, 4))
        var still = String(e.level.getBlockState(e.at(331, 150, 4)).getBlock()) == String(e.Blocks.BEDROCK)
        return still ? true : 'the bedrock was broken'
      }, 'a survival player\'s break of a member of an ore record is refused')
      e.check('creative break', function () {
        b.setGameMode(e.GameType.CREATIVE)
        b.gameMode.destroyBlock(e.at(331, 150, 4))
        var broken = String(e.level.getBlockState(e.at(331, 150, 4)).getBlock()) == String(e.Blocks.AIR)
        b.setGameMode(e.GameType.SURVIVAL)
        return broken ? true : 'the creative break was refused'
      }, 'a creative player may break a vein block by hand (the author\'s C20), even while another holds it')
      t.after(3, function () {
        e.check('target gone', function () { return !e.record(330, 150, 4).isPresent() ? true : 'the record is still there' },
          'the record whose member a creative player broke ends at the end of the tick (target gone)')
        t.fromRows('Stint 0.1.0 mark and session')
      })
    }
  }
}

TEST_WORLD_TESTS['T3'] = {
  id: 'T3', title: 'Stint 0.1.0: steps, inputs, failing and the live session stub', from: 'systems suite phase 2b, segment 3 (B-142)',
  timeout: 40 * 20, expect: 5,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = stintEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_t3_forced', 352, 0, 367, 15)
    var p = e.standIn('t3_player', '0000000000d3', 354.5, 151, 4.5)
    var poor = e.standIn('t3_poor', '0000000000d4', 360.5, 151, 4.5)
    t.data.cleanup = function () {
      ;[p, poor].forEach(function (q) { e.HeddleApi.activities().list(q).forEach(function (v) { e.HeddleApi.activities().get(q, v.kind(), v.key()).ifPresent(function (x) { x.end() }) }) })
      unforce()
    }
    function give(q, item, n) { q.getInventory().add(new e.ItemStack(item, n)) }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(354, 150, 4))) return false
      for (var x = 352; x <= 366; x++) for (var z = 2; z <= 12; z++) { e.put(x, 149, z, e.Blocks.STONE); e.put(x, 150, z, e.Blocks.AIR); e.put(x, 151, z, e.Blocks.AIR) }
      e.put(354, 150, 4, e.Blocks.HAY_BLOCK)     // completes
      e.put(354, 150, 8, e.Blocks.HAY_BLOCK)     // fails
      e.put(360, 150, 4, e.Blocks.HAY_BLOCK)     // lacking inputs
      e.put(364, 150, 4, e.Blocks.SPONGE)        // the live session stub
      rows()
      return true
    })
    function rows() {
      give(p, e.Items.STICK, 4); give(p, e.Items.FLINT, 2)
      e.markBlock(p, 354, 150, 4)
      e.check('drawn', function () {
        var v = e.record(354, 150, 4).get()
        return e.state(v, 'take') == 'PENDING' && v.inputs().size() == 1 && e.count(p, e.Items.STICK) == 2 ? true
          : 'take ' + e.state(v, 'take') + ', inputs ' + v.inputs() + ', sticks left ' + e.count(p, e.Items.STICK)
      }, 'the step that takes inputs drew its two sticks when it began, written into the record')
      e.check('server only', function () {
        var v = e.record(354, 150, 4).get()
        var r = e.StintMod.engine().act(p, v.identity(), 'take', new e.Score(1.0), Java.loadClass('dev.acemagex.stint.api.ActSource').CLIENT, false)
        var w = e.record(354, 150, 4).get()
        return String(r).indexOf('stint.act.server_only') >= 0 && e.state(w, 'take') == 'PENDING' ? true : 'act ' + r + ', take ' + e.state(w, 'take')
      }, 'an act from a client on a begun, open step is refused because its type takes none from clients, and changes nothing')
      e.check('no return to pending', function () {
        var v = e.record(354, 150, 4).get()
        e.act(p, v, 'take', 1.0)
        var again = e.act(p, e.record(354, 150, 4).get(), 'take', 1.0)
        var w = e.record(354, 150, 4).get()
        return e.state(w, 'take') == 'PASSED' && String(again).indexOf('Refused') >= 0 && e.state(w, 'finish') == 'PENDING' && e.count(p, e.Items.FLINT) == 1
          ? true : 'take ' + e.state(w, 'take') + ', a second act ' + again + ', flint ' + e.count(p, e.Items.FLINT)
      }, 'a passed step cannot be played again (refused, still passed); the next step drew its flint')
      e.check('returned', function () {
        e.act(p, e.record(354, 150, 4).get(), 'finish', 1.0)
        var sticks = e.count(p, e.Items.STICK)
        var flint = e.count(p, e.Items.FLINT)
        return !e.record(354, 150, 4).isPresent() && sticks == 4 && flint == 1 && e.count(p, e.Items.HAY_BLOCK) == 1
          ? true : 'record ' + e.record(354, 150, 4).isPresent() + ', sticks ' + sticks + ', flint ' + flint + ', hay ' + e.count(p, e.Items.HAY_BLOCK)
      }, 'on completion the sticks (returns on_complete) come back, the flint (never) does not, and the hay is harvested')
      // failing: a second hay blob, the stint fails on the finish step and loses both inputs
      var dropped8 = e.markBlock(p, 354, 150, 8)
      e.check('failed loses inputs', function () {
        if (!e.record(354, 150, 8).isPresent()) return 'the second hay blob was not marked (Heddle: ' + dropped8 + ')'
        e.act(p, e.record(354, 150, 8).get(), 'take', 1.0)
        var before = { sticks: e.count(p, e.Items.STICK), flint: e.count(p, e.Items.FLINT) }
        e.act(p, e.record(354, 150, 8).get(), 'finish', -1.0)
        var after = { sticks: e.count(p, e.Items.STICK), flint: e.count(p, e.Items.FLINT) }
        var blockLeft = String(e.level.getBlockState(e.at(354, 150, 8)).getBlock()) == String(e.Blocks.HAY_BLOCK)
        return !e.record(354, 150, 8).isPresent() && after.sticks == before.sticks && after.flint == before.flint && blockLeft
          ? true : 'record ' + e.record(354, 150, 8).isPresent() + ', before ' + JSON.stringify(before) + ', after ' + JSON.stringify(after) + ', hay left ' + blockLeft
      }, 'a step failing with fail_stint ends the stint: its drawn sticks and flint are not given back, the hay stays')
      e.markBlock(poor, 360, 150, 4)
      e.check('lacking', function () {
        var v = e.record(360, 150, 4).get()
        var r = e.act(poor, v, 'take', 1.0)
        var w = e.record(360, 150, 4).get()
        return e.state(w, 'take') == 'PENDING' && String(r).indexOf('Refused') >= 0 && w.inputs().size() == 0 ? true : 'take ' + e.state(w, 'take') + ', act ' + r
      }, 'with no sticks the step that needs them does not begin (an act on it is refused) and stays pending: it never fails for it')
      p.setPos(362.5, 151, 4.5)
      var LiveBox = Java.loadClass('net.minecraft.world.level.levelgen.structure.BoundingBox')
      var LiveTouched = Java.loadClass('dev.acemagex.heddle.api.Touched$Box')
      var droppedLive = e.StintApi.stints().begin(p, e.id('faetouched:t_sponge'), new LiveTouched(new LiveBox(364, 150, 4, 364, 150, 4)))
      e.check('live begun', function () {
        var v = e.record(364, 150, 4)
        return v.isPresent() && e.state(v.get(), 'session') == 'PENDING' && e.step(v.get(), 'session').deadline().isPresent() ? true : 'record ' + v.isPresent() + ' (begin: ' + droppedLive + ')'
      }, 'the live session begins on a staked zone, its 40-tick deadline set')
      t.after(50, function () {
        e.check('live stub', function () {
          return !e.record(364, 150, 4).isPresent() && String(e.level.getBlockState(e.at(364, 150, 4)).getBlock()) == String(e.Blocks.SPONGE)
            ? true : 'record ' + e.record(364, 150, 4).isPresent()
        }, 'the live session fails its stint at its 40-tick deadline (the test mechanic\'s default), no harvest')
        t.fromRows('Stint 0.1.0 steps')
      })
    }
  }
}

TEST_WORLD_TESTS['T4'] = {
  id: 'T4', title: 'Stint 0.1.0: a deadline passing while its chunk is unloaded', from: 'systems suite phase 2b, segment 3 (B-142)',
  timeout: 60 * 20, expect: 8,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = stintEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_t4_forced', 1216, 0, 1231, 15)
    var p = e.standIn('t4_player', '0000000000d5', 1220.5, 151, 4.5)
    t.data.cleanup = function () {
      e.HeddleApi.activities().list(p).forEach(function (v) { e.HeddleApi.activities().get(p, v.kind(), v.key()).ifPresent(function (x) { x.end() }) })
      unforce()
    }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(1220, 150, 4))) return false
      for (var x = 1218; x <= 1224; x++) for (var z = 2; z <= 6; z++) { e.put(x, 149, z, e.Blocks.STONE); e.put(x, 150, z, e.Blocks.AIR) }
      e.put(1220, 150, 4, e.Blocks.TARGET)
      e.markBlock(p, 1220, 150, 4)
      var v = e.record(1220, 150, 4)
      if (!v.isPresent()) { t.row('opened', 'fail', 'no record'); t.fromRows('Stint 0.1.0 clock'); return true }
      var deadline = e.step(v.get(), 'wait').deadline()
      e.check('opened', function () { return deadline.isPresent() && e.state(v.get(), 'wait') == 'PENDING' ? true : 'deadline ' + deadline }, 'the time-gated step opened with a deadline in game time')
      // leave, lift the chunk's forceload and wait for it to unload, past the deadline
      e.endSession(p, v.get())
      p.setPos(0.5, 151, 0.5)
      t.cmd('execute in minecraft:overworld run forceload remove 1216 0 1231 15')
      var asked = e.server.getTickCount()
      t.poll(5, function () {
        var unloaded = !e.level.getChunkSource().hasChunk(76, 0)
        if (!unloaded && e.server.getTickCount() - asked < 400) return false
        e.check('unloaded', function () { return unloaded ? true : 'the chunk stayed loaded' }, 'the chunk unloaded with the step pending')
        t.poll(5, function () {
          if (e.level.getTime() <= deadline.getAsLong() + 5) return false
          var stillPending = e.state(e.record(1220, 150, 4).get(), 'wait') == 'PENDING'
          e.check('waits unloaded', function () { return stillPending ? true : 'resolved while unloaded' }, 'past its deadline, the step waits while its chunk is unloaded')
          t.cmd('execute in minecraft:overworld run forceload add 1216 0 1231 15')
          t.poll(5, function () {
            if (!e.level.getChunkSource().hasChunk(76, 0)) return false
            t.after(25, function () {
              e.check('resolved at load', function () {
                var w = e.record(1220, 150, 4).get()
                var s = e.step(w, 'wait')
                return String(s.state()) == 'FAILED' && String(s.reason().orElse(null)) == 'DEADLINE_PASSED' && e.state(w, 'last') == 'PENDING'
                  ? true : 'wait ' + s.state() + ' ' + s.reason() + ', last ' + e.state(w, 'last')
              }, 'when its chunk loads, the step resolves: failed, deadline passed (count_as_missed), and the next step opens')
              t.fromRows('Stint 0.1.0 clock')
            })
            return true
          })
          return true
        })
        return true
      })
      return true
    })
  }
}

TEST_WORLD_TESTS['T6'] = {
  id: 'T6', title: 'Stint 0.1.0: an entity target', from: 'systems suite phase 2b, segment 3 (B-142)',
  timeout: 60 * 20, expect: 8,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = stintEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_t6_forced', 1344, 0, 1359, 15)
    var p = e.standIn('t6_player', '0000000000d6', 1348.5, 151, 4.5)
    var cow = null
    t.data.cleanup = function () {
      e.HeddleApi.activities().list(p).forEach(function (v) { e.HeddleApi.activities().get(p, v.kind(), v.key()).ifPresent(function (x) { x.end() }) })
      if (cow != null) try { cow.discard() } catch (err) { }
      unforce()
    }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(1348, 150, 4))) return false
      for (var x = 1346; x <= 1354; x++) for (var z = 2; z <= 8; z++) { e.put(x, 149, z, e.Blocks.STONE); e.put(x, 150, z, e.Blocks.AIR); e.put(x, 151, z, e.Blocks.AIR) }
      cow = Java.loadClass('net.minecraft.world.entity.EntityType').COW.create(e.level)
      cow.setNoAi(true)
      cow.setPos(1350.5, 150, 4.5)
      e.level.addFreshEntity(cow)
      t.after(2, function () {
        e.markEntity(p, cow)
        e.check('marked', function () {
          var v = e.records().of(cow)
          return v.isPresent() && e.state(v.get(), 'mark') == 'PASSED' && v.get().identity().dimension().isEmpty() ? true : 'record ' + v.isPresent() // kubejs-lint-ignore dimension: TargetIdentity.dimension(), Heddle's identity, not a Level
        }, 'a right-click on the cow (an entity report) begins a stint on it; its identity has no dimension')
        var uuid = cow.getUuid()
        var identity = e.records().of(cow).get().identity()
        e.endSession(p, e.records().of(cow).get())
        p.setPos(0.5, 151, 0.5)
        t.cmd('execute in minecraft:overworld run forceload remove 1344 0 1359 15')
        var asked = e.server.getTickCount()
        t.poll(5, function () {
          var gone = !e.HeddleApi.targets().entity(e.server, uuid).isPresent()
          if (!gone && e.server.getTickCount() - asked < 400) return false
          e.check('unloaded keeps', function () { return gone && e.records().get(identity).isPresent() ? true : 'entity unloaded ' + gone + ', record ' + e.records().get(identity).isPresent() },
            'the cow unloaded with its chunk, and its record stays (a removal that is not a kill)')
          t.cmd('execute in minecraft:overworld run forceload add 1344 0 1359 15')
          t.poll(5, function () {
            var back = e.HeddleApi.targets().entity(e.server, uuid)
            if (!back.isPresent()) return false
            cow = back.get()
            cow.kill()
            t.after(30, function () {
              e.check('killed ends', function () { return !e.records().get(identity).isPresent() ? true : 'the record is still there' },
                'killing the cow ends its record (target gone)')
              t.fromRows('Stint 0.1.0 entity')
            })
            return true
          })
          return true
        })
      })
      return true
    })
  }
}

TEST_WORLD_TESTS['T7'] = {
  id: 'T7', title: 'Stint 0.1.0: a held zone, watched (C12)', from: 'systems suite phase 2b, segment 3 (B-142)',
  timeout: 40 * 20, expect: 6,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = stintEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_t7_forced', 480, 0, 495, 15)
    var p = e.standIn('t7_player', '0000000000d7', 482.5, 151, 1.5)
    var q = e.standIn('t7_other', '0000000000d8', 482.5, 151, 13.5)
    var pig = null
    t.data.cleanup = function () {
      ;[p, q].forEach(function (s) { e.HeddleApi.activities().list(s).forEach(function (v) { e.HeddleApi.activities().get(s, v.kind(), v.key()).ifPresent(function (x) { x.end() }) }) })
      if (pig != null) try { pig.discard() } catch (err) { }
      // the poured source (water, or the lava fallback) is taken away, as H22 does, so it stops flowing off the pad
      if (t.data.poured) try { e.level.setBlockAndUpdate(e.at(481, 150, 11), e.Blocks.AIR.defaultBlockState()) } catch (err) { }
      unforce()
    }
    var BoundingBox = Java.loadClass('net.minecraft.world.level.levelgen.structure.BoundingBox')
    var Touched = Java.loadClass('dev.acemagex.heddle.api.Touched$Box')
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(484, 150, 4))) return false
      for (var x = 480; x <= 494; x++) for (var z = 0; z <= 15; z++) { e.put(x, 148, z, e.Blocks.STONE); e.put(x, 149, z, e.Blocks.STONE); for (var y = 150; y <= 153; y++) e.put(x, y, z, e.Blocks.AIR) }
      // zone A: grass 5 x 5 at y 149, the air above it at y 150 in the zone, and one more layer watched
      for (var ax = 482; ax <= 486; ax++) for (var az = 3; az <= 7; az++) e.put(ax, 149, az, e.Blocks.GRASS_BLOCK)
      for (var bx = 482; bx <= 486; bx++) for (var bz = 9; bz <= 13; bz++) e.put(bx, 149, bz, e.Blocks.GRASS_BLOCK)
      var a = e.StintApi.stints().begin(p, e.id('faetouched:t_zone'), new Touched(BoundingBox.fromCorners(e.at(482, 149, 3), e.at(486, 150, 7))))
      var b = e.StintApi.stints().begin(q, e.id('faetouched:t_zone'), new Touched(BoundingBox.fromCorners(e.at(482, 149, 9), e.at(486, 150, 13))))
      e.check('begun', function () { return String(a).indexOf('Begun') >= 0 && String(b).indexOf('Begun') >= 0 ? true : 'a ' + a + ', b ' + b },
        'a system mod\'s way in (Stints.begin with a staked box) begins two zone stints')
      // a pig walks across zone A
      pig = Java.loadClass('net.minecraft.world.entity.EntityType').PIG.create(e.level)
      pig.setPos(481.5, 150, 5.5)
      e.level.addFreshEntity(pig)
      var step = 0
      t.poll(2, function () {
        step++
        pig.teleportTo(481.5 + step * 0.5, 150, 5.5)
        if (step < 12) return false
        pig.discard()
        pig = null
        t.after(5, function () {
          e.check('walk-through', function () { return e.record(484, 149, 5).isPresent() ? true : 'zone A failed' }, 'a pig walking across the zone fails nothing')
          // an unnamed change in the watched air (as snow or a vine would be): a block set with no cause Heddle can name
          e.level.setBlock(e.at(484, 150, 5), e.Blocks.SNOW.defaultBlockState(), 2)
          t.after(30, function () {
            e.check('unnamed air', function () { return e.record(484, 149, 5).isPresent() ? true : 'zone A failed' },
              'a change with no named cause where the zone expects air does not fail it (the author\'s C12)')
            e.level.setBlockAndUpdate(e.at(483, 149, 4), e.Blocks.DIRT.defaultBlockState())
            t.after(30, function () {
              e.check('ground changed', function () { return !e.record(484, 149, 5).isPresent() ? true : 'zone A still in play' },
                'a ground block of the zone changed fails its stint')
              // a fluid poured beside zone B flows in. A fluid flows only toward the nearest drop within its reach, and the
              // pad's west edge (x 479 is air) is one block from the source: walled north, south and west, as in Heddle's
              // H22, east over zone B is its only way (without the walls both water and lava ran west, B-142's analyst)
              e.put(480, 150, 11, e.Blocks.GLASS); e.put(481, 150, 10, e.Blocks.GLASS); e.put(481, 150, 12, e.Blocks.GLASS)
              var source = e.at(481, 150, 11)
              e.level.setBlockAndUpdate(source, e.Blocks.WATER.defaultBlockState())
              t.data.poured = true
              t.after(40, function () {
                var reached = !e.level.getBlockState(e.at(482, 150, 11)).getFluidState().isEmpty()
                t.log('water: source ' + e.level.getBlockState(source) + ', next block ' + e.level.getBlockState(e.at(482, 150, 11)))
                if (reached || !e.record(484, 149, 11).isPresent()) { fluidRow('water', reached); return }
                // a fallback only: lava ticks every 30 ticks in the overworld, so the 60-tick wait covers it
                e.level.setBlockAndUpdate(source, e.Blocks.LAVA.defaultBlockState())
                t.after(60, function () {
                  t.log('lava: source ' + e.level.getBlockState(source) + ', next block ' + e.level.getBlockState(e.at(482, 150, 11)))
                  fluidRow('lava (water did not flow)', !e.level.getBlockState(e.at(482, 150, 11)).getFluidState().isEmpty())
                })
              })
              function fluidRow(which, reached) {
                // a fluid that never reached the zone tested nothing: the row says so rather than blaming Stint
                e.check('fluid', function () { return !e.record(484, 149, 11).isPresent() ? true : (reached ? 'zone B still in play with fluid in it' : 'no fluid reached zone B: the setup, not Stint') },
                  which + ' flowing into a held zone fails its stint (a named cause, FLUID, in its air)')
                t.fromRows('Stint 0.1.0 zone')
              }
            })
          })
        })
        return true
      })
      return true
    })
  }
}

TEST_WORLD_TESTS['T8'] = {
  id: 'T8', title: 'Stint 0.1.0: a yield with a Qualia outcome, or plain without Qualia', from: 'systems suite phase 2b, segment 3 (B-142)',
  timeout: 20 * 20, expect: 2,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = stintEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_t8_forced', 512, 0, 527, 15)
    var p = e.standIn('t8_player', '0000000000d9', 514.5, 151, 4.5)
    t.data.cleanup = function () {
      e.HeddleApi.activities().list(p).forEach(function (v) { e.HeddleApi.activities().get(p, v.kind(), v.key()).ifPresent(function (x) { x.end() }) })
      unforce()
    }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(514, 150, 4))) return false
      for (var x = 512; x <= 518; x++) for (var z = 2; z <= 6; z++) { e.put(x, 149, z, e.Blocks.STONE); e.put(x, 150, z, e.Blocks.AIR) }
      e.put(514, 150, 4, e.Blocks.PUMPKIN); e.put(515, 150, 4, e.Blocks.PUMPKIN)
      e.markBlock(p, 514, 150, 4)
      var v = e.record(514, 150, 4).get()
      var richness = v.numbers().get('richness')
      e.act(p, v, 'open', 1.0)
      var inv = p.getInventory()
      var pumpkins = []
      for (var i = 0; i < inv.getContainerSize(); i++) { var s = inv.getItem(i); if (s.getItem() == e.Items.PUMPKIN) pumpkins.push(s) }
      if (Platform.isLoaded('qualia')) {
        e.check('qualia', function () {
          if (pumpkins.length == 0) return 'no pumpkins'
          var got = Qualia.read(pumpkins[0], 'faetouched:h3_purity')
          // stored, unless Richness rolled the quale's default (0), which is never stored
          var written = richness == 0 || Qualia.isStored(pumpkins[0], 'faetouched:h3_purity')
          return written && Math.abs(got - richness) < 0.001 ? true : 'purity ' + got + ' (written ' + written + '), richness ' + richness
        }, 'the yield\'s Qualia outcome sets faetouched:h3_purity on the pumpkins to the vein\'s Richness')
      } else {
        e.check('plain', function () {
          var n = 0
          pumpkins.forEach(function (s) { n += s.getCount() })
          return n == 2 ? true : 'pumpkins ' + n
        }, 'with Qualia absent, the Qualia outcome is Heddle\'s stand-in: the yield is plain (two pumpkins)')
      }
      t.fromRows('Stint 0.1.0 yield')
      return true
    })
  }
}
