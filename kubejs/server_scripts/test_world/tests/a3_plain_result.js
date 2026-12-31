// Spike A3 (knowledge/archive/proposals/systems-suite-spike.md; prototypes/suite-spike/README.md; B-119 rerun with real
// qualia): does an ordinary recipe (with no carry rule) take raw iron carrying a real quale value (faetouched:a_purity)
// and give a plain result?
//   furnace: the real check, one furnace smelting one graded raw iron;
//   crafting grid and Create's crushing: the recipe lookup only (does the recipe accept the graded input, and is
//   the result plain). The real crushing wheels and the hand-crafted grid were run by the author (2026-12-01) with
//   the stand-in mark and gave plain results.
// Skipped when Qualia is not installed.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

var TwA3RecipeType = Java.loadClass('net.minecraft.world.item.crafting.RecipeType')
var TwA3CraftingInput = Java.loadClass('net.minecraft.world.item.crafting.CraftingInput')
var TwA3SingleInput = Java.loadClass('net.minecraft.world.item.crafting.SingleRecipeInput')
var TwA3Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
var TwA3ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')

var TW_A3_QUALE = 'faetouched:a_purity'
var TW_A3_VALUE = 70

TEST_WORLD_TESTS['A3'] = {
  id: 'A3',
  title: 'Does an ordinary recipe take marked iron and give a plain result?',
  from: 'systems suite spike, tier A (B-119 rerun with real qualia)',
  timeout: 20 * 30,
  expect: 11,
  run: function (t) {
    if (!Platform.isLoaded('qualia') || typeof Qualia === 'undefined') { t.done('skipped', 'Qualia is not installed'); return }
    var level = t.level
    var access = level.registryAccess()
    var plainIngot = t.stack('minecraft:iron_ingot', 1, null)
    var gradedIron = function (val) {
      var s = t.stack('minecraft:raw_iron', 1, null)
      if (val != null) Qualia.set(s, TW_A3_QUALE, val)
      return s
    }
    var describe = function (s) {
      return { id: t.describe(s).id, count: Number(s.getCount()), stored: Boolean(Qualia.isStored(s, TW_A3_QUALE)), purity: Number(Qualia.read(s, TW_A3_QUALE)) }
    }

    // Crafting grid, by recipe lookup: nine raw iron into a block, plain and graded.
    var craft = function (val) {
      var items = []
      for (var i = 0; i < 9; i++) items.push(gradedIron(val))
      var input = TwA3CraftingInput.of(3, 3, items)
      var found = level.getRecipeManager().getRecipeFor(TwA3RecipeType.CRAFTING, input, level)
      if (!found.isPresent()) return null
      return found.get().value().assemble(input, access)
    }
    try {
      var plainBlock = craft(null)
      var gradedBlock = craft(TW_A3_VALUE)
      if (plainBlock == null) t.row('crafting grid (recipe lookup)', 'error', 'the control found no recipe for nine plain raw iron')
      else if (gradedBlock == null) t.row('crafting grid (recipe lookup)', 'fail', 'no recipe accepts nine raw iron at a_purity ' + TW_A3_VALUE)
      else if (!t.sameStack(plainBlock, gradedBlock) || Qualia.isStored(gradedBlock, TW_A3_QUALE) || Number(Qualia.read(gradedBlock, TW_A3_QUALE)) != 0) {
        t.row('crafting grid (recipe lookup)', 'fail', 'the result differs from the plain one: ' + JSON.stringify(describe(gradedBlock)))
      } else t.row('crafting grid (recipe lookup)', 'pass', 'accepted; the result ' + describe(gradedBlock).id + ' is plain (no stored a_purity)')
    } catch (err) { t.row('crafting grid (recipe lookup)', 'error', String(err)) }

    // Create's crushing, by recipe lookup.
    try {
      var crushing = TwA3Registries.RECIPE_TYPE.get(TwA3ResourceLocation.parse('create:crushing'))
      var crush = function (val) {
        var found = level.getRecipeManager().getRecipeFor(crushing, new TwA3SingleInput(gradedIron(val)), level)
        return found.isPresent() ? String(found.get().id()) : null
      }
      var plainRecipe = crush(null)
      var gradedRecipe = crush(TW_A3_VALUE)
      if (plainRecipe == null) t.row('crushing (recipe lookup)', 'error', 'the control found no crushing recipe for plain raw iron')
      else if (gradedRecipe != plainRecipe) t.row('crushing (recipe lookup)', 'fail', 'graded raw iron matched ' + gradedRecipe + ' instead of ' + plainRecipe)
      else t.row('crushing (recipe lookup)', 'pass', 'accepted by ' + gradedRecipe + ' (its results are fixed in the recipe, so they carry no qualia)')
    } catch (err) { t.row('crushing (recipe lookup)', 'error', String(err)) }

    // Furnace: one graded piece is enough to show whether the result is plain (rule 3, the author's words: "you only
    // need to smelt one item to verify whether it loses data"). One smelt takes 200 ticks; checked every 10.
    var x = t.x + 2, y = t.y, z = t.z + 4
    t.setblock(x, y, z, 'minecraft:furnace[facing=north]')
    t.putSlot(x, y, z, 1, t.stack('minecraft:coal', 1, null))
    t.putSlot(x, y, z, 0, gradedIron(TW_A3_VALUE))
    var waited = 0
    t.poll(10, function () {
      waited += 10
      var out = t.be(x, y, z).getItem(2)
      if (out.isEmpty()) {
        if (waited < 300) return false
        // Well past one smelt with nothing out: the furnace refused the graded piece, or lost it.
        t.row('furnace', 'fail', 'nothing came out in 15 s; the furnace holds ' + JSON.stringify(t.contents(x, y, z)))
      } else if (!t.sameStack(out, plainIngot) || Qualia.isStored(out, TW_A3_QUALE) || Number(Qualia.read(out, TW_A3_QUALE)) != 0) {
        t.row('furnace', 'fail', 'the ingot from graded iron is not plain: ' + JSON.stringify(describe(out)))
      } else t.row('furnace', 'pass', 'one graded raw iron (a_purity ' + TW_A3_VALUE + ') smelted; the ingot is plain (no stored a_purity)')
      t.fromRows()
      return true
    })
  }
}
