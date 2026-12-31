// The placeholder way into a garden (server_scripts/faetouched_garden_start.js, issue 124); it goes when that file goes.
//   recipe   the four things on the crafting grid give the gardening tool, by that recipe and no other
//   grass    4,000 tufts of short grass give the garden's seeds about once in twenty, all four kinds, each with its species;
//            thistle seeds still come, once in forty and not twice that; and so do AgriCraft's seeds, whose
//            drop throws away what the grass gave before it (so the garden's list must come after AgriCraft's)
//   shears   shears get none of them
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['G2'] = {
  id: 'G2', title: 'A first garden from a recipe and the grass (placeholder)', from: 'issue 124',
  timeout: 20 * 10, expect: 1,
  run: function (t) {
    if (!Platform.isLoaded('trellis')) { t.done('skipped', 'Trellis is not loaded'); return }
    var Seeds = Java.loadClass('dev.acemagex.trellis.core.world.SeedItem')
    var Block = Java.loadClass('net.minecraft.world.level.block.Block')
    var RecipeType = Java.loadClass('net.minecraft.world.item.crafting.RecipeType')
    var CraftingInput = Java.loadClass('net.minecraft.world.item.crafting.CraftingInput')
    var ArrayList = Java.loadClass('java.util.ArrayList')

    var grid = new ArrayList()
    ;['minecraft:string', 'minecraft:stick', 'minecraft:flint', 'minecraft:stick'].forEach(function (id) { grid.add(t.stack(id, 1)) })
    var input = CraftingInput.of(2, 2, grid), fits = []
    t.server.getRecipeManager().getAllRecipesFor(RecipeType.CRAFTING).forEach(function (r) {
      if (r.value().matches(input, t.level)) fits.push(String(r.id()) + ' gives ' + twItemId(r.value().assemble(input, t.level.registryAccess())))
    })
    t.row('recipe', fits.join() == 'faetouched:garden_start/gardening_tool gives trellis:gardening_tool' ? 'pass' : 'fail', fits.join(', ') || 'nothing')

    var state = Block.byItem(Item.of('minecraft:short_grass').getItem()).defaultBlockState(), pos = t.pos(t.x + 2, t.y, t.z + 2)
    function mow(tool, times) {
      var got = { garden: 0, thistle: 0, agri: 0, kinds: {} }
      for (var n = 0; n < times; n++) {
        Block.getDrops(state, t.level, pos, null, null, Item.of(tool)).forEach(function (s) {
          var id = twItemId(s), count = Number(s.getCount())
          if (id == 'trellis:seed') { got.garden += count; var kind = String(Seeds.species(s)); got.kinds[kind] = (got.kinds[kind] || 0) + count }
          if (id == 'faetouched:thistle_seeds') got.thistle += count
          if (id == 'agricraft:seed') got.agri += count
        })
      }
      return got
    }
    // Of 4,000 about 200 and 100. Ran either twice, it would be about 400 and 200.
    var g = mow('minecraft:stick', 4000), kinds = Object.keys(g.kinds).sort()
    var four = kinds.join() == 'faetouched:dewcap,faetouched:glimmerbean,faetouched:hushmoss,faetouched:thimbleroot'
    var right = g.garden > 130 && g.garden < 280 && four && g.thistle > 50 && g.thistle < 160 && g.agri > 0
    t.row('grass', right ? 'pass' : 'fail', '4,000 tufts gave ' + g.garden + ' garden seeds (' + kinds.map(function (k) { return k + ' ' + g.kinds[k] }).join(', ') + '), ' + g.thistle + ' thistle seeds and ' + g.agri + ' of AgriCraft\'s')

    var s = mow('minecraft:shears', 400)
    t.row('shears', s.garden == 0 && s.thistle == 0 ? 'pass' : 'fail', '400 tufts gave shears ' + s.garden + ' garden seeds and ' + s.thistle + ' thistle seeds')
    t.fromRows('The placeholder way into a garden')
  }
}
