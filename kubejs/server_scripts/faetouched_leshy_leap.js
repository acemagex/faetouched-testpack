// The Leshy's leap as one way of crossing the land (B-224): plain functions that decide nothing about when to leap.
//
//   leshyLeap(world, from, goal)
//     world  what the land is like, asked through these only (leshyWorld in faetouched_leshy.js; a test brings its own):
//              tops(x, z, high, low)      the heights at that point something can stand on, between the two, highest first
//              free(x, y, z, height, grow)  whether its box, that high and `grow` wider on each side, is clear of blocks and liquid
//              harm(x, y, z)              whether standing there would hurt it: lava, fire, cactus and the like, or a liquid
//              open(x, y, z, dx, dz, most)  how many blocks it could walk from there in that direction
//     from   { x, y, z, yaw, moving, past, clear }: where it is, its heading, whether it is in its sprint, the places it lately leapt
//            from, and how many blocks it could simply run toward the goal: a landing short of that is no crossing
//     goal   { x, y, z }
//   gives { ok: true, kind: 'leap', start, takeoff, land, ticks, left, plan } where `plan` is the text both sides play
//   (global.leshyPlan, startup_scripts/faetouched_leshy.js), ticks what it costs and left how far the goal still is after it;
//   or { ok: false, why } with the reason it got furthest before failing on.
//
// Climbing a ledge with its hands (B-226, not made) will be another function of the same shape. When it is there, set
// LESHY_LEAP.climbs: a ledge of up to three blocks is then climbed, and leapt only out of a sprint.

var LESHY_LEAP = {
  gravity: 0.055,        // blocks a tick, each tick; the game's own is 0.08. Heavier looked hurried, lighter floats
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
  tries: 8, look: 60,    // how many landings have their arcs flown, and how many are looked at at all
  climbs: false, climbMost: 3
}

var LESHY_WHY = ['nowhere in reach to stand', 'every landing is too near where it leapt before, no nearer the goal, or where it could as well run', 'every landing would hurt it, is too narrow, or has no room',
  'every landing is a dead end', 'no level run-up here', 'something is in the way of every arc']

// The flattest arc of `dist` blocks ahead and `rise` up: { ticks, ahead, up } or null. clear(arc) says whether it fits the land.
function leshyArc(rise, dist, clear) {
  var l = LESHY_LEAP, g = l.gravity
  for (var t = l.air[0]; t <= l.air[1]; t++) {
    var ahead = dist / t, up = rise / t + g * t / 2
    if (ahead > l.ahead[1]) continue
    if (ahead < l.ahead[0]) break
    if (rise > 0 && up * up / (2 * g) < rise + 1) continue // comes down onto a ledge, from a block over it at least
    var arc = { ticks: t, ahead: ahead, up: up }
    if (clear(arc)) return arc
  }
  return null
}

// Whether it can stand there: ground under all of its box and half a block round it, as high everywhere, and nothing that hurts.
function leshyStands(world, x, y, z, round) {
  for (var i = -1; i <= 1; i++) for (var k = -1; k <= 1; k++) {
    var px = x + i * round, pz = z + k * round, tops = world.tops(px, pz, y + 0.05, y - 0.55)
    if (tops.length == 0 || world.harm(px, tops[0], pz)) return false
  }
  return true
}

function leshyLeap(world, from, goal) {
  var l = LESHY_LEAP, plans = global.leshyPlan, kind = from.moving ? 'run' : 'stand', runUp = plans.runUp(kind)
  var gx = goal.x - from.x, gz = goal.z - from.z, gap = Math.sqrt(gx * gx + gz * gz), got = 0
  var fail = function (stage) { if (stage > got) got = stage }
  var left = function (x, y, z) { return Math.sqrt((goal.x - x) * (goal.x - x) + (goal.y - y) * (goal.y - y) + (goal.z - z) * (goal.z - z)) }
  var now = left(from.x, from.y, from.z), found = []
  if (gap < 0.5) return { ok: false, why: 'it is there' }
  var base = Math.atan2(gz, gx)
  l.turns.forEach(function (turn) {
    var a = base + turn * Math.PI / 180, dx = Math.cos(a), dz = Math.sin(a)
    var yaw = a * 180 / Math.PI - 90, off = Math.abs((((yaw - from.yaw) % 360) + 540) % 360 - 180)
    if (off > l.turnMost[kind]) return
    for (var d = l.reach[0]; d <= l.reach[1]; d++) {
      var x = from.x + dx * (runUp + d), z = from.z + dz * (runUp + d)
      world.tops(x, z, from.y + l.up, from.y - l.down).forEach(function (y) {
        // how near the goal it is once the landing has carried it on
        var rise = y - from.y, on = plans.after(rise >= l.feetFrom ? 'feet' : 'hands'), rest = left(x + dx * on, y, z + dz * on)
        if (l.climbs && !from.moving && rise > 0.5 && rise <= l.climbMost) return
        if (now - rest < l.nearer || (runUp + d) * Math.cos(turn * Math.PI / 180) < (from.clear || 0) + 1) { fail(1); return }
        if (from.past.some(function (p) { return Math.abs(p.x - x) + Math.abs(p.z - z) < l.apart && Math.abs(p.y - y) < 3 })) { fail(1); return }
        // nearest the goal first; of two as near, the shorter and straighter leap
        found.push({ x: x, y: y, z: z, dx: dx, dz: dz, yaw: yaw, d: d, rise: rise, left: rest, score: rest + d * 0.05 + Math.abs(turn) * 0.02 + Math.abs(rise) * 0.02 })
      })
    }
  })
  found.sort(function (a, b) { return a.score - b.score })
  var runs = {}, tried = 0, best = null
  for (var i = 0; i < found.length && i < l.look && tried < l.tries && best == null; i++) {
    var c = found[i], land = c.rise >= l.feetFrom ? 'feet' : 'hands', after = plans.after(land)
    if (!leshyStands(world, c.x, c.y, c.z, 1.45) || !world.free(c.x, c.y, c.z, 4.95, 0)) { fail(2); continue }
    // the landing clip carries it on over level ground; past that it must be able to go on
    var level = true
    for (var s = 0.5; s < after + 0.5 && level; s += 0.5) { // by halves: on a slant a box passes a corner between two whole blocks
      var over = Math.min(s, after), px = c.x + c.dx * over, pz = c.z + c.dz * over
      level = leshyStands(world, px, c.y, pz, 0.95) && world.free(px, c.y, pz, 4.95, l.margin)
    }
    if (!level) { fail(2); continue }
    var ex = c.x + c.dx * after, ez = c.z + c.dz * after, there = c.left < 3
    if (!there && world.open(ex, c.y, ez, c.dx, c.dz, l.runOut[land]) < l.runOut[land] - 0.01) { fail(3); continue }
    var out = c.rise < -l.up ? l.wayOutDeep : l.wayOut
    if (!there && ![0, 45, -45, 90, -90, 135, -135, 180].some(function (t) {
      var r = t * Math.PI / 180, wx = c.dx * Math.cos(r) - c.dz * Math.sin(r), wz = c.dx * Math.sin(r) + c.dz * Math.cos(r)
      return world.open(ex, c.y, ez, wx, wz, out) >= out - 0.01
    })) { fail(3); continue }
    var key = c.dx + ' ' + c.dz
    if (runs[key] == null) {
      runs[key] = true
      for (var r = 0; r < runUp + 0.5; r += 0.5) {
        var at = Math.min(r, runUp), ux = from.x + c.dx * at, uz = from.z + c.dz * at
        // at the take-off only its middle needs ground: it leaves from the edge
        if (!world.free(ux, from.y, uz, 4.95, 0) || !leshyStands(world, ux, from.y, uz, at > runUp - 1 ? 0 : 0.5)) { runs[key] = false; break }
      }
    }
    if (!runs[key]) { fail(4); continue }
    var ox = from.x + c.dx * runUp, oz = from.z + c.dz * runUp
    tried++
    var arc = leshyArc(c.rise, c.d, function (arc) {
      for (var t = 0.5; t < arc.ticks; t += 0.5) {
        var y = from.y + arc.up * t - l.gravity * t * t / 2
        if (!world.free(ox + c.dx * arc.ahead * t, y, oz + c.dz * arc.ahead * t, l.height, l.margin)) return false
      }
      return true
    })
    if (arc == null) { fail(5); continue }
    best = { ok: true, kind: 'leap', start: { x: from.x, y: from.y, z: from.z }, takeoff: { x: ox, y: from.y, z: oz }, land: { x: c.x, y: c.y, z: c.z }, left: c.left,
      feet: land == 'feet', yaw: c.yaw,
      plan: plans.write({ x: from.x, y: from.y, z: from.z, dx: c.dx, dz: c.dz, kind: kind, ticks: arc.ticks, ahead: arc.ahead, up: arc.up, land: land }) }
    best.ticks = plans.read(best.plan).end
  }
  return best != null ? best : { ok: false, why: LESHY_WHY[got] }
}
