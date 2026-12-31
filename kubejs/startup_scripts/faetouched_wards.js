// Wards (issue 27): the block, and one item for each token of kubejs/data/faetouched/wards.json. What they do is in
// server_scripts/faetouched_wards.js, and why in knowledge/world/creatures/wards.md.
//
// No recipe: wards and tokens are rewards. Breaking a ward drops it (KubeJS's own loot) without its imprints.

// Shared by every copy of the server script: which list of wards was changed last (a count for each dimension). Only a
// startup script may put anything into global.
global.faetouchedWards = new (Java.loadClass('java.util.HashMap'))()

var WARD_BLOCK = 'faetouched:ward'
var WardsAtStart = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/wards.json')))

StartupEvents.registry('block', function (e) {
  e.create(WARD_BLOCK)
    .displayName('Ward')
    .hardness(3).resistance(6)
    .soundType(Java.loadClass('net.minecraft.world.level.block.SoundType').AMETHYST)
    .tagBlock('minecraft:mineable/pickaxe')
    // Does nothing here. With a callback the client takes the click as used up, so whatever is in either hand isn't used
    // as well (knowledge/technical/scripting/kubejs-gui-and-blocks.md).
    .rightClick(function () {})
    .blockEntity(function (be) {
      be.serverTicking()
      be.tickFrequency(100)
    })
})

StartupEvents.registry('item', function (e) {
  if (WardsAtStart == null) {
    console.error('Wards: kubejs/data/faetouched/wards.json is missing, so there are no tokens')
    return
  }
  Object.keys(WardsAtStart.tokens).forEach(function (name) {
    e.create(WARD_BLOCK + '_token_' + name).displayName('Ward Token: ' + WardsAtStart.tokens[name].name).maxStackSize(16)
  })
})
