// What a cut of tin does (server_scripts/faetouched_ore_cut.js; knowledge/gameplay/professions/grades-in-use.md).
// The numbers are placeholders the author may change, so the rows ask for the order (a cleaner cut is never worse), and
// for rough being what tin gave before, not for the figures of fair and clean.
//   N12 one recipe     plain, rough, fair and clean raw tin each match exactly one recipe to smelt, to blast, to crush,
//                      also with a Richness on it, as tin from a vein has
//   N12 plain is rough plain tin takes the rough recipes, which give what tin always gave: items, time, experience
//   N12 one ingot      every cut cooks to one tin ingot, for the same experience
//   N12 never worse    each cut is as quick as the one below it or quicker, and clean is quicker than rough
//   N12 crushed tin    2,000 seeded rolls of each crushing recipe: never fewer than one, clean more than rough
//   N12 furnaces       two real furnaces: clean tin is an ingot before rough tin is, and neither ingot carries a Cut
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['N12'] = {
  id: 'N12',
  title: 'Tin veins: what a rough, fair or clean cut of tin does',
  from: 'the first grade to count (the author, 2026-12-24)',
  timeout: 20 * 40,
  expect: 14,
  run: function (t) {
    if (!Platform.isLoaded('qualia') || typeof Qualia === 'undefined') { t.done('skipped', 'Qualia is not installed'); return }
    var level = t.level
    var RecipeType = Java.loadClass('net.minecraft.world.item.crafting.RecipeType')
    var SingleRecipeInput = Java.loadClass('net.minecraft.world.item.crafting.SingleRecipeInput')
    var RandomSource = Java.loadClass('net.minecraft.util.RandomSource')
    var CUT = 'faetouched:cut'
    var CUTS = ['rough', 'fair', 'clean']
    var KINDS = [
      { name: 'smelting', type: RecipeType.SMELTING, rough: 'faetouched:metals/tin/tin_ingot_from_raw_smelting' },
      { name: 'blasting', type: RecipeType.BLASTING, rough: 'faetouched:metals/tin/tin_ingot_from_raw_blasting' },
      { name: 'crushing', type: TwRegistries.RECIPE_TYPE.get(twRl('create:crushing')), rough: 'faetouched:metals/tin/crushed_raw_tin_from_raw_crushing' }
    ]
    // Rough is the Cut's default, so Qualia stores nothing for it: a rough stack is a plain one until it has a Richness.
    function tin(cut, richness) {
      var s = t.stack('faetouched:raw_tin', 1, null)
      if (cut) Qualia.set(s, CUT, cut)
      if (richness) Qualia.set(s, 'faetouched:richness', richness)
      return s
    }
    // The one recipe of a kind that takes a cut of tin (null: plain tin).
    function only(kind, cut, richness) {
      var list = level.getRecipeManager().getRecipesFor(kind.type, new SingleRecipeInput(tin(cut, richness)), level)
      var ids = []
      for (var i = 0; i < list.size(); i++) ids.push(String(list.get(i).id()))
      if (ids.length != 1) throw new Error((cut || 'plain') + ' tin matches ' + ids.length + ' ' + kind.name + ' recipes: ' + ids.join(', '))
      return list.get(0)
    }
    function ticks(kind, cut) { return Number(only(kind, cut).value().getCookingTime()) }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }

    check('one recipe', function () {
      var ids = {}
      KINDS.forEach(function (k) {
        CUTS.concat([null]).forEach(function (c) {
          var id = String(only(k, c).id()), rich = String(only(k, c, 50).id())
          if (id != rich) throw new Error((c || 'plain') + ' tin takes ' + id + ', and with a Richness ' + rich)
          ids[id] = true
        })
      })
      return Object.keys(ids).length == 9 ? true : Object.keys(ids).join(', ')
    }, 'every cut, and plain tin, matches one recipe of each kind, nine in all, with a Richness or without')

    check('plain is rough', function () {
      var bad = KINDS.filter(function (k) { return String(only(k, null).id()) != k.rough || String(only(k, 'rough').id()) != k.rough })
      if (bad.length) return bad.map(function (k) { return k.name + ' takes ' + only(k, null).id() }).join(', ')
      var smelt = ticks(KINDS[0], null), blast = ticks(KINDS[1], null)
      if (smelt != 200 || blast != 100) return smelt + ' and ' + blast + ' ticks'
      // Create's own recipe, which the pack takes out: one crushed tin, a nugget three times in four, 400 ticks.
      var crush = only(KINDS[2], null).value(), outs = crush.getRollableResults(), gives = []
      for (var i = 0; i < outs.size(); i++) gives.push(outs.get(i).getStack().getCount() + ' ' + twItemId(outs.get(i).getStack()) + ' ' + Number(outs.get(i).getChance()).toFixed(2))
      var crushed = gives.join(', ') + ', ' + crush.getProcessingDuration() + ' ticks'
      return crushed == '1 create:crushed_raw_tin 1.00, 1 create:experience_nugget 0.75, 400 ticks' ? true : crushed
    }, 'plain tin takes the rough recipes: 200 ticks in a furnace, 100 in a blast furnace, and crushed as by Create\'s own recipe')

    check('one ingot', function () {
      for (var k = 0; k < 2; k++) {
        for (var i = 0; i < CUTS.length; i++) {
          var r = only(KINDS[k], CUTS[i]).value(), out = r.getResultItem(level.registryAccess())
          var got = out.getCount() + ' ' + twItemId(out) + ' for ' + Number(r.getExperience()).toFixed(2)
          if (got != '1 faetouched:tin_ingot for 0.70') return CUTS[i] + ' ' + KINDS[k].name + ': ' + got
        }
      }
      return true
    }, 'every cut cooks to one tin ingot, for the 0.7 experience tin always gave')

    check('never worse', function () {
      for (var i = 1; i < CUTS.length; i++) {
        for (var k = 0; k < 2; k++) {
          var now = ticks(KINDS[k], CUTS[i]), below = ticks(KINDS[k], CUTS[i - 1])
          if (now > below) return CUTS[i] + ' ' + KINDS[k].name + ' takes ' + now + ' ticks, ' + CUTS[i - 1] + ' ' + below
        }
      }
      return ticks(KINDS[0], 'clean') < ticks(KINDS[0], 'rough') ? true : 'clean tin smelts no sooner than rough'
    }, 'a cleaner cut is never slower, and clean is quicker than rough')

    check('crushed tin', function () {
      var ROLLS = 2000
      var sums = CUTS.map(function (c) {
        var recipe = only(KINDS[2], c).value(), random = RandomSource.create(12), sum = 0
        for (var i = 0; i < ROLLS; i++) {
          var stacks = recipe.rollResults(random), n = 0
          for (var j = 0; j < stacks.size(); j++) if (twItemId(stacks.get(j)) == 'create:crushed_raw_tin') n += Number(stacks.get(j).getCount())
          if (n < 1) throw new Error('a roll of ' + c + ' tin gave no crushed tin')
          sum += n
        }
        return sum
      })
      t.log('crushed tin from ' + ROLLS + ' raw: rough, fair, clean ' + sums.join(', '))
      return sums[0] == ROLLS && sums[1] >= sums[0] && sums[2] >= sums[1] && sums[2] > sums[0] ? true : sums.join(', ')
    }, 'rough gives one each, and a cleaner cut never gives less')

    // Two furnaces side by side, one coal each. Slots: 0 the ore, 1 the fuel, 2 the ingot.
    var spots = [{ cut: 'clean', x: t.x + 1 }, { cut: 'rough', x: t.x + 3 }]
    spots.forEach(function (s) {
      t.setblock(s.x, t.y, t.z + 1, 'minecraft:furnace')
      t.putSlot(s.x, t.y, t.z + 1, 0, tin(s.cut))
      t.putSlot(s.x, t.y, t.z + 1, 1, t.stack('minecraft:coal', 1, null))
    })
    var start = twTick(t.server)
    t.poll(1, function () {
      spots.forEach(function (s) {
        if (s.at != null) return
        var out = t.be(s.x, t.y, t.z + 1).getItem(2)
        if (out.isEmpty()) return
        s.at = twTick(t.server) - start
        s.id = twItemId(out)
        s.stored = Boolean(Qualia.isStored(out, CUT))
      })
      if (!spots.every(function (s) { return s.at != null })) return false
      var ok = spots.every(function (s) { return s.id == 'faetouched:tin_ingot' && !s.stored }) && spots[0].at < spots[1].at
      t.row('furnaces', ok ? 'pass' : 'fail', spots.map(function (s) { return s.cut + ' tin gave ' + s.id + ' after ' + s.at + ' ticks' + (s.stored ? ', with a Cut' : '') }).join('; '))
      t.fromRows('what a cut of tin does')
      return true
    })
  }
}
