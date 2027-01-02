// Linen laid out to bleach (knowledge/gameplay/textiles.md; data/faetouched/handandhearth/process/bleaching_linen.json).
// The cloud is set in the same tick as the time passes, so that it can't rise away; the clicks are Hand and Hearth's own rows.
//   files     the station and its process are loaded, and linen is raw until something bleaches it
//   white     glimmermist over it, open sky and daylight: white after 480 ticks, and as fine as it was laid down
//   a heap    eight take eight times as long, each of them, so that a cloth costs the same mist alone or in a heap
//   no mist   without the gas it stays raw
//   roof      nor under a stone; clear glass lets it go on
//   by parts  what is lifted half done goes on from there, and layers count each for itself
//   night     by night it stays raw
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['TX2'] = {
  id: 'TX2', title: 'Linen bleaches under glimmermist', from: 'textiles', where: 'lab', timeout: 60 * 20, expect: 10,
  run: function (t) {
    if (!Platform.isLoaded('handandhearth')) { t.done('skipped', 'Hand and Hearth is not installed'); return }
    var Data = Java.loadClass('dev.acemagex.handandhearth.data.HearthData')
    var RL = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var X = t.x, Y = t.y, Z = t.z
    var GRADE = 'faetouched:textile_grade', QUALITY = 'faetouched:textile_quality', GRAIN = 'faetouched:textile_grain', COLOUR = 'faetouched:textile_colour'
    var before = Number(t.level.getDayTime())

    function check(name, says, fn) {
      var wrong = []
      try { fn(function (ok, what) { if (!ok) wrong.push(what) }) } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.row(name, wrong.length ? 'fail' : 'pass', says + (wrong.length ? ' (' + wrong.join('; ') + ')' : ''))
    }
    // Grade, quality, thread and colour as their places on their scales: a fine piece laid down raw is "3331".
    function said(stack) {
      if (stack == null || stack.isEmpty()) return 'nothing'
      return [GRADE, QUALITY, GRAIN, COLOUR].map(function (q) { return Number(Qualia.read(stack, q)) }).join('')
    }
    function linen(level, grain) {
      var stack = Item.of('faetouched:linen')
      Qualia.set(stack, GRADE, level)
      Qualia.set(stack, QUALITY, level)
      Qualia.set(stack, GRAIN, grain)
      return stack
    }
    function cloth(x) {
      t.setblock(X + x, Y, Z + 2, 'minecraft:air')
      t.setblock(X + x, Y, Z + 2, 'faetouched:linen_laid_out[layers=1]')
      var be = t.be(X + x, Y, Z + 2)
      if (be == null) throw new Error('no cloth lies there')
      return be
    }
    function lay(be, stack) {
      if (!be.takes(stack)) throw new Error('it does not take ' + said(stack))
      be.lay(stack)
      return be
    }
    function laid(x) { return lay(cloth(x), linen('fine', 'fine')) }
    function stage(be, slot) { return be.work(slot).isPresent() ? String(be.work(slot).get().stage()) : 'free' }
    // So many ticks with the gas over it, or without; what the lowest layer stands at then. A station reads its
    // surroundings once a tick, and has done so as the cloth was laid: one tick more, and it sees the cloud.
    function pass(be, x, ticks, gas) {
      t.setblock(X + x, Y + 1, Z + 2, gas ? 'faetouched:glimmermist_cloud' : 'minecraft:air')
      be.older(1)
      be.look()
      be.older(ticks)
      be.look()
      t.setblock(X + x, Y + 1, Z + 2, 'minecraft:air')
      return stage(be, 0)
    }

    check('files', 'the station and its process are there, and linen is raw', function (ok) {
      var there = Data.server().definitions()
      ok(there.stations().containsKey(RL.fromNamespaceAndPath('faetouched', 'linen_laid_out')), 'no station')
      ok(there.processes().containsKey(RL.fromNamespaceAndPath('faetouched', 'bleaching_linen')), 'no process')
      ok(said(linen('fine', 'fine')) == '3331', 'fine linen reads ' + said(linen('fine', 'fine')))
    })

    t.cmd('time set 6000')
    t.setblock(X + 5, Y + 3, Z + 2, 'minecraft:stone')
    t.setblock(X + 8, Y + 3, Z + 2, 'minecraft:glass')
    // the light under the two roofs is worked out some ticks after they are set
    t.after(20, function () {
      check('white', 'white, and as fine as it was', function (ok) {
        var be = laid(2), at = pass(be, 2, 450, true)
        ok(at == 'raw', 'it is ' + at + ' too early')
        at = pass(be, 2, 40, true)
        var got = said(be.lift(0, null).orElse(null))
        ok(at == 'white' && got == '3332', 'it stands at ' + at + ' and gives ' + got)
      })
      check('a heap', 'eight take eight times as long as one', function (ok) {
        var be = laid(2)
        for (var i = 1; i < 8; i++) lay(be, linen('plain', 'plain'))
        var early = pass(be, 2, 3800, true), all = 0
        pass(be, 2, 60, true)
        for (var k = 0; k < 8; k++) if (stage(be, k) == 'white') all++
        ok(early == 'raw' && all == 8, 'after 3,800 ticks it is ' + early + ', after 60 more ' + all + ' are white')
      })
      check('no mist', 'without the gas it stays raw', function (ok) {
        var at = pass(laid(2), 2, 12000, false)
        ok(at == 'raw', 'it is ' + at)
      })
      check('roof', 'raw under stone, white under clear glass', function (ok) {
        var stone = pass(laid(5), 5, 12000, true), glass = pass(laid(8), 8, 12000, true)
        ok(stone == 'raw' && glass == 'white', 'under stone ' + stone + ', under glass ' + glass)
      })
      check('by parts', 'half done goes on, and layers count for themselves', function (ok) {
        var be = laid(2)
        pass(be, 2, 300, true)
        lay(be, linen('poor', 'coarse'))
        pass(be, 2, 400, true)
        ok(stage(be, 0) == 'white' && stage(be, 1) == 'raw', 'the first is ' + stage(be, 0) + ', the later one ' + stage(be, 1))
        var piece = be.lift(1, null).orElse(null), again = lay(cloth(2), piece)
        var at = pass(again, 2, 250, true)
        ok(at == 'raw', 'the piece is ' + at + ' too early')
        at = pass(again, 2, 60, true)
        var got = said(again.lift(0, null).orElse(null))
        ok(at == 'white' && got == '1112', 'the piece stands at ' + at + ' and gives ' + got)
      })
      t.cmd('time set 18000')
      check('night', 'by night it stays raw', function (ok) {
        var at = pass(laid(2), 2, 6100, true)
        ok(at == 'raw', 'it is ' + at)
      })
      t.cmd('time set ' + before)
      t.fromRows('')
    })
  }
}
