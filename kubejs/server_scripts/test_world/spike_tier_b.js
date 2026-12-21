// Spike tier B (B-089; prototypes/suite-spike/tier-b.md): the server half, behind the same gate as
// startup_scripts/spike_tier_b.js (the file minecraft/local/spike.json, read here on every load and /reload through the
// runner's twGateOpen, which loads first: runner.js has priority 100).
//
// What it adds while the gate is open:
//   - faetouched:spike_b2, the Multiblocked2 test machine's one recipe (raw iron in; an iron ingot and 100 mB of water out),
//     and the machine's stamping script (test B2): when a run starts it reads the input's spike mark, and when the run ends
//     it writes that mark on the item and the fluid the run put out. Each step leaves a trace in server.persistentData
//     (SPIKE_B2_KEY_TRACE), so the test can say which event fired, what each call saw and what the output carried. The
//     machine handlers do nothing outside a test world (the runner's twActive).
//   - faetouched:spike_b1, a shapeless crafting recipe (one raw iron into an iron nugget) whose result is computed by
//     ServerEvents.modifyRecipeResult (test B1): the input's mark is copied onto the result, and spike_ran:1 is always
//     written, so a result without it means the handler never ran.
// Remove this file when the spike ends.

var SPIKE_B_ON = twGateOpen('spike-b')

var SPIKE_MACHINE_ID = 'faetouched:spike_machine'
var SPIKE_B1_RECIPE = 'faetouched:spike_b1'
var SPIKE_B2_RECIPE = 'faetouched:spike_b2'
var SPIKE_B2_KEY_MARK = 'faetouched_spike_b2_mark'     // the mark read when the run started: a number, or -1 for none
var SPIKE_B2_KEY_TRACE = 'faetouched_spike_b2_trace'   // what each machine event saw, as JSON text (a list)

// Text that goes through Rhino's JSON.stringify and back through JSON.parse: Rhino doesn't escape backslashes or control
// characters (.claude/rules/kubejs.md), so they are blanked.
function spikeClean(text) { return String(text).replace(/[\\\u0000-\u001f]/g, ' ') }

function spikeTrace(server, item) {
  var pd = server.persistentData
  var list = []
  if (pd.contains(SPIKE_B2_KEY_TRACE)) { try { list = JSON.parse(String(pd.getString(SPIKE_B2_KEY_TRACE))) } catch (err) { list = [] } }
  item.tick = twTick(server)
  if (list.length < 40) list.push(item)
  pd.putString(SPIKE_B2_KEY_TRACE, JSON.stringify(list))
}

function spikeMarkTag(mark) {
  var tag = new TwCompoundTag()
  tag.putInt('spike', mark)
  return TwCustomData.of(tag)
}

function spikeFluidDescribe(fs) {
  if (fs.isEmpty()) return { id: 'empty', amount: 0, mark: null }
  return { id: String(TwRegistries.FLUID.getKey(fs.getFluid())), amount: Number(fs.getAmount()), mark: twMarkOf(fs) }
}

// The server, or null on the singleplayer client thread (MBD2 posts its events to server scripts there too) or outside a
// test world.
function spikeServerOf(machine) {
  var level = machine.getLevel()
  if (level == null || level.isClientSide()) return null
  var server = level.getServer()
  return server != null && twActive(server) ? server : null
}

if (SPIKE_B_ON) {
  ServerEvents.recipes(function (event) {
    // Test B2's machine recipe, through MBD2's KubeJS schema (registered for each MBD2 recipe type by its id).
    try {
      event.recipes.faetouched.spike_run().id(SPIKE_B2_RECIPE).duration(10)
        .inputItems('minecraft:raw_iron')
        .outputItems('minecraft:iron_ingot')
        .outputFluids(Fluid.of('minecraft:water', 100))
    } catch (err) {
      console.error('[spike] the B2 machine recipe could not be made (is the recipe type faetouched:spike_run registered? it needs the gate file at launch): ' + err)
    }
    // Test B1's crafting recipe: a KubeJS shapeless recipe, so modifyResult switches it to KubeJS's own serializer.
    event.shapeless('minecraft:iron_nugget', ['minecraft:raw_iron']).id(SPIKE_B1_RECIPE).modifyResult(SPIKE_B1_RECIPE)
  })

  // B1: the result of each craft, computed from that craft's grid. KubeJS discards a handler's return value
  // (EventHandlerContainer.handle pops it; a plain return made assemble give null in the first headless run, 2026-12-01):
  // the result is set only by leaving the event with it, event.success(stack), which KubeJS casts to the result with no
  // null check. success() throws KubeJS's EventExit, so it stays outside the try.
  ServerEvents.modifyRecipeResult(SPIKE_B1_RECIPE, function (event) {
    var out = event.item
    try {
      var tag = new TwCompoundTag()
      tag.putInt('spike_ran', 1)
      var grid = event.grid
      for (var i = 0; i < grid.size(); i++) {
        var s = grid.getItem(i)
        if (s.isEmpty() || twItemId(s) != 'minecraft:raw_iron') continue
        var mark = twMarkOf(s)
        if (typeof mark == 'number') tag.putInt('spike', mark)
        break
      }
      out.set(TwDataComponents.CUSTOM_DATA, TwCustomData.of(tag))
    } catch (err) {
      console.error('[spike] B1 modifyRecipeResult failed: ' + err)
    }
    event.success(out)
  })

  if (typeof MBDMachineEvents === 'undefined') {
    console.error('[spike] MBDMachineEvents is missing (is Multiblocked2 loaded?): test B2 has no stamping script')
  } else {
    // B2, step 1: a run is starting and its inputs are not yet taken. Read the input's mark.
    MBDMachineEvents.onBeforeRecipeWorking(SPIKE_MACHINE_ID, function (e) {
      var m = e.event.machine
      var server = spikeServerOf(m)
      if (server == null) return
      try {
        var input = m.getTraitByName('in_item').storage.getStackInSlot(0)
        var mark = twMarkOf(input)
        server.persistentData.putInt(SPIKE_B2_KEY_MARK, typeof mark == 'number' ? mark : -1)
        spikeTrace(server, { event: 'onBeforeRecipeWorking', input: twDescribe(input), markRead: mark })
      } catch (err) {
        spikeTrace(server, { event: 'onBeforeRecipeWorking', error: spikeClean(err) })
      }
    })

    // B2, step 2: the run has ended and its outputs are in the output slot and tank. Write the mark on both.
    // The item is stamped in place (ItemStack.set on the slot's own stack): this avoids setStackInSlot, which has a
    // KubeJS twin (kjs$setStackInSlot) that Rhino may not resolve. The fluid is replaced with a stamped copy through
    // FluidTank.setFluid, which has one signature.
    MBDMachineEvents.onRecipeFinish(SPIKE_MACHINE_ID, function (e) {
      var m = e.event.machine
      var server = spikeServerOf(m)
      if (server == null) return
      var rec = { event: 'onRecipeFinish' }
      try {
        var pd = server.persistentData
        var mark = pd.contains(SPIKE_B2_KEY_MARK) ? Number(pd.getInt(SPIKE_B2_KEY_MARK)) : -1
        rec.markStamped = mark
        var st = m.getTraitByName('out_item').storage.getStackInSlot(0)
        rec.itemBefore = twDescribe(st)
        if (mark >= 0 && !st.isEmpty()) st.set(TwDataComponents.CUSTOM_DATA, spikeMarkTag(mark))
        rec.itemAfter = twDescribe(st)
        var tank = m.getTraitByName('out_fluid').storages[0]
        var fs = tank.getFluid()
        rec.fluidBefore = spikeFluidDescribe(fs)
        if (mark >= 0 && !fs.isEmpty()) {
          var stamped = fs.copy()
          stamped.set(TwDataComponents.CUSTOM_DATA, spikeMarkTag(mark))
          tank.setFluid(stamped)
        }
        rec.fluidAfter = spikeFluidDescribe(tank.getFluid())
      } catch (err) {
        rec.error = spikeClean(err)
      }
      spikeTrace(server, rec)
    })
  }
}
