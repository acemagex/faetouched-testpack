// priority: 100
// Faetouched test world runner (B-090; prototypes/test-world/README.md).
//
// A world made with the "Faetouched Test" world type has an extra dimension, faetouched:testlab, defined inline in
// the preset (minecraft/config/paxi/datapacks/faetouched_test_world/). Its presence is the only thing that marks a
// test world: everything here returns at once in any other world.
//
// Tests are declared one per file in test_world/tests/ (see the README for the fields). Each file starts with
//   var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
// and adds itself to that map by id, so the load order of the files doesn't matter.
//
// KubeJS loads server scripts twice when a world is created, and commands, tick handlers and events can end up in
// different copies, whose script variables are not shared (knowledge/lessons: .claude/rules/kubejs.md). So:
//   - only the tick handler runs tests (TW_RUN lives there);
//   - /testworld start and /testworld watch start only write a request into server.persistentData (nothing runs on load);
//   - the last report is kept in server.persistentData as text, where every copy can read it;
//   - the executing copy writes a heartbeat, so another copy can tell when a run was cut off (a /reload, a crash).
//
// Results: minecraft/local/test-world/<world>/latest.json and runs/<time>.json (git-ignored), and [testworld] lines in
// latest.log. Chat says what is happening (see "Chat" below) and ends with a link to the file. Statuses: pass, fail,
// inconclusive, needs your judgment, skipped, error.
//
// The author's two rules for every test (2026-12-01; knowledge/archive/proposals/systems-suite-spike.md, "How the checks are
// run from here"), the first enforced here:
//   1. A check is a test: its setup is placed by script with its items loaded, and its result is read by script. The
//      author is asked only for what a person alone can judge, through t.judgment(question, data), which shows the data.
//      A test with no run(t), or with a kit of items for a player, is refused as an error.
//   2. Only what is unsure is tested: a case known from reading the code is written down as known, not run.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_MODULES = typeof TEST_WORLD_MODULES == 'undefined' ? {} : TEST_WORLD_MODULES

var TwCommands = Java.loadClass('net.minecraft.commands.Commands')
var TwString = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
var TwJsonParser = Java.loadClass('com.google.gson.JsonParser')
var TwRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
var TwResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
var TwBlockPos = Java.loadClass('net.minecraft.core.BlockPos')
var TwItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
var TwDataComponents = Java.loadClass('net.minecraft.core.component.DataComponents')
var TwCustomData = Java.loadClass('net.minecraft.world.item.component.CustomData')
var TwCompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
var TwPotionContents = Java.loadClass('net.minecraft.world.item.alchemy.PotionContents')
var TwItemCaps = Java.loadClass('net.neoforged.neoforge.capabilities.Capabilities$ItemHandler')
var TwFluidCaps = Java.loadClass('net.neoforged.neoforge.capabilities.Capabilities$FluidHandler')
var TwFluidAction = Java.loadClass('net.neoforged.neoforge.fluids.capability.IFluidHandler$FluidAction')

var TW_LAB = 'faetouched:testlab'
// Every status a test or a row may end with; anything else is turned into an error (twFinish, t.row).
var TW_STATUSES = ['pass', 'fail', 'inconclusive', 'needs your judgment', 'skipped', 'error']
var TW_KEY_REQUEST = 'faetouched_testworld_request'   // 'all' or a comma list of test ids
var TW_KEY_RUNNING = 'faetouched_testworld_running'   // the id of the run in progress
var TW_KEY_BEAT = 'faetouched_testworld_beat'         // server tick of the executing copy's last tick
var TW_KEY_REPORT = 'faetouched_testworld_report'     // the last report, as JSON text
var TW_BASE_Y = -60                                   // a lab plot's build height; its stone floor is the layer below
var TW_PLOT_STRIDE = 64                               // plots are one chunk each, 4 chunks apart, along x
var TW_PLOT_SIZE = 16
var TW_START_DELAY = 40                               // the most ticks to wait for the plots to load before starting
var TW_WATCH_DELAY = 60                               // ticks between taking players to a test and starting it
var TW_DEFAULT_TIMEOUT = 20 * 60 * 5
var TW_STALE_BEAT = 60
var TW_COPY = String(Math.random()).substring(2, 10)  // this script copy's token, for the log

var TW_RUN = null                                     // only ever set in the copy whose tick handler runs

// --- Small helpers ---

function twLevel(server, dim) {
  var it = server.getAllLevels().iterator()
  while (it.hasNext()) {
    var level = it.next()
    if (String(level.getDimension()) == dim) return level
  }
  return null
}

function twActive(server) { return twLevel(server, TW_LAB) != null }

function twRl(id) { return TwResourceLocation.parse(id) }

function twCmd(server, dim, cmd) { return server.runCommandSilent('execute in ' + dim + ' run ' + cmd) }

function twTick(server) { return Number(server.getTickCount()) }

function twLog(text) { console.info('[testworld] ' + text) }

function twItemId(stack) { return String(TwRegistries.ITEM.getKey(stack.getItem())) }

function twBlockId(state) { return String(TwRegistries.BLOCK.getKey(state.getBlock())) }

// The spike mark (custom_data {spike:N}) on a stack, or null for none. Other custom data reads as 'other'.
function twMarkOf(stack) {
  var cd = stack.get(TwDataComponents.CUSTOM_DATA)
  if (cd == null) return null
  var tag = cd.copyTag()
  if (tag.contains('spike')) return Number(tag.getInt('spike'))
  return 'other'
}

// An ItemStack of id, with the spike mark if mark is a number and potion contents if potion is a potion id.
function twStack(id, count, mark, potion) {
  var stack = new TwItemStack(TwRegistries.ITEM.get(twRl(id)), count)
  if (mark != null) {
    var tag = new TwCompoundTag()
    tag.putInt('spike', mark)
    stack.set(TwDataComponents.CUSTOM_DATA, TwCustomData.of(tag))
  }
  if (potion != null) stack.set(TwDataComponents.POTION_CONTENTS, new TwPotionContents(TwRegistries.POTION.getHolder(twRl(potion)).get()))
  return stack
}

function twDescribe(stack) {
  var mark = twMarkOf(stack)
  return { id: twItemId(stack), count: Number(stack.getCount()), mark: mark }
}

function twPotionOf(fluidStack) {
  var pc = fluidStack.get(TwDataComponents.POTION_CONTENTS)
  if (pc == null) return null
  var p = pc.potion()
  return p.isPresent() ? String(p.get().getRegisteredName()) : 'none'
}

function twWorldName(server) {
  return String(server.getWorldData().getLevelName()).replace(/[^A-Za-z0-9 _-]/g, '_').trim() || 'world'
}

function twReportPath(server) { return 'local/test-world/' + twWorldName(server) + '/latest.json' }

function twAbsolute(server, rel) {
  try { return String(server.getServerDirectory().toAbsolutePath().normalize().toString()) + '/' + rel } catch (err) { return 'minecraft/' + rel }
}

function twData(server) { return server.persistentData }

function twReadJson(server, key, fallback) {
  var pd = twData(server)
  if (!pd.contains(key)) return fallback
  try { return JSON.parse(String(pd.getString(key))) } catch (err) { return fallback }
}

// --- The test context handed to run(t) ---

function twContext(server, run, entry) {
  var def = entry.def
  var dim = def.where == 'overworld' ? 'minecraft:overworld' : TW_LAB
  var level = twLevel(server, dim)
  var t = {
    id: def.id, server: server, level: level, dim: dim,
    x: entry.plot ? entry.plot.x : 0, y: TW_BASE_Y, z: entry.plot ? entry.plot.z : 0
  }
  var live = function () { return TW_RUN === run && entry.status == 'running' }
  t.pos = function (x, y, z) { return new TwBlockPos(x, y, z) }
  t.cmd = function (c) { return twCmd(server, dim, c) }
  t.setblock = function (x, y, z, state) { return twCmd(server, dim, 'setblock ' + x + ' ' + y + ' ' + z + ' ' + state + ' replace') }
  t.state = function (x, y, z) { return level.getBlockState(t.pos(x, y, z)) }
  t.blockId = function (x, y, z) { return twBlockId(t.state(x, y, z)) }
  t.be = function (x, y, z) { return level.getBlockEntity(t.pos(x, y, z)) }
  t.stack = twStack
  t.markOf = twMarkOf
  t.describe = twDescribe
  t.sameStack = function (a, b) { return TwItemStack.isSameItemSameComponents(a, b) }
  // The block's item handler with no side, or null. Tests that are about a block's own handler use this.
  t.itemHandler = function (x, y, z) { return level.getCapability(TwItemCaps.BLOCK, t.pos(x, y, z), null) }
  t.fluidHandler = function (x, y, z) { return level.getCapability(TwFluidCaps.BLOCK, t.pos(x, y, z), null) }
  // Puts a stack into a container's slot directly (a setup step, not a test of the block's handler).
  t.putSlot = function (x, y, z, slot, stack) {
    var be = t.be(x, y, z)
    if (be == null) throw new Error('no block entity at ' + x + ' ' + y + ' ' + z)
    be.setItem(slot, stack)
    be.setChanged()
  }
  // Every non-empty stack in a block, through its container if it is one, else through its item handler.
  t.contents = function (x, y, z) {
    var out = []
    var be = t.be(x, y, z)
    if (be != null && typeof be.getContainerSize == 'function') {
      for (var i = 0; i < be.getContainerSize(); i++) { var s = be.getItem(i); if (!s.isEmpty()) out.push(twDescribe(s)) }
      return out
    }
    var h = t.itemHandler(x, y, z)
    if (h == null) return out
    for (var j = 0; j < h.getSlots(); j++) { var st = h.getStackInSlot(j); if (!st.isEmpty()) out.push(twDescribe(st)) }
    return out
  }
  t.fill = function (x, y, z, fluidStack) {
    var h = t.fluidHandler(x, y, z)
    if (h == null) throw new Error('no fluid handler at ' + x + ' ' + y + ' ' + z)
    return Number(h.fill(fluidStack, TwFluidAction.EXECUTE))
  }
  t.fluids = function (x, y, z) {
    var out = []
    var h = t.fluidHandler(x, y, z)
    if (h == null) return out
    for (var i = 0; i < h.getTanks(); i++) {
      var fs = h.getFluidInTank(i)
      if (fs.isEmpty()) continue
      out.push({ tank: i, id: String(TwRegistries.FLUID.getKey(fs.getFluid())), amount: Number(fs.getAmount()), potion: twPotionOf(fs) })
    }
    return out
  }
  t.log = function (text) { entry.log.push(String(text)) }
  // A row with a status the runner doesn't know is recorded as an error, so a typo or a leftover status (such as the
  // retired "needs a player") cannot pass quietly or slip past rule 1.
  t.row = function (name, status, note) {
    var s = String(status), n = note == null ? '' : String(note)
    if (TW_STATUSES.indexOf(s) < 0) { n = 'unknown status "' + s + '"' + (n ? ': ' + n : ''); s = 'error' }
    entry.rows.push({ name: String(name), status: s, note: n })
  }
  t.after = function (ticks, fn) { if (live()) run.tasks.push({ at: twTick(server) + ticks, fn: fn, entry: entry }) }
  // Calls fn every interval ticks until it returns true.
  t.poll = function (interval, fn) {
    var step = function () { if (!fn()) t.after(interval, step) }
    t.after(interval, step)
  }
  t.done = function (status, note) { twFinish(server, run, entry, status, note) }
  t.pass = function (note) { t.done('pass', note) }
  t.fail = function (note) { t.done('fail', note) }
  t.inconclusive = function (note) { t.done('inconclusive', note) }
  // Data the author or a session reads in the results file (numbers, what was seen), merged into the test's `data`.
  t.data = function (obj) { Object.keys(obj).forEach(function (k) { entry.data[k] = obj[k] }) }
  // Ends the test asking for what only a person can judge (rule 1): the question, and the data to judge it by.
  t.judgment = function (question, obj) { if (obj) t.data(obj); t.done('needs your judgment', question) }
  // Ends the test with a status worked out from its rows: fail if any failed, then error, inconclusive, needs your
  // judgment, and pass only if every row that ran passed. Skipped rows don't count.
  t.fromRows = function (note) {
    var order = ['fail', 'error', 'inconclusive', 'needs your judgment', 'pass']
    var worst = 'pass'
    entry.rows.forEach(function (r) { if (order.indexOf(r.status) >= 0 && order.indexOf(r.status) < order.indexOf(worst)) worst = r.status })
    t.done(worst, note)
  }
  return t
}

// --- Runs ---

// A test's cleanup(t), once, however it ends: passed, failed, timed out, thrown, or cut off by a new run.
function twCleanup(entry) {
  if (entry.cleaned || entry.t == null || typeof entry.def.cleanup != 'function') return
  entry.cleaned = true
  try { entry.def.cleanup(entry.t) } catch (err) { entry.log.push('cleanup failed: ' + err) }
}

// Every restore list a cut-off test left behind (TEST_WORLD_RESTORES, keyed by its persistentData flag).
function twApplyRestores(server) {
  var pd = twData(server)
  Object.keys(TEST_WORLD_RESTORES).forEach(function (k) {
    if (!pd.contains(k)) return
    TEST_WORLD_RESTORES[k].forEach(function (c) { server.runCommandSilent(c) })
    pd.remove(k)
    twLog('put back what ' + k + ' changed')
  })
}

function twFinish(server, run, entry, status, note) {
  if (TW_RUN !== run || entry.status != 'running') return
  if (TW_STATUSES.indexOf(String(status)) < 0) {
    note = 'unknown status "' + status + '"' + (note != null ? ': ' + note : '')
    status = 'error'
  }
  entry.status = status
  if (note != null) entry.note = String(note)
  entry.ticks = twTick(server) - entry.startTick
  twCleanup(entry)
  twLog(entry.def.id + ': ' + status + (entry.note ? ' - ' + entry.note : ''))
  twWrite(server, run)
  if (typeof entry.def.run == 'function') twSafe(function () {
    var autos = run.entries.filter(function (e) { return e.auto })
    var done = autos.filter(function (e) { return e.status != 'running' }).length
    twTellAll(server, twLine([
      Text.of(entry.def.id + ' ').white(), Text.of('(' + (entry.def.title || '') + '): ').gray(), twStatusText(status),
      Text.of('. ' + done + ' of ' + autos.length + ' automatic tests done.').gray()
    ]))
  })
  if (run.entries.every(function (e) { return e.status != 'running' })) twEnd(server, run)
  else if (run.watch) twNext(server, run)
}

function twReport(server, run) {
  var counts = {}
  var tests = run.entries.map(function (e) {
    counts[e.status] = (counts[e.status] || 0) + 1
    return {
      id: e.def.id, title: e.def.title || '', from: e.def.from || '', status: e.status, note: e.note || '',
      rows: e.rows, log: e.log, seconds: e.ticks == null ? null : Math.round(e.ticks / 2) / 10,
      plot: e.plot ? { dimension: e.dim, x: e.plot.x, y: TW_BASE_Y, z: e.plot.z } : null,
      data: e.data, auto: !!e.auto, started: !!e.started
    }
  })
  return { world: twWorldName(server), run: run.id, watch: !!run.watch, started: run.started, finished: run.finished || null, counts: counts, tests: tests, off: run.off || [] }
}

function twWrite(server, run) {
  var report = twReport(server, run)
  var text = JSON.stringify(report)
  twData(server).putString(TW_KEY_REPORT, text)
  try {
    JsonIO.write(twReportPath(server), TwJsonParser.parseString(text))
    if (run.finished) JsonIO.write('local/test-world/' + twWorldName(server) + '/runs/' + run.id + '.json', TwJsonParser.parseString(text))
  } catch (err) { twLog('could not write the results file: ' + err) }
}

function twCountsText(counts) {
  var order = ['pass', 'fail', 'inconclusive', 'needs your judgment', 'skipped', 'error', 'running']
  return order.filter(function (k) { return counts[k] }).map(function (k) { return counts[k] + ' ' + k }).join(', ')
}

// --- Chat ---
// What a player sees: what is happening when the world loads, each test as it ends, and at the end a link to the
// results file and any judgment waiting for them. The details stay in the file.

// One chat line, "[Test world] " and the parts. KubeJS hides MutableComponent.append from scripts, so the parts are
// joined with Text.joinSep.
function twLine(parts) { return Text.joinSep(Text.empty(), [Text.of('[Test world] ').gold()].concat(parts)) }

function twStatusText(status) {
  var t = Text.of(status)
  if (status == 'pass') return t.green()
  if (status == 'fail' || status == 'error') return t.red()
  if (status == 'needs your judgment') return t.aqua()
  return t.yellow()
}

// One line per test that ended asking for the author's judgment: its question; the data is in the results file.
function twJudgmentLines(report) {
  return report.tests.filter(function (t) { return t.status == 'needs your judgment' }).map(function (t) {
    return twLine([Text.of('Your judgment, ' + t.id + ': ').aqua(), Text.of(t.note + ' (the numbers are in the results file)').white()])
  })
}

// The results link: open it in single player; copy its path anywhere.
function twLinkLine(server, report) {
  var rel = twReportPath(server)
  var hover = Text.of(twCountsText(report.counts) + '\n' + rel)
  var parts = [Text.of(report.finished ? 'All tests finished (' + twCountsText(report.counts) + '). ' : 'Tests still running; the file fills in as they end. ').white()]
  // Opening a file from a chat click works only in single player (the client refuses it from a remote server).
  if (!server.isDedicated()) parts.push(Text.of('[Open the results] ').aqua().underlined().clickOpenFile(rel).hover(hover))
  parts.push(Text.of('[Copy the path]').gray().clickCopy(twAbsolute(server, rel)).hover(hover))
  return twLine(parts)
}

// What a player is told when a run starts, or on joining while it runs.
function twRunningLines(server, report) {
  var autos = report.tests.filter(function (t) { return t.auto })
  var done = autos.filter(function (t) { return t.status != 'running' }).length
  var left = twMinutes(report.tests.filter(function (t) { return t.status == 'running' }).map(function (t) { return t.id }), report.watch)
  if (report.watch) {
    return [twLine([Text.of('This is a test world. ' + (done ? done + ' of ' + autos.length + ' tests are done; the rest run one after another' : autos.length + ' tests run one after another') +
      ', about ' + left + ' min in all. You are taken to each one\'s setup before it starts, to watch; nothing needs doing. A message comes as each one ends.').white()])].concat(twOffLines(report.off))
  }
  return [twLine([Text.of('This is a test world. ' + (done ? done + ' of ' + autos.length + ' tests are done; the rest are running' : autos.length + ' tests are running') +
    ', about ' + left + ' min. Nothing needs doing, but stay near spawn: a test far out needs nobody near it. A message comes as each one ends.').white()])].concat(twOffLines(report.off))
}

// One line naming the switched-off modules a plain run leaves out, and how to run one anyway (rule 4).
function twOffLines(off) {
  if (!off || !off.length) return []
  var first = off[0].module
  return [twLine([
    Text.of('Switched off as finished: ' + off.map(function (m) { return m.name + ' (' + m.module + ')' }).join(', ') + '. To run one anyway: ').gray(),
    Text.of('/testworld start ' + first).aqua().underlined().clickSuggestCommand('/testworld start ' + first).hover(Text.of('Click to put it in the chat box'))
  ])]
}

// Minutes a run of these tests takes: the longest one when all start at once; in a watched run, the sum of them all,
// plus the pause before each.
function twMinutes(ids, watch) {
  var secs = 0
  ids.forEach(function (id) {
    var d = TEST_WORLD_TESTS[id]
    var s = d && d.expect ? d.expect : 60
    if (watch) secs += s + TW_WATCH_DELAY / 20
    else if (s > secs) secs = s
  })
  return Math.max(1, Math.round(secs / 60))
}

// The lines a player gets when no run is on: what the two commands do (counting only the modules that are on), and
// which modules are off. Clicking a command puts it in the chat box.
function twHowLines() {
  var ids = twSelected('all')
  var off = twOffModules()
  if (!ids.length) return [twLine([Text.of('This is a test world. Every test module is switched off, so there is nothing to run.').white()])].concat(twOffLines(off))
  return [twLine([
    Text.of('This is a test world. ').white(),
    Text.of('/testworld start').aqua().underlined().clickSuggestCommand('/testworld start').hover(Text.of('Click to put it in the chat box')),
    Text.of(' runs its ' + ids.length + ' test' + (ids.length == 1 ? '' : 's') + ' at once (about ' + twMinutes(ids, false) + ' min); ').white(),
    Text.of('/testworld watch start').aqua().underlined().clickSuggestCommand('/testworld watch start').hover(Text.of('Click to put it in the chat box')),
    Text.of(' runs them one after another and takes you to each one\'s setup to watch (about ' + twMinutes(ids, true) + ' min).').white()
  ])].concat(twOffLines(off))
}

// What a player is told when a run ends, or on joining after it.
function twFinishedLines(server, report) {
  return [twLinkLine(server, report)].concat(twJudgmentLines(report))
}

// Chat must never stop a run: a message that fails to build or send is logged and skipped.
function twSafe(fn) { try { fn() } catch (err) { twLog('a chat message failed: ' + err) } }

function twTellAll(server, component) {
  var players = server.getPlayerList().getPlayers()
  for (var i = 0; i < players.size(); i++) players.get(i).sendSystemMessage(component)
}

function twEnd(server, run) {
  run.finished = new Date().toISOString()
  twWrite(server, run)
  run.plots.forEach(function (p) { twCmd(server, TW_LAB, 'forceload remove ' + p.x + ' ' + p.z) })
  twData(server).remove(TW_KEY_RUNNING)
  var report = twReport(server, run)
  twLog('run ' + run.id + ' finished: ' + twCountsText(report.counts))
  TW_RUN = null
  twSafe(function () { twFinishedLines(server, report).forEach(function (l) { twTellAll(server, l) }) })
}

// --- Modules (rule 4; modules.js) ---

// A test's module: the letters at the start of its id (A2 -> A).
function twModuleOf(id) {
  var m = String(id).match(/^[A-Za-z]+/)
  return m ? m[0].toUpperCase() : ''
}

// On unless modules.js has a line for it that says off: a test with no module line is never left out unnoticed.
function twModuleOn(key) {
  var mod = TEST_WORLD_MODULES[key]
  return !mod || mod.on !== false
}

// Declared modules that are off and have tests: what a plain run leaves out, for chat and the results file.
function twOffModules() {
  var ids = Object.keys(TEST_WORLD_TESTS)
  return Object.keys(TEST_WORLD_MODULES).sort().filter(function (k) {
    return !twModuleOn(k) && ids.some(function (id) { return twModuleOf(id) == k })
  }).map(function (k) { return { module: k, name: TEST_WORLD_MODULES[k].name || k, why: TEST_WORLD_MODULES[k].why || '' } })
}

// 'all': every test whose module is on. Otherwise a comma list, each a test id (run whatever its module says) or a
// module key (all of that module's tests, on or off: how a switched-off module is run on purpose).
function twSelected(request) {
  var ids = Object.keys(TEST_WORLD_TESTS).sort()
  if (request == 'all') return ids.filter(function (id) { return twModuleOn(twModuleOf(id)) })
  var want = request.split(',').map(function (s) { return s.trim().toUpperCase() })
  return ids.filter(function (id) { return want.indexOf(id.toUpperCase()) >= 0 || want.indexOf(twModuleOf(id)) >= 0 })
}

function twGateOpen(name) {
  // Gates for later tiers. 'spike-b' (B-089, prototypes/suite-spike/tier-b.md) is open while the file
  // minecraft/local/spike.json exists; a missing file reads as the text "null", an unreadable one keeps it shut.
  // Any other gate is unknown, so a test that requires it is skipped.
  if (name == 'spike-b') {
    try {
      var text = String(JsonIO.readString('local/spike.json'))
      return text != 'null' && text.length > 0
    } catch (err) { return false }
  }
  return false
}

function twStart(server, request) {
  if (TW_RUN != null) {
    TW_RUN.entries.forEach(function (e) { if (e.status == 'running') { e.status = 'error'; e.note = 'cut off: a new run started'; twCleanup(e) } })
    TW_RUN = null
  }
  var stamp = new Date().toISOString()
  // "watch:<tests>" from /testworld watch start: one test at a time, players taken to each; otherwise all at once.
  var watch = request.indexOf('watch:') == 0
  if (watch) request = request.substring('watch:'.length)
  // A plain run of everything leaves out the switched-off modules: named once, in chat and the results file.
  var run = { id: stamp.replace(/[:.]/g, '-'), started: stamp, finished: null, entries: [], tasks: [], plots: [], watch: watch, off: request == 'all' ? twOffModules() : [] }
  TW_RUN = run
  twData(server).putString(TW_KEY_RUNNING, run.id)
  twLog('run ' + run.id + ' starting (' + request + ') in copy ' + TW_COPY + (run.off.length ? '; switched off: ' + run.off.map(function (m) { return m.module }).join(', ') : ''))
  var plotIndex = 0
  twSelected(request).forEach(function (id) {
    var def = TEST_WORLD_TESTS[id]
    var entry = { def: def, status: 'running', note: '', rows: [], log: [], data: {}, startTick: twTick(server), ticks: null, plot: null, dim: null }
    run.entries.push(entry)
    // Rule 1: a test places its own setup and reads its own result; no setup or items are handed to the author.
    if (typeof def.run != 'function' || def.kit) {
      entry.status = 'error'
      entry.note = 'refused by rule 1: ' + (def.kit ? 'a test may not hand the author a kit of items' : 'a test needs run(t) to place its setup and read its result') + ' (prototypes/test-world/README.md)'
      entry.ticks = 0
      return
    }
    var gates = def.requires || []
    var closed = gates.filter(function (g) { return !twGateOpen(g) })
    if (closed.length) { entry.status = 'skipped'; entry.note = 'gate off: ' + closed.join(', '); entry.ticks = 0; return }
    entry.auto = true
    if (def.where != 'overworld') {
      entry.plot = { x: plotIndex * TW_PLOT_STRIDE, z: 0 }
      entry.dim = TW_LAB
      plotIndex++
      run.plots.push(entry.plot)
      var p = entry.plot
      twCmd(server, TW_LAB, 'forceload add ' + p.x + ' ' + p.z)
    } else entry.dim = 'minecraft:overworld'
  })
  // Once the plots are loaded: a watched run takes its tests one after another (the author's call, 2026-12-01: "I'd
  // like to be spawned at the first test, and teleported to each in series before they start"); a plain run starts
  // them all at once.
  // Rule 3 (fewest steps, least time): start as soon as every plot's chunk is loaded, checked every 2 ticks, rather
  // than after a fixed wait; TW_START_DELAY is only the ceiling.
  var begin = function () {
    if (run.watch) { twNext(server, run); return }
    run.entries.filter(function (e) { return e.status == 'running' }).forEach(function (entry) {
      entry.started = true
      twClearPlot(server, entry)
      twBegin(server, run, entry)
    })
  }
  var asked = twTick(server)
  var waitForPlots = function () {
    if (twPlotsLoaded(server, run) || twTick(server) - asked >= TW_START_DELAY) begin()
    else run.tasks.push({ at: twTick(server) + 2, entry: null, fn: waitForPlots })
  }
  run.tasks.push({ at: twTick(server) + 1, entry: null, fn: waitForPlots })
  twWrite(server, run)
  // A run whose every test ended at once (all skipped behind a closed gate, say) never sends its start message, so
  // name the switched-off modules here too.
  if (run.entries.every(function (e) { return e.status != 'running' })) {
    var off = run.off
    twEnd(server, run)
    twSafe(function () { twOffLines(off).forEach(function (l) { twTellAll(server, l) }) })
    return
  }
  twSafe(function () { twRunningLines(server, twReport(server, run)).forEach(function (l) { twTellAll(server, l) }) })
}

// Where a player watches a test from: a lab test's plot floor at its south edge, facing the rig; an overworld test's
// `visit` spot; or, for a test that must have nobody near (`watch: false`, A7), the overworld spawn. `test` is a
// report entry ({ id, plot }), so the join handler, which has only the report, can use it too.
function twWatchSpot(server, test) {
  var def = TEST_WORLD_TESTS[test.id] || {}
  if (test.plot) return { dim: test.plot.dimension, x: test.plot.x + 8.5, y: test.plot.y, z: test.plot.z + 14.5, look: ' 180 20', watch: true }
  if (def.watch !== false && def.visit) return { dim: def.visit.dimension, x: def.visit.x + 0.5, y: def.visit.y, z: def.visit.z + 0.5, look: '', watch: true }
  var over = twLevel(server, 'minecraft:overworld')
  var s = over.getSharedSpawnPos()
  return { dim: 'minecraft:overworld', x: s.getX() + 0.5, y: s.getY(), z: s.getZ() + 0.5, look: '', watch: def.watch !== false }
}

function twTeleport(server, who, spot) {
  twCmd(server, spot.dim, 'tp ' + who + ' ' + spot.x + ' ' + spot.y + ' ' + spot.z + spot.look)
}

// Whether every plot this run force-loads has its chunk in memory, so setblock and fill can reach it.
function twPlotsLoaded(server, run) {
  // A throw here only means the check can't be made: the runner then waits out TW_START_DELAY, as it used to.
  try {
    var lab = twLevel(server, TW_LAB)
    if (lab == null) return false
    var source = lab.getChunkSource()
    return run.plots.every(function (p) { return source.getChunkNow(p.x >> 4, p.z >> 4) != null })
  } catch (err) { return false }
}

// A lab test's plot, emptied, with a stone floor to build on and to stand on when watching (the lab is void).
function twClearPlot(server, entry) {
  if (!entry.plot) return
  var p = entry.plot
  twCmd(server, TW_LAB, 'fill ' + p.x + ' ' + TW_BASE_Y + ' ' + p.z + ' ' + (p.x + TW_PLOT_SIZE - 1) + ' ' + (TW_BASE_Y + TW_PLOT_SIZE - 1) + ' ' + (p.z + TW_PLOT_SIZE - 1) + ' minecraft:air')
  twCmd(server, TW_LAB, 'fill ' + p.x + ' ' + (TW_BASE_Y - 1) + ' ' + p.z + ' ' + (p.x + TW_PLOT_SIZE - 1) + ' ' + (TW_BASE_Y - 1) + ' ' + (p.z + TW_PLOT_SIZE - 1) + ' minecraft:stone')
}

// In a watched run, the next test in id order: clear its plot, take every player to watch it, say so, and start it a few seconds later.
function twNext(server, run) {
  if (TW_RUN !== run) return
  var entry = run.entries.filter(function (e) { return e.status == 'running' && !e.started })[0]
  if (!entry) return
  entry.started = true
  var spot
  // A throw here would leave the queued tests waiting with no timeout: close this test as an error instead, which
  // moves the run on to the next (twFinish calls twNext again).
  try {
    twClearPlot(server, entry)
    spot = twWatchSpot(server, { id: entry.def.id, plot: entry.plot ? { dimension: TW_LAB, x: entry.plot.x, y: TW_BASE_Y, z: entry.plot.z } : null })
    twTeleport(server, '@a', spot)
  } catch (err) {
    twLog('could not set up ' + entry.def.id + ' for watching: ' + err)
    twFinish(server, run, entry, 'error', 'the runner could not set it up for watching: ' + err)
    return
  }
  twWrite(server, run)
  twSafe(function () {
    var mins = Math.max(1, Math.round((entry.def.expect || 60) / 60))
    twTellAll(server, twLine(spot.watch
      ? [Text.of('Next: ' + entry.def.id + ' ').white(), Text.of('(' + (entry.def.title || '') + ')').gray(), Text.of(', starting in ' + Math.round(TW_WATCH_DELAY / 20) + ' s; you are at its setup.').white()]
      : [Text.of('Next: ' + entry.def.id + ' ').white(), Text.of('(' + (entry.def.title || '') + ')').gray(), Text.of(' runs far from here and needs nobody near it, so you wait at spawn: about ' + mins + ' min.').white()]))
  })
  run.tasks.push({ at: twTick(server) + TW_WATCH_DELAY, entry: entry, fn: function () { twBegin(server, run, entry) } })
}

function twBegin(server, run, entry) {
  entry.startTick = twTick(server)
  var t = twContext(server, run, entry)
  entry.t = t
  var timeout = entry.def.timeout || TW_DEFAULT_TIMEOUT
  run.tasks.push({ at: twTick(server) + timeout, entry: entry, fn: function () { t.fail('timed out after ' + Math.round(timeout / 20) + ' s') } })
  try { entry.def.run(t) } catch (err) { twFinish(server, run, entry, 'error', String(err)) }
}

// --- Events ---

// Nothing runs on load any more (the author's call, 2026-12-01: "Don't start fully automatic any more on world
// join"): runs start with /testworld start or /testworld watch start. Loading still puts back what a test left changed when it
// was cut off where its cleanup(t) could not run (the world closed or scripts reloaded mid-run): each such test
// registers a restore list of commands here, under the persistentData flag it sets while it runs. The same lists are
// applied when a cut-off run is noticed in the tick handler.
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES

ServerEvents.loaded(function (e) {
  var server = e.server
  if (!twActive(server)) return
  twApplyRestores(server)
  twData(server).remove(TW_KEY_BEAT)
  twLog('test world loaded; /testworld start or /testworld watch start runs the tests')
})

ServerEvents.tick(function (e) {
  var server = e.server
  var pd = twData(server)
  var now = twTick(server)
  if (TW_RUN != null) {
    pd.putInt(TW_KEY_BEAT, now)
    var due = TW_RUN.tasks.filter(function (k) { return k.at <= now })
    if (due.length) {
      var run = TW_RUN
      // A task leaves the list only as it runs. An error thrown while Rhino converts an argument passes every catch and ends this
      // handler: the tasks after it then come a tick later, where they were lost before (C2 waited for ever after a fault in C3).
      due.forEach(function (k) {
        if (TW_RUN !== run) return
        run.tasks.splice(run.tasks.indexOf(k), 1)
        if (k.entry != null && k.entry.status != 'running') return
        try { k.fn() } catch (err) { if (k.entry != null) twFinish(server, run, k.entry, 'error', String(err)) }
      })
    }
  }
  if (pd.contains(TW_KEY_REQUEST)) {
    if (!twActive(server)) { pd.remove(TW_KEY_REQUEST); return }
    var request = String(pd.getString(TW_KEY_REQUEST))
    pd.remove(TW_KEY_REQUEST)
    pd.putInt(TW_KEY_BEAT, now)
    twStart(server, request)
    return
  }
  // A run another copy started has stopped beating (scripts reloaded, or the world was closed mid-run).
  if (TW_RUN == null && pd.contains(TW_KEY_RUNNING) && (now % 20) == 0) {
    var beat = pd.contains(TW_KEY_BEAT) ? Number(pd.getInt(TW_KEY_BEAT)) : -1
    if (beat > now || now - beat > TW_STALE_BEAT) {
      var report = twReadJson(server, TW_KEY_REPORT, null)
      pd.remove(TW_KEY_RUNNING)
      twApplyRestores(server)
      if (report == null) return
      report.tests.forEach(function (t) { if (t.status == 'running') { t.status = 'error'; t.note = 'cut off: scripts were reloaded or the world closed mid-run' } })
      report.finished = new Date().toISOString()
      report.counts = {}
      report.tests.forEach(function (t) { report.counts[t.status] = (report.counts[t.status] || 0) + 1 })
      var text = JSON.stringify(report)
      pd.putString(TW_KEY_REPORT, text)
      try { JsonIO.write(twReportPath(server), TwJsonParser.parseString(text)) } catch (err) { twLog('could not write the results file: ' + err) }
      twLog('run ' + report.run + ' was cut off; /testworld start runs the tests again')
      twSafe(function () { twTellAll(server, twLinkLine(server, report)) })
    }
  }
})

PlayerEvents.loggedIn(function (e) {
  var server = e.server
  if (!twActive(server)) return
  var report = twReadJson(server, TW_KEY_REPORT, null)
  var running = report != null && !report.finished && twData(server).contains(TW_KEY_RUNNING)
  twSafe(function () {
    // During a run: how far along it is. Otherwise: the last run's results, if any, and how to start one.
    var lines = running ? twRunningLines(server, report) : (report != null && report.finished ? twFinishedLines(server, report) : []).concat(twHowLines())
    lines.forEach(function (l) { e.player.sendSystemMessage(l) })
  })
  // Joining a watched run: go to the test that is on now, as everyone else did when it started.
  if (running && report.watch) {
    var current = report.tests.filter(function (t) { return t.status == 'running' && t.started })[0]
    if (current) {
      try { twTeleport(server, e.player.getGameProfile().getName(), twWatchSpot(server, current)) } catch (err) { twLog('could not move a joining player to ' + current.id + ': ' + err) }
    }
  }
})

// --- /test ---
// /testworld start [tests]: every test (or those named, comma-separated) at once, each on its own plot.
// /testworld watch start [tests]: one after another, with every player taken to each test's setup before it starts.
// /testworld status: the last results link. /testworld goto <test>: a test's setup.
// Vanilla's own /test (GameTest) is registered only in a development environment (Commands, IS_RUNNING_IN_IDE) and
// NeoForge's only with GameTest switched on, so the name is free in this pack.

function twCommandRun(ctx, request, watch) {
  var server = ctx.source.getServer()
  if (!twActive(server)) { ctx.source.sendFailure(Text.of('Not a test world.')); return 0 }
  var ids = twSelected(request)
  if (!ids.length && request == 'all') {
    var off = twOffModules().map(function (m) { return m.module })
    ctx.source.sendFailure(Text.of('Every test module is switched off, so there is nothing to run.' + (off.length ? ' To run one anyway: /testworld start ' + off[0] + ' (modules: ' + off.join(', ') + ').' : '')))
    return 0
  }
  if (!ids.length) { ctx.source.sendFailure(Text.of('No test or module called ' + request + '. Tests: ' + Object.keys(TEST_WORLD_TESTS).sort().join(', ') + '; modules: ' + Object.keys(TEST_WORLD_MODULES).sort().join(', '))); return 0 }
  twData(server).putString(TW_KEY_REQUEST, (watch ? 'watch:' : '') + request)
  ctx.source.sendSystemMessage(Text.of('[Test world] Starting ' + ids.join(', ') + (watch ? ', one after another' : '') + '.'))
  return 1
}

function twCommandStatus(ctx) {
  var server = ctx.source.getServer()
  if (!twActive(server)) { ctx.source.sendFailure(Text.of('Not a test world.')); return 0 }
  var report = twReadJson(server, TW_KEY_REPORT, null)
  if (report == null) { ctx.source.sendSystemMessage(Text.of('[Test world] No run yet.')); return 1 }
  ctx.source.sendSystemMessage(twLinkLine(server, report))
  return 1
}

function twCommandGoto(ctx) {
  var server = ctx.source.getServer()
  if (!twActive(server)) { ctx.source.sendFailure(Text.of('Not a test world.')); return 0 }
  var id = String(TwString.getString(ctx, 'test')).toUpperCase()
  var report = twReadJson(server, TW_KEY_REPORT, null)
  var test = report == null ? null : report.tests.filter(function (t) { return String(t.id).toUpperCase() == id })[0]
  var def = test == null ? null : TEST_WORLD_TESTS[test.id]
  if (test == null || (!test.plot && !(def && def.visit))) { ctx.source.sendFailure(Text.of('No place recorded for ' + id + '.')); return 0 }
  var player = ctx.source.getPlayerOrException()
  // Both dimensions are void: land on the plot's stone floor, at its south edge facing the rig, or exactly on an
  // overworld test's own visiting spot (its `visit`, which the test builds a floor under). Asked for by name, this
  // goes to the visit spot even for a test that is not watched during the run.
  var spot = test.plot ? twWatchSpot(server, test) : { dim: def.visit.dimension, x: def.visit.x + 0.5, y: def.visit.y, z: def.visit.z + 0.5, look: '' }
  twTeleport(server, player.getGameProfile().getName(), spot)
  return 1
}

function twCommandShowcase(ctx) {
  if (typeof twShowcaseBuild != 'function') { ctx.source.sendFailure(Text.of('Showcase script is not loaded.')); return 0 }
  return twShowcaseBuild(ctx)
}

// B-201: an old command name, kept for one release; it says the new name and runs nothing
var TwComponent = Java.loadClass('net.minecraft.network.chat.Component')
var TwBrig = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
function TwGone(oldName, newName) {
  return function (ctx) {
    ctx.source.sendFailure(TwComponent.literal('/' + oldName + ' is now /' + newName + ' (the old name is going away in the next release)'))
    return 0
  }
}

ServerEvents.commandRegistry(function (event) {
  // The tests to run: one id, or several joined by commas (a greedy string, since a single word can't hold commas).
  var start = function (watch) {
    return TwCommands.literal('start')
      .executes(function (ctx) { return twCommandRun(ctx, 'all', watch) })
      .then(TwCommands.argument('tests', TwString.greedyString())
        .executes(function (ctx) { return twCommandRun(ctx, String(TwString.getString(ctx, 'tests')).replace(/\s+/g, ''), watch) }))
  }
  event.register(TwCommands.literal('testworld')
    .requires(function (src) { return src.hasPermission(2) })
    .then(start(false))
    .then(TwCommands.literal('watch').then(start(true)))
    .then(TwCommands.literal('status').executes(function (ctx) { return twCommandStatus(ctx) }))
    .then(TwCommands.literal('goto')
      .then(TwCommands.argument('test', TwString.word())
        .executes(function (ctx) { return twCommandGoto(ctx) })))
    .then(TwCommands.literal('showcase').executes(function (ctx) { return twCommandShowcase(ctx) })))
  event.register(TwCommands.literal('test')
    .requires(function (src) { return src.hasPermission(2) })
    .executes(TwGone('test', 'testworld'))
    .then(TwCommands.argument('rest', TwBrig.greedyString()).executes(TwGone('test', 'testworld'))))
})
