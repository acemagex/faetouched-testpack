// The Leshy's leap on a server (B-224; faetouched_leshy_leap.js, and the goal and command in faetouched_leshy.js): what
// tools/test-leshy-leap.js cannot show without a world. How it looks is the author's to judge.
//   gap            /leshy jump over a gap six wide, out of its sprint: it keeps to its plan tick by tick, lands on its hands and gets there
//   up a ledge     four blocks up: lands on its feet, stands, and goes on
//   down           seven blocks down: on its hands, and unhurt
//   lava           over a moat of it, unhurt
//   from standing  with no room for a run-up
//   will not       an island three blocks wide: it stays, and says why
//   broken off     a wall put in its way in mid-air: it falls, is free again, and tries no more
//   dies           killed in mid-air: the clients are told at once, or they would carry the body on along the arc
//   box            low in the sprint and the air, high when it stands; under a roof it stays low, unhurt, until the roof is gone
//   cost           what one look for a leap takes
// Two stone floors at y 150 in the overworld, their chunks held loaded and let go at the end. About 2 minutes.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M2_KEY = 'tw_m2_leshy_leap'
var TW_M2_AREA = '3392 0 3455 31'
TEST_WORLD_RESTORES[TW_M2_KEY] = ['execute in minecraft:overworld run forceload remove ' + TW_M2_AREA]

TEST_WORLD_TESTS['M2'] = {
  id: 'M2',
  title: 'The Leshy leaps: a gap, a ledge, a terrace, lava, from standing; refuses, is broken off; its box follows its pose',
  from: 'B-224',
  where: 'overworld',
  timeout: 20 * 60 * 8,
  expect: 140,
  run: function (t) {
    if (!Platform.isLoaded('entityjs')) { t.done('skipped', 'EntityJS is not installed'); return }
    var level = t.level, server = t.server, dispatcher = server.getCommands().getDispatcher()
    var source = server.createCommandSourceStack().withSuppressedOutput(), mob = null, data = {}
    var onlooker = leshyOnlooker(t, 'm2_onlooker', 3424.5, 156, 34.5)
    if (onlooker == null) { t.done('skipped', 'nobody is near: the server runs without -Dcantrip.standin=true, and no player is within 64 blocks'); return }

    function run(command) { return Number(dispatcher.execute('execute in minecraft:overworld ' + command, source)) }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function fill(box, block) { t.cmd('fill ' + box + ' ' + block) }
    function finish() {
      onlooker.leave()
      leshyNear(level, t.pos(3424, 151, 16).getCenter()).forEach(function (m) { m.discard() })
      for (var y = 140; y <= 160; y += 10) fill('3392 ' + y + ' 0 3455 ' + (y + 9) + ' 31', 'minecraft:air')
      t.cmd('forceload remove ' + TW_M2_AREA)
      server.persistentData.remove(TW_M2_KEY)
      t.data(data)
      t.fromRows('the Leshy\'s leap on a server')
    }
    function watch(ticks, each, done, then) {
      var n = 0
      t.poll(1, function () {
        n++
        var over
        try { each(n); over = done(n) } catch (err) { t.row('watching', 'error', 'threw ' + err); finish(); return true }
        if (!over && n < ticks) return false
        try { then(over === true, n) } catch (err) { t.row('after watching', 'error', 'threw ' + err); finish() }
        return true
      })
    }
    function high() { var b = mob.getBoundingBox(); return Number(b.maxY) - Number(b.minY) }
    function leapt() { return String(mob.persistentData.getString('leshy_leapt')) }
    function flight() { return global.leshyFlights[String(mob.getStringUuid())] }

    server.persistentData.putBoolean(TW_M2_KEY, true)
    t.cmd('forceload add ' + TW_M2_AREA)
    watch(400, function () {}, function () {
      return [[3393, 1], [3454, 1], [3393, 30], [3454, 30]].every(function (p) { return level.isPositionEntityTicking(t.pos(p[0], 151, p[1])) })
    }, function (ready) {
      if (!ready) { t.row('setup', 'error', 'the chunks did not load'); finish(); return }
      next()
    })

    // Each ground is laid afresh: the near floor up to x 3415, then what it has to get over, then the far floor.
    var cases = [
      { name: 'gap', far: '3422 150 6 3455 150 26', from: 3397.5, spot: 3445, up: 151, land: 'hands', kind: 'run', says: 'over six blocks of nothing, out of its sprint' },
      { name: 'up a ledge', far: '3416 150 6 3455 154 26', from: 3397.5, spot: 3440, up: 155, land: 'feet', kind: 'run', says: 'four blocks up, onto its feet' },
      { name: 'down', far: '3416 143 6 3455 143 26', from: 3397.5, spot: 3445, up: 144, land: 'hands', kind: 'run', says: 'seven blocks down, onto its hands' },
      { name: 'lava', far: '3424 150 6 3455 150 26', lava: '3416 149 6 3423 149 26', from: 3397.5, spot: 3445, up: 151, land: 'hands', kind: 'run', says: 'over eight blocks of lava' },
      { name: 'from standing', far: '3422 150 6 3455 150 26', from: 3412.5, spot: 3440, up: 151, land: 'hands', kind: 'stand', says: 'three blocks from the edge, with no run-up' }
    ]
    var at = -1

    function lay(c) {
      for (var y = 140; y <= 160; y += 10) fill('3392 ' + y + ' 0 3455 ' + (y + 9) + ' 31', 'minecraft:air')
      fill('3392 150 6 3415 150 26', 'minecraft:stone')
      if (c.far) fill(c.far, 'minecraft:stone')
      if (c.lava) { fill(c.lava.replace('149', '148').replace(' 149 ', ' 148 '), 'minecraft:stone'); fill('3416 149 5 3423 149 5', 'minecraft:stone'); fill('3416 149 27 3423 149 27', 'minecraft:stone'); fill('3415 149 6 3415 149 26', 'minecraft:stone'); fill('3424 149 6 3424 149 26', 'minecraft:stone'); fill(c.lava, 'minecraft:lava') }
    }
    function place(x) {
      if (mob != null) mob.discard()
      mob = level.createEntity('faetouched:leshy')
      mob.setPosition(x, 151, 16.5)
      mob.setYaw(-90)
      mob.setBodyYaw(-90)
      mob.setYHeadRot(-90)
      level.addFreshEntity(mob)
    }
    function send(c) { return run('positioned ' + c.spot + '.5 ' + (c.up + 4) + ' 16.5 rotated 0 90 run leshy jump') }

    function next() {
      var c = cases[++at]
      if (c == null) { willNot(); return }
      lay(c)
      place(c.from)
      var sent = -1, leaps = [], off = 0, offAt = '', airHigh = 0, stoodHigh = 0, health = 0, plan = null, deep = 999, sprintHigh = 0
      watch(900, function (n) {
        if (n == 5) { sent = send(c); health = Number(mob.getHealth()) }
        if (n < 6) return
        deep = Math.min(deep, Number(mob.getY()))
        var f = flight()
        if (f == null) { if (leshyPace(mob) == 'sprint') sprintHigh = Math.max(sprintHigh, high()); return }
        if (plan !== f.plan) { plan = f.plan; leaps.push({ kind: String(plan.kind), land: String(plan.land), ticks: plan.ticks }) }
        // the goal has counted a tick and the creature has moved it
        var p = global.leshyPlan.place(plan, f.t)
        var by = [Number(mob.getX()) - p.x, Number(mob.getY()) - p.y, Number(mob.getZ()) - p.z], sum = Math.abs(by[0]) + Math.abs(by[1]) + Math.abs(by[2])
        if (sum > off) { off = sum; offAt = 'tick ' + f.t + ' of ' + plan.off + '/' + plan.touch + '/' + plan.end + ': ' + by.map(function (v) { return v.toFixed(3) }).join(' ') }
        if (f.t > plan.off + 1 && f.t < plan.touch) airHigh = Math.max(airHigh, high())
        if (f.t > plan.lead + 1 && f.t < plan.off) stoodHigh = Math.max(stoodHigh, high())
      }, function (n) { return n > 10 && !mob.persistentData.contains('leshy_spot') && flight() == null }, function (over, n) {
        data[c.name] = { ticks: n, leaps: leaps, off: off, offAt: offAt, airHigh: airHigh, stoodHigh: stoodHigh, sprintHigh: sprintHigh, end: leapt(), x: Number(mob.getX()), y: Number(mob.getY()) }
        check(c.name, function () {
          var first = leaps[0]
          if (sent != 1 || first == null) return 'the command returned ' + sent + ', no leap: ' + leapt()
          if (leaps.length != 1) return leaps.length + ' leaps'
          if (first.kind != c.kind || first.land != c.land) return 'leapt ' + first.kind + ', landed on its ' + first.land
          if (off > 0.06) return off.toFixed(3) + ' blocks off its plan, ' + offAt
          if (leapt() != 'there' || deep < c.up - 1.01 && c.up < 151 || Math.abs(Number(mob.getY()) - c.up) > 1.01) return leapt() + ', at y ' + Number(mob.getY()).toFixed(2)
          if (Number(mob.getHealth()) < health || mob.isOnFire()) return 'it was hurt'
          if (Math.abs(airHigh - 3.4) > 0.01 || Math.abs(stoodHigh - 4.95) > 0.01) return 'its box was ' + stoodHigh.toFixed(2) + ' high rearing and ' + airHigh.toFixed(2) + ' in the air'
          return true
        }, c.says + ': to its plan within 0.06 of a block every tick, lands on its ' + c.land + ', unhurt, and gets there with that one leap')
        next()
      })
    }

    function willNot() {
      lay({ far: '3424 150 15 3426 150 17' })
      place(3397.5)
      watch(700, function (n) { if (n == 5) run('positioned 3425.5 155 16.5 rotated 0 90 run leshy jump') }, function (n) { return n > 10 && !mob.persistentData.contains('leshy_spot') && flight() == null }, function (over, n) {
        check('will not', function () {
          data.willNot = { ticks: n, says: leapt(), x: Number(mob.getX()), z: Number(mob.getZ()), spot: String(mob.persistentData.getString('leshy_spot')), state: String(global.leshyMind() == null ? '' : global.leshyMind().state(mob)) }
          return over && /nowhere|narrow|dead end/.test(leapt()) && Number(mob.getY()) > 150.9 ? true : 'over ' + over + ': ' + leapt() + ', at y ' + mob.getY()
        }, 'an island three blocks wide: it stays on its own side and says why')
        broken()
      })
    }

    function broken() {
      lay(cases[0])
      fill('3416 145 6 3421 145 26', 'minecraft:stone')
      place(3397.5)
      var walled = false, text = 'none'
      watch(700, function (n) {
        if (n == 5) send(cases[0])
        var f = flight()
        if (!walled && f != null && f.t == Math.floor(f.plan.off) + 3) { walled = true; fill('3419 146 6 3419 160 26', 'minecraft:stone') }
      }, function (n) { return walled && flight() == null && mob.onGround() }, function (over, n) {
        var told = mob.getSyncedData('leshy_plan')
        text = told == null ? 'null' : String(told)
        check('broken off', function () {
          data.broken = { ticks: n, says: leapt(), y: Number(mob.getY()) }
          return over && /broken off/.test(leapt()) && text == '' && !mob.persistentData.contains('leshy_spot') && leshyPace(mob) == 'walk' && !mob.isNoGravity() ? true
            : 'over ' + over + ': ' + leapt() + ', told "' + text + '", at y ' + mob.getY()
        }, 'a wall in mid-air: it falls, stands again, the clients are told, and it tries no more')
        dies()
      })
    }

    function dies() {
      lay(cases[0])
      place(3397.5)
      var killed = -1, told = null, after = -1
      watch(700, function (n) {
        if (n == 5) send(cases[0])
        var f = flight()
        if (killed < 0 && f != null && f.t == Math.floor(f.plan.off) + 5) { killed = n; mob.kill() }
        if (killed >= 0 && after < 0 && f == null) { after = n - killed; told = String(mob.getSyncedData('leshy_plan')) }
      }, function (n) { return killed >= 0 && n > killed + 6 }, function () {
        check('dies', function () { data.dies = { after: after }; return killed >= 0 && after >= 0 && after <= 2 && told == '' ? true : 'killed at ' + killed + ', let go after ' + after + ' ticks, told "' + told + '"' },
          'killed in mid-air: within two ticks its flight is over and the clients are told')
        box()
      })
    }

    function box() {
      lay(cases[0])
      place(3405.5)
      var seen = {}, health = 0
      watch(88, function (n) {
        // a lane that leads nowhere: its tree stands aside, and none of the scripts' goals touches its pace
        if (n == 1) mob.persistentData.putString('leshy_lane', 'none')
        n -= 8
        if (n == 3) { seen.stands = high(); health = Number(mob.getHealth()); leshySetPace(mob, 'sprint') }
        if (n == 5) { seen.sprint = high(); fill('3392 155 6 3415 155 26', 'minecraft:stone') } // four blocks of room
        if (n == 6) leshySetPace(mob, 'walk')
        if (n == 25) { seen.under = high(); fill('3392 155 6 3415 155 26', 'minecraft:air') }
        if (n == 28) { seen.after = high(); seen.spared = Number(mob.getHealth()) >= health; fill('3392 154 6 3415 156 26', 'minecraft:stone') }
        if (n == 60) { seen.buried = Number(mob.getHealth()) < health; fill('3392 154 6 3415 156 26', 'minecraft:air') }
      }, function (n) { return n >= 70 }, function () {
        data.box = seen
        check('box', function () {
          var got = [seen.stands, seen.sprint, seen.under, seen.after].map(function (h) { return h.toFixed(2) }).join()
          return got == '4.95,3.40,3.40,4.95' && seen.spared && seen.buried ? true : got + ', unhurt under the roof ' + seen.spared + ', hurt in stone ' + seen.buried
        }, 'high standing, low at a sprint, low under a roof four blocks up, unhurt, and high again once it is gone; with stone laid round its head it is hurt like any creature')
        cost()
      })
    }

    function cost() {
      var from = { x: 3409.5, y: 151, z: 16.5, yaw: -90, moving: true, past: [] }, goal = { x: 3445.5, y: 151, z: 16.5 }, got = null
      lay(cases[0])
      var began = Date.now()
      for (var i = 0; i < 20; i++) got = leshyAtOnce(leshyLeap(leshyWorld(mob), from, goal))
      var yes = (Date.now() - began) / 20
      fill('3422 150 6 3455 150 26', 'minecraft:air')
      began = Date.now()
      for (var k = 0; k < 20; k++) got = leshyAtOnce(leshyLeap(leshyWorld(mob), from, goal))
      var no = (Date.now() - began) / 20
      data.cost = { found: yes, refused: no }
      check('cost', function () { return yes < 15 && no < 15 ? true : yes + ' and ' + no + ' ms' }, 'one look takes under 15 ms, found (' + yes.toFixed(1) + ') or refused (' + no.toFixed(1) + '); it looks every 5 ticks')
      finish()
    }
  }
}
