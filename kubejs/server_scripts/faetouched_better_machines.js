// The machines of BetterEnd and BetterNether are out of the pack (issue 534, the author's call, 2026-11-18). Everything
// else of both mods stays open: items, materials, crops and creatures, and the recipes that melt BetterEnd gear to nuggets.
//   - nobody can make a machine, and the recipes that only a machine could run are gone
//   - the blocks and their code stay: a machine that already stands keeps its place and what is in it
//   - EMI shows neither the machines nor their pages: assets/emi/index/stacks/faetouched_better_machines.json (the machines)
//     and assets/emi/recipe/filters/faetouched_better_machines.json (two pages that only repeat furnace recipes)
// What nobody can make any more waits for the author's recipe task: knowledge/world/worldgen/dimensions.md.
// Test: node tools/headless-test.js run --test-world BX1
var BETTER_MACHINES = [
  'betterend:infusion_pedestal',
  'betterend:end_stone_smelter',
  'betterend:thallasium_anvil',
  'betterend:terminite_anvil',
  'betterend:aeternium_anvil',
  'betternether:cincinnasite_anvil',
  'betternether:cincinnasite_forge'
]
// Infusion Pedestal, End Stone Smelter, and BetterEnd's anvils with a hammer: a vanilla anvil is too weak for any of
// them. BetterNether's two machines have no recipes of their own.
var BETTER_MACHINE_RECIPES = ['betterend:infusion', 'bclib:alloying', 'bclib:smithing']

ServerEvents.recipes(e => {
  BETTER_MACHINES.forEach(id => e.remove({ output: id }))
  BETTER_MACHINE_RECIPES.forEach(type => e.remove({ type: type }))
})
