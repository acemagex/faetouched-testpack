// PLACEHOLDER, all of it: how a survival player comes to their first garden (issue 124). A recipe for the gardening tool, and the
// seeds of the four plants a first garden takes, now and then in short grass, as thistle seeds are found. How either is really
// come by belongs to the progression, which is the author's and not designed yet.
// To take it out: delete this file, server_scripts/test_world/tests/g2_garden_start.js and
// reference/dumps/extra-ids-garden-start.txt, and the section "A Placeholder Way In" of
// knowledge/technical/suite-bridges/suite-trellis.md. Nothing else names it.

if (Platform.isLoaded('trellis')) {
  // Only the game's own plainest things, so that no change to the pack's metals or wood reaches it.
  ServerEvents.recipes(function (e) {
    e.shapeless('trellis:gardening_tool', ['minecraft:stick', 'minecraft:stick', 'minecraft:flint', 'minecraft:string'])
      .id('faetouched:garden_start/gardening_tool')
  })

  ServerEvents.generateData('after_mods', function (e) {
    var seeds = ['faetouched:dewcap', 'faetouched:glimmerbean', 'faetouched:hushmoss', 'faetouched:thimbleroot']
    e.json('faetouched:loot_table/garden_start/seeds_in_grass', {
      pools: [{
        rolls: 1,
        bonus_rolls: 0,
        entries: seeds.map(function (species) {
          return { type: 'minecraft:item', name: 'trellis:seed', functions: [{ 'function': 'minecraft:set_components', components: { 'trellis:species': species } }] }
        }),
        conditions: [
          { condition: 'minecraft:random_chance', chance: 0.05 },   // one tuft in twenty, one of the four; a thistle seed is one in forty
          { condition: 'minecraft:inverted', term: { condition: 'minecraft:match_tool', predicate: { items: '#c:tools/shear' } } }
        ]
      }]
    })
    e.json('faetouched:loot_modifiers/garden_start/seeds_in_grass', {
      type: 'neoforge:add_table',
      conditions: [{ condition: 'neoforge:loot_table_id', loot_table_id: 'minecraft:blocks/short_grass' }],
      table: 'faetouched:garden_start/seeds_in_grass'
    })
    // This script's data are a pack of their own, and NeoForge joins the lists of all packs, so the pack's own list (the
    // thistle's, data/neoforge/loot_modifiers/global_loot_modifiers.json) stays as it is.
    e.json('neoforge:loot_modifiers/global_loot_modifiers', { replace: false, entries: ['faetouched:garden_start/seeds_in_grass'] })
  })
}
