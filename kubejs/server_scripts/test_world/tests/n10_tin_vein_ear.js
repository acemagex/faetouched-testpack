// The deep vein by ear, the test sequence behind /vein ear (issue 51; knowledge/gameplay/professions/vein-by-ear.md), on
// the pack's own files. Needs -Dstint.test=true and -Dheddle.test=true; without them the row says skipped. Helpers:
// v0a_stint_vein_common.js (module V's).
//   N10 live     a right-click on the same block still begins the live vein (the control)
//   N10 command  /vein ear 27 run by a stand-in: the vein stands, is marked on the test sequence, and the stand-in holds
//                four spikes and a pickaxe
//   N10 played   a tap on a flaw rings hollow and sets nothing; each spike on a flaw; the web chiselled; the slackest
//                wedge struck each time until all are home: clean in Cut, no memory quale, a raw tin a block, spikes back
//   N10 badly    the same vein with its spikes side by side, its web uncut and one wedge driven home after another: a
//                poorer Cut, and still a raw tin a block
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_n10_forced'] = ['execute in minecraft:overworld run forceload remove 2768 0 2783 15']

TEST_WORLD_TESTS['N10'] = {
  id: 'N10', title: 'Tin veins: /vein ear, the deep vein sounded, chiselled and wedged by ear', from: 'the vein by ear (issue 51)',
  timeout: 180 * 20, expect: 30,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var Built = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var Sounding = Java.loadClass('dev.acemagex.stint.step.Sounding')
    var Hand = Java.loadClass('net.minecraft.world.InteractionHand')
    var item = function (id) { return Built.ITEM.get(e.id(id)) }
    var vein = Built.BLOCK.get(e.id('faetouched:deepslate_tin_vein'))
    var unforce = stintForce(t, 'tw_n10_forced', 2768, 0, 2783, 15)
    var a = e.standIn('n10_player', '0000000010a7', 2776.5, 150, 8.5)
    var X = 2776, Y = 150, Z = 8
    var base = e.at(X, Y + 2, Z)   // the block over its head: ceil(150 + 1.8)
    var rec = function () { return e.record(X, Y + 2, Z) }
    var drop = function (r) { if (r.isPresent()) { var raw = e.StintMod.engine().file().get(r.get().identity()); if (raw.isPresent()) e.StintMod.engine().prune(raw.get()) } }
    t.data.cleanup = function () {
      e.endAll(a)
      drop(rec())
      drop(e.record(X - 6, Y, Z))
      t.cmd('execute in minecraft:overworld run fill 2763 149 0 2790 170 21 minecraft:air')
      unforce()
    }
    // a vein worked as badly as it can be: every ore is paid all the same (the settled builder's floor)
    function badly(light) {
      a.getInventory().clearContent()
      a.setPos(X + 0.5, Y, Z + 0.5)
      var source = e.server.createCommandSourceStack().withLevel(e.level).withEntity(a).withPosition(a.position())
      var size = Number(e.server.getCommands().getDispatcher().execute('vein ear 27', source))
      if (!rec().isPresent()) { t.row('badly', 'fail', 'no second vein; the command answered ' + size); t.fromRows('tin vein by ear'); return }
      var key = e.key(rec().get())
      var Face = Java.loadClass('dev.acemagex.heddle.api.Anchor$Face')
      var Down = Java.loadClass('net.minecraft.core.Direction').DOWN
      var set = 0, blows = 0
      t.poll(6, function () {
        tinStandBy(a, base)
        if (set < 3) {
          e.clickAt(a, rec().get(), e.SPIKES_SCENE, new Face(base, Down, (set++ + 0.5) / 3, 0.5), true)
          return false
        }
        a.setItemInHand(Hand.MAIN_HAND, new e.ItemStack(item('minecraft:iron_pickaxe'), 1))
        var props = rec().isPresent() ? String(e.VeinTest.props(key, 'spikes')) : ''
        var next = -1
        for (var k = 2; k >= 0; k--) if (props.indexOf('p' + k + ' ') >= 0 && props.indexOf('p' + k + ' driven') < 0) next = k
        if (next >= 0 && blows < 40) {
          tinStandBy(a, e.VeinTest.propBlock(key, 'spikes', 'p' + next))
          e.strike(a, key, 'p' + next)
          blows++
          return false
        }
        t.after(light + 80, function () {
          e.check('badly', function () {
            var rawTin = item('faetouched:raw_tin')
            var n = e.count(a, rawTin)
            var cut = 'none'
            var inv = a.getInventory()
            for (var i = 0; i < inv.getContainerSize(); i++) if (inv.getItem(i).getItem() == rawTin) cut = Number(Qualia.read(inv.getItem(i), 'faetouched:cut'))
            return n == size && !rec().isPresent() && cut < 3 ? true : n + ' raw tin of ' + size + ', cut ' + cut + ', record ' + rec().isPresent() + ' after ' + blows + ' blows; ' + props
          }, 'a vein worked badly pays one raw tin a block too, of a poorer Cut')
          t.fromRows('tin vein by ear')
        })
        return true
      })
    }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(X, Y, Z))) return false
      e.floor(2768, 0, 2783, 15)
      e.check('control: the live vein', function () {
        e.level.setBlockAndUpdate(e.at(X - 6, Y, Z), vein.defaultBlockState())
        a.setPos(X - 4.5, Y, Z + 0.5)
        e.markBlock(a, X - 6, Y, Z)
        var r = e.record(X - 6, Y, Z)
        var file = r.isPresent() ? String(r.get().targetFile()) : 'no record'
        e.endAll(a)
        drop(r)
        e.level.setBlockAndUpdate(e.at(X - 6, Y, Z), e.Blocks.AIR.defaultBlockState())
        return file == 'faetouched:vein/deepslate_tin' ? true : file
      }, 'a right-click on a deepslate tin vein begins the live target, not the test one')
      a.setPos(X + 0.5, Y, Z + 0.5)
      var size = 0
      e.check('command', function () {
        var source = e.server.createCommandSourceStack().withLevel(e.level).withEntity(a).withPosition(a.position())
        size = Number(e.server.getCommands().getDispatcher().execute('vein ear 27', source))
        var r = rec()
        if (!r.isPresent()) return 'no record; the command answered ' + size
        var ids = []
        r.get().steps().forEach(function (s) { ids.push(String(s.id())) })
        return size == 27 && r.get().target().members().size() == 27 && String(r.get().targetFile()) == 'faetouched:vein/deepslate_tin_by_ear' && ids.join(' ') == 'mark spikes chisel hammer' ? true
          : 'placed ' + size + ', members ' + r.get().target().members().size() + ', ' + r.get().targetFile() + ': ' + ids.join(' ')
      }, '/vein ear 27 places the vein over the head and marks it on the test sequence: mark, spikes, chisel, hammer')
      e.check('kit', function () {
        return e.count(a, item('faetouched:spike')) == 4 && e.count(a, item('minecraft:iron_pickaxe')) == 1 ? true
          : e.count(a, item('faetouched:spike')) + ' spikes, ' + e.count(a, item('minecraft:iron_pickaxe')) + ' pickaxes'
      }, 'the command gives four spikes and a pickaxe')
      if (!rec().isPresent()) { t.fromRows('tin vein by ear'); return true }
      var key = e.key(rec().get())
      var flaws = []
      for (var i = 0; i < 3; i++) flaws.push(e.VeinTest.ideal(key, 'spikes', i))
      if (flaws.some(function (f) { return f == null })) { t.row('flaws', 'fail', 'fewer than three hidden flaws'); t.fromRows('tin vein by ear'); return true }
      // taps by hand, then the spikes
      e.check('sounded', function () {
        tinStandBy(a, flaws[0].pos())
        e.clickAt(a, rec().get(), e.SPIKES_SCENE, flaws[0], false)
        var heard = []
        Sounding.TEST_HEARD.forEach(function (s) { if (String(s).indexOf(key + ' ') == 0) heard.push(String(s).substring(key.length + 1)) })
        return heard.length == 1 && heard[0].indexOf('stint:vein.hollow') == 0 && e.VeinTest.props(key, 'spikes').size() == 0 ? true
          : 'heard ' + heard.join(', ') + '; props ' + e.VeinTest.props(key, 'spikes')
      }, 'a left-click on a flaw rings hollow, once, and sets no spike')
      var at = 0
      t.poll(6, function () {
        if (at < 3) {
          var place = flaws[at++]
          tinStandBy(a, place.pos())
          e.clickAt(a, rec().get(), e.SPIKES_SCENE, place, true)
          return false
        }
        e.check('set', function () {
          var s = e.step(rec().get(), 'spikes')
          return e.state(rec().get(), 'spikes') == 'PASSED' && s.score().isPresent() && Math.abs(Number(s.score().getAsDouble()) - 1) < 1e-9 ? true
            : 'spikes ' + e.state(rec().get(), 'spikes') + ', ' + e.VeinTest.accuracy(key, 'spikes')
        }, 'three spikes on the three flaws score 1')
        a.setItemInHand(Hand.MAIN_HAND, new e.ItemStack(item('minecraft:iron_pickaxe'), 1))
        tinStandBy(a, base)
        var cuts = Number(e.VeinTest.chisel(a, key, 'chisel'))
        var blows = 0
        t.after(20, function () {
          t.poll(6, function () {
            var r = rec()
            var state = r.isPresent() ? e.VeinTest.state(key, 'hammer') : null
            var props = r.isPresent() ? String(e.VeinTest.props(key, 'spikes')) : ''
            var slack = -1, least = 99
            for (var k = 0; k < 3; k++) {
              if (props.indexOf('p' + k + ' driven') >= 0) continue
              var tight = state != null ? Number(state.getCompound('tight').getDouble('p' + k)) : 0
              if (tight < least) { least = tight; slack = k }
            }
            if (r.isPresent() && slack >= 0 && blows < 40) {
              tinStandBy(a, e.VeinTest.propBlock(key, 'spikes', 'p' + slack))
              e.strike(a, key, 'p' + slack)
              blows++
              return false
            }
            e.check('wedged', function () {
              var good = state != null ? state.getInt('good') : -1
              return slack < 0 && blows >= 9 && blows <= 18 && good == blows ? true : blows + ' blows, ' + good + ' good, wedge p' + slack + ' left; ' + cuts + ' cuts; ' + props
            }, 'the slackest wedge struck each time: every blow good, and all three home')
            var light = Number(JsonIO.read('kubejs/data/faetouched/stint/sequence/vein/deep_by_ear.json').finish.light_ticks)
            t.after(light + 80, function () {
              var rawTin = item('faetouched:raw_tin')
              e.check('paid', function () {
                var n = e.count(a, rawTin)
                return n == size && !rec().isPresent() ? true : n + ' raw tin of ' + size + ', record ' + rec().isPresent()
              }, 'the vein goes and pays one raw tin a block')
              e.check('clean', function () {
                var inv = a.getInventory()
                for (var i = 0; i < inv.getContainerSize(); i++) {
                  var s = inv.getItem(i)
                  if (s.getItem() != rawTin) continue
                  var cut = Number(Qualia.read(s, 'faetouched:cut'))
                  return cut == 3 && !Qualia.isStored(s, 'faetouched:vein_memory') ? true : 'cut ' + cut + ', memory stored ' + Qualia.isStored(s, 'faetouched:vein_memory')
                }
                return 'no raw tin'
              }, 'every act done well gives raw tin of the cleanest Cut, with no memory quale')
              e.check('spikes back', function () {
                var n = e.count(a, item('faetouched:spike'))
                return n == 4 ? true : n + ' of 4 spikes'
              }, 'the three spikes come back beside the one never set')
              badly(light)
            })
            return true
          })
        })
        return true
      })
      return true
    })
  }
}
