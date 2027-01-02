// Sea silk, from the clam to the cloth (knowledge/gameplay/textiles-sea-silk.md): the blocks of the gas pocket under the sea floor, the clam that
// lives on its gas, its strand, the byssus on the water, and what is made of it. The land puts a pocket with its clam there
// (data/faetouched/worldgen/configured_feature/methane_pocket.json), what rots gives off gas by data/faetouched/effluvia/emission/, and byssus is cut
// in server_scripts/faetouched_sea_silk.js. The clam's numbers: data/faetouched/sea_silk.json. Every look is a placeholder.

var SeaGas = Platform.isLoaded('effluvia') ? Java.loadClass('dev.acemagex.effluvia.api.EffluviaApi') : null

var SeaGasGives = false
try { SeaGasGives = SeaGas != null && SeaGas.giving != null } catch (none) { } // Rhino throws for what a class doesn't have

// An Effluvia before 0.1.0 has no such blocks. Then there is nothing of sea silk, and the land's files ask for that (neoforge:conditions).
if (SeaGasGives) {
  var SEA_SILK = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/sea_silk.json')))
  var SEA_WATER = Java.loadClass('net.minecraft.world.level.material.Fluids').WATER
  var SEA_CLAM = 'faetouched:fae_clam', SEA_STRAND = 'faetouched:sea_silk_strand', SEA_BYSSUS = 'faetouched:byssus_on_the_water'

  // Where the strand over a clam ends: how long it is, and the first cell above it.
  global.seaStrandOver = function (level, clam) {
    var at = clam.above(), long = 0
    while (long < SEA_SILK.highest && String(level.getBlock(at).id) == SEA_STRAND) { at = at.above(); long++ }
    return { top: at, long: long }
  }

  // Takes away a strand from this cell up, and the byssus on it: nothing is given for it.
  global.seaStrandGone = function (level, from) {
    var at = from
    for (var i = 0; i <= SEA_SILK.highest; i++) {
      var id = String(level.getBlock(at).id)
      if (id == SEA_STRAND) level.getBlock(at).set('minecraft:water')
      else {
        if (id == SEA_BYSSUS) level.getBlock(at).set('minecraft:air')
        return
      }
      at = at.above()
    }
  }

  // At a random tick a clam takes a layer of gas from the cell under the block it sits on, for one block of strand. Gas that it misses tells on the byssus.
  var seaClamTicks = function (tick) {
    var level = tick.level, block = tick.block, pos = block.getPos(), is = block.getProperties()
    var ground = pos.below()
    if (String(is.get('waterlogged')) != 'true' || !level.getBlockState(ground).isFaceSturdy(level, ground, 'up')) {
      global.seaStrandGone(level, pos.above())
      level.destroyBlock(pos, false)
      return
    }
    var strand = global.seaStrandOver(level, pos), over = level.getBlock(strand.top), id = String(over.id)
    if (id == SEA_BYSSUS) return // it waits to be cut
    var there = over.blockState, air = there.isAir()
    // What grows in the water gives way.
    var wet = there.getFluidState()
    var water = wet.isSource() && wet.getType() == SEA_WATER && (there.canBeReplaced() || id.indexOf('minecraft:kelp') == 0)
    if (!air && (!water || strand.long >= SEA_SILK.highest)) return
    var missed = strand.long == 0 ? 0 : Number(is.get('age'))
    var cell = ground.below(), fed = String(SeaGas.gasAt(level, cell)) == SEA_SILK.gas && Number(SeaGas.take(level, cell, 1)) > 0
    if (!fed) missed = Math.min(3, missed + 1)
    block.set(SEA_CLAM, { waterlogged: 'true', open: String(fed), age: String(missed) })
    if (!fed) return
    if (air) over.set(SEA_BYSSUS, { age: missed >= SEA_SILK.poor_from ? '1' : missed >= SEA_SILK.plain_from ? '2' : '3' })
    else over.set(SEA_STRAND, { waterlogged: 'true' })
  }

  // A strand or a byssus that has lost what it stood on goes: an explosion tells no script.
  var seaLoose = function (tick) {
    var below = String(tick.block.getDown().id)
    if (below != SEA_STRAND && below != SEA_CLAM) global.seaStrandGone(tick.level, tick.block.getPos())
  }

  StartupEvents.registry('block', function (event) {
    var Like = Java.loadClass('net.minecraft.world.level.block.state.BlockBehaviour$Properties')
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var Plain = Java.loadClass('net.minecraft.world.level.block.Block')
    var Props = Java.loadClass('net.minecraft.world.level.block.state.properties.BlockStateProperties')
    event.createCustom('faetouched:rotting_wrack', function () { return SeaGas.giving(Like.ofFullCopy(Blocks.MOSS_BLOCK)) })
    event.createCustom('faetouched:wasting_wrack', function () { return SeaGas.giving(Like.ofFullCopy(Blocks.MOSS_BLOCK)) })
    event.create('faetouched:spent_wrack').hardness(0.1).soundType('moss').tagBlock('minecraft:mineable/hoe')
    event.createCustom('faetouched:blackened_silt', function () { return new Plain(Like.ofFullCopy(Blocks.CLAY)) })
    event.createCustom('faetouched:seeping_silt', function () { return SeaGas.seep(Like.ofFullCopy(Blocks.CLAY)) })
    // age: the misses while this strand grew. open: whether it found gas at its last try.
    event.create(SEA_CLAM).property(Props.AGE_3).property(Props.OPEN).waterlogged().box(2, 0, 2, 14, 6, 14).notSolid()
      .hardness(0.3).resistance(0.3).soundType('glass').noDrops().noItem().randomTick(seaClamTicks)
    event.create(SEA_STRAND).waterlogged().noCollision().notSolid().renderType('cutout').box(5, 0, 5, 11, 16, 11)
      .hardness(0).soundType('wet_grass').noDrops().noItem().randomTick(seaLoose)
    // age: the grade it has, poor 1 to fine 3
    event.create(SEA_BYSSUS).property(Props.AGE_3).noCollision().notSolid().renderType('cutout').box(0, 0, 0, 16, 1, 16)
      .hardness(0).soundType('wet_grass').noDrops().noItem().randomTick(seaLoose)
  })

  StartupEvents.registry('item', function (event) {
    var Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var Location = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var BlockItem = Java.loadClass('net.minecraft.world.item.BlockItem')
    var Like = Java.loadClass('net.minecraft.world.item.Item$Properties');
    ['rotting_wrack', 'wasting_wrack', 'blackened_silt', 'seeping_silt'].forEach(function (name) {
      event.createCustom('faetouched:' + name, function () { return new BlockItem(Registries.BLOCK.get(Location.parse('faetouched:' + name)), new Like()) })
    })
    if (Platform.isLoaded('handandhearth')) {
      ['byssus', 'combed_byssus', 'sea_silk_thread', 'sea_silk_on_the_loom', 'sea_silk'].forEach(function (name) { event.create('faetouched:' + name) })
    }
  })
}
