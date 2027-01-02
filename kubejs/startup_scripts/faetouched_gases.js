// Faetouched gases (knowledge/gameplay/gases/index.md): what has to exist before the game starts, namely the fluids, the
// cloud blocks, the collector, the filters, the mask and the lamp, and Create's open pipe ends.
// How a gas moves and reacts is Effluvia's (suite/effluvia), read from kubejs/data/faetouched/effluvia/. Nothing of it is
// in this file: a cloud here is only a colour, a light and a side of its cell to hang from or lie on.
// The vent is an MBD2 machine (mbd2/machines/gas_vent.json). Vent, fans, tags and recipes: server_scripts/faetouched_gas*.js.
// Looks: kubejs/assets/faetouched/blockstates/<gas>_cloud.json; names: that folder's lang/en_us.json.

// A fluid's density and its gas file's density are the same number: below 0 it rises. light: 0 to 15.
var GAS_LOOKS = [
  { key: 'steam', name: 'Steam', density: -1000, tint: 0xE8EEF2, light: 0, temperature: 373 },
  { key: 'hydrogen', name: 'Hydrogen', density: -3000, tint: 0xF4F8FF, light: 0, temperature: 293 },
  { key: 'glimmermist', name: 'Glimmermist', density: -300, tint: 0xC9A7FF, light: 7, temperature: 293 },
  { key: 'thistledown', name: 'Thistledown', density: -600, tint: 0xF3E9DC, light: 0, temperature: 293 },
  { key: 'bog_miasma', name: 'Bog Miasma', density: 400, tint: 0x6B8F3A, light: 0, temperature: 293 },
  { key: 'carbon_dioxide', name: 'Carbon Dioxide', density: 1500, tint: 0xB8BCC0, light: 0, temperature: 293 },
  { key: 'chlorine', name: 'Chlorine', density: 3000, tint: 0xD8E85A, light: 0, temperature: 293 },
  { key: 'condensate', name: 'Condensate', density: 5000, tint: 0x3F76E4, light: 0, temperature: 293 },
  { key: 'zephyr', name: 'Zephyr', density: -2000, tint: 0xB8F0E0, light: 0, temperature: 293 },
  { key: 'methane', name: 'Methane', density: -1400, tint: 0xE3D9A6, light: 0, temperature: 293 },
  { key: 'scalding_steam', name: 'Scalding Steam', density: -1200, tint: 0xFFE4D6, light: 0, temperature: 473 },
  { key: 'sulfur_dioxide', name: 'Sulfur Dioxide', density: 900, tint: 0xA8843A, light: 0, temperature: 293 },
  { key: 'rime', name: 'Rime', density: 2200, tint: 0xCFEFFF, light: 0, temperature: 263 },
  { key: 'argent', name: 'Argent', density: 8000, tint: 0x9AA4B4, light: 0, temperature: 293 },
  { key: 'moonwater_condensate', name: 'Moonwater Condensate', density: 5500, tint: 0xD8D0FF, light: 0, temperature: 293 },
  { key: 'sulfuric_acid_mist', name: 'Sulfuric Acid Mist', density: 6500, tint: 0xC8D86A, light: 0, temperature: 293 },
  { key: 'vermilion_condensate', name: 'Vermilion Condensate', density: 9000, tint: 0xC8302C, light: 0, temperature: 293 },
  { key: 'quicksilver_condensate', name: 'Quicksilver Condensate', density: 10000, tint: 0xC8CED6, light: 0, temperature: 293 }
]
var GAS_ON = Platform.isLoaded('effluvia')
if (!GAS_ON) console.error('faetouched gases: Effluvia is not installed, so there are no clouds, collectors or filters')

// What the scripts keep across /reload: gas waiting at pipe ends, fans to look at, and who has a vent's screen open.
// server_scripts/faetouched_gases.js empties it when a world loads.
global.faetouchedGasShared = new (Java.loadClass('java.util.HashMap'))()

StartupEvents.registry('fluid', e => {
  // No block and no bucket: a gas is in pipes and tanks, and in the open a cloud.
  GAS_LOOKS.forEach(g => {
    e.create('faetouched:' + g.key, 'thin').tint(g.tint).noBlock().noBucket()
      .type(t => t.density(g.density).temperature(g.temperature)).displayName(g.name)
  })
  // Made by reactions, or settled out of a condensate. Quicksilver is in faetouched_metals.js.
  e.create('faetouched:sulfuric_acid', 'thin').tint(0xC8D86A).displayName('Sulfuric Acid')
  e.create('faetouched:moonwater', 'thin').tint(0xD8D0FF).displayName('Moonwater')
  e.create('faetouched:vermilion', 'thick').tint(0xC8302C).displayName('Vermilion')
})

StartupEvents.registry('item', e => {
  e.create('faetouched:beaked_mask').displayName('Beaked Mask').maxStackSize(1)
  e.create('faetouched:safety_lamp').displayName("Sapper's Safety Lamp").maxStackSize(1)
})

// What was saved before January 2027 holds these under their old names: worlds, tanks, buckets, filters. The game follows an alias
// wherever it looks something up by name, so old things become the new ones as they load.
StartupEvents.registry('fluid', () => {
  var Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
  var Id = Java.loadClass('net.minecraft.resources.ResourceLocation')
  var once = (registry, from, to) => registry.addAlias(Id.parse('faetouched:' + from), Id.parse('faetouched:' + to))
  var gases = { firedamp: 'methane', reek: 'sulfur_dioxide', vitriol_condensate: 'sulfuric_acid_mist' }
  Object.keys(gases).forEach(old => {
    once(Registries.FLUID, old, gases[old])
    once(Registries.FLUID, 'flowing_' + old, 'flowing_' + gases[old])
    once(Registries.BLOCK, old + '_cloud', gases[old] + '_cloud')
  })
  once(Registries.FLUID, 'vitriol', 'sulfuric_acid')
  once(Registries.FLUID, 'flowing_vitriol', 'flowing_sulfuric_acid')
  once(Registries.BLOCK, 'vitriol', 'sulfuric_acid')
  once(Registries.ITEM, 'vitriol_bucket', 'sulfuric_acid_bucket')
})

if (GAS_ON) {
  var GasApi = Java.loadClass('dev.acemagex.effluvia.api.EffluviaApi')
  var GasRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')

  StartupEvents.registry('block', e => {
    GAS_LOOKS.forEach(g => { e.createCustom('faetouched:' + g.key + '_cloud', () => GasApi.cloud(g.density < 0, g.tint, g.light)) })
    var Blocks = Java.loadClass('net.minecraft.world.level.block.state.BlockBehaviour$Properties')
    var Sounds = Java.loadClass('net.minecraft.world.level.block.SoundType')
    e.createCustom('faetouched:gas_collector', () => GasApi.collector(Blocks.of().strength(3, 6).requiresCorrectToolForDrops().sound(Sounds.COPPER)))
  })

  StartupEvents.registry('item', e => {
    var Items = Java.loadClass('net.minecraft.world.item.Item$Properties')
    var BlockItems = Java.loadClass('net.minecraft.world.item.BlockItem')
    var Location = Java.loadClass('net.minecraft.resources.ResourceLocation')
    e.createCustom('faetouched:gas_collector', () => new BlockItems(GasRegistries.BLOCK.get(Location.parse('faetouched:gas_collector')), new Items()))
    e.createCustom('faetouched:gas_filter', () => GasApi.blankFilter(new Items().stacksTo(16), 'faetouched:gas_filter_imprinted'))
    e.createCustom('faetouched:gas_filter_imprinted', () => GasApi.imprintedFilter(new Items().stacksTo(1)))
  })

  // An open end of Create's pipes hands over about 1 mB a tick for as long as it runs, room or not. Every full layer goes into
  // the air at its mouth; what finds no room waits, up to a bucket, and the rest is lost.
  var GAS_LAYER_MB = 125
  var GAS_PIPE_WAITS_MB = 1000
  CreateEvents.pipeFluidEffect(e => {
    e.add('#faetouched:gases', (level, aabb, stack) => {
      if (level.isClientSide()) return
      // The area is the mouth's cell stretched downward, so its top is the cell.
      var pos = BlockPos.containing(aabb.minX, aabb.maxY - 1, aabb.minZ)
      var known = GasApi.gasOf(String(GasRegistries.FLUID.getKey(stack.getFluid())))
      if (known == null) return // its file was left out, and add would throw
      var gas = String(known)
      var key = 'pipe ' + level.getDimension() + ' ' + pos.getX() + ' ' + pos.getY() + ' ' + pos.getZ() + ' ' + gas
      var had = global.faetouchedGasShared.get(key)
      var mb = Math.min((had == null ? 0 : Number(had)) + Number(stack.getAmount()), GAS_PIPE_WAITS_MB)
      var layers = Math.floor(mb / GAS_LAYER_MB)
      if (layers > 0) mb -= Number(GasApi.add(level, pos, gas, layers)) * GAS_LAYER_MB
      if (mb > 0) global.faetouchedGasShared.put(key, mb)
      else global.faetouchedGasShared.remove(key)
    })
  })
}
