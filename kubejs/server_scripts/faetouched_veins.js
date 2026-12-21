// Ore veins, tin (B-146). The blocks and the spike: startup_scripts/faetouched_veins.js.
// What closes each remover is in reference/research/2026-12-10-stint-unbreakable-reads.md and 2026-12-12-vein-removers-read.md.

ServerEvents.tags('block', e => {
  var veins = ['faetouched:tin_vein', 'faetouched:deepslate_tin_vein']
  // The tags the target files name (Stint's blob kind reads a block tag).
  e.add('faetouched:veins/tin', 'faetouched:tin_vein')
  e.add('faetouched:veins/deepslate_tin', 'faetouched:deepslate_tin_vein')
  // The wither, its blue skull and Alex's Caves' nuclear blast; the ender dragon; Create's breaking contraptions.
  // Never c:ores or c:stones: Mowzie's tunnelling takes both.
  e.add('minecraft:wither_immune', veins)
  e.add('minecraft:dragon_immune', veins)
  e.add('create:non_breakable', veins)
})

// Plain on purpose: crafting tiers are put off (the author, 2026-12-10). A proposal, the author's to change.
ServerEvents.recipes(e => {
  e.shaped('4x faetouched:spike', ['C', 'C', 'S'], {
    C: '#c:ingots/copper',
    S: 'minecraft:stick'
  }).id('faetouched:spike')
})
