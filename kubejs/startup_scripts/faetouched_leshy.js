// The Leshy (B-213): the pack's first creature of its own, registered through EntityJS (knowledge/mods/entityjs.md).
// What is here is its body: model, glow, clips, size, and a walk that keeps pace with its feet. Its behaviour
// (server_scripts/faetouched_leshy.js) is a placeholder; its fight, drops, sounds and spawning are the author's to
// design. It never spawns by itself: /leshy spawn or /summon.
//
// Its model, clips, glow texture and gait are written by `node tools/mob-export.js leshy`, never by hand. EntityJS finds
// them at its default paths, under assets/faetouched/: geo/entity/leshy.geo.json, animations/entity/leshy.animation.json
// and textures/entity/leshy.png.

// Its three paces, measured from their clips (assets/faetouched/gait/leshy.json). The creature moves at the speed a
// clip's planted foot goes back, so the clip always plays at its own speed: changing a running clip's speed in GeckoLib
// scales all the time it has played, and the pose jumps. Its movement_speed is the walk's; the server script raises it for the others.
var LeshyGait = JsonIO.read('kubejs/assets/faetouched/gait/leshy.json')
var LESHY_PACES = ['idle', 'walk', 'jog', 'sprint'] // slowest first
var LESHY_GLOW = 'faetouched:textures/entity/leshy_glow.png'
var LESHY_TURN = 4 // the most degrees it turns in a tick, while walking
// Which clip shows, on the player's computer. It is read from how far the creature really moved, whatever set its speed.
// GeckoLib changes clips by holding the pose it had and blending it to the next clip's first frame. So each pace is written
// as several copies of one loop, each starting at another point of the stride (animation.leshy.jog, .jog.1 to .jog.7), and
// the gait file says, for each change and each sixteenth of the stride it can come at: which copy to start, how many ticks to
// blend, and how many ticks to let the old clip run on first. tools/mob-paces.js works those out so that the feet slide least.
var leshyShown = {} // by the creature's UUID: the clip it shows and where in it GeckoLib is

function leshySpeedOf(pace) { return Number(LeshyGait.paces[pace].blocksPerTick) }

// The pace that fits a speed, from the one shown now: it changes once the speed is changeAt of the way to the next pace,
// either way, so a speed in between keeps what it has and never flickers. Between standing and the walk it is the gait
// file's step: blocks a tick above which it walks, and below which it stands again.
function leshyFits(pace, speed) {
  let at = LESHY_PACES.indexOf(pace), share = Number(LeshyGait.changeAt), here = 0, next = 0
  while (at < LESHY_PACES.length - 1) {
    here = leshySpeedOf(LESHY_PACES[at])
    next = leshySpeedOf(LESHY_PACES[at + 1])
    if (speed < (at == 0 ? Number(LeshyGait.step[0]) : here + share * (next - here))) break
    at++
  }
  while (at > 0) {
    here = leshySpeedOf(LESHY_PACES[at])
    next = leshySpeedOf(LESHY_PACES[at - 1])
    if (speed > (at == 1 ? Number(LeshyGait.step[1]) : here - share * (here - next))) break
    at--
  }
  return LESHY_PACES[at]
}

// One frame: gives the clip to show. now is GeckoLib's own clock for the creature, in ticks; fresh, whether the controller
// has not played anything yet; moved, the blocks it went in the tick numbered tick; turning, whether it turns on the spot;
// blend(ticks) sets how long the next change takes. It follows GeckoLib's clock by resetting where GeckoLib does:
// at a change, at the end of its blend, and each time a loop ends (AnimationController.process, 4.9.4).
function leshyClip(show, now, fresh, tick, moved, turning, blend) {
  if (fresh || show.pace == null) {
    show.speed = moved
    show.tick = tick
    show.pace = leshyFits('idle', moved)
    show.start = 0
    show.from = now
    show.blend = 4
    show.next = null
    blend(show.blend)
    return leshyName(show)
  }
  if (tick != show.tick) {
    show.tick = tick
    if (moved < 2) show.speed += (moved - show.speed) * Number(LeshyGait.smooth) // farther is a teleport
  }
  let length = Number(LeshyGait.paces[show.pace].seconds) * 20
  if (show.blend > 0) {
    if (now - show.from < show.blend) return leshyName(show) // one change at a time
    show.blend = 0
    show.from = now
  } else if (now - show.from >= length) show.from = now

  let want = leshyFits(show.pace, show.speed)
  if (want == 'idle' && turning) want = 'walk' // it steps while it turns on the spot
  if (want == show.pace) show.next = null
  else if (show.next == null || show.next.pace != want) {
    let row = LeshyGait.changes[show.pace][want]
    let stride = (Number(show.start) / Number(LeshyGait.starts) + (now - show.from) / length) % 1
    let pick = row[Math.round(stride * row.length) % row.length]
    show.next = { pace: want, start: Number(pick[0]), blend: Number(pick[1]), at: now + Number(pick[2]) }
  }
  if (show.next != null && now >= show.next.at) {
    show.pace = show.next.pace
    show.start = show.next.start
    show.blend = show.next.blend
    show.from = now
    show.next = null
    blend(show.blend)
  }
  return leshyName(show)
}

function leshyName(show) {
  let clip = String(show.carries && show.pace == 'walk' ? LeshyGait.moves.carry.clip : LeshyGait.paces[show.pace].clip) // the same legs, copy for copy
  return show.start == 0 ? clip : clip + '.' + show.start
}

// ---- a leap: one plan, played on both sides ----
//
// The client closes a third of the gap to the server's place each tick. At a steady pace that is a constant lag; in a brake or a
// landing the standing feet would skate and the ground would come softly. So the server works a leap out beforehand, tells it
// once, and both sides play it by the same function: leshyPlan.place(plan, t) is where the creature is at tick t. A plan's text:
//   <number> <game time> <x> <y> <z> <dx> <dz> <run|stand> <ticks in the air> <blocks ahead a tick> <blocks up a tick> <hands|feet>
// Its parts: the lead (out of the sprint: the stride brought round to the wind-up), the wind-up, the air, the landing.
var LESHY_GRAVITY = 0.055 // as LESHY_LEAP.gravity in server_scripts/faetouched_leshy_leap.js
var LESHY_STAND_LEAD = 4  // ticks it stands while its pose blends into the wind-up
var LESHY_HIGH = 4.95, LESHY_JOG_HIGH = 4.5, LESHY_LOW = 3.4 // its box: upright, hunched, on all fours and in the air
var LESHY_RISEN = 15      // ticks after a landing on its feet at which it stands up
var leshyLeaps = 0

function leshyWay(way, t) {
  let i = Math.max(0, Math.min(way.length - 2, Math.floor(t)))
  return Number(way[i]) + (Number(way[i + 1]) - Number(way[i])) * Math.max(0, Math.min(1, t - i))
}

global.leshyPlan = {
  // blocks from where a plan begins to where it leaves the ground, and from where it lands to where the landing ends
  runUp: kind => (kind == 'run' ? Number(LeshyGait.joins.lead) * leshySpeedOf('sprint') : 0) + leshyWay(LeshyGait.moves[kind == 'run' ? 'jump' : 'jump_stand'].way, Number(LeshyGait.moves[kind == 'run' ? 'jump' : 'jump_stand'].off)),
  after: land => {
    let m = LeshyGait.moves[land == 'feet' ? 'land_feet' : 'land']
    return Number(m.way[m.way.length - 1]) - leshyWay(m.way, Number(m.down))
  },
  write: p => [p.x, p.y, p.z, p.dx, p.dz].map(n => Number(n).toFixed(5)).join(' ') + ' ' + p.kind + ' ' + p.ticks + ' ' + Number(p.ahead).toFixed(6) + ' ' + Number(p.up).toFixed(6) + ' ' + p.land,
  // gives a written plan its number and time, the moment it begins
  begin: (text, time) => (++leshyLeaps) + ' ' + time + ' ' + text,
  // reads a plan, begun or not
  read: text => {
    let w = String(text).split(' ')
    if (w.length == 10) w = ['0', '0'].concat(w)
    if (w.length != 12) return null
    let p = { number: Number(w[0]), time: Number(w[1]), x: Number(w[2]), y: Number(w[3]), z: Number(w[4]), dx: Number(w[5]), dz: Number(w[6]), kind: w[7], ticks: Number(w[8]), ahead: Number(w[9]), up: Number(w[10]), land: w[11] }
    p.rises = LeshyGait.moves[p.kind == 'run' ? 'jump' : 'jump_stand']
    p.lands = LeshyGait.moves[p.land == 'feet' ? 'land_feet' : 'land']
    p.lead = p.kind == 'run' ? Number(LeshyGait.joins.lead) : LESHY_STAND_LEAD
    p.off = p.lead + Number(p.rises.off)
    p.touch = p.off + p.ticks
    p.end = p.touch + Math.floor(Number(p.lands.ticks) - Number(p.lands.down) + 0.01)
    return p
  },
  place: (p, t) => {
    let pace = p.kind == 'run' ? leshySpeedOf('sprint') : 0, ahead = pace * Math.min(t, p.lead), y = p.y, air = Math.min(Math.max(0, t - p.off), p.ticks)
    if (t > p.lead) ahead += leshyWay(p.rises.way, Math.min(t - p.lead, Number(p.rises.off)))
    ahead += p.ahead * air
    y += p.up * air - LESHY_GRAVITY * air * air / 2
    if (t > p.touch) ahead += leshyWay(p.lands.way, Math.min(t - p.touch, p.end - p.touch) + Number(p.lands.down)) - leshyWay(p.lands.way, Number(p.lands.down))
    return { x: p.x + p.dx * ahead, y: y, z: p.z + p.dz * ahead }
  },
  high: (p, t) => {
    if (t < p.lead) return p.kind == 'run' ? LESHY_LOW : LESHY_HIGH
    if (t < p.off) return LESHY_HIGH
    return p.land == 'feet' && t >= p.touch + LESHY_RISEN ? LESHY_HIGH : LESHY_LOW
  }
}
global.leshyFlights = {} // on the server, by UUID: { plan, t }, kept by the goal that flies it

// On the player's computer: the plan it is told, and how far it has played it. t is the plan's tick at the creature's place now.
var leshySeen = {}
function leshyFollowPlan(mob, id) {
  let told = mob.getSyncedData('leshy_plan'), text = told == null ? '' : String(told), seen = leshySeen[id]
  if (seen == null) {
    if (Object.keys(leshySeen).length > 200) leshySeen = {}
    seen = leshySeen[id] = { text: '', plan: null, on: false, t: 0, waited: 0, lean: 0 }
  }
  if (text != seen.text) {
    seen.text = text
    seen.plan = text == '' ? null : global.leshyPlan.read(text)
    seen.on = false
    seen.waited = 0
    seen.lean = 0
    if (seen.plan != null) {
      // just come into view in the middle of a leap: by the world's clock, which is no guide otherwise, since a server that hung is
      // behind it. Else it starts as far behind the server as the game's smoothing keeps a running creature
      let late = Number(mob.level.getTime()) - seen.plan.time
      seen.t = -2
      if (late > seen.plan.end) seen.plan = null
      else if (late > 8 && Number(mob.tickCount) < 10) { seen.on = true; seen.t = late - 3 }
    }
  }
  let p = seen.plan
  if (p == null) return null
  if (!seen.on && p.kind == 'run') {
    // it comes up to the plan's line at the sprint's own speed: its place says which tick it is at
    let along = (Number(mob.getX()) - p.x) * p.dx + (Number(mob.getZ()) - p.z) * p.dz
    seen.t = along / leshySpeedOf('sprint')
    if (seen.t < 0 && ++seen.waited < 12) return null
    seen.t = Math.max(0, Math.min(seen.t, p.lead))
    seen.on = true
  } else {
    // a clip starts up to half a tick off its time, since GeckoLib blends in whole ticks: the place leans to the clip's clock, a
    // fifth of a tick at a time, or feet that stand in the clip would slide
    let lean = Math.max(-0.2, Math.min(0.2, seen.lean))
    seen.lean -= lean
    seen.t += 1 - lean
    if (seen.t >= 0) seen.on = true
  }
  if (!seen.on) return null
  if (seen.t > p.end) { seen.plan = null; seen.on = false; return null }
  let at = global.leshyPlan.place(p, seen.t)
  mob.setPos(at.x, at.y, at.z)
  return seen
}

// The clips of a leap, each with the tick it is set at and the tick by which its blend is done.
function leshySteps(p, show, now, t) {
  let steps = [], J = LeshyGait.joins, length = Number(LeshyGait.paces.sprint.seconds) * 20, name = n => String(LeshyGait.moves[n].clip), copy = k => String(LeshyGait.paces.sprint.clip) + (k == 0 ? '' : '.' + k)
  if (p.kind == 'stand') steps.push({ at: 0, full: p.lead, clip: name('jump_stand'), lead: true })
  else if (show.pace != 'sprint' || show.blend > 0) steps.push({ at: 0, full: p.lead, clip: name('jump'), lead: true })
  else {
    let stride = (((Number(show.start) / Number(LeshyGait.starts) + (now - show.from - t) / length) % 1) + 1) % 1
    let pick = J.enter[Math.round(stride * J.enter.length) % J.enter.length]
    if (pick.length > 2) steps.push({ at: Number(pick[0]), full: Number(pick[0]) + Number(pick[2]), clip: copy(Number(pick[1])) })
    steps.push({ at: p.lead - Number(pick[pick.length - 1]), full: p.lead, clip: name('jump'), lead: true })
  }
  let reach = p.touch - Number(p.lands.down)
  steps.push({ at: reach - 3, full: reach, clip: name(p.land == 'feet' ? 'land_feet' : 'land'), lead: true })
  if (p.land == 'feet') steps.push({ at: p.end, full: p.end + 4, pace: 'idle', start: 0 })
  else steps.push({ at: p.end - Number(J.leave[0]), full: p.end - Number(J.leave[0]) + Number(J.leave[2]), pace: 'sprint', start: Number(J.leave[1]) })
  return steps
}

// One frame of a leap: the clip to show, or null when there is none and the paces decide.
// running: whether GeckoLib has done blending into the clip it shows.
function leshyMoveClip(show, seen, partial, now, running, blend) {
  if (seen == null || seen.plan == null || !seen.on) {
    if (show.steps != null) { // broken off, or done
      if (show.steps.length > 0) { show.pace = 'idle'; show.start = 0; show.speed = 0; show.blend = 5; show.from = now; show.next = null; blend(5) }
      show.steps = null
      show.clip = null
    }
    return null
  }
  let t = seen.t - 1 + partial
  if (show.due != null && running) { // it starts on the first frame after its blend, so late again, by how much is known now
    seen.lean = t - show.due
    show.due = null
  }
  if (show.steps == null || show.leap != seen.text) { show.leap = seen.text; show.steps = leshySteps(seen.plan, show, now, t); show.clip = null; show.due = null }
  let due = null
  while (show.steps.length > 0 && t >= show.steps[0].at) due = show.steps.shift()
  if (due != null) {
    let ticks = Math.max(1, Math.round(due.full - t))
    blend(ticks)
    if (due.lead) { seen.lean = t + ticks - due.full; show.due = due.full } // how much later than planned this clip will start
    if (!due.lead) show.due = null
    show.blend = ticks
    show.from = now
    show.next = null
    show.again = due.clip != null && due.clip == show.playing // GeckoLib takes the clip it is playing for no change
    show.clip = due.clip
    if (due.pace != null) { show.pace = due.pace; show.start = due.start; show.speed = leshySpeedOf(due.pace); show.clip = null }
  }
  if (show.steps.length == 0 && show.clip == null) return null
  return show.clip == null ? leshyName(show) : show.clip
}

// ---- a move shown on command ----
//
// /leshy gore, grab and miss show a move's clips on a calm Leshy, with an armor stand for whoever they need: nothing is hit or held,
// and what decides and what a move does to a player comes with Instinct. The server says which and when, "<number> <game time>
// <gore|grab|miss> <the stand's entity number>", and goes the way that belongs to it; each client plays the clips by a clock of its own, from
// the moment it is told. The grab: LESHY_SHOW.grab ticks standing, carry at a walk, then the throw. The stand is moved only here, where it is drawn.
var LESHY_SHOW = { blend: 4, grab: 30, carry: 64, settle: 6, gone: 40, gravity: 0.08, drag: 0.98 } // ticks, but for the last two
global.leshyShow = LESHY_SHOW

// What a show plays, each at its tick since it was told.
function leshyShowSteps(kind, show, now) {
  let M = LeshyGait.moves, G = LESHY_SHOW
  if (kind == 'gore') { // the copy that starts at the next eighth of the stride but one: the blend into it takes the one between
    let eighth = Number(LeshyGait.paces.sprint.seconds) * 20 / 8, done = Number(show.start) * 8 / Number(LeshyGait.starts) + (now - show.from) / eighth
    let next = Math.ceil(done - 0.05), copy = (next + 1) % 8, end = (copy + Math.round(Number(M.gore.ticks) / eighth)) % 8
    let begin = Math.max(0, next - done) * eighth
    return [{ at: begin, blend: 2, clip: String(M.gore.clip) + (copy == 0 ? '' : '.' + copy) },
      { at: begin + 2 + Number(M.gore.ticks), blend: 2, pace: 'sprint', start: (end + 1) % 8 * Number(LeshyGait.starts) / 8 }]
  }
  let steps = [{ at: 0, blend: G.blend, clip: String(M.grab.clip) }]
  if (kind == 'miss') {
    let shut = G.blend + Math.floor(Number(M.grab.ticks) / 3) // where the miss parts from it
    steps.push({ at: shut, blend: 1, clip: String(M.grab_miss.clip) }, { at: shut + 1 + Number(M.grab_miss.ticks), blend: 4, pace: 'idle', start: 0 })
    return steps
  }
  steps.push({ at: G.grab, carries: true }, { at: G.grab + G.carry, blend: G.settle, clip: String(M.throw.clip) },
    { at: G.grab + G.carry + G.settle + Number(M.throw.ticks), blend: 4, pace: 'idle', start: 0 })
  return steps
}

// One frame: the clip to show, or null when the paces decide.
function leshyShowClip(show, mob, now, partial, blend) {
  let told = mob.getSyncedData('leshy_show'), text = told == null ? '' : String(told)
  if (text != show.told) {
    show.told = text
    show.act = null
    show.carries = false
    let w = text.split(' ')
    // not one that was over before this player saw the creature
    if (w.length == 4 && Number(mob.level.getTime()) - Number(w[1]) < 20) show.act = { kind: w[2], stand: Number(w[3]), tick: Number(mob.tickCount), steps: null, clip: null }
    else if (show.pace != null) { show.pace = 'idle'; show.start = 0; show.speed = 0; show.blend = 5; show.from = now; show.next = null; blend(5) }
  }
  let act = show.act
  if (act == null) return null
  if (act.steps == null) {
    if (act.kind == 'gore' && (show.pace != 'sprint' || show.blend > 0)) return null // until it is in its stride
    act.steps = leshyShowSteps(act.kind, show, now)
    act.tick = Number(mob.tickCount) + partial
  }
  // a clip starts on the first frame after its time, and its blend ends on the first after that: half a frame early, it is right on average
  let t = Number(mob.tickCount) + partial - act.tick, early = Math.min(0.5, Math.max(0, now - (show.frame == null ? now : show.frame)) / 2)
  show.frame = now
  while (act.steps.length > 0 && t + early >= act.steps[0].at) {
    let s = act.steps.shift()
    if (s.carries) { // the paces take over from the held pose, and the walk is the carry
      show.carries = true
      act.clip = null
      show.pace = 'idle'
      show.start = 0
      show.speed = 0
      show.blend = 0
      show.from = now
      show.next = null
      act.held = String(LeshyGait.moves.grab.clip)
      continue
    }
    blend(s.blend)
    show.blend = s.blend
    show.from = now
    show.next = null
    show.carries = false
    act.held = null
    act.clip = s.clip == null ? null : s.clip
    act.since = t
    if (s.pace != null) { show.pace = s.pace; show.start = s.start; show.speed = leshySpeedOf(s.pace); return leshyName(show) }
  }
  return act.clip
}

// Where the stand is in the hand, in the creature's own blocks [right, up, ahead], at tick t of the show; null when it is not.
function leshyShowHold(t, show, now) {
  let M = LeshyGait.moves, G = LESHY_SHOW, take = G.blend + Number(M.grab.marks.shut)
  let of = (list, i) => { let k = Math.max(0, Math.min(list.length - 2, Math.floor(i))), u = Math.max(0, Math.min(1, i - k)); return [0, 1, 2].map(n => Number(list[k][n]) + (Number(list[k + 1][n]) - Number(list[k][n])) * u) }
  if (t < take) return null
  if (t < G.grab) return of(M.grab.hold, t - G.blend)
  let thrown = t - G.grab - G.carry
  if (thrown < 0) {
    if (show.pace != 'walk') return of(M.grab.hold, 999)
    let length = Number(LeshyGait.paces.walk.seconds) * 20, at = Number(show.start) / Number(LeshyGait.starts) * length + (show.blend > 0 ? 0 : now - show.from)
    return of(M.carry.hold, at % length)
  }
  return thrown < G.settle + Number(M.throw.marks.let_go) ? of(M.throw.hold, Math.max(0, thrown - G.settle)) : null
}

// One frame of the stand: in the hand, then in the air. Its place and its place a tick ago are set alike, so that it is drawn just there.
function leshyShowStand(show, mob, now, partial) {
  let act = show.act
  if (act == null || act.kind != 'grab') return
  let stand = mob.level.getEntity(act.stand) // kubejs-lint-ignore getEntity: the client's level, where it takes the number
  if (stand == null) return
  let t = Number(mob.tickCount) + partial - act.tick, yaw = Number(mob.yBodyRot) * Math.PI / 180, hold = leshyShowHold(t, show, now)
  let x = 0, y = 0, z = 0, past = act.seen == null ? 1 : Math.max(0, t - act.seen)
  if (hold != null) {
    let mx = Number(mob.xo) + (Number(mob.getX()) - Number(mob.xo)) * partial, my = Number(mob.yo) + (Number(mob.getY()) - Number(mob.yo)) * partial, mz = Number(mob.zo) + (Number(mob.getZ()) - Number(mob.zo)) * partial
    x = mx - Math.sin(yaw) * hold[2] - Math.cos(yaw) * hold[0]
    y = my + hold[1] - 0.95 // by its middle
    z = mz + Math.cos(yaw) * hold[2] - Math.sin(yaw) * hold[0]
    if (act.at != null) { // it goes over into the hand's way, where two clips do not quite agree
      let u = 1 - Math.pow(0.45, past)
      x = act.at[0] + (x - act.at[0]) * u
      y = act.at[1] + (y - act.at[1]) * u
      z = act.at[2] + (z - act.at[2]) * u
    } else if (Number(stand.getX()) != 0) act.at = [Number(stand.getX()), Number(stand.getY()), Number(stand.getZ())]
    act.fly = null
  } else if (act.at != null && !act.down) {
    if (act.fly == null) act.fly = [-Math.sin(yaw) * 1.1, 0.18, Math.cos(yaw) * 1.1]
    x = act.at[0] + act.fly[0] * past
    y = act.at[1] + act.fly[1] * past
    z = act.at[2] + act.fly[2] * past
    act.fly[1] = (act.fly[1] - LESHY_SHOW.gravity * past) * Math.pow(LESHY_SHOW.drag, past)
    if (!mob.level.noCollision(stand, stand.getBoundingBox().move(x - Number(stand.getX()), y - Number(stand.getY()), z - Number(stand.getZ())))) { act.down = true; return }
  } else return
  act.at = [x, y, z]
  act.seen = t
  stand.setPos(x, y, z)
  stand.xo = stand.xOld = x
  stand.yo = stand.yOld = y
  stand.zo = stand.zOld = z
}

// ---- its box ----
//
// The size an entity is registered with cannot follow its pose from a script: EntityJS has no such callback, and NeoForge's
// event for it is posted for every entity on every thread, where a script's lock could stop the server. But what is hit and what
// collides is the box itself, which the game lays anew from that size whenever the creature moves. This runs after its own
// tick, on both sides, so the box it sets is the one everybody meets until it moves again, and the one its next move collides with.
// The path finder goes by the size, so it still plans for a creature that can stand up at the end of its way.
var LeshyBoxOf = null, leshyHighs = {}
function leshyBox(mob, key, want) {
  if (LeshyBoxOf == null) LeshyBoxOf = Java.loadClass('net.minecraft.world.phys.AABB')
  let now = leshyHighs[key] == null ? LESHY_HIGH : leshyHighs[key]
  let x = Number(mob.getX()), y = Number(mob.getY()), z = Number(mob.getZ()), half = Number(mob.getBbWidth()) / 2
  let box = h => new LeshyBoxOf(x - half, y, z - half, x + half, y + h, z + half)
  // never up into a block: it stays low until there is room
  if (want > now && !mob.level.noCollision(mob, box(want).deflate(0.01))) want = now
  if (Object.keys(leshyHighs).length > 400) leshyHighs = {}
  leshyHighs[key] = want
  // at its full height the game's own box is right, but a creature that stands still keeps the last one: so once more as it grows
  if (want < LESHY_HIGH || now < LESHY_HIGH) mob.setBoundingBox(box(want))
}
function leshyPaceHigh(mob) { // by the pace its movement_speed is set to, which both sides know
  let speed = Number(mob.getAttributeValue('minecraft:generic.movement_speed')), of = p => Number(LeshyGait.paces[p].movementSpeed)
  return speed > (of('jog') + of('sprint')) / 2 ? LESHY_LOW : speed > (of('walk') + of('jog')) / 2 ? LESHY_JOG_HIGH : LESHY_HIGH
}

var LeshyRenderType = null // the client's class, loaded on the first frame: a server does not have it

StartupEvents.registry('entity_type', event => {
  let leshy = event.create('faetouched:leshy', 'entityjs:mob')
  leshy.mobCategory('creature')
  // Two blocks wide and five high to the path finder; the antlers and arms reach past it.
  leshy.sized(1.9, 4.95)
  leshy.noEggItem()
  leshy.isPersistenceRequired(true)
  leshy.clientTrackingRange(10)
  // Not set here on purpose: updateInterval, which EntityJS leaves at 1. The mod that bends its legs needs a place from the
  // server every tick (knowledge/proposals/ik-mod.md, B-214).
  // It walks up a whole block and never hops.
  leshy.canJump(false)
  leshy.attributes(a => {
    a.add('minecraft:generic.movement_speed', Number(LeshyGait.movementSpeed))
    a.add('minecraft:generic.step_height', 1.0)
    a.add('minecraft:generic.knockback_resistance', 1.0)
    a.add('minecraft:generic.follow_range', 64.0)
    a.add('minecraft:generic.max_health', 100.0) // a placeholder, like everything about its fight
  })

  // Vanilla's control for big swimmers, dry: it turns at most LESHY_TURN degrees a tick and slows while it turns, and
  // stands while the way ahead is more than 60 degrees off. The land control turns 90 degrees in one tick.
  leshy.setMoveControl(entity => {
    let SmoothMove = Java.loadClass('net.minecraft.world.entity.ai.control.SmoothSwimmingMoveControl')
    return new SmoothMove(entity, LESHY_TURN, LESHY_TURN, 1.0, 1.0, false)
  })
  // A body that stands follows its head only past 75 degrees, then snaps when it walks: keep it on its heading.
  leshy.tick(entity => {
    entity.setBodyYaw(entity.getYaw())
    let id = String(entity.getStringUuid()), client = entity.level.isClientSide(), leap = client ? leshyFollowPlan(entity, id) : global.leshyFlights[id]
    // the game and EntityCulling leave out what they think is out of sight by its box, and its antlers, head and arms reach blocks past it
    if (client) entity.noCulling = true
    // EntityJS saves what it was told last, the flight is not saved: loaded again in mid-leap, its clients must not play on alone
    if (!client && Number(entity.tickCount) < 2) {
      entity.setSyncedData('leshy_plan', '')
      delete global.leshyFlights[id] // kept from before, when a world is opened again in the same game
      entity.persistentData.remove('leshy_spot') // and where it was to leap to, which is saved: it tries no more
      entity.persistentData.remove('leshy_show') // nor shows a move
      entity.setSyncedData('leshy_show', '')
      leap = null
    } else if (!client && leap != null && !entity.isAlive()) { // its goals have stopped, so nothing else lets go
      entity.setSyncedData('leshy_plan', '')
      delete global.leshyFlights[id]
      leap = null
    }
    leshyBox(entity, (client ? 'c' : 's') + id, leap == null ? leshyPaceHigh(entity) : global.leshyPlan.high(leap.plan, leap.t))
  })

  // Not GeckoLib's isMoving(): that wants an average speed of 0.015 along x and z after friction. At full pace along an
  // axis the walk has 0.0125, so it would glide in its idle. The 4 is only for the first clip: leshyClip sets each change's own.
  leshy.addAnimationController('main', 4, e => {
    let mob = e.entity, controller = e.getController(), id = String(mob.getStringUuid())
    if (leshyShown[id] == null) {
      if (Object.keys(leshyShown).length > 200) leshyShown = {} // creatures long gone; those in view start afresh
      leshyShown[id] = {}
    }
    let dx = Number(mob.getX()) - Number(mob.xo), dz = Number(mob.getZ()) - Number(mob.zo)
    let turning = Math.abs(Number(mob.yBodyRot) - Number(mob.yBodyRotO)) > 0.5
    let show = leshyShown[id], now = Number(e.getAnimationTick()), blend = ticks => { controller.transitionLength(ticks) }, seen = leshySeen[id]
    let clip = show.pace == null || (seen == null && show.steps == null) ? null : leshyMoveClip(show, seen, seen != null && seen.on ? Number(e.getPartialTick()) : 0, now, String(controller.getAnimationState()) == 'RUNNING', blend)
    if (clip == null) clip = leshyShowClip(show, mob, now, Number(e.getPartialTick()), blend)
    let shown = clip != null && show.act != null
    if (clip == null) clip = leshyClip(show, now, String(controller.getAnimationState()) == 'STOPPED', Number(mob.tickCount), Math.sqrt(dx * dx + dz * dz), turning, blend)
    if (show.act != null) {
      // carrying, and not walking yet: it keeps the pose it lifted to
      if (show.act.held != null && show.pace == 'idle') { clip = show.act.held; shown = true }
      else if (show.act.held != null) show.act.held = clip // stopped again before the throw, it stays in the walk's clip
      leshyShowStand(show, mob, now, Number(e.getPartialTick()))
    }
    // a move's clip is played once and held: its own loop type says so, thenLoop would run it round
    if (show.again) { show.again = false; controller.forceAnimationReset() }
    show.playing = clip
    if (shown && !clip.startsWith(String(LeshyGait.paces.sprint.clip)) && !clip.startsWith(String(LeshyGait.paces.idle.clip))) e.thenPlayAndHold(clip)
    else if (show.steps != null && clip == show.clip && !clip.startsWith(String(LeshyGait.paces.sprint.clip))) e.thenPlayAndHold(clip)
    else e.thenLoop(clip)
    return true
  })

  // Drawing: nothing a dedicated server needs.
  if (Platform.isClientEnvironment()) {
    // The glow is drawn full-bright over the whole body, blended by its own alpha. Without a render type EntityJS draws
    // the layer as a hard cutout, and GeckoLib's own glow would make the half-lit hands see-through (tools/mob-export.js).
    leshy.newGlowingGeoLayer(layer => {
      layer.textureResource(entity => LESHY_GLOW)
      layer.renderType(entity => {
        if (LeshyRenderType == null) LeshyRenderType = Java.loadClass('net.minecraft.client.renderer.RenderType')
        return LeshyRenderType.entityTranslucentEmissive(LESHY_GLOW)
      })
    })
    // EntityJS has no setting for the shadow of a GeckoLib creature, whose renderer starts with none.
    leshy.scaleModelForRender(context => {
      context.renderer.shadowRadius = 1.3
    })
  }
})
