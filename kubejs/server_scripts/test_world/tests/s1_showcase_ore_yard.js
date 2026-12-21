// Showcase test S1: Station 1 — The Ore Yard & Assay Bench (B-107; prototypes/test-world/showcase.md).
// Verifies the five showcase quales load cleanly, the gated refining carry rule keeps lowest purity minus 4,
// lowest cut and union of marks, and the graded stonecutting recipe accepts pure clean silver and refuses poor/plain.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['S1'] = {
  id: 'S1',
  title: 'Showcase S1 (Ore Yard): quales load, refining carry rule, graded stonecutting',
  from: 'B-107 showcase (prototypes/test-world/showcase.md)',
  timeout: 20 * 30,
  expect: 2,
  run: function (t) {
    if (!Platform.isLoaded('qualia') || typeof Qualia === 'undefined' || typeof Heddle === 'undefined') {
      t.done('skipped', 'Qualia or Heddle is not loaded')
      return
    }
    var server = t.server
    var level = t.level
    var ra = server.registryAccess()
    var rm = server.getRecipeManager()
    var dispatcher = server.getCommands().getDispatcher()
    var source = server.createCommandSourceStack().withSuppressedOutput()
    var RecipeType = Java.loadClass('net.minecraft.world.item.crafting.RecipeType')
    var CraftingInput = Java.loadClass('net.minecraft.world.item.crafting.CraftingInput')
    var SingleRecipeInput = Java.loadClass('net.minecraft.world.item.crafting.SingleRecipeInput')
    var ArrayList = Java.loadClass('java.util.ArrayList')

    var P = 'faetouched:showcase_purity'
    var T = 'faetouched:showcase_temper'
    var C = 'faetouched:showcase_cut'
    var M = 'faetouched:showcase_marks'
    var V = 'faetouched:showcase_vigour'

    function grid(w, h, stacks) {
      var list = new ArrayList()
      for (var i = 0; i < stacks.length; i++) list.add(stacks[i])
      return CraftingInput.of(w, h, list)
    }
    function makeOre(purity, cut, marks) {
      var st = Item.of('faetouched:raw_galena', 1)
      if (purity != null) Qualia.set(st, P, purity)
      if (cut != null) Qualia.set(st, C, cut)
      if (marks != null) Qualia.set(st, M, marks)
      return st
    }
    function hasMatch(type, input, id) {
      var list = rm.getRecipesFor(type, input, level)
      for (var i = 0; i < list.size(); i++) if (String(list.get(i).id()) == id) return true
      return false
    }

    try {
      var QualiaApi = Java.loadClass('dev.acemagex.qualia.api.QualiaApi')
      var allDeclared = [P, T, C, M, V].every(function (id) { return QualiaApi.quale(twRl(id)).isPresent() })
      var refused = Number(dispatcher.execute('qualia refused', source))
      var carryRefused = Number(dispatcher.execute('qualia carry refused', source))
      t.row('quales loaded', allDeclared && refused == 0 && carryRefused == 0 ? 'pass' : 'fail',
        'all 5 showcase quales declared=' + allDeclared + ', qualia refused=' + refused + ', carry refused=' + carryRefused)
    } catch (err) {
      t.row('quales loaded', 'error', String(err))
    }

    var refineHolder = rm.byKey(twRl('faetouched:showcase_refine_silver'))
    if (!refineHolder.isPresent()) {
      t.row('refine rich', 'skipped', 'gate off: minecraft/local/suite-test.json is absent')
      t.row('refine mixed', 'skipped', 'gate off: minecraft/local/suite-test.json is absent')
      t.row('stonecut graded', 'skipped', 'gate off: minecraft/local/suite-test.json is absent')
      t.done('skipped', 'gate off: minecraft/local/suite-test.json is absent (quales loaded OK)')
      return
    }

    try {
      var recipe = refineHolder.get().value()
      var richIn = grid(3, 1, [makeOre(92, 'clean', ['silvered']), makeOre(92, 'clean', ['silvered']), Item.of('minecraft:coal', 1)])
      var richOut = recipe.assemble(richIn, ra)
      var rP = Number(Qualia.read(richOut, P))
      var rC = String(Qualia.written(richOut, C))
      var rM = Qualia.test(richOut, M, 'has', 'silvered')
      t.row('refine rich', rP == 88 && rC == 'clean' && rM ? 'pass' : 'fail',
        'two rich ores refined -> purity ' + rP + ' (exp 88), cut ' + rC + ' (exp clean), silvered=' + rM)

      var mixIn = grid(3, 1, [makeOre(92, 'clean', ['silvered']), makeOre(22, null, null), Item.of('minecraft:coal', 1)])
      var mixOut = recipe.assemble(mixIn, ra)
      var mP = Number(Qualia.read(mixOut, P))
      var mC = Qualia.isStored(mixOut, C)
      var mM = Qualia.test(mixOut, M, 'has', 'silvered')
      t.row('refine mixed', mP == 18 && !mC && mM ? 'pass' : 'fail',
        'rich+poor ore refined -> purity ' + mP + ' (exp 18), cut stored=' + mC + ' (exp false/rough), silvered=' + mM)
    } catch (err) {
      t.row('refine rich', 'error', String(err))
    }

    try {
      var good = Item.of('faetouched:silver_ingot', 1); Qualia.set(good, P, 88); Qualia.set(good, C, 'clean')
      var wrongCut = Item.of('faetouched:silver_ingot', 1); Qualia.set(wrongCut, P, 88); Qualia.set(wrongCut, C, 'fair')
      var lowPur = Item.of('faetouched:silver_ingot', 1); Qualia.set(lowPur, P, 50); Qualia.set(lowPur, C, 'clean')
      var okGood = hasMatch(RecipeType.STONECUTTING, new SingleRecipeInput(good), 'faetouched:showcase_trim_silver')
      var okCut = hasMatch(RecipeType.STONECUTTING, new SingleRecipeInput(wrongCut), 'faetouched:showcase_trim_silver')
      var okLow = hasMatch(RecipeType.STONECUTTING, new SingleRecipeInput(lowPur), 'faetouched:showcase_trim_silver')
      t.row('stonecut graded', okGood && !okCut && !okLow ? 'pass' : 'fail',
        'stonecutting matches pure+clean=' + okGood + ', fair-cut=' + okCut + ', low-purity=' + okLow)
    } catch (err) {
      t.row('stonecut graded', 'error', String(err))
    }

    t.fromRows('Station 1 Ore Yard mechanics')
  }
}
