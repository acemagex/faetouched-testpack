// Showcase test S5: Station 5 — The Sigil Bench & Warding Lectern (B-107; prototypes/test-world/showcase.md).
// Verifies opposite-test twin recipes (at_least/at_most, has/lacks, stored true/false), pick_each random draw,
// label group dominance on ward binding, graded smithing demand, and offhand talisman attributes.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['S5'] = {
  id: 'S5',
  title: 'Showcase S5 (Sigil Bench): twin recipes, has/lacks, stored, pick_each, ward group upgrade, smithing',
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
    var RecipeType = Java.loadClass('net.minecraft.world.item.crafting.RecipeType')
    var CraftingInput = Java.loadClass('net.minecraft.world.item.crafting.CraftingInput')
    var SmithingRecipeInput = Java.loadClass('net.minecraft.world.item.crafting.SmithingRecipeInput')
    var ArrayList = Java.loadClass('java.util.ArrayList')
    var P = 'faetouched:showcase_purity', T = 'faetouched:showcase_temper', M = 'faetouched:showcase_marks'

    if (!rm.byKey(twRl('faetouched:showcase_seal_pure')).isPresent()) {
      t.done('skipped', 'gate off: minecraft/local/suite-test.json is absent')
      return
    }

    function grid(w, h, stacks) {
      var list = new ArrayList()
      for (var i = 0; i < stacks.length; i++) list.add(stacks[i])
      return CraftingInput.of(w, h, list)
    }
    function matches(type, input) {
      var list = rm.getRecipesFor(type, input, level)
      var out = []
      for (var i = 0; i < list.size(); i++) out.push(String(list.get(i).id()))
      return out
    }
    function has(arr, id) { return arr.indexOf(id) >= 0 }

    // 1. Twin at_least 75 / at_most 74
    try {
      var hi = Item.of('faetouched:silver_ingot', 1); Qualia.set(hi, P, 80)
      var lo = Item.of('faetouched:silver_ingot', 1); Qualia.set(lo, P, 40)
      var mHi = matches(RecipeType.CRAFTING, grid(2, 1, [hi, Item.of('minecraft:lapis_lazuli', 1)]))
      var mLo = matches(RecipeType.CRAFTING, grid(2, 1, [lo, Item.of('minecraft:lapis_lazuli', 1)]))
      t.row('twin pure/dross', has(mHi, 'faetouched:showcase_seal_pure') && !has(mHi, 'faetouched:showcase_seal_dross')
        && has(mLo, 'faetouched:showcase_seal_dross') && !has(mLo, 'faetouched:showcase_seal_pure') ? 'pass' : 'fail',
        '80% -> ' + JSON.stringify(mHi) + '; 40% -> ' + JSON.stringify(mLo))
    } catch (err) { t.row('twin pure/dross', 'error', String(err)) }

    // 2. Twin has/lacks moonlit
    try {
      var moonSig = Item.of('faetouched:sidhe_silver_ingot', 1); Qualia.set(moonSig, M, ['moonlit', 'faint_ward'])
      var drySig = Item.of('faetouched:sidhe_silver_ingot', 1); Qualia.set(drySig, M, ['silvered'])
      var aM = matches(RecipeType.CRAFTING, grid(2, 1, [moonSig, Item.of('minecraft:amethyst_shard', 1)]))
      var aD = matches(RecipeType.CRAFTING, grid(2, 1, [drySig, Item.of('minecraft:amethyst_shard', 1)]))
      t.row('has/lacks moonlit', has(aM, 'faetouched:showcase_attune_moon') && !has(aM, 'faetouched:showcase_attune_plain')
        && has(aD, 'faetouched:showcase_attune_plain') && !has(aD, 'faetouched:showcase_attune_moon') ? 'pass' : 'fail',
        'moonlit -> ' + JSON.stringify(aM) + '; non-moonlit -> ' + JSON.stringify(aD))
    } catch (err) { t.row('has/lacks moonlit', 'error', String(err)) }

    // 3. Stored true/false
    try {
      var graded = Item.of('faetouched:silver_ingot', 1); Qualia.set(graded, P, 30)
      var plain = Item.of('faetouched:silver_ingot', 1)
      var sG = matches(RecipeType.CRAFTING, grid(2, 1, [graded, Item.of('minecraft:flint', 1)]))
      var sP = matches(RecipeType.CRAFTING, grid(2, 1, [plain, Item.of('minecraft:flint', 1)]))
      t.row('stored true/false', has(sG, 'faetouched:showcase_assay_graded') && !has(sG, 'faetouched:showcase_assay_plain')
        && has(sP, 'faetouched:showcase_assay_plain') && !has(sP, 'faetouched:showcase_assay_graded') ? 'pass' : 'fail',
        'graded -> ' + JSON.stringify(sG) + '; plain -> ' + JSON.stringify(sP))
    } catch (err) { t.row('stored true/false', 'error', String(err)) }

    // 4. Ward binding group upgrade: faint_ward on sword + royal_ward on sigil -> royal_ward only
    try {
      var sword = Item.of('minecraft:iron_sword', 1)
      Qualia.set(sword, P, 88); Qualia.set(sword, T, 'keen'); Qualia.set(sword, M, ['silvered', 'faint_ward'])
      var sigil = Item.of('faetouched:sidhe_silver_ingot', 1)
      Qualia.set(sigil, M, ['moonlit', 'royal_ward'])
      var bound = rm.byKey(twRl('faetouched:showcase_bind_ward')).get().value().assemble(grid(2, 1, [sword, sigil]), ra)
      var hasRoyal = Qualia.test(bound, M, 'has', 'royal_ward')
      var lacksFaint = Qualia.test(bound, M, 'lacks', 'faint_ward')
      var keepsPur = Number(Qualia.read(bound, P)) == 88 && String(Qualia.written(bound, T)) == 'keen'
      t.row('bind ward group upgrade', hasRoyal && lacksFaint && keepsPur ? 'pass' : 'fail',
        'royal_ward=' + hasRoyal + ', lacks faint_ward=' + lacksFaint + ', purity/temper kept=' + keepsPur)
    } catch (err) { t.row('bind ward group upgrade', 'error', String(err)) }

    // 5. Fae lottery pick_each: always one whole mark, never both
    try {
      var lotRec = rm.byKey(twRl('faetouched:showcase_fae_lot')).get().value()
      var cA = Item.of('minecraft:amethyst_shard', 1); Qualia.set(cA, M, ['silvered'])
      var cB = Item.of('minecraft:amethyst_shard', 1); Qualia.set(cB, M, ['dusk'])
      var sawS = false, sawD = false, sawBoth = false
      for (var n = 0; n < 16; n++) {
        var res = lotRec.assemble(grid(3, 1, [cA.copy(), cB.copy(), Item.of('minecraft:lapis_lazuli', 1)]), ra)
        var s = Qualia.test(res, M, 'has', 'silvered')
        var d = Qualia.test(res, M, 'has', 'dusk')
        if (s && d) sawBoth = true
        else if (s) sawS = true
        else if (d) sawD = true
      }
      t.row('fae lot pick_each', !sawBoth && (sawS || sawD) ? 'pass' : 'fail',
        'over 16 draws: sawSilvered=' + sawS + ', sawDusk=' + sawD + ', sawBoth=' + sawBoth + ' (exp false)')
    } catch (err) { t.row('fae lot pick_each', 'error', String(err)) }

    // 6. Graded smithing demand + offhand talisman attributes
    try {
      var sheetGood = Item.of('faetouched:silver_sheet', 1); Qualia.set(sheetGood, P, 88)
      var sheetPlain = Item.of('faetouched:silver_sheet', 1)
      var smGood = matches(RecipeType.SMITHING, new SmithingRecipeInput(
        Item.of('minecraft:netherite_upgrade_smithing_template', 1), sheetGood, Item.of('minecraft:amethyst_shard', 1)))
      var smPlain = matches(RecipeType.SMITHING, new SmithingRecipeInput(
        Item.of('minecraft:netherite_upgrade_smithing_template', 1), sheetPlain, Item.of('minecraft:amethyst_shard', 1)))

      var ing = Item.of('faetouched:silver_ingot', 1); Qualia.set(ing, P, 88)
      var charged = rm.byKey(twRl('faetouched:showcase_charge_talisman')).get().value()
        .assemble(grid(2, 1, [Item.of('minecraft:prismarine_shard', 1), ing]), ra)
      var mods = charged.getAttributeModifiers().modifiers()
      var hasSpeed = false, hasArmor = false
      for (var k = 0; k < mods.size(); k++) {
        var e = mods.get(k)
        var mid = e.modifier().id()
        if (String(mid.getNamespace()) == 'qualia' && String(mid.getPath()).indexOf('effect/faetouched/showcase_talisman/') == 0) {
          if (String(e.attribute().getRegisteredName()) == 'minecraft:generic.movement_speed') hasSpeed = true
          if (String(e.attribute().getRegisteredName()) == 'minecraft:generic.armor') hasArmor = true
        }
      }
      t.row('smithing & talisman', has(smGood, 'faetouched:showcase_smith_talisman') && !has(smPlain, 'faetouched:showcase_smith_talisman')
        && hasSpeed && hasArmor ? 'pass' : 'fail',
        'smithing good=' + has(smGood, 'faetouched:showcase_smith_talisman') + ', plain=' + has(smPlain, 'faetouched:showcase_smith_talisman')
        + ', talisman speed=' + hasSpeed + ', armor=' + hasArmor)
    } catch (err) { t.row('smithing & talisman', 'error', String(err)) }

    t.fromRows('Station 5 Sigil Bench mechanics')
  }
}
