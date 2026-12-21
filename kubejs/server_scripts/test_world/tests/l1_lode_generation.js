// L1, Lode's generation test (B-166; suite/lode/docs/testing.md). Generates 48 by 48 new overworld chunks far from spawn,
// reads every tin vein block in them, groups the blocks face to face into veins (LODE_TEST, l0_lode_common.js), and
// requires: no vein under 8 or over 64 blocks; none with an open face, by Lode's cover rule written again and by a
// plainer rule that does not copy it; none touching another vein, corners included, across both kinds; the veins found
// equal to the veins Lode recorded, one for one; and about the intended number. It reports Lode's time per chunk. Veins
// with a block in the square's outer ring of chunks are left out of the counts, so a vein a feature carried across the
// edge (the control) is not cut by the square itself. Run alone: the tool waits 10 minutes for a run, and generating the
// square takes about 4 of them. L2 (after ticking) and L3 (the mark) are separate.
//
// Controls that must fail: run with today's vanilla vein features and no Lode (rows size floor, enclosed and apart
// fail), and with an overlay of the pack's vein files at cover 0 (rows enclosed fail).
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['L1'] = {
  id: 'L1', title: 'Lode: veins generated over thousands of new chunks are whole, enclosed, apart and recorded', from: 'B-166',
  timeout: 20 * 60 * 9, expect: 1,
  run: function (t) {
    var level = t.server.overworld()
    var Lode = LODE_TEST.lode()
    var side = 48, base = 400, perTick = 6
    var s = { stage: 'gen', next: 0, started: Date.now() }
    function row(name, ok, text) { t.row(name, ok ? 'pass' : 'fail', text) }

    t.poll(1, function () {
      if (s.stage == 'gen') {
        for (var n = 0; n < perTick && s.next < side * side; n++, s.next++) {
          level.getChunk(base + s.next % side, base + Math.floor(s.next / side))
          if (s.next % 256 == 0) t.log('generated ' + s.next + ' of ' + (side * side) + ' chunks')
        }
        if (s.next < side * side) return false
        s.genSeconds = (Date.now() - s.started) / 1000
        s.stage = 'scan'
        return false
      }

      var found = LODE_TEST.scan(level, base, base, side)
      var j = LODE_TEST.judge(level, found, true)
      t.log('generated ' + (side * side) + ' chunks in ' + s.genSeconds.toFixed(0) + ' s; ' + found.veins.length + ' veins, '
        + j.counted.length + ' counted (not in the outer ring); sizes ' + j.sizes.join(' '))
      row('size floor', j.small.length == 0, j.small.length + ' veins under 8' + (j.small.length ? ': ' + j.small.slice(0, 20).join(' ') : ''))
      row('size ceiling', j.large.length == 0, j.large.length + ' veins over 64' + (j.large.length ? ': ' + j.large.slice(0, 20).join(' ') : ''))
      row('enclosed', j.open.length == 0, j.open.length + ' veins with a face that is not cover by Lode\'s rule' + (j.open.length ? '; first: ' + j.open.slice(0, 5).join('; ') : ''))
      row('enclosed, plain rule', j.plain.length == 0, j.plain.length + ' veins with a face on air, fluid or a block that is not a full solid cube' + (j.plain.length ? '; first: ' + j.plain.slice(0, 5).join('; ') : ''))
      row('apart', j.touching == 0, j.touching + ' block pairs of two veins within one block of each other (corners included)')
      var inner = (side - 2) * (side - 2)
      if (Lode == null) {
        t.row('recorded', 'fail', 'Lode is not loaded: no record to compare (the control run)')
        t.row('per chunk', 'fail', 'Lode is not loaded')
        t.row('cost', 'fail', 'Lode is not loaded')
      } else {
        var recorded = 0, matched = 0, unmatched = []
        for (var ix = 1; ix < side - 1; ix++) for (var iz = 1; iz < side - 1; iz++) {
          var list = Lode.veinsIn(level.getChunk(base + ix, base + iz))
          for (var r = 0; r < list.size(); r++) {
            recorded++
            var rec = list.get(r)
            var cell = found.cells[LODE_TEST.key(rec.centre().getX(), rec.centre().getY(), rec.centre().getZ())]
            var v = cell ? found.veins[cell.vein] : null
            if (v && !v.ring && v.members.length == rec.size()) matched++
            else unmatched.push(String(rec.ore()) + ' ' + rec.size() + ' at ' + rec.centre().toShortString() + (v ? ' (found ' + v.members.length + ')' : ' (no vein there)'))
          }
        }
        row('recorded', recorded == j.counted.length && matched == recorded,
          j.counted.length + ' veins found, ' + recorded + ' recorded, ' + matched + ' matched by centre and size'
          + (unmatched.length ? '; unmatched: ' + unmatched.slice(0, 5).join('; ') : ''))
        // The intended number: tin 1 chunk in 6, deepslate tin 1 in 8, one vein each (the pack's files). The first bound,
        // 75% to 115%, was set before the first run (B-166); that run placed 52%, and the author kept the settings
        // ("We'll keep today's settings for the time.", 2026-12-13). So the row now guards against the generator
        // breaking, 40% to 115% (below the 52% measured), and reports the share against the intended number, which is not
        // met (suite/lode/README.md, "The cost and the rarity").
        var intended = inner * (1 / 6 + 1 / 8)
        var share = j.counted.length / intended
        row('per chunk', share >= 0.40 && share <= 1.15,
          j.counted.length + ' veins in ' + inner + ' chunks: ' + (j.counted.length / inner).toFixed(3) + ' a chunk against ' + (intended / inner).toFixed(3)
          + ' intended (' + (share * 100).toFixed(1) + '%; tin ' + j.counted.filter(function (x) { return x.kind == 'tin' }).length
          + ', deepslate ' + j.counted.filter(function (x) { return x.kind == 'deepslate' }).length + ')')
        var st = Lode.stats()
        row('cost', st.recheckFailures() == 0 && st.writeFailures() == 0 && st.gaveUp() == 0,
          'Lode planned ' + st.chunks() + ' chunks: mean ' + Number(st.meanMicrosPerChunk()).toFixed(1) + ' us, largest '
          + (Number(st.maxNanos()) / 1000).toFixed(1) + ' us a chunk; ' + st.veins() + ' veins placed, ' + st.failedSearches()
          + ' failed searches, recheck failures ' + st.recheckFailures() + ', write failures ' + st.writeFailures()
          + ', pending marked ' + st.pendingMarked() + ', given up ' + st.gaveUp() + '; generation took ' + s.genSeconds.toFixed(0) + ' s')
      }
      t.fromRows('lode generation')
      return true
    })
  }
}
