// Qualia 0.8.0's test world H12 (B-108; suite/qualia/docs/testing.md, api-sketch-0.8.md section 12): the recipes, behind
// the same gate as H4 (the file minecraft/local/suite-test.json, closed by default and opened only inside a headless
// run's --overlay), so a normal world has none of them. Every recipe demands a grade through Qualia's ingredients:
//   faetouched:h12_block / h12_block_plain   shaped: nine iron ingots of purity >= 90, its twin <= 89 (vanilla's own
//                                            minecraft:iron_block is removed while the gate is open, as recipes.md shows)
//   faetouched:h12_nuggets                   shapeless: an ingot of purity >= 90 and a feather (the non-simple path)
//   faetouched:h12_smelt                     smelting: raw iron of grit exactly fine
//   faetouched:h12_smith                     smithing transform: the base an ingot of purity >= 90
//   faetouched:h12_cut                       stonecutting: an ingot of purity >= 90
//   faetouched:h12_marked / h12_unmarked     shapeless: an ingot and string, has silver / lacks silver
//   faetouched:h12_any / h12_none            shapeless: an ingot and a bone, stored true / stored false
//   faetouched:h12_script_tag                shapeless through Qualia.ingredient('#c:ingots/iron', ...) and a nugget
//   faetouched:h12_press                     Create pressing: raw iron of purity >= 90
//   faetouched:h12_mix                       Create mixing: coal and 250 mB of water of purity >= 80 into charcoal
//   faetouched:h12_fill                      Create filling: coal and 250 mB of water of purity >= 80 into charcoal
//   faetouched:h12_machine_run               the Multiblocked2 test machine: raw iron of purity >= 90 and 100 mB of
//                                            water of purity >= 80 into an iron ingot
// The JSON recipe files recipe/h12_json_smelt.json and h12_json_tag.json need no gate. Remove with the test files before
// a release.

var H12_GATE_ON = (function () {
  try {
    var text = String(JsonIO.readString('local/suite-test.json'))
    return text != 'null' && text.length > 0
  } catch (err) { return false }
})()

if (H12_GATE_ON) {
  ServerEvents.recipes(function (event) {
    if (typeof Qualia == 'undefined') { console.error('[suite-test] H12: Qualia is not loaded; no H12 recipes'); return }
    var P = 'faetouched:h12_purity'
    var G = 'faetouched:h12_grit'
    var M = 'faetouched:h12_marks'
    var SizedIngredient = Java.loadClass('net.neoforged.neoforge.common.crafting.SizedIngredient')
    function pure(item) { return Qualia.ingredient(item, { quale: P, at_least: 90 }) }

    function guarded(name, make) {
      try { make() } catch (err) { console.error('[suite-test] H12: the recipe ' + name + ' could not be made: ' + err) }
    }

    event.remove({ id: 'minecraft:iron_block' })
    guarded('h12_block', function () {
      event.shaped('minecraft:iron_block', ['III', 'III', 'III'], { I: pure('minecraft:iron_ingot') }).id('faetouched:h12_block').modifyResult('faetouched:h12_block')
    })
    guarded('h12_block_plain', function () {
      event.shaped('minecraft:iron_block', ['III', 'III', 'III'], { I: Qualia.ingredient('minecraft:iron_ingot', { quale: P, at_most: 89 }) }).id('faetouched:h12_block_plain')
    })
    guarded('h12_nuggets', function () {
      event.shapeless('9x minecraft:iron_nugget', [pure('minecraft:iron_ingot'), 'minecraft:feather']).id('faetouched:h12_nuggets')
    })
    guarded('h12_smelt', function () {
      event.smelting('minecraft:iron_ingot', Qualia.ingredient('minecraft:raw_iron', { quale: G, exactly: 'fine' })).id('faetouched:h12_smelt')
    })
    guarded('h12_smith', function () {
      event.recipes.minecraft.smithing_transform('minecraft:iron_block', 'minecraft:netherite_upgrade_smithing_template', pure('minecraft:iron_ingot'), 'minecraft:diamond').id('faetouched:h12_smith')
    })
    guarded('h12_cut', function () {
      event.stonecutting('minecraft:heavy_weighted_pressure_plate', pure('minecraft:iron_ingot')).id('faetouched:h12_cut')
    })
    guarded('h12_marked', function () {
      event.shapeless('minecraft:gold_nugget', [Qualia.ingredient('minecraft:iron_ingot', { quale: M, has: 'silver' }), 'minecraft:string']).id('faetouched:h12_marked')
    })
    guarded('h12_unmarked', function () {
      event.shapeless('minecraft:stick', [Qualia.ingredient('minecraft:iron_ingot', { quale: M, lacks: 'silver' }), 'minecraft:string']).id('faetouched:h12_unmarked')
    })
    guarded('h12_any', function () {
      event.shapeless('minecraft:shears', [Qualia.ingredient('minecraft:iron_ingot', { quale: P, stored: true }), 'minecraft:bone']).id('faetouched:h12_any')
    })
    guarded('h12_none', function () {
      event.shapeless('minecraft:flint', [Qualia.ingredient('minecraft:iron_ingot', { quale: P, stored: false }), 'minecraft:bone']).id('faetouched:h12_none')
    })
    guarded('h12_script_tag', function () {
      event.shapeless('minecraft:chain', [Qualia.ingredient('#c:ingots/iron', { quale: P, at_least: 90 }), 'minecraft:iron_nugget']).id('faetouched:h12_script_tag')
    })
    guarded('h12_press', function () {
      event.recipes.create.pressing('minecraft:iron_nugget', pure('minecraft:raw_iron')).id('faetouched:h12_press')
    })
    guarded('h12_mix', function () {
      event.recipes.create.mixing('minecraft:charcoal', ['minecraft:coal', Qualia.sizedFluid('minecraft:water', { quale: P, at_least: 80 }, 250)]).id('faetouched:h12_mix')
    })
    guarded('h12_fill', function () {
      event.recipes.create.filling('minecraft:charcoal', ['minecraft:coal', Qualia.sizedFluid('minecraft:water', { quale: P, at_least: 80 }, 250)]).id('faetouched:h12_fill')
    })
    guarded('h12_machine_run', function () {
      event.recipes.faetouched.h12_run().id('faetouched:h12_machine_run').duration(10)
        .inputItems(new SizedIngredient(pure('minecraft:raw_iron'), 1))
        .inputFluids(Qualia.sizedFluid('minecraft:water', { quale: P, at_least: 80 }, 100))
        .outputItems('minecraft:iron_ingot')
    })
  })

  // The test machine's right click (0.8.1, the play stop: MBD2's default screen for a spec with no UI template holds only
  // the player's inventory, so the machine's slots and tank could not be reached). The screen is cancelled and the click
  // works the machine instead, a fixture's shortcut: an item in the main hand goes into the input slot; a water bucket
  // sets the tank to 1000 mB of plain water, and a second bucket click to water at H12 purity 85 (each click switches;
  // the bucket is kept); an empty hand takes the output; any item but raw iron is refused. The first click of each
  // player says the screen is missing on purpose; each click says the machine's state in chat. Cancelling: only
  // e.event.setCanceled(true) works in an MBD2 handler (faetouched_gas_vent.js, onOpenUI).
  var H12_MACHINE_TOLD = {}
  if (typeof MBDMachineEvents === 'undefined') {
    console.error('[suite-test] H12: MBDMachineEvents is missing (is Multiblocked2 loaded?): the test machine opens its empty screen')
  } else {
    MBDMachineEvents.onOpenUI('faetouched:h12_machine', function (e) {
      try {
        e.event.setCanceled(true)
        var machine = e.event.machine
        var player = e.event.player
        var input = machine.getTraitByName('in_item').storage
        var tank = machine.getTraitByName('in_fluid').storages[0]
        var output = machine.getTraitByName('out_item').storage
        var held = player.getMainHandItem()
        var P = 'faetouched:h12_purity'
        // the second look read the missing screen as broken: say once per player and load that it is on purpose
        var who = String(player.getStringUuid())
        if (!H12_MACHINE_TOLD[who]) {
          H12_MACHINE_TOLD[who] = true
          player.tell('H12 machine: no screen, on purpose. Right-click with raw iron to put it in, with a water bucket to set the water (plain, then purity 85 on the next click), with an empty hand to take the output.')
        }
        if (held.isEmpty()) {
          var out = output.extractItem(0, 64, false)
          if (!out.isEmpty()) player.give(out)
        } else if (String(held.getId()) == 'minecraft:water_bucket') {
          // each bucket click switches the tank: empty or graded -> plain water, plain -> water at purity 85 (sneaking
          // with an item in hand skips the block's use in 1.21.1, so it cannot choose the grade)
          var now = tank.getFluid()
          var water = Fluid.of('minecraft:water', 1000)
          if (!now.isEmpty() && !Qualia.isStored(now, P)) Qualia.set(water, P, 85)
          tank.setFluid(water)   // one signature; no drain(int, action), which Rhino misbinds
        } else if (String(held.getId()) == 'minecraft:raw_iron') {
          player.setMainHandItem(input.insertItem(0, held.copy(), false))
        } else {
          // only the recipe's input goes in (the second look loaded a plain iron ingot, which no recipe takes)
          player.tell('H12 machine: only raw iron goes in; ' + held.getId() + ' stays in your hand.')
        }
        var inStack = input.getStackInSlot(0)
        var fluid = tank.getFluid()
        var outStack = output.getStackInSlot(0)
        var grade = function (c) { return Qualia.isStored(c, P) ? ' (purity ' + Qualia.written(c, P) + ')' : ' (plain)' }
        player.tell('H12 machine: in ' + (inStack.isEmpty() ? 'empty' : inStack.getCount() + ' ' + inStack.getId() + grade(inStack))
          + '; tank ' + (fluid.isEmpty() ? 'empty' : fluid.getAmount() + ' mB of water' + grade(fluid))
          + '; out ' + (outStack.isEmpty() ? 'empty' : outStack.getCount() + ' ' + outStack.getId()))
      } catch (err) {
        console.error('[suite-test] H12: the test machine\'s click failed: ' + err)
      }
    })
  }

  // the graded block keeps the lowest purity of its ingots (the carry rule carry/h12_block.json)
  ServerEvents.modifyRecipeResult('faetouched:h12_block', function (event) {
    var out = event.item
    try {
      if (typeof Qualia != 'undefined') out = Qualia.carry('faetouched:h12_block', event.grid, event.item)
    } catch (err) {
      console.error('[suite-test] H12 crafting carry failed: ' + err)
    }
    event.success(out)
  })
}
