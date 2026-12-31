// Heddle 0.7.0's timed input, the server's half (B-123; suite/heddle/docs/testing.md, H16). A headless server has no
// client to judge presses, so the rows play the client's part: they hand hits and mistimed batches to the server's
// checks directly (TimedInputsImpl.receiveHit, receiveMistimed) for a machine's stand-in player, which the service
// accepts only under -Dheddle.test=true (the headless tool's --jvm-prop heddle.test=true). That property also
// registers the activity kind heddle:test_timed (priority 10, claims heddle:beat and heddle:attack, kept through logout,
// death and travel) and the timed input heddle:test_beat (engaged while a pickaxe is held; applies to stone only; writes
// each call into TestTimedHandler.LOG). Without it the rows say skipped. The player's clock follows the level's game
// time, so the rows that need time wait on real ticks and call Heddle's own tick handlers on the stand-in (a run's first
// beat falls one period after its start). The client's half (the beat, judging from the press's own time, suppression
// on the client, the cue) is the person-only check.
//   start refused     a kind without heddle:beat, an ended owner, another player's activity and a second input for one
//                     owner are refused
//   hit accepted      a hit at stone on beat 0 reaches the handler
//   hit refused       dirt, a repeated beat, a beat two ahead, an offset outside the window and a hit while not engaged
//                     are refused
//   suppressed        ordinary mining is suppressed on stone (START cancelled; ABORT passes), not on dirt, and not for
//                     another stand-in sharing the player's UUID (as Create's deployer does)
//   paused            an outranking activity pauses it (no running input, hits refused) and its end resumes it under
//                     a new wire number; a restart in the same moment (travel) starts it again, still one input
//   stop / owner end  stop() ends it STOPPED; ending the activity ends it OWNER_ENDED
//   results counted   a counted run of 4 beats: HIT, NOT_PLAYED, MISTIMED (from a batch), NOT_PLAYED, then COUNTED_OUT
//                     54 ticks after its start, and its spec is cleared from the activity
//   bucket            after a stall, three bunched hits land and a fourth at the same moment is refused
//   restart           a respawn restart keeps the handle, ends nothing, refuses the old wire and continues the numbers
//   logout            logout ends it with LOGOUT and saves the beats left with the activity; the arbiter's logout and
//                     login (ActivitiesImpl.onLogout, onLogin) restore the activity, which starts it again
//   nothing left      a counted run whose last beat fell ends COUNTED_OUT at its resume or at a restart, not a run of 0
//   tick wiring       PlayerTickEvent.Post reaches the service (a counted run ends through the posted event)
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['H16'] = {
  id: 'H16',
  title: 'Heddle 0.7.0: timed input, the server\'s bound, results and life events',
  from: 'systems suite phase 2a, segment 1 (B-123)',
  timeout: 30 * 20,
  expect: 1,
  run: function (t) {
    var Impl, HeddleApi
    try {
      Impl = Java.loadClass('dev.acemagex.heddle.timed.TimedInputsImpl')
      HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi')
    } catch (err) { t.done('skipped', 'Heddle 0.7.0\'s timed input is not there: ' + err); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('heddle.test') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dheddle.test=true: no test kinds, and stand-in players are refused'); return }
    var service = Impl.instance()
    if (service == null) { t.done('skipped', 'no running service'); return }
    var acts = HeddleApi.activities()
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var Items = Java.loadClass('net.minecraft.world.item.Items')
    var ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
    var InteractionHand = Java.loadClass('net.minecraft.world.InteractionHand')
    var GameType = Java.loadClass('net.minecraft.world.level.GameType')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var BeginRequest = Java.loadClass('dev.acemagex.heddle.api.BeginRequest')
    var Beat = Java.loadClass('dev.acemagex.heddle.api.Beat')
    var Spec = Java.loadClass('dev.acemagex.heddle.api.TimedInputSpec')
    var Hit = Java.loadClass('dev.acemagex.heddle.timed.TimedPayloads$Hit')
    var Mistimed = Java.loadClass('dev.acemagex.heddle.timed.TimedPayloads$Mistimed')
    var Log = Java.loadClass('dev.acemagex.heddle.timed.TestTimedHandler')
    var LeftClick = Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$LeftClickBlock')
    var LeftAction = Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$LeftClickBlock$Action')
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    // a stand-in of its own: the runner interleaves tests, and H14's cleanup ends every activity of the shared
    // FakePlayerFactory.getMinecraft player (in the first runs it ended this test's owner mid-row)
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var ID = '00000000-0000-0000-0000-0000000000b7'
    var fake = FakePlayerFactory.get(level, new GameProfile(UUID.fromString(ID), 'h16_player'))
    fake.setGameMode(GameType.SURVIVAL)
    fake.setPos(70.5, 150, 2.5)
    fake.setItemInHand(InteractionHand.MAIN_HAND, new ItemStack(Items.IRON_PICKAXE))   // the test handler engages with a pickaxe
    var TIMED = ResourceLocation.fromNamespaceAndPath('heddle', 'test_timed')
    var LOW = ResourceLocation.fromNamespaceAndPath('heddle', 'test_low')
    var HIGH = ResourceLocation.fromNamespaceAndPath('heddle', 'test_high')
    var BEAT = ResourceLocation.fromNamespaceAndPath('heddle', 'test_beat')
    var stone = new BlockPos(70, 150, 0)
    var dirt = new BlockPos(71, 150, 0)
    level.setBlockAndUpdate(stone, Blocks.STONE.defaultBlockState())
    level.setBlockAndUpdate(dirt, Blocks.DIRT.defaultBlockState())
    var nanos = 0
    function later(ms) { nanos += ms * 1000000; return nanos }
    function kind(r) { return String(r).split('[')[0] }
    // The player's clock is the level's game time plus an offset, so only real server ticks move it (t.after); a
    // stand-in is in no level's tick list, so its tick listeners run only when a row ticks it. The rows call Heddle's own
    // tick handlers rather than ServerPlayer.doTick: a stand-in's full tick reaches other mods' code, and in the
    // 2026-12-09 runs one of them sent it a packet through the common networking library and threw (its connection
    // has no channel).
    function heddleTick() {
      acts.onTick(fake)
      service.onTick(fake)
    }
    function endAll() { acts.list(fake).forEach(function (v) { acts.get(fake, v.kind(), v.key()).ifPresent(function (a) { a.end() }) }) }
    function owner(key) {
      var b = acts.begin(fake, BeginRequest.of(TIMED, key))
      if (kind(b) != 'Started') throw 'begin ' + b
      return b.activity()
    }
    function spec(count) {
      var s = Spec.of(new Beat(8, 2)).suppressMining()
      return count > 0 ? s.beats(count) : s
    }
    function hitAt(input, beat, offset, pos, when) { return service.receiveHit(fake, new Hit(service.wireOf(input), beat, offset, pos, Direction.UP), when) }
    function hit(input, beat, pos) { return hitAt(input, beat, 0.25, pos, later(0)) }
    // a crash inside the player's tick arrives as ReportedException("Ticking player"): name the real cause and where
    function why(err) {
      try {
        var j = err.javaException
        if (j) {
          var c = j.getReport ? j.getReport().getException() : j
          var s = String(c)
          var st = c.getStackTrace()
          for (var i = 0; i < Math.min(5, st.length); i++) s += ' at ' + st[i]
          return s
        }
      } catch (e2) { }
      return String(err)
    }
    function fresh() {
      Log.LOG.clear()
      Log.engaged = true
    }
    function statusOf(got) {
      if (got === true) return 'pass'
      var s = String(got)
      if (s.indexOf('inconclusive') == 0) return 'inconclusive'
      return s.indexOf('threw') == 0 || s.indexOf('cleanup threw') == 0 ? 'error' : 'fail'
    }
    function record(name, got, describe) {
      try { endAll() } catch (err) { got = 'cleanup threw ' + err }
      t.log(name + ': ' + got + ' | log: ' + Log.text())
      t.row(name, statusOf(got), describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    function check(name, fn, describe) {
      var got
      fresh()
      try { got = fn() } catch (err) { got = 'threw ' + why(err) }
      record(name, got, describe)
    }
    // A row that waits on real ticks: body(finish) calls finish(result) once; the next row starts after it.
    function later_row(name, describe, body) {
      return function (next) {
        var done = false
        var finish = function (got) {
          if (done) return
          done = true
          record(name, got, describe)
          next()
        }
        fresh()
        try { body(finish) } catch (err) { finish('threw ' + why(err)) }
      }
    }
    function guarded(finish, fn) {
      return function () {
        try { return fn() } catch (err) { finish('threw ' + why(err)); return true }
      }
    }
    endAll()

    check('start refused', function () {
      var low = acts.begin(fake, BeginRequest.of(LOW, 'x')).activity()
      var noBeat = service.start(fake, BEAT, low, spec(0)).isPresent()
      low.end()
      var ended = service.start(fake, BEAT, low, spec(0)).isPresent()
      var other = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000b6'), 'h16_other'))
      var theirs = acts.begin(other, BeginRequest.of(TIMED, 'o')).activity()
      var foreign = service.start(fake, BEAT, theirs, spec(0)).isPresent()
      theirs.end()
      var a = owner('y')
      var first = service.start(fake, BEAT, a, spec(0)).isPresent()
      var second = service.start(fake, BEAT, a, spec(0)).isPresent()
      return !noBeat && !ended && !foreign && first && !second ? true
        : 'without beat ' + noBeat + ', ended owner ' + ended + ', another player\'s owner ' + foreign + ', first ' + first + ', second ' + second
    }, 'a kind without heddle:beat, an ended owner, another player\'s activity and a second timed input for one owner are refused; the first is started')

    check('hit accepted', function () {
      var input = service.start(fake, BEAT, owner('h'), spec(0)).get()
      var answer = hit(input, 0, stone)                     // early for beat 0, which falls one period after the start
      return answer == null && Log.text() == 'hit 0' && service.running(fake).isPresent() ? true : 'answer ' + answer
    }, 'a hit at stone on beat 0 reaches the handler once')

    check('hit refused', function () {
      var input = service.start(fake, BEAT, owner('r'), spec(0)).get()
      var answers = []
      answers.push(hit(input, 0, dirt))                     // does not apply
      answers.push(hitAt(input, 0, 3.0, stone, later(0)))   // outside the window of 2
      answers.push(hit(input, 0, stone))                    // accepted
      answers.push(hit(input, 0, stone))                    // not above the last accepted
      answers.push(hit(input, 2, stone))                    // beyond the next beat (none due yet)
      Log.engaged = false
      answers.push(hit(input, 1, stone))                    // not engaged
      var a = answers.map(String)
      return a[0].indexOf('does not apply') >= 0 && a[1].indexOf('not inside the window') >= 0 && answers[2] == null && a[3].indexOf('not above') >= 0
        && a[4].indexOf('beyond the next') >= 0 && a[5].indexOf('not engaged') >= 0 && Log.text() == 'hit 0' ? true : 'answers ' + a.join(' / ')
    }, 'a hit at dirt, an offset outside the window, a repeated beat, a beat two ahead and a hit while not engaged are refused; only beat 0 counts')

    check('suppressed', function () {
      service.start(fake, BEAT, owner('s'), spec(0)).get()
      var onStone = service.suppressed(fake, stone, Direction.UP)
      var onDirt = service.suppressed(fake, dirt, Direction.UP)
      var start = new LeftClick(fake, stone, Direction.UP, LeftAction.START)
      service.onLeftClick(start)
      var abort = new LeftClick(fake, stone, Direction.UP, LeftAction.ABORT)
      service.onLeftClick(abort)
      // a machine's stand-in answering the player's UUID (Create's DeployerFakePlayer.getUUID) is another object
      var twin = FakePlayerFactory.get(level, new GameProfile(UUID.fromString(ID), 'h16_twin'))
      twin.setItemInHand(InteractionHand.MAIN_HAND, new ItemStack(Items.IRON_PICKAXE))
      var twinStart = new LeftClick(twin, stone, Direction.UP, LeftAction.START)
      service.onLeftClick(twinStart)
      Log.engaged = false
      var notEngaged = service.suppressed(fake, stone, Direction.UP)
      return onStone && !onDirt && start.isCanceled() && !abort.isCanceled() && !twinStart.isCanceled() && !notEngaged ? true
        : 'stone ' + onStone + ', dirt ' + onDirt + ', START cancelled ' + start.isCanceled() + ', ABORT cancelled ' + abort.isCanceled()
          + ', a twin stand-in\'s START cancelled ' + twinStart.isCanceled() + ', not engaged ' + notEngaged
    }, 'ordinary mining is suppressed on stone while engaged (START cancelled, ABORT passes), not on dirt, not for another stand-in with the player\'s UUID, and not once disengaged')

    check('paused', function () {
      var a = owner('p')
      var input = service.start(fake, BEAT, a, spec(0)).get()
      var wire = service.wireOf(input)
      var high = acts.begin(fake, BeginRequest.of(HIGH, 'q')).activity()
      var pausedNone = !service.running(fake).isPresent() && service.all(fake).size() == 1
      var refused = String(service.receiveHit(fake, new Hit(wire, 0, 0, stone, Direction.UP), later(0)))
      high.end()
      var back = service.running(fake).isPresent() && service.running(fake).get() == input
      var newWire = service.wireOf(input)
      // travel: the arbiter resumed it a moment ago; the restart that follows in the same moment starts it again (the
      // client replaces the run of the same kind and owner), still one input
      service.onRestart(fake)
      var afterRestart = service.wireOf(input)
      var one = service.all(fake).size() == 1 && service.running(fake).isPresent() && service.running(fake).get() == input
      return pausedNone && refused.indexOf('paused') >= 0 && back && newWire != wire && newWire > 0 && afterRestart > newWire && one ? true
        : 'paused and none running ' + pausedNone + ', hit while paused ' + refused + ', resumed ' + back + ', wire ' + wire + ' then ' + newWire
          + ', after a restart in the same moment ' + afterRestart + ', still one input ' + one
    }, 'an outranking activity pauses it (none running, its hits refused); its end resumes the same input under a new wire number; a restart in the same moment starts it again, still one input')

    check('stop / owner end', function () {
      var a = owner('e')
      var input = service.start(fake, BEAT, a, spec(0)).get()
      input.stop()
      var stopped = Log.text() == 'end STOPPED' && !input.running() && !acts.timedOf(a).isPresent()
      var first = Log.text()
      Log.LOG.clear()
      var second = service.start(fake, BEAT, a, spec(0)).get()
      a.end()
      var ownerEnded = Log.text() == 'end OWNER_ENDED' && !second.running()
      return stopped && ownerEnded ? true : 'stopped [' + first + '] ' + stopped + ', owner ended [' + Log.text() + '] ' + ownerEnded
    }, 'stop() ends it STOPPED and clears its spec; ending the activity ends it OWNER_ENDED (no beat has fallen at the start)')

    // ---- the rows that wait on real ticks, one after another ----

    var resultsCounted = later_row('results counted',
      'a counted run of 4 beats (period 8, window 2, grace 20) is scored by the server in beat order and ends by itself 54 ticks after its start (4 periods, the window and the grace)',
      function (finish) {
        var a = owner('c')
        var input = service.start(fake, BEAT, a, spec(4)).get()
        var start = input.startedAt()
        var h = hit(input, 0, stone)
        t.after(17, guarded(finish, function () {            // beats 0 and 1 have fallen: 2 may be reported, 3 not yet
          service.receiveMistimed(fake, new Mistimed(service.wireOf(input), [2, 3], [3.0, 3.0]), later(0))
          var saved = acts.timedOf(a).isPresent()
          var n = 0
          t.poll(1, guarded(finish, function () {
            heddleTick()
            if (input.running() && ++n < 90) return false
            var took = acts.clock(fake) - start
            var want = 'hit 0, result 0 HIT, result 1 NOT_PLAYED, result 2 MISTIMED, result 3 NOT_PLAYED, end COUNTED_OUT'
            var cleared = a.running() && service.all(fake).size() == 0 && !acts.timedOf(a).isPresent()
            finish(h == null && Log.text() == want && took >= 54 && took <= 55 && cleared && saved ? true
              : 'hit ' + h + ', log [' + Log.text() + '], ended after ' + took + ' ticks (want 54), spec saved while running ' + saved + ', owner running with the input and spec gone ' + cleared)
            return true
          }))
          return true
        }))
      })

    var bucket = later_row('bucket',
      'after a stall three bunched hits land, a fourth at the same moment is refused, and one more is taken 200 ms later (burst 3, slack 0.5)',
      function (finish) {
        var input = service.start(fake, BEAT, owner('b'), spec(0)).get()
        t.after(41, guarded(finish, function () {            // beat 4 due
          var at = later(1000)
          var a = [2, 3, 4, 5].map(function (n) { return hitAt(input, n, 0, stone, at) })
          var refill = hitAt(input, 5, 0, stone, later(200))
          finish(a[0] == null && a[1] == null && a[2] == null && String(a[3]).indexOf('too fast') >= 0 && refill == null ? true
            : 'answers ' + a.map(String).join(' / ') + ', after 200 ms ' + refill)
          return true
        }))
      })

    var restart = later_row('restart',
      'a respawn restarts the run under the same handle: no end, the fallen beats resolved NOT_PLAYED, the old wire refused, numbers continuing',
      function (finish) {
        var input = service.start(fake, BEAT, owner('t'), spec(10)).get()
        var wire = service.wireOf(input)
        t.after(17, guarded(finish, function () {            // beats 0 and 1 have fallen
          service.onRestart(fake)
          var same = service.running(fake).isPresent() && service.running(fake).get() == input
          var old = String(service.receiveHit(fake, new Hit(wire, 2, 0, stone, Direction.UP), later(0)))
          var fresh2 = hitAt(input, 2, 0, stone, later(400))
          var log = Log.text()
          finish(same && old.indexOf('no such run') >= 0 && fresh2 == null && log.indexOf('end') < 0 && log.indexOf('result 1 NOT_PLAYED') >= 0
            && log.indexOf('result 2') < 0 && log.indexOf('hit 2') >= 0 && input.spec().beats().getAsInt() == 10 ? true
            : 'same handle ' + same + ', old wire ' + old + ', new wire hit on beat 2 ' + fresh2 + ', log [' + log + ']')
          return true
        }))
      })

    var logout = later_row('logout',
      'logout ends it with LOGOUT and saves the 8 beats left with its activity; the arbiter\'s login restores the activity, which starts it again with them',
      function (finish) {
        var a = owner('l')
        service.start(fake, BEAT, a, spec(10)).get()
        t.after(17, guarded(finish, function () {            // beats 0 and 1 have fallen: 8 left
          // the order of the game's logout listeners: the timed service first, then the arbiter's (which drops the set)
          service.onLogout(fake)
          var saved = acts.timedOf(a)
          var left = saved.isPresent() ? saved.get().getInt('beats_left') : -1
          var endedLogout = Log.text().indexOf('end LOGOUT') >= 0
          acts.onLogout(fake)
          var oldGone = !a.running()
          // the arbiter's login makes the set again from the saved form and tells the service (ActivityObserver.restored)
          acts.onLogin(fake)
          var back = service.running(fake)
          var again = back.isPresent() && back.get().spec().beats().getAsInt() == 8 && String(back.get().owner().key()) == 'l' && back.get().owner().running()
          finish(endedLogout && left == 8 && oldGone && again ? true
            : 'ended LOGOUT ' + endedLogout + ', beats left saved ' + left + ', old handle gone ' + oldGone + ', started again at login with 8 ' + again)
          return true
        }))
      })

    var nothingLeft = later_row('nothing left',
      'a counted run of 1 beat whose beat fell (inside the grace) ends COUNTED_OUT when its owner resumes after a pause, and when a respawn restarts it, instead of starting a run of 0 beats',
      function (finish) {
        var a = owner('n')
        var input = service.start(fake, BEAT, a, spec(1)).get()
        var second = null
        t.after(9, guarded(finish, function () {             // beat 0 has fallen; its grace runs to 30
          // the pause's path
          var high = acts.begin(fake, BeginRequest.of(HIGH, 'k')).activity()
          high.end()
          var paused = !input.running() && Log.text() == 'result 0 NOT_PLAYED, end COUNTED_OUT'
          var first = Log.text()
          // the restart's path: a second owner (the first ended, since one of the kind holds the claim), never paused
          a.end()
          Log.LOG.clear()
          second = service.start(fake, BEAT, owner('m'), spec(1)).get()
          t.after(9, guarded(finish, function () {
            service.onRestart(fake)
            var restarted = !second.running() && Log.text() == 'result 0 NOT_PLAYED, end COUNTED_OUT'
            finish(paused && restarted ? true : 'resume [' + first + '] ' + paused + ', restart running ' + second.running() + ' [' + Log.text() + ']')
            return true
          }))
          return true
        }))
      })

    var tickWiring = later_row('tick wiring',
      'PlayerTickEvent.Post reaches the service: a counted run of 1 beat ends through the posted event once its grace has passed',
      function (finish) {
        var input = service.start(fake, BEAT, owner('w'), spec(1)).get()
        t.after(32, guarded(finish, function () {            // 8 + 2 + 20 = 30 ticks after the start
          var PlayerTickPost = Java.loadClass('net.neoforged.neoforge.event.tick.PlayerTickEvent$Post')
          var NeoForge = Java.loadClass('net.neoforged.neoforge.common.NeoForge')
          try {
            NeoForge.EVENT_BUS.post(new PlayerTickPost(fake))
          } catch (err) {
            var cause = why(err)
            // another mod's listener may throw for a stand-in (see heddleTick): that says nothing of Heddle's wiring
            finish(cause.indexOf('dev.acemagex') < 0 ? 'inconclusive: another mod\'s tick listener threw: ' + cause : 'threw ' + cause)
            return true
          }
          finish(!input.running() && Log.text().indexOf('end COUNTED_OUT') >= 0 ? true : 'running ' + input.running() + ', log [' + Log.text() + ']')
          return true
        }))
      })

    var chain = [resultsCounted, bucket, restart, logout, nothingLeft, tickWiring]
    function step(i) {
      if (i < chain.length) { chain[i](function () { step(i + 1) }); return }
      level.setBlockAndUpdate(stone, Blocks.AIR.defaultBlockState())
      level.setBlockAndUpdate(dirt, Blocks.AIR.defaultBlockState())
      t.fromRows('Heddle 0.7.0\'s timed input, the server\'s half')
    }
    step(0)
  }
}
