// The Leshy's placeholder behaviour and its test command (B-213, its paces B-221). The creature: startup_scripts/faetouched_leshy.js.
//   /leshy spawn    one eight blocks in front of you, facing you; it wanders
//   /leshy come     the nearest one within 64 blocks comes to you and follows, stopping four blocks off: sprinting from
//                   far, jogging nearer, walking the last of it
//   /leshy walk     it goes to and fro across your view, ten blocks in front of you, at that pace and no other
//   /leshy jog      (come after one of these: it comes at that pace)
//   /leshy sprint   (it jogs instead on long stairs, and round obstacles)
//   /leshy jump     it leaps to where you look, at most 48 blocks off: out of its sprint where it has the run for it, else from
//                   standing, and again if one leap does not bring it there. It says why when it will not
//   /leshy gore     it sprints to and fro across your view and gores at an armor stand in the middle, each time it comes by
//   /leshy grab     where it stands, it grabs an armor stand, lifts it, carries it three blocks and throws it
//   /leshy miss     where it stands, it grabs at nothing
//                   (these three only show a move's clips: nothing is hit, held or thrown, and the stands are cleared away)
//   /leshy auto     its pace is its own choice again, and it wanders, or follows whom it was called by
//   /leshy stay     it forgets you, and where it was to leap, and wanders again
//   /leshy info     its pace, its speed and turn right now beside what its clip needs, where the clip came from, and its leap
//   /leshy remove   every one within 64 blocks
// Operators only (permission 2). It attacks nothing and nothing here picks a target for it: "come" hands it the player.
//
// Every goal moves at speed 1.0. A pace is a change to its movement_speed (a transient modifier, never saved), to what
// that pace's clip needs (assets/faetouched/gait/leshy.json). Which clip shows follows from how fast it moves.

var LeshyCommands = Java.loadClass('net.minecraft.commands.Commands')
var LeshyGoal = Java.loadClass('net.liopyu.entityjs.util.ai.CustomGoal')
var LeshyFlag = Java.loadClass('net.minecraft.world.entity.ai.goal.Goal$Flag')
var LeshyAABB = Java.loadClass('net.minecraft.world.phys.AABB')
var LeshyMob = Java.loadClass('net.minecraft.world.entity.Mob')
var LeshyAttributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
var LeshyModifier = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
var LeshyPath = Java.loadClass('net.minecraft.world.level.pathfinder.Path')
var LeshyNode = Java.loadClass('net.minecraft.world.level.pathfinder.Node')
var LeshyPos = Java.loadClass('net.minecraft.core.BlockPos')
var LeshyPathType = Java.loadClass('net.minecraft.world.level.pathfinder.WalkNodeEvaluator')
var LESHY_STOP = 4.0  // blocks short of its target
var LESHY_REACH = 64  // blocks the command looks for one
// How far off its target must be for the faster pace, and how near for the slower: apart, so it never dithers between two.
var LESHY_FAR = { jog: [12, 8], sprint: [24, 16] }
var LESHY_HOLD = 16   // ticks it keeps a pace it chose before the next step up or down
var LESHY_FACING = 3  // degrees off its way at which it has done turning and may take up a faster pace
// Steep: a rise or fall of this many blocks within that many of the way. At a sprint it outruns its own fall down stairs a
// block for each block, and would be in the air nine tenths of the time (simulated for Tendon, B-214).
// Once it jogs for that, it does until fewer than `level` blocks of the rise are left, so it does not sprint up the last steps.
var LESHY_STEEP = { rise: 6, within: 8, level: 2 }
var LESHY_STEEP_AHEAD = 12 // blocks before a steep stretch at which it is down to a jog
var LESHY_LANE = 20   // blocks to either side /leshy walk, jog and sprint go, at most
var LESHY_LANE_LEAST = 12 // and the shortest lane worth it, end to end
var LESHY_LOOK = 48   // blocks off that /leshy jump takes a place you look at
var LESHY_TRYING = 600 // ticks it goes on trying to get there
var LESHY_IN_STRIDE = 20 // ticks of sprint before it leaps out of it: the clients are still changing its pace before that
var LESHY_OFF_PLAN = 0.3 // blocks off its plan at which a leap is broken off
var LESHY_ORDER = ['walk', 'jog', 'sprint']
var LeshyGaitFile = JsonIO.read('kubejs/assets/faetouched/gait/leshy.json')
var LeshyPaces = LeshyGaitFile.paces, LeshyMoves = LeshyGaitFile.moves
var LeshyStand = Java.loadClass('net.minecraft.world.entity.decoration.ArmorStand')

// A throw in a goal's callback reaches the entity's tick and stops the game, so each logs its first error instead.
var leshyErrors = {}
function leshyGuard(label, fn) {
  return function (mob) {
    try { return fn(mob) } catch (err) {
      if (!leshyErrors[label]) { leshyErrors[label] = true; console.error('[leshy] ' + label + ' threw: ' + err) }
      return false
    }
  }
}

// ---- its pace ----

function leshySetPace(mob, pace) {
  var speed = mob.getAttribute(LeshyAttributes.MOVEMENT_SPEED)
  var add = Number(LeshyPaces[pace].movementSpeed) / Number(speed.getBaseValue()) - 1
  speed.addOrUpdateTransientModifier(new LeshyModifier('faetouched:leshy_pace', add, 'add_multiplied_base'))
}

// The pace its movement_speed is set to now.
function leshyPace(mob) {
  var now = Number(mob.getAttribute(LeshyAttributes.MOVEMENT_SPEED).getValue()), best = 'walk'
  LESHY_ORDER.forEach(function (p) {
    if (Math.abs(Number(LeshyPaces[p].movementSpeed) - now) < Math.abs(Number(LeshyPaces[best].movementSpeed) - now)) best = p
  })
  return best
}

// What the command asked for, kept with the creature: server scripts load twice in a new world, so a variable would not do.
function leshyAsked(mob) { return String(mob.persistentData.getString('leshy_pace')) }
function leshyHasLane(mob) { return mob.persistentData.contains('leshy_lane') }

// ---- where it goes ----

// The degrees between the way it faces and a point.
function leshyOff(mob, x, z) {
  var want = Math.atan2(z - Number(mob.getZ()), x - Number(mob.getX())) * 180 / Math.PI - 90
  return Math.abs((((want - Number(mob.getYaw())) % 360) + 540) % 360 - 180)
}

// Walks a straight line in thought, a block at a time, up and down steps of one block, and gives how far it stays clear:
// { far: blocks, y: the height there, steep: blocks to the first steep stretch, 999 for none, climb: the blocks it rises or
// falls in the first LESHY_STEEP.within }. Clear: room for its whole box, something to stand on, no water or lava.
function leshyClear(level, mob, x, y, z, dx, dz, most) {
  var width = Number(mob.getBbWidth()), height = Number(mob.getBbHeight())
  var room = function (cx, cy, cz) {
    var box = new LeshyAABB(cx - width / 2, cy + 0.01, cz - width / 2, cx + width / 2, cy + height, cz + width / 2)
    return level.noCollision(mob, box) && !level.containsAnyLiquid(box)
  }
  // under all of its box, to the same width as the room it needs: on stairs down it stands on the step behind its middle, and
  // a step's edge under one and not the other would read as a wall
  var half = width / 2
  var floor = function (cx, cy, cz) { return !level.noCollision(mob, new LeshyAABB(cx - half, cy - 0.6, cz - half, cx + half, cy - 0.01, cz + half)) }
  var far = 0, step = 0, cx = 0, cz = 0, heights = [y], steep = 999
  while (far < most) {
    step = Math.min(1, most - far)
    cx = x + dx * (far + step)
    cz = z + dz * (far + step)
    if (room(cx, y, cz)) {
      if (!floor(cx, y, cz)) {
        if (!room(cx, y - 1, cz) || !floor(cx, y - 1, cz)) break
        y -= 1
      }
    } else if (room(cx, y + 1, cz)) y += 1
    else break
    far += step
    heights.push(y)
    var back = Math.max(0, heights.length - 1 - LESHY_STEEP.within)
    if (steep == 999 && Math.abs(y - heights[back]) >= LESHY_STEEP.rise) steep = back
  }
  return { far: far, y: y, steep: steep, climb: Math.abs(heights[Math.min(LESHY_STEEP.within, heights.length - 1)] - heights[0]) }
}

// Sets out for a point. The path finder goes from block to block in eighths of a turn, and at every corner its move control
// slows it, so no clip would fit: where the straight line is clear it gets a path of that one point. Gives whether it is
// (straight), where it heads (x, z), and whether the way ahead is too steep to sprint (steep); was is what it gave last.
function leshyGo(mob, x, y, z, was) {
  var mx = Number(mob.getX()), mz = Number(mob.getZ()), dx = x - mx, dz = z - mz, gap = Math.sqrt(dx * dx + dz * dz), steep = false
  if (gap > 2) {
    var line = leshyClear(mob.level, mob, mx, Number(mob.getY()), mz, dx / gap, dz / gap, gap)
    // a line cut short says nothing of what lies past it: then it keeps what it knew
    var short = line.far < Math.min(LESHY_STEEP.within, gap) - 0.01
    steep = line.steep < LESHY_STEEP_AHEAD || (was.steep && (short || line.climb >= LESHY_STEEP.level))
    if (line.far >= gap - 0.01 && Math.abs(line.y - y) < 1.5) {
      // a path's point is the corner of its block; the creature makes for half its own width, in whole blocks, past that
      var half = Math.floor(Number(mob.getBbWidth()) + 1) / 2
      var end = new LeshyPos(Math.round(x - half), Math.floor(line.y), Math.round(z - half))
      mob.getNavigation().moveTo(new LeshyPath([new LeshyNode(end.getX(), end.getY(), end.getZ())], end, true), 1.0)
      return { straight: true, steep: steep, x: end.getX() + half, z: end.getZ() + half }
    }
  }
  mob.getNavigation().moveTo(x, y, z, 1.0)
  return { straight: false, steep: steep, x: x, z: z }
}

// Whether it is time to look at the way again: every ten ticks, once it stands on something (on stairs it is in the air
// half the time, and the line would start from nowhere), or at once when its path has ended.
function leshyLook(mob, mind) {
  var late = Number(mob.tickCount) - mind.looked
  if (!mob.getNavigation().isDone() && (late < 10 || (late < 30 && !mob.onGround()))) return false
  mind.looked = Number(mob.tickCount)
  return true
}
var LESHY_NOWAY = { straight: false, steep: false, x: 0, z: 0 }

function leshyFar(mob) {
  var target = mob.getTarget()
  return !leshyHasLane(mob) && target != null && target.isAlive() && Number(mob.distanceToEntity(target)) > LESHY_STOP
}

// To its target. With no pace asked for it steps up and down one at a time, by how far it has to go, and only once it
// faces that way. Round obstacles, and on stairs, it never sprints, asked to or not.
function leshyFollow(mob) {
  var mind = { pace: 'walk', since: -999, looked: -999, way: LESHY_NOWAY }
  var set = function (m, pace) { mind.pace = pace; mind.since = Number(m.tickCount); leshySetPace(m, pace) }
  var go = function (m) { var t = m.getTarget(); mind.way = leshyGo(m, Number(t.getX()), Number(t.getY()), Number(t.getZ()), mind.way) }
  var tick = function (m) {
    var target = m.getTarget()
    // the game asks canContinue only every second tick, so the target can be gone here (/leshy stay)
    if (target == null) return
    if (leshyLook(m, mind)) go(m)
    var asked = leshyAsked(m), off = leshyOff(m, mind.way.x, mind.way.z), want = mind.pace
    var gap = Number(m.distanceToEntity(target)), at = LESHY_ORDER.indexOf(mind.pace)
    if (asked != '') want = off > 45 ? 'walk' : off < LESHY_FACING ? asked : mind.pace
    else if (mind.way.straight && off > 45) want = 'walk' // it turns at a walk
    else if (Number(m.tickCount) - mind.since >= LESHY_HOLD) {
      var up = LESHY_ORDER[at + 1], here = LESHY_FAR[mind.pace]
      if (here != null && gap < here[1]) want = LESHY_ORDER[at - 1]
      else if (up != null && off < LESHY_FACING && gap > LESHY_FAR[up][0]) want = up
    }
    if (want == 'sprint' && (mind.way.steep || !mind.way.straight)) want = 'jog'
    if (want != mind.pace) set(m, want)
  }
  var goal = new LeshyGoal('leshy_walk_to_target', mob,
    leshyGuard('canUse', leshyFar), leshyGuard('canContinue', leshyFar), true,
    leshyGuard('start', function (m) { mind.way = LESHY_NOWAY; mind.looked = Number(m.tickCount); set(m, 'walk'); go(m) }),
    leshyGuard('stop', function (m) { m.getNavigation().stop(); set(m, 'walk') }), true,
    leshyGuard('tick', tick))
  goal.getFlags().add(LeshyFlag.MOVE) // so it and the others never walk it two ways
  return goal
}

// To and fro along the lane /leshy walk, jog or sprint laid out, at the pace asked for; it turns at a walk.
function leshyPacing(mob) {
  var mind = { pace: 'walk', end: 0, looked: -999, way: LESHY_NOWAY }
  var tick = function (m) {
    // the lane: x y z of one end, then of the other. Gone (/leshy auto) until the game asks canContinue again
    var l = String(m.persistentData.getString('leshy_lane')).split(' ').map(Number), i = mind.end * 3
    if (l.length != 6) return
    var dx = l[i] - Number(m.getX()), dz = l[i + 2] - Number(m.getZ()), there = Math.sqrt(dx * dx + dz * dz) < 2.5 // its path can end two blocks short
    if (there) { mind.end = 1 - mind.end; i = mind.end * 3 }
    if (leshyLook(m, mind) || there) mind.way = leshyGo(m, l[i], l[i + 1], l[i + 2], mind.way)
    var asked = leshyAsked(m), off = leshyOff(m, mind.way.x, mind.way.z)
    var want = off > 45 ? 'walk' : off < LESHY_FACING && asked != '' ? asked : mind.pace
    if (want == 'sprint' && (mind.way.steep || !mind.way.straight)) want = 'jog'
    if (want != mind.pace) { mind.pace = want; leshySetPace(m, want) }
    if (m.persistentData.contains('leshy_gore')) leshyGoreBy(m, mind)
  }
  var walk = function (m) { mind.pace = 'walk'; mind.way = LESHY_NOWAY; leshySetPace(m, 'walk') }
  var goal = new LeshyGoal('leshy_to_and_fro', mob,
    leshyGuard('lane canUse', leshyHasLane), leshyGuard('lane canContinue', leshyHasLane), true,
    leshyGuard('lane start', walk),
    leshyGuard('lane stop', function (m) { m.getNavigation().stop(); walk(m) }), true,
    leshyGuard('lane tick', tick))
  goal.getFlags().add(LeshyFlag.MOVE)
  return goal
}

// ---- the leap ----

// What the land is like, for leshyLeap. Made anew for each look: it remembers every block it has read, since one look asks after
// the same ones many times over, and reading a block from a script is what costs.
function leshyWorld(mob) {
  var level = mob.level, half = Number(mob.getBbWidth()) / 2, columns = {}, harms = {}
  var solid = function (x, y, z) {
    var key = x + ' ' + z, column = columns[key]
    if (column == null) column = columns[key] = {}
    var top = column[y]
    if (top == null) {
      var pos = new LeshyPos(x, y, z), shape = level.getBlockState(pos).getCollisionShape(level, pos)
      top = column[y] = shape.isEmpty() ? 0 : Number(shape.max('y'))
    }
    return top
  }
  return {
    tops: function (x, z, high, low) {
      var list = [], bx = Math.floor(x), bz = Math.floor(z), air = 0, top = 0
      // four blocks of air over it, or it is no place for this creature
      for (var y = Math.floor(high) + 4; y >= Math.floor(low) - 1; y--) {
        top = solid(bx, y, bz)
        if (top == 0) { air++; continue }
        if (air >= 4 && y + top <= high + 0.01 && y + top >= low - 0.01) list.push(y + top)
        air = 0
      }
      return list
    },
    free: function (x, y, z, height, grow) {
      // a block in its middle settles it without asking the game
      for (var by = Math.floor(y + 0.01); by < y + height; by++) if (solid(Math.floor(x), by, Math.floor(z)) > (by < y ? y - by : 0)) return false
      var box = new LeshyAABB(x - half - grow, y + 0.01, z - half - grow, x + half + grow, y + height, z + half + grow)
      return level.noCollision(mob, box) && !level.containsAnyLiquid(box)
    },
    // the path finder's own word for the block it would stand in: it knows fire, lava, cactus and their like, other mods' too, and
    // says "danger" of a place beside one
    harm: function (x, y, z) {
      var bx = Math.floor(x), by = Math.floor(y + 0.01), bz = Math.floor(z), key = bx + ' ' + by + ' ' + bz
      if (harms[key] == null) harms[key] = /LAVA|WATER|DAMAGE|DANGER|POWDER|HONEY/.test(String(LeshyPathType.getPathTypeStatic(mob, new LeshyPos(bx, by, bz))))
      return harms[key]
    },
    open: function (x, y, z, dx, dz, most) { return leshyClear(level, mob, x, y, z, dx, dz, most).far }
  }
}

function leshySpot(mob) {
  var w = String(mob.persistentData.getString('leshy_spot')).split(' ').map(Number)
  return w.length == 3 ? { x: w[0], y: w[1], z: w[2] } : null
}
function leshyForget(mob, why) {
  mob.persistentData.remove('leshy_spot')
  mob.persistentData.putString('leshy_leapt', why)
}

// Begins a plan: from here the goal below moves it, one tick of the plan a tick, and the clients play the same.
function leshyBegin(mob, leap) {
  var text = global.leshyPlan.begin(leap.plan, Number(mob.level.getTime()))
  mob.getNavigation().stop()
  global.leshyFlights[String(mob.getStringUuid())] = { plan: global.leshyPlan.read(text), t: 0, yaw: Number(mob.getYaw()), turn: ((leap.yaw - Number(mob.getYaw())) % 360 + 540) % 360 - 180 }
  mob.setSyncedData('leshy_plan', text)
}

// One tick of it. A velocity set before the creature moves is exactly how far it goes in the tick: drag and gravity come after.
// Gives 'on', 'done', or 'broken' when something has put it off its plan.
function leshyFly(mob, flight) {
  var p = flight.plan, at = global.leshyPlan.place(p, flight.t), next = global.leshyPlan.place(p, flight.t + 1)
  var x = Number(mob.getX()), y = Number(mob.getY()), z = Number(mob.getZ())
  if (Math.abs(at.x - x) + Math.abs(at.y - y) + Math.abs(at.z - z) > LESHY_OFF_PLAN) return 'broken'
  if (flight.t >= p.end) return 'done'
  var ground = flight.t + 1 <= p.off || flight.t >= p.touch
  mob.setMotion(next.x - x, next.y - y - (ground ? 0.05 : 0), next.z - z) // held to the ground, or it would not count as standing
  mob.fallDistance = 0
  mob.setYaw(flight.yaw + flight.turn * Math.min(1, (flight.t + 1) / p.lead))
  flight.t++
  return 'on'
}

// To the place /leshy jump named: at a sprint while the way there is clear, and over what is not by leshyLeap. What decides
// when it leaps in earnest is the state tree (B-225); this shows the move.
function leshyLeaping(mob) {
  var mind = { began: 0, looked: -999, pace: 'walk', past: [], why: '', stand: true, x: 0, z: 0, refused: 0, since: 0 }
  var id = function (m) { return String(m.getStringUuid()) }
  var pace = function (m, p) { if (p != mind.pace) { mind.pace = p; mind.since = Number(m.tickCount); leshySetPace(m, p) } }
  var busy = function (m) { return global.leshyFlights[id(m)] != null || leshySpot(m) != null }
  // clear: the blocks it could simply run toward the spot
  var leap = function (m, spot, moving, clear) {
    var got = leshyLeap(leshyWorld(m), { x: Number(m.getX()), y: Number(m.getY()), z: Number(m.getZ()), yaw: Number(m.getYaw()), moving: moving, past: mind.past, clear: clear }, spot)
    if (!got.ok) { mind.why = got.why; return false }
    if (!moving) pace(m, 'walk')
    mind.past.push({ x: got.start.x, y: got.start.y, z: got.start.z })
    if (mind.past.length > 3) mind.past.shift()
    leshyBegin(m, got)
    leshyFly(m, global.leshyFlights[id(m)]) // from this very tick, or it would run on with the speed it had
    return true
  }
  var tick = function (m) {
    var flight = global.leshyFlights[id(m)], spot = leshySpot(m)
    if (flight != null) {
      var how = leshyFly(m, flight)
      if (how == 'on') return
      delete global.leshyFlights[id(m)]
      if (how == 'broken') { m.setSyncedData('leshy_plan', ''); pace(m, 'walk'); leshyForget(m, 'broken off at tick ' + flight.t + ' of ' + flight.plan.end); return }
      m.persistentData.putString('leshy_leapt', 'landed on its ' + flight.plan.land)
      mind.stand = flight.plan.land == 'feet'
      pace(m, mind.stand ? 'walk' : 'sprint') // off its hands it runs on, from standing too
      mind.looked = -999
    }
    if (spot == null) return
    var x = Number(m.getX()), y = Number(m.getY()), z = Number(m.getZ()), dx = spot.x - x, dz = spot.z - z, gap = Math.sqrt(dx * dx + dz * dz), now = Number(m.tickCount)
    if (gap < 3 && Math.abs(spot.y - y) < 2) { leshyForget(m, 'there'); return }
    if (now - mind.began > LESHY_TRYING) { leshyForget(m, 'gave up: ' + mind.why); return }
    // how far it came since the last tick: in here it has not moved yet in this one
    var speed = Math.sqrt((x - mind.x) * (x - mind.x) + (z - mind.z) * (z - mind.z))
    mind.x = x
    mind.z = z
    var off = leshyOff(m, spot.x, spot.z)
    if (now - mind.looked >= 5 && m.onGround()) {
      mind.looked = now
      var line = leshyClear(m.level, m, x, y, z, dx / gap, dz / gap, gap), cut = line.far < gap - 0.1
      // over what cuts its way; on open ground once, onto the spot itself
      var worth = cut || mind.past.length == 0
      if (worth && mind.pace == 'sprint' && now - mind.since >= LESHY_IN_STRIDE && speed > Number(LeshyPaces.sprint.blocksPerTick) * 0.97 && leap(m, spot, true, cut ? line.far : 0)) return
      // room to come up to its sprint and then for the run-up: else from where it stands, once it faces that way
      var run = line.far > 12 || (mind.pace == 'sprint' && line.far > 7)
      if (!run && worth && off < LESHY_FACING) {
        m.getNavigation().stop()
        if (leap(m, spot, false, cut ? line.far : 0)) return
        // no leap from here either: a step nearer, up to the edge, and then no more. On open ground it just goes there
        if (cut && line.far < 3 && ++mind.refused > 5) { leshyForget(m, mind.why); return }
      }
      var far = Math.max(1, run ? line.far : Math.min(line.far, 2)), end = new LeshyPos(Math.round(x + dx / gap * far - 1), Math.floor(line.y), Math.round(z + dz / gap * far - 1))
      m.getNavigation().moveTo(new LeshyPath([new LeshyNode(end.getX(), end.getY(), end.getZ())], end, true), 1.0)
      mind.run = run
    }
    if (off > 45) pace(m, 'walk')
    else if (off < LESHY_FACING) pace(m, mind.run ? 'sprint' : 'walk')
  }
  var goal = new LeshyGoal('leshy_leap', mob, leshyGuard('leap canUse', busy), leshyGuard('leap canContinue', busy), false,
    leshyGuard('leap start', function (m) { mind.began = Number(m.tickCount); mind.looked = -999; mind.past = []; mind.refused = 0; mind.pace = ''; pace(m, 'walk') }),
    leshyGuard('leap stop', function (m) {
      if (global.leshyFlights[id(m)] != null) { delete global.leshyFlights[id(m)]; m.setSyncedData('leshy_plan', '') }
      m.getNavigation().stop()
      pace(m, 'walk')
    }), true, leshyGuard('leap tick', tick))
  goal.getFlags().add(LeshyFlag.MOVE)
  goal.getFlags().add(LeshyFlag.LOOK)
  return goal
}

// ---- a move shown on command ----
// What decides on a move, and what it does to a player, comes with Instinct. This stands, walks or sprints as the move needs; its
// clips and the stand in its hand are played by startup_scripts/faetouched_leshy.js ("a move shown on command").
var LESHY_STAND = 'leshy_stand' // the tag of its armor stands
var LESHY_GORE_FROM = 5         // blocks from its middle to the stand's at which it gores: the author's
var LESHY_SHOW_ROOM = 8         // blocks of level ground it wants ahead to show the grab
var leshyShows = 0

function leshyStandAt(mob, x, y, z) {
  var stand = mob.level.createEntity('minecraft:armor_stand')
  stand.setPosition(x, y, z)
  stand.setYaw(Number(mob.getYaw()) + 180)
  stand.setNoGravity(true)
  stand.setInvulnerable(true)
  stand.addTag(LESHY_STAND)
  return mob.level.addFreshEntity(stand) ? stand : null
}
function leshyClearStands(level, at) {
  var list = level.getEntitiesOfClass(LeshyStand, LeshyAABB.ofSize(at, LESHY_REACH * 2, LESHY_REACH * 2, LESHY_REACH * 2)), n = 0
  for (var i = 0; i < list.size(); i++) if (list.get(i).getTags().contains(LESHY_STAND)) { list.get(i).discard(); n++ }
  return n
}
function leshyTellShow(mob, kind, stand) {
  leshyShows++
  mob.setSyncedData('leshy_show', leshyShows + ' ' + Number(mob.level.getLevelData().getGameTime()) + ' ' + kind + ' ' + (stand == null ? 0 : stand.getId()))
}

// The grab and the miss, on the spot. persistentData leshy_show: "<grab|miss> <the game time it was asked for>": asked for again
// during a show, the text differs, the show ends and the new one begins on the next tick.
function leshyShowing(mob) {
  var mind = { t: 0, kind: '', end: 0, walks: false, asked: '', stand: null }
  var has = function (m) { return m.persistentData.contains('leshy_show') }
  var same = function (m) { return String(m.persistentData.getString('leshy_show')) == mind.asked }
  var goal = new LeshyGoal('leshy_show', mob, leshyGuard('show canUse', has), leshyGuard('show canContinue', same), false,
    leshyGuard('show start', function (m) {
      var G = global.leshyShow, M = LeshyMoves, stand = null, yaw = Number(m.getYaw()) * Math.PI / 180
      mind.asked = String(m.persistentData.getString('leshy_show'))
      mind.kind = mind.asked.split(' ')[0]
      mind.stand = null
      mind.t = 0
      mind.walks = false
      mind.end = mind.kind == 'miss' ? 40 : G.grab + G.carry + G.settle + Math.ceil(Number(M.throw.ticks)) + 6
      m.getNavigation().stop()
      leshySetPace(m, 'walk')
      if (mind.kind == 'grab') {
        // where the hand shuts, on the ground
        var at = M.grab.hold[Math.round(Number(M.grab.marks.shut))], right = Number(at[0]), ahead = Number(at[2])
        stand = leshyStandAt(m, Number(m.getX()) - Math.sin(yaw) * ahead - Math.cos(yaw) * right, Number(m.getY()), Number(m.getZ()) + Math.cos(yaw) * ahead - Math.sin(yaw) * right)
      }
      mind.x = Number(m.getX()) - Math.sin(yaw) * LESHY_SHOW_ROOM
      mind.z = Number(m.getZ()) + Math.cos(yaw) * LESHY_SHOW_ROOM
      mind.stand = stand
      leshyTellShow(m, mind.kind, stand)
    }),
    // its own stand and no other: a gore asked for during a show has set one up already
    leshyGuard('show stop', function (m) { m.getNavigation().stop(); m.setSyncedData('leshy_show', ''); if (mind.stand != null) { mind.stand.discard(); mind.stand = null } }), true,
    leshyGuard('show tick', function (m) {
      var G = global.leshyShow, t = mind.t++
      if (t >= mind.end) { m.persistentData.remove('leshy_show'); return }
      if (mind.kind != 'grab') return
      if (t >= G.grab && t < G.grab + G.carry) {
        if (!mind.walks) {
          mind.walks = true
          var end = new LeshyPos(Math.round(mind.x - 1), Math.floor(Number(m.getY()) + 0.01), Math.round(mind.z - 1))
          m.getNavigation().moveTo(new LeshyPath([new LeshyNode(end.getX(), end.getY(), end.getZ())], end, true), 1.0)
        }
      } else if (mind.walks) { mind.walks = false; m.getNavigation().stop() }
    }))
  goal.getFlags().add(LeshyFlag.MOVE)
  goal.getFlags().add(LeshyFlag.LOOK)
  return goal
}

// On its lane at a sprint, with a stand in the middle: it gores each time it comes to it.
function leshyGoreBy(mob, mind) {
  var g = String(mob.persistentData.getString('leshy_gore')).split(' ').map(Number)
  if (g.length != 3) return
  var x = Number(mob.getX()), z = Number(mob.getZ()), dx = g[0] - x, dz = g[2] - z, gap = Math.sqrt(dx * dx + dz * dz)
  // how far it came since the last tick: in a goal it has not moved yet in this one
  var speed = mind.gx == null ? 0 : Math.sqrt((x - mind.gx) * (x - mind.gx) + (z - mind.gz) * (z - mind.gz))
  mind.gx = x
  mind.gz = z
  if (gap > LESHY_GORE_FROM + 3) mind.gored = false
  else if (!mind.gored && gap <= LESHY_GORE_FROM && leshyOff(mob, g[0], g[2]) < 20 && speed > Number(LeshyPaces.sprint.blocksPerTick) * 0.9) { mind.gored = true; leshyTellShow(mob, 'gore', null) }
}

// Loaded again after a leap it was saved in the middle of, it falls and tries no more: the startup script's tick clears what is left.
EntityJSEvents.addGoalSelectors('faetouched:leshy', function (e) {
  e.arbitraryGoal(0, leshyLeaping)
  e.arbitraryGoal(1, leshyShowing)
  e.arbitraryGoal(1, leshyPacing)
  e.arbitraryGoal(2, leshyFollow)
  e.waterAvoidingRandomStroll(3, 1.0, 0.0)
})

// Its eyes stay where they are when its box is low (startup_scripts/faetouched_leshy.js, "its box"), and eyes in a block suffocate:
// under a roof that its box fits, it must not. At its full height it suffocates like any creature.
EntityEvents.beforeHurt('faetouched:leshy', function (event) {
  var box = event.entity.getBoundingBox()
  if (String(event.source.getType()) == 'inWall' && Number(box.maxY) - Number(box.minY) < Number(event.entity.getBbHeight()) - 0.1) event.cancel()
})

// ---- the command ----

// Every Leshy within reach of a position, nearest first.
function leshyNear(level, at) {
  var list = level.getEntitiesOfClass(LeshyMob, LeshyAABB.ofSize(at, LESHY_REACH * 2, LESHY_REACH * 2, LESHY_REACH * 2))
  var found = []
  for (var i = 0; i < list.size(); i++) {
    var mob = list.get(i)
    if (String(mob.getType()) == 'faetouched:leshy') found.push(mob) // kubejs-lint-ignore getType: KubeJS's own, the ID string
  }
  var off = function (mob) {
    var dx = Number(mob.getX()) - Number(at.x()), dy = Number(mob.getY()) - Number(at.y()), dz = Number(mob.getZ()) - Number(at.z())
    return dx * dx + dy * dy + dz * dz
  }
  return found.sort(function (a, b) { return off(a) - off(b) })
}

// What its clip needs and what it does, as plain numbers (also read by the test world's M1).
function leshyMotion(mob) {
  var dx = Number(mob.getX()) - Number(mob.xo), dz = Number(mob.getZ()) - Number(mob.zo)
  return { speed: Math.sqrt(dx * dx + dz * dz), turn: Number(mob.getYaw()) - Number(mob.yRotO) }
}

ServerEvents.commandRegistry(function (event) {
  var say = function (ctx, text) { ctx.source.sendSystemMessage(Text.of(text)) }
  var fail = function (ctx, text) { ctx.source.sendFailure(Text.of(text)); return 0 }
  var nearest = function (ctx) {
    var mob = leshyNear(ctx.source.getLevel(), ctx.source.getPosition())[0]
    if (mob == null) fail(ctx, 'No Leshy within ' + LESHY_REACH + ' blocks')
    return mob
  }
  var spawn = function (ctx) {
    var level = ctx.source.getLevel(), at = ctx.source.getPosition()
    var yaw = Number(ctx.source.getRotation().y), turn = yaw * Math.PI / 180
    var mob = level.createEntity('faetouched:leshy')
    mob.setPosition(Number(at.x()) - Math.sin(turn) * 8, Number(at.y()), Number(at.z()) + Math.cos(turn) * 8)
    mob.setYaw(yaw + 180)
    mob.setBodyYaw(yaw + 180)
    mob.setYHeadRot(yaw + 180)
    // two arguments: with one, KubeJS takes the creature for a box
    if (!level.noCollision(mob, mob.getBoundingBox())) return fail(ctx, 'No room for a Leshy eight blocks ahead: it is two blocks wide and five high')
    if (!level.addFreshEntity(mob)) return fail(ctx, 'The Leshy could not be added here')
    say(ctx, 'A Leshy, eight blocks ahead. /leshy come brings it to you')
    return 1
  }
  var come = function (ctx) {
    var who = ctx.source.getEntity() // kubejs-lint-ignore getEntity: a CommandSourceStack, not a DamageSource
    if (who == null || !who.isLiving()) return fail(ctx, 'Only a player or a creature can call it')
    var mob = nearest(ctx)
    if (mob == null) return 0
    plain(mob)
    mob.persistentData.remove('leshy_lane')
    mob.setTarget(who)
    var asked = leshyAsked(mob)
    say(ctx, 'The Leshy comes to you' + (asked == '' ? '' : ' at a ' + asked + (asked == 'sprint' ? ', or a jog on long stairs and round obstacles' : '') + ' (/leshy auto lets it choose)'))
    return 1
  }
  // whatever it was showing, no more
  var plain = function (mob) {
    mob.persistentData.remove('leshy_show')
    mob.persistentData.remove('leshy_gore')
    mob.setSyncedData('leshy_show', '')
    leshyClearStands(mob.level, mob.position())
  }
  var showing = function (kind) {
    return function (ctx) {
      var mob = nearest(ctx)
      if (mob == null) return 0
      var turn = Number(mob.getYaw()) * Math.PI / 180
      if (kind == 'grab' && leshyClear(mob.level, mob, Number(mob.getX()), Number(mob.getY()), Number(mob.getZ()), -Math.sin(turn), Math.cos(turn), LESHY_SHOW_ROOM).far < LESHY_SHOW_ROOM - 0.01) return fail(ctx, 'It needs ' + LESHY_SHOW_ROOM + ' blocks of open ground before it')
      plain(mob)
      mob.persistentData.remove('leshy_lane')
      mob.persistentData.remove('leshy_spot')
      mob.setTarget(null)
      mob.persistentData.putString('leshy_show', kind + ' ' + Number(mob.level.getLevelData().getGameTime()))
      say(ctx, kind == 'grab' ? 'The Leshy grabs a stand, carries it and throws it' : 'The Leshy grabs at nothing')
      return 1
    }
  }
  var gore = function (ctx) {
    var mob = nearest(ctx)
    if (mob == null || pacing('sprint')(ctx) == 0) return 0
    var l = String(mob.persistentData.getString('leshy_lane')).split(' ').map(Number), x = (l[0] + l[3]) / 2, z = (l[2] + l[5]) / 2
    var y = l[1] + (l[4] - l[1]) / 2
    if (leshyStandAt(mob, x, y, z) == null) return fail(ctx, 'The stand could not be added here')
    mob.persistentData.putString('leshy_gore', [x, y, z].map(function (n) { return n.toFixed(2) }).join(' '))
    return 1
  }
  var pacing = function (pace) {
    return function (ctx) {
      var mob = nearest(ctx)
      if (mob == null) return 0
      var level = ctx.source.getLevel(), at = ctx.source.getPosition(), turn = Number(ctx.source.getRotation().y) * Math.PI / 180
      // the way you look is (-sin, cos); the lane crosses it, ten blocks ahead
      var lx = -Math.sin(turn), lz = Math.cos(turn)
      var ahead = leshyClear(level, mob, Number(at.x()), Number(at.y()), Number(at.z()), lx, lz, 10)
      var x = Number(at.x()) + lx * ahead.far, z = Number(at.z()) + lz * ahead.far
      var one = leshyClear(level, mob, x, ahead.y, z, lz, -lx, LESHY_LANE), two = leshyClear(level, mob, x, ahead.y, z, -lz, lx, LESHY_LANE)
      if (ahead.far < 10 || one.far + two.far < LESHY_LANE_LEAST) return fail(ctx, 'It needs open ground here: ten blocks ahead of you, and a lane of ' + LESHY_LANE_LEAST + ' across')
      plain(mob)
      mob.persistentData.putString('leshy_pace', pace)
      mob.persistentData.putString('leshy_lane', [x + lz * one.far, one.y, z - lx * one.far, x - lz * two.far, two.y, z + lx * two.far]
        .map(function (n) { return n.toFixed(2) }).join(' '))
      say(ctx, 'The Leshy goes to and fro ahead of you at a ' + pace + ', ' + Math.round(one.far + two.far) + ' blocks each way. /leshy auto ends it'
        + (pace == 'sprint' && Math.min(one.steep, two.steep) < 999 ? '. It jogs on part of it: this ground is as steep as stairs, and at a sprint it would outrun its own fall' : ''))
      return 1
    }
  }
  // The top of the first block along the line it is said from, as near as a twentieth of a block.
  var sight = function (ctx) {
    var level = ctx.source.getLevel(), at = ctx.source.getPosition(), who = ctx.source.getEntity() // kubejs-lint-ignore getEntity: a CommandSourceStack, not a DamageSource
    var turn = Number(ctx.source.getRotation().y) * Math.PI / 180, tilt = Number(ctx.source.getRotation().x) * Math.PI / 180
    var x = Number(at.x()), y = Number(at.y()) + (who == null ? 0 : Number(who.getEyeHeight())), z = Number(at.z()), pos = null
    for (var d = 0; d < LESHY_LOOK; d += 0.05) {
      pos = new LeshyPos(Math.floor(x - Math.sin(turn) * Math.cos(tilt) * d), Math.floor(y - Math.sin(tilt) * d), Math.floor(z + Math.cos(turn) * Math.cos(tilt) * d))
      if (!level.getBlockState(pos).getCollisionShape(level, pos).isEmpty()) return { x: pos.getX() + 0.5, y: pos.getY() + 1, z: pos.getZ() + 0.5 }
    }
    return null
  }
  var jump = function (ctx) {
    var mob = nearest(ctx)
    if (mob == null) return 0
    var spot = sight(ctx)
    if (spot == null) return fail(ctx, 'Look at a block within ' + LESHY_LOOK + ' blocks: that is where it leaps to')
    plain(mob)
    mob.persistentData.remove('leshy_lane')
    mob.persistentData.putString('leshy_spot', [spot.x, spot.y, spot.z].join(' '))
    mob.persistentData.putString('leshy_leapt', 'on its way')
    say(ctx, 'The Leshy makes for ' + Math.floor(spot.x) + ' ' + Math.floor(spot.y) + ' ' + Math.floor(spot.z) + ', and leaps what it can. /leshy info says how it went')
    return 1
  }
  var auto = function (ctx) {
    var mob = nearest(ctx)
    if (mob == null) return 0
    plain(mob)
    mob.persistentData.remove('leshy_pace')
    mob.persistentData.remove('leshy_lane')
    say(ctx, 'The Leshy chooses its own pace' + (mob.getTarget() == null ? ', and wanders' : ', and follows'))
    return 1
  }
  var stay = function (ctx) {
    var mob = nearest(ctx)
    if (mob == null) return 0
    plain(mob)
    mob.persistentData.remove('leshy_lane')
    mob.persistentData.remove('leshy_spot')
    mob.setTarget(null)
    say(ctx, 'The Leshy wanders')
    return 1
  }
  var info = function (ctx) {
    var mob = nearest(ctx)
    if (mob == null) return 0
    var pace = leshyPace(mob), gait = LeshyPaces[pace], m = leshyMotion(mob), leapt = String(mob.persistentData.getString('leshy_leapt'))
    say(ctx, 'Its pace is the ' + pace + '. Moving ' + m.speed.toFixed(4) + ' blocks a tick and turning ' + m.turn.toFixed(1) + ' degrees; the ' + pace + ' needs '
      + Number(gait.blocksPerTick).toFixed(4) + '. From ' + gait.source + ', ' + gait.strideBlocks + ' blocks in ' + gait.seconds + ' s. '
      + (mob.getTarget() == null ? 'No target' : 'Target ' + Number(mob.distanceToEntity(mob.getTarget())).toFixed(1) + ' blocks away')
      + (leshyHasLane(mob) ? ', going to and fro' : mob.getNavigation().isDone() ? ', standing' : ', on a path')
      + (leapt == '' ? '' : '. Its leap: ' + leapt))
    return 1
  }
  var remove = function (ctx) {
    var all = leshyNear(ctx.source.getLevel(), ctx.source.getPosition())
    all.forEach(function (mob) { mob.discard() })
    leshyClearStands(ctx.source.getLevel(), ctx.source.getPosition())
    say(ctx, 'Removed ' + all.length)
    return all.length
  }
  event.register(LeshyCommands.literal('leshy').requires(function (src) { return src.hasPermission(2) })
    .then(LeshyCommands.literal('spawn').executes(spawn))
    .then(LeshyCommands.literal('come').executes(come))
    .then(LeshyCommands.literal('walk').executes(pacing('walk')))
    .then(LeshyCommands.literal('jog').executes(pacing('jog')))
    .then(LeshyCommands.literal('sprint').executes(pacing('sprint')))
    .then(LeshyCommands.literal('jump').executes(jump))
    .then(LeshyCommands.literal('gore').executes(gore))
    .then(LeshyCommands.literal('grab').executes(showing('grab')))
    .then(LeshyCommands.literal('miss').executes(showing('miss')))
    .then(LeshyCommands.literal('auto').executes(auto))
    .then(LeshyCommands.literal('stay').executes(stay))
    .then(LeshyCommands.literal('info').executes(info))
    .then(LeshyCommands.literal('remove').executes(remove)))
})
