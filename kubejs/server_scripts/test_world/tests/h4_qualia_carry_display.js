// Qualia 0.3.0's carry rules and display in a running game (B-098; suite/qualia/docs/testing.md). The logic that needs
// no game (the carry file and its refusals, each aggregate, through, value, what is left alone; the formatter's text and
// colours for each shape and band, both triangles, unknown values) is Qualia's own JUnit tests'; this checks only what
// needs the game, one fact a row, through /qualia (read through Brigadier: t.cmd returns nothing) and the Qualia binding.
// The test data is the pack's, in kubejs/data/faetouched/qualia/: the carry rules carry/h4_refine.json (target
// faetouched:h4_refine: purity's lowest, less 5, onto the iron ingot) and carry/h4_machine.json (target
// faetouched:h4_run_ore: purity's lowest onto the ingot, not the water), and H3's quales, now with literal names.
//   carry loads     the H4 carry rules load (qualia carry list: 2 or more)
//   carry refused   an item-only quale read with no aggregate is refused (qualia carry check: 0)
//   notice          a made notice for a target carries the value (qualia carry run: 80 in, 75 out)
//   crafting        the crafting route: the recipe's own assemble on two raw iron at 80 and 40 gives an ingot at 35
//   machine         the Multiblocked2 route: one raw iron at 80 in, an ingot at 80 out
//   machine plain   the output the rule does not name, the run's water, is plain
//   lines           Qualia.lines gives "Cut: fair", "Purity: 90% ▲", "faetouched:h4_gone: 3" for one stack holding all three
//   tooltip         getTooltipLines with no player puts "Purity: 90% ▲" right under the name (the call Jade's dropped-item
//                   view makes)
//   tank            a Create fluid tank holding water at purity 90 gives one line (qualia lines block: 1)
// The crafting and machine rows need the gate file minecraft/local/suite-test.json, closed by default and opened only
// inside a headless run's --overlay (with the generated h4_machine.sm); without it they say skipped, with the reason.
// The whole test is skipped when Qualia is not installed.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['H4'] = {
  id: 'H4',
  title: 'Qualia\'s carry rules and display in a running game: the rule files, the made notice, the crafting and machine routes, the lines, the tooltip, a tank',
  from: 'systems suite phase 1, segment 4 (B-098)',
  timeout: 20 * 30,
  expect: 3,
  run: function (t) {
    if (!Platform.isLoaded('qualia')) { t.done('skipped', 'Qualia is not installed'); return }
    var server = t.server
    var dispatcher = server.getCommands().getDispatcher()
    var source = server.createCommandSourceStack().withSuppressedOutput()
    var TagParser = Java.loadClass('net.minecraft.nbt.TagParser')
    var RecipeType = Java.loadClass('net.minecraft.world.item.crafting.RecipeType')
    var CraftingInput = Java.loadClass('net.minecraft.world.item.crafting.CraftingInput')
    var ArrayList = Java.loadClass('java.util.ArrayList')
    var TooltipContext = Java.loadClass('net.minecraft.world.item.Item$TooltipContext')
    var TooltipFlag = Java.loadClass('net.minecraft.world.item.TooltipFlag')
    var P = 'faetouched:h3_purity'
    var C = 'faetouched:h3_cut'
    var UP = String.fromCharCode(0x25B2)

    function row(name, command, ok, describe) {
      var got
      try { got = Number(dispatcher.execute(command, source)) } catch (err) { t.row(name, 'error', command + ' threw ' + err); return }
      t.log(name + ': ' + command + ' -> ' + got)
      t.row(name, ok(got) ? 'pass' : 'fail', describe + ' (returned ' + got + ')')
    }
    function is(n) { return function (got) { return got == n } }
    // A stack from its saved form, so a raw stored value of an undeclared quale can be written too.
    function stackOf(values) {
      return TwItemStack.parseOptional(server.registryAccess(), TagParser.parseTag('{id:"minecraft:raw_iron",count:1,components:{"qualia:values":{format:1,values:' + values + '}}}'))
    }
    var iron80 = 'minecraft:raw_iron[qualia:values={format:1,values:{"' + P + '":80}}]'

    row('carry loads', 'qualia carry list', function (n) { return n >= 2 }, 'the H4 carry rules load')
    row('carry refused', 'qualia carry check faetouched:h4_bad {"format":1,"target":"faetouched:h4_bad","carry":[{"quale":"' + C + '","from":["minecraft:raw_iron"],"to":["minecraft:iron_ingot"]}]}',
      is(0), 'an item-only quale with no combine, read with no aggregate, is refused by the loader\'s checks')
    row('notice', 'qualia carry run faetouched:h4_refine item ' + iron80 + ' 1 to item minecraft:iron_ingot 1 read ' + P, is(75),
      'a made notice for faetouched:h4_refine carries purity 80 through the rule (lowest, less 5: 75)')

    // lines: the formatter's text, through the binding (a command hands back only a number)
    try {
      var all = stackOf('{"' + C + '":2,"' + P + '":90,"faetouched:h4_gone":3}')
      var lines = Qualia.lines(all)   // a Java list: read it by index
      var got = []
      for (var i = 0; i < lines.size(); i++) got.push(String(lines.get(i).getString()))
      var want = ['Cut: fair', 'Purity: 90% ' + UP, 'faetouched:h4_gone: 3']
      t.row('lines', JSON.stringify(got) == JSON.stringify(want) ? 'pass' : 'fail', 'the lines of a stack holding cut fair, purity 90 and an undeclared value: ' + JSON.stringify(got))
    } catch (err) {
      t.row('lines', 'error', 'Qualia.lines threw ' + err)
    }

    // tooltip: the real tooltip path with no player, as Jade's dropped-item view calls it
    try {
      var tip = stackOf('{"' + P + '":90}').getTooltipLines(TooltipContext.of(t.level), null, TooltipFlag.NORMAL)
      var second = tip.size() > 1 ? String(tip.get(1).getString()) : '(none)'
      t.row('tooltip', second == 'Purity: 90% ' + UP ? 'pass' : 'fail', 'the line under the name, with no player: ' + JSON.stringify(second))
    } catch (err) {
      t.row('tooltip', 'error', 'getTooltipLines threw ' + err)
    }

    // crafting: the recipe's own assemble call (the spike's B1 call), gated
    var rm = server.getRecipeManager()
    var holder = rm.byKey(twRl('faetouched:h4_refine'))
    if (!holder.isPresent()) {
      t.row('crafting', 'skipped', 'the test recipe faetouched:h4_refine is not loaded: its gate file minecraft/local/suite-test.json is shut (a headless run opens it through --overlay)')
    } else {
      try {
        var list = new ArrayList()
        list.add(stackOf('{"' + P + '":80}'))
        list.add(stackOf('{"' + P + '":40}'))
        var grid = CraftingInput.of(2, 1, list)
        var found = rm.getRecipeFor(RecipeType.CRAFTING, grid, t.level)
        var winner = found.isPresent() ? String(found.get().id()) : 'none'
        if (winner != 'faetouched:h4_refine') {
          t.row('crafting', 'error', 'two raw iron in a grid make ' + winner + ', not the test recipe: the row would test another recipe')
        } else {
          var result = holder.get().value().assemble(grid, server.registryAccess())
          var purity = Qualia.read(result, P)
          t.row('crafting', purity == 35 ? 'pass' : 'fail', 'two raw iron at 80 and 40 craft an ingot at ' + purity + ' (lowest, less 5: 35)')
        }
      } catch (err) {
        t.row('crafting', 'error', 'the assemble call threw ' + err)
      }
    }

    // tank: a Create fluid tank holding graded water; /qualia lines block runs in the test's dimension
    var tx = t.x + 2, ty = t.y, tz = t.z + 2
    t.setblock(tx, ty, tz, 'create:fluid_tank')

    var machineReady = TwRegistries.BLOCK.keySet().contains(twRl(H4_MACHINE_ID)) && rm.byKey(twRl(H4_RUN_ORE)).isPresent()
    var mx = t.x + 6, my = t.y, mz = t.z + 6
    if (machineReady) t.setblock(mx, my, mz, H4_MACHINE_ID)

    t.after(5, function () {
      try {
        var water = Fluid.of('minecraft:water', 1000)   // KubeJS 7: a NeoForge FluidStack (Registry.get is overloaded for Rhino)
        Qualia.set(water, P, 90)
        var filled = t.fill(tx, ty, tz, water)
        if (filled <= 0) t.row('tank', 'error', 'the Create fluid tank took no water, so the row tells nothing')
        else row('tank', 'execute in ' + t.dim + ' run qualia lines block ' + tx + ' ' + ty + ' ' + tz, is(1), 'a tank holding water at purity 90 gives one line')
      } catch (err) {
        t.row('tank', 'error', 'setting up the tank threw ' + err)
      }

      if (!machineReady) {
        t.row('machine', 'skipped', 'the test machine ' + H4_MACHINE_ID + ' or its recipe ' + H4_RUN_ORE + ' is not registered: the gate file minecraft/local/suite-test.json is shut (a headless run opens it through --overlay, with the generated h4_machine.sm)')
        t.row('machine plain', 'skipped', 'see the machine row')
        t.fromRows('Qualia\'s carry rules and display through its commands and the binding')
        return
      }
      var be = t.be(mx, my, mz)
      if (be == null || typeof be.getMetaMachine != 'function') { t.row('machine', 'error', 'no Multiblocked2 machine at the plot (block: ' + t.blockId(mx, my, mz) + ')'); t.row('machine plain', 'error', 'see the machine row'); t.fromRows('see the rows'); return }
      var machine = be.getMetaMachine()
      var left = machine.getTraitByName('in_item').storage.insertItem(0, stackOf('{"' + P + '":80}'), false)
      if (!left.isEmpty()) { t.row('machine', 'error', 'the machine\'s input slot refused the raw iron'); t.row('machine plain', 'error', 'see the machine row'); t.fromRows('see the rows'); return }
      var waited = 0
      t.poll(2, function () {
        waited += 2
        var input = machine.getTraitByName('in_item').storage.getStackInSlot(0)
        var out = machine.getTraitByName('out_item').storage.getStackInSlot(0)
        var carried = !machine.getCustomData().contains(H4_RUN_INPUTS)   // the finish handler takes the kept input off
        if (!(input.isEmpty() && !out.isEmpty() && carried) && waited < 100) return false
        if (out.isEmpty()) {
          t.row('machine', 'error', 'the run never finished in ' + waited + ' ticks: the machine did not run, so the row tells nothing')
          t.row('machine plain', 'error', 'see the machine row')
        } else {
          var ingot = Qualia.read(out, P)
          t.row('machine', ingot == 80 ? 'pass' : 'fail', 'one raw iron at 80 in, an ingot at ' + ingot + ' out, after ' + waited + ' ticks')
          var fluid = machine.getTraitByName('out_fluid').storages[0].getFluid()
          if (fluid.isEmpty()) t.row('machine plain', 'error', 'the run put no water in the tank, so the row tells nothing')
          else t.row('machine plain', Qualia.isStored(fluid, P) ? 'fail' : 'pass', 'the water, which no entry names, ' + (Qualia.isStored(fluid, P) ? 'carries purity ' + Qualia.read(fluid, P) : 'is plain'))
        }
        t.fromRows('Qualia\'s carry rules and display through its commands, the binding and the two routes')
        return true
      })
    })
  }
}
