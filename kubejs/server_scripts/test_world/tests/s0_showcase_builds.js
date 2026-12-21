// Showcase test S0: /testworld showcase itself (B-107; prototypes/test-world/showcase.md). S1 to S8 check each station's
// mechanics on their own plots, and none of them runs the builder. This one calls the command's entry point,
// twShowcaseBuild, with nobody there (so nothing is teleported) and then reads the court back: its ground, a chest of
// station 1's inputs and a filled tank of station 2. A builder that throws leaves the court unbuilt or empty, which
// these rows catch; the reason is in the server log ("showcase build failed" or "showcase populate failed").
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['S0'] = {
  id: 'S0',
  title: 'Showcase S0: /testworld showcase builds and fills the court',
  from: 'B-107 showcase (prototypes/test-world/showcase.md)',
  timeout: 20 * 30,
  expect: 4,
  run: function (t) {
    if (typeof twShowcaseBuild != 'function') { t.done('skipped', 'the showcase script is not loaded'); return }
    if (!Platform.isLoaded('qualia') || typeof Qualia === 'undefined' || typeof Heddle === 'undefined') {
      t.done('skipped', 'Qualia or Heddle is not loaded')
      return
    }
    var server = t.server
    // The command rebuilds the court clean, so this test never runs with somebody in the world: it would take the
    // court from under them, with whatever they had made there. A headless server has nobody.
    if (server.getPlayerList().getPlayers().size() > 0) {
      t.done('skipped', 'somebody is in the world, and this test rebuilds the court: it runs on a headless server only')
      return
    }
    var said = []
    var fake = {
      source: {
        getServer: function () { return server },
        sendFailure: function (text) { said.push('refused: ' + String(text)) },
        sendSystemMessage: function (text) { said.push('said') },
        getPlayerOrException: function () { throw new Error('nobody is there on this run') }
      }
    }
    var answer = 0
    try { answer = Number(twShowcaseBuild(fake)) } catch (err) { t.row('the command runs', 'error', String(err)); t.fromRows('the court as the command leaves it, with nobody there'); return }
    if (answer != 1) { t.row('the command runs', 'fail', 'it answered ' + answer + ' (' + said.join('; ') + ')'); t.fromRows('the court as the command leaves it, with nobody there'); return }
    t.row('the command runs', 'pass', 'it answered 1 and said it is building')

    // The builder places blocks 10 ticks on, fills chests and tanks 6 ticks after that, and lets the chunks go 10
    // ticks later: read in between.
    t.after(21, function () {
      try {
        var ground = t.blockId(SC_X + 10, SC_Y - 1, SC_Z)
        if (ground == 'minecraft:stone_bricks') t.row('the ground is laid', 'pass', 'the promenade at ' + (SC_X + 10) + ' ' + (SC_Y - 1) + ' ' + SC_Z + ' is stone bricks')
        else t.row('the ground is laid', 'fail', 'the promenade block is ' + ground)
      } catch (err) { t.row('the ground is laid', 'error', String(err)) }

      try {
        var chest = t.be(SC_X + 10, SC_Y, SC_Z - 3)
        var found = 0, graded = 0
        if (chest != null) {
          for (var i = 0; i < 5; i++) {
            var s = chest.getItem(i)
            if (!s.isEmpty()) {
              found++
              if (Qualia.isStored(s, SC_P)) graded++
            }
          }
        }
        if (chest != null && found == 5 && graded == 3) t.row('station 1 has its inputs', 'pass', 'the chest holds 5 stacks, 3 of them graded ore')
        else t.row('station 1 has its inputs', 'fail', (chest == null ? 'no chest there' : 'the chest holds ' + found + ' stacks, ' + graded + ' graded (expected 5 and 3)'))
      } catch (err) { t.row('station 1 has its inputs', 'error', String(err)) }

      try {
        var tank = scReadTank(t.level, SC_POS.s2PureTank[0], SC_POS.s2PureTank[1], SC_POS.s2PureTank[2])
        var amount = Number(tank.getAmount())
        if (amount == 4000 && Qualia.isStored(tank, SC_P)) t.row('station 2 has its moonwater', 'pass', 'the pure tank holds 4000 mB with a stored purity')
        else t.row('station 2 has its moonwater', 'fail', 'the pure tank holds ' + amount + ' mB' + (amount > 0 ? ', purity stored: ' + Qualia.isStored(tank, SC_P) : ''))
      } catch (err) { t.row('station 2 has its moonwater', 'error', String(err)) }

      t.fromRows('the court as the command leaves it, with nobody there')
    })
  }
}
