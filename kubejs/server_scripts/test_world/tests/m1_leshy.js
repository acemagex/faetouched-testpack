// The Leshy on a server (B-213, its paces B-221; startup_scripts/faetouched_leshy.js, server_scripts/faetouched_leshy.js): it
// loads, is put down and called by its own command, and moves as its clips need. How it looks is the author's to judge.
//   body            two blocks wide and five high, movement_speed from the gait file, steps up a whole block
//   spawn command   /leshy spawn puts one down eight blocks ahead, facing back, and refuses where there is no room
//   lane            /leshy walk, jog and sprint refuse where there is no open ground
//   walk, jog, sprint  sent to and fro, it moves on the straight, tick by tick, the blocks that pace's clip goes
//   turns           at the lane's ends it turns at most 4 degrees a tick (and really as fast as that), its body on its
//                   heading, and turns at a walk
//   comes           called from 54 blocks off, slantwise to the grid, it walks, jogs, sprints, jogs and walks, in that
//                   order, at each clip's speed, and stops about four blocks short
//   climbs          a ledge one block high is taken without a hop
//   round a wall    it gets there, at a sprint too, without once running into the wall
//   stairs          up and down twelve steps of a block each, called from far enough to sprint, it jogs on the steps
//   wanders         told to stay, it strolls by itself, at a walk
//   info and remove /leshy info answers, /leshy remove leaves none
// A stone floor 48 blocks square at y 150 in the overworld, its chunks held loaded and let go at the end. The target is
// an armour stand. About 5 minutes.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M1_KEY = 'tw_m1_leshy'
var TW_M1_STOP = 4 // blocks short of whom it was called by, as its tree has it
var TW_M1_AREA = '3200 0 3247 47'
TEST_WORLD_RESTORES[TW_M1_KEY] = ['execute in minecraft:overworld run forceload remove ' + TW_M1_AREA]

// The mind thinks only every tenth tick while no player is within 64 blocks, and whoever types /leshy always is: so somebody looks on, a
// spectator, whom it never hunts. A player already there will do. Gives { leave }, or null when there is nobody and no stand-in to be had.
function leshyOnlooker(t, name, x, y, z) {
  var StandIn = null
  try {
    if (Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin')) StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
  } catch (err) { StandIn = null }
  if (StandIn == null) return t.level.getNearestPlayer(x, y, z, 40, false) == null ? null : { leave: function () {} }
  var who = StandIn.join(t.level, name, x, y, z), gone = false
  t.cmd('gamemode spectator ' + name)
  t.poll(1, function () {
    if (!gone) try { who.tick() } catch (err) { t.log('a tick of the onlooker: ' + err) }
    return gone
  })
  return { leave: function () { gone = true; try { who.leave() } catch (err) { t.log('the onlooker leaves: ' + err) } } }
}

TEST_WORLD_TESTS['M1'] = {
  id: 'M1',
  title: 'The Leshy: spawned and called by command, walks, jogs and sprints at its clips\' paces, turns slowly, climbs a block, wanders',
  from: 'B-213, B-221',
  where: 'overworld',
  timeout: 20 * 60 * 10,
  expect: 290,
  run: function (t) {
    if (!Platform.isLoaded('entityjs') || global.leshyMind() == null) { t.done('skipped', 'EntityJS or Instinct is not installed'); return }
    var level = t.level, server = t.server
    var dispatcher = server.getCommands().getDispatcher()
    var source = server.createCommandSourceStack().withSuppressedOutput()
    var gait = JsonIO.read('kubejs/assets/faetouched/gait/leshy.json')
    var need = function (pace) { return Number(gait.paces[pace].blocksPerTick) }
    var mob = null, stand = null, data = {}
    var onlooker = leshyOnlooker(t, 'm1_onlooker', 3224.5, 156, 50.5)
    if (onlooker == null) { t.done('skipped', 'nobody is near: the server runs without -Dcantrip.standin=true, and no player is within 64 blocks'); return }

    function run(command) { return Number(dispatcher.execute('execute in minecraft:overworld ' + command, source)) }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function gap() { return Number(mob.distanceToEntity(stand)) }
    function finish() {
      onlooker.leave()
      if (stand != null) stand.discard()
      leshyNear(level, t.pos(3224, 151, 24).getCenter()).forEach(function (m) { m.discard() })
      t.cmd('fill 3200 150 0 3247 156 47 minecraft:air')
      t.cmd('forceload remove ' + TW_M1_AREA)
      server.persistentData.remove(TW_M1_KEY)
      t.data(data)
      t.fromRows('the Leshy on a server')
    }
    // Watches every tick until done() or the ticks run out, then goes on.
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

    server.persistentData.putBoolean(TW_M1_KEY, true)
    t.cmd('forceload add ' + TW_M1_AREA)
    watch(400, function () {}, function () {
      return [[3201, 1], [3246, 1], [3201, 46], [3246, 46]].every(function (p) { return level.isPositionEntityTicking(t.pos(p[0], 151, p[1])) })
    }, function (ready) {
      if (!ready) { t.row('setup', 'error', 'the chunks did not load'); finish(); return }
      t.cmd('fill 3200 151 0 3247 152 47 minecraft:air')
      t.cmd('fill 3200 150 0 3247 150 47 minecraft:stone')
      begin()
    })

    function begin() {
      // yaw -90 looks along +x: the Leshy lands at x 3208 and looks back along -x
      check('spawn command', function () {
        var n = run('positioned 3200.5 151 24.5 rotated -90 0 run leshy spawn')
        mob = leshyNear(level, t.pos(3208, 151, 24).getCenter())[0]
        if (n != 1 || mob == null) return 'returned ' + n + ', found ' + mob
        var at = [Number(mob.getX()).toFixed(1), Number(mob.getZ()).toFixed(1), Math.round(Number(mob.getYaw()))].join()
        if (at != '3208.5,24.5,90') return at
        t.cmd('setblock 3208 153 10 minecraft:stone')
        var blocked = run('positioned 3200.5 151 10.5 rotated -90 0 run leshy spawn')
        t.cmd('setblock 3208 153 10 minecraft:air')
        return blocked == 0 ? true : 'spawned into a block'
      }, 'one eight blocks ahead, facing back; none where a block is in the way')
      if (mob == null) { finish(); return }
      check('body', function () {
        var got = [Number(mob.getBbWidth()).toFixed(2), Number(mob.getBbHeight()).toFixed(2), Number(mob.maxUpStep()).toFixed(2)].join()
        var speed = Number(mob.getAttributeBaseValue('minecraft:generic.movement_speed'))
        return got == '1.90,4.95,1.00' && Math.abs(speed - Number(gait.movementSpeed)) < 1e-6 ? true : got + ', speed ' + speed
      }, 'its box, its step and the speed measured from its clip')
      check('lane', function () {
        var n = run('positioned 3224.5 151 40.5 rotated 0 0 run leshy jog')
        return n == 0 && !leshyHasLane(mob) ? true : 'returned ' + n
      }, 'refused where the ground ends eight blocks ahead')
      toAndFro('walk', function () { toAndFro('jog', function () { toAndFro('sprint', comes) }) })
    }

    // Whether every speed is the pace's, and the mean closer still.
    function fits(pace, speeds, least) {
      if (speeds.length < least) return speeds.length + ' ticks of straight going'
      var low = Math.min.apply(null, speeds), high = Math.max.apply(null, speeds)
      var mean = speeds.reduce(function (a, b) { return a + b }, 0) / speeds.length
      data[pace] = { samples: speeds.length, low: low, mean: mean, high: high, need: need(pace) }
      return Math.abs(mean / need(pace) - 1) < 0.01 && low > need(pace) * 0.97 && high < need(pace) * 1.03 ? true
        : 'mean ' + mean.toFixed(5) + ', ' + low.toFixed(5) + ' to ' + high.toFixed(5) + ', wanted ' + need(pace).toFixed(5)
    }

    // The lane runs along x at z 24.5, from 3204.5 to 3244.5: measured on its middle twenty blocks, once each way.
    function toAndFro(pace, then) {
      var called = run('positioned 3224.5 151 14.5 rotated 0 0 run leshy ' + pace)
      var speeds = [], ways = {}, turn = 0, off = 0, fast = 0, held = 0
      watch(3000, function () {
        var m = leshyMotion(mob), x = Number(mob.getX())
        turn = Math.max(turn, Math.abs(m.turn))
        off = Math.max(off, Math.abs(Number(mob.yBodyRot) - Number(mob.getYaw())))
        if (Math.abs(m.turn) > 3.9 && leshyPace(mob) != 'walk') fast++
        held = leshyPace(mob) == pace && Math.abs(m.turn) < 0.5 ? held + 1 : 0
        if (held > 12 && x > 3214 && x < 3234) { speeds.push(m.speed); ways[Number(mob.getX()) > Number(mob.xo) ? 'up' : 'down'] = true }
      }, function () { return ways.up && ways.down && (Number(mob.getX()) < 3210 || Number(mob.getX()) > 3239) }, function (there) {
        check(pace, function () { return called != 1 ? 'the command returned ' + called : !there ? 'never went both ways' : fits(pace, speeds, 60) },
          'to and fro at a ' + pace + ': every tick of the straight within 3% of the clip\'s ' + need(pace).toFixed(4) + ' blocks, the mean within 1%')
        if (pace == 'sprint') check('turns', function () {
          data.turn = { most: turn, bodyOff: off, fastTicks: fast }
          return turn > 3.9 && turn < 4.01 && off < 0.01 && fast == 0 ? true : 'at most ' + turn.toFixed(2) + ' degrees a tick, the body up to ' + off.toFixed(2) + ' off, ' + fast + ' ticks of turning at more than a walk'
        }, 'turned round at 4 degrees a tick at a walk, its body on its heading')
        then()
      })
    }

    // Slantwise, where the path finder alone would go in eighths of a turn and slow at each.
    function comes() {
      run('positioned 3224.5 151 24.5 run leshy auto')
      // its last goal ends, and gives the pace back, within two ticks
      watch(5, function () {}, function () { return false }, called)
    }

    function called() {
      mob.getNavigation().stop()
      mob.setPosition(3205.5, 151, 5.5)
      mob.setYaw(-45)
      stand = level.createEntity('minecraft:armor_stand')
      stand.setPosition(3243.5, 151, 42.5)
      level.addFreshEntity(stand)
      var answer = run('as ' + stand.getStringUuid() + ' at @s run leshy come'), order = [], held = 0, speeds = { walk: [], jog: [], sprint: [] }
      watch(1200, function () {
        var pace = leshyPace(mob), m = leshyMotion(mob)
        if (order[order.length - 1] != pace) { order.push(pace); held = 0 }
        if (++held > 12 && Math.abs(m.turn) < 0.5) speeds[pace].push(m.speed)
      }, function () { return gap() <= TW_M1_STOP }, function (there, n) {
        check('comes', function () {
          data.comes = { ticks: n, order: order.join(' ') }
          if (answer != 1 || !there) return 'the command returned ' + answer + ', ' + gap().toFixed(1) + ' blocks off'
          if (order.join(' ') != 'walk jog sprint jog walk') return 'paces: ' + order.join(' ')
          var odd = ['walk', 'jog', 'sprint'].filter(function (p) { return speeds[p].length < 4 || speeds[p].some(function (v) { return Math.abs(v / need(p) - 1) > 0.03 }) })
          return odd.length == 0 ? true : 'not at the pace of: ' + odd.join(', ') + ' (' + odd.map(function (p) { return Math.min.apply(null, speeds[p]).toFixed(4) + ' to ' + Math.max.apply(null, speeds[p]).toFixed(4) + ' in ' + speeds[p].length }).join('; ') + ')'
        }, 'from 54 blocks off it walks, jogs, sprints, jogs and walks, each at its clip\'s speed')
        // the moment it stands: soon after it may stroll off, since within four blocks of its target nothing holds it there
        var stood = -1, at = 0
        watch(40, function (n) { if (leshyMotion(mob).speed < 1e-4) { stood = n; at = gap() } }, function () { return stood >= 0 }, function () {
          check('arrives', function () {
            data.stands = { after: stood, off: at }
            return there && stood >= 0 && at > TW_M1_STOP - 1 ? true : 'there ' + there + ', stood after ' + stood + ' ticks ' + at.toFixed(2) + ' blocks off'
          }, 'stands still about ' + TW_M1_STOP + ' blocks short')
          ledge()
        })
      })
    }

    // The way back, with a ledge across it.
    function ledge() {
      t.cmd('fill 3200 151 0 3220 151 47 minecraft:stone')
      stand.setPosition(3208.5, 152, 24.5)
      var hop = 0
      watch(1200, function () {
        var up = Number(mob.getY()) - Number(mob.yo)
        hop = Math.max(hop, Number(mob.getY()) - 152)
        data.rise = Math.max(data.rise || 0, up)
      }, function () { return gap() <= TW_M1_STOP }, function (there) {
        check('climbs', function () {
          return there && Math.abs(Number(mob.getY()) - 152) < 0.01 && hop < 0.01 ? true : 'there ' + there + ', at y ' + mob.getY() + ', rose ' + hop + ' past the ledge'
        }, 'went up a ledge of one block and on to its target, never above the ledge')
        wall()
      })
    }

    // Set back, and called anew. Its last way ends first: one that is moved while it goes by a way of Instinct's keeps to that, and
    // getNavigation().stop() ends only the game's. For 40 ticks after a call it answers no other.
    function anew(from, to, then) {
      run('positioned 3224 151 24 run leshy stay')
      watch(45, function () {}, function () { return false }, function () {
        mob.setPosition(from[0], from[1], from[2])
        stand.setPosition(to[0], to[1], to[2])
        run('as ' + stand.getStringUuid() + ' at @s run leshy come')
        then()
      })
    }

    // A wall across its way, and the target behind it. Not a long one: vanilla's path finder looks at no more blocks than
    // sixteen times the follow range, and stops at a wall it cannot see round within them.
    function wall() {
      t.cmd('fill 3200 151 0 3220 151 47 minecraft:air')
      t.cmd('fill 3226 151 4 3226 156 20 minecraft:stone')
      var sprinted = 0, ran = 0
      anew([3208.5, 151, 12.5], [3243.5, 151, 12.5], function () { watch(2400, function () {
        if (leshyPace(mob) == 'sprint' && Number(mob.getX()) < 3226) sprinted++
        if (mob.horizontalCollision) ran++
      }, function () { return gap() <= TW_M1_STOP }, function (there, n) {
        data.wall = { ticks: n, sprinted: sprinted, ran: ran }
        check('round a wall', function () {
          return there && ran == 0 ? true : 'there ' + there + ', ' + gap().toFixed(1) + ' blocks off, ' + ran + ' ticks against the wall'
        }, 'found the way round and never ran into the wall')
        t.cmd('fill 3226 151 0 3226 156 47 minecraft:air')
        stairs()
      }) })
    }

    // Twelve steps along x from 3214, then level ground at that height. It may sprint on the level; counted are the ticks on
    // the flight itself, short of its two ends. Without the rule for steep ground it is sprinting there, both ways.
    function stairs() {
      for (var i = 0; i < 12; i++) t.cmd('fill ' + (3214 + i) + ' 151 18 ' + (3214 + i) + ' ' + (151 + i) + ' 30 minecraft:stone')
      t.cmd('fill 3226 151 18 3246 162 30 minecraft:stone')
      var top = [3243.5, 163, 24.5], foot = [3202.5, 151, 24.5], sprinted = 0, jogged = 0, where = []
      var go = function (from, to, then) {
        anew(from, to, function () { watch(1200, function () {
          if (Number(mob.getY()) < 153 || Number(mob.getY()) > 161) return
          if (leshyPace(mob) == 'sprint') { sprinted++; where.push(there.length + ' ' + Number(mob.getX()).toFixed(1) + ' ' + Number(mob.getY()).toFixed(1)) }
          if (leshyPace(mob) == 'jog') jogged++
        }, function () { return gap() <= TW_M1_STOP }, then) })
      }
      var legs = [[foot, top], [top, foot], [foot, top], [top, foot], [top, foot], [top, foot]], there = []
      var next = function (arrived) {
        if (arrived != null) there.push(arrived)
        var leg = legs[there.length]
        // each a little farther along than the last, so its looks fall on other parts of the steps
        if (leg != null) { go([leg[0][0] + 0.37 * there.length, leg[0][1], leg[0][2]], leg[1], next); return }
        over()
      }
      var over = function () {
          data.stairs = { sprinted: sprinted, jogged: jogged, where: where.slice(0, 20) }
          check('stairs', function () {
            return there.every(function (a) { return a }) && sprinted == 0 && jogged > 180 ? true : 'arrived: ' + there.join(' ') + ', ' + sprinted + ' ticks of sprint and ' + jogged + ' of jog on the steps'
          }, 'up and down twelve steps of a block each, six times: at a jog, without a tick of sprint on them')
          t.cmd('fill 3214 151 18 3246 163 30 minecraft:air')
          mob.setPosition(3208.5, 151, 24.5)
          wander()
      }
      next(null)
    }

    function wander() {
      run('positioned 3224 151 24 run leshy stay')
      var x = Number(mob.getX()), z = Number(mob.getZ()), far = 0
      watch(2400, function () {
        var dx = Number(mob.getX()) - x, dz = Number(mob.getZ()) - z
        far = Math.max(far, Math.sqrt(dx * dx + dz * dz))
      }, function () { return far > 2 }, function () {
        check('wanders', function () { return far > 2 && leshyPace(mob) == 'walk' ? true : 'went ' + far.toFixed(2) + ' blocks at a ' + leshyPace(mob) }, 'with no target it walks off by itself')
        check('info and remove', function () {
          var told = run('positioned 3224 151 24 run leshy info'), gone = run('positioned 3224 151 24 run leshy remove')
          return told == 1 && gone == 1 && mob.isRemoved() ? true : 'info ' + told + ', remove ' + gone
        }, 'the command answers, and takes it away')
        finish()
      })
    }
  }
}
