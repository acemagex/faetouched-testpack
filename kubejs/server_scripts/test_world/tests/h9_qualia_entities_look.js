// Qualia 0.4.0 on entities, for the author's eye (B-101, the play stop for segment 7; suite/qualia/docs/testing.md).
// What a script can check about an entity's values is H8's; what only eyes can judge is set up here, so the author
// builds nothing: Jade's lines on an entity (names, colours, triangles, order), and what a death does to a player's
// values, which a headless server cannot show (no player can die there).
// On its plot it places three mobs that never move, despawn or take damage, each with its name shown above it:
//   - a cow with vigour 85 (good: green, up triangle) and coat silver (labels: grey);
//   - a cow with vigour 10 (bad: red, down triangle) and coat silver and moonlit;
//   - an iron golem with toughness 7.5 (in its bad band: red, down triangle) and vigour 50 (middle: yellow, no mark);
//     a golem, not a zombie, because a hostile mob is removed at its next tick in Peaceful, PersistenceRequired or not.
// And on the player watching: vigour 60 (its file says on_death keep) and coat dusk (no on_death: cleared). After the
// author dies once (/kill) and respawns, the chat says which values the new player carries: vigour 60 kept, coat gone.
// It ends asking for the author's judgment; nothing here is a pass or a fail. Run with /testworld watch start H9.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

// After a respawn, a player H9 marked hears what Qualia kept (vigour: kept by its on_death; coat: cleared by default).
// Read a tick later: Qualia puts the kept values on the new player in the same respawn event KubeJS posts this from,
// and which of the two listeners runs first is not fixed.
PlayerEvents.respawned(function (event) {
  if (typeof Qualia === 'undefined') return
  var player = event.player
  if (!player.persistentData.getBoolean('qualia_h9')) return
  player.persistentData.remove('qualia_h9')
  event.server.scheduleInTicks(1, function () {
    var vigour = Qualia.isStored(player, 'faetouched:h8_vigour') ? Qualia.written(player, 'faetouched:h8_vigour') : 'none'
    var coat = Qualia.isStored(player, 'faetouched:h8_coat') ? Qualia.written(player, 'faetouched:h8_coat') : 'none'
    player.tell(Text.of('[H9] After your respawn you carry: vigour ' + vigour + ' (expected 60, kept), coat ' + coat + ' (expected none, cleared).').yellow())
  })
})

TEST_WORLD_TESTS['H9'] = {
  id: 'H9',
  title: 'Qualia on entities by eye: Jade\'s lines on mobs, and a player\'s values after a death',
  from: 'systems suite phase 1, segment 7 (B-101), its play stop',
  timeout: 20 * 20,
  expect: 2,
  run: function (t) {
    if (typeof Qualia === 'undefined') { t.done('skipped', 'Qualia is not installed'); return }
    var dispatcher = t.server.getCommands().getDispatcher()
    var source = t.server.createCommandSourceStack().withSuppressedOutput()
    var run = function (command) {
      try { return Number(dispatcher.execute('execute in ' + t.dim + ' run ' + command, source)) } catch (err) { return 0 }
    }
    var V = 'faetouched:h8_vigour', C = 'faetouched:h8_coat', T = 'faetouched:h8_toughness'
    // Every mob H9 places carries the tag qualia_h9; an earlier run's are killed wherever they are.
    run('kill @e[tag=qualia_h9]')
    var mobs = [
      { tag: 'qualia_h9_a', type: 'minecraft:cow', name: 'vigour 85, coat silver', x: 4, values: [[V, '85'], [C, 'silver']] },
      { tag: 'qualia_h9_b', type: 'minecraft:cow', name: 'vigour 10, coat silver and moonlit', x: 8, values: [[V, '10'], [C, '"silver,moonlit"']] },
      { tag: 'qualia_h9_c', type: 'minecraft:iron_golem', name: 'toughness 7.5, vigour 50', x: 12, values: [[T, '7.5'], [V, '50']] }
    ]
    var notes = []
    mobs.forEach(function (m) {
      var placed = run('summon ' + m.type + ' ' + (t.x + m.x + 0.5) + ' ' + t.y + ' ' + (t.z + 7.5) + ' {Tags:["qualia_h9","' + m.tag + '"],NoAI:1b,Invulnerable:1b,'
        + 'PersistenceRequired:1b,Silent:1b,CustomNameVisible:1b,CustomName:\'"' + m.name + '"\'}')
      if (placed != 1) { notes.push(m.type + ' was not summoned'); return }
      m.values.forEach(function (v) {
        if (run('qualia set entity @e[tag=' + m.tag + ',limit=1] ' + v[0] + ' ' + v[1]) < 0) notes.push(m.name + ': ' + v[0] + ' was refused')
      })
    })
    // the player watching gets two values and a mark, so the respawn line goes to them
    var players = t.server.getPlayerList().getPlayers()
    if (players.size() == 0) notes.push('no player to give values to (the death check needs one: run it in single-player)')
    for (var i = 0; i < players.size(); i++) {
      var p = players.get(i)
      Qualia.set(p, V, 60)
      Qualia.set(p, C, 'dusk')
      p.persistentData.putBoolean('qualia_h9', true)
    }
    if (notes.length) { t.done('error', 'the setup failed, so there is nothing to judge: ' + notes.join('; ')); return }
    t.judgment('Qualia on entities: look at each of the three mobs with Jade (its name above it says what it carries). Do the names, colours, triangles and order read right? Then die once (/kill) and respawn: the chat says what you carry after it. Is it vigour 60 and no coat?',
      { mobs: mobs.map(function (m) { return m.type + ': ' + m.name }), you: 'vigour 60 (on_death keep), coat dusk (no on_death: cleared at a death)' })
  }
}
