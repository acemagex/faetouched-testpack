// Showcase test S6: Station 6 — The Tailor's Loom & Armour Lining (B-107; prototypes/test-world/showcase.md).
// Verifies weaving min_share (2 of 3 wool keeps moonlit, 1 of 3 drops it), two-quale armour lining formula
// (vigour + cut bonus), multi-file effect composition on #faetouched:showcase_linings, and plain armour safety.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['S6'] = {
  id: 'S6',
  title: 'Showcase S6 (Tailor Loom): weaving min_share, lining formula, two composing armour effect files',
  from: 'B-107 showcase (prototypes/test-world/showcase.md)',
  timeout: 20 * 30,
  expect: 2,
  run: function (t) {
    if (!Platform.isLoaded('qualia') || typeof Qualia === 'undefined' || typeof Heddle === 'undefined') {
      t.done('skipped', 'Qualia or Heddle is not loaded')
      return
    }
    var server = t.server
    var ra = server.registryAccess()
    var rm = server.getRecipeManager()
    var CraftingInput = Java.loadClass('net.minecraft.world.item.crafting.CraftingInput')
    var ArrayList = Java.loadClass('java.util.ArrayList')
    var C = 'faetouched:showcase_cut', M = 'faetouched:showcase_marks', V = 'faetouched:showcase_vigour'

    var weaveHolder = rm.byKey(twRl('faetouched:showcase_weave_lining'))
    if (!weaveHolder.isPresent()) {
      t.done('skipped', 'gate off: minecraft/local/suite-test.json is absent')
      return
    }

    function grid(w, h, stacks) {
      var list = new ArrayList()
      for (var i = 0; i < stacks.length; i++) list.add(stacks[i])
      return CraftingInput.of(w, h, list)
    }
    function wool(vig, cut, marks) {
      var st = Item.of('minecraft:white_wool', 1)
      if (vig != null) Qualia.set(st, V, vig)
      if (cut != null) Qualia.set(st, C, cut)
      if (marks != null) Qualia.set(st, M, marks)
      return st
    }
    function qualiaAttrSum(stack, attrId) {
      var mods = stack.getAttributeModifiers().modifiers()
      var sum = 0
      for (var i = 0; i < mods.size(); i++) {
        var e = mods.get(i)
        var mid = e.modifier().id()
        if (String(mid.getNamespace()) == 'qualia' && String(mid.getPath()).indexOf('effect/faetouched/showcase_armour') == 0
          && String(e.attribute().getRegisteredName()) == attrId) {
          sum += Number(e.modifier().amount())
        }
      }
      return sum
    }

    // 1. Weave 2 of 3 moonlit wool (67% >= 35%) vs 1 of 3 (33% < 35%)
    try {
      var weave = weaveHolder.get().value()
      var twoOfThree = weave.assemble(grid(2, 2, [
        wool(9.0, 'clean', ['moonlit']),
        wool(9.0, 'clean', ['moonlit']),
        wool(0, 'clean', null),
        Item.of('minecraft:string', 1)
      ]), ra)
      var oneOfThree = weave.assemble(grid(2, 2, [
        wool(9.0, 'clean', ['moonlit']),
        wool(0, 'clean', null),
        wool(0, 'clean', null),
        Item.of('minecraft:string', 1)
      ]), ra)
      var v2 = Number(Qualia.read(twoOfThree, V))
      var m2 = Qualia.test(twoOfThree, M, 'has', 'moonlit')
      var m1 = Qualia.test(oneOfThree, M, 'has', 'moonlit')
      t.row('weave min_share', Math.abs(v2 - 6.0) < 0.05 && m2 && !m1 ? 'pass' : 'fail',
        '2/3 wool -> vigour=' + v2 + ' (exp 6.0), moonlit=' + m2 + ' (exp true); 1/3 wool -> moonlit=' + m1 + ' (exp false)')
    } catch (err) { t.row('weave min_share', 'error', String(err)) }

    // 2. Line helmet with vigour 7.0 + clean cut (+1.0 bonus -> 8.0) + moonlit
    try {
      var lining = Item.of('minecraft:white_carpet', 1)
      Qualia.set(lining, V, 7.0); Qualia.set(lining, C, 'clean'); Qualia.set(lining, M, ['moonlit'])
      var helm = rm.byKey(twRl('faetouched:showcase_line_helmet')).get().value()
        .assemble(grid(2, 1, [Item.of('minecraft:iron_helmet', 1), lining]), ra)
      var hV = Number(Qualia.read(helm, V))
      var hM = Qualia.test(helm, M, 'has', 'moonlit')
      t.row('line helmet formula', Math.abs(hV - 8.0) < 0.05 && hM ? 'pass' : 'fail',
        'lined helmet vigour=' + hV + ' (exp 8.0 = 7.0 + 1.0 clean bonus), moonlit=' + hM)

      // 3. Two effect files compose on the helmet; plain helmet gets 0
      var hp = qualiaAttrSum(helm, 'minecraft:generic.max_health')
      var tough = qualiaAttrSum(helm, 'minecraft:generic.armor_toughness')
      var kb = qualiaAttrSum(helm, 'minecraft:generic.knockback_resistance')
      var plainHp = qualiaAttrSum(Item.of('minecraft:iron_helmet', 1), 'minecraft:generic.max_health')
      var plainKb = qualiaAttrSum(Item.of('minecraft:iron_helmet', 1), 'minecraft:generic.knockback_resistance')
      t.row('armour effects compose', hp > 6.0 && tough > 2.0 && Math.abs(kb - 0.2) < 0.01 && plainHp == 0 && plainKb == 0 ? 'pass' : 'fail',
        'lined hp=' + hp + ', toughness=' + tough + ', kb=' + kb + '; plain hp=' + plainHp + ', kb=' + plainKb)
    } catch (err) { t.row('line helmet formula', 'error', String(err)) }

    t.fromRows('Station 6 Tailor Loom mechanics')
  }
}
