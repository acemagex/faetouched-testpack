// Wool, from the fleece to the thread, and white (knowledge/gameplay/textiles.md; faetouched_textiles.js). The stations' own code
// does the work, as in TX1, whose loom weaves the wool too; TX3's hackler combs it.
//   files     every station, process and recipe is there, and Create's own washing of wool is not
//   fleece    a stand-in's shears give a fine sheep's wool as fine and wear by one; shorn, it gives nothing; a plain one's is plain
//   lambs     a lamb of two fine sheep is fine or plain, never poor; among sixty of two plain ones some are better and some worse
//   wild      of 600 sheep as they appear by themselves about one in twenty is fine and none poor; one made with the land is judged once, others never
//   washing   white wool comes clean and keeps its grade, with lanolin now and then; dyed wool turns white and keeps it too
//   combing   too little can't be lifted, then poor, plain and fine, and one pull too many leaves noils
//   spinning  combed wool as flax's fibre; noils make coarse thread alone
//   heap      eight layers of washed wool keep their grade, and flax is not taken
//   white     wool cloth bleaches under glimmermist by day, and not without it
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['TX4'] = {
  id: 'TX4', title: 'Wool: from the fleece to the thread', from: 'textiles', where: 'lab', timeout: 60 * 20, expect: 10,
  run: function (t) {
    if (!Platform.isLoaded('handandhearth')) { t.done('skipped', 'Hand and Hearth is not installed'); return }
    if (!Platform.isLoaded('cotter')) { t.done('error', 'Cotter is not in this run, and washed wool can not keep its grade'); return }
    var Data = Java.loadClass('dev.acemagex.handandhearth.data.HearthData')
    var RL = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var Fans = Java.loadClass('com.simibubi.create.content.kinetics.fan.processing.AllFanProcessingTypes')
    var Sheep = Java.loadClass('net.minecraft.world.entity.animal.Sheep')
    var ItemEntity = Java.loadClass('net.minecraft.world.entity.item.ItemEntity')
    var AABB = Java.loadClass('net.minecraft.world.phys.AABB')
    var X = t.x, Y = t.y, Z = t.z
    var LEVELS = ['none', 'poor', 'plain', 'fine']
    var GRADE = 'faetouched:textile_grade', QUALITY = 'faetouched:textile_quality', GRAIN = 'faetouched:textile_grain', COLOUR = 'faetouched:textile_colour'

    function ours(name) { return RL.fromNamespaceAndPath('faetouched', name) }
    function check(name, says, fn) {
      var wrong = []
      try { fn(function (ok, what) { if (!ok) wrong.push(what) }) } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.row(name, wrong.length ? 'fail' : 'pass', says + (wrong.length ? ' (' + wrong.join('; ') + ')' : ''))
    }
    function level(what, quale) { return LEVELS[Number(Qualia.read(what, quale))] }
    function said(stack) {
      if (stack == null || stack.isEmpty()) return 'nothing'
      return Number(stack.getCount()) + ' ' + String(stack.id).split(':')[1] + ' ' + level(stack, GRADE) + '/' + level(stack, QUALITY)
    }
    function thing(id, count, grade, quality) {
      var stack = Item.of(id.indexOf(':') < 0 ? 'faetouched:' + id : id, count)
      if (grade) Qualia.set(stack, GRADE, grade)
      if (quality) Qualia.set(stack, QUALITY, quality)
      return stack
    }
    function station(x, z, state) {
      t.setblock(X + x, Y, Z + z, 'minecraft:air')
      t.setblock(X + x, Y, Z + z, 'faetouched:' + state)
      var be = t.be(X + x, Y, Z + z)
      if (be == null) throw new Error('no ' + state + ' stands there')
      return be
    }
    function stage(be, slot) { return be.work(slot).isPresent() ? String(be.work(slot).get().stage()) : 'free' }
    function lifted(be, slot) { return said(be.lift(slot, null).orElse(null)) }
    function turn(be, handle, times, ticks) {
      for (var n = 0; n < times; n++) {
        be.turned(be.handle(handle).get())
        be.older(ticks)
        be.look()
      }
    }

    check('files', 'every file and recipe of wool is there', function (ok) {
      var there = Data.server().definitions()
      ;['wool_heap', 'wool_cloth_laid_out'].forEach(function (n) { ok(there.stations().containsKey(ours(n)), 'no station ' + n) })
      ;['combing_wool', 'spinning_wool', 'spinning_noils', 'bleaching_wool_cloth', 'heaped/washed_wool', 'heaped/combed_wool', 'heaped/wool_noils'].forEach(function (n) {
        ok(there.processes().containsKey(ours(n)), 'no process ' + n)
      })
      ;['wash_wool', 'wash_dyed_wool', 'weave_wool_cloth', 'comb_wool'].forEach(function (n) {
        ok(t.server.getRecipeManager().byKey(ours(n)).isPresent(), 'no recipe ' + n)
      })
      ok(!t.server.getRecipeManager().byKey(RL.parse('create:splashing/wool')).isPresent(), 'Create washes white wool white still')
    })

    // ---- sheep, on a floor of their own
    function near(type) { return t.level.getEntitiesOfClass(type, new AABB(X - 2, Y - 2, Z + 8, X + 8, Y + 6, Z + 16)) }
    function clear() { [Sheep, ItemEntity].forEach(function (type) { near(type).forEach(function (e) { e.discard() }) }) }
    function sheep(grade) {
      var one = t.level.createEntity('minecraft:sheep')
      one.setPositionAndRotation(X + 3.5, Y, Z + 12.5, 0, 0)
      one.setNoAi(true)
      t.level.addFreshEntity(one)
      if (grade != 'plain') Qualia.set(one, GRADE, grade)
      return one
    }
    function sheepRows() {
      check('fleece', 'the wool is as fine as its sheep', function (ok) {
        var player = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory').getMinecraft(t.level)
        function shear(one) {
          near(ItemEntity).forEach(function (e) { e.discard() })
          player.setItemInHand('main_hand', Item.of('minecraft:shears'))
          player.interactOn(one, 'main_hand')
          var worn = Number(player.getMainHandItem().getDamageValue()), kinds = {}, count = 0
          player.setItemInHand('main_hand', Item.of('minecraft:air'))
          near(ItemEntity).forEach(function (e) { kinds[String(e.getItem().id) + ' ' + level(e.getItem(), GRADE)] = true; count += Number(e.getItem().getCount()) })
          return { kinds: Object.keys(kinds).join(', '), count: count, worn: worn }
        }
        clear()
        ;['fine', 'poor', 'plain'].forEach(function (grade) {
          var one = sheep(grade), first = shear(one), then = shear(one)
          ok(first.kinds == 'minecraft:white_wool ' + grade && first.count >= 1 && first.count <= 3, 'a ' + grade + ' sheep gives ' + first.count + ' of ' + (first.kinds || 'nothing'))
          ok(first.worn == 1, 'the shears wear by ' + first.worn + ' on a ' + grade + ' one')
          ok(then.count == 0 && then.worn == 0, 'shorn, a ' + grade + ' one gives ' + then.count + ' and wears them by ' + then.worn)
          one.discard()
        })
        clear()
      })
      check('lambs', 'a lamb takes after its parents, now and then better or worse', function (ok) {
        function lambs(grade, many) {
          var born = { poor: 0, plain: 0, fine: 0 }
          clear()
          var a = sheep(grade), b = sheep(grade)
          for (var n = 0; n < many; n++) {
            a.spawnChildFromBreeding(t.level, b)
            near(Sheep).forEach(function (e) { if (e.isBaby()) { born[level(e, GRADE)]++; e.discard() } })
          }
          clear()
          return born
        }
        var fine = lambs('fine', 30), plain = lambs('plain', 60)
        ok(fine.fine + fine.plain == 30 && fine.fine > 15, 'of two fine sheep: ' + JSON.stringify(fine))
        ok(plain.fine > 0 && plain.poor > 0 && plain.plain > 20 && plain.fine + plain.poor + plain.plain == 60, 'of two plain ones: ' + JSON.stringify(plain))
      })
    }

    check('wild', 'about one in twenty is fine, and land-made ones are judged once', function (ok) {
      var made = { plain: 0, fine: 0, poor: 0 }
      function one(how) {
        var sheep = t.level.createEntity('minecraft:sheep')
        if (how) sheep.mergeNbt({ 'neoforge:spawn_type': how })
        return sheep
      }
      for (var n = 0; n < 600; n++) {
        var wild = one()
        Qualia.spawned(wild, { type: 'natural' })
        made[level(wild, GRADE)]++
      }
      // 30 on average, give or take 5
      ok(made.fine >= 11 && made.fine <= 51 && made.poor == 0, 'of 600: ' + JSON.stringify(made))
      var land = one('CHUNK_GENERATION'), again = one('CHUNK_GENERATION')
      again.persistentData.putBoolean('faetouched_fleece_judged', true)
      ok(wildSheepComes(land) && !wildSheepComes(land), 'one made with the land is not judged exactly once')
      ok(!wildSheepComes(again) && !wildSheepComes(one('BREEDING')) && !wildSheepComes(one()), 'a lamb, or one that was judged, is judged')
    })

    check('washing', 'clean wool keeps its grade, with lanolin now and then', function (ok) {
      function wash(stack) {
        var out = {}
        Fans.SPLASHING.process(stack, t.level).forEach(function (s) {
          var what = String(s.id) + ' ' + level(s, GRADE)
          out[what] = (out[what] || 0) + Number(s.getCount())
        })
        return out
      }
      ;['fine', 'plain', 'poor'].forEach(function (grade) {
        var out = wash(thing('minecraft:white_wool', 64, grade)), lanolin = Number(out['faetouched:lanolin plain'] || 0)
        ok(out['faetouched:washed_wool ' + grade] == 64 && lanolin > 2 && lanolin < 40 && Object.keys(out).length == 2, '64 ' + grade + ' wool becomes ' + JSON.stringify(out))
      })
      var red = wash(thing('minecraft:red_wool', 4, 'fine'))
      ok(JSON.stringify(red) == '{"minecraft:white_wool fine":4}', 'four fine red wool become ' + JSON.stringify(red))
    })

    check('combing', 'poor, plain, fine, then torn', function (ok) {
      ;[[7, 'half'], [8, 'poor'], [12, 'plain'], [16, 'fine'], [19, 'torn']].forEach(function (c) {
        var be = station(1, 2, 'hackle'), wool = thing('washed_wool', 1, 'fine')
        if (!be.takes(0, wool)) { ok(false, 'the hackle does not take washed wool'); return }
        be.lay(0, wool)
        turn(be, 'stalks', c[0], 12)
        var first = lifted(be, 0), then = c[1] == 'half' || c[1] == 'torn' ? null : lifted(be, 0)
        if (c[1] == 'half') ok(first.indexOf('1 washed_wool fine') == 0, 'after ' + c[0] + ' pulls it gives ' + first)
        else if (c[1] == 'torn') ok(first == '2 wool_noils fine/poor', 'after ' + c[0] + ' pulls it gives ' + first)
        else ok(first == '2 combed_wool fine/' + c[1] && then == '1 wool_noils fine/poor', 'after ' + c[0] + ' pulls it gives ' + first + ' and ' + then)
        ok(stage(be, 0) == 'free', 'then it stands at ' + stage(be, 0))
      })
    })

    check('spinning', 'coarse, plain, fine, then snapped', function (ok) {
      ;[['combed_wool', 5, 'coarse'], ['combed_wool', 9, 'plain'], ['combed_wool', 13, 'fine'], ['combed_wool', 17, 'snapped'], ['wool_noils', 5, 'coarse'], ['wool_noils', 9, 'snapped']].forEach(function (c) {
        var be = station(4, 2, 'spinning_wheel')
        be.lay(0, thing(c[0], 1, 'fine', 'plain'))
        turn(be, 'wheel', c[1], 20)
        var at = stage(be, 0), made = be.lift(0, null).orElse(null)
        ok(at == c[2], c[0] + ' after ' + c[1] + ' turns stands at ' + at)
        ok(said(made) == (c[2] == 'snapped' ? '1 wool_noils fine/poor' : '1 wool_thread fine/plain'), 'at ' + at + ' it gives ' + said(made))
        if (c[2] != 'snapped') ok(['none', 'coarse', 'plain', 'fine'][Number(Qualia.read(made, GRAIN))] == c[2], 'the thread of ' + c[2] + ' is of another grain')
      })
    })

    check('heap', 'eight layers keep their grade', function (ok) {
      var be = station(7, 2, 'wool_heap[layers=1]')
      ok(!be.takes(thing('flax_fibre', 1)), 'it takes flax')
      for (var n = 0; n < 8; n++) be.lay(thing('washed_wool', 1, n % 2 ? 'fine' : 'poor'))
      ok(!be.takes(thing('washed_wool', 1)), 'it takes a ninth')
      for (var k = 7; k >= 0; k--) {
        var got = lifted(be, k)
        ok(got == '1 washed_wool ' + (k % 2 ? 'fine' : 'poor') + '/plain', 'layer ' + k + ' gives ' + got)
      }
    })

    var before = Number(t.level.getDayTime())
    t.cmd('time set 6000')
    t.after(5, function () {
      check('white', 'wool cloth goes white under the mist alone', function (ok) {
        ;[[10, true, 'white'], [12, false, 'raw']].forEach(function (c) {
          var be = station(c[0], 2, 'wool_cloth_laid_out[layers=1]')
          be.lay(thing('wool_cloth', 1, 'fine', 'fine'))
          t.setblock(X + c[0], Y + 1, Z + 2, c[1] ? 'faetouched:glimmermist_cloud' : 'minecraft:air')
          be.older(1)
          be.look()
          be.older(6100)
          be.look()
          t.setblock(X + c[0], Y + 1, Z + 2, 'minecraft:air')
          ok(stage(be, 0) == c[2], (c[1] ? 'under' : 'without') + ' the mist it is ' + stage(be, 0))
          if (c[1]) {
            var made = be.lift(0, null).orElse(null)
            ok(said(made) == '1 wool_cloth fine/fine' && Number(Qualia.read(made, COLOUR)) == 2, 'lifted it is ' + said(made) + ', colour ' + Qualia.read(made, COLOUR))
          }
        })
      })
      t.cmd('time set ' + before)
      // The blocks of a plot can be set as soon as its chunk is there, but a search finds no creature in it until it ticks.
      var first = sheep('plain'), left = 100
      t.poll(2, function () {
        if (Number(near(Sheep).size()) == 0 && --left > 0) return false
        first.discard()
        if (left > 0) sheepRows()
        else t.row('sheep', 'error', 'no sheep to be found in the plot after 200 ticks')
        t.fromRows('')
        return true
      })
    })
  }
}
