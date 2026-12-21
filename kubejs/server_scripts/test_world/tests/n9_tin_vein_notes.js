// B-172 (2026-12-13): Stint 0.6.0's rising note on the pack's own tier-1 file, played by the server at each right
// answer (the author's "a successful memory left-click should ... play an escalating pitch of a sound"). Needs
// -Dstint.test=true and -Dheddle.test=true; without them every row says skipped. Helpers: module V's
// (v0a_stint_vein_common.js) and N5's (n4_tin_vein_stints.js: tinVeinPlaced, tinAnswer, tinStandBy).
//   N9 marked   a built tin vein marked by a stand-in: the memory step begins
//   N9 notes    every flash answered rightly: one note a right answer, the tier-1 file's bell, each two semitones above
//               the last from 0.7071 (read through RecallStep's test log of the notes the server played for this record:
//               logged with the play itself, once the sound event resolved; its control jar, every note at the base
//               pitch, fails this row)
// A server hears nothing: how the notes sound, and that the last one sounds too, is the author's page (docs/author-checks.md).
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_n9_forced'] = ['execute in minecraft:overworld run forceload remove 2704 0 2719 15']

TEST_WORLD_TESTS['N9'] = {
  id: 'N9', title: 'Tin veins: each right answer plays a note a step higher', from: 'the author\'s second sitting (B-172)',
  timeout: 90 * 20, expect: 2,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var RecallStep = Java.loadClass('dev.acemagex.stint.step.RecallStep')
    var unforce = stintForce(t, 'tw_n9_forced', 2704, 0, 2719, 15)
    var a = e.standIn('n9_player', '0000000001c9', 2712.5, 117, 8.5)
    t.data.cleanup = function () {
      e.endAll(a)
      t.cmd('execute in minecraft:overworld run fill 2704 100 0 2719 115 15 minecraft:air')
      if (t.data.key) RecallStep.clearNotesForTest(t.data.key)
      unforce()
    }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(2712, 108, 8))) return false
      var vein = tinVeinPlaced(t, e, 2704, 'stone', 'vein_tin', 'tin_vein')
      if (vein.length == 0) { t.row('marked', 'fail', 'no tin vein was built'); t.fromRows('tin vein notes'); return true }
      var top = vein[0]
      function rec() { return e.record(top.getX(), top.getY(), top.getZ()) }
      tinStandBy(a, top)
      e.markBlock(a, top.getX(), top.getY(), top.getZ())
      if (!rec().isPresent()) { t.row('marked', 'fail', 'no record'); t.fromRows('tin vein notes'); return true }
      var key = e.key(rec().get())
      t.data.key = key
      var members = rec().get().target().members()
      var n = Number(e.VeinTest.flashes(key, 'memory'))
      e.check('marked', function () {
        return e.state(rec().get(), 'memory') == 'PENDING' && n >= 3 ? true : 'memory ' + e.state(rec().get(), 'memory') + ', flashes ' + n
      }, 'the mark begins the memory, with 3 to 7 flashes')
      t.poll(1, function () {
        if (Number(e.VeinTest.now()) < Number(e.VeinTest.showEnd(key, 'memory'))) return false
        var why = tinAnswer(e, a, rec().get(), key, members, -1)
        t.after(5, function () {
          e.check('notes', function () {
            if (why != null) return 'answering: ' + why
            var notes = RecallStep.notesForTest(key)
            var want = []
            for (var k = 0; k < n; k++) want.push('minecraft:block.note_block.bell@' + (0.7071 * Math.pow(2, 2 * k / 12)).toFixed(3))
            var got = []
            for (var i = 0; i < notes.size(); i++) got.push(String(notes.get(i)))
            return got.join(' ') == want.join(' ') ? true : 'played ' + (got.join(' ') || 'nothing') + '; expected ' + want.join(' ')
          }, 'one note a right answer, the last answer\'s too, each two semitones above the last from 0.7071')
          t.fromRows('tin vein notes')
        })
        return true
      })
      return true
    })
  }
}
