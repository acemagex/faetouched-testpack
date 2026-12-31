// Faetouched gases: tags and recipes (knowledge/gameplay/gases/index.md). The gases and their reactions are data files,
// kubejs/data/faetouched/effluvia/, which the mod Effluvia runs. Beside this file: faetouched_gas_vent.js and
// faetouched_gas_fans.js. To place gas and to build the test rig: /effluvia put and /effluvia rig.

// Nothing of another world's pipes, fans and screens.
ServerEvents.loaded(e => { global.faetouchedGasShared.clear() })

ServerEvents.tags('item', e => { e.add('curios:head', 'faetouched:beaked_mask') })

ServerEvents.tags('block', e => {
  e.add('minecraft:mineable/pickaxe', 'faetouched:gas_vent')
  // A tag that names a block that isn't there is not loaded at all.
  if (Platform.isLoaded('effluvia')) e.add('minecraft:mineable/pickaxe', 'faetouched:gas_collector')
  gasSkyShade(e)
})

// effluvia:sky_shade holds the game's own stained glass; this adds every other mod's, found by the text stained_glass in a
// block's id. KubeJS runs this first with no tags loaded, and again on the real ones only if a tag was asked for its blocks:
// so the first four, which always exist, are asked for every time. A tag that isn't there must not be: asking makes it, empty.
var GAS_GLASS_TAGS = ['c:glass_blocks', 'c:glass_panes', 'c:dyed', 'minecraft:impermeable']
function gasSkyShade(e) {
  var found = {}
  var asked = GAS_GLASS_TAGS.slice()
  if (e.tags != null) {
    var names = e.tags.keySet().iterator()
    while (names.hasNext()) {
      var name = String(names.next())
      if ((name == 'c:glass' || name.indexOf('stained_glass') >= 0) && asked.indexOf(name) < 0) asked.push(name)
    }
  }
  asked.forEach(tag => {
    var ids = e.get(tag).getObjectIds().iterator()
    while (ids.hasNext()) {
      var id = String(ids.next())
      if (id.indexOf('stained_glass') >= 0) found[id] = true
    }
  })
  if (Object.keys(found).length > 0) e.add('effluvia:sky_shade', Object.keys(found))
}

// Placeholders until the gas chain is designed, but for the first.
ServerEvents.recipes(e => {
  // Vermilion pressed back into cinnabar: no reaction drops items. A bucket gives a quarter of the argent it took.
  e.recipes.create.compacting(Item.of('faetouched:cinnabar'), Fluid.of('faetouched:vermilion', 1000)).id('faetouched:gases/vermilion_compacting')
  e.shaped('faetouched:gas_vent', ['B', 'C', 'P'], {
    B: 'minecraft:iron_bars', C: 'create:copper_casing', P: 'create:fluid_pipe'
  }).id('faetouched:gases/gas_vent')
  if (!Platform.isLoaded('effluvia')) return
  e.shaped('faetouched:gas_collector', [' B ', 'BCB', ' P '], {
    B: 'minecraft:iron_bars', C: 'create:copper_casing', P: 'create:mechanical_pump'
  }).id('faetouched:gases/gas_collector')
  e.shapeless('2x faetouched:gas_filter', ['minecraft:paper', 'minecraft:charcoal']).id('faetouched:gases/gas_filter')
  // An imprinted filter alone gives a blank one back.
  e.shapeless('faetouched:gas_filter', ['faetouched:gas_filter_imprinted']).id('faetouched:gases/gas_filter_clear')
})
