// Flax, wool and moon silk: how their stations are made, how wool is shorn and washed, how cocoons are boiled, and how cloth is woven (knowledge/gameplay/textiles.md). Everything between is worked at the
// stations themselves (data/faetouched/handandhearth/process/).
ServerEvents.recipes(function (event) {
  // without them the startup script made nothing
  if (!Item.exists('faetouched:linen_thread') || !Item.exists('faetouched:spinning_wheel')) return

  event.shaped('faetouched:retting_vat', ['P P', 'NPN', 'PPP'], { P: '#minecraft:planks', N: '#c:nuggets/iron' }).id('faetouched:retting_vat')
  event.shaped('faetouched:retting_frame', ['SSS', 'T T', 'SSS'], { S: '#c:rods/wooden', T: '#c:strings' }).id('faetouched:retting_frame')
  event.shaped('faetouched:scutching_board', ['PS', 'P ', 'BB'], { P: '#minecraft:planks', S: '#c:rods/wooden', B: '#minecraft:wooden_slabs' }).id('faetouched:scutching_board')
  event.shaped('faetouched:hackle', ['NNN', 'BBB'], { N: '#c:nuggets/iron', B: '#minecraft:wooden_slabs' }).id('faetouched:hackle')
  event.shaped('faetouched:spinning_wheel', ['SPS', 'PTP', 'BSB'], { S: '#c:rods/wooden', P: '#minecraft:planks', T: '#c:strings', B: '#minecraft:wooden_slabs' }).id('faetouched:spinning_wheel')
  event.shapeless('minecraft:bone_meal', ['faetouched:rotten_stalks', 'faetouched:rotten_stalks', 'faetouched:rotten_stalks']).id('faetouched:bone_meal_from_rotten_stalks')

  // The warp is a thread, and each pass lays another across it; the press beats it close. Cotter tells Qualia all that went in
  // (data/faetouched/qualia/carry/weave_linen.json).
  function weave(cloth, thread, half, id) {
    event.recipes.create.sequenced_assembly([cloth], thread, [
      event.recipes.create.deploying(half, [half, thread]),
      event.recipes.create.pressing(half, half)
    ]).transitionalItem(half).loops(3).id(id)
  }
  weave('faetouched:linen', 'faetouched:linen_thread', 'faetouched:linen_on_the_loom', 'faetouched:weave_linen')
  weave('faetouched:wool_cloth', 'faetouched:wool_thread', 'faetouched:wool_cloth_on_the_loom', 'faetouched:weave_wool_cloth')
  weave('faetouched:moon_silk', 'faetouched:moon_silk_thread', 'faetouched:moon_silk_on_the_loom', 'faetouched:weave_moon_silk')

  // Moon silk: the frame for the moths, and the cocoons boiled in hot water before they are reeled
  event.shaped('faetouched:bamboo_frame', ['BTB', 'TBT', 'BTB'], { B: 'minecraft:bamboo', T: '#c:strings' }).id('faetouched:bamboo_frame')
  event.recipes.create.mixing('faetouched:boiled_moon_cocoon', ['faetouched:moon_cocoon', Fluid.of('minecraft:water', 250)]).heated().id('faetouched:boil_moon_cocoon')

  // Create washes any wool white, white wool too. Here only dyed wool turns white, and white wool comes clean.
  event.remove({ id: 'create:splashing/wool' })
  event.custom({
    type: 'create:splashing',
    ingredients: [{ type: 'neoforge:difference', base: { tag: 'minecraft:wool' }, subtracted: { item: 'minecraft:white_wool' } }],
    results: [{ id: 'minecraft:white_wool' }]
  }).id('faetouched:wash_dyed_wool')
  event.recipes.create.splashing(['faetouched:washed_wool', CreateItem.of('faetouched:lanolin', 0.25)], 'minecraft:white_wool').id('faetouched:wash_wool')
})

// A sheep's wool has the grade of its fleece (data/faetouched/qualia/breeding/textile_fleece.json). The shearing is the game's own;
// a sheep whose fleece is plain needs nothing from here. A deployer's hand comes by here too. A dispenser doesn't: its wool is plain.
ItemEvents.entityInteracted(function (event) {
  var sheep = event.target, shears = event.item, grade = 'faetouched:textile_grade'
  if (typeof Qualia === 'undefined' || typeof sheep.onSheared !== 'function' || !shears.hasTag('c:tools/shear') || !Qualia.isStored(sheep, grade)) return
  var player = event.entity, level = event.level, at = sheep.blockPosition()
  if (!sheep.isShearable(player, shears, level, at)) return
  var fleece = Number(Qualia.read(sheep, grade))
  sheep.onSheared(player, shears, level, at).forEach(function (wool) {
    Qualia.setFromNumber(wool, grade, fleece)
    sheep.spawnShearedDrop(level, at, wool)
  })
  shears.hurtAndBreak(1, player, String(event.hand) == 'OFF_HAND' ? 'offhand' : 'mainhand')
  event.cancel() // last: it ends the handler
})
