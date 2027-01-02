// Sea silk: byssus is cut off the water, a clam that is broken takes its strand along, and the craft's recipes (knowledge/gameplay/textiles-sea-silk.md).
// How a clam grows its strand: startup_scripts/faetouched_sea_silk.js. Combing and spinning: data/faetouched/handandhearth/process/.

// With nobody to leave out three forms of it fit, which Rhino refuses, so this one is named.
var SEA_SOUND = 'playSound(net.minecraft.world.entity.player.Player,net.minecraft.core.BlockPos,net.minecraft.sounds.SoundEvent,net.minecraft.sounds.SoundSource,float,float)'

// Gives the byssus on this cell with its grade, and takes the strand under it away: the clam begins anew.
function seaByssusCut(level, block) {
  var grade = ['poor', 'poor', 'plain', 'fine'][Number(block.getProperties().get('age'))], cut = Item.of('faetouched:byssus')
  if (typeof Qualia !== 'undefined') Qualia.set(cut, 'faetouched:textile_grade', grade)
  var at = block.getPos(), below = at.below()
  level.getBlock(at).set('minecraft:air')
  while (String(level.getBlock(below).id) == 'faetouched:sea_silk_strand') {
    level.getBlock(below).set('minecraft:water')
    below = below.below()
  }
  level.getBlock(at).popItem(cut)
}

// A deployer's hand comes by here too.
BlockEvents.rightClicked('faetouched:byssus_on_the_water', function (event) {
  var shears = event.item
  if (event.level.isClientSide() || !shears.hasTag('c:tools/shear')) return
  seaByssusCut(event.level, event.block)
  event.level[SEA_SOUND](null, event.block.getPos(), 'minecraft:entity.sheep.shear', 'blocks', 1, 1)
  shears.hurtAndBreak(1, event.player, String(event.hand) == 'OFF_HAND' ? 'offhand' : 'mainhand')
  event.cancel() // last: it ends the handler
})

// Broken with shears it is cut all the same. Without them it is lost, and the clam goes on with the strand it has.
BlockEvents.broken('faetouched:byssus_on_the_water', function (event) {
  if (event.player != null && event.player.getMainHandItem().hasTag('c:tools/shear')) seaByssusCut(event.level, event.block)
})

BlockEvents.broken(['faetouched:fae_clam', 'faetouched:sea_silk_strand'], function (event) {
  global.seaStrandGone(event.level, event.block.getPos().above())
})

ServerEvents.recipes(function (event) {
  if (Item.exists('faetouched:rotting_wrack')) {
    event.shapeless('2x faetouched:rotting_wrack', ['8x minecraft:kelp', 'minecraft:rotten_flesh']).id('faetouched:rotting_wrack')
    event.shapeless('minecraft:bone_meal', ['faetouched:spent_wrack']).id('faetouched:bone_meal_from_spent_wrack')
  }
  if (!Item.exists('faetouched:sea_silk')) return
  // As the other cloths: a warp, three threads across it, each beaten close.
  var half = 'faetouched:sea_silk_on_the_loom', thread = 'faetouched:sea_silk_thread'
  event.recipes.create.sequenced_assembly(['faetouched:sea_silk'], thread, [
    event.recipes.create.deploying(half, [half, thread]),
    event.recipes.create.pressing(half, half)
  ]).transitionalItem(half).loops(3).id('faetouched:weave_sea_silk')
})
