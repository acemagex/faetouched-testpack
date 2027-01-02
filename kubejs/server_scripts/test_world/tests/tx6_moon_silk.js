// Moon silk, from the moth to the thread (knowledge/gameplay/textiles-moon-silk.md; faetouched_moon_moth.js, data/faetouched/moon_moth.json,
// instinct/moon_moth.tree.json, handandhearth/process/raising_moon_silkworms.json). Every good end has a bad one beside it.
//   files      the station, the process, the recipes and the cloth's tag are there
//   lined      a click with the leaf lines a bamboo frame and is its first leaf; one with other leaves does nothing
//   worms      egg, worm, cocoon; a worm with no leaves waits, and one lifted by hand is refused; it eats three leaves
//   care       never hungry spins fine, 2 minutes without leaves plain, 10 poor; hunger with nobody there takes no grade
//   steam      with steam under it the frame lets its cocoon fall; without it stays, and a hopper gets none
//   lays       as many eggs as there is room for, none of them graded by the moon, and none on a bamboo frame
//   comes      in its woods up to the most there may be, elsewhere none
//   moth       by itself it finds the flower, eats, finds the frame and lays there (in the End, where it is always night)
//   boiled     a real mixer over a real burner boils a fine cocoon fine
//   reeled     brass fillers make fine work of a poor cocoon, which stays poor; with nothing behind it the reeler waits
// The weaving is TX1's: the same loom with another thread. About two minutes, most of it the moth's.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_TX6_KEY = 'tw_tx6_moon_silk'
var TW_TX6_AREA = '5120 0 5183 63'
TEST_WORLD_RESTORES[TW_TX6_KEY] = ['execute in minecraft:the_end run kill @e[type=faetouched:moon_moth]', 'execute in minecraft:the_end run forceload remove ' + TW_TX6_AREA]

TEST_WORLD_TESTS['TX6'] = {
  id: 'TX6', title: 'Moon silk: from the moth to the thread', from: 'textiles', where: 'lab', timeout: 20 * 60 * 6, expect: 120,
  run: function (t) {
    if (!Platform.isLoaded('handandhearth')) { t.done('skipped', 'Hand and Hearth is not installed'); return }
    if (global.moonMothTicks == null || global.leshyMind() == null) { t.done('skipped', 'EntityJS or Instinct is not installed'); return }
    if (!Platform.isLoaded('cotter')) { t.done('error', 'Cotter is not in this run, and no cocoon can keep its grade'); return }
    var Data = Java.loadClass('dev.acemagex.handandhearth.data.HearthData')
    var RL = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var Drop = Java.loadClass('net.minecraft.world.entity.item.ItemEntity')
    var LEVELS = ['none', 'poor', 'plain', 'fine'], GRADE = 'faetouched:textile_grade', QUALITY = 'faetouched:textile_quality'
    var END = 'minecraft:the_end', X = t.x, Y = t.y, Z = t.z, ended = 0

    function check(name, says, fn) {
      var wrong = []
      try { fn(function (ok, what) { if (!ok) wrong.push(what) }) } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.row(name, wrong.length ? 'fail' : 'pass', says + (wrong.length ? ' (' + wrong.join('; ') + ')' : ''))
    }
    function end() { if (++ended == 4) t.fromRows('') }
    // Waits until ready says yes, then goes on; a fail row when it takes too long.
    function when(name, ticks, ready, then) {
      var left = ticks
      t.poll(5, function () {
        var yes = false
        try { yes = ready() } catch (err) { t.row(name, 'error', 'threw ' + err); end(); return true }
        if (!yes && (left -= 5) > 0) return false
        if (!yes) { t.row(name, 'fail', 'nothing came of it in ' + ticks + ' ticks'); end(); return true }
        try { then() } catch (err) { t.row(name, 'error', 'threw ' + err); end() }
        return true
      })
    }
    function thing(name, count, grade, quality) {
      var stack = Item.of('faetouched:' + name, count)
      if (grade) Qualia.set(stack, GRADE, grade)
      if (quality) Qualia.set(stack, QUALITY, quality)
      return stack
    }
    function said(stack) {
      if (stack == null || stack.isEmpty()) return 'nothing'
      return Number(stack.getCount()) + ' ' + String(stack.id).split(':')[1] + ' ' + LEVELS[Number(Qualia.read(stack, GRADE))]
    }
    // A lined frame with so many leaves; its places are 0 to 15, its leaves the slot after them.
    function frame(level, x, y, z, leaves) {
      twCmd(t.server, String(level.getDimension()), 'setblock ' + x + ' ' + y + ' ' + z + ' faetouched:leaf_lined_frame[facing=north] replace')
      var be = level.getBlockEntity(t.pos(x, y, z))
      if (be == null) throw new Error('no lined frame stands there')
      if (leaves) moonItemsOf(level, t.pos(x, y, z)).insertItem(16, Item.of('regions_unexplored:silver_birch_leaves', leaves), false)
      return be
    }
    function pass(be, ticks) {
      for (var left = ticks; left > 0; left -= 1000) {
        be.older(Math.min(left, 1000)) // with somebody there
        be.look()
      }
    }
    // The same with nobody there: saved so long ago, and loaded now.
    function away(be, ticks) {
      var access = t.level.registryAccess(), tag = be.saveWithoutMetadata(access), state = tag.getCompound('state')
      ;['at', 'looked'].forEach(function (k) { state.putLong(k, Number(state.getLong(k)) - ticks) })
      tag.put('state', state)
      be.loadWithComponents(tag, access)
      be.look()
    }
    function stage(be, slot) { return be.work(slot).isPresent() ? String(be.work(slot).get().stage()) : 'free' }
    function lying(be) { var n = 0; for (var i = 0; i < 16; i++) if (stage(be, i) != 'free') n++; return n }
    function fallen(x, y, z) {
      var list = t.level.getEntitiesOfClass(Drop, new MoonBox(x, y - 2, z, x + 1, y, z + 1)), all = []
      for (var i = 0; i < list.size(); i++) all.push(said(list.get(i).getItem()))
      return all.sort().join(', ')
    }

    check('files', 'the station, the process, the recipes and the tag are there', function (ok) {
      var there = Data.server().definitions()
      ok(there.stations().containsKey(RL.parse('faetouched:leaf_lined_frame')), 'no station')
      ok(there.processes().containsKey(RL.parse('faetouched:raising_moon_silkworms')), 'no process')
      ;['bamboo_frame', 'boil_moon_cocoon', 'reel_moon_silk', 'reeler', 'weave_moon_silk'].forEach(function (id) {
        ok(t.server.getRecipeManager().byKey(RL.parse('faetouched:' + id)).isPresent(), 'no recipe ' + id)
      })
      ok(Item.of('faetouched:moon_silk').hasTag('faetouched:textile_cloth'), 'moon silk is no cloth')
    })

    check('lined', 'one leaf lines it and lies in it; oak leaves do not', function (ok) {
      var player = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory').getMinecraft(t.level)
      var Hit = Java.loadClass('net.minecraft.world.phys.BlockHitResult'), pos = t.pos(X + 1, Y + 2, Z + 1)
      function click(id) {
        t.setblock(X + 1, Y + 2, Z + 1, 'faetouched:bamboo_frame')
        t.setblock(X + 1, Y + 3, Z + 1, 'minecraft:stone') // nothing can be placed on it
        player.setItemInHand('main_hand', Item.of(id, 3))
        player.gameMode.useItemOn(player, t.level, player.getMainHandItem(), 'main_hand', new Hit(pos.getCenter(), 'up', pos, false))
        return Number(player.getMainHandItem().getCount())
      }
      var oak = click('minecraft:oak_leaves')
      ok(oak == 3 && t.blockId(X + 1, Y + 2, Z + 1) == 'faetouched:bamboo_frame', 'oak leaves: ' + oak + ' left, it is ' + t.blockId(X + 1, Y + 2, Z + 1))
      var birch = click('regions_unexplored:silver_birch_leaves'), be = t.be(X + 1, Y + 2, Z + 1)
      ok(birch == 2 && be != null && Number(be['in']('leaves')) == 12000 /* thousandths */, 'silver birch leaves: ' + birch + ' left, it is ' + t.blockId(X + 1, Y + 2, Z + 1) + (be == null ? '' : ' with ' + be['in']('leaves')))
      player.getInventory().clearContent()
      t.setblock(X + 1, Y + 3, Z + 1, 'minecraft:air')
    })

    function feed(x, leaves) { moonItemsOf(t.level, t.pos(x, Y + 2, Z + 1)).insertItem(16, Item.of('regions_unexplored:silver_birch_leaves', leaves), false) }

    check('worms', 'they wait for leaves and spoil at nothing, and eat three each', function (ok) {
      var be = frame(t.level, X + 4, Y + 2, Z + 1, 0)
      be.lay(0, thing('moon_moth_egg', 1))
      be.lay(5, thing('moon_moth_egg', 1, 'fine')) // as the moon graded them once: of no account
      pass(be, 5900)
      ok(stage(be, 0) == 'egg', 'too early it is ' + stage(be, 0))
      pass(be, 20000)
      ok(stage(be, 0) == 'starved_worm' && stage(be, 5) == 'starved_worm', 'without leaves it is ' + stage(be, 0))
      ok(!be.lift(0, null).isPresent(), 'a worm comes off')
      feed(X + 4, 5)
      pass(be, 12100)
      ok((stage(be, 0) == 'poor_cocoon') + (stage(be, 5) == 'poor_cocoon') < 2, 'five leaves were enough for two')
      feed(X + 4, 1)
      pass(be, 6000)
      var got = said(be.lift(0, null).orElse(null)) + ', ' + said(be.lift(5, null).orElse(null))
      ok(got == '1 moon_cocoon poor, 1 moon_cocoon poor', 'six leaves for two starved worms gave ' + got)
      ok(Number(be['in']('leaves')) == 0, 'there is ' + be['in']('leaves') + ' left of the leaves')
    })

    check('care', 'how long a worm went hungry sets its grade, and time alone takes none', function (ok) {
      // [leaves as the egg is laid, ticks hungry, whether nobody is there meanwhile, what it spins]
      ;[[3, 0, false, 'fine'], [0, 500, false, 'fine'], [0, 2400, false, 'plain'], [0, 12000, false, 'poor'], [0, 24000, true, 'fine']].forEach(function (c) {
        var be = frame(t.level, X + 4, Y + 2, Z + 3, 0)
        function leaves(n) { moonItemsOf(t.level, t.pos(X + 4, Y + 2, Z + 3)).insertItem(16, Item.of('regions_unexplored:silver_birch_leaves', n), false) }
        if (c[0]) leaves(c[0])
        be.lay(0, thing('moon_moth_egg', 1))
        pass(be, 6000)
        if (c[2]) away(be, c[1])
        else pass(be, c[1])
        if (!c[0]) leaves(3)
        pass(be, 12100)
        var got = said(be.lift(0, null).orElse(null))
        ok(got == '1 moon_cocoon ' + c[3], c[1] + ' ticks hungry' + (c[2] ? ' with nobody there' : '') + ' gave ' + got)
        t.setblock(X + 4, Y + 2, Z + 3, 'minecraft:air')
      })
    })

    check('lays', 'no more eggs than there is room for, and plain ones under a full moon', function (ok) {
      var be = frame(t.level, X + 7, Y + 2, Z + 1, 1)
      var under = { getBlock: function (pos) { return t.level.getBlock(pos) }, getCapability: function (a, b, c) { return t.level.getCapability(a, b, c) } }
      under[MOON_SOUND] = function () { } // the row moth has the real one
      var moth = { blockPosition: function () { return t.pos(X + 7, Y + 4, Z + 1) } }
      moonMothLays(under, moth, 1)
      var egg = said(be.lift(0, null).orElse(null))
      ok(egg == '1 moon_moth_egg plain', 'it is ' + egg) // what has no grade reads as plain
      var laid = moonMothLays(under, moth, 14) + moonMothLays(under, moth, 4)
      ok(laid == 16 && lying(be) == 16, 'of 18 eggs ' + laid + ' were laid and ' + lying(be) + ' lie there')
      t.setblock(X + 7, Y + 2, Z + 1, 'faetouched:bamboo_frame')
      ok(moonMothLays(under, moth, 2) == 0, 'it lays on a frame with no leaves')
    })

    // ---- steam: the cloud is set in the same tick as the time passes, so that it can't rise away
    var steamed = frame(t.level, X + 10, Y + 2, Z + 1, 4), dry = frame(t.level, X + 13, Y + 2, Z + 1, 4)
    t.setblock(X + 13, Y + 1, Z + 1, 'minecraft:hopper')
    ;[steamed, dry].forEach(function (be) {
      be.lay(3, thing('moon_moth_egg', 1))
      pass(be, 18200)
      t.setblock(X + 10, Y + 1, Z + 1, be === steamed ? 'faetouched:steam_cloud' : 'minecraft:air')
      be.older(1)
      be.look()
      be.older(110)
      be.look()
    })
    var loose = stage(steamed, 3)
    t.setblock(X + 10, Y + 1, Z + 1, 'minecraft:air')
    when('steam', 160, function () { return fallen(X + 10, Y + 2, Z + 1) != '' }, function () {
      t.after(20, function () {
        check('steam', 'the steamed cocoon fell, the other lies where it was', function (ok) {
          ok(loose == 'fine_loose' && fallen(X + 10, Y + 2, Z + 1) == '1 moon_cocoon fine' && stage(steamed, 3) == 'free', 'steamed it was ' + loose + ', and under it lies ' + fallen(X + 10, Y + 2, Z + 1))
          ok(stage(dry, 3) == 'fine_cocoon' && t.contents(X + 13, Y + 1, Z + 1).length == 0, 'without steam it is ' + stage(dry, 3) + ', and the hopper holds ' + JSON.stringify(t.contents(X + 13, Y + 1, Z + 1)))
        })
        end()
      })
    })

    // ---- a mixer over a basin over a lit burner
    t.setblock(X + 2, Y, Z + 6, 'create:blaze_burner[blaze=kindled]{fuelLevel:1,burnTimeRemaining:6000}')
    t.setblock(X + 2, Y + 1, Z + 6, 'create:basin')
    t.setblock(X + 2, Y + 3, Z + 6, 'create:mechanical_mixer')
    t.setblock(X + 3, Y + 3, Z + 6, 'create:cogwheel[axis=y]')
    t.setblock(X + 3, Y + 4, Z + 6, 'create:creative_motor[facing=down]{ScrollValue:256}')
    t.after(5, function () {
      try {
        var FluidStack = Java.loadClass('net.neoforged.neoforge.fluids.FluidStack')
        t.fill(X + 2, Y + 1, Z + 6, new FluidStack(Java.loadClass('net.minecraft.world.level.material.Fluids').WATER, 1000))
        MoonItems.insertItemStacked(t.itemHandler(X + 2, Y + 1, Z + 6), thing('moon_cocoon', 1, 'fine'), false)
      } catch (err) { t.row('boiled', 'error', 'threw ' + err); end(); return }
      function inside() {
        var h = t.itemHandler(X + 2, Y + 1, Z + 6), all = []
        for (var i = 0; i < h.getSlots(); i++) if (!h.getStackInSlot(i).isEmpty()) all.push(said(h.getStackInSlot(i)))
        return all.join(', ')
      }
      when('boiled', 600, function () { return inside().indexOf('boiled') >= 0 }, function () {
        t.row('boiled', inside() == '1 boiled_moon_cocoon fine' ? 'pass' : 'fail', 'the basin holds ' + inside())
        end()
      })
    })

    // ---- the reeler, its front to the north, the motor to the east; a barrel behind it only after it has said that it waits
    var IMachine = Java.loadClass('com.lowdragmc.mbd2.api.machine.IMachine'), rx = X + 8, rz = Z + 6
    var BRASS = TEXTILE_FILLERS.filter(function (f) { return f.name == 'brass' })[0].blocks[0]
    ;[[0, 0, BRASS], [2, 0, BRASS], [0, 1, BRASS], [1, 1, 'create:andesite_casing'], [2, 1, BRASS]].forEach(function (b) { t.setblock(rx + b[0], Y, rz + b[1], b[2]) })
    ;[0, 1, 2].forEach(function (i) { t.setblock(rx + i, Y + 1, rz + 1, 'create:andesite_casing') })
    t.setblock(rx, Y + 1, rz, 'create:shaft[axis=x]')
    t.setblock(rx + 2, Y + 1, rz, 'create:shaft[axis=x]')
    t.setblock(rx + 1, Y + 1, rz, 'faetouched:textile_drum[facing=north]')
    t.setblock(rx + 1, Y, rz, 'faetouched:reeler[facing=north]')
    t.setblock(rx + 3, Y + 1, rz, 'create:creative_motor[facing=west]{ScrollValue:128}')
    function reeler() { return IMachine.ofMachine(t.level, t.pos(rx + 1, Y, rz)).orElse(null) }
    function says() { return String(textileSays(reeler()).getString()) }
    when('reeled', 300, function () { return reeler() != null && reeler().isFormed() }, function () {
      TextileItems.insertItemStacked(t.level.getCapability(TextileItemCaps.BLOCK, t.pos(rx + 1, Y, rz), MoonSides.NORTH), thing('boiled_moon_cocoon', 1, 'poor'), false)
      when('reeled', 400, function () { return says().indexOf('no room') > 0 }, function () {
        var ground = t.blockId(rx + 1, Y, rz + 2)
        t.setblock(rx + 1, Y, rz + 2, 'minecraft:barrel')
        when('reeled', 100, function () { return !t.be(rx + 1, Y, rz + 2).getItem(0).isEmpty() }, function () {
          var got = t.be(rx + 1, Y, rz + 2).getItem(0), work = LEVELS[Number(Qualia.read(got, QUALITY))]
          t.row('reeled', said(got) == '1 moon_silk_thread poor' && work == 'fine' && ground == 'minecraft:air' ? 'pass' : 'fail', 'a poor cocoon gives ' + said(got) + ', its work ' + work + '; before the barrel ' + ground + ' was behind it')
          end()
        })
      })
    })

    // ---- the moth itself, on 41 by 41 blocks of grass in the End
    var night = twLevel(t.server, END), EX = 5152, EY = 150, EZ = 32, moth = null
    function there(c) { return twCmd(t.server, END, c) }
    function clear() {
      night.getEntitiesOfClass(MoonMob, new MoonBox(EX - 40, 0, EZ - 40, EX + 40, 255, EZ + 40)).forEach(function (m) { if (String(m.getType()) == MOON_MOTH) m.discard() }) // kubejs-lint-ignore getType: KubeJS's own, the ID string
    }
    function land(what, high, block) { there(what + ' ' + (EX - 20) + ' ' + EY + ' ' + (EZ - 20) + ' ' + (EX + 20) + ' ' + (EY + high) + ' ' + (EZ + 20) + ' ' + block) }
    t.server.persistentData.putBoolean(TW_TX6_KEY, true)
    there('forceload add ' + TW_TX6_AREA)
    function leave() {
      clear()
      land('fill', 2, 'minecraft:air')
      there('forceload remove ' + TW_TX6_AREA)
      t.server.persistentData.remove(TW_TX6_KEY)
      end()
    }
    when('moth', 1200, function () {
      return [[-20, -20], [20, -20], [-20, 20], [20, 20]].every(function (c) { return night.isPositionEntityTicking(t.pos(EX + c[0], EY, EZ + c[1])) })
    }, function () {
      clear()
      land('fill', 0, 'minecraft:grass_block')
      check('comes', 'in its woods as many as may be, elsewhere none', function (ok) {
        function tries(n) { for (var i = 0; i < n; i++) moonMothComes(night, EX + 0.5, EZ + 0.5); return moonMothsRound(night, EX, EZ, 40) }
        var none = tries(100)
        land('fillbiome', 8, 'minecraft:birch_forest')
        var all = tries(200)
        ok(none == 0 && all == MoonMoths.most, 'elsewhere came ' + none + ', in its woods ' + all)
        land('fillbiome', 8, 'minecraft:the_end')
        clear()
      })
      // two and two of each: a look takes every second block, and may miss a single one
      ;[0, 1].forEach(function (a) {
        ;[0, 1].forEach(function (b) {
          there('setblock ' + (EX - 9 + a) + ' ' + (EY + 1) + ' ' + (EZ + b) + ' minecraft:lily_of_the_valley')
          frame(night, EX + 9 + a, EY + 1, EZ + b, 1)
        })
      })
      moth = night.createEntity(MOON_MOTH)
      moth.setPosition(EX + 0.5, EY + 2.5, EZ + 0.5)
      night.addFreshEntity(moth)
      var states = [], waited = 0, eggs = 0
      t.poll(5, function () {
        var s = String(global.leshyMind().state(moth))
        if (states[states.length - 1] != s) states.push(s)
        eggs = 0
        ;[0, 1].forEach(function (a) { ;[0, 1].forEach(function (b) { eggs += lying(night.getBlockEntity(t.pos(EX + 9 + a, EY + 1, EZ + b))) }) })
        if (eggs == 0 && moth.isAlive() && (waited += 5) < 20 * 150) return false
        var way = states.join(' ')
        t.row('moth', MoonMoths.appears && eggs >= MoonMoths.eggs[0] && eggs <= MoonMoths.eggs[1] && way.indexOf('eat') > 0 && way.indexOf('eat') < way.indexOf('lay') ? 'pass' : 'fail',
          'after ' + waited + ' ticks ' + eggs + ' eggs lie there' + (MoonMoths.appears ? '' : ', and a fault stopped all moths') + '; its states: ' + way)
        leave()
        return true
      })
    })
  }
}
