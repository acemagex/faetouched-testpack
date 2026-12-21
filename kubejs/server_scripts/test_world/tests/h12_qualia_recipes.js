// Qualia 0.8.0's recipe ingredients in a running game (B-108; suite/qualia/docs/testing.md, api-sketch-0.8.md section
// 12). What needs no game (a requirement's reading and refusals, the marker's codecs, the opposite tests, the words of
// the demand lines, the EMI plugin's first load) is Qualia's own JUnit tests'; this checks, one fact a row, that each
// recipe type the docs name parses a Qualia ingredient and matches through its test, on a dedicated server.
// Matches are read with the recipe manager's getRecipesFor (every recipe that matches, not only the first: the pack
// has other recipes on the same items, and the first match follows a hash map's order), unless a row says it runs
// Create's own code.
// Test data, the pack's: kubejs/data/faetouched/qualia/quale/h12_*.json, qualia/carry/h12_block.json, tags/item/
// h12_empty.json, recipe/h12_json_smelt.json and h12_json_tag.json, and the gated recipes of
// server_scripts/test_world/h12_recipes.js (with the Multiblocked2 test machine mbd2/machines/h12_machine.json). The
// gated rows need the file minecraft/local/suite-test.json, opened only inside a headless run's --overlay; without it
// they say skipped. The JSON recipe rows need no gate. The whole test is skipped when Qualia is not installed.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['H12'] = {
  id: 'H12',
  title: 'Qualia\'s recipe ingredients in a running game: every recipe type the docs name, the opposite tests, tags, the marker, the carry channel',
  from: 'systems suite phase 1, segment 9 (B-108)',
  timeout: 20 * 40,
  expect: 8,
  run: function (t) {
    if (!Platform.isLoaded('qualia')) { t.done('skipped', 'Qualia is not installed'); return }
    var server = t.server
    var level = t.level
    var ra = server.registryAccess()
    var dispatcher = server.getCommands().getDispatcher()
    var source = server.createCommandSourceStack().withSuppressedOutput()
    var TagParser = Java.loadClass('net.minecraft.nbt.TagParser')
    var RecipeType = Java.loadClass('net.minecraft.world.item.crafting.RecipeType')
    var CraftingInput = Java.loadClass('net.minecraft.world.item.crafting.CraftingInput')
    var SingleRecipeInput = Java.loadClass('net.minecraft.world.item.crafting.SingleRecipeInput')
    var SmithingRecipeInput = Java.loadClass('net.minecraft.world.item.crafting.SmithingRecipeInput')
    var ArrayList = Java.loadClass('java.util.ArrayList')
    var TooltipContext = Java.loadClass('net.minecraft.world.item.Item$TooltipContext')
    var TooltipFlag = Java.loadClass('net.minecraft.world.item.TooltipFlag')
    var FluidAction = Java.loadClass('net.neoforged.neoforge.fluids.capability.IFluidHandler$FluidAction')
    var QualiaApi = Java.loadClass('dev.acemagex.qualia.api.QualiaApi')
    var QualiaMod = Java.loadClass('dev.acemagex.qualia.Qualia')
    var P = 'faetouched:h12_purity'
    var G = 'faetouched:h12_grit'
    var M = 'faetouched:h12_marks'
    var rm = server.getRecipeManager()
    var gated = rm.byKey(twRl('faetouched:h12_block')).isPresent()
    var GATE_NOTE = 'the gated H12 recipes are not loaded: the gate file minecraft/local/suite-test.json is shut (a headless run opens it through --overlay)'

    function row(name, command, ok, describe) {
      var got
      try { got = Number(dispatcher.execute(command, source)) } catch (err) { t.row(name, 'error', command + ' threw ' + err); return }
      t.log(name + ': ' + command + ' -> ' + got)
      t.row(name, ok(got) ? 'pass' : 'fail', describe + ' (returned ' + got + ')')
    }
    function is(n) { return function (got) { return got == n } }
    // A stack from its saved form, with the given stored values (each quale ID to its stored whole number), or plain.
    function stack(item, values) {
      var comps = values == null ? '' : ',components:{"qualia:values":{format:1,values:' + JSON.stringify(values) + '}}'
      return TwItemStack.parseOptional(ra, TagParser.parseTag('{id:"' + item + '",count:1' + comps + '}'))
    }
    function purity(item, v) { var o = {}; o[P] = v; return stack(item, o) }
    function grit(v) { var o = {}; o[G] = v; return stack('minecraft:raw_iron', o) }
    // Every recipe of a type that matches an input, by ID.
    function matches(type, input) {
      var list = rm.getRecipesFor(type, input, level)
      var out = []
      for (var i = 0; i < list.size(); i++) out.push(String(list.get(i).id()))
      return out
    }
    function has(list, id) { return list.indexOf(id) >= 0 }
    // "in for the graded input, out for the plain one"
    function inOut(name, type, graded, plain, id, what) {
      try {
        var a = matches(type, graded)
        var b = matches(type, plain)
        t.row(name, has(a, id) && !has(b, id) ? 'pass' : 'fail', what + ': ' + id + ' matches the graded input ' + has(a, id) + ', the plain one ' + has(b, id))
      } catch (err) {
        t.row(name, 'error', 'the row threw ' + err)
      }
    }
    function grid(w, h, stacks) {
      var list = new ArrayList()
      for (var i = 0; i < stacks.length; i++) list.add(stacks[i])
      return CraftingInput.of(w, h, list)
    }
    function nine(s) { var a = []; for (var i = 0; i < 9; i++) a.push(s.copy()); return a }
    function guardedRow(name, fn) {
      try { fn() } catch (err) { t.row(name, 'error', 'the row threw ' + err) }
    }
    function typeOf(id) { return TwRegistries.RECIPE_TYPE.get(twRl(id)) }
    function hasMarker(s) { return String(s.getComponentsPatch()).indexOf('qualia:demand') >= 0 }

    // ---- no gate: the commands, the JSON recipe files, the carry channel, the description

    row('check', 'qualia ingredient check minecraft:iron_ingot[qualia:values={format:1,values:{"' + P + '":95}}] {"items":"minecraft:iron_ingot","require":[{"quale":"' + P + '","at_least":90}]}',
      is(1), 'an ingredient given as text passes a graded ingot')
    row('check undeclared', 'qualia ingredient check minecraft:iron_ingot {"items":"minecraft:iron_ingot","require":[{"quale":"faetouched:h12_nothing","at_least":1}]}',
      is(0), 'a requirement naming an undeclared quale fails')
    guardedRow('carry channel', function () {
      var entries = QualiaMod.carryChannelValue().entries()
      var found = false
      for (var i = 0; i < entries.size(); i++) if (String(entries.get(i).id()) == 'faetouched:h12_block') found = true
      t.row('carry channel', found ? 'pass' : 'fail', 'the qualia:carry_files channel ' + (found ? 'holds' : 'lacks') + ' faetouched:h12_block among its ' + entries.size() + ' file(s)')
    })
    guardedRow('description', function () {
      var q = QualiaApi.quale(twRl(P))
      var d = q.isPresent() && q.get().description().isPresent() ? String(q.get().description().get().getString()) : '(none)'
      t.row('description', d.indexOf('How much of the metal') == 0 ? 'pass' : 'fail', 'h12_purity.json\'s description reads ' + JSON.stringify(d))
    })
    row('description refused', 'qualia check faetouched:h12_d {"format":1,"shape":"percentage","carriers":["item"],"name":{"text":"D"},"description":5}', is(0),
      'a quale whose description is a number is refused')

    inOut('json', RecipeType.SMELTING, new SingleRecipeInput(grit(2)), new SingleRecipeInput(stack('minecraft:raw_iron', null)), 'faetouched:h12_json_smelt',
      'the JSON recipe file, raw iron of grit exactly fine')

    guardedRow('tag, json', function () {
      var a = matches(RecipeType.CRAFTING, grid(2, 1, [purity('minecraft:iron_ingot', 95), stack('minecraft:stick', null)]))
      var b = matches(RecipeType.CRAFTING, grid(2, 1, [stack('minecraft:iron_ingot', null), stack('minecraft:stick', null)]))
      var h = rm.byKey(twRl('faetouched:h12_json_tag'))
      var arr = h.isPresent() ? h.get().value().getIngredients().get(0).getStackArray() : []
      var marked = 0
      for (var i = 0; i < arr.length; i++) if (hasMarker(arr[i])) marked++
      var ok = has(a, 'faetouched:h12_json_tag') && !has(b, 'faetouched:h12_json_tag') && arr.length >= 1 && marked == arr.length
      t.row('tag, json', ok ? 'pass' : 'fail', '#c:ingots/iron in a JSON recipe: graded ' + has(a, 'faetouched:h12_json_tag') + ', plain ' + has(b, 'faetouched:h12_json_tag') + '; its examples list ' + arr.length + ' item(s), ' + marked + ' marked')
    })

    guardedRow('tag, empty', function () {
      var ing = Qualia.ingredient('#faetouched:h12_empty', { quale: P, at_least: 90 })
      var arr = ing.getStackArray()
      var name = arr.length == 1 ? String(arr[0].getHoverName().getString()) : '(' + arr.length + ' stacks)'
      var ok = arr.length == 1 && name.indexOf('Empty Tag: ') == 0 && ing.hasNoItems()
      t.row('tag, empty', ok ? 'pass' : 'fail', 'an empty tag gives NeoForge\'s own stand-in ' + JSON.stringify(name) + ', which counts as no items (' + ing.hasNoItems() + '), so KubeJS drops such a recipe as it drops a vanilla one')
    })

    // ---- gated: the recipes h12_recipes.js writes

    if (!gated) {
      var names = ['shaped', 'shapeless', 'smelting', 'smithing', 'stonecutting', 'index, shaped', 'index, twin', 'index, fluid', 'index, all', 'twin', 'labels', 'labels, quale_is', 'stored', 'tag, script',
        'create press', 'create mix', 'create fill', 'script helpers', 'examples', 'marker not saved', 'tooltip line', 'mbd2']
      for (var n = 0; n < names.length; n++) t.row(names[n], 'skipped', GATE_NOTE)
      t.fromRows('Qualia\'s recipe ingredients')
      return
    }

    inOut('shaped', RecipeType.CRAFTING, grid(3, 3, nine(purity('minecraft:iron_ingot', 95))), grid(3, 3, nine(purity('minecraft:iron_ingot', 70))), 'faetouched:h12_block',
      'nine ingots of 95 against nine of 70')
    inOut('shapeless', RecipeType.CRAFTING, grid(2, 1, [stack('minecraft:feather', null), purity('minecraft:iron_ingot', 95)]),
      grid(2, 1, [stack('minecraft:feather', null), stack('minecraft:iron_ingot', null)]), 'faetouched:h12_nuggets', 'a feather and an ingot (the non-simple path)')
    inOut('smelting', RecipeType.SMELTING, new SingleRecipeInput(grit(2)), new SingleRecipeInput(grit(1)), 'faetouched:h12_smelt', 'raw iron of grit fine against coarse')
    inOut('smithing', RecipeType.SMITHING,
      new SmithingRecipeInput(stack('minecraft:netherite_upgrade_smithing_template', null), purity('minecraft:iron_ingot', 95), stack('minecraft:diamond', null)),
      new SmithingRecipeInput(stack('minecraft:netherite_upgrade_smithing_template', null), stack('minecraft:iron_ingot', null), stack('minecraft:diamond', null)),
      'faetouched:h12_smith', 'a graded base against a plain one')
    inOut('stonecutting', RecipeType.STONECUTTING, new SingleRecipeInput(purity('minecraft:iron_ingot', 95)), new SingleRecipeInput(stack('minecraft:iron_ingot', null)),
      'faetouched:h12_cut', 'a graded ingot against a plain one')
    // 0.8.1: the recipe viewer's index on copies passed through the network codec, as a client builds it (0.8.0 lost
    // every shaped recipe there: a network copy's shaped pattern refuses to encode)
    row('index, shaped', 'qualia recipe demands faetouched:h12_block network', is(1), 'the graded block\'s network copy has its one demand')
    row('index, twin', 'qualia recipe demands faetouched:h12_block_plain network', is(1), 'the twin\'s network copy has its one demand')
    row('index, fluid', 'qualia recipe demands faetouched:h12_mix network', is(1), 'Create\'s mixing recipe\'s network copy has its fluid demand')
    row('index, all', 'qualia recipe index network', function (n) { return n >= 17 }, 'every H12 recipe and both JSON ones have demands in the network copies\' index (17 or more)')
    guardedRow('twin', function () {
      var got = {}
      var cases = [['95', purity('minecraft:iron_ingot', 95)], ['90', purity('minecraft:iron_ingot', 90)], ['89', purity('minecraft:iron_ingot', 89)], ['plain', stack('minecraft:iron_ingot', null)]]
      var ok = true
      for (var i = 0; i < cases.length; i++) {
        var m = matches(RecipeType.CRAFTING, grid(3, 3, nine(cases[i][1])))
        var graded = has(m, 'faetouched:h12_block')
        var plain = has(m, 'faetouched:h12_block_plain')
        got[cases[i][0]] = graded ? (plain ? 'both' : 'graded') : (plain ? 'twin' : 'neither')
        var want = cases[i][0] == '95' || cases[i][0] == '90' ? 'graded' : 'twin'
        if (got[cases[i][0]] != want) ok = false
      }
      t.row('twin', ok ? 'pass' : 'fail', 'nine ingots each way, exactly one of the pair matching: ' + JSON.stringify(got))
    })
    guardedRow('labels', function () {
      var silver = {}; silver[M] = 1
      var gold = {}; gold[M] = 2
      var a = matches(RecipeType.CRAFTING, grid(2, 1, [stack('minecraft:iron_ingot', silver), stack('minecraft:string', null)]))
      var b = matches(RecipeType.CRAFTING, grid(2, 1, [stack('minecraft:iron_ingot', gold), stack('minecraft:string', null)]))
      var c = matches(RecipeType.CRAFTING, grid(2, 1, [stack('minecraft:iron_ingot', null), stack('minecraft:string', null)]))
      var ok = has(a, 'faetouched:h12_marked') && !has(a, 'faetouched:h12_unmarked') && has(b, 'faetouched:h12_unmarked') && !has(b, 'faetouched:h12_marked') && has(c, 'faetouched:h12_unmarked')
      t.row('labels', ok ? 'pass' : 'fail', 'has silver / lacks silver: silver ' + JSON.stringify(a) + ', gold ' + JSON.stringify(b) + ', none ' + JSON.stringify(c))
    })
    row('labels, quale_is', 'heddle eval condition with minecraft:iron_ingot[qualia:values={format:1,values:{"' + M + '":2}}] {"type":"qualia:quale_is","quale":"' + M + '","lacks":"silver"}',
      is(2), 'lacks also works in a qualia:quale_is rule (gold lacks silver: 2 is yes)')
    guardedRow('stored', function () {
      var a = matches(RecipeType.CRAFTING, grid(2, 1, [purity('minecraft:iron_ingot', 40), stack('minecraft:bone', null)]))
      var b = matches(RecipeType.CRAFTING, grid(2, 1, [stack('minecraft:iron_ingot', null), stack('minecraft:bone', null)]))
      var ok = has(a, 'faetouched:h12_any') && !has(a, 'faetouched:h12_none') && has(b, 'faetouched:h12_none') && !has(b, 'faetouched:h12_any')
      t.row('stored', ok ? 'pass' : 'fail', 'stored true / false: purity 40 ' + JSON.stringify(a) + ', a plain ingot ' + JSON.stringify(b))
    })
    guardedRow('tag, script', function () {
      var a = matches(RecipeType.CRAFTING, grid(2, 1, [purity('minecraft:iron_ingot', 95), stack('minecraft:iron_nugget', null)]))
      var h = rm.byKey(twRl('faetouched:h12_script_tag'))
      var listed = h.isPresent() ? h.get().value().getIngredients().get(0).getStackArray().length : 0
      t.row('tag, script', h.isPresent() && has(a, 'faetouched:h12_script_tag') && listed >= 1 ? 'pass' : 'fail',
        'the script recipe on #c:ingots/iron exists (' + h.isPresent() + '), matches a graded ingot (' + has(a, 'faetouched:h12_script_tag') + ') and lists ' + listed + ' item(s)')
    })
    guardedRow('create press', function () {
      inOut('create press', typeOf('create:pressing'), new SingleRecipeInput(purity('minecraft:raw_iron', 95)), new SingleRecipeInput(stack('minecraft:raw_iron', null)),
        'faetouched:h12_press', 'Create pressing, graded raw iron against plain')
    })
    guardedRow('create fill', function () {
      var Filling = Java.loadClass('com.simibubi.create.content.fluids.spout.FillingBySpout')
      var graded = Fluid.of('minecraft:water', 1000)
      Qualia.set(graded, P, 85)
      var plain = Fluid.of('minecraft:water', 1000)
      var a = Number(Filling.getRequiredAmountForItem(level, stack('minecraft:coal', null), graded))
      var b = Number(Filling.getRequiredAmountForItem(level, stack('minecraft:coal', null), plain))
      t.row('create fill', a == 250 && b < 0 ? 'pass' : 'fail', 'the spout needs ' + a + ' mB of water at purity 85 for coal, and ' + b + ' (none) of plain water')
    })
    guardedRow('script helpers', function () {
      var threw = 0
      try { Qualia.ingredient('minecraft:not_an_item_h12', { quale: P, at_least: 1 }) } catch (e1) { threw++ }
      try { Qualia.ingredient('minecraft:iron_ingot', { quale: P }) } catch (e2) { threw++ }
      try { Qualia.sizedFluid('minecraft:water', { quale: P, at_least: 1 }, 0) } catch (e3) { threw++ }
      t.row('script helpers', threw == 3 ? 'pass' : 'fail', threw + ' of 3 bad calls threw (an unknown item, a requirement with no test, an amount of 0)')
    })
    var example = null
    guardedRow('examples', function () {
      var ing = Qualia.ingredient(['minecraft:iron_ingot', 'minecraft:gold_ingot'], { quale: P, at_least: 90 })
      var arr = ing.getStackArray()
      example = arr.length > 0 ? arr[0] : null
      var marked = 0
      for (var i = 0; i < arr.length; i++) if (hasMarker(arr[i]) && !Qualia.isStored(arr[i], P)) marked++
      var fl = Qualia.fluidIngredient('minecraft:water', { quale: P, at_least: 80 }).getStacks().length
      t.row('examples', arr.length == 2 && marked == 2 && fl == 1 ? 'pass' : 'fail', arr.length + ' examples, ' + marked + ' with the marker and no value; the fluid ingredient lists ' + fl + ' fluid(s)')
    })
    guardedRow('marker not saved', function () {
      if (example == null) { t.row('marker not saved', 'error', 'no example stack from the examples row'); return }
      var back = TwItemStack.parseOptional(ra, example.save(ra))
      t.row('marker not saved', !hasMarker(back) ? 'pass' : 'fail', 'an example saved and read back ' + (!hasMarker(back) ? 'has no marker' : 'still has the marker'))
    })
    guardedRow('tooltip line', function () {
      if (example == null) { t.row('tooltip line', 'error', 'no example stack from the examples row'); return }
      var tip = example.getTooltipLines(TooltipContext.of(level), null, TooltipFlag.NORMAL)
      var second = tip.size() > 1 ? String(tip.get(1).getString()) : '(none)'
      t.row('tooltip line', second.indexOf('H12 purity') == 0 && second.indexOf('or more') > 0 ? 'pass' : 'fail', 'the line under the name: ' + JSON.stringify(second))
    })

    // create mix: a real basin, Create's own basin match (BasinRecipe.match), no motion needed
    var bx = t.x + 2, by = t.y, bz = t.z + 2
    t.setblock(bx, by, bz, 'create:basin')
    t.setblock(bx + 2, by, bz, 'create:basin')
    var machineReady = TwRegistries.BLOCK.keySet().contains(twRl('faetouched:h12_machine')) && rm.byKey(twRl('faetouched:h12_machine_run')).isPresent()
    var mx = t.x + 6, my = t.y, mz = t.z + 6
    if (machineReady) t.setblock(mx, my, mz, 'faetouched:h12_machine')
    // The machine step for the author's eye (0.8.1's second look gave no way to get graded raw iron): a second machine,
    // the row above never touches it, and a chest beside it holding what the step needs. Steps go to chat.
    var ax = t.x + 10, ay = t.y, az = t.z + 6
    if (machineReady) {
      t.setblock(ax, ay, az, 'faetouched:h12_machine')
      t.setblock(ax, ay, az + 2, 'minecraft:chest')
    }

    t.after(5, function () {
      guardedRow('create mix', function () {
        var BasinRecipe = Java.loadClass('com.simibubi.create.content.processing.basin.BasinRecipe')
        // two basins, one with plain water, one with graded: no drain call (Rhino binds drain(int, action) to
        // drain(FluidStack, action), and that conversion error escapes a script's catch)
        var be = t.be(bx, by, bz)
        var be2 = t.be(bx + 2, by, bz)
        var recipe = rm.byKey(twRl('faetouched:h12_mix'))
        if (be == null || be2 == null || !recipe.isPresent()) { t.row('create mix', 'error', 'no basins (' + t.blockId(bx, by, bz) + ', ' + t.blockId(bx + 2, by, bz) + ') or no recipe faetouched:h12_mix'); return }
        var ItemCap = Java.loadClass('net.neoforged.neoforge.capabilities.Capabilities$ItemHandler').BLOCK
        var FluidCap = Java.loadClass('net.neoforged.neoforge.capabilities.Capabilities$FluidHandler').BLOCK
        level.getCapability(ItemCap, be.getBlockPos(), null).insertItem(0, stack('minecraft:coal', null), false)
        level.getCapability(FluidCap, be.getBlockPos(), null).fill(Fluid.of('minecraft:water', 500), FluidAction.EXECUTE)
        var plainMatch = BasinRecipe.match(be, recipe.get().value())
        var graded = Fluid.of('minecraft:water', 500)
        Qualia.set(graded, P, 85)
        level.getCapability(ItemCap, be2.getBlockPos(), null).insertItem(0, stack('minecraft:coal', null), false)
        level.getCapability(FluidCap, be2.getBlockPos(), null).fill(graded, FluidAction.EXECUTE)
        var gradedMatch = BasinRecipe.match(be2, recipe.get().value())
        t.row('create mix', gradedMatch && !plainMatch ? 'pass' : 'fail', 'Create\'s basin match: coal and water at purity 85 ' + gradedMatch + ', coal and plain water ' + plainMatch)
      })

      if (!machineReady) {
        t.row('mbd2', 'skipped', 'the test machine faetouched:h12_machine or its recipe is not registered: the gate is shut, or the generated h12_machine.sm is missing from the overlay')
        t.fromRows('Qualia\'s recipe ingredients in every recipe type the docs name')
        return
      }
      // the author's machine step: the chest beside the second machine, and the steps in chat (never a row: it is
      // for the eye, and a fault here only logs)
      try {
        t.putSlot(ax, ay, az + 2, 0, purity('minecraft:raw_iron', 95))
        t.putSlot(ax, ay, az + 2, 1, stack('minecraft:raw_iron', null))
        t.putSlot(ax, ay, az + 2, 2, stack('minecraft:water_bucket', null))
        var steps = [
          'H12, the machine step (for your eye; the rows above check it on their own): the test machine beside the chest has no screen on purpose.',
          '1. Take the chest\'s three things: raw iron at purity 95, a plain raw iron, a water bucket.',
          '2. Right-click the machine holding the purity-95 raw iron: it goes in.',
          '3. Right-click it with the bucket: plain water (it waits). Right-click again: water at purity 85.',
          '4. Wait a second, then right-click with an empty hand: an iron ingot comes out.',
          '5. For contrast: put the plain raw iron in with water at 85; it waits, since the recipe needs purity 90 or more.',
          'Every click prints the machine\'s state in chat.'
        ]
        if (typeof twTellAll == 'function') steps.forEach(function (s) { twTellAll(server, twLine([Text.of(s)])) })
      } catch (err) {
        t.log('the machine step\'s chest or chat failed: ' + err)
      }
      var mbe = t.be(mx, my, mz)
      if (mbe == null || typeof mbe.getMetaMachine != 'function') {
        t.row('mbd2', 'error', 'no Multiblocked2 machine at the plot (block: ' + t.blockId(mx, my, mz) + ')')
        t.fromRows('see the rows')
        return
      }
      var machine = mbe.getMetaMachine()
      var tank = machine.getTraitByName('in_fluid').storages[0]
      machine.getTraitByName('in_item').storage.insertItem(0, purity('minecraft:raw_iron', 95), false)
      tank.fill(Fluid.of('minecraft:water', 1000), FluidAction.EXECUTE)
      var waited = 0
      var phase = 'plain'
      var plainWaited = false
      t.poll(2, function () {
        waited += 2
        var out = machine.getTraitByName('out_item').storage.getStackInSlot(0)
        if (phase == 'plain') {
          if (!out.isEmpty()) { t.row('mbd2', 'fail', 'the machine ran with plain water'); t.fromRows('see the rows'); return true }
          if (waited < 40) return false
          plainWaited = true
          var graded = Fluid.of('minecraft:water', 1000)
          Qualia.set(graded, P, 85)
          tank.setFluid(graded)   // one signature (H4 does the same); no drain(int, action), which Rhino misbinds
          phase = 'graded'
          waited = 0
          return false
        }
        if (out.isEmpty() && waited < 100) return false
        t.row('mbd2', plainWaited && !out.isEmpty() ? 'pass' : 'fail', 'graded raw iron with plain water waited 40 ticks; with water at purity 85 it ' + (out.isEmpty() ? 'never ran in ' + waited + ' ticks' : 'ran in ' + waited + ' ticks'))
        t.fromRows('Qualia\'s recipe ingredients in every recipe type the docs name')
        return true
      })
    })
  }
}
