// The machines of BetterEnd and BetterNether are out (server_scripts/faetouched_better_machines.js; issue 534).
//   BX1 none can be made      no recipe gives one of the seven machines, and none of their three kinds of recipe is left
//   BX1 melting stays         the 36 recipes that melt BetterEnd gear to nuggets are all there
//   BX1 hidden in EMI         EMI's own file disables the same seven machines (how EMI draws it, only a client shows)
//   BX1 smelter still smelts  a placed smelter still blasts raw iron: the control, so the next row's smelter runs too
//   BX1 placed ones stay      all seven stand and hold what was put in; iron and ender dust, which a smelter made into
//                             terminite, aren't touched, and its fuel isn't lit
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['BX1'] = {
  id: 'BX1',
  title: 'The machines of BetterEnd and BetterNether can\'t be made, and placed ones lose nothing',
  from: 'issue 534 (the author, 2026-11-18)',
  timeout: 20 * 30,
  expect: 5,
  run: function (t) {
    if (!Platform.isLoaded('betterend') || !Platform.isLoaded('betternether')) { t.done('skipped', 'BetterEnd or BetterNether is not installed'); return }
    var access = t.level.registryAccess()
    var made = [], own = [], melting = 0, unread = 0
    t.level.getRecipeManager().getRecipes().forEach(function (holder) {
      var recipe = holder.value(), id = String(holder.id()), gives
      if (BETTER_MACHINE_RECIPES.indexOf(String(TwRegistries.RECIPE_SERIALIZER.getKey(recipe.getSerializer()))) >= 0) own.push(id)
      try { gives = twItemId(recipe.getResultItem(access)) } catch (err) { unread++; return }
      if (BETTER_MACHINES.indexOf(gives) >= 0) made.push(id)
      if (/^betterend:.+_nugget_(smelting|blasting)$/.test(id) && /^betterend:.+_nugget$/.test(gives)) melting++
    })
    t.data({ recipes_without_a_readable_result: unread })
    t.row('none can be made', made.length + own.length == 0 ? 'pass' : 'fail',
      made.length + ' recipes give a machine, ' + own.length + ' need one ' + made.concat(own).slice(0, 12).join(', '))
    t.row('melting stays', melting == 36 ? 'pass' : 'fail', melting + ' of 36 melting recipes')

    var emi = JSON.parse(String(JsonIO.readString('kubejs/assets/emi/index/stacks/faetouched_better_machines.json')))
    t.row('hidden in EMI', emi.disable === true && emi.filters.slice().sort().join() == BETTER_MACHINES.slice().sort().join() ? 'pass' : 'fail',
      'EMI\'s file names ' + emi.filters.length + ' items, the script ' + BETTER_MACHINES.length)

    // One of each in a row, two blocks apart; the control smelter stands behind its twin.
    var y = t.y, z = t.z + 5, back = z + 3
    function at(id) { return t.x + 1 + 2 * BETTER_MACHINES.indexOf(id) }
    BETTER_MACHINES.forEach(function (id) { t.setblock(at(id), y, z, id) })
    var pedestal = at('betterend:infusion_pedestal'), smelter = at('betterend:end_stone_smelter'), forge = at('betternether:cincinnasite_forge')
    t.setblock(smelter, y, back, 'betterend:end_stone_smelter')
    t.putSlot(smelter, y, back, 0, t.stack('minecraft:raw_iron', 1))
    t.putSlot(smelter, y, back, 2, t.stack('minecraft:lava_bucket', 1))
    t.putSlot(smelter, y, z, 0, t.stack('minecraft:iron_ingot', 1))
    t.putSlot(smelter, y, z, 1, t.stack('betterend:ender_dust', 1))
    t.putSlot(smelter, y, z, 2, t.stack('minecraft:lava_bucket', 1))
    t.putSlot(pedestal, y, z, 0, t.stack('minecraft:diamond', 1))
    t.putSlot(forge, y, z, 0, t.stack('minecraft:raw_iron', 1)) // no fuel, so it only holds it
    function held(x, atZ) { return t.contents(x, y, atZ).map(function (s) { return s.count + ' ' + s.id }).join(', ') }
    var waited = 0
    t.poll(10, function () {
      waited += 10
      var out = t.be(smelter, y, back).getItem(3)
      if (out.isEmpty() && waited < 300) return false
      t.row('smelter still smelts', twItemId(out) == 'minecraft:iron_ingot' ? 'pass' : 'fail', 'after ' + waited + ' ticks it holds ' + held(smelter, back))
      var stand = BETTER_MACHINES.filter(function (id) { return t.blockId(at(id), y, z) == id }).length
      var holds = [held(pedestal, z), held(smelter, z), held(forge, z)].join(' | ')
      var want = '1 minecraft:diamond | 1 minecraft:iron_ingot, 1 betterend:ender_dust, 1 minecraft:lava_bucket | 1 minecraft:raw_iron'
      t.row('placed ones stay', stand == BETTER_MACHINES.length && holds == want ? 'pass' : 'fail', stand + ' of ' + BETTER_MACHINES.length + ' stand; they hold ' + holds)
      t.fromRows()
      return true
    })
  }
}
