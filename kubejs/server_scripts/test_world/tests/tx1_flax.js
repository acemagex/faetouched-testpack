// Flax, from the stalk to the cloth (knowledge/gameplay/textiles.md; data/faetouched/handandhearth/, faetouched_textiles.js).
// The stations' own code does the work: this lays, turns and lifts as a hand's click would, and lets time pass by the station's
// own older(). The clicks themselves are Hand and Hearth's own rows. Every good end has a bad one beside it.
//   files      every station and process file of the pack is loaded, and every recipe is there
//   vat        plain by the first moment, fine a while later, poor when left too long; it can't be taken while it rets
//   vat shut   under its lid the gas stays in and the batch is fouled
//   vat broken broken while it rets, it leaves rotten stalks and no flax
//   pond       the frame does the same under water, slower, each layer by itself; on dry land it does nothing
//   scutching  too few blows can't be lifted, then rough, clean and bright, and one too many leaves tow
//   hackling   long fibre first and tow after it; combed through is as good as it went in, half combed is plain at most
//   spinning   coarse, plain and fine by when it is taken off, snapped after that; tow makes coarse thread alone
//   heap       eight layers of one thing keep their grade
//   weaving    a real deployer and press: four fine threads make fine linen, and one poor one makes it poor; wool cloth too
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['TX1'] = {
  id: 'TX1', title: 'Flax: from the stalk to the cloth', from: 'textiles', where: 'lab', timeout: 120 * 20, expect: 30,
  run: function (t) {
    if (!Platform.isLoaded('handandhearth')) { t.done('skipped', 'Hand and Hearth is not installed'); return }
    // without it Create's machines forget what went in
    if (!Platform.isLoaded('cotter')) { t.done('error', 'Cotter is not in this run, and no cloth can keep its grade'); return }
    var Data = Java.loadClass('dev.acemagex.handandhearth.data.HearthData')
    var FluidStack = Java.loadClass('net.neoforged.neoforge.fluids.FluidStack')
    var Fluids = Java.loadClass('net.minecraft.world.level.material.Fluids')
    var InteractionHand = Java.loadClass('net.minecraft.world.InteractionHand')
    var Parts = Java.loadClass('com.simibubi.create.AllDataComponents')
    var RL = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi')
    var X = t.x, Y = t.y, Z = t.z
    var LEVELS = ['none', 'poor', 'plain', 'fine']
    var GRADE = 'faetouched:textile_grade', QUALITY = 'faetouched:textile_quality', GRAIN = 'faetouched:textile_grain'

    function ours(name) { return RL.fromNamespaceAndPath('faetouched', name) }
    function check(name, says, fn) {
      var wrong = []
      try { fn(function (ok, what) { if (!ok) wrong.push(what) }) } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.row(name, wrong.length ? 'fail' : 'pass', says + (wrong.length ? ' (' + wrong.join('; ') + ')' : ''))
    }
    // What a stack is in one line: "2 flax_fibre fine/plain", its grade and its quality.
    function said(stack) {
      if (stack == null || stack.isEmpty()) return 'nothing'
      return Number(stack.getCount()) + ' ' + String(stack.id).split(':')[1] + ' ' + LEVELS[Number(Qualia.read(stack, GRADE))] + '/' + LEVELS[Number(Qualia.read(stack, QUALITY))]
    }
    function thing(name, count, grade, quality, grain) {
      var stack = Item.of('faetouched:' + name, count)
      if (grade) Qualia.set(stack, GRADE, grade)
      if (quality) Qualia.set(stack, QUALITY, quality)
      if (grain) Qualia.set(stack, GRAIN, grain)
      return stack
    }
    function station(x, z, state) {
      t.setblock(X + x, Y, Z + z, 'minecraft:air')
      t.setblock(X + x, Y, Z + z, 'faetouched:' + state)
      var be = t.be(X + x, Y, Z + z)
      if (be == null) throw new Error('no ' + state + ' stands there')
      return be
    }
    // So many ticks with somebody near. The gas gets out between two jumps, as it does in every tick of a real station.
    function pass(be, ticks) {
      for (var left = ticks; left > 0; left -= 1000) {
        be.older(Math.min(left, 1000))
        be.look()
        be.air()
      }
    }
    function stage(be, slot) { return be.work(slot).isPresent() ? String(be.work(slot).get().stage()) : 'free' }
    function lifted(be, slot) { return said(be.lift(slot, null).orElse(null)) }
    function lay(be, slot, stack) {
      if (!be.takes(slot, stack)) throw new Error('it does not take ' + said(stack))
      be.lay(slot, stack)
    }
    function turn(be, handle, times, ticks) {
      for (var n = 0; n < times; n++) {
        be.turned(be.handle(handle).get())
        be.older(ticks)
        be.look()
      }
    }

    check('files', 'every file and recipe of flax is there', function (ok) {
      var there = Data.server().definitions()
      ;['retting_vat', 'retting_frame', 'scutching_board', 'hackle', 'spinning_wheel', 'flax_heap'].forEach(function (n) {
        ok(there.stations().containsKey(ours(n)), 'no station ' + n)
      })
      ;['retting_in_a_vat', 'retting_in_a_pond', 'scutching', 'hackling', 'spinning_flax', 'spinning_tow', 'heaped/retted_flax', 'heaped/scutched_flax', 'heaped/flax_fibre', 'heaped/flax_tow'].forEach(function (n) {
        ok(there.processes().containsKey(ours(n)), 'no process ' + n)
      })
      ;['retting_vat', 'retting_frame', 'scutching_board', 'hackle', 'spinning_wheel', 'weave_linen', 'bone_meal_from_rotten_stalks'].forEach(function (n) {
        ok(t.server.getRecipeManager().byKey(ours(n)).isPresent(), 'no recipe ' + n)
      })
    })

    check('scutching', 'rough, clean, bright, then broken', function (ok) {
      ;[[7, 'half'], [8, '1 scutched_flax fine/poor'], [12, '1 scutched_flax fine/plain'], [16, '1 scutched_flax fine/fine'], [19, '1 flax_tow fine/poor']].forEach(function (c) {
        var be = station(8, 2, 'scutching_board')
        lay(be, 0, thing('retted_flax', 1, 'fine'))
        turn(be, 'blade', c[0], 12)
        var got = lifted(be, 0)
        // a stalk that isn't done comes off as the stalk it was
        ok(c[1] == 'half' ? got.indexOf('1 retted_flax fine') == 0 : got == c[1], 'after ' + c[0] + ' blows it gives ' + got)
      })
    })

    check('hackling', 'fibre, then tow, and half combed is plain at most', function (ok) {
      ;[[6, '2 flax_fibre fine/plain'], [12, '2 flax_fibre fine/fine']].forEach(function (c) {
        var be = station(11, 2, 'hackle')
        lay(be, 0, thing('scutched_flax', 1, 'fine', 'fine'))
        turn(be, 'stalks', c[0], 12)
        var fibre = lifted(be, 0), tow = lifted(be, 0)
        ok(fibre == c[1], 'after ' + c[0] + ' pulls it gives ' + fibre)
        ok(tow == '1 flax_tow fine/poor', 'what stays in the teeth is ' + tow)
        ok(stage(be, 0) == 'free', 'then it stands at ' + stage(be, 0))
      })
    })

    check('spinning', 'coarse, plain, fine, then snapped', function (ok) {
      ;[['flax_fibre', 5, 'coarse'], ['flax_fibre', 9, 'plain'], ['flax_fibre', 13, 'fine'], ['flax_fibre', 17, 'snapped'], ['flax_tow', 5, 'coarse'], ['flax_tow', 9, 'snapped']].forEach(function (c) {
        var be = station(14, 2, 'spinning_wheel')
        lay(be, 0, thing(c[0], 1, 'fine', 'fine'))
        turn(be, 'wheel', c[1], 20)
        var at = stage(be, 0), made = be.lift(0, null).orElse(null)
        ok(at == c[2], c[0] + ' after ' + c[1] + ' turns stands at ' + at)
        ok(said(made) == (c[2] == 'snapped' ? '1 flax_tow fine/poor' : '1 linen_thread fine/fine'), 'at ' + at + ' it gives ' + said(made))
        if (c[2] != 'snapped') {
          var grain = ['none', 'coarse', 'plain', 'fine'][Number(Qualia.read(made, GRAIN))]
          ok(grain == c[2], 'the thread is ' + grain + ' at ' + c[2])
        }
      })
    })

    check('heap', 'eight layers keep their grade', function (ok) {
      var be = station(2, 6, 'flax_heap[layers=1]')
      for (var n = 0; n < 8; n++) {
        var fibre = thing('flax_fibre', 1, n % 2 ? 'fine' : 'poor', 'fine')
        if (!be.takes(fibre)) throw new Error('layer ' + n + ' does not go on')
        be.lay(fibre)
      }
      ok(Number(be.layers()) == 8 && !be.takes(thing('flax_fibre', 1)), 'it has ' + be.layers() + ' layers, or takes a ninth')
      var top = lifted(be, 7), next = lifted(be, 6)
      ok(top == '1 flax_fibre fine/fine' && next == '1 flax_fibre poor/fine', 'the top gives ' + top + ' and the next ' + next)
    })

    // What gives off miasma comes last. Effluvia takes no gas in a chunk whose blocks do not tick yet, and this one is only just
    // loaded; once the machines have run, it ticks.
    function givesOff() {
      check('open air', 'the air over the vat takes gas', function (ok) {
        ok(HeddleApi.medium().simulating(t.level, new BlockPos(X + 2, Y + 1, Z + 2)), 'no gas engine runs there')
      })
      function vat(times) {
        var be = station(2, 2, 'retting_vat'), flax = Item.of('supplementaries:flax', 4 * times), water = new FluidStack(Fluids.WATER, 1000)
        if (Number(be.fits(flax, true)) != 4 * times || Number(be.pours(water, true)) != 1000) throw new Error('flax and water do not go in')
        be.add(flax, 4 * times)
        be.pour(water, 1000)
        return be
      }
      check('vat', 'plain, then fine, then poor, and never while it rets', function (ok) {
        ;[[12300, '8 retted_flax plain/plain'], [18300, '8 retted_flax fine/plain'], [24300, '8 retted_flax poor/plain']].forEach(function (c) {
          var be = vat(2)
          pass(be, 6000)
          ok(stage(be, 0) == 'retting' && !be.take(null).isPresent(), 'after 6000 ticks it stands at ' + stage(be, 0) + ' and can be emptied')
          pass(be, c[0] - 6000)
          var at = stage(be, 0), got = said(be.take(null).orElse(null))
          ok(got == c[1], 'after ' + c[0] + ' ticks (' + at + ') it gives ' + got + ', not ' + c[1])
        })
      })
      check('vat shut', 'under its lid it fouls', function (ok) {
        var be = vat(1)
        ok(be.getBlockState().getBlock().body().lidded(), 'it has no lid for a hand to turn')
        be.turn()
        pass(be, 12300)
        ok(stage(be, 0) == 'fouled', 'it stands at ' + stage(be, 0))
        be.turn()
        var got = said(be.take(null).orElse(null))
        ok(got.indexOf('4 rotten_stalks') == 0, 'it gives ' + got)
      })
      check('vat broken', 'broken early it leaves rotten stalks', function (ok) {
        var be = vat(2)
        pass(be, 6000)
        var fell = []
        be.fall().forEach(function (s) { fell.push(said(s)) })
        ok(fell.length == 1 && fell[0].indexOf('8 rotten_stalks') == 0, 'it leaves ' + fell.join(', '))
      })

      check('pond', 'each layer by itself under water, and nothing on dry land', function (ok) {
        var be = station(5, 2, 'retting_frame[waterlogged=true]')
        lay(be, 0, Item.of('supplementaries:flax'))
        pass(be, 6000)
        lay(be, 7, Item.of('supplementaries:flax'))
        pass(be, 18300)
        ok(stage(be, 0) == 'loosened' && stage(be, 7) == 'retting', 'the first stands at ' + stage(be, 0) + ', the later one at ' + stage(be, 7))
        ok(lifted(be, 7) == 'nothing', 'the later one can be lifted while it rets')
        var got = lifted(be, 0)
        ok(got == '1 retted_flax plain/plain', 'the first gives ' + got)
        var dry = station(5, 4, 'retting_frame')
        lay(dry, 0, Item.of('supplementaries:flax'))
        pass(dry, 30000)
        ok(stage(dry, 0) == 'wetting', 'on dry land it stands at ' + stage(dry, 0))
      })
    }

    // The two machines stand over two depots; what is between them is carried by hand, as a belt or a funnel would.
    function machine(z, state) {
      t.setblock(X + 8, Y, Z + z, 'create:depot')
      t.setblock(X + 8, Y + 2, Z + z, state)
      t.setblock(X + 9, Y + 2, Z + z, 'create:creative_motor[facing=west]')
      t.be(X + 9, Y + 2, Z + z).generatedSpeed.setValue(256)
      return t.be(X + 8, Y, Z + z)
    }
    var lays, beats
    try {
      lays = machine(6, 'create:deployer[facing=down,axis_along_first=true]')
      beats = machine(9, 'create:mechanical_press[facing=east]')
    } catch (err) { t.row('weaving', 'error', 'threw ' + err); t.fromRows(''); return }
    function step(stack) { var is = stack.get(Parts.SEQUENCED_ASSEMBLY); return is == null ? 0 : Number(is.step()) }
    function empty() { return Item.of('minecraft:air') }
    // Weaves a warp and three threads, and hands on what comes out.
    function weave(cloth, threads, then) {
      lays.setHeldItem(threads[0])
      var round = function (n) {
        if (n == 4) { var made = beats.getHeldItem().copy(); beats.setHeldItem(empty()); then(made); return }
        t.be(X + 8, Y + 2, Z + 6).getPlayer().setItemInHand(InteractionHand.MAIN_HAND, threads[n])
        t.poll(2, function () {
          if (step(lays.getHeldItem()) != 2 * n - 1) return false
          beats.setHeldItem(lays.getHeldItem().copy())
          lays.setHeldItem(empty())
          t.poll(2, function () {
            var now = beats.getHeldItem()
            if (n == 3 ? String(now.id) != 'faetouched:' + cloth : step(now) != 2 * n) return false
            if (n < 3) { lays.setHeldItem(now.copy()); beats.setHeldItem(empty()) }
            round(n + 1)
            return true
          })
          return true
        })
      }
      round(1)
    }
    function thread(quality, of) { return thing(of || 'linen_thread', 1, 'fine', quality, 'fine') }
    t.after(5, function () {
      weave('linen', [thread('fine'), thread('fine'), thread('fine'), thread('fine')], function (good) {
        weave('linen', [thread('fine'), thread('fine'), thread('fine'), thread('poor')], function (bad) {
         weave('wool_cloth', ['fine', 'plain', 'fine', 'fine'].map(function (q) { return thread(q, 'wool_thread') }), function (wool) {
          check('weaving', 'the weakest thread counts', function (ok) {
            ok(said(wool) == '1 wool_cloth fine/plain' && Number(Qualia.read(wool, GRAIN)) == 3, 'wool with one plain thread makes ' + said(wool))
            ok(said(good) == '1 linen fine/fine', 'four fine threads make ' + said(good))
            ok(said(bad) == '1 linen fine/poor', 'with a poor one among them they make ' + said(bad))
            ok(Number(Qualia.read(good, GRAIN)) == 3, 'the cloth has forgotten how fine its thread was')
          })
          givesOff()
          t.fromRows('')
         })
        })
      })
    })
  }
}
