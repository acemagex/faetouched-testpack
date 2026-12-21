// Qualia 0.9.0's play stop H13 (B-114; suite/qualia/docs/testing.md "H13"): the two crafting recipes behind the same
// gate as H4 and H12 (minecraft/local/suite-test.json, closed by default), so a normal world has neither. Each has a
// carry rule under data/faetouched/qualia/carry/ so EMI's info pages and recipe marks show the 0.9.0 fixes:
//   faetouched:h13_star   shapeless: gold ingot + clay ball -> gold ingot; carry/h13_star.json uses {"item": "*"} in
//                         both "from" and "to" for faetouched:h13_finish (labels: rough, polished)
//   faetouched:h13_tag    shapeless: compass + clay ball -> compass; carry/h13_tag.json uses "#minecraft:compasses" in
//                         "to" for faetouched:h13_edge (compass gets the info page; recovery_compass does not)
// Remove with the test files before a release.

var H13_GATE_ON = (function () {
  try {
    var text = String(JsonIO.readString('local/suite-test.json'))
    return text != 'null' && text.length > 0
  } catch (err) { return false }
})()

if (H13_GATE_ON) {
  ServerEvents.recipes(function (event) {
    if (typeof Qualia == 'undefined') { console.error('[suite-test] H13: Qualia is not loaded; no H13 recipes'); return }
    function guarded(name, make) {
      try { make() } catch (err) { console.error('[suite-test] H13: the recipe ' + name + ' could not be made: ' + err) }
    }
    guarded('h13_star', function () {
      event.shapeless('minecraft:gold_ingot', ['minecraft:gold_ingot', 'minecraft:clay_ball']).id('faetouched:h13_star').modifyResult('faetouched:h13_star')
    })
    guarded('h13_tag', function () {
      event.shapeless('minecraft:compass', ['minecraft:compass', 'minecraft:clay_ball']).id('faetouched:h13_tag').modifyResult('faetouched:h13_tag')
    })
  })

  // carry/h13_star.json: union of faetouched:h13_finish labels from any input onto any output
  ServerEvents.modifyRecipeResult('faetouched:h13_star', function (event) {
    var out = event.item
    try {
      if (typeof Qualia != 'undefined') out = Qualia.carry('faetouched:h13_star', event.grid, event.item)
    } catch (err) {
      console.error('[suite-test] H13 crafting carry (star) failed: ' + err)
    }
    event.success(out)
  })

  // carry/h13_tag.json: lowest faetouched:h13_edge from the compass onto outputs in #minecraft:compasses
  ServerEvents.modifyRecipeResult('faetouched:h13_tag', function (event) {
    var out = event.item
    try {
      if (typeof Qualia != 'undefined') out = Qualia.carry('faetouched:h13_tag', event.grid, event.item)
    } catch (err) {
      console.error('[suite-test] H13 crafting carry (tag) failed: ' + err)
    }
    event.success(out)
  })
}
