// L3, Lode's mark of a chunk to finish (B-166; suite/lode/docs/testing.md). With --jvm-prop lode.test.failOnce=300,300
// Lode's planning of chunk 300, 300 throws once. The test generates that chunk and requires it marked; waits until the
// chunk is no longer full and 1,200 ticks more (its holder lingers in memory a while, and asked for again then the chunk
// comes back with no new load: the first form of this test did that); then loads it again, from disk, which posts the
// load event again, and requires the mark finished. Without the property the row says skipped.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['L3'] = {
  id: 'L3', title: 'Lode: a chunk whose placement threw is marked and finished when it loads again', from: 'B-166',
  timeout: 20 * 60 * 6, expect: 1,
  run: function (t) {
    var level = t.server.overworld()
    var Lode = LODE_TEST.lode()
    var cx = 300, cz = 300
    var s = { stage: 'fail' }
    function gameTime() { return Number(level.getLevelData().getGameTime()) }
    t.poll(1, function () {
      if (s.stage == 'fail') {
        if (Lode == null) { t.row('pending path', 'skipped', 'Lode is not loaded'); t.fromRows('lode pending'); return true }
        s.marked = Lode.pending(level.getChunk(cx, cz))
        s.marksBefore = Number(Lode.stats().pendingMarked())
        if (!s.marked) {
          t.row('pending path', 'skipped', 'chunk ' + cx + ', ' + cz + ' was not marked: run with --jvm-prop lode.test.failOnce=' + cx + ',' + cz)
          t.fromRows('lode pending')
          return true
        }
        s.from = gameTime()
        s.stage = 'unload'
        return false
      }
      if (s.goneAt == null) {
        if (level.getChunkSource().getChunkNow(cx, cz) != null) {
          if (gameTime() - s.from < 3600) return false
        } else {
          s.goneAt = gameTime()
          return false
        }
      } else if (gameTime() - s.goneAt < 1200) {
        return false
      }
      var gone = s.goneAt != null && level.getChunkSource().getChunkNow(cx, cz) == null
      var back = level.getChunk(cx, cz)
      var st = Lode.stats()
      t.row('pending path', gone && !Lode.pending(back) && Number(st.pendingFinished()) >= 1 ? 'pass' : 'fail',
        'marked at first: ' + s.marked + ' (' + s.marksBefore + ' marked so far); not full for 1,200 ticks: ' + gone
        + '; after loading again: marked ' + Lode.pending(back) + ', finished ' + st.pendingFinished() + ', veins ' + Lode.veinsIn(back).size())
      t.fromRows('lode pending')
      return true
    })
  }
}
