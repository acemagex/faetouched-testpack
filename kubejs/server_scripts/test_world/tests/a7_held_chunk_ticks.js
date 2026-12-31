// Spike A7 (knowledge/archive/proposals/systems-suite-spike.md; prototypes/suite-spike/README.md): does a chunk held by
// Create: Power Loader's chunk loader get random ticks with nobody near? And does the gas engine keep moving steam
// there?
//
// Two patches of freshly sown wheat on stone floors at Y 64, 1032 blocks either side of spawn (beyond any view or
// simulation distance, so a player at spawn loads neither): one beside an andesite chunk loader turned by a
// creative motor, the other a control with nothing. Day is held; steam is released in the loader's chunk. The script
// also samples, every second, whether each patch's chunk is loaded and whether a player is near either, which the
// hand-run check cannot.
//
// Shortened by rule 3 (fewest steps, least time; the author, 2026-12-01), from a fixed three minutes to about half a
// minute, keeping what makes it trustworthy:
//   - crop growth at 1000, not the checklist's 100: the control's chunk is unloaded, so it gets no random ticks at any
//     speed, while the loader's patch grows ten times as fast (fully in some 15 s instead of two minutes or more);
//   - the steam released at Y 316, three blocks under the overworld's top cell (Y 319), where a rising gas loses a
//     layer per update (systems/gases.md, Ceilings), instead of at the wheat: gas that moves is gone within seconds,
//     gas that stands still stays there, which is the same reading the checklist makes;
//   - ending as soon as at least 10 samples are in, the loader's patch has grown (mean age 6 or more) and the steam
//     reading is in; with a ceiling of one minute for the case where nothing grows or the steam stays.
// Kept as they were: the per-second samples of both chunks and of players near, the wait for the control's chunk to
// unload before anything grows, the judge's readings, and putting the game rules back however the test ends.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES

var TW_A7_RULES_KEY = 'faetouched_testworld_a7_rules'
// What A7 changes, put back by its cleanup however it ends, or at the next load if it was cut off (runner.js).
var TW_A7_RESTORE = [
  'gamerule randomTickSpeed 3', 'gamerule doDaylightCycle true',
  'execute in minecraft:overworld run forceload remove 1032 8', 'execute in minecraft:overworld run forceload remove -1032 8'
]
TEST_WORLD_RESTORES[TW_A7_RULES_KEY] = TW_A7_RESTORE

var TW_A7_SPEED = 1000             // crop growth while it runs (the checklist's 100, ten times over: see above)
var TW_A7_CEILING = 20 * 60        // the most ticks of growth before the test ends anyway
var TW_A7_MIN_SAMPLES = 10         // one-second samples needed before the test may end early
var TW_A7_Y = 64                   // the wheat's height
var TW_A7_STEAM_Y = 313            // /effluvia put places its gas 3 blocks above the position: the steam starts at Y 316
var TW_A7_TOP = 319                // the overworld's highest block, where steam loses its layers
var TW_A7_NEAR = 256               // a player this close to a patch spoils the run

function twA7Patch(t, cx, y, cz) {
  // A 3x3 of farmland round one water block, wheat at age 0 on the eight farmland blocks, on a stone floor: the patch
  // stands in the air at Y 64 in any test world (void, or an older flat one whose ground is far below).
  for (var dx = -1; dx <= 1; dx++) {
    for (var dz = -1; dz <= 1; dz++) {
      var px = cx + dx, pz = cz + dz
      t.setblock(px, y - 2, pz, 'minecraft:stone')
      t.setblock(px, y + 1, pz, 'minecraft:air')
      if (dx == 0 && dz == 0) { t.setblock(px, y - 1, pz, 'minecraft:water'); t.setblock(px, y, pz, 'minecraft:air'); continue }
      t.setblock(px, y - 1, pz, 'minecraft:farmland[moisture=7]')
      t.setblock(px, y, pz, 'minecraft:wheat[age=0]')
    }
  }
}

function twA7Ages(t, cx, y, cz) {
  var ages = []
  for (var dx = -1; dx <= 1; dx++) {
    for (var dz = -1; dz <= 1; dz++) {
      if (dx == 0 && dz == 0) continue
      var s = String(t.state(cx + dx, y, cz + dz))
      var m = s.match(/age=(\d)/)
      ages.push(m ? Number(m[1]) : -1)
    }
  }
  return ages
}

function twA7Mean(list) { var s = 0; list.forEach(function (a) { s += a }); return list.length ? s / list.length : 0 }

TEST_WORLD_TESTS['A7'] = {
  id: 'A7',
  title: 'Does a held chunk still get random ticks?',
  from: 'systems suite spike, tier A',
  where: 'overworld',
  timeout: 20 * 60 * 2,
  // Not watched during a run: nobody may be near either patch, so the runner keeps players at spawn while it runs.
  watch: false,
  // Where /testworld goto lands, asked for by name after the run: a stone pad the test builds beside the loader's patch.
  visit: { dimension: 'minecraft:overworld', x: 1029, y: 64, z: 12 },
  expect: 30,
  cleanup: function (t) {
    TW_A7_RESTORE.forEach(function (c) { t.server.runCommandSilent(c) })
    t.server.persistentData.remove(TW_A7_RULES_KEY)
  },
  run: function (t) {
    var level = t.level
    var source = level.getChunkSource()
    var y = TW_A7_Y
    // The loader's chunk is x 1024..1039, z 0..15 (chunk 64, 0); the control's is x -1040..-1025 (chunk -65, 0).
    var L = { x: 1032, z: 8, cx: 64, cz: 0 }
    var C = { x: -1032, z: 8, cx: -65, cz: 0 }
    var steamAt = { x: 1026, z: 2 }            // in the loader's chunk, five or more blocks from the wheat
    var loaderAt = { x: 1036, z: 12 }
    var server = t.server
    server.persistentData.putString(TW_A7_RULES_KEY, '1')
    t.cmd('forceload add ' + L.x + ' ' + L.z)
    t.cmd('forceload add ' + C.x + ' ' + C.z)

    t.after(20, function () {
      t.cmd('time set day')
      t.cmd('gamerule doDaylightCycle false')
      twA7Patch(t, L.x, y, L.z)
      twA7Patch(t, C.x, y, C.z)
      // A stone pad to stand on when visiting (the `visit` spot), clear of the wheat, the loader and the steam spot.
      t.cmd('fill 1028 ' + (y - 1) + ' 11 1030 ' + (y - 1) + ' 13 minecraft:stone')
      // The motor below, facing up; the loader on it, facing up, so its shaft side (the back) meets the motor's shaft.
      // The andesite loader needs medium speed (30 RPM by Create's default); the creative motor starts at 16.
      t.setblock(loaderAt.x, y - 1, loaderAt.z, 'create:creative_motor[facing=up]{ScrollValue:64}')
      t.setblock(loaderAt.x, y, loaderAt.z, 'create_power_loader:andesite_chunk_loader[facing=up]')
      t.setblock(loaderAt.x, y + 1, loaderAt.z, 'minecraft:air')
    })

    // Wait for the loader to hold its chunk, then let go of both force-loads.
    var waited = 0
    t.after(60, function () {
      t.poll(20, function () {
        // The loader's own list of the chunks it has force-loaded (getForcedChunks). Its public isLoaderActive field
        // only follows a train station it is attached to, so it stays false for a loader on the ground (first run,
        // 2026-12-01, read in AbstractChunkLoaderBlockEntity.tick).
        var be = t.be(loaderAt.x, y, loaderAt.z)
        var active = be != null && be.getForcedChunks().size() > 0
        waited += 20
        if (!active && waited < 400) return false
        t.cmd('forceload remove ' + L.x + ' ' + L.z)
        t.cmd('forceload remove ' + C.x + ' ' + C.z)
        if (!active) {
          t.inconclusive('the chunk loader never held a chunk (' + (be == null ? 'not placed' : 'speed ' + be.getSpeed() + ', can load: ' + be.canLoadChunks()) + '): the run tells nothing; the script\'s setup needs fixing')
          return true
        }
        t.log('loader holding ' + be.getForcedChunks().size() + ' chunk(s) after ' + waited + ' ticks; force-loads removed')
        twA7Grow()
        return true
      })
    })

    var countSteam = function () {
      // Steam blocks in the loader's chunk, from 20 blocks under the release point to the top. Reads only that chunk,
      // which is held (24 layers, 6,144 cells, cheap enough once a second).
      var n = 0
      for (var x = 1024; x <= 1039; x++) for (var z = 0; z <= 15; z++) for (var yy = TW_A7_STEAM_Y - 17; yy <= TW_A7_TOP; yy++) {
        if (t.blockId(x, yy, z) == 'faetouched:steam_cloud') n++
      }
      return n
    }

    var twA7Grow = function () {
      // Let the control's chunk unload before anything grows.
      t.after(100, function () {
        var steamStart = 0
        try {
          t.cmd('execute positioned ' + steamAt.x + ' ' + TW_A7_STEAM_Y + ' ' + steamAt.z + ' run effluvia put faetouched:steam 16')
          steamStart = countSteam()
        } catch (err) { t.log('steam not released: ' + err) }
        t.log('steam blocks just after release: ' + steamStart)
        t.cmd('gamerule randomTickSpeed ' + TW_A7_SPEED)
        var samples = 0, controlLoaded = 0, loaderLoaded = 0, nearSamples = 0, steamNow = steamStart
        var sample = function () {
          samples++
          if (source.getChunkNow(C.cx, C.cz) != null) controlLoaded++
          if (source.getChunkNow(L.cx, L.cz) != null) loaderLoaded++
          // KubeJS hides Level.players(): go through the player list and keep those in the overworld.
          var players = server.getPlayerList().getPlayers()
          for (var i = 0; i < players.size(); i++) {
            var p = players.get(i)
            if (String(p.serverLevel().getDimension()) != 'minecraft:overworld') continue
            if (Math.abs(p.getX() - L.x) < TW_A7_NEAR && Math.abs(p.getZ() - L.z) < TW_A7_NEAR) nearSamples++
            else if (Math.abs(p.getX() - C.x) < TW_A7_NEAR && Math.abs(p.getZ() - C.z) < TW_A7_NEAR) nearSamples++
          }
          if (steamStart > 0) steamNow = countSteam()
          if (samples * 20 >= TW_A7_CEILING) return true
          // Early end (rule 3): enough samples, the loader's patch grown, and the steam answered (gone, or never placed).
          // The control is not read until the end: reading it would load its chunk.
          return samples >= TW_A7_MIN_SAMPLES && twA7Mean(twA7Ages(t, L.x, y, L.z)) >= 6 && steamNow == 0
        }
        t.poll(20, function () {
          if (!sample()) return false
          // Crop speed back to normal before the control's chunk is loaded to read it (cleanup does the rest).
          t.cmd('gamerule randomTickSpeed 3')
          var loaderAges = twA7Ages(t, L.x, y, L.z)
          var steamEnd = steamNow
          t.log('ended after ' + samples + ' one-second samples' + (samples * 20 >= TW_A7_CEILING ? ' (the ceiling)' : ''))
          // Reading the control loads its chunk now; growth has had no chance to start.
          var controlAges = twA7Ages(t, C.x, y, C.z)
          twA7Judge(t, {
            loader: loaderAges, control: controlAges, steamStart: steamStart, steamEnd: steamEnd,
            samples: samples, controlLoaded: controlLoaded, loaderLoaded: loaderLoaded, near: nearSamples
          })
          return true
        })
      })
    }
  }
}

// The checklist's reading of the wheat and the steam together, with the samples the script adds.
function twA7Judge(t, r) {
  var lm = twA7Mean(r.loader), cm = twA7Mean(r.control)
  t.log('wheat ages, loader patch ' + r.loader.join(' ') + ' (mean ' + lm.toFixed(1) + '); control ' + r.control.join(' ') + ' (mean ' + cm.toFixed(1) + ')')
  t.log('of ' + r.samples + ' one-second samples: loader chunk loaded in ' + r.loaderLoaded + ', control chunk loaded in ' + r.controlLoaded + ', a player near a patch in ' + r.near)
  t.log('steam blocks in the loader chunk: ' + r.steamStart + ' at release, ' + r.steamEnd + ' at the end')
  if (r.loader.indexOf(-1) >= 0 || r.control.indexOf(-1) >= 0) { t.inconclusive('a patch lost its wheat (trampled or replaced): the run tells nothing'); return }
  if (r.near > 0) { t.inconclusive('a player went within ' + TW_A7_NEAR + ' blocks of a patch during the run: run /testworld start A7 again and stay near spawn'); return }
  if (r.controlLoaded > r.samples / 10) { t.inconclusive('the control chunk stayed loaded in ' + r.controlLoaded + ' of ' + r.samples + ' samples: something else holds it'); return }
  if (r.loaderLoaded < r.samples * 0.9) { t.inconclusive('the loader chunk was unloaded in ' + (r.samples - r.loaderLoaded) + ' of ' + r.samples + ' samples: the loader did not hold it'); return }

  var grew = lm >= 6, controlStill = cm <= 2
  // The checklist: neither patch grew and steam is still there means the chunk was never held (a loaded chunk that
  // is not block-ticking also counts as loaded in the samples above), so the run tells nothing.
  if (lm < 1 && cm < 1 && r.steamEnd > 0) { t.inconclusive('neither patch grew and ' + r.steamEnd + ' steam blocks are still there: the chunk was loaded but never ticked, so it was not really held; fix the setup and run again'); return }
  if (lm < 1 && cm < 1 && r.steamStart == 0) { t.inconclusive('neither patch grew, and with no steam placed the run cannot tell a held chunk from one only loaded'); return }
  if (grew && controlStill) t.row('random ticks in the held chunk', 'pass', 'the wheat by the loader grew (mean age ' + lm.toFixed(1) + ') and the control did not (' + cm.toFixed(1) + ')')
  else if (lm < 1 && cm < 1) t.row('random ticks in the held chunk', 'fail', 'the chunk was held (its steam moved on) but its wheat barely grew (mean age ' + lm.toFixed(1) + '): a held chunk without random ticks. The checklist says to rule out light and farmland first (the script holds day and waters the farmland), and the session rereads the game\'s code before anything is concluded')
  else if (!grew) t.row('random ticks in the held chunk', 'inconclusive', 'the loader patch grew to mean ' + lm.toFixed(1) + ', the control to ' + cm.toFixed(1) + ': neither the pass nor the fail mark')
  else t.row('random ticks in the held chunk', 'inconclusive', 'the control grew too (mean ' + cm.toFixed(1) + ') although its chunk was unloaded: something else ticked it')

  if (r.steamStart == 0) t.row('steam keeps moving in the held chunk', 'skipped', 'no steam was placed (the /effluvia command is missing or failed)')
  else if (r.steamEnd == 0) t.row('steam keeps moving in the held chunk', 'pass', r.steamStart + ' steam blocks at release, none left in the chunk at the end')
  else if (grew) t.row('steam keeps moving in the held chunk', 'fail', 'the wheat grew but ' + r.steamEnd + ' steam blocks are still there: by the engine\'s code this should not happen; the session reads the game\'s log')
  else t.row('steam keeps moving in the held chunk', 'fail', r.steamEnd + ' steam blocks still there: the gas stood still')
  t.fromRows()
}
