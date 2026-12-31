// Spike B1 (knowledge/archive/proposals/systems-suite-spike.md, "Tier B, cut by the three rules"; prototypes/suite-spike/tier-b.md):
// can a KubeJS callback write data on a crafted result, per craft?
// The test recipe faetouched:spike_b1 (one raw iron into an iron nugget, shapeless) has .modifyResult, and its
// ServerEvents.modifyRecipeResult handler (server_scripts/test_world/spike_tier_b.js) copies the input's spike mark onto the
// result and always writes spike_ran:1, so an unmarked result says whether the handler ran at all. Two rows, reported
// apart, since the first may pass where the second does not:
//   - "the recipe's own call": the script asks the recipe manager which crafting recipe one raw iron makes (a control:
//     another recipe winning would make the crafter row mean nothing), then calls the recipe's assemble itself, once with
//     an input marked 1 and once marked 2 (per craft, with no world needed);
//   - "a Create mechanical crafter": one crafter, placed and turned by script, given one raw iron marked 2, crafting once
//     into a chest above it (pointing up sends the result up). A crafter has no shaft (KineticBlock.hasShaftTowards is
//     false and the crafter doesn't override it): it turns only as a small cog, so a creative motor drives a cogwheel
//     beside it on the same axis (the first headless run, with the motor at its back, left it at 0 RPM).
// A crafter that never turns or never crafts is an error, never a pass or a fail.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['B1'] = {
  id: 'B1',
  title: 'A KubeJS callback writes the input\'s data on a crafted result, per craft',
  from: 'systems suite spike, tier B',
  requires: ['spike-b'],
  timeout: 20 * 40,
  expect: 8,
  run: function (t) {
    var RecipeTypeClass = Java.loadClass('net.minecraft.world.item.crafting.RecipeType')
    var CraftingInputClass = Java.loadClass('net.minecraft.world.item.crafting.CraftingInput')
    var ArrayListClass = Java.loadClass('java.util.ArrayList')
    var rm = t.server.getRecipeManager()

    // What the handler wrote on a result: { ran, mark }.
    var read = function (stack) {
      var cd = stack.get(TwDataComponents.CUSTOM_DATA)
      if (cd == null) return { id: twItemId(stack), ran: false, mark: null }
      var tag = cd.copyTag()
      return { id: twItemId(stack), ran: tag.contains('spike_ran'), mark: tag.contains('spike') ? Number(tag.getInt('spike')) : null }
    }
    var verdict = function (got, mark) {
      if (!got.ran) return 'fail'
      return got.mark === mark ? 'pass' : 'fail'
    }
    var grid = function (mark) {
      var list = new ArrayListClass()
      list.add(t.stack('minecraft:raw_iron', 1, mark))
      return CraftingInputClass.of(1, 1, list)
    }

    var holder = rm.byKey(twRl(SPIKE_B1_RECIPE))
    if (!holder.isPresent()) { t.done('error', 'the test recipe ' + SPIKE_B1_RECIPE + ' is not loaded (gate file read on /reload: see latest.log for [spike] lines)'); return }
    var found = rm.getRecipeFor(RecipeTypeClass.CRAFTING, grid(1), t.level)
    var winner = found.isPresent() ? String(found.get().id()) : 'none'
    t.data({ recipeForOneRawIron: winner })
    if (winner != SPIKE_B1_RECIPE) { t.done('error', 'one raw iron in a crafting grid makes ' + winner + ', not the test recipe ' + SPIKE_B1_RECIPE + ': the crafter row would test another recipe'); return }

    // Row 1: the recipe's own assemble call, per craft.
    // A throw from the script's own call (a Rhino overload, say) is the script's fault: the row is an error, not a fail.
    var byCall = [1, 2].map(function (mark) {
      var got
      try { got = read(holder.get().value().assemble(grid(mark), t.server.registryAccess())) } catch (err) { got = { error: String(err) } }
      got.input = mark
      return got
    })
    t.data({ byRecipeCall: byCall })
    var callErrors = byCall.filter(function (g) { return g.error })
    if (callErrors.length) t.row('the recipe\'s own call', 'error', 'the script\'s assemble call threw: ' + callErrors[0].error)
    else t.row('the recipe\'s own call', byCall.every(function (g) { return verdict(g, g.input) == 'pass' }) ? 'pass' : 'fail', byCall.map(function (g) {
      return 'input marked ' + g.input + ': ' + g.id + ' ' + (g.ran ? 'carries ' + JSON.stringify(g.mark) : 'without spike_ran (the handler did not run)')
    }).join('; '))

    // Row 2: one mechanical crafter, crafting once.
    var x = t.x + 4, y = t.y, z = t.z + 4
    t.setblock(x, y + 1, z, 'minecraft:chest[facing=south]')
    t.setblock(x, y, z, 'create:mechanical_crafter[facing=north,pointing=up]')
    t.setblock(x + 1, y, z, 'create:cogwheel[axis=z]')
    t.setblock(x + 1, y, z + 1, 'create:creative_motor[facing=north]{ScrollValue:64}')
    t.after(5, function () {
      var h = t.itemHandler(x, y, z)
      if (h == null) { t.row('a Create mechanical crafter', 'error', 'the crafter has no item handler'); t.fromRows(); return }
      var left = h.insertItem(0, t.stack('minecraft:raw_iron', 1, 2), false)
      if (!left.isEmpty()) { t.row('a Create mechanical crafter', 'error', 'the crafter refused the raw iron'); t.fromRows(); return }
      var waited = 0
      t.poll(5, function () {
        waited += 5
        var chest = t.be(x, y + 1, z)
        var made = null
        for (var i = 0; chest != null && i < chest.getContainerSize(); i++) {
          var s = chest.getItem(i)
          if (!s.isEmpty()) { made = read(s); break }
        }
        if (made == null && waited < 400) return false
        var crafter = t.be(x, y, z)
        var inCrafter = t.contents(x, y, z)
        var seen = 'after ' + waited + ' ticks: crafter at ' + (crafter == null ? '?' : crafter.getSpeed()) + ' RPM holding ' + JSON.stringify(inCrafter) + ', chest ' + JSON.stringify(made)
        t.log(seen)
        t.data({ byCrafter: { result: made, ticks: waited } })
        if (made == null) {
          t.row('a Create mechanical crafter', 'error', (inCrafter.length ? 'the crafter never crafted ' : 'the crafter\'s slot emptied but nothing reached the chest above ') + seen + ': the row tells nothing')
        } else {
          t.row('a Create mechanical crafter', verdict(made, 2), 'input marked 2: ' + made.id + ' ' + (made.ran ? 'carries ' + JSON.stringify(made.mark) : 'without spike_ran (the handler did not run in the crafter)'))
        }
        t.fromRows('each row\'s result should carry its own input\'s mark; the rows are reported apart')
        return true
      })
    })
  }
}
