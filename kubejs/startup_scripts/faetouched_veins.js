// Ore veins, tin (B-146; knowledge/technical/suite-bridges/suite-stint.md; the design: knowledge/archive/apis/suite-stint-legacy.md, "The tiered vein").
// Tags and the spike's recipe: server_scripts/faetouched_veins.js. Loot, worldgen and quales: kubejs/data/faetouched/.
// A vein block is a block of its own that nothing but a stint harvests: destroy speed -1 and the highest blast
// resistance (unbreakable()), a full solid cube, no item form. A creative player still breaks one by hand, as with
// bedrock. No requiresTool: a stint breaks it with no tool, and such a block would then drop nothing.
// Built from scratch, never with copyPropertiesFrom: Mowzie's geomancy treats a block that copied a stone's or an
// ore's properties as that block.

// noItem() also sets the block to drop nothing, which leaves it with no loot table at all, so the pack's own file
// (data/faetouched/loot_table/blocks/) is never read. An empty drops supplier after it gives the block its loot table
// back and makes KubeJS generate none of its own.
const VeinDrops = Java.loadClass('dev.latvian.mods.kubejs.block.drop.BlockDrops')

StartupEvents.registry('block', e => {
  e.create('faetouched:tin_vein').displayName('Tin Vein')
    .unbreakable().stoneSoundType().noItem().drops(() => VeinDrops.EMPTY)
  e.create('faetouched:deepslate_tin_vein').displayName('Deepslate Tin Vein')
    .unbreakable().stoneSoundType().noItem().drops(() => VeinDrops.EMPTY)
})

// The spike a tier 2 vein takes: drawn from the inventory, and given back when the stint completes.
StartupEvents.registry('item', e => {
  e.create('faetouched:spike').displayName('Spike')
})
