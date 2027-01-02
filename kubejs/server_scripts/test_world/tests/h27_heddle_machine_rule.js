// Heddle 0.36.0 in a running game (suite/heddle/docs/rules-in-machine-recipes.md): rules say themselves, and a
// Multiblocked2 recipe asks one. What needs no game (every type's words, the brackets, the once-only reading) is Heddle's
// own WordsTest's. One fact a row:
//   names          an item, a tag and a fluid are said by the names players read, a text component's words as given
//   says itself    the recipe's condition, read back as the client gets it (through NBT), says "Needs: ..." in plain words
//   waits          flint in the machine and no glowstone on it: 60 ticks and nothing begins
//   stops, says why  with the glowstone the work begins; taken away after a while, the machine waits and gives the rule as
//                  its reason (which Jade shows), and nothing comes out
//   goes on        with the glowstone back the work is finished
// The machine and the recipe are H12's and server_scripts/test_world/h27_recipes.js's, behind the gate file
// minecraft/local/suite-test.json, opened only by a headless run's --overlay; without it those rows say skipped.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['H27'] = {
  id: 'H27',
  title: 'Heddle 0.36.0: rules in plain words, and a machine recipe that asks one',
  from: 'issue 120, Heddle 0.36.0',
  timeout: 20 * 60,
  expect: 20,
  run: function (t) {
    if (typeof Heddle == 'undefined' || typeof Heddle.says == 'undefined') { t.done('skipped', 'no Heddle 0.36.0'); return }
    function words(rule) { return String(Heddle.says(Heddle.condition(rule))) }
    try {
      var got = [
        words({ type: 'item_is', item: 'minecraft:stick' }),
        words({ type: 'item_is', item: '#minecraft:planks', subject: 'frame' }),
        words({ type: 'fluid_is', fluid: 'minecraft:water', amount: { min: 100, max: 250 } }),
        words({ type: 'predicate', predicate: { condition: 'minecraft:weather_check', raining: false } }),
        words({ type: 'chance', probability: 1, heddle_says: { text: 'whenever you like' } })
      ]
      t.log('names: ' + JSON.stringify(got))
      var good = got[0] == 'the item is Stick' && got[1].indexOf('the item is ') == 0 && got[1].indexOf(' (frame)') > 0 &&
        got[2] == 'the fluid is Water, 100 to 250 mB' && got[3] == 'it is not raining' && got[4] == 'whenever you like'
      t.row('names', good ? 'pass' : 'fail', got.join('; '))
    } catch (err) { t.row('names', 'error', 'the row threw ' + err) }

    var recipe = t.server.getRecipeManager().byKey(twRl('faetouched:h27_rule_run'))
    if (!TwRegistries.BLOCK.keySet().contains(twRl('faetouched:h12_machine')) || !recipe.isPresent()) {
      t.row('machine', 'skipped', 'the test machine faetouched:h12_machine or the recipe faetouched:h27_rule_run is not registered: the gate is shut, or the overlay lacks h12_machine.sm')
      t.fromRows('rules in plain words')
      return
    }
    var NEEDS = 'Needs: glowstone lies on it and the light from blocks is at least 0'
    try {
      var condition = recipe.get().value().conditions.get(0)
      var there = String(condition.copy().getTooltips().getString())
      t.row('says itself', there == NEEDS ? 'pass' : 'fail', 'after a trip through NBT: ' + there)
    } catch (err) { t.row('says itself', 'error', 'the row threw ' + err) }

    var mx = t.x + 4, my = t.y, mz = t.z + 4
    t.setblock(mx, my, mz, 'faetouched:h12_machine')
    t.setblock(mx, my + 1, mz, 'minecraft:air')
    t.after(5, function () {
      var be = t.be(mx, my, mz)
      if (be == null || typeof be.getMetaMachine != 'function') { t.row('waits', 'error', 'no machine at the plot: ' + t.blockId(mx, my, mz)); t.fromRows('see the rows'); return }
      var machine = be.getMetaMachine()
      var logic = machine.getRecipeLogic()
      machine.getTraitByName('in_item').storage.insertItem(0, t.stack('minecraft:flint', 1), false)
      function out() { return machine.getTraitByName('out_item').storage.getStackInSlot(0) }
      var phase = 'waits'
      var ticks = 0
      var stoppedAt = 0
      t.poll(1, function () {
        ticks++
        if (phase == 'waits') {
          if (logic.isWorking() || !out().isEmpty()) { t.row('waits', 'fail', 'the machine began with nothing on it, after ' + ticks + ' ticks'); t.fromRows('see the rows'); return true }
          if (ticks < 60) return false
          t.row('waits', 'pass', 'nothing began in 60 ticks')
          t.setblock(mx, my + 1, mz, 'minecraft:glowstone')
          phase = 'begins'; ticks = 0
          return false
        }
        if (phase == 'begins') {
          if (logic.getProgress() < 10) {
            if (ticks < 200) return false
            t.row('stops, says why', 'fail', 'the work never began with glowstone on the machine (progress ' + logic.getProgress() + ')'); t.fromRows('see the rows'); return true
          }
          t.setblock(mx, my + 1, mz, 'minecraft:air')
          stoppedAt = logic.getProgress()
          phase = 'stopped'; ticks = 0
          return false
        }
        if (phase == 'stopped') {
          if (ticks < 80) return false
          var reason = logic.getWaitingReason()
          var why = reason == null ? '(none)' : String(reason.getString())
          var ok = logic.isWaiting() && out().isEmpty() && why.indexOf(NEEDS) > 0
          t.row('stops, says why', ok ? 'pass' : 'fail', 'taken away at progress ' + stoppedAt + ' of 60; 80 ticks later waiting ' + logic.isWaiting() + ', output empty ' + out().isEmpty() + ', reason: ' + why)
          t.setblock(mx, my + 1, mz, 'minecraft:glowstone')
          phase = 'goes on'; ticks = 0
          return false
        }
        if (out().isEmpty() && ticks < 200) return false
        t.row('goes on', out().isEmpty() ? 'fail' : 'pass', out().isEmpty() ? 'nothing came out in 200 ticks' : 'finished ' + ticks + ' ticks after the glowstone was back')
        t.fromRows('rules in plain words, and a machine recipe that asks one')
        return true
      })
    })
  }
}
