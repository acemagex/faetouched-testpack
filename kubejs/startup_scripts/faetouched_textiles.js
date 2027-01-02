// Flax, wool and moon silk, up to the cloth: their things and the stations they are worked at (knowledge/gameplay/textiles.md). What happens at
// each station is data/faetouched/handandhearth/, what a thing carries data/faetouched/qualia/quale/textile_*.json. All of it is a
// placeholder: plain boxes, each in the picture of its own name (assets/faetouched/textures/{item,block}/), until the author's art.

// Without Hand and Hearth there are no stations, and nothing else of it either: nobody could make it.
if (Platform.isLoaded('handandhearth')) {
  StartupEvents.registry('item', function (event) {
    ['retted_flax', 'rotten_stalks', 'scutched_flax', 'flax_fibre', 'flax_tow', 'linen_thread', 'linen_on_the_loom', 'linen',
      'washed_wool', 'lanolin', 'combed_wool', 'wool_noils', 'wool_thread', 'wool_cloth_on_the_loom', 'wool_cloth',
      'moon_moth_egg', 'moon_cocoon', 'boiled_moon_cocoon', 'moon_silk_thread', 'moon_silk_on_the_loom', 'moon_silk'].forEach(function (name) {
      event.create('faetouched:' + name)
    })
  })

  StartupEvents.registry('block', function (event) {
    // each by itself: one that an older Hand and Hearth does not know leaves the others as they are. A warning: an error here stops the game from starting
    function make(name, what) {
      try { what() } catch (err) { console.warn('Textiles: no ' + name + ': ' + err) }
    }
    make('retting vat', function () {
      event.create('faetouched:retting_vat', 'handandhearth:vessel').height(0.875).inset(0.0625).holds(1000).lid()
        .hardness(2).woodSoundType().tagBlock('minecraft:mineable/axe')
    })
    make('retting frame', function () {
      event.create('faetouched:retting_frame', 'handandhearth:site').body(0, 0, 0, 1, 0.125, 1)
        .place(-0.375, 0.125, 0.25, 0.2, 0.2, 0.4).place(-0.125, 0.125, 0.25, 0.2, 0.2, 0.4)
        .place(0.125, 0.125, 0.25, 0.2, 0.2, 0.4).place(0.375, 0.125, 0.25, 0.2, 0.2, 0.4)
        .place(-0.375, 0.125, -0.25, 0.2, 0.2, 0.4).place(-0.125, 0.125, -0.25, 0.2, 0.2, 0.4)
        .place(0.125, 0.125, -0.25, 0.2, 0.2, 0.4).place(0.375, 0.125, -0.25, 0.2, 0.2, 0.4)
        .hardness(1).woodSoundType().tagBlock('minecraft:mineable/axe')
    })
    make('scutching board', function () {
      event.create('faetouched:scutching_board', 'handandhearth:site').body(0, 0, 0, 0.75, 0.75, 0.375)
        .place(0, 0.75, 0, 0.4, 0.25, 0.3).handle('blade', 0.35, 0.75, 0, 0.2, 0.4, 0.3)
        .hardness(2).woodSoundType().tagBlock('minecraft:mineable/axe')
    })
    make('hackle', function () {
      event.create('faetouched:hackle', 'handandhearth:site').body(0, 0, 0, 0.875, 0.5, 0.5)
        .place(-0.15, 0.5, 0, 0.4, 0.25, 0.3).handle('stalks', 0.3, 0.5, 0, 0.25, 0.35, 0.4)
        .hardness(2).woodSoundType().tagBlock('minecraft:mineable/axe')
    })
    make('spinning wheel', function () {
      event.create('faetouched:spinning_wheel', 'handandhearth:site').body(0, 0, 0, 1, 0.5, 0.75)
        .place(0.25, 0.5, 0, 0.3, 0.25, 0.3).handle('wheel', -0.25, 0.5, 0, 0.4, 0.5, 0.4)
        .hardness(2).woodSoundType().tagBlock('minecraft:mineable/axe')
    })
    make('flax heap', function () {
      event.create('faetouched:flax_heap', 'handandhearth:stack').heap().tool('#c:tools/shear')
        .hardness(0.5).grassSoundType()
    })
    make('linen laid out', function () {
      event.create('faetouched:linen_laid_out', 'handandhearth:stack').heap().tool('#c:tools/shear')
        .hardness(0.5).soundType('wool')
    })
    make('wool heap', function () {
      event.create('faetouched:wool_heap', 'handandhearth:stack').heap().tool('#c:tools/shear')
        .hardness(0.5).soundType('wool')
    })
    // Silver birch leaves turn the one into the other (server_scripts/faetouched_moon_moth.js). Moon moths lay on the lined one.
    make('bamboo frame', function () {
      event.create('faetouched:bamboo_frame').box(0, 0, 0, 16, 4, 16).notSolid()
        .hardness(1).soundType('bamboo_wood').tagBlock('minecraft:mineable/axe')
    })
    make('leaf-lined frame', function () {
      event.create('faetouched:leaf_lined_frame', 'handandhearth:surface').grid(4, 4).height(0.25).margin(0.0625)
        .hardness(1).soundType('bamboo_wood').tagBlock('minecraft:mineable/axe')
    })
    make('wool cloth laid out', function () {
      event.create('faetouched:wool_cloth_laid_out', 'handandhearth:stack').heap().tool('#c:tools/shear')
        .hardness(0.5).soundType('wool')
    })
  })
}

// The thistle that grows wild (data/faetouched/worldgen/, biome tag wild_thistle_lands), a flower of the game's own: making land runs no script.
// It is there whatever mods are: a feature that names a block which is missing keeps every world from loading.
StartupEvents.registry('block', function (event) {
  event.createCustom('faetouched:wild_thistle', function () {
    var Flower = Java.loadClass('net.minecraft.world.level.block.FlowerBlock')
    var Like = Java.loadClass('net.minecraft.world.level.block.state.BlockBehaviour$Properties')
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var Effects = Java.loadClass('net.minecraft.world.effect.MobEffects')
    return new Flower(Effects.REGENERATION, 4, Like.ofFullCopy(Blocks.DANDELION))
  })
})

// Thistle, and the silk its down is woven into. The down is a gas (faetouched_gases.js), so without Effluvia there is no thistle.
//   thistle 0 to 2 -> 3, ripe -> silvered, where it stands long enough in still air
// Growing in a fan's wind it withers. What the wind does to a ripe one is server_scripts/faetouched_thistledown.js's; every number is
// data/faetouched/thistledown.json's, read as the game starts.
if (Platform.isLoaded('effluvia') && Platform.isLoaded('create')) {
  var THISTLE = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/thistledown.json')))
  var ThistleSides = Java.loadClass('net.minecraft.core.Direction')

  // Whether a fan's straight current, pushing or pulling, runs through this cell. A nozzle scatters it, and then it doesn't.
  // (Both are values: Rhino never defines a function that is declared inside an if.)
  var thistleInWind = function (level, pos) {
    var sides = ThistleSides.values()
    for (var i = 0; i < sides.length; i++) {
      var at = pos
      for (var far = 1; far <= THISTLE.reach; far++) {
        at = at.relative(sides[i].getOpposite())
        var chunk = level.getChunkSource().getChunkNow(at.getX() >> 4, at.getZ() >> 4) // a finished one, or none: never a wait
        if (chunk == null) break
        if (String(chunk.getBlockState(at).getId()) != THISTLE.fan) continue
        var fan = chunk.getBlockEntity(at)
        if (fan == null || Number(fan.getSpeed()) == 0) break
        var air = fan.airCurrent
        if (air == null || air.direction == null || String(air.direction) != String(sides[i])) break
        if (String(level.getBlockState(at.relative(sides[i])).getId()) == THISTLE.nozzle) break
        if (Math.floor(Number(air.maxDistance)) >= far) return true
        break // nothing blows through a fan
      }
    }
    return false
  }

  // The crop's own growing is left out (0): it would not ask for the wind.
  var thistleGrows = function (tick) {
    var block = tick.block, level = tick.level, pos = block.getPos()
    var age = Number(block.getProperties().get('age')), ripe = age >= 3
    var wet = Number(block.getDown().getProperties().get('moisture')) > 0
    if (Math.random() >= (ripe ? THISTLE.silvers : wet ? THISTLE.grows_wet : THISTLE.grows_dry)) return 0
    if (Number(level.getRawBrightness(pos, 0)) < THISTLE.light) return 0
    var wind = thistleInWind(level, pos)
    if (!ripe) block.set(wind ? 'faetouched:withered_thistle' : 'faetouched:thistle', wind ? {} : { age: String(age + 1) })
    else if (!wind) block.set('faetouched:silver_thistle', { age: '1' })
    return 0
  }

  StartupEvents.registry('item', function (event) {
    ['thistledown_silk_on_the_loom', 'thistledown_silk'].forEach(function (name) { event.create('faetouched:' + name) })
  })

  StartupEvents.registry('block', function (event) {
    event.create('faetouched:thistle', 'crop')
      .age(3, function (box) { box.shape(0, 3, 0, 3, 13, 4, 13).shape(1, 3, 0, 3, 13, 9, 13).shape(2, 3, 0, 3, 13, 12, 13).shape(3, 3, 0, 3, 13, 16, 13) })
      .growTick(thistleGrows)
      .bonemeal(function (tick) { // one stage for each bone meal, and in the wind that kills it too
        if (!thistleInWind(tick.level, tick.block.getPos())) return 1
        tick.block.set('faetouched:withered_thistle', {})
        return 0
      })
    // A block of its own, so that its name says that it is ready; always at its last age, so that nothing grows it on.
    event.create('faetouched:silver_thistle', 'crop')
      .age(1, function (box) { box.shape(0, 3, 0, 3, 13, 16, 13).shape(1, 3, 0, 3, 13, 16, 13) })
      .growTick(function () { return 0 }).bonemeal(function () { return 0 }).noItem()
    event.create('faetouched:withered_thistle').noCollision().notSolid().renderType('cutout').box(3, 0, 3, 13, 12, 13)
      .hardness(0).grassSoundType().noDrops().noItem()
  })
}
