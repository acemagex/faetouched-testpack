// Thistledown, from the seed to the silk (knowledge/gameplay/textiles.md; faetouched_thistledown.js, the thistle in the startup script
// faetouched_textiles.js). The plants' own random ticks grow them; real fans, a collector, a spout and a press do the rest.
// Every good end has a bad one beside it.
//   files      the gas and the recipe are there
//   wild       every land of the tag grows wild thistles; one stands on grass, falls with it, and gives one or two seeds; grass gives none
//   grows      in still air it ripens, and turns silver only after that; dry farmland under it stays farmland
//   withers    in the wind it never grows: it withers; with the fan gone, on the same spot, it grows
//   bone meal  one stage in still air, and death in the wind
//   seeds      a young plant gives one, a ripe and a silvered one up to three
//   wind       a ripe plant sheds two layers of plain down and is young again, a silvered one two layers of fine down
//   no room    with nowhere for the down to go it stays ripe
//   nozzle     a fan with a nozzle neither sheds nor withers
//   collector  takes the down with its grade
//   weaving    a spout and a press: fine down on a fine thread is fine silk, plain down makes it plain, a poor thread poor
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['TX5'] = {
  id: 'TX5', title: 'Thistledown: from the seed to the silk', from: 'textiles', where: 'lab', timeout: 120 * 20, expect: 40,
  run: function (t) {
    if (!Platform.isLoaded('effluvia')) { t.done('skipped', 'Effluvia is not installed'); return }
    if (!Platform.isLoaded('cotter')) { t.done('error', 'Cotter is not in this run, and no silk can keep its grade'); return }
    var Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var FluidStack = Java.loadClass('net.neoforged.neoforge.fluids.FluidStack')
    var Block = Java.loadClass('net.minecraft.world.level.block.Block')
    var Parts = Java.loadClass('com.simibubi.create.AllDataComponents')
    var Shared = Java.loadClass('java.util.HashSet')
    var RL = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var medium = Java.loadClass('dev.acemagex.heddle.api.HeddleApi').medium()
    var X = t.x, Y = t.y, Z = t.z, GAS = 'faetouched:thistledown'
    var LEVELS = ['none', 'poor', 'plain', 'fine']
    var GRADE = 'faetouched:textile_grade', QUALITY = 'faetouched:textile_quality', GRAIN = 'faetouched:textile_grain'

    function check(name, says, fn) {
      var wrong = []
      try { fn(function (ok, what) { if (!ok) wrong.push(what) }) } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.row(name, wrong.length ? 'fail' : 'pass', says + (wrong.length ? ' (' + wrong.join('; ') + ')' : ''))
    }
    function level(what, quale) { return LEVELS[Number(Qualia.read(what, quale))] }
    function said(stack) {
      if (stack == null || stack.isEmpty()) return 'nothing'
      return Number(stack.getCount()) + ' ' + String(stack.id).split(':')[1] + ' ' + level(stack, GRADE) + '/' + level(stack, QUALITY) + '/' + level(stack, GRAIN)
    }
    function down(mb, grade) {
      var stack = new FluidStack(Registries.FLUID.get(RL.parse(GAS)), mb)
      if (grade) Qualia.set(stack, GRADE, grade)
      return stack
    }
    // What stands there: "thistle 3", "silver_thistle 1", "withered_thistle".
    function plant(x, z) {
      var block = t.level.getBlock(t.pos(X + x, Y + 1, Z + z)), age = block.getProperties().get('age')
      return String(block.id).split(':')[1] + (age == null ? '' : ' ' + age)
    }
    function sow(x, z, state) {
      t.setblock(X + x, Y + 1, Z + z, 'minecraft:air')
      t.setblock(X + x, Y, Z + z, 'minecraft:farmland[moisture=7]')
      t.setblock(X + x, Y + 1, Z + z, 'faetouched:' + (state || 'thistle'))
    }
    // Random ticks until the plant is another than it was; how many it took, or none in 400.
    function until(x, z) {
      var pos = t.pos(X + x, Y + 1, Z + z), was = plant(x, z)
      for (var n = 1; n <= 400; n++) {
        t.level.getBlockState(pos).randomTick(t.level, pos, t.level.random)
        if (plant(x, z) != was) return n
      }
      return 0
    }
    function feed(x, z) {
      var pos = t.pos(X + x, Y + 1, Z + z), state = t.level.getBlockState(pos)
      state.getBlock().performBonemeal(t.level, t.level.random, pos, state)
    }
    // A fan at x that blows east, its motor behind it. Nothing announces one placed by /setblock, so it is named in the shared set.
    function fan(x, z) {
      t.setblock(X + x - 1, Y + 1, Z + z, 'create:creative_motor[facing=east]{ScrollValue:256}')
      t.setblock(X + x, Y + 1, Z + z, 'create:encased_fan[facing=east]')
      var set = global.faetouchedGasShared.get('fans')
      if (set == null) { set = new Shared(); global.faetouchedGasShared.put('fans', set) }
      set.add(String(t.level.getDimension()) + '|' + (X + x) + ',' + (Y + 1) + ',' + (Z + z))
    }
    function gas(x, y, z) {
      var held = medium.read(t.level, t.pos(X + x, Y + y, Z + z)).contents()
      if (held.size() == 0) return 'nothing'
      var is = held.get(0)
      return String(Registries.FLUID.getKey(is.getFluid())).split(':')[1] + ' ' + Number(is.getAmount()) + ' ' + level(is, GRADE)
    }
    function drops(id, props, tool, times) {
      var state = props ? props : Block.byItem(Item.of(id).getItem()).defaultBlockState(), seeds = 0
      for (var n = 0; n < times; n++) {
        Block.getDrops(state, t.level, t.pos(X, Y + 1, Z), null, null, Item.of(tool)).forEach(function (s) {
          if (String(s.id) == 'faetouched:thistle_seeds') seeds += Number(s.getCount())
        })
      }
      return seeds
    }

    check('files', 'the gas and the recipe are there', function (ok) {
      ok(String(Effluvia.gasOf(GAS)) == GAS && Effluvia.rises(GAS), 'Effluvia does not run the gas, or it sinks')
      ok(t.server.getRecipeManager().byKey(RL.parse('faetouched:weave_thistledown_silk')).isPresent(), 'no recipe for the silk')
      ok(level(down(1000, 'fine'), GRADE) == 'fine', 'the down can not be fine')
    })

    check('wild', 'they grow in their lands, stand on soil alone, and give the seeds', function (ok) {
      var keys = Java.loadClass('net.minecraft.core.registries.Registries'), lands = [], without = []
      var Tag = Java.loadClass('net.minecraft.tags.TagKey'), tag = Tag.create(keys.BIOME, RL.parse('faetouched:wild_thistle_lands'))
      var all = t.level.registryAccess().registryOrThrow(keys.BIOME)
      all.getTagOrEmpty(tag).forEach(function (land) {
        var name = String(land.unwrapKey().get().location()), grows = false
        land.value().getGenerationSettings().features().forEach(function (step) {
          step.forEach(function (f) { if (f.unwrapKey().isPresent() && String(f.unwrapKey().get().location()) == 'faetouched:wild_thistle') grows = true })
        })
        lands.push(name)
        if (!grows) without.push(name)
      })
      ok(lands.length >= 2 && !without.length, 'of ' + lands.length + ' lands these have none: ' + without.join(', '))
      t.setblock(X + 10, Y, Z + 13, 'minecraft:grass_block')
      t.setblock(X + 10, Y + 1, Z + 13, 'faetouched:wild_thistle')
      var seeds = drops(null, t.level.getBlockState(t.pos(X + 10, Y + 1, Z + 13)), 'minecraft:air', 100)
      ok(seeds >= 120 && seeds <= 180, 'a hundred gave ' + seeds + ' seeds')
      t.setblock(X + 10, Y, Z + 13, 'minecraft:stone')
      ok(t.blockId(X + 10, Y + 1, Z + 13) == 'minecraft:air', 'on stone it stays')
      var grass = drops('minecraft:short_grass', null, 'minecraft:stick', 2000)
      ok(grass == 0, '2,000 tufts of grass gave ' + grass)
    })

    // ---- still air, at the far side of the plot
    check('grows', 'ripe, and silver only after that', function (ok) {
      sow(12, 13)
      var way = [plant(12, 13)]
      while (way.length < 5 && until(12, 13)) way.push(plant(12, 13))
      ok(way.join(', ') == 'thistle 0, thistle 1, thistle 2, thistle 3, silver_thistle 1', 'it went ' + way.join(', '))
      ok(until(12, 13) == 0, 'and then it became ' + plant(12, 13))
      ;['thistle', 'silver_thistle'].forEach(function (name) {
        sow(12, 13, name)
        t.setblock(X + 12, Y, Z + 13, 'minecraft:farmland[moisture=0]')
        var under = t.pos(X + 12, Y, Z + 13)
        t.level.getBlockState(under).randomTick(t.level, under, t.level.random)
        ok(t.blockId(X + 12, Y, Z + 13) == 'minecraft:farmland', 'dry farmland under ' + name + ' became ' + t.blockId(X + 12, Y, Z + 13))
      })
    })

    check('seeds', 'one from a young plant, up to three from a ripe or a silvered one', function (ok) {
      ;[['thistle[age=1]', 100, 100], ['thistle[age=3]', 140, 260], ['silver_thistle[age=1]', 140, 260]].forEach(function (c) {
        sow(14, 13, c[0])
        var got = drops(null, t.level.getBlockState(t.pos(X + 14, Y + 1, Z + 13)), 'minecraft:air', 100)
        ok(got >= c[1] && got <= c[2], 'a hundred of ' + c[0] + ' gave ' + got)
      })
    })

    // ---- the wind: a tunnel of glass from the fan on, open only above the plants that are to shed
    t.cmd('fill ' + (X + 2) + ' ' + (Y + 1) + ' ' + (Z + 1) + ' ' + (X + 11) + ' ' + (Y + 3) + ' ' + (Z + 3) + ' minecraft:glass')
    t.cmd('fill ' + (X + 2) + ' ' + (Y + 1) + ' ' + (Z + 2) + ' ' + (X + 11) + ' ' + (Y + 1) + ' ' + (Z + 2) + ' minecraft:air')
    ;[3, 5].forEach(function (x) { t.setblock(X + x, Y + 2, Z + 2, 'minecraft:air') })
    fan(1, 2)
    fan(1, 7)
    t.setblock(X + 2, Y + 1, Z + 7, 'create:nozzle[facing=east]')

    var plants = function () {
      sow(3, 2, 'thistle[age=3]')
      sow(5, 2, 'silver_thistle[age=1]')
      ;[6, 8].forEach(function (x) { t.setblock(X + x, Y + 1, Z + 2, 'faetouched:withered_thistle') }) // no room for gas, and the wind goes through
      sow(7, 2, 'thistle[age=3]')
      sow(4, 7, 'thistle[age=3]')
      sow(5, 7, 'thistle')
      var waits = 0
      t.poll(5, function () { // no longer than it takes: a young plant left in the wind may wither by itself
        if ((plant(3, 2) == 'thistle 3' || plant(5, 2) == 'silver_thistle 1') && (waits += 5) < 120) return false
        check('wind', 'two layers of plain down, two of fine, and both plants are young', function (ok) {
          var plain = gas(3, 2, 2), fine = gas(5, 2, 2)
          ok(plain == 'thistledown 250 plain' && plant(3, 2) == 'thistle 0', 'over the ripe one is ' + plain + ', and it is ' + plant(3, 2))
          ok(fine == 'thistledown 250 fine' && plant(5, 2) == 'thistle 0', 'over the silvered one is ' + fine + ', and it is ' + plant(5, 2))
        })
        check('no room', 'it stays ripe', function (ok) { ok(plant(7, 2) == 'thistle 3', 'it is ' + plant(7, 2)) })
        check('nozzle', 'it sheds nothing, and lets a young one grow', function (ok) {
          ok(plant(4, 7) == 'thistle 3', 'the ripe one is ' + plant(4, 7))
          ok(until(5, 7) > 0 && plant(5, 7) == 'thistle 1', 'the young one is ' + plant(5, 7))
        })
        check('bone meal', 'one stage in still air, death in the wind', function (ok) {
          sow(12, 13)
          feed(12, 13)
          ok(plant(12, 13) == 'thistle 1', 'in still air it is ' + plant(12, 13))
          sow(10, 2)
          feed(10, 2)
          ok(plant(10, 2) == 'withered_thistle', 'in the wind it is ' + plant(10, 2))
        })
        check('withers', 'in the wind it withers, and without the fan it grows there', function (ok) {
          sow(10, 2)
          var ticks = until(10, 2)
          ok(ticks > 0 && plant(10, 2) == 'withered_thistle', 'after ' + ticks + ' ticks it is ' + plant(10, 2))
          t.setblock(X + 1, Y + 1, Z + 2, 'minecraft:stone')
          sow(10, 2)
          until(10, 2)
          ok(plant(10, 2) == 'thistle 1', 'without the fan it is ' + plant(10, 2))
        })
        t.setblock(X + 5, Y + 3, Z + 2, 'faetouched:gas_collector')
        var looks = 0
        t.poll(10, function () {
          var tank = t.fluidHandler(X + 5, Y + 3, Z + 2), held = tank == null ? null : tank.getFluidInTank(0)
          if ((held == null || Number(held.getAmount()) < 250) && ++looks < 30) return false
          check('collector', 'the down with its grade', function (ok) {
            ok(held != null && Number(held.getAmount()) == 250 && level(held, GRADE) == 'fine', held == null ? 'no tank' : 'it holds ' + Number(held.getAmount()) + ' mB, ' + level(held, GRADE))
          })
          loom()
          return true
        })
        return true
      })
    }

    // ---- a spout and a press over two depots; what is between them is carried by hand, as a belt or a funnel would
    var loom = function () {
      t.setblock(X + 3, Y, Z + 11, 'create:depot')
      t.setblock(X + 8, Y, Z + 11, 'create:depot')
      t.setblock(X + 8, Y + 2, Z + 11, 'create:mechanical_press[facing=east]')
      t.setblock(X + 9, Y + 2, Z + 11, 'create:creative_motor[facing=west]{ScrollValue:256}')
      var lays = t.be(X + 3, Y, Z + 11), beats = t.be(X + 8, Y, Z + 11), made = []
      function step(stack) { var is = stack.get(Parts.SEQUENCED_ASSEMBLY); return is == null ? 0 : Number(is.step()) }
      function empty() { return Item.of('minecraft:air') }
      var weave = function (grade, quality, then) {
        t.setblock(X + 3, Y + 2, Z + 11, 'minecraft:air')
        t.setblock(X + 3, Y + 2, Z + 11, 'create:spout')
        if (t.fill(X + 3, Y + 2, Z + 11, down(1000, grade)) != 1000) throw new Error('the spout does not take the down')
        var thread = Item.of('faetouched:linen_thread')
        Qualia.set(thread, GRADE, 'fine')
        Qualia.set(thread, QUALITY, quality)
        Qualia.set(thread, GRAIN, 'fine')
        lays.setHeldItem(thread)
        var round = function (n) {
          t.poll(2, function () {
            if (step(lays.getHeldItem()) != 2 * n - 1) return false
            beats.setHeldItem(lays.getHeldItem().copy())
            lays.setHeldItem(empty())
            t.poll(2, function () {
              var now = beats.getHeldItem()
              if (n == 3 ? String(now.id) != 'faetouched:thistledown_silk' : step(now) != 2 * n) return false
              beats.setHeldItem(empty())
              if (n == 3) { made.push(said(now) + ' ' + Number(t.fluidHandler(X + 3, Y + 2, Z + 11).getFluidInTank(0).getAmount())); then(); return true }
              lays.setHeldItem(now.copy())
              round(n + 1)
              return true
            })
            return true
          })
        }
        round(1)
      }
      t.after(5, function () {
        weave('fine', 'fine', function () {
          weave(null, 'fine', function () {
            weave('fine', 'poor', function () {
              check('weaving', 'the weaker of down and thread counts, and a cloth takes 750 mB', function (ok) {
                var want = ['1 thistledown_silk fine/fine/fine 250', '1 thistledown_silk plain/fine/fine 250', '1 thistledown_silk fine/poor/fine 250']
                want.forEach(function (w, i) { ok(made[i] == w, 'not ' + w + ' but ' + made[i]) })
              })
              t.fromRows('')
            })
          })
        })
      })
    }

    // Effluvia takes no gas in a chunk whose blocks do not tick yet, and this one is only just loaded.
    var waited = 0
    t.poll(5, function () {
      if (!medium.simulating(t.level, t.pos(X + 3, Y + 2, Z + 2)) && (waited += 5) < 400) return false
      plants()
      return true
    })
  }
}
