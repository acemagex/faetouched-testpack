// Spike B2 (knowledge/archive/proposals/systems-suite-spike.md, "Tier B, cut by the three rules"; prototypes/suite-spike/tier-b.md):
// can a Multiblocked2 script write data on a run's output, item and fluid, taken from that run's input? The one check of
// tier B that can change the suite's architecture.
// The smallest build: the test machine faetouched:spike_machine (one item input, one item output, one fluid output), its
// recipe faetouched:spike_b2 (raw iron in; an iron ingot and 100 mB of water out, 10 ticks) and the stamping script in
// server_scripts/test_world/spike_tier_b.js, which reads the input's mark when a run starts (onBeforeRecipeWorking) and
// writes it on both outputs when the run ends (onRecipeFinish). Two runs, one raw iron marked 1 and then one marked 2, so
// a mark left over from the first run can't pass as the second's. The outputs are emptied between runs (a marked ingot
// left in the slot would refuse the next ingot: B6, known from the code).
// A setup fault is an error, never a pass or a fail: a machine or recipe that isn't registered, an input the slot refuses,
// a run that never ends, or a stamping script that throws. If the outputs come out unmarked, the trace says which event
// fired, what each call saw and what the output carried, since the plan changes on it.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['B2'] = {
  id: 'B2',
  title: 'A Multiblocked2 script writes the input\'s data on a run\'s outputs',
  from: 'systems suite spike, tier B',
  requires: ['spike-b'],
  timeout: 20 * 30,
  expect: 4,
  // The stamping script's scratch keys; the results file keeps what they held.
  cleanup: function (t) {
    t.server.persistentData.remove(SPIKE_B2_KEY_TRACE)
    t.server.persistentData.remove(SPIKE_B2_KEY_MARK)
  },
  run: function (t) {
    var FluidStackClass = Java.loadClass('net.neoforged.neoforge.fluids.FluidStack')
    var pd = t.server.persistentData
    if (!TwRegistries.BLOCK.keySet().contains(twRl(SPIKE_MACHINE_ID))) {
      t.done('error', 'the test machine ' + SPIKE_MACHINE_ID + ' is not registered: generate its file (node tools/mbd2-gen.js) and restart (prototypes/suite-spike/tier-b.md)')
      return
    }
    if (!t.server.getRecipeManager().byKey(twRl(SPIKE_B2_RECIPE)).isPresent()) {
      t.done('error', 'the machine recipe ' + SPIKE_B2_RECIPE + ' is not loaded: its recipe type comes from a startup script, so the gate file must exist when the game starts (see latest.log for [spike] lines)')
      return
    }
    var x = t.x + 4, y = t.y, z = t.z + 4
    t.setblock(x, y, z, SPIKE_MACHINE_ID)
    var runs = []
    var machine = null

    var trace = function () {
      if (!pd.contains(SPIKE_B2_KEY_TRACE)) return []
      try { return JSON.parse(String(pd.getString(SPIKE_B2_KEY_TRACE))) } catch (err) { return [{ event: 'unreadable trace', error: String(err) }] }
    }
    var slot = function (name) { return machine.getTraitByName(name).storage }
    var tank = function () { return machine.getTraitByName('out_fluid').storages[0] }

    var startRun = function (mark) {
      pd.remove(SPIKE_B2_KEY_TRACE)
      pd.remove(SPIKE_B2_KEY_MARK)
      var left = slot('in_item').insertItem(0, t.stack('minecraft:raw_iron', 1, mark), false)
      if (!left.isEmpty()) { t.done('error', 'the machine\'s input slot refused the raw iron marked ' + mark + ' (' + JSON.stringify(t.describe(left)) + ' left over)'); return }
      t.log('run ' + (runs.length + 1) + ': one raw iron marked ' + mark + ' put in')
      var waited = 0
      t.poll(2, function () {
        waited += 2
        var input = slot('in_item').getStackInSlot(0)
        var out = slot('out_item').getStackInSlot(0)
        var events = trace()
        var finished = events.some(function (ev) { return ev.event == 'onRecipeFinish' })
        if (!(input.isEmpty() && !out.isEmpty() && finished) && waited < 100) return false
        var run = {
          mark: mark, ticks: waited, input: t.describe(input), item: t.describe(out),
          fluid: spikeFluidDescribe(tank().getFluid()), trace: events
        }
        runs.push(run)
        t.log('run ' + runs.length + ' after ' + waited + ' ticks: output ' + JSON.stringify(run.item) + ', tank ' + JSON.stringify(run.fluid) + '; trace ' + JSON.stringify(events))
        if (!input.isEmpty() || out.isEmpty()) {
          t.data({ runs: runs })
          t.done('error', 'run ' + runs.length + ' never finished in ' + waited + ' ticks (input ' + JSON.stringify(run.input) + ', output ' + JSON.stringify(run.item) + ', events seen: ' + (events.map(function (ev) { return ev.event }).join(', ') || 'none') + '): the machine did not run, so the test tells nothing')
          return true
        }
        afterRun(run)
        return true
      })
    }

    var judgeRun = function (run, n) {
      var errors = run.trace.filter(function (ev) { return ev.error })
      var finish = run.trace.filter(function (ev) { return ev.event == 'onRecipeFinish' })[0]
      var before = run.trace.filter(function (ev) { return ev.event == 'onBeforeRecipeWorking' })[0]
      var how = 'onBeforeRecipeWorking ' + (before ? 'read mark ' + before.markRead : 'never fired') + '; onRecipeFinish ' + (finish ? 'stamped ' + finish.markStamped : 'never fired')
      if (errors.length) {
        t.row('run ' + n + ' item', 'error', 'the stamping script threw: ' + errors.map(function (ev) { return ev.event + ': ' + ev.error }).join('; '))
        t.row('run ' + n + ' fluid', 'error', 'see the item row')
        return
      }
      t.row('run ' + n + ' item', run.item.mark === run.mark ? 'pass' : 'fail',
        'input marked ' + run.mark + '; the ingot carries ' + JSON.stringify(run.item.mark) + ' (' + how + (finish ? '; before stamping it carried ' + JSON.stringify(finish.itemBefore.mark) : '') + ')')
      if (run.fluid.amount <= 0) t.row('run ' + n + ' fluid', 'error', 'the run put no fluid in the tank, so the fluid half tells nothing')
      else t.row('run ' + n + ' fluid', run.fluid.mark === run.mark ? 'pass' : 'fail',
        'input marked ' + run.mark + '; ' + run.fluid.amount + ' mB of ' + run.fluid.id + ' carries ' + JSON.stringify(run.fluid.mark) + ' (' + how + (finish ? '; before stamping it carried ' + JSON.stringify(finish.fluidBefore.mark) : '') + ')')
    }

    var afterRun = function (run) {
      judgeRun(run, runs.length)
      if (runs.length == 1) {
        // Empty both outputs, so the second run's plain ingot and water have room (B6 and B7 are known from the code).
        slot('out_item').extractItem(0, 64, false)
        tank().setFluid(FluidStackClass.EMPTY)
        if (!slot('out_item').getStackInSlot(0).isEmpty() || !tank().getFluid().isEmpty()) {
          t.data({ runs: runs })
          t.done('error', 'the outputs could not be emptied between the runs')
          return
        }
        startRun(2)
        return
      }
      t.data({ runs: runs })
      t.fromRows('two runs, inputs marked 1 then 2: each output should carry its own run\'s mark (the rows say what each carried, and the trace in data says what each event saw)')
    }

    // The machine's block entity sets itself up on placement; read it a tick later.
    t.after(2, function () {
      var be = t.be(x, y, z)
      if (be == null || typeof be.getMetaMachine != 'function') { t.done('error', 'no Multiblocked2 machine at the plot after placing ' + SPIKE_MACHINE_ID + ' (block: ' + t.blockId(x, y, z) + ')'); return }
      machine = be.getMetaMachine()
      var missing = ['in_item', 'out_item', 'out_fluid'].filter(function (n) { return machine.getTraitByName(n) == null })
      if (missing.length) { t.done('error', 'the test machine lacks the traits ' + missing.join(', ') + ' (mbd2/machines/spike_machine.json)'); return }
      startRun(1)
    })
  }
}
