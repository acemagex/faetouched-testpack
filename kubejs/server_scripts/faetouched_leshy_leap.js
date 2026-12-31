// The Leshy's leap as one way of crossing the land (B-224): plain functions that decide nothing about when to leap.
//
//   leshyLeap(world, from, goal)   a search made step by step, for one takes too long for a tick (leshyAsk in faetouched_leshy.js):
//                                  each next() reads a little more of the land, and the last one gives the answer below.
//                                  leshyAtOnce(search) makes all of its steps and gives the answer
//     world  what the land is like, asked through these only (leshyWorld in faetouched_leshy.js; a test brings its own):
//              tops(x, z, high, low)      the heights at that point something can stand on, between the two, highest first
//              free(x, y, z, height, grow)  whether its box, that high and `grow` wider on each side, is clear of blocks and liquid
//              harm(x, y, z)              whether standing there would hurt it: lava, fire, cactus and the like, or a liquid
//              open(x, y, z, dx, dz, most)  how many blocks it could walk from there in that direction
//     from   { x, y, z, yaw, moving, past, clear }: where it is, its heading, whether it is in its sprint, the places it lately leapt
//            from, and how many blocks it could simply run toward the goal: a landing short of that is no crossing;
//            and gravity, where it is another than the one below
//     goal   { x, y, z }
//   gives { ok: true, kind: 'leap', start, takeoff, land, ticks, left, plan } where `plan` is the text both sides play
//   (global.leshyPlan, startup_scripts/faetouched_leshy.js), ticks what it costs and left how far the goal still is after it;
//   or { ok: false, why } with the reason it got furthest before failing on.
//
// Its other way up, climbing with its hands, is leshyClimb at the end of this file, asked first where it stands before a ledge.

var LESHY_LEAP = {
  gravity: 0.055,        // blocks a tick, each tick, unless its body file says another (way.leap.gravity). Heavier looked hurried, lighter floats
  air: [12, 34],         // ticks off the ground, least and most
  ahead: [0.30, 0.62],   // blocks a tick in the air
  up: 6, down: 12,       // the highest and the deepest landing
  reach: [4, 14],        // blocks from take-off to landing
  turns: [0, 12, -12, 24, -24], // degrees off its way to the goal; it turns to the line in the lead
  turnMost: { run: 40, stand: 16 }, // degrees it can turn in the lead, at 4 a tick
  feetFrom: 1.5,         // a landing this much higher is feet first, else hands first
  nearer: 3,             // blocks nearer its goal a leap must bring it
  apart: 4,              // blocks a landing keeps from the places it lately leapt from
  runOut: { hands: 5, feet: 2 }, // clear blocks past the landing
  wayOut: 6, wayOutDeep: 16, // blocks it must be able to walk off in some direction, unless the goal is there: more where it could not leap back up
  height: 4.3,           // its box in the air, high enough for its eyes: in a block they would count as walled in
  margin: 0.1,
  tries: 8, look: 60     // how many landings have their arcs flown, and how many are looked at at all
}

var LESHY_ROUND = [0, 45, -45, 90, -90, 135, -135, 180] // degrees off its way at which it looks for a way out
var LESHY_WHY = ['nowhere in reach to stand', 'every landing is too near where it leapt before, no nearer the goal, or where it could as well run', 'every landing would hurt it, is too narrow, or has no room',
  'every landing is a dead end', 'no level run-up here', 'something is in the way of every arc']

// The flattest arc of `dist` blocks ahead and `rise` up under the gravity `g`: { ticks, ahead, up } or null. clear(arc), a search too, says whether it fits the land.
function* leshyArc(rise, dist, g, clear) {
  var l = LESHY_LEAP
  for (var t = l.air[0]; t <= l.air[1]; t++) {
    var ahead = dist / t, up = rise / t + g * t / 2
    if (ahead > l.ahead[1]) continue
    if (ahead < l.ahead[0]) break
    if (rise > 0 && up * up / (2 * g) < rise + 1) continue // comes down onto a ledge, from a block over it at least
    var arc = { ticks: t, ahead: ahead, up: up }
    if (yield* clear(arc)) return arc
    yield
  }
  return null
}

function leshyAtOnce(search) {
  var step = search.next()
  while (!step.done) step = search.next()
  return step.value
}

// Whether it can stand there: ground under all of its box and half a block round it, as high everywhere, and nothing that hurts.
function leshyStands(world, x, y, z, round) {
  for (var i = -1; i <= 1; i++) for (var k = -1; k <= 1; k++) {
    var px = x + i * round, pz = z + k * round, tops = world.tops(px, pz, y + 0.05, y - 0.55)
    if (tops.length == 0 || world.harm(px, tops[0], pz)) return false
  }
  return true
}

function* leshyLeap(world, from, goal) {
  var l = LESHY_LEAP, plans = global.leshyPlan, kind = from.moving ? 'run' : 'stand', runUp = plans.runUp(kind)
  var gx = goal.x - from.x, gz = goal.z - from.z, gap = Math.sqrt(gx * gx + gz * gz), got = 0, gravity = from.gravity || l.gravity
  var fail = function (stage) { if (stage > got) got = stage }
  var left = function (x, y, z) { return Math.sqrt((goal.x - x) * (goal.x - x) + (goal.y - y) * (goal.y - y) + (goal.z - z) * (goal.z - z)) }
  var now = left(from.x, from.y, from.z), found = [], columns = [], idle = []
  if (gap < 0.5) return { ok: false, why: 'it is there' }
  var base = Math.atan2(gz, gx)
  for (var n = 0; n < l.turns.length; n++) {
    if (n > 0) yield
    var turn = l.turns[n], a = base + turn * Math.PI / 180, dx = Math.cos(a), dz = Math.sin(a)
    var yaw = a * 180 / Math.PI - 90, off = Math.abs((((yaw - from.yaw) % 360) + 540) % 360 - 180)
    if (off > l.turnMost[kind]) continue
    for (var d = l.reach[0]; d <= l.reach[1]; d++) {
      var x = from.x + dx * (runUp + d), z = from.z + dz * (runUp + d), feet = plans.after('feet'), hands = plans.after('hands')
      // no landing in this column can score lower than one level with both the goal and the take-off
      var rest = Math.min(left(x + dx * feet, goal.y, z + dz * feet), left(x + dx * hands, goal.y, z + dz * hands)), least = rest + d * 0.05 + Math.abs(turn) * 0.02
      // where a landing at any height is no nearer, or a place it could as well run to, there is nothing to read the land for
      var use = now - rest >= l.nearer && (runUp + d) * Math.cos(turn * Math.PI / 180) >= (from.clear || 0) + 1 ? columns : idle
      use.push({ x: x, z: z, dx: dx, dz: dz, yaw: yaw, turn: turn, d: d, nth: columns.length, least: least })
    }
  }
  var sound = function (c, y, k) {
    // how near the goal it is once the landing has carried it on
    var rise = y - from.y, on = plans.after(rise >= l.feetFrom ? 'feet' : 'hands'), rest = left(c.x + c.dx * on, y, c.z + c.dz * on)
    if (now - rest < l.nearer) { fail(1); return }
    if (from.past.some(function (p) { return Math.abs(p.x - c.x) + Math.abs(p.z - c.z) < l.apart && Math.abs(p.y - y) < 3 })) { fail(1); return }
    // nearest the goal first; of two as near, the shorter and straighter leap
    found.push({ x: c.x, y: y, z: c.z, dx: c.dx, dz: c.dz, yaw: c.yaw, d: c.d, rise: rise, left: rest, nth: c.nth * 100 + k, score: rest + c.d * 0.05 + Math.abs(c.turn) * 0.02 + Math.abs(rise) * 0.02 })
  }
  // The best landing not yet looked at, or null. Reading a column of land is what a look costs, so one is read only when it could
  // hold a better landing than the best in hand: they come in the order they would if all had been read first.
  columns.sort(function (a, b) { return a.least - b.least || a.nth - b.nth })
  var next = 0
  var nextBest = function* () {
    while (next < columns.length && (found.length == 0 || columns[next].least <= found[0].score)) {
      var c = columns[next++], had = found.length
      world.tops(c.x, c.z, from.y + l.up, from.y - l.down).forEach(function (y, k) { sound(c, y, k) })
      yield
      if (found.length > had) found.sort(function (a, b) { return a.score - b.score || a.nth - b.nth })
    }
    return found.length > 0 ? found.shift() : null
  }
  var runs = {}, tried = 0, best = null, c = null
  for (var i = 0; i < l.look && tried < l.tries && best == null && (c = yield* nextBest()) != null; i++) {
    var land = c.rise >= l.feetFrom ? 'feet' : 'hands', after = plans.after(land)
    if (!leshyStands(world, c.x, c.y, c.z, 1.45) || !world.free(c.x, c.y, c.z, 4.95, 0)) { fail(2); yield; continue }
    yield
    // the landing clip carries it on over level ground; past that it must be able to go on
    var level = true
    for (var s = 0.5; s < after + 0.5 && level; s += 0.5) { // by halves: on a slant a box passes a corner between two whole blocks
      var over = Math.min(s, after), px = c.x + c.dx * over, pz = c.z + c.dz * over
      level = leshyStands(world, px, c.y, pz, 0.95) && world.free(px, c.y, pz, 4.95, l.margin)
      yield
    }
    if (!level) { fail(2); continue }
    var ex = c.x + c.dx * after, ez = c.z + c.dz * after, there = c.left < 3
    if (!there && world.open(ex, c.y, ez, c.dx, c.dz, l.runOut[land]) < l.runOut[land] - 0.01) { fail(3); yield; continue }
    var out = c.rise < -l.up ? l.wayOutDeep : l.wayOut, leads = there
    for (var w = 0; w < LESHY_ROUND.length && !leads; w++) {
      yield
      var turned = LESHY_ROUND[w] * Math.PI / 180, wx = c.dx * Math.cos(turned) - c.dz * Math.sin(turned), wz = c.dx * Math.sin(turned) + c.dz * Math.cos(turned)
      leads = world.open(ex, c.y, ez, wx, wz, out) >= out - 0.01
    }
    if (!leads) { fail(3); continue }
    var key = c.dx + ' ' + c.dz
    if (runs[key] == null) {
      runs[key] = true
      for (var r = 0; r < runUp + 0.5; r += 0.5) {
        var at = Math.min(r, runUp), ux = from.x + c.dx * at, uz = from.z + c.dz * at
        // at the take-off only its middle needs ground: it leaves from the edge
        if (!world.free(ux, from.y, uz, 4.95, 0) || !leshyStands(world, ux, from.y, uz, at > runUp - 1 ? 0 : 0.5)) { runs[key] = false; break }
        yield
      }
    }
    if (!runs[key]) { fail(4); continue }
    var ox = from.x + c.dx * runUp, oz = from.z + c.dz * runUp
    tried++
    var arc = yield* leshyArc(c.rise, c.d, gravity, function* (arc) {
      for (var t = 0.5; t < arc.ticks; t += 0.5) {
        if (t % 5 == 0) yield
        var y = from.y + arc.up * t - gravity * t * t / 2
        if (!world.free(ox + c.dx * arc.ahead * t, y, oz + c.dz * arc.ahead * t, l.height, l.margin)) return false
      }
      return true
    })
    if (arc == null) { fail(5); continue }
    best = { ok: true, kind: 'leap', start: { x: from.x, y: from.y, z: from.z }, takeoff: { x: ox, y: from.y, z: oz }, land: { x: c.x, y: c.y, z: c.z }, left: c.left,
      feet: land == 'feet', yaw: c.yaw,
      plan: plans.write({ x: from.x, y: from.y, z: from.z, dx: c.dx, dz: c.dz, kind: kind, ticks: arc.ticks, ahead: arc.ahead, up: arc.up, gravity: gravity, land: land }) }
    best.ticks = plans.read(best.plan).end
  }
  // it says so if there was anywhere to stand at all
  for (var q = 0; best == null && got == 0 && q < idle.length; q++) {
    if (world.tops(idle[q].x, idle[q].z, from.y + l.up, from.y - l.down).length > 0) got = 1
    yield
  }
  return best != null ? best : { ok: false, why: LESHY_WHY[got] }
}

// ---- the climb ----
//
//   leshyClimb(world, from, goal)   a search with the same questions of the land and the same answers as leshyLeap's, for a ledge two or three
//                                   blocks up that it stands before (B-226). It walks the last steps to the foot of the ledge and
//                                   turns square to it, puts its hands on the edge, and is up after two or three seconds.

var LESHY_CLIMB = {
  high: [2, 3],          // the ledges there are clips for (assets/faetouched/gait/leshy.json, moves.climb_2 and climb_3)
  about: 0.1,            // and how much a ledge may differ from them: a path or a carpet on it
  near: 7,               // blocks from its middle to the ledge's face, at the most: from farther than it halts for a leap
  turnMost: 60,          // degrees the face may lie off its way to the goal; right under the goal, off its heading
  aside: [0, 0.5, -0.5, 1, -1], // blocks along the face it may step to find a place that is wide enough
  hands: 1,              // blocks to either side of its middle that its hands lie on the edge
  walk: 0.045, turn: 4,  // blocks and degrees a tick on its way to the foot of it: its walk's
  nearer: 1,             // blocks nearer its goal a climb must bring it
  apart: 2               // blocks a place it climbs to keeps from the last it climbed to: it came down from there
}
var LESHY_CLIMB_WHY = ['no ledge before it that it can climb', 'the ledge brings it no nearer', 'up there is no room, or something hurts', 'no way to the foot of the ledge']

function* leshyClimb(world, from, goal) {
  var c = LESHY_CLIMB, plans = global.leshyPlan, got = 0, best = null, gx = goal.x - from.x, gz = goal.z - from.z, gap = Math.sqrt(gx * gx + gz * gz)
  var fail = function (stage) { if (stage > got) got = stage }
  var left = function (x, y, z) { return Math.sqrt((goal.x - x) * (goal.x - x) + (goal.y - y) * (goal.y - y) + (goal.z - z) * (goal.z - z)) }
  var wide = Math.cos(c.turnMost * Math.PI / 180), now = left(from.x, from.y, from.z), sides = []
  ;[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
    var yaw = Math.atan2(d[1], d[0]) * 180 / Math.PI - 90, turn = ((yaw - from.yaw) % 360 + 540) % 360 - 180
    // right under the goal every side is as good, so there its own heading says which
    var toward = gap < 0.5 ? Math.cos(turn * Math.PI / 180) : (d[0] * gx + d[1] * gz) / gap
    if (toward >= wide - 0.001) sides.push({ x: d[0], z: d[1], yaw: yaw, turn: turn, toward: toward })
  })
  sides.sort(function (a, b) { return b.toward - a.toward })
  for (var s = 0; s < sides.length && best == null; s++) for (var i = 0; i < c.aside.length && best == null; i++) {
    var d = sides[s], ax = from.x - d.z * c.aside[i], az = from.z + d.x * c.aside[i], face = -1, rise = 0
    // the first face before it: ground as high as its own up to there, then the ledge
    for (var far = 0; far <= c.near && face < 0; far++) {
      // where the next whole block begins, that way
      var on = d.x != 0 ? (d.x > 0 ? Math.floor(ax) + far - ax : ax - Math.floor(ax) - 1 + far) : (d.z > 0 ? Math.floor(az) + far - az : az - Math.floor(az) - 1 + far)
      var tops = world.tops(ax + d.x * (on + 0.5), az + d.z * (on + 0.5), from.y + c.high[c.high.length - 1] + c.about, from.y - 0.55)
      yield
      if (tops.length == 0) break
      if (tops[0] > from.y + 0.6) { face = on; rise = tops[0] - from.y }
    }
    if (face < 0 || face > c.near) continue
    var high = c.high.filter(function (h) { return Math.abs(h - rise) <= c.about })[0]
    if (high == null) continue
    var top = from.y + rise, foot = face - plans.climbFrom(high), sx = ax + d.x * foot, sz = az + d.z * foot
    var hold = [-c.hands, 0, c.hands].every(function (k) {
      var over = world.tops(ax + d.x * (face + 0.24) - d.z * k, az + d.z * (face + 0.24) + d.x * k, top + 0.05, top - 0.05)
      return over.length > 0
    })
    yield
    if (!hold) continue
    var on2 = plans.climbOn(high), lx = sx + d.x * on2, lz = sz + d.z * on2, rest = left(lx, top, lz)
    if (now - rest < c.nearer || from.past.some(function (p) { return Math.abs(p.x - lx) + Math.abs(p.z - lz) < c.apart && Math.abs(p.y - top) < 1 })) { fail(1); continue }
    // up from the foot of it, then ahead over the edge
    if (!leshyStands(world, lx, top, lz, 0.95) || !world.free(sx, from.y, sz, rise + 4.95, 0) ||
      ![0.5, 1, 1.5, on2].every(function (a) { return world.free(sx + d.x * a, top, sz + d.z * a, 4.95, 0) })) { fail(2); yield; continue }
    // its last steps to the foot, in a straight line
    var wx = sx - from.x, wz = sz - from.z, steps = Math.sqrt(wx * wx + wz * wz), clear = true
    // slantwise its box passes a block's corner between two farther steps
    var stride = Math.min(Math.abs(wx), Math.abs(wz)) > 0.02 ? 0.1 : 0.5
    for (var q = 0; q < steps + stride && clear; q += stride) {
      yield
      var u = steps == 0 ? 1 : Math.min(1, q / steps), px = from.x + wx * u, pz = from.z + wz * u
      clear = world.free(px, from.y, pz, 4.95, stride < 0.5 && q > 0 ? 0.03 : 0) && leshyStands(world, px, from.y, pz, 0.5)
    }
    if (!clear) { fail(3); continue }
    best = { ok: true, kind: 'climb', start: { x: from.x, y: from.y, z: from.z }, land: { x: lx, y: top, z: lz }, left: rest, feet: true, yaw: d.yaw,
      plan: plans.write({ x: sx, y: from.y, z: sz, dx: d.x, dz: d.z, kind: 'climb', ticks: Math.max(plans.climbLead, Math.ceil(steps / c.walk), Math.ceil(Math.abs(d.turn) / c.turn)),
        ahead: wx * d.x + wz * d.z, up: rise, land: 'feet', side: wz * d.x - wx * d.z }) }
    best.ticks = plans.read(best.plan).end
  }
  return best != null ? best : { ok: false, why: LESHY_CLIMB_WHY[got] }
}
