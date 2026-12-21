// Stint 0.1.0's rows that change server-wide state, so each runs alone (the runner starts every test at once): module U,
// off by default, run by naming them (B-142; suite/stint/docs/testing.md). Needs -Dstint.test=true and -Dheddle.test=true.
//   U1 a restart   a clay record, a time-gated step's deadline and a held zone carried across /stint test restart (the
//                  record file saved, read back through its own load, a new engine on it) and Stint's part of a /reload
//                  (/stint test reload: a real /reload cuts the runner off, as H2 and H10 note): the records come back
//                  whole, the deadline still a game time, the zone watched again and still failing on a change
//   U2 5,000       5,000 released records added (/stint test bulk 5000) and the record file saved, timed (/stint test
//                  save), then taken away again
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_u_forced'] = ['execute in minecraft:overworld run forceload remove 544 0 559 15']

TEST_WORLD_TESTS['U1'] = {
  id: 'U1', title: 'Stint 0.1.0: records across a restart and a reload', from: 'systems suite phase 2b, segment 3 (B-142)',
  timeout: 60 * 20, expect: 15,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = stintEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_u_forced', 544, 0, 559, 15)
    var p = e.standIn('u1_player', '0000000000e1', 546.5, 151, 6.5)   // within reach of the clay (z 4) and the target block (z 8)
    var q = e.standIn('u1_zone', '0000000000e2', 556.5, 151, 1.5)
    t.data.cleanup = function () {
      ;[p, q].forEach(function (s) { e.HeddleApi.activities().list(s).forEach(function (v) { e.HeddleApi.activities().get(s, v.kind(), v.key()).ifPresent(function (x) { x.end() }) }) })
      unforce()
    }
    var BoundingBox = Java.loadClass('net.minecraft.world.level.levelgen.structure.BoundingBox')
    var Touched = Java.loadClass('dev.acemagex.heddle.api.Touched$Box')
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(548, 150, 4))) return false
      for (var x = 544; x <= 558; x++) for (var z = 0; z <= 12; z++) { e.put(x, 148, z, e.Blocks.STONE); e.put(x, 149, z, e.Blocks.STONE); for (var y = 150; y <= 152; y++) e.put(x, y, z, e.Blocks.AIR) }
      e.put(546, 150, 4, e.Blocks.CLAY); e.put(547, 150, 4, e.Blocks.CLAY)
      e.put(546, 150, 8, e.Blocks.TARGET)
      for (var ax = 553; ax <= 557; ax++) for (var az = 3; az <= 7; az++) e.put(ax, 149, az, e.Blocks.GRASS_BLOCK)
      e.markBlock(p, 546, 150, 4)
      e.markBlock(p, 546, 150, 8)
      e.StintApi.stints().begin(q, e.id('faetouched:t_zone'), new Touched(BoundingBox.fromCorners(e.at(553, 149, 3), e.at(557, 150, 7))))
      var clay = e.record(546, 150, 4).get()
      var timed = e.record(546, 150, 8).get()
      var deadline = e.step(timed, 'wait').deadline().getAsLong()
      var richness = clay.numbers().get('richness')
      e.check('before', function () { return e.record(555, 149, 5).isPresent() && e.state(clay, 'open') == 'PENDING' ? true : 'zone ' + e.record(555, 149, 5).isPresent() },
        'three records in play before the restart: a clay blob, a time-gated step, a held zone')
      var n = e.StintMod.restartForTest()
      e.check('restart', function () {
        var c = e.record(547, 150, 4)
        var w = e.record(546, 150, 8)
        if (!c.isPresent() || !w.isPresent()) return 'clay ' + c.isPresent() + ', timed ' + w.isPresent() + ' (read back ' + n + ')'
        return e.state(c.get(), 'mark') == 'PASSED' && e.state(c.get(), 'open') == 'PENDING' && c.get().numbers().get('richness') == richness
          && e.step(w.get(), 'wait').deadline().getAsLong() == deadline && c.get().holders().isEmpty()
          ? true : 'clay ' + c.get().steps() + ' ' + c.get().numbers() + ', deadline ' + e.step(w.get(), 'wait').deadline() + ' (was ' + deadline + ')'
      }, 'after the restart stand-in the records are read back whole from any member: steps, Richness and the deadline in game time; no holder (holders are never saved)')
      t.after(5, function () {
        e.level.setBlockAndUpdate(e.at(554, 149, 4), e.Blocks.DIRT.defaultBlockState())
        t.after(30, function () {
          e.check('zone watched again', function () { return !e.record(555, 149, 5).isPresent() ? true : 'the zone is still in play' },
            'after the restart the held zone is compared and watched again: a changed ground block fails it')
          t.cmd('stint test reload')
          t.after(5, function () {
            e.check('reload', function () {
              var c = e.record(546, 150, 4)
              return c.isPresent() && e.state(c.get(), 'open') == 'PENDING' ? true : 'clay ' + c.isPresent()
            }, 'Stint\'s part of a /reload (its data read again: /stint test reload) keeps the records')
            // the time-gated step (300 ticks) resolves at the game time kept across the restart
            t.poll(5, function () {
              if (e.level.getTime() <= deadline + 5) return false
              e.check('deadline across', function () {
                var w = e.record(546, 150, 8).get()
                return String(e.step(w, 'wait').state()) == 'FAILED' ? true : 'wait ' + e.step(w, 'wait').state()
              }, 'the deadline kept across the restart resolves at its game time')
              t.fromRows('Stint 0.1.0 alone')
              return true
            })
          })
        })
      })
      return true
    })
  }
}

TEST_WORLD_TESTS['U2'] = {
  id: 'U2', title: 'Stint 0.1.0: 5,000 records saved and timed', from: 'systems suite phase 2b, segment 3 (B-142)',
  timeout: 60 * 20, expect: 10,
  run: function (t) {
    var e = stintEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var before = e.records().size()
    t.cmd('stint test bulk 5000')
    var file = e.StintMod.engine().file()
    e.check('added', function () { return e.records().size() == before + 5000 ? true : 'size ' + e.records().size() + ' (before ' + before + ')' }, '5,000 released records are in the file')
    // /stint test save writes the overworld's data storage and answers the milliseconds it took (KubeJS's class filter
    // refuses java.lang.System, so the script cannot time it itself)
    var ms = e.server.getCommands().getDispatcher().execute('stint test save', e.server.createCommandSourceStack().withSuppressedOutput())
    t.log('saved ' + e.records().size() + ' records in ' + ms + ' ms')
    e.check('saved', function () { return ms < 2000 ? true : ms + ' ms' }, 'the record file with 5,000 records is saved in under 2 seconds (' + Math.round(ms) + ' ms on this run)')
    t.cmd('stint test clear_bulk')
    e.check('cleared', function () { return e.records().size() == before ? true : 'size ' + e.records().size() }, 'the bulk records are taken away again')
    t.fromRows('Stint 0.1.0 alone')
  }
}
