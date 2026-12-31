// Create's fans move gas (knowledge/gameplay/gases/machines-and-gear.md, "Create fans, nozzles & filters").
// A running encased fan carries the gas in its straight current one cell a step. With Create's nozzle on its front it draws
// the gas around the nozzle in and passes it out through its other faces, collectors first, or it drives the gas away.
// Create says how fast a fan turns, where it blows and how far; Effluvia (the script object) moves the gas and holds what a
// fan carries, so that it neither rises nor sinks. A compatibility mod, Cotter, is to take this file over.

var FAN_ID = 'create:encased_fan'
var FAN_NOZZLE_ID = 'create:nozzle'
var FAN_COLLECTOR_ID = 'faetouched:gas_collector'
var FAN_RPM_FULL = 256
var FAN_PACE_SLOW = 12 // ticks between steps at the slowest, and at FAN_RPM_FULL
var FAN_PACE_FAST = 2
var FAN_IDLE = 20 // a fan that finds no gas looks again after so many ticks
var FAN_SCAN = 100 // the chunks round each player are searched for fans about this often
var FAN_SCAN_CHUNKS = 6
var FAN_READS = 512 // cells all fans together may look at in a tick; a step that could need more waits a tick
var FAN_NOZZLE_READS = 256 // cells a nozzle's search looks at
var FAN_EDGE_READS = 32 // and past its region, to push gas out
var FAN_NOZZLE_WORST = FAN_NOZZLE_READS + FAN_EDGE_READS + 38
var FAN_LAYER_MB = 125
var FAN_INTAKE = 8 // layers a nozzle draws in one step at most
var FAN_STEPS = [[0, 1, 0], [0, -1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]]
var FanSet = Java.loadClass('java.util.HashSet')

var fanWorlds = {} // dimension -> { list, byKey, turn }: the fans known there
var fanReads = 0 // this tick
var fanScanTurn = 0

function fanKey(p) { return p.getX() + ',' + p.getY() + ',' + p.getZ() }
function fanSteps(p) { return FAN_STEPS.map(s => p.offset(s[0], s[1], s[2])) }

// Only from a chunk that is ready: getBlockState would stop the server until it is.
function fanChunk(level, p) { return level.getChunkSource().getChunkNow(p.getX() >> 4, p.getZ() >> 4) }
function fanBlock(level, p) {
  var chunk = fanChunk(level, p)
  return chunk == null ? '' : String(chunk.getBlockState(p).getId())
}

// One cell as the fans see it: open to gas or not, and what is in it. Kept up to date by fanMove.
function fanCell(level, p) {
  fanReads++
  var is = String(Effluvia.cellAt(level, p))
  if (is != 'gas') return { pos: p, open: is == 'open', gas: null, layers: 0 }
  return { pos: p, open: true, gas: String(Effluvia.gasAt(level, p)), layers: Number(Effluvia.layersAt(level, p)) }
}
function fanRoom(a, b) { return a.layers > 0 && b.open && (b.layers == 0 || b.gas == a.gas) ? 8 - b.layers : 0 }
function fanTook(a, n) {
  a.layers -= n
  if (a.layers <= 0) { a.layers = 0; a.gas = null }
}
function fanMove(level, a, b, most) {
  var want = Math.min(a.layers, fanRoom(a, b), most)
  if (want <= 0) return 0
  var moved = Number(Effluvia.move(level, a.pos, b.pos, want))
  if (moved <= 0) return 0
  b.gas = a.gas
  b.layers += moved
  fanTook(a, moved)
  return moved
}

// --- What one fan is and does ---

function fanPace(rpm) { return Math.round(FAN_PACE_SLOW - (FAN_PACE_SLOW - FAN_PACE_FAST) * Math.min(rpm / FAN_RPM_FULL, 1)) }

// What Create says of the fan now, or null if there is none. shape: everything whose change lets go of what the fan holds.
function fanNow(level, pos) {
  if (fanBlock(level, pos) != FAN_ID) return null
  var be = fanChunk(level, pos).getBlockEntity(pos)
  if (be == null) return null
  var rpm = Math.abs(Number(be.getSpeed()))
  var air = be.airCurrent
  if (rpm == 0 || air == null || air.direction == null) return { rpm: 0 }
  var nozzle = fanBlock(level, pos.relative(air.direction)) == FAN_NOZZLE_ID
  var now = { rpm: rpm, dir: air.direction, pushing: air.pushing == true, nozzle: nozzle, reach: Math.floor(Number(nozzle ? be.getMaxDistance() : air.maxDistance)) }
  now.shape = [String(now.dir), now.pushing, nozzle, now.reach].join(' ')
  return now
}

function fanRelease(level, f) {
  var seen = {}
  f.held.concat(f.heldBefore).forEach(p => {
    if (seen[fanKey(p)]) return
    seen[fanKey(p)] = true
    Effluvia.release(level, p)
  })
  f.held = []
  f.heldBefore = []
}
// Held a little past the fan's next step, so a step that waits a tick for its reads loses nothing.
function fanHold(level, f, cells) {
  f.heldBefore = f.held
  f.held = cells.filter(c => c.layers > 0).map(c => c.pos)
  f.held.forEach(p => { Effluvia.hold(level, p, f.pace + 2) })
}

// A straight current, the cells downstream first. Its last cell is not held, so gas that leaves it is free again. A pushing
// current also puts gas out past its end. Returns whether there was gas.
function fanStraight(level, f, now) {
  var line = []
  var p = f.pos
  for (var i = 0; i < now.reach + (now.pushing ? 1 : 0); i++) { p = p.relative(now.dir); line.push(fanCell(level, p)) }
  var own = line.slice(0, now.reach)
  if (!own.some(c => c.layers > 0)) return false
  if (now.pushing) for (var u = own.length - 1; u >= 0; u--) fanMove(level, own[u], line[u + 1], 8)
  else for (var d = 1; d < own.length; d++) fanMove(level, own[d], own[d - 1], 8)
  fanHold(level, f, now.pushing ? own.slice(0, -1) : own.slice(1))
  return true
}

// The cells round a nozzle that gas can reach it from, nearest first: through air and gas, within the fan's reach of the nozzle
// or in the 3 x 3 x 3 cube round the fan, so that it reaches behind itself too. The fan's own faces are its outlets and stay out.
function fanRegion(level, f, now, nozzle) {
  var cells = []
  var seen = {}
  var rings = [] // cell numbers, by distance from the nozzle
  var before = fanReads
  var visit = (p, steps, parent, ring) => {
    var k = fanKey(p)
    if (seen[k] !== undefined) return
    var c = fanCell(level, p)
    seen[k] = c.open ? cells.length : -1
    if (!c.open) return
    c.steps = steps
    c.parent = parent
    while (rings.length <= ring) rings.push([])
    rings[ring].push(cells.length)
    cells.push(c)
  }
  seen[fanKey(nozzle)] = -1
  seen[fanKey(f.pos)] = -1
  fanSteps(f.pos).forEach(p => { seen[fanKey(p)] = -1 })
  fanSteps(nozzle).forEach(p => { visit(p, 1, -1, 1) })
  for (var r = 1; r < rings.length; r++) {
    for (var q = 0; q < rings[r].length; q++) {
      var from = cells[rings[r][q]]
      fanSteps(from.pos).forEach(p => {
        if (fanReads - before >= FAN_NOZZLE_READS) return
        var far = Math.abs(p.getX() - nozzle.getX()) + Math.abs(p.getY() - nozzle.getY()) + Math.abs(p.getZ() - nozzle.getZ())
        var byFan = Math.max(Math.abs(p.getX() - f.pos.getX()), Math.abs(p.getY() - f.pos.getY()), Math.abs(p.getZ() - f.pos.getZ())) <= 1
        if (far <= now.reach || byFan) visit(p, from.steps + 1, rings[r][q], Math.max(far, r))
      })
    }
  }
  return { cells: cells, seen: seen }
}

// Layers a pulling nozzle may draw in this step: |RPM| / 2 mB a tick, as a Create pump, and never less than one.
function fanIntake(f, rpm) {
  var mb = f.carry + Math.max(FAN_LAYER_MB, rpm * 0.5 * f.pace)
  var layers = Math.min(FAN_INTAKE, Math.floor(mb / FAN_LAYER_MB))
  f.carry = Math.min(mb - layers * FAN_LAYER_MB, FAN_LAYER_MB - 1)
  return layers
}

// One layer of a cell out through the fan: into a collector that takes it, else into an open face, each kind in turn.
function fanOut(level, f, faces, cell) {
  for (var kind = 0; kind < 2; kind++) {
    for (var i = 0; i < faces.length; i++) {
      var face = faces[(f.turn[kind] + i) % faces.length]
      if (face.collector != (kind == 0)) continue
      if (face.collector ? Number(Effluvia.move(level, cell.pos, face.pos, 1)) > 0 : fanMove(level, cell, face, 1) > 0) {
        if (face.collector) fanTook(cell, 1)
        f.turn[kind] = (f.turn[kind] + i + 1) % faces.length
        return true
      }
    }
  }
  return false
}

function fanPull(level, f, now, nozzle, cells) {
  var faces = fanSteps(f.pos).filter(p => fanKey(p) != fanKey(nozzle)).map(p => {
    var collector = fanBlock(level, p) == FAN_COLLECTOR_ID
    var face = collector ? { pos: p } : fanCell(level, p)
    face.collector = collector
    return face
  })
  var left = fanIntake(f, now.rpm)
  cells.filter(c => c.steps == 1 && c.layers > 0).sort((a, b) => b.layers - a.layers).forEach(c => {
    while (left > 0 && c.layers > 0 && fanOut(level, f, faces, c)) left--
  })
  // Then all the rest one step nearer.
  cells.forEach(c => { if (c.parent >= 0) fanMove(level, c, cells[c.parent], 8) })
}

// Every gas cell, the farthest first, one step away from the nozzle: straight out where it can, else any way that leads away.
function fanPush(level, now, nozzle, region) {
  var edge = 0
  region.cells.filter(c => c.layers > 0).sort((a, b) => b.steps - a.steps).forEach(c => {
    var off = [c.pos.getX() - nozzle.getX(), c.pos.getY() - nozzle.getY(), c.pos.getZ() - nozzle.getZ()]
    var far = Math.max(Math.abs(off[0]), Math.abs(off[1]), Math.abs(off[2]))
    var straight = []
    var other = []
    FAN_STEPS.forEach(s => {
      var p = c.pos.offset(s[0], s[1], s[2])
      var k = fanKey(p)
      if (region.seen[k] === undefined) {
        if (edge >= FAN_EDGE_READS) return
        edge++
        var past = fanCell(level, p)
        past.steps = c.steps + 1
        past.outside = true
        region.seen[k] = past.open ? region.cells.length : -1
        if (past.open) region.cells.push(past)
      }
      var to = region.cells[region.seen[k]]
      if (to === undefined || !(to.outside || to.steps == c.steps + 1) || fanRoom(c, to) <= 0) return
      var out = s[0] * off[0] + s[1] * off[1] + s[2] * off[2]
      if (out == far && far > 0) straight.push(to)
      else other.push(to)
    })
    var ways = straight.length > 0 ? straight : other
    if (ways.length > 0) fanMove(level, c, ways[Math.floor(Math.random() * ways.length)], 8)
  })
}

function fanNozzle(level, f, now) {
  var nozzle = f.pos.relative(now.dir)
  var region = fanRegion(level, f, now, nozzle)
  if (!region.cells.some(c => c.layers > 0)) return false
  if (now.pushing) fanPush(level, now, nozzle, region)
  else fanPull(level, f, now, nozzle, region.cells)
  fanHold(level, f, region.cells.filter(c => !c.outside))
  return true
}

function fanStep(level, f, time) {
  var now = fanNow(level, f.pos)
  if (now == null) { fanRelease(level, f); f.gone = true; return }
  if (now.rpm > 0 && fanReads + (now.nozzle ? FAN_NOZZLE_WORST : now.reach + 1) > FAN_READS) return
  if (now.shape !== f.shape) { fanRelease(level, f); f.shape = now.shape }
  if (now.rpm > 0) f.pace = fanPace(now.rpm)
  var gas = now.rpm > 0 && (now.nozzle ? fanNozzle(level, f, now) : fanStraight(level, f, now))
  if (!gas) { f.held = []; f.heldBefore = [] }
  f.next = time + (gas ? f.pace : FAN_IDLE)
}

// --- Which fans there are ---

function fanWorld(level) {
  var dim = String(level.getDimension())
  if (fanWorlds[dim] === undefined) fanWorlds[dim] = { list: [], byKey: {}, turn: 0 }
  return fanWorlds[dim]
}
function fanAdd(level, pos, time) {
  var world = fanWorld(level)
  var k = fanKey(pos)
  if (world.byKey[k] === undefined) {
    world.byKey[k] = { pos: pos.immutable(), next: time, pace: FAN_PACE_SLOW, carry: 0, turn: [0, 0], held: [], heldBefore: [], gone: false }
    world.list.push(world.byKey[k])
  }
  return world.byKey[k]
}

// One player's surroundings at a time. This finds the fans again after a restart, a /reload or a schematic.
function fanScan(server) {
  var players = server.getPlayerList().getPlayers()
  var n = players.size()
  if (n == 0 || Number(server.getTickCount()) % Math.max(1, Math.floor(FAN_SCAN / n)) != 0) return
  var player = players.get(fanScanTurn++ % n)
  var level = player.level
  var at = player.blockPosition()
  for (var x = -FAN_SCAN_CHUNKS; x <= FAN_SCAN_CHUNKS; x++) {
    for (var z = -FAN_SCAN_CHUNKS; z <= FAN_SCAN_CHUNKS; z++) {
      var chunk = level.getChunkSource().getChunkNow((at.getX() >> 4) + x, (at.getZ() >> 4) + z)
      if (chunk == null) continue
      var all = chunk.getBlockEntities().values().iterator()
      while (all.hasNext()) {
        var be = all.next()
        if (String(be.getBlockState().getId()) == FAN_ID) fanAdd(level, be.getBlockPos(), 0)
      }
    }
  }
}

// A fan or nozzle placed or broken: the fans beside it step at the next tick. The set is shared through the startup script,
// since a block event can reach another copy of this file than the tick does.
function fanChanged(e) {
  var set = global.faetouchedGasShared.get('fans')
  if (set == null) { set = new FanSet(); global.faetouchedGasShared.put('fans', set) }
  var pos = e.block.pos
  var dim = String(e.block.level.getDimension())
  set.add(dim + '|' + fanKey(pos))
  fanSteps(pos).forEach(p => { set.add(dim + '|' + fanKey(p)) })
}
function fanTakeChanged(level, time) {
  var set = global.faetouchedGasShared.get('fans')
  if (set == null || set.isEmpty()) return
  var dim = String(level.getDimension()) + '|'
  var all = set.iterator()
  while (all.hasNext()) {
    var entry = String(all.next())
    if (entry.indexOf(dim) != 0) continue
    all.remove()
    var at = entry.substring(dim.length).split(',')
    var pos = BlockPos.containing(Number(at[0]), Number(at[1]), Number(at[2]))
    if (fanBlock(level, pos) == FAN_ID || fanWorld(level).byKey[fanKey(pos)] !== undefined) fanAdd(level, pos, time).next = time
  }
}

if (Platform.isLoaded('effluvia')) {
  [FAN_ID, FAN_NOZZLE_ID].forEach(id => {
    BlockEvents.placed(id, fanChanged)
    BlockEvents.broken(id, fanChanged)
  })
  ServerEvents.tick(e => {
    fanReads = 0
    fanScan(e.server)
    e.server.getAllLevels().forEach(level => {
      var time = Number(level.getLevelData().getGameTime())
      fanTakeChanged(level, time)
      var world = fanWorld(level)
      var n = world.list.length
      if (n == 0) return
      var first = world.turn++ % n // so that the same fans aren't always the ones to wait
      for (var i = 0; i < n; i++) {
        var f = world.list[(first + i) % n]
        if (f.next <= time) fanStep(level, f, time)
      }
      world.list = world.list.filter(x => {
        if (x.gone) delete world.byKey[fanKey(x.pos)]
        return !x.gone
      })
    })
  })
}
