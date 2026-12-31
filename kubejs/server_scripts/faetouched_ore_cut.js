// What a cut of ore does (knowledge/gameplay/professions/grades-in-use.md): raw ore from a vein worked by hand is cut
// rough, fair or clean (faetouched:cut), and a cleaner cut smelts sooner and gives more when crushed.
// Every number here is a placeholder, the author's to change. Rough is what the ore gave before cuts counted, and
// plain ore counts as rough, so no cut may give less than rough.
//
// Each kind of recipe is written once for each cut, with the test "exactly", so every stack matches one recipe and
// only one. A cut left out would be stock that no recipe takes, and Create's crushing wheels destroy such an item.
// The same goes for all tin, plain too, if data/faetouched/qualia/quale/cut.json is renamed or fails to load: then no
// test passes. Qualia says so in the log, and N12 fails.
// The recipe IDs are listed in reference/dumps/extra-ids-ore-cut.txt.
var ORE_CUT = 'faetouched:cut'
var ORE_CUTS = [
  // smelt and blast: ticks for one ore. extra: the chance of a second crushed ore.
  { cut: 'rough', smelt: 200, blast: 100, extra: 0 },
  { cut: 'fair', smelt: 160, blast: 80, extra: 0.2 },
  { cut: 'clean', smelt: 100, blast: 50, extra: 0.5 }
]
// The ores whose cut counts. replaces: the recipes on this raw ore that take any cut (Create's own).
var ORE_CUT_ORES = [
  { metal: 'tin', raw: 'faetouched:raw_tin', ingot: 'faetouched:tin_ingot', crushed: 'create:crushed_raw_tin', xp: 0.7,
    replaces: ['create:crushing/raw_tin'] }
]

ServerEvents.recipes(e => {
  var graded = typeof Qualia != 'undefined'
  if (!graded) console.warn('[ore cut] Qualia is not loaded: every ore counts as rough')
  ORE_CUT_ORES.forEach(ore => {
    function id(path) { return 'faetouched' + ':metals/' + ore.metal + '/' + path }
    ore.replaces.forEach(old => { e.remove({ id: old }) })
    ORE_CUTS.forEach(c => {
      if (!graded && c.cut != 'rough') return
      var input = graded ? Qualia.ingredient(ore.raw, { quale: ORE_CUT, exactly: c.cut }) : Ingredient.of(ore.raw)
      // Rough keeps the plain names, since it is the recipe the ore had before.
      var from = '_from_raw' + (c.cut == 'rough' ? '' : '_' + c.cut)
      e.smelting(ore.ingot, input).xp(ore.xp).cookingTime(c.smelt).id(id(ore.metal + '_ingot' + from + '_smelting'))
      e.blasting(ore.ingot, input).xp(ore.xp).cookingTime(c.blast).id(id(ore.metal + '_ingot' + from + '_blasting'))
      var results = [CreateItem.of(ore.crushed, 1)]
      if (c.extra > 0) results.push(CreateItem.of(ore.crushed, c.extra))
      results.push(CreateItem.of('create:experience_nugget', 0.75))
      e.recipes.create.crushing(results, input).processingTime(400).id(id('crushed_raw_' + ore.metal + from + '_crushing'))
    })
  })
})
