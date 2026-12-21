// Qualia 0.3.0's test world H4 (B-098; suite/qualia/docs/testing.md): the server half, behind the same gate as
// startup_scripts/suite_test.js (the file minecraft/local/suite-test.json, read here on every load and /reload; closed
// by default, opened only inside a headless run's --overlay).
//
// What it adds while the gate is open, both test recipes of the two carry routes the gameplan names:
//   - faetouched:h4_refine, a shapeless crafting recipe (two raw iron into an iron ingot) whose result goes through
//     Qualia.carry in its modifyResult callback (the spike's B1 route); the carry rule kubejs/data/faetouched/qualia/carry/
//     h4_refine.json takes the lowest purity of the two, less 5.
//   - faetouched:h4_run_ore, the Multiblocked2 test machine's one recipe (raw iron in; an iron ingot and 100 mB of water
//     out), and the machine's script (the spike's B2 route): when a run starts it keeps the run's input in the machine's
//     own saved data, and when the run ends it hands that input and the outputs to Qualia.carry; the rule
//     carry/h4_machine.json names the ingot only, so the water stays plain. The machine's outputs must be emptied each
//     run (a graded ingot left in the slot refuses the next plain one: the spike's B6).
// Remove with the test files before a release.

var H4_GATE_ON = (function () {
  try {
    var text = String(JsonIO.readString('local/suite-test.json'))
    return text != 'null' && text.length > 0
  } catch (err) { return false }
})()

var H4_MACHINE_ID = 'faetouched:h4_machine'
var H4_REFINE = 'faetouched:h4_refine'
var H4_RUN_ORE = 'faetouched:h4_run_ore'
var H4_RUN_INPUTS = 'faetouched_h4_run_inputs'   // the key in the machine's customData tag

if (H4_GATE_ON) {
  ServerEvents.recipes(function (event) {
    try {
      event.recipes.faetouched.h4_run().id(H4_RUN_ORE).duration(10)
        .inputItems('minecraft:raw_iron')
        .outputItems('minecraft:iron_ingot')
        .outputFluids(Fluid.of('minecraft:water', 100))
    } catch (err) {
      console.error('[suite-test] the H4 machine recipe could not be made (is the recipe type faetouched:h4_run registered? it needs the gate file at launch): ' + err)
    }
    event.shapeless('minecraft:iron_ingot', ['minecraft:raw_iron', 'minecraft:raw_iron']).id(H4_REFINE).modifyResult(H4_REFINE)
  })

  // The crafting route. KubeJS keeps no returned value: the result is what event.success(stack) leaves with
  // (the spike's B1); success() throws KubeJS's EventExit, so it stays outside the try.
  ServerEvents.modifyRecipeResult(H4_REFINE, function (event) {
    var out = event.item
    try {
      if (typeof Qualia != 'undefined') out = Qualia.carry(H4_REFINE, event.grid, event.item)
    } catch (err) {
      console.error('[suite-test] H4 crafting carry failed: ' + err)
    }
    event.success(out)
  })

  if (typeof MBDMachineEvents === 'undefined') {
    console.error('[suite-test] MBDMachineEvents is missing (is Multiblocked2 loaded?): the H4 machine has no script')
  } else {
    var H4ListTag = Java.loadClass('net.minecraft.nbt.ListTag')

    // A run starts: its input is still in the slot. Keep the units the recipe takes (one raw iron) in the machine's own
    // saved data, which survives a restart mid-run and belongs to this machine alone. Multiblocked2 also posts its
    // events on the single-player client thread: skip that side.
    MBDMachineEvents.onBeforeRecipeWorking(H4_MACHINE_ID, function (e) {
      var m = e.event.machine
      var level = m.getLevel()
      if (level == null || level.isClientSide()) return
      try {
        var input = m.getTraitByName('in_item').storage.getStackInSlot(0)
        var list = new H4ListTag()
        if (!input.isEmpty()) list.add(input.copyWithCount(1).save(level.registryAccess()))
        var data = m.getCustomData().copy()
        data.put(H4_RUN_INPUTS, list)
        m.setCustomData(data)
      } catch (err) {
        console.error('[suite-test] H4 machine: keeping the run\'s input failed: ' + err)
      }
    })

    // The run ends: its outputs are in the slot and the tank. Hand the kept input and both outputs to Qualia.carry; the
    // item is changed in place, the fluid as a copy put back with setFluid (one signature).
    MBDMachineEvents.onRecipeFinish(H4_MACHINE_ID, function (e) {
      var m = e.event.machine
      var level = m.getLevel()
      if (level == null || level.isClientSide()) return
      try {
        var data = m.getCustomData().copy()
        var list = data.getList(H4_RUN_INPUTS, 10)
        var inputs = []
        for (var i = 0; i < list.size(); i++) inputs.push(TwItemStack.parseOptional(level.registryAccess(), list.getCompound(i)))
        data.remove(H4_RUN_INPUTS)
        m.setCustomData(data)
        if (typeof Qualia == 'undefined') return
        var item = m.getTraitByName('out_item').storage.getStackInSlot(0)
        var tank = m.getTraitByName('out_fluid').storages[0]
        var fluid = tank.getFluid().copy()
        Qualia.carry(String(e.event.recipe.id), inputs, [item, fluid])
        tank.setFluid(fluid)
      } catch (err) {
        console.error('[suite-test] H4 machine: carrying failed: ' + err)
      }
    })
  }
}
