// Patterns for the smith's anvil (startup_scripts/faetouched_smithing.js): a board or two and a piece of charcoal to draw with.
// PLACEHOLDERS: what a pattern really costs comes with the smith's own recipes.
ServerEvents.recipes(function (event) {
  // without Anneal 0.3.0 there is none of them
  if (!Item.exists('anneal:blade_pattern') || !Item.exists('faetouched:pattern_pickaxe_head')) return
  var made = { B: '#minecraft:wooden_slabs', C: '#minecraft:coals' }
  event.shaped('anneal:blade_pattern', ['B', 'B', 'C'], made).id('faetouched:pattern_blade')
  event.shaped('faetouched:pattern_pickaxe_head', ['BBB', ' C '], made).id('faetouched:pattern_pickaxe_head')
  event.shaped('faetouched:pattern_axe_head', ['BB', 'BC'], made).id('faetouched:pattern_axe_head')
  // the board they hang on beside the anvil, from Hand and Hearth 0.10.0
  if (Item.exists('handandhearth:pattern_board')) event.shaped('handandhearth:pattern_board', ['PPP', 'PPP', 'S S'], { P: '#minecraft:planks', S: '#c:rods/wooden' }).id('faetouched:pattern_board')
})
