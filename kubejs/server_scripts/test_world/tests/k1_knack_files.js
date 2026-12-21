// Knack 0.1.0's files and sync (B-124; suite/knack/docs/testing.md, K1). Module K's test knacks and tool types are pack
// data under faetouched:, generated here through KubeJS's data generation (as H3 declares a quale) ONLY when the server
// runs with -Dknack.test=true, the switch that also registers the test behaviours knack:test_flat and knack:test_mode. In
// the author's ordinary game no file is generated, so nothing loads and nothing is logged. Without the switch the rows
// that need the files say skipped, and only the channel's row runs.
//   loaded       the five test knacks and the test tool type load; faetouched:k_broken is refused for its two active slots
//   resolves     an iron shovel resolves to faetouched:k_shovel (Knack.toolType)
//   channel      the definitions channel knack:definitions is registered, and its value holds no cost amount
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

if (Platform.isLoaded('knack') && Java.loadClass('java.lang.Boolean').getBoolean('knack.test')) {
  ServerEvents.generateData('after_mods', function (event) {
    var running = { type: 'if', condition: { type: 'knack:running' }, then: 2 }
    event.json('faetouched:knack/knack/k_flat', { format: 1, behaviour: 'knack:test_flat',
      settings: { multiplier: 4, duration_ticks: 40, cooldown_ticks: 100 }, cost: { when: 'activation', amount: 3 } })
    event.json('faetouched:knack/knack/k_flat_block', { format: 1, behaviour: 'knack:test_flat',
      settings: { multiplier: 4, duration_ticks: 40, cooldown_ticks: 0 }, cost: { when: 'block', amount: running } })
    event.json('faetouched:knack/knack/k_flat_both', { format: 1, behaviour: 'knack:test_flat',
      settings: { multiplier: 2, duration_ticks: 40, cooldown_ticks: 0 },
      cost: [{ when: 'activation', amount: 1 }, { when: 'block', amount: { type: 'if', condition: { type: 'knack:running' }, then: 1 } }] })
    event.json('faetouched:knack/knack/k_mode', { format: 1, behaviour: 'knack:test_mode' })
    event.json('faetouched:knack/knack/k_mode_b', { format: 1, behaviour: 'knack:test_mode' })
    event.json('faetouched:knack/tool_type/k_shovel', { format: 1, stacks: { type: 'heddle:tool_can', ability: 'shovel_dig' }, order: -1000,
      slots: [{ id: 'active', kind: 'active', source: 'conferred',
        knacks: ['faetouched:k_flat', 'faetouched:k_flat_block', 'faetouched:k_flat_both', 'faetouched:k_mode', 'faetouched:k_mode_b'] }] })
    event.json('faetouched:knack/tool_type/k_broken', { format: 1, stacks: { type: 'heddle:tool_can', ability: 'axe_dig' }, order: -1000,
      slots: [{ id: 'active', kind: 'active', source: 'conferred', knacks: ['faetouched:k_flat'] },
        { id: 'second', kind: 'active', source: 'conferred', knacks: ['faetouched:k_mode'] }] })
  })
}

TEST_WORLD_TESTS['K1'] = {
  id: 'K1',
  title: 'Knack 0.1.0: knack and tool type files, and the definitions channel',
  from: 'systems suite phase 2a, segment 2 (B-124)',
  timeout: 10 * 20,
  expect: 1,
  run: function (t) {
    if (!Platform.isLoaded('knack')) { t.done('skipped', 'Knack is not installed'); return }
    var KnackMod = Java.loadClass('dev.acemagex.knack.Knack')
    var testRun = Java.loadClass('java.lang.Boolean').getBoolean('knack.test')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
    var Items = Java.loadClass('net.minecraft.world.item.Items')
    var ours = ['faetouched:k_flat', 'faetouched:k_flat_block', 'faetouched:k_flat_both', 'faetouched:k_mode', 'faetouched:k_mode_b']
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    // KubeJS's class filter refuses net.neoforged.fml.LogicalSide, so the server side is passed by name (KubeJS converts
    // a string to an enum parameter)
    var set = null
    var sideError = ''
    ;['server', 'SERVER'].forEach(function (name) {
      if (set != null) return
      try { set = KnackMod.definitions().get(name) } catch (err) { sideError += name + ': ' + err + '; ' }
    })
    if (set == null) { t.done('error', 'could not read the server\'s knack set: ' + sideError); return }
    if (testRun) {
      check('loaded', function () {
        var ids = Knack.knacks()
        var found = 0
        for (var i = 0; i < ids.size(); i++) if (ours.indexOf(String(ids.get(i))) >= 0) found++
        var why = set.refused().get(ResourceLocation.parse('faetouched:k_broken'))
        var refused = why != null && String(why).indexOf('two active slots') >= 0 ? true : String(why)
        var shovel = set.toolType(ResourceLocation.parse('faetouched:k_shovel')).isPresent()
        return found == 5 && shovel && refused === true ? true : found + ' test knacks, k_shovel ' + shovel + ', k_broken refused for ' + refused
      }, 'five test knacks and the test tool type load; faetouched:k_broken (two active slots) is refused')
      check('resolves', function () {
        var type = Knack.toolType(new ItemStack(Items.IRON_SHOVEL))
        return type == 'faetouched:k_shovel' ? true : String(type)
      }, 'an iron shovel is of the tool type faetouched:k_shovel')
    } else {
      t.row('loaded', 'skipped', 'the server runs without -Dknack.test=true: no test files are generated')
      t.row('resolves', 'skipped', 'the server runs without -Dknack.test=true: no test files are generated')
    }
    check('channel', function () {
      var ch = KnackMod.channel()
      if (ch == null) return 'no channel'
      var value = Java.loadClass('dev.acemagex.knack.data.DefinitionsValue').of(set)
      var withAmount = false
      value.knacks().values().forEach(function (json) { if (String(json).indexOf('"amount"') >= 0) withAmount = true })
      return String(ch.id()) == 'knack:definitions' && !withAmount ? true : String(ch.id()) + ', an amount sent ' + withAmount
    }, 'the channel knack:definitions is registered and sends no cost amount')
    t.fromRows()
  }
}
