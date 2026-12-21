// Qualia 0.6.0's look, for the author's eye (B-102, the play stop for segment 8b; suite/qualia/docs/api-sketch-0.6.md
// section 14, testing.md "H11"). Everything a look file does happens on a client, which a headless server has not got, so
// it is all judged here; H11 builds it, the author builds nothing, and it ends asking for the author's judgment.
// On its plot it places mobs that never move, despawn or take damage (no AI, persistent, invulnerable, silent), each under
// a floating label naming what to look for. No mob gets a custom name: a named mob keeps its name over a look file's.
//   front row (nearest the watcher), cows:
//     1  coat silver                 the true tint, magenta (#E040C0, overt to judge by: the author found the first
//                                    silver, #C8CCD8, too subtle, 2026-12-03), no film; "Silver Cow" above it while looked at
//     2  coat moonlit                the overlay, emissive: the placeholder stripe sheet over its body, shining at night
//     3  vigour 96, behind a wall    the client glow, gold, seen through the wall; sparkles every two seconds
//     4  shine 96                    the server's glowing effect (an effect file): white
//     5  shine 96 and vigour 96      both: the look file's gold wins over the server's white
//   back row, other mods' mobs (each only when its mod is loaded):
//     6  alexsmobs:bison, coat silver and moonlit    tint and overlay on Alex's Mobs
//     7  alexsmobs:kangaroo, coat silver             tinted by its texture (0.7.0), though its model drops the colour
//     7b alexsmobs:tiger, coat silver                tinted by its texture, though its renderer skips the wrapped call
//        (0.7.0 replaced the wash with a multiplied copy of the texture: api-sketch-0.7.md; row 6 reads as stripes over a
//        tinted body)
//     8  mowziesmobs:sculptor, coat silver,          GeckoLib: no tint, but the gold outline and sparkles; its green
//        vigour 96                                   boss bar shows while it is in sight (Mowzie's own, has_boss_bar)
//     9  kubejs:smoke_flyer, coat silver, vigour 96  EntityJS: its startup script picks vanilla's iron block texture by
//                                                    the read-only Qualia; the outline and sparkles reach it too
//   middle row, the tint modes side by side, one colour (#3A7BD5) and 190 degrees (api-sketch-0.6.md section 18 g):
//     10 cow, mode multiply                 darkened and blued: white patches mid blue, browns near black
//     11 cow, mode colourise                a blue cow with its shading kept: pale blue where it was white
//     12 cow, mode hue_shift                a grey-blue cow whose white patches stay white
//     13 alexsmobs:kangaroo, colourise      blue, though its model drops the colour
//     14 alexsmobs:tiger, colourise         blue, though the tint's wrap never runs on a tiger
//   and behind it:
//     15 kubejs:smoke_flyer, mode colourise its own texture colourised by its script's Qualia.recoloured (row 9 keeps
//                                           the iron block)
// The player watching gets: two iron ingots at purity 95 and 10 (a model by value); a golden sword under H10's formula
// file with edge 50 and temper 100, and a plain one (the bonus line in the tooltip, and the plain green line at 0); an
// iron sword with edge 100 under H10's sword file; and life 100 (on_death keep: +10 maximum health and regeneration with
// no milk cure, from effect/h11_life.json). After a death and respawn the chat says what the player carries.
// Peaceful (the test world's difficulty): none of these mobs leaves, read in the installed jars. Mowzie's GeckoLib mobs
// may: the bluff discards itself, the umvuthana and Umvuthi check for Peaceful too, the elokosa despawns; the sculptor
// does neither. The vigour look file is split by mod, so a missing mod refuses only its own file, never the cows'.
// Run with /testworld watch start H11.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

// After a respawn, a player H11 marked hears what Qualia kept and what the respawn left: read a tick later, since Qualia
// restores kept values and their effects in the same respawn event KubeJS posts this from (as H9's handler).
PlayerEvents.respawned(function (event) {
  if (typeof Qualia === 'undefined') return
  var player = event.player
  if (!player.persistentData.getBoolean('qualia_h11')) return
  event.server.scheduleInTicks(2, function () {
    var life = Qualia.isStored(player, 'faetouched:h11_life') ? Qualia.written(player, 'faetouched:h11_life') : 'none'
    var clear = Qualia.isStored(player, 'faetouched:h11_life_clear') ? Qualia.written(player, 'faetouched:h11_life_clear') : 'none'
    player.tell(Text.of('[H11] After your respawn: health ' + player.getHealth() + ' of ' + player.getMaxHealth()
      + ' (expected 30 of 30 with life kept), life ' + life + ' (expected 100, kept), life_clear ' + clear + ' (expected none, cleared).').yellow())
  })
})

TEST_WORLD_TESTS['H11'] = {
  id: 'H11',
  title: 'Qualia 0.6.0\'s look by eye: tints, overlays, glows, particles, names, items by model, and a player\'s respawn',
  from: 'systems suite phase 1, segment 8b (B-102), its play stop',
  timeout: 20 * 20,
  expect: 2,
  run: function (t) {
    if (typeof Qualia === 'undefined') { t.done('skipped', 'Qualia is not installed'); return }
    var dispatcher = t.server.getCommands().getDispatcher()
    var source = t.server.createCommandSourceStack().withSuppressedOutput()
    var run = function (command) {
      try { return Number(dispatcher.execute('execute in ' + t.dim + ' run ' + command, source)) } catch (err) { return 0 }
    }
    var C = 'faetouched:h11_coat', V = 'faetouched:h11_vigour', S = 'faetouched:h11_shine', M = 'faetouched:h11_mode'
    var am = Platform.isLoaded('alexsmobs'), mm = Platform.isLoaded('mowziesmobs'), ejs = Platform.isLoaded('entityjs')
    // Every mob and label H11 places carries the tag qualia_h11; an earlier run's are killed wherever they are.
    run('kill @e[tag=qualia_h11]')
    var front = t.z + 10, middle = t.z + 7, back = t.z + 4, behind = t.z + 1
    var mobs = [
      { n: '1', type: 'minecraft:cow', x: 2, z: front, values: [[C, 'silver']], label: '1 silver (tint magenta): no film; name when looked at' },
      { n: '2', type: 'minecraft:cow', x: 5, z: front, values: [[C, 'moonlit']], label: '2 moonlit: overlay, shines at night' },
      { n: '3', type: 'minecraft:cow', x: 8, z: front, values: [[V, '96']], label: '3 vigour 96: gold outline through the wall, sparkles' },
      { n: '4', type: 'minecraft:cow', x: 11, z: front, values: [[S, '96']], label: '4 shine 96: white outline (server)' },
      { n: '5', type: 'minecraft:cow', x: 14, z: front, values: [[S, '96'], [V, '96']], label: '5 both: gold wins over white' }
    ]
    if (am) {
      mobs.push({ n: '6', type: 'alexsmobs:bison', x: 2, z: back, values: [[C, '"silver,moonlit"']], label: '6 bison silver (magenta) and moonlit: stripes over a tinted body' })
      mobs.push({ n: '7', type: 'alexsmobs:kangaroo', x: 5, z: back, values: [[C, 'silver']], label: '7 kangaroo silver (magenta): tinted by its texture' })
      mobs.push({ n: '7b', type: 'alexsmobs:tiger', x: 8, z: back, values: [[C, 'silver']], label: '7b tiger silver (magenta): tinted by its texture' })
    }
    if (mm) mobs.push({ n: '8', type: 'mowziesmobs:sculptor', x: 11, z: back, values: [[C, 'silver'], [V, '96']], label: '8 sculptor (GeckoLib): no tint; outline, sparkles' })
    if (am && ejs) mobs.push({ n: '9', type: 'kubejs:smoke_flyer', x: 14, z: back, values: [[C, 'silver'], [V, '96']], label: '9 smoke flyer: iron block texture; outline, sparkles' })
    // the tint modes, one colour: multiply, colourise, hue_shift (section 18 g)
    mobs.push({ n: '10', type: 'minecraft:cow', x: 1, z: middle, values: [[M, 'multiply']], label: '10 multiply #3A7BD5: darker, white patches blue' })
    mobs.push({ n: '11', type: 'minecraft:cow', x: 4, z: middle, values: [[M, 'colourise']], label: '11 colourise #3A7BD5: blue, shading kept' })
    mobs.push({ n: '12', type: 'minecraft:cow', x: 7, z: middle, values: [[M, 'hue_shift']], label: '12 hue_shift 190: grey-blue, white stays white' })
    if (am) {
      mobs.push({ n: '13', type: 'alexsmobs:kangaroo', x: 10, z: middle, values: [[M, 'colourise']], label: '13 kangaroo colourise: blue' })
      mobs.push({ n: '14', type: 'alexsmobs:tiger', x: 13, z: middle, values: [[M, 'colourise']], label: '14 tiger colourise: blue' })
    }
    if (am && ejs) mobs.push({ n: '15', type: 'kubejs:smoke_flyer', x: 7, z: behind, values: [[M, 'colourise']], label: '15 smoke flyer: its own texture, colourised' })
    var missing = []
    if (!am) missing.push('Alex\'s Mobs (rows 6, 7, 7b, 9, 13, 14, 15)')
    if (!mm) missing.push('Mowzie\'s Mobs (row 8)')
    if (am && !ejs) missing.push('EntityJS (rows 9 and 15)')

    var notes = []
    // the wall in front of cow 3, between it and the watcher (who stands at the plot's south edge)
    if (run('fill ' + (t.x + 7) + ' ' + t.y + ' ' + (front + 2) + ' ' + (t.x + 9) + ' ' + (t.y + 2) + ' ' + (front + 2) + ' minecraft:stone_bricks') <= 0) notes.push('the wall was not built')
    mobs.forEach(function (m) {
      var tag = 'qualia_h11_' + m.n
      var placed = run('summon ' + m.type + ' ' + (t.x + m.x + 0.5) + ' ' + t.y + ' ' + (m.z + 0.5) + ' {Tags:["qualia_h11","' + tag + '"],NoAI:1b,Invulnerable:1b,'
        + 'PersistenceRequired:1b,Silent:1b,NoGravity:1b}')
      if (placed != 1) { notes.push(m.type + ' was not summoned'); return }
      m.values.forEach(function (v) {
        if (run('qualia set entity @e[tag=' + tag + ',limit=1] ' + v[0] + ' ' + v[1]) < 0) notes.push(m.n + ': ' + v[0] + ' was refused')
      })
      run('summon text_display ' + (t.x + m.x + 0.5) + ' ' + (t.y + 3.4) + ' ' + (m.z + 0.5) + ' {billboard:"center",Tags:["qualia_h11"],text:\'"' + m.label + '"\'}')
    })

    // the player watching: the items and the respawn check
    var players = t.server.getPlayerList().getPlayers()
    if (players.size() == 0) notes.push('no player to give the items and the respawn check to (run it in single-player)')
    var P = 'faetouched:h11_purity', E = 'faetouched:h10_edge', T = 'faetouched:h10_temper'
    for (var i = 0; i < players.size(); i++) {
      var p = players.get(i)
      try {
        p.give(Qualia.set(Item.of('minecraft:iron_ingot'), P, 95))
        p.give(Qualia.set(Item.of('minecraft:iron_ingot'), P, 10))
        p.give(Qualia.set(Qualia.set(Item.of('minecraft:golden_sword'), E, 50), T, 100))
        p.give(Item.of('minecraft:golden_sword'))
        p.give(Qualia.set(Item.of('minecraft:iron_sword'), E, 100))
        Qualia.set(p, 'faetouched:h11_life', 100)
        p.persistentData.putBoolean('qualia_h11', true)
      } catch (err) { notes.push('the player could not be given the items or values: ' + err) }
    }
    if (notes.length) { t.done('error', 'the setup failed, so there is nothing to judge: ' + notes.join('; ')); return }
    t.judgment('Qualia\'s look: walk the plot by day and at night, and with a shader pack if one is installed; run /qualia look status, and /qualia look at on cow 1, the kangaroo, the tiger and the sculptor; compare the tint modes on rows 10 to 15 (do the three cows read as multiply, colourise and hue shift should?); try recolour = false and look = false in config/qualia-client.toml; leave the world and come back; hover the items; then die once and respawn (the steps are in the results file and in suite/qualia/docs/testing.md, H11). Does every row and step read right, and does anything look wrong?',
      {
        mobs: mobs.map(function (m) { return m.label + ' (' + m.type + ')' }),
        missing: missing.length ? missing.join('; ') + ': not loaded, so those rows were left out' : 'none',
        items: 'iron ingot purity 95 (the placeholder fine ingot) and 10 (vanilla\'s); golden sword with edge 50 and temper 100 (a gold bonus line in the tooltip) and a plain one (the plain green line); iron sword with edge 100 (its bonus line)',
        you: 'life 100 (on_death keep): five more hearts, filled, and regeneration with no timer; milk leaves it on. After /kill and respawn: every heart full at the raised maximum, regeneration back, and a chat line from H11',
        steps: [
          '1. by day and at night (/time set night), and again with a shader pack: does each row look as its label says?',
          '2. /qualia look status: three mixins applied, every mechanism drawn. /qualia look at on cow 1, the kangaroo and the tiger: each texture: multiply #E040C0, recoloured (qualia:recoloured/multiply/e040c0/...), the tint not needed: the texture was recoloured (on the tiger: the wrap did not run); the sculptor: not reached, not a LivingEntityRenderer',
          '2b. the tint modes (middle row): do cows 10, 11 and 12 read as multiply, colourise and hue shift should, and is colourise what you meant by colourising? /qualia look at on 10 (multiply #3A7BD5, recoloured), 11 and 12 (texture: recoloured, with its qualia:recoloured/... location), 13 and 14 (recoloured); /qualia look status: the line recoloured textures held now gives a handful, and no recolour failed line appears',
          '2c. set recolour = false, save: within a second every tint goes by the colour route: cows 1 and 10 and the bison stay tinted (their models pass the colour), the kangaroo (7) and the tiger (7b) go plain (the model drops the colour; the renderer skips the wrapped call), rows 11 and 12 show their stand-ins in #3A7BD5, rows 13 and 14 go plain, row 15 goes back to its own texture. Set recolour = true again',
          '2d. /qualia look status: note the lines recoloured textures held now and recoloured textures released since the game started; leave the world and come back, /qualia look status again: the released line has grown by at least the held number noted (the cache is released on leaving)',
          '3. set look = false, save: within a second every look goes; cow 4 keeps its white outline, cow 5 turns from gold to white, the fine ingot turns plain, flyer 9 keeps its iron texture (its own script), flyer 15 goes back to its own texture (Qualia.recoloured is a look). Set look = true again',
          '4. hover the items: the ingots, the two golden swords, the iron sword',
          '5. drink milk (regeneration stays), then /kill and respawn: read H11\'s chat line. Optional: /qualia set entity @s faetouched:h11_life_clear 100, then /kill: after the respawn life_clear is gone and its +10 with it',
          '6. any seams, flicker, a mob drawn oddly, or a frame-rate drop near the plot? (A mob whose model drops the colour, or whose renderer skips the wrapped call, may be plain for a frame or three when it first comes into sight, until its texture is made: acceptable, as answered for the author by the plan session, 2026-12-03)'
        ]
      })
  }
}
