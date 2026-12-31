// The scutcher and the hackler (knowledge/gameplay/textiles.md; faetouched_textile_machines.js; mbd2/machines/), with nobody near.
//   wrong way    a shaft from front to back: no machine, and it says which way the shaft has to run
//   A  a scutcher with plain fillers, and a hackler right behind it
//      too slow   below its least speed it does nothing, and says why
//      line       stalks go in at the front, and fibre and tow lie in a heap behind the second machine: the grade as it was,
//                 the work plain at best, the tow poor
//      heap full  with eight layers behind it the hackler holds the rest and says so; one layer taken off, and it goes on
//   B  a scutcher with brass fillers, a barrel behind it
//      upgraded   its work is fine, and each stalk keeps its own grade
//      one plain  one plain filler among them, and the work is plain again
//      by hand    a click puts stalks in, refuses other goods, and a sneaking one takes them out
//   C  a hackler with brass fillers, a barrel behind it
//      kept       the fibre is never better than the stalk that went in
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['TX3'] = {
  id: 'TX3', title: 'The scutcher and the hackler', from: 'textiles', where: 'lab', timeout: 20 * 120, expect: 60,
  run: function (t) {
    if (!Platform.isLoaded('handandhearth')) { t.done('skipped', 'Hand and Hearth is not installed'); return }
    if (!textileMachinesThere()) { t.done('error', 'the machines are not registered: is the folder ldlib2/assets/mbd2/multiblock in this run?'); return }
    var IMachine = Java.loadClass('com.lowdragmc.mbd2.api.machine.IMachine')
    var LEVELS = ['none', 'poor', 'plain', 'fine']
    function filler(tier) { return TEXTILE_FILLERS.filter(function (f) { return f.name == tier })[0].blocks[0] }
    var PLAIN = filler('plain'), BRASS = filler('brass')
    var ended = 0

    function thing(name, count, grade, quality) {
      var stack = Item.of('faetouched:' + name, count)
      Qualia.set(stack, TEXTILE_GRADE, grade)
      if (quality) Qualia.set(stack, TEXTILE_QUALITY, quality)
      return stack
    }
    function said(stack) {
      return Number(stack.getCount()) + ' ' + String(stack.id).split(':')[1] + ' ' + LEVELS[Number(Qualia.read(stack, TEXTILE_GRADE))] + '/' + LEVELS[Number(Qualia.read(stack, TEXTILE_QUALITY))]
    }
    // One machine, its front to the north: the controller at x + 1, z, and its back at z + 1. The motor stands to the east.
    function build(name, x, z, filler, rpm) {
      var X = t.x + x, Y = t.y, Z = t.z + z
      ;[[0, 0, filler], [2, 0, filler], [0, 1, filler], [1, 1, 'create:andesite_casing'], [2, 1, filler]].forEach(function (b) { t.setblock(X + b[0], Y, Z + b[1], b[2]) })
      ;[0, 1, 2].forEach(function (i) { t.setblock(X + i, Y + 1, Z + 1, 'create:andesite_casing') })
      t.setblock(X, Y + 1, Z, 'create:shaft[axis=x]')
      t.setblock(X + 2, Y + 1, Z, 'create:shaft[axis=x]')
      t.setblock(X + 1, Y + 1, Z, 'faetouched:textile_drum[facing=north]')
      t.setblock(X + 1, Y, Z, 'faetouched:' + name + '[facing=north]')
      motor(X + 3, Y + 1, Z, rpm)
      return { x: X + 1, y: Y, z: Z, filler: [X, Y, Z] }
    }
    function motor(x, y, z, rpm) {
      t.setblock(x, y, z, 'minecraft:air')
      t.setblock(x, y, z, 'create:creative_motor[facing=west]{ScrollValue:' + rpm + '}')
    }
    function machine(f) { return IMachine.ofMachine(t.level, t.pos(f.x, f.y, f.z)).orElse(null) }
    function formed(f) { var m = machine(f); return m != null && m.isFormed() }
    function feed(f, stack) { return Number(TextileItems.insertItemStacked(t.level.getCapability(TextileItemCaps.BLOCK, t.pos(f.x, f.y, f.z), 'north'), stack, false).getCount()) }
    function says(f) { return String(textileSays(machine(f)).getString()) }
    // Everything in the barrel behind a machine, one line a stack.
    function barrel(f) {
      var be = t.be(f.x, f.y, f.z + 2), all = []
      for (var i = 0; i < be.getContainerSize(); i++) if (!be.getItem(i).isEmpty()) all.push(said(be.getItem(i)))
      return all.sort().join(', ')
    }
    // Waits until ready says yes, then goes on; a fail row when it takes too long.
    function when(name, seconds, ready, then) {
      var left = seconds * 4
      t.poll(5, function () {
        var yes = false
        try { yes = ready() } catch (err) { t.row(name, 'error', 'threw ' + err); end(); return true }
        if (!yes && --left > 0) return false
        if (!yes) { t.row(name, 'fail', 'nothing came of it in ' + seconds + ' seconds'); end(); return true }
        try { then() } catch (err) { t.row(name, 'error', 'threw ' + err); end() }
        return true
      })
    }
    function row(name, right, note) { t.row(name, right ? 'pass' : 'fail', note) }
    function end() { if (++ended == 4) t.fromRows() }

    row('files', ['scutch_flax', 'hackle_flax', 'comb_wool', 'scutcher', 'hackler', 'textile_drum'].every(function (n) {
      return t.server.getRecipeManager().byKey(TextileRL.parse('faetouched:' + n)).isPresent()
    }), 'the three runs and the three things to craft')

    // ---- a shaft that lies the wrong way, in a frame that turns with its front
    var askew = build('scutcher', 16, 1, PLAIN, 128)
    t.setblock(askew.x - 1, askew.y + 1, askew.z, 'create:shaft[axis=z]')
    t.after(60, function () {
      var what = says(askew)
      row('wrong way', !formed(askew) && what.indexOf('from side to side') > 0, 'with one shaft from front to back: ' + what)
      end()
    })

    // ---- A
    var scutcher = build('scutcher', 1, 1, PLAIN, 16), hackler = build('hackler', 1, 3, PLAIN, 128)
    var behind = [hackler.x, hackler.y, hackler.z + 2]
    function heap() {
      var be = t.be(behind[0], behind[1], behind[2])
      return t.blockId(behind[0], behind[1], behind[2]) == TEXTILE_MACHINES.heap ? be : null
    }
    when('too slow', 15, function () { return formed(scutcher) && formed(hackler) }, function () {
      var over = feed(scutcher, thing('retted_flax', 3, 'fine'))
      t.after(80, function () {
        var stalks = machine(scutcher).getTraitByName('stalks').storage.getStackInSlot(0), what = says(scutcher)
        row('too slow', over == 0 && Number(stalks.getCount()) == 3 && what.indexOf('too slowly') > 0, over + ' of 3 stalks refused, ' + stalks.getCount() + ' still there after 80 ticks; it says: ' + what)
        motor(scutcher.x + 2, scutcher.y + 1, scutcher.z, 128)
        when('line', 40, function () { return heap() != null && Number(heap().layers()) == 8 && says(hackler).indexOf('no room') > 0 }, line)
      })
    })
    function line() {
      var be = heap(), what = says(hackler), kinds = {}
      function lift() {
        var got = said(be.lift(Number(be.layers()) - 1, null).orElse(null))
        kinds[got] = (kinds[got] || 0) + 1
      }
      lift()
      when('heap full', 10, function () { return heap() != null && Number(heap().layers()) == 8 && says(hackler).indexOf('no room') < 0 }, function () {
        row('heap full', true, 'with eight layers behind it: ' + what + ' One taken off, and the ninth lies there')
        be = heap()
        for (var n = 0; n < 8; n++) lift()
        var all = JSON.stringify(kinds)
        row('line', kinds['1 flax_fibre fine/plain'] == 6 && kinds['1 flax_tow fine/poor'] == 3, 'three fine stalks became ' + all)
        end()
      })
    }

    // ---- B
    var better = build('scutcher', 6, 1, BRASS, 128)
    t.setblock(better.x, better.y, better.z + 2, 'minecraft:barrel')
    when('upgraded', 15, function () { return formed(better) }, function () {
      feed(better, thing('retted_flax', 1, 'poor'))
      when('upgraded', 10, function () { return feed(better, thing('retted_flax', 1, 'fine')) == 0 }, function () {
        when('upgraded', 10, function () { return barrel(better).split(', ').length == 2 }, function () {
          row('upgraded', barrel(better) == '1 scutched_flax fine/fine, 1 scutched_flax poor/fine', 'a poor and a fine stalk became ' + barrel(better))
          t.setblock(better.filler[0], better.filler[1], better.filler[2], PLAIN)
          t.after(40, function () {
            when('one plain', 15, function () { return formed(better) }, function () {
              feed(better, thing('retted_flax', 1, 'plain'))
              when('one plain', 10, function () { return barrel(better).split(', ').length == 3 }, function () {
                row('one plain', barrel(better).indexOf('1 scutched_flax plain/plain') >= 0, 'with one plain filler there is ' + barrel(better))
                byHand()
                end()
              })
            })
          })
        })
      })
    })
    function byHand() {
      var player = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory').getMinecraft(t.level)
      var Hit = Java.loadClass('net.minecraft.world.phys.BlockHitResult'), bag = player.getInventory(), pos = t.pos(better.x, better.y, better.z)
      function click(held, sneaks) {
        player.setItemInHand('main_hand', held)
        player.setShiftKeyDown(sneaks)
        var result = String(machine(better).useWithoutItem(t.level.getBlockState(pos), t.level, pos, player, new Hit(pos.getCenter(), 'north', pos, false)))
        player.setShiftKeyDown(false)
        return result + ' ' + player.getMainHandItem().getCount()
      }
      bag.clearContent()
      var dirt = click(Item.of('minecraft:dirt', 3), false), flax = click(thing('retted_flax', 3, 'fine'), false)
      bag.clearContent()
      click(Item.of('minecraft:air'), true)
      var back = 0
      for (var i = 0; i < bag.getContainerSize(); i++) if (String(bag.getItem(i).id) == 'faetouched:retted_flax') back += Number(bag.getItem(i).getCount())
      bag.clearContent()
      row('by hand', dirt == 'PASS 3' && flax.indexOf('SUCCESS') == 0 && flax.endsWith(' 0') && back == 3, 'dirt: ' + dirt + '; three stalks: ' + flax + '; a sneaking click gives back ' + back)
    }

    // ---- C, and then wool in the same machine, with a flax heap in its way first
    function wool() {
      t.setblock(comb.x, comb.y, comb.z + 2, 'faetouched:flax_heap[layers=1]')
      t.be(comb.x, comb.y, comb.z + 2).lay(thing('flax_tow', 1, 'fine'))
      feed(comb, thing('washed_wool', 1, 'fine', 'poor'))
      when('wool', 15, function () { return says(comb).indexOf('no room') > 0 }, function () {
        t.setblock(comb.x, comb.y, comb.z + 2, 'minecraft:air')
        when('wool', 10, function () { return t.blockId(comb.x, comb.y, comb.z + 2) == 'faetouched:wool_heap' && says(comb).indexOf('no room') < 0 }, function () {
          var be = t.be(comb.x, comb.y, comb.z + 2), all = []
          for (var n = Number(be.layers()) - 1; n >= 0; n--) all.push(said(be.lift(n, null).orElse(null)))
          all = all.sort().join(', ')
          row('wool', all == '1 combed_wool fine/fine, 1 combed_wool fine/fine, 1 wool_noils fine/poor', 'it waits before a flax heap; with that gone, on a heap of its own lie ' + all)
          end()
        })
      })
    }
    var comb = build('hackler', 11, 1, BRASS, 128)
    t.setblock(comb.x, comb.y, comb.z + 2, 'minecraft:barrel')
    when('kept', 15, function () { return formed(comb) }, function () {
      feed(comb, thing('scutched_flax', 1, 'plain', 'poor'))
      when('kept', 10, function () { return feed(comb, thing('scutched_flax', 1, 'fine', 'fine')) == 0 }, function () {
        when('kept', 10, function () { return barrel(comb).split(', ').length == 4 }, function () {
          row('kept', barrel(comb) == '1 flax_tow fine/poor, 1 flax_tow plain/poor, 2 flax_fibre fine/fine, 2 flax_fibre plain/poor', 'a poorly and a finely scutched stalk became ' + barrel(comb))
          wool()
        })
      })
    })
  }
}
