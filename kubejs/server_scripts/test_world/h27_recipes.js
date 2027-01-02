// Heddle 0.36.0's test world H27 (suite/heddle/docs/rules-in-machine-recipes.md): one recipe for H12's test machine that
// runs only while a Heddle rule holds, behind the same gate as H12's (the file minecraft/local/suite-test.json, closed by
// default and opened only inside a headless run's --overlay). The rule asks for glowstone on top of the machine and light
// that is never missing, so the test can lay the glowstone, take it away in the middle of the work and lay it again.
// Remove with the test files before a release.

ServerEvents.recipes(function (event) {
  var open = false
  try {
    var text = String(JsonIO.readString('local/suite-test.json'))
    open = text != 'null' && text.length > 0
  } catch (err) { open = false }
  if (!open) return
  if (typeof Heddle == 'undefined' || typeof Heddle.recipeCondition == 'undefined') { console.error('[suite-test] H27: this Heddle has no recipeCondition; no H27 recipe'); return }
  event.recipes.faetouched.h12_run().id('faetouched:h27_rule_run').duration(60)
    .inputItems('minecraft:flint')
    .outputItems('minecraft:stick')
    .addCondition(Heddle.recipeCondition({
      type: 'all', conditions: [
        { type: 'predicate', heddle_says: { text: 'glowstone lies on it' }, predicate: { condition: 'minecraft:location_check', offsetY: 1, predicate: { block: { blocks: 'minecraft:glowstone' } } } },
        { type: 'compare', left: { type: 'light', kind: 'block' }, op: '>=', right: 0 }
      ]
    }))
})
