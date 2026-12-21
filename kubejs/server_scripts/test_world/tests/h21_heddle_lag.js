// Heddle 0.9.0's lag row (B-136; suite/heddle/docs/api-sketch-0.9.md, section 10): does a slow server cost a
// perfect player hits? The analyst's inference (reference/research/2026-12-10-stint-numbers-check.md, point 8): the
// server refuses a hit for a beat "beyond the next beat" counted on the player's game-time clock, while the client
// counts real time. A headless server has no client, so this row plays the client's part with Heddle's own client
// beat clock (BeatClock, the class the client judges presses with) on real time, from the start message the server
// sent (TimedInputsImpl.startOf): each press falls exactly on its beat by real time, its hit message is built as the
// client builds it (TimedPayloads.Hit with the clock's own judgement) and handed to the server's handler
// (TimedInputsImpl.receiveHit) 50 ms after the press, as over a link with 50 ms each way; the start reaches the
// "client" 50 ms after it was sent.
//
// Rows (each a perfect run of the test beat, period 10 ticks, window 2, Stint's vein numbers):
//   rate20_60   control: 60 beats at the normal 20 ticks a second: every hit taken
//   rate18_18   18 beats at /tick rate 18
//   rate18_60   60 beats at /tick rate 18
//   rate19_18   18 beats at /tick rate 19
//   rate19_60   60 beats at /tick rate 19
// A row passes when all its hits are taken; a fail is the fault the analyst inferred (its data counts the refusals by
// reason). The tick rate is put back to 20 at the end and by the restore list if a run is cut off.
// Needs -Dheddle.test=true (a stand-in player's activities and the test beat). About 2 minutes.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_H21_KEY = 'tw_h21_tick_rate'
TEST_WORLD_RESTORES[TW_H21_KEY] = ['tick rate 20']

TEST_WORLD_TESTS['H21'] = {
  id: 'H21',
  title: 'Heddle 0.9.0: a perfect beat on a slow server (the lag row)',
  from: 'systems suite phase 2b, segment 1 (B-136)',
  timeout: 12 * 60 * 20,
  expect: 150,
  run: function (t) {
    var Impl, HeddleApi
    try {
      Impl = Java.loadClass('dev.acemagex.heddle.timed.TimedInputsImpl')
      HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi')
    } catch (err) { t.done('skipped', 'Heddle\'s timed input is not there: ' + err); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('heddle.test') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dheddle.test=true: no test beat, and stand-in players are refused'); return }
    var service = Impl.instance()
    if (service == null || typeof service.startOf != 'function') { t.done('skipped', 'no running service, or one before 0.9.0 (no startOf)'); return }
    var acts = HeddleApi.activities()
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var Clock = { getNanos: function () { return Java.loadClass('dev.acemagex.heddle.timed.TestTimedHandler').nanos() } }   // java.lang.System and net.minecraft.Util are refused by KubeJS's class filter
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
    var BeatClock = Java.loadClass('dev.acemagex.heddle.timed.BeatClock')
    var Log = Java.loadClass('dev.acemagex.heddle.timed.TestTimedHandler')
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var fake = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000c1'), 'h21_player'))
    fake.setGameMode(GameType.SURVIVAL)
    fake.setPos(80.5, 150, 2.5)
    fake.setItemInHand(InteractionHand.MAIN_HAND, new ItemStack(Items.IRON_PICKAXE))   // the test handler engages with a pickaxe
    var TIMED = ResourceLocation.fromNamespaceAndPath('heddle', 'test_timed')
    var BEAT = ResourceLocation.fromNamespaceAndPath('heddle', 'test_beat')
    var stone = new BlockPos(80, 150, 0)
    level.setBlockAndUpdate(stone, Blocks.STONE.defaultBlockState())
    var LINK_NANOS = 50 * 1000000
    var PERIOD = 10
    var WINDOW = 2
    var runs = [
      { name: 'rate20_60', rate: 20, beats: 60 },
      { name: 'rate18_18', rate: 18, beats: 18 },
      { name: 'rate18_60', rate: 18, beats: 60 },
      { name: 'rate19_18', rate: 19, beats: 18 },
      { name: 'rate19_60', rate: 19, beats: 60 }
    ]
    var totals = {}
    // the server's tick rate, set as /tick rate sets it (ServerTickRateManager.setTickRate), again on every tick: Citadel
    // 2.7.1 sets it back to 20 in every ServerTickEvent.Pre (an analyst's read, B-136), and the runner's tick comes after
    // that and before the server reads the rate for the next tick, so setting it each tick holds it
    function setRate(rate) { server.tickRateManager().setTickRate(rate) }
    function endAll() { acts.list(fake).forEach(function (v) { acts.get(fake, v.kind(), v.key()).ifPresent(function (a) { a.end() }) }) }
    function heddleTick() { acts.onTick(fake); service.onTick(fake) }
    function finish() {
      try { endAll() } catch (err) { t.log('cleanup threw ' + err) }
      try { setRate(20) } catch (err) { t.cmd('tick rate 20') }
      server.persistentData.remove(TW_H21_KEY)
      t.data(totals)
      t.fromRows('perfect runs of the test beat on a slow server')
    }
    function next(i) {
      if (i >= runs.length) { finish(); return }
      var r = runs[i]
      try { setRate(r.rate) } catch (err) { t.row(r.name, 'error', 'could not set the tick rate: ' + err); next(i + 1); return }
      // a few ticks at the rate before the run starts (set again each tick), and the server caught up
      var settle = 0
      t.poll(1, function () {
        setRate(r.rate)
        settle++
        if (settle < 20) return false
        play(r, function () { next(i + 1) })
        return true
      })
    }
    function play(r, done) {
      var got = { accepted: 0, refused: {}, presses: 0, judgedMiss: 0 }
      endAll()
      Log.LOG.clear()
      Log.engaged = true
      var b = acts.begin(fake, BeginRequest.of(TIMED, 'h21_' + r.name))
      if (String(b).split('[')[0] != 'Started') { t.row(r.name, 'error', 'begin ' + b); done(); return }
      var opt = service.start(fake, BEAT, b.activity(), Spec.of(new Beat(PERIOD, WINDOW)).suppressMining().beats(r.beats))
      if (!opt.isPresent()) { t.row(r.name, 'error', 'the test beat was refused'); done(); return }
      var input = opt.get()
      var start = service.startOf(input)
      if (start == null) { t.row(r.name, 'error', 'no start message'); done(); return }
      var wire = start.wire()
      var t0 = Clock.getNanos() + LINK_NANOS          // the client hears the start 50 ms after it was sent
      var clock = new BeatClock(new Beat(start.period(), start.window()), start.firstBeat(), start.beatsLeft(), t0)
      var k = 0                                       // the next beat the client presses on (0-based within the run)
      var inFlight = []                               // hits sent, each with the real time it reaches the server
      var periodNanos = start.period() * 50 * 1000000
      var deadline = server.getTickCount() + Math.ceil((r.beats + 4) * PERIOD * 20 / r.rate) + 200
      // the control that must differ: the ticks the server really ran, and the player's clock, against real time
      var tick0 = server.getTickCount()
      var clock0 = acts.clock(fake)
      var real0 = Clock.getNanos()
      t.poll(1, function () {
        setRate(r.rate)
        var now = Clock.getNanos()
        // the client's side: every beat whose moment has come by real time is pressed exactly on it
        while (k < r.beats && t0 + (k + 1) * periodNanos <= now) {
          var press = t0 + Math.round((k + 1) * periodNanos)
          clock.advance(press, false)
          var j = clock.judge(press)
          got.presses++
          if (j == null || !j.hit()) got.judgedMiss++
          else inFlight.push({ at: press + LINK_NANOS, hit: new Hit(wire, j.beat(), j.offsetTicks(), stone, Direction.UP) })
          k++
        }
        // the server's side: hits that have arrived by real time, then Heddle's own tick
        while (inFlight.length > 0 && inFlight[0].at <= now) {
          var h = inFlight.shift()
          var why = service.receiveHit(fake, h.hit, h.at)
          if (why == null) got.accepted++
          else { var key = String(why); got.refused[key] = (got.refused[key] || 0) + 1 }
        }
        try { heddleTick() } catch (err) { t.log(r.name + ': tick threw ' + err) }
        var over = k >= r.beats && inFlight.length == 0
        if (!over && server.getTickCount() < deadline) return false
        var seconds = (Clock.getNanos() - real0) / 1e9
        var measured = (server.getTickCount() - tick0) / seconds
        var clockRate = (acts.clock(fake) - clock0) / seconds
        totals[r.name] = { rate: r.rate, measuredTicksPerSecond: Math.round(measured * 100) / 100, playerClockPerSecond: Math.round(clockRate * 100) / 100,
          seconds: Math.round(seconds * 10) / 10, beats: r.beats, accepted: got.accepted, presses: got.presses, judgedMiss: got.judgedMiss, refused: got.refused }
        var slowEnough = Math.abs(clockRate - r.rate) <= 0.6
        var note = got.accepted + ' of ' + r.beats + ' hits taken at ' + r.rate + ' ticks a second (measured: the server ' + (Math.round(measured * 100) / 100)
          + ', the player\'s clock ' + (Math.round(clockRate * 100) / 100) + ' a second, over ' + (Math.round(seconds * 10) / 10) + ' s)' + (Object.keys(got.refused).length ? ', refused: ' + JSON.stringify(got.refused) : '')
          + (got.judgedMiss ? ', ' + got.judgedMiss + ' presses judged a miss by the client clock' : '') + (over ? '' : ' (ran out of time)')
        t.log(r.name + ': ' + note)
        t.row(r.name, !slowEnough ? 'error' : got.accepted == r.beats ? 'pass' : 'fail', (slowEnough ? '' : 'the player\'s clock did not run at the rate asked: ') + note)
        try { endAll() } catch (err) { t.log('end threw ' + err) }
        done()
        return true
      })
    }
    // the runner starts every test at once, and this row changes the whole server's tick rate and uses the test beat's
    // shared log (H16 reads it): so it waits until it is the only test still running
    t.poll(20, function () {
      var others = 0
      try { TW_RUN.entries.forEach(function (e) { if (e.status == 'running' && e.def.id != 'H21') others++ }) } catch (err) { others = 0 }
      if (others > 0) return false
      server.persistentData.putString(TW_H21_KEY, '1')
      next(0)
      return true
    })
  }
}
