// The stone vein by ear, the test sequence behind /vein ear tin (issue 51; knowledge/gameplay/professions/vein-by-ear.md),
// on the pack's own files. Needs -Dstint.test=true and -Dheddle.test=true; without them the row says skipped. Helpers:
// v0a_stint_vein_common.js (module V's), tinStandBy in n4_tin_vein_stints.js.
//   N11 command  /vein ear tin 12 run by a stand-in: the vein stands and is marked on the test sequence
//   N11 tapless  a right-click before any tap breaks nothing
//   N11 hollow   a tap on the flaw rings hollow, and breaks nothing
//   N11 struck   the blow there pays one raw tin a block, clean in Cut
//   N11 badly    a second vein struck as far from its flaw as it can be: rough in Cut, and still one raw tin a block
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_n11_forced'] = ['execute in minecraft:overworld run forceload remove 2832 0 2847 15']

TEST_WORLD_TESTS['N11'] = {
  id: 'N11', title: 'Tin veins: /vein ear tin, the stone vein sounded and struck once', from: 'the vein by ear (issue 51)',
  timeout: 60 * 20, expect: 8,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var Built = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var Sounding = Java.loadClass('dev.acemagex.stint.step.Sounding')
    var SoundPicks = Java.loadClass('dev.acemagex.stint.step.SoundPicks')
    var Face = Java.loadClass('dev.acemagex.heddle.api.Anchor$Face')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var rawTin = Built.ITEM.get(e.id('faetouched:raw_tin'))
    var unforce = stintForce(t, 'tw_n11_forced', 2832, 0, 2847, 15)
    var a = e.standIn('n11_player', '0000000011a7', 2840.5, 150, 8.5)
    var X = 2840, Y = 150, Z = 8
    var rec = function () { return e.record(X, Y + 2, Z) }
    t.data.cleanup = function () {
      e.endAll(a)
      var r = rec()
      if (r.isPresent()) { var raw = e.StintMod.engine().file().get(r.get().identity()); if (raw.isPresent()) e.StintMod.engine().prune(raw.get()) }
      t.cmd('execute in minecraft:overworld run fill 2827 149 0 2854 170 21 minecraft:air')
      unforce()
    }
    var size = 0
    var begin = function () {
      a.getInventory().clearContent()
      a.setPos(X + 0.5, Y, Z + 0.5)
      size = Number(e.server.getCommands().getDispatcher().execute('vein ear tin 12', e.server.createCommandSourceStack().withLevel(e.level).withEntity(a).withPosition(a.position())))
      return rec().isPresent() ? e.key(rec().get()) : null
    }
    var paid = function (cut) {
      var inv = a.getInventory()
      for (var i = 0; i < inv.getContainerSize(); i++) {
        if (inv.getItem(i).getItem() != rawTin) continue
        var got = Number(Qualia.read(inv.getItem(i), 'faetouched:cut'))
        var n = e.count(a, rawTin)
        return n == size && got == cut && !rec().isPresent() ? true : n + ' raw tin of ' + size + ', cut ' + got + ', record ' + rec().isPresent()
      }
      return 'no raw tin; record ' + rec().isPresent()
    }
    var click = function (at, blow) { tinStandBy(a, at.pos()); return e.clickAt(a, rec().get(), SoundPicks.SCENE, at, blow) }

    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(X, Y, Z))) return false
      e.floor(2832, 0, 2847, 15)
      var key = begin()
      e.check('command', function () {
        if (key == null) return 'no record; the command answered ' + size
        var ids = []
        rec().get().steps().forEach(function (s) { ids.push(String(s.id())) })
        return size == 12 && String(rec().get().targetFile()) == 'faetouched:vein/tin_by_ear' && ids.join(' ') == 'mark sound' ? true : size + ' blocks, ' + rec().get().targetFile() + ': ' + ids.join(' ')
      }, '/vein ear tin 12 places the vein over the head and marks it on the test sequence: mark, sound')
      var flaw = key == null ? null : e.VeinTest.flaw(key, 'sound')
      if (flaw == null) { t.row('flaw', 'fail', 'no hidden flaw'); t.fromRows('stone vein by ear'); return true }
      e.check('tapless', function () {
        click(flaw, true)
        return rec().isPresent() && e.count(a, rawTin) == 0 ? true : 'the vein went'
      }, 'a right-click before any tap breaks nothing')
      e.check('hollow', function () {
        click(flaw, false)
        var heard = []
        Sounding.TEST_HEARD.forEach(function (s) { if (String(s).indexOf(key + ' ') == 0) heard.push(String(s).substring(key.length + 1)) })
        return heard.length == 1 && heard[0].indexOf('stint:vein.hollow') == 0 && rec().isPresent() ? true : 'heard ' + heard.join(', ')
      }, 'a left-click on the flaw rings hollow, and breaks nothing')
      if (rec().isPresent()) click(flaw, true)
      t.after(20, function () {
        e.check('struck', function () { return paid(3) }, 'the blow on the flaw pays one raw tin a block, of the cleanest Cut')
        var key2 = begin()
        var flaw2 = key2 == null ? null : e.VeinTest.flaw(key2, 'sound')
        if (flaw2 == null) { t.row('badly', 'fail', 'no second vein; the command answered ' + size); t.fromRows('stone vein by ear'); return }
        // the open face whose middle is farthest from the flaw
        var far = null, most = -1
        rec().get().target().members().forEach(function (m) {
          Direction.values().forEach(function (d) {
            if (!e.level.getBlockState(m.relative(d)).isAir()) return
            var f = new Face(m, d, 0.5, 0.5)
            var off = Number(f.world().distanceTo(flaw2.world())) // kubejs-lint-ignore distanceTo: a Vec3, not an entity
            if (off > most) { most = off; far = f }
          })
        })
        click(far, false)
        click(far, true)
        t.after(20, function () {
          e.check('badly', function () { return most > 1 ? paid(1) : 'no face more than a block from the flaw' }, 'the blow far from the flaw pays one raw tin a block too, rough in Cut')
          t.fromRows('stone vein by ear')
        })
      })
      return true
    })
  }
}
