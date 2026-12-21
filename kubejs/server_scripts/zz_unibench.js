// Chunk generation benchmark (B-109, the author's request, 2026-12-03: "profile Unium's efficacy in a controlled
// way, with a single command"). Works in single player and from the dedicated server's console
// (prototypes/unium-bench/ drives it headless for the controlled A/B).
//
//   /biome bench            the full run, default square radius 384 blocks (49 x 49 = 2,401 chunks)
//   /biome bench <radius>   a square of that radius in blocks (128..1000, so neighbouring slots never overlap)
//   /biome bench profile    the full run with a spark profiler on all threads (saved to config/spark/, never uploaded)
//   /biome bench stop       ends a run; what was measured so far is written
//
// What one run does, in fresh land of the overworld (a "slot": slot n is centred on x = 200000 + 3000 n,
// z = 200000; the first slot whose square (centre and corners) and flight row have never been saved is used, so a fresh world
// with the same seed always uses slot 0 and generates exactly the same land):
//   1. pregen: Chunky generates the square ("region" pattern). Every second it records chunks done, the
//      server's 100-tick average tick time and the ticks run; the result gives chunks/s, TPS and tick times.
//   2. fingerprint: the centre 16 x 16 chunks are loaded back, and each gets a hash of its block counts for every
//      section (palette counts, sorted, so palette order can't change it) and one of two heightmaps. Two runs of
//      the same seed and slot should give the same hashes; how many differ shows whether a mod changes terrain.
//   3. flight (only when a player ran it): the player is made a spectator and teleported to the slot's flight
//      start at Y 220 (800 blocks beyond the square's +Z edge, so the land in view is never the pregen's), waits until the land in view distance is there (or 30 s), then is moved 1.5 blocks a
//      tick (30 blocks/s, faster than sprint-flying) along +X for 60 s. Every second it counts the chunks within
//      view distance that are not yet fully generated and how far ahead along +X generated land reaches. The
//      player is then put back where they were, in their old game mode. Where to put them back is also kept in
//      their persistentData until it is done, so a flight cut off (world closed, crash, /reload) is undone at login.
// Results: minecraft/local/unibench/<world>-<time>.json (git-ignored) with Unium's and C2ME's state and
// config, and a summary in chat and the log ([unibench] lines; "[unibench] done" ends a run).
//
// The command and the tick handler can live in different script copies (KubeJS loads server scripts twice when
// a world is made), so the command only leaves a request in server.persistentData; the copy that ticks runs it.
// One step of work per tick: long ticks would block saving and look like a crash.
// Rhino: var only, declared before blocks that share them.

var UbCommands = Java.loadClass('net.minecraft.commands.Commands')
var UbInteger = Java.loadClass('com.mojang.brigadier.arguments.IntegerArgumentType')
var UbComponent = Java.loadClass('net.minecraft.network.chat.Component')
var UbJsonParser = Java.loadClass('com.google.gson.JsonParser')
var UbChunkPos = Java.loadClass('net.minecraft.world.level.ChunkPos')
var UbHeightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
// java.lang.Runtime is refused by KubeJS's class filter (2026-12-03): the machine's cores and memory are recorded
// by prototypes/unium-bench/run.js (headless) or read from the game log, not here.

var UB_KEY_REQUEST = 'unibench_request'
var UB_KEY_SLOT = 'unibench_next_slot'
var UB_WORLD = 'minecraft:overworld'
var UB_DEFAULT_RADIUS = 384
var UB_SLOT_X = 200000
var UB_SLOT_STEP = 3000
var UB_SLOT_Z = 200000
var UB_FINGER_HALF = 8 // chunks either side of the centre: 16 x 16
var UB_FINGER_PER_TICK = 4
var UB_FLIGHT_Y = 220
var UB_FLIGHT_SPEED = 1.5 // blocks per tick
var UB_FLIGHT_TICKS = 1200
var UB_FLIGHT_OFFSET_X = -900
// The flight row runs this far beyond the square's edge, so the land in view (up to 32 chunks) is never the pregen's.
var UB_FLIGHT_MARGIN_Z = 800
var UB_MAX_RADIUS = 1000 // with UB_SLOT_STEP 3000, squares of neighbouring slots never touch
var UB_KEY_BACK = 'unibench_back' // in the player's persistentData while they are flown
var UB_ARRIVE_LIMIT_MS = 30000
var UB_PREGEN_LIMIT_MS = 30 * 60 * 1000

// The run in progress in this script copy (null when idle).
var UB_RUN = typeof UB_RUN == 'undefined' ? null : UB_RUN

function ubLog(msg) { console.info('[unibench] ' + msg) }

// run.player is the player's UUID as text: PlayerList.getPlayer takes a UUID (KubeJS converts the text), never a name.
function ubPlayer(server, run) {
  if (run == null || run.player == null) return null
  return server.getPlayerList().getPlayer(run.player)
}

function ubTell(server, run, msg) {
  ubLog(msg)
  var p = ubPlayer(server, run)
  if (p != null) p.tell(UbComponent.literal('[unibench] ' + msg))
}

function ubFlightZ(radius) { return UB_SLOT_Z + 8 + radius + UB_FLIGHT_MARGIN_Z }

function ubRound(v, d) { var m = Math.pow(10, d || 1); return Math.round(v * m) / m }

function ubPercentile(values, q) {
  if (!values.length) return null
  var s = values.slice().sort(function (a, b) { return a - b })
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]
}

function ubMean(values) {
  if (!values.length) return null
  return values.reduce(function (a, b) { return a + b }, 0) / values.length
}

function ubChunky() { return Java.loadClass('org.popcraft.chunky.ChunkyProvider').get() }

// FNV-1a over a string, as an unsigned hex number.
function ubHash(text) {
  var h = 0x811c9dc5
  for (var i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0 // h * 16777619 mod 2^32
  }
  return ('00000000' + h.toString(16)).slice(-8)
}

function ubSaved(level, cx, cz) {
  var tag = level.getChunkSource().chunkMap.read(new UbChunkPos(cx, cz)).join()
  return tag.isPresent()
}

function ubModState() {
  var out = {}
  ;['unium', 'c2me', 'chunky', 'spark', 'lithium', 'streamsreflowing'].forEach(function (id) {
    var loaded = Platform.isLoaded(id)
    var version = null
    if (loaded) { try { version = String(Platform.getInfo(id).version) } catch (err) { version = null } }
    out[id] = { loaded: loaded, version: version }
  })
  return out
}

// Reads `key = value` lines of a TOML file into a flat map ("section.key": value as text).
function ubToml(path) {
  var text
  try { text = String(JsonIO.readString(path)) } catch (err) { return null }
  if (text == null || text == 'null') return null
  var out = {}
  var section = ''
  text.split('\n').forEach(function (raw) {
    var line = raw.trim()
    if (!line.length || line.charAt(0) == '#') return
    var sec = line.match(/^\[([^\]]+)\]$/)
    if (sec) { section = sec[1] + '.'; return }
    var kv = line.match(/^([A-Za-z0-9_.]+)\s*=\s*(.+)$/)
    if (kv) out[section + kv[1]] = kv[2].trim()
  })
  return out
}

// A slot is fresh when none of these has ever been saved: the square's centre and four corners, and the flight
// row's start, middle and end.
function ubPickSlot(server, level, radius) {
  var pd = server.persistentData
  var slot = pd.contains(UB_KEY_SLOT) ? Number(pd.getInt(UB_KEY_SLOT)) : 0
  var fz = ubFlightZ(radius)
  for (var tries = 0; tries < 64; tries++, slot++) {
    var cx = UB_SLOT_X + UB_SLOT_STEP * slot + 8
    var cz = UB_SLOT_Z + 8
    var probes = [[cx, cz], [cx - radius, cz - radius], [cx + radius, cz - radius], [cx - radius, cz + radius], [cx + radius, cz + radius],
      [cx + UB_FLIGHT_OFFSET_X, fz], [cx, fz], [cx - UB_FLIGHT_OFFSET_X, fz]]
    var fresh = true
    for (var k = 0; k < probes.length && fresh; k++) if (ubSaved(level, probes[k][0] >> 4, probes[k][1] >> 4)) fresh = false
    if (fresh) return slot
  }
  return -1
}

// ---- the run ----

function ubStart(server, request) {
  var level = server.overworld()
  var slot = ubPickSlot(server, level, request.radius)
  if (slot < 0) { ubLog('no fresh slot in 64 tries; use a new world'); return }
  server.persistentData.putInt(UB_KEY_SLOT, slot + 1)
  var centerX = UB_SLOT_X + UB_SLOT_STEP * slot + 8
  var centerZ = UB_SLOT_Z + 8
  var run = {
    request: request,
    player: request.player,
    phase: 'pregen',
    report: {
      version: 1,
      world: String(server.getWorldData().getLevelName()),
      seed: String(level.getSeed()),
      slot: slot,
      center: [centerX, centerZ],
      radius: request.radius,
      profile: request.profile,
      started: new Date().toISOString(),
      dedicated: server.isDedicated(),
      viewDistance: Number(server.getPlayerList().getViewDistance()),
      mods: ubModState(),
      config: { unium: ubToml('config/unium-common.toml'), c2me: ubToml('config/c2me.toml') },
    },
  }
  UB_RUN = run
  if (request.profile) server.runCommandSilent('spark profiler start --thread * --interval 4')
  var ok = ubChunky().getApi().startTask(UB_WORLD, 'square', centerX, centerZ, request.radius, request.radius, 'region')
  if (!ok) { ubFinish(server, run, 'Chunky refused the task (is another Chunky task running in the overworld?)'); return }
  run.pregen = { startMs: Date.now(), lastSampleMs: Date.now(), lastTick: Number(server.getTickCount()), samples: [], tickGaps: [], lastTickMs: Date.now() }
  ubTell(server, run, 'slot ' + slot + ' at ' + centerX + ', ' + centerZ + ': generating a square of radius ' + request.radius + ' with Chunky')
}

function ubPregenTick(server, run) {
  var g = run.pregen
  var now = Date.now()
  g.tickGaps.push(now - g.lastTickMs)
  g.lastTickMs = now
  var task = ubChunky().getGenerationTasks().get(UB_WORLD)
  if (task != null) { g.total = Number(task.getChunkIterator().total()); g.done = Number(task.getCount()) }
  var running = ubChunky().getApi().isRunning(UB_WORLD)
  if (now - g.lastSampleMs >= 1000 || !running) {
    var tick = Number(server.getTickCount())
    g.samples.push({ t: ubRound((now - g.startMs) / 1000, 2), chunks: g.done || 0, ticks: tick - g.lastTick, avgTickMs: ubRound(Number(server.getAverageTickTimeNanos()) / 1e6, 2) })
    g.lastTick = tick
    g.lastSampleMs = now
    if (g.samples.length % 15 == 0) ubTell(server, run, 'pregen ' + (g.done || 0) + ' / ' + (g.total || '?') + ' chunks')
  }
  if (running && now - g.startMs < UB_PREGEN_LIMIT_MS) return
  if (running) ubChunky().getApi().cancelTask(UB_WORLD)
  else if (g.total) g.done = g.total // the task is gone once it finishes, before its last count is read
  var seconds = (now - g.startMs) / 1000
  var ticks = g.samples.reduce(function (a, s) { return a + s.ticks }, 0)
  var gaps = g.tickGaps.slice(1)
  run.report.pregen = {
    chunks: g.total || g.done || 0,
    done: g.done || 0,
    seconds: ubRound(seconds, 2),
    chunksPerSecond: ubRound((g.done || 0) / seconds, 2),
    tps: ubRound(ticks / seconds, 2),
    avgTickMs: ubRound(ubMean(g.samples.map(function (s) { return s.avgTickMs })), 2),
    tickGapMs: { p50: ubPercentile(gaps, 0.5), p95: ubPercentile(gaps, 0.95), p99: ubPercentile(gaps, 0.99), max: gaps.length ? Math.max.apply(null, gaps) : null },
    timedOut: running,
    samples: g.samples,
  }
  if (run.request.profile) {
    server.runCommandSilent('spark profiler stop --save-to-file')
    run.report.profileStopped = new Date().toISOString()
  }
  ubTell(server, run, 'pregen: ' + run.report.pregen.done + ' chunks in ' + run.report.pregen.seconds + ' s = ' + run.report.pregen.chunksPerSecond + ' chunks/s at ' + run.report.pregen.tps + ' TPS')
  run.phase = 'fingerprint'
  run.finger = { i: 0, side: UB_FINGER_HALF * 2, hashes: {}, startMs: Date.now() }
}

// One hash per 16-block section (bottom first) and one for the two heightmaps, so a comparison can say where two
// runs differ (surface features, ores, caves), not only that they do.
function ubFingerprintChunk(level, cx, cz) {
  var chunk = level.getChunk(cx, cz)
  var out = { s: [], h: null }
  var sections = chunk.getSections()
  for (var s = 0; s < sections.length; s++) {
    var entries = []
    sections[s].getStates().count(function (state, n) { entries.push(String(state) + '*' + n) })
    entries.sort()
    out.s.push(ubHash(entries.join(',')))
  }
  var heights = []
  var bx = cx << 4
  var bz = cz << 4
  for (var x = 0; x < 16; x++) {
    for (var z = 0; z < 16; z++) {
      heights.push(chunk.getHeight(UbHeightmap.WORLD_SURFACE, bx + x, bz + z) + '/' + chunk.getHeight(UbHeightmap.OCEAN_FLOOR, bx + x, bz + z))
    }
  }
  out.h = ubHash(heights.join(','))
  return out
}

function ubChunkText(f) { return f.s.join('.') + '/' + f.h }

function ubFingerTick(server, run) {
  var f = run.finger
  var level = server.overworld()
  var c0x = (run.report.center[0] >> 4) - UB_FINGER_HALF
  var c0z = (run.report.center[1] >> 4) - UB_FINGER_HALF
  var n = f.side * f.side
  for (var k = 0; k < UB_FINGER_PER_TICK && f.i < n; k++, f.i++) {
    var cx = c0x + Math.floor(f.i / f.side)
    var cz = c0z + (f.i % f.side)
    f.hashes[cx + ',' + cz] = ubFingerprintChunk(level, cx, cz)
  }
  if (f.i < n) return
  var keys = Object.keys(f.hashes).sort()
  run.report.fingerprint = {
    chunks: keys.length,
    combined: ubHash(keys.map(function (k) { return k + '=' + ubChunkText(f.hashes[k]) }).join(';')),
    minY: Number(level.getMinBuildHeight()),
    seconds: ubRound((Date.now() - f.startMs) / 1000, 2),
    hashes: f.hashes,
  }
  ubTell(server, run, 'fingerprint of ' + keys.length + ' chunks: ' + run.report.fingerprint.combined)
  var p = ubPlayer(server, run)
  if (p == null) { run.report.flight = { skipped: run.player == null ? 'run from the console' : 'the player left' }; ubFinish(server, run, null); return }
  ubFlightStart(server, run, p)
}

function ubFlightStart(server, run, p) {
  var level = server.overworld()
  var mode = 'survival'
  try { mode = String(p.gameMode.getGameModeForPlayer().getName()) } catch (err) { mode = p.isCreative() ? 'creative' : 'survival' }
  var startX = run.report.center[0] + UB_FLIGHT_OFFSET_X
  var startZ = ubFlightZ(run.report.radius)
  var back = { dim: String(p.serverLevel().getDimension()), x: p.getX(), y: p.getY(), z: p.getZ(), mode: mode }
  // Kept with the player until they are put back, so a world closed or a crash mid-flight is undone at the next login.
  p.persistentData.putString(UB_KEY_BACK, JSON.stringify(back))
  run.report.flightBack = back
  run.flight = {
    back: back,
    x: startX, z: startZ, startX: startX,
    stage: 'arrive', startMs: Date.now(), arriveMs: null, ticks: 0, samples: [], lastSampleTick: 0,
    radius: Number(server.getPlayerList().getViewDistance()),
  }
  run.phase = 'flight'
  server.runCommandSilent('gamemode spectator ' + p.getGameProfile().getName())
  p.teleportTo(level.getDimension(), startX, UB_FLIGHT_Y, startZ, -90, 30)
  ubTell(server, run, 'flight: waiting for the land around ' + startX + ', ' + startZ + ', then 60 s along +X at 30 blocks/s')
}

// Chunks within view distance (a disc) that are fully generated and loaded, and how far ahead along +X
// generated land reaches.
function ubVisible(level, x, z, radius) {
  var cache = level.getChunkSource()
  var pcx = Math.floor(x) >> 4
  var pcz = Math.floor(z) >> 4
  var have = 0
  var all = 0
  for (var dx = -radius; dx <= radius; dx++) {
    for (var dz = -radius; dz <= radius; dz++) {
      if (dx * dx + dz * dz > radius * radius) continue
      all++
      if (cache.getChunkNow(pcx + dx, pcz + dz) != null) have++
    }
  }
  var lead = 0
  while (lead < radius && cache.getChunkNow(pcx + lead + 1, pcz) != null) lead++
  return { have: have, all: all, lead: lead }
}

function ubFlightTick(server, run) {
  var f = run.flight
  var level = server.overworld()
  var p = ubPlayer(server, run)
  if (p == null) { run.report.flight = { skipped: 'the player left mid-flight; they are put back at their next login' }; ubFinish(server, run, null); return }
  if (f.stage == 'arrive') {
    if (Number(server.getTickCount()) % 10 != 0) return
    var v = ubVisible(level, f.x, f.z, f.radius)
    var waited = Date.now() - f.startMs
    if (v.have / v.all < 0.95 && waited < UB_ARRIVE_LIMIT_MS) return
    f.arriveSeconds = ubRound(waited / 1000, 2)
    f.arriveShare = ubRound((100 * v.have) / v.all, 1)
    f.stage = 'fly'
    f.flyStartMs = Date.now()
    return
  }
  f.ticks++
  f.x += UB_FLIGHT_SPEED
  p.teleportTo(level.getDimension(), f.x, UB_FLIGHT_Y, f.z, -90, 30)
  if (f.ticks % 20 == 0) {
    var s = ubVisible(level, f.x, f.z, f.radius)
    f.samples.push({ t: f.ticks / 20, missing: s.all - s.have, missingShare: ubRound((100 * (s.all - s.have)) / s.all, 1), leadBlocks: s.lead * 16 })
  }
  if (f.ticks < UB_FLIGHT_TICKS) return
  var seconds = (Date.now() - f.flyStartMs) / 1000
  var shares = f.samples.map(function (q) { return q.missingShare })
  var leads = f.samples.map(function (q) { return q.leadBlocks })
  run.report.flight = {
    speedBlocksPerSecond: ubRound((f.x - f.startX) / seconds, 1),
    plannedSpeed: UB_FLIGHT_SPEED * 20,
    seconds: ubRound(seconds, 1),
    radiusChunks: f.radius,
    arriveSeconds: f.arriveSeconds,
    arriveShare: f.arriveShare,
    missingShare: { mean: ubRound(ubMean(shares), 1), p95: ubPercentile(shares, 0.95), max: shares.length ? Math.max.apply(null, shares) : null },
    leadBlocks: { mean: ubRound(ubMean(leads), 0), min: leads.length ? Math.min.apply(null, leads) : null },
    samples: f.samples,
  }
  ubFlightBack(server, run)
  ubTell(server, run, 'flight: ' + run.report.flight.missingShare.mean + '% of view missing on average (worst ' + run.report.flight.missingShare.max + '%), land reaching ' + run.report.flight.leadBlocks.mean + ' blocks ahead')
  ubFinish(server, run, null)
}

function ubFlightBack(server, run) {
  var f = run.flight
  if (f == null || f.returned) return
  var p = ubPlayer(server, run)
  if (p == null) return // the player's persistentData still holds where to put them back (ubRestore at login)
  f.returned = true
  ubRestore(server, p, f.back)
}

// Puts a flown player back where they were, in their old game mode, and forgets the saved place. If the teleport
// fails the saved place is kept (the next login tries again) and the log says where it was. Returns whether the
// player was put back.
function ubRestore(server, p, back) {
  try { p.teleportTo(back.dim, back.x, back.y, back.z, p.getYaw(), p.getPitch()) } catch (err) {
    ubLog('could not put the player back to ' + back.dim + ' ' + Math.round(back.x) + ' ' + Math.round(back.y) + ' ' + Math.round(back.z) + ' (' + back.mode + '), kept for the next login: ' + err)
    return false
  }
  server.runCommandSilent('gamemode ' + back.mode + ' ' + p.getGameProfile().getName())
  p.persistentData.remove(UB_KEY_BACK)
  return true
}

function ubFinish(server, run, error) {
  if (UB_RUN !== run) return
  UB_RUN = null
  if (run.phase == 'pregen' && ubChunky().getApi().isRunning(UB_WORLD)) ubChunky().getApi().cancelTask(UB_WORLD)
  if (run.request.profile && run.report.profileStopped == null && run.phase == 'pregen') server.runCommandSilent('spark profiler stop --save-to-file')
  ubFlightBack(server, run)
  run.report.finished = new Date().toISOString()
  if (error) run.report.error = error
  var stamp = run.report.started.replace(/[:.]/g, '-')
  var name = run.report.world.replace(/[^A-Za-z0-9_-]/g, '_')
  var file = 'local/unibench/' + name + '-' + stamp + '.json'
  try { JsonIO.write(file, UbJsonParser.parseString(JSON.stringify(run.report))) } catch (err) { ubLog('could not write ' + file + ': ' + err) }
  ubTell(server, run, (error ? 'stopped: ' + error + '; ' : '') + 'results in minecraft/' + file)
  ubLog('done ' + file)
}

// ---- events ----

ServerEvents.loaded(function (e) {
  UB_RUN = null
  e.server.persistentData.remove(UB_KEY_REQUEST)
})

// A flight cut off by a closed world, a crash or a script reload left the player a spectator far out: put them back.
PlayerEvents.loggedIn(function (e) {
  var p = e.player
  if (!p.persistentData.contains(UB_KEY_BACK)) return
  if (UB_RUN != null && UB_RUN.player == String(p.getStringUuid())) return
  try {
    var restored = ubRestore(e.server, p, JSON.parse(String(p.persistentData.getString(UB_KEY_BACK))))
    if (restored) ubLog('put ' + p.getGameProfile().getName() + ' back where a cut-off flight found them')
  } catch (err) { ubLog('could not restore a cut-off flight: ' + err) }
})

ServerEvents.tick(function (e) {
  var server = e.server
  var pd = server.persistentData
  if (pd.contains(UB_KEY_REQUEST)) {
    var request = JSON.parse(String(pd.getString(UB_KEY_REQUEST)))
    pd.remove(UB_KEY_REQUEST)
    if (request.stop) {
      if (UB_RUN != null) ubFinish(server, UB_RUN, 'stopped by /biome bench stop')
      else ubLog('nothing to stop')
      return
    }
    if (UB_RUN != null) { ubTell(server, UB_RUN, 'a run is already going; /biome bench stop ends it'); return }
    try { ubStart(server, request) } catch (err) {
      // Once the run exists, Chunky (and spark) may be running: ubFinish cancels them and writes what there is.
      if (UB_RUN != null) ubFinish(server, UB_RUN, 'could not start: ' + err)
      else ubLog('could not start: ' + err)
    }
    return
  }
  var run = UB_RUN
  if (run == null) return
  try {
    if (run.phase == 'pregen') ubPregenTick(server, run)
    else if (run.phase == 'fingerprint') ubFingerTick(server, run)
    if (UB_RUN === run && run.flight != null) ubFlightTick(server, run)
  } catch (err) {
    ubFinish(server, run, 'error in ' + run.phase + ': ' + err)
  }
})

function ubRequest(ctx, req) {
  var src = ctx.source
  var player = src.getPlayer()
  req.player = player == null ? null : String(player.getStringUuid()) // a UUID: PlayerList.getPlayer takes one
  src.getServer().persistentData.putString(UB_KEY_REQUEST, JSON.stringify(req))
  src.sendSystemMessage(UbComponent.literal(req.stop ? '[unibench] stopping' : '[unibench] starting (radius ' + req.radius + (req.profile ? ', with a spark profile' : '') + ')'))
  return 1
}

// B-201: an old command name, kept for one release; it says the new name and runs nothing
var UbBrig = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
function UbGone(oldName, newName) {
  return function (ctx) {
    ctx.source.sendFailure(UbComponent.literal('/' + oldName + ' is now /' + newName + ' (the old name is going away in the next release)'))
    return 0
  }
}

ServerEvents.commandRegistry(function (event) {
  var benchNode = (UbCommands.literal('bench')
    .requires(function (src) { return src.hasPermission(2) })
    .executes(function (ctx) { return ubRequest(ctx, { radius: UB_DEFAULT_RADIUS, profile: false }) })
    .then(UbCommands.literal('profile')
      .executes(function (ctx) { return ubRequest(ctx, { radius: UB_DEFAULT_RADIUS, profile: true }) }))
    .then(UbCommands.literal('stop')
      .executes(function (ctx) { return ubRequest(ctx, { stop: true }) }))
    .then(UbCommands.argument('radius', UbInteger.integer(128, UB_MAX_RADIUS))
      .executes(function (ctx) { return ubRequest(ctx, { radius: UbInteger.getInteger(ctx, 'radius'), profile: false }) })))
  event.register(UbCommands.literal('biome').requires(function (src) { return src.hasPermission(2) }).then(benchNode))
  event.register(UbCommands.literal('unibench')
    .requires(function (src) { return src.hasPermission(2) })
    .executes(UbGone('unibench', 'biome bench'))
    .then(UbCommands.argument('rest', UbBrig.greedyString()).executes(UbGone('unibench', 'biome bench'))))
})
