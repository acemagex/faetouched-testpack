// Spike B5 (knowledge/archive/proposals/systems-suite-spike.md, "Tier B, cut by the three rules"; prototypes/suite-spike/tier-b.md):
// what does a script callback cost for a few hundred sites? Pass: under half a millisecond a tick for 300 sites settling
// once a second (15 callbacks a tick on average). The number is reported either way.
// No blocks. A stand-in callback does what a site's callback would at least do: read the spike mark off a stack, compute,
// write it back. Java calls it, through ArrayList.forEach with the script function as its Consumer, so each call crosses
// from Java into the script as a mod's hook would. Scripts have only a millisecond clock (Utils.getSystemTime; System is
// blocked by KubeJS's class filter), so whole rounds of 300 are timed together until at least 100 ms have passed, and the
// total divided (rule 3: one batch, in one tick, ends as soon as the number is known). A count of the calls is the
// control: a round that skipped its callbacks would look cheap.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['B5'] = {
  id: 'B5',
  title: 'What a script callback costs for 300 sites settling once a second',
  from: 'systems suite spike, tier B',
  requires: ['spike-b'],
  timeout: 20 * 20,
  expect: 1,
  run: function (t) {
    var ArrayListClass = Java.loadClass('java.util.ArrayList')
    var SITES = 300, PER_TICK = SITES / 20, BUDGET_MS = 0.5, WARMUP = 5, MIN_MS = 100, MAX_ROUNDS = 20000
    var sites = new ArrayListClass()
    for (var i = 0; i < SITES; i++) sites.add(t.stack('minecraft:raw_iron', 1, i % 3))
    var calls = 0
    var callback = function (stack) {
      var cd = stack.get(TwDataComponents.CUSTOM_DATA)
      var tag = cd == null ? new TwCompoundTag() : cd.copyTag()
      var v = tag.contains('spike') ? Number(tag.getInt('spike')) : 0
      tag.putInt('spike', (v + 1) % 7)
      stack.set(TwDataComponents.CUSTOM_DATA, TwCustomData.of(tag))
      calls++
    }
    for (var w = 0; w < WARMUP; w++) sites.forEach(callback)
    var rounds = 0, t0 = Number(Utils.getSystemTime()), ms = 0
    while (ms < MIN_MS && rounds < MAX_ROUNDS) {
      sites.forEach(callback)
      rounds++
      ms = Number(Utils.getSystemTime()) - t0
    }
    var expected = (WARMUP + rounds) * SITES
    var usPerCall = ms * 1000 / (rounds * SITES)
    var msPerTick = usPerCall * PER_TICK / 1000
    var data = { sites: SITES, callbacksPerTick: PER_TICK, rounds: rounds, calls: rounds * SITES, totalMs: ms, microsecondsPerCall: Math.round(usPerCall * 100) / 100, msPerTick: Math.round(msPerTick * 10000) / 10000, budgetMsPerTick: BUDGET_MS }
    t.data(data)
    t.log(JSON.stringify(data))
    if (calls != expected) { t.done('error', 'the callback ran ' + calls + ' times, not ' + expected + ': the timing would be of something else'); return }
    if (ms < MIN_MS) { t.done('inconclusive', rounds + ' rounds took only ' + ms + ' ms, too little to measure with a millisecond clock'); return }
    var text = data.microsecondsPerCall + ' us a call, so ' + data.msPerTick + ' ms a tick for 300 sites once a second (' + rounds + ' rounds of 300 in ' + ms + ' ms)'
    if (msPerTick < BUDGET_MS) t.pass(text + ': under the ' + BUDGET_MS + ' ms budget')
    else t.fail(text + ': over the ' + BUDGET_MS + ' ms budget')
  }
}
