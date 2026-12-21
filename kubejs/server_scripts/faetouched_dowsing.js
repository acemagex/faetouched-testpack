// The dowsing rod's recipe (B-173). The rod is Lode's item (suite/lode/README.md, "The dowsing rod"); what it points at is
// its lode:attunement component, here the pack's tin rod file (kubejs/data/faetouched/lode/rod/tin.json).
// A placeholder recipe, the author's call (2026-12-13, "89. A"): two sticks and one tin ingot, shapeless, giving a tin rod.
// The result is written as KubeJS 2101.7 reads an item string: the ID, then its components in brackets.

ServerEvents.recipes(e => {
  e.shapeless('lode:dowsing_rod[lode:attunement="faetouched:tin"]', ['minecraft:stick', 'minecraft:stick', 'faetouched:tin_ingot'])
    .id('faetouched:lode/dowsing_rod_tin')
})

// B-180: the recipe viewer lists only the bare rod, which is not attuned and finds nothing (the author took one from EMI
// on 2026-12-13, and it neither aimed nor crossed). Add the tin rod beside it, so the list offers one that works. The bare
// rod stays listed: EMI applies removals after every addition, so a removal by the item's ID would hide both (a removal
// matching only a stack with no attunement was not found or tried).
RecipeViewerEvents.addEntries('item', e => {
  e.add('lode:dowsing_rod[lode:attunement="faetouched:tin"]')
})
