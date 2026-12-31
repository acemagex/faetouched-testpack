// The Leshy hunts by itself on a server: its state tree (data/faetouched/instinct/leshy.tree.json), played by Instinct, against a
// stand-in player in survival. What the mind and its senses do in general is Instinct's own to test (suite/instinct/testing).
//   far            a player 35 blocks off is not sensed
//   hunts          one 27 blocks off is: it walks, jogs, goes down on all fours, and stands over them, at each clip's pace and with each
//                  pace's box
//   creative       it lets go of a player it cannot hurt
//   stay, auto     told to stay it hunts nobody; let go again, it does
//   shown          a move shown by command stands before the hunt, which goes on after it
//   out of reach   on a pillar: it stares, looks about for a way once, then leaves them be, and hunts again when they come down beside it
//   down a shaft   six blocks below it: the same
//   walled in      behind a wall at its own height: once it leaves them be it does so for long, near as they are
//   turns          it turns to a player behind it no faster than it can, with a way to them under its feet
//   goes home      put down out of its area it goes back
//   falls          off a height it comes down on its feet, and everyone is told the clip
// One stone floor at y 150 in the overworld, its chunks held loaded and let go at the end. About 4 minutes.
// Needs Instinct, and -Dcantrip.standin=true for the player.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M4_KEY = 'tw_m4_leshy_hunts'
var TW_M4_AREA = '3520 0 3583 47'
TEST_WORLD_RESTORES[TW_M4_KEY] = ['execute in minecraft:overworld run forceload remove ' + TW_M4_AREA]

TEST_WORLD_TESTS['M4'] = {
  id: 'M4',
  title: 'The Leshy senses, hunts and leaves be by itself, and its commands stand before that',
  from: 'Instinct (issue 45)',
  where: 'overworld',
  timeout: 20 * 60 * 9,
  expect: 260,
  run: function (t) {
    if (!Platform.isLoaded('entityjs') || global.leshyMind() == null) { t.done('skipped', 'EntityJS or Instinct is not installed'); return }
    var StandIn, testRun = false
    try {
      StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
      testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin')
    } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'no stand-in player: the server runs without Cantrip or -Dcantrip.standin=true'); return }
    var level = t.level, server = t.server, dispatcher = server.getCommands().getDispatcher(), Mind = global.leshyMind()
    var source = server.createCommandSourceStack().withSuppressedOutput(), mob = null, me = null, data = {}, over = false

    function run(command) { return Number(dispatcher.execute('execute in minecraft:overworld ' + command, source)) }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function finish() {
      over = true
      if (me != null) try { me.leave() } catch (err) { t.log('leave: ' + err) }
      leshyNear(level, t.pos(3552, 151, 24).getCenter()).forEach(function (m) { m.discard() })
      t.cmd('fill 3520 143 0 3583 149 47 minecraft:air')
      t.cmd('fill 3520 150 0 3583 158 47 minecraft:air')
      t.cmd('forceload remove ' + TW_M4_AREA)
      server.persistentData.remove(TW_M4_KEY)
      t.data(data)
      t.fromRows('the Leshy hunts on a server')
    }
    function watch(ticks, each, done, then) {
      var n = 0
      t.poll(1, function () {
        n++
        var there
        try { each(n); there = done(n) } catch (err) { t.row('watching', 'error', 'threw ' + err); finish(); return true }
        if (!there && n < ticks) return false
        try { then(there === true, n) } catch (err) { t.row('after watching', 'error', 'threw ' + err); finish() }
        return true
      })
    }
    function nothing() {}
    function state() { return String(Mind.state(mob)) }
    function high() { var b = mob.getBoundingBox(); return Number(b.maxY) - Number(b.minY) }
    function name() { return String(me.player.getGameProfile().getName()) }
    function put(x, y, z) { t.cmd('tp ' + name() + ' ' + x + ' ' + y + ' ' + z) }
    function mode(m) { t.cmd('gamemode ' + m + ' ' + name()) }
    function back(x) {
      if (mob != null) mob.discard()
      mob = level.createEntity('faetouched:leshy')
      mob.setPosition(x, 151, 24.5)
      mob.setYaw(-90)
      mob.setBodyYaw(-90)
      mob.setYHeadRot(-90)
      level.addFreshEntity(mob)
      Mind.tell(mob, 'alone', true) // it calls no hounds: M12 has those
    }
    function here(c) { return run('positioned ' + Number(mob.getX()).toFixed(1) + ' 151 ' + Number(mob.getZ()).toFixed(1) + ' run leshy ' + c) }

    server.persistentData.putBoolean(TW_M4_KEY, true)
    t.cmd('forceload add ' + TW_M4_AREA)
    watch(400, nothing, function () {
      return [[3521, 1], [3582, 1], [3521, 46], [3582, 46]].every(function (p) { return level.isPositionEntityTicking(t.pos(p[0], 151, p[1])) })
    }, function (ready) {
      if (!ready) { t.row('setup', 'error', 'the chunks did not load'); finish(); return }
      t.cmd('fill 3520 150 0 3583 150 47 minecraft:stone')
      me = StandIn.join(level, 'm4_player', 3562, 151, 24.5)
      t.poll(1, function () {
        if (over) return true
        try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
        return false
      })
      back(3526.5)
      far()
    })

    function far() {
      var odd = ''
      watch(60, function (n) { if (n > 2 && !/^calm/.test(state())) odd = state() }, function () { return false }, function () {
        check('far', function () { return odd == '' ? true : 'it is in ' + odd }, 'a player 35 blocks off is left in peace')
        back(3526.5)
        put(3553.5, 151, 24.5)
        hunts()
      })
    }

    function hunts() {
      var order = [], held = 0, seen = { walk: [], jog: [], sprint: [] }, boxes = {}
      watch(900, function () {
        var s = state()
        if (order[order.length - 1] != s) { order.push(s); held = 0 }
        var pace = s.split('.')[1]
        if (++held > 6 && seen[pace] != null) { seen[pace].push(leshyMotion(mob).speed); boxes[pace] = high() }
      }, function () { return state() == 'gore' }, function (there, n) {
        data.hunts = { ticks: n, order: order.join(' '), boxes: boxes, gap: Number(mob.distanceToEntity(me.player)) }
        check('hunts', function () {
          if (!there || !/hunt\.walk hunt\.jog hunt\.sprint gore$/.test(order.join(' '))) return order.join(' ')
          var low = Math.min.apply(null, seen.sprint), want = Number(LeshyPaces.sprint.blocksPerTick), most = Math.max.apply(null, seen.sprint)
          data.hunts.sprint = [seen.sprint.length, low, most]
          if (seen.sprint.length < 15 || most > want * 1.03 || seen.sprint[seen.sprint.length - 1] < want * 0.97) return 'it sprints at ' + low.toFixed(4) + ' to ' + most.toFixed(4) + ' in ' + seen.sprint.length + ' ticks'
          if (Math.abs(boxes.sprint - 3.4) > 0.01) return 'on all fours it is ' + boxes.sprint.toFixed(2) + ' high'
          return data.hunts.gap < 9.6 && data.hunts.gap > 8.4 ? true : 'it gores ' + data.hunts.gap.toFixed(1) + ' blocks off'
        }, 'a player 27 blocks off: it walks, jogs, sprints at its clip\'s pace with the low box, and gores (M7 has the rest)')
        mode('creative')
        watch(60, nothing, function () { return /^calm/.test(state()) }, function (calm) {
          check('creative', function () { return calm ? true : 'it is in ' + state() }, 'it lets go of a player it cannot hurt')
          stay()
        })
      })
    }

    function stay() {
      back(3526.5)
      var odd = ''
      watch(60, function (n) {
        if (n == 5) here('stay')
        if (n == 10) mode('survival')
        if (n > 12 && !/^calm/.test(state())) odd = state()
      }, function () { return false }, function () {
        here('auto')
        Mind.tell(mob, 'alone', true) // auto lets it howl again too, and that is M12's
        watch(30, nothing, function () { return /^hunt/.test(state()) }, function (hunts) {
          check('stay, auto', function () { return odd == '' && hunts ? true : 'told to stay it went to "' + odd + '"; let go it is in ' + state() }, 'told to stay it hunts nobody; let go again it does')
          shown()
        })
      })
    }

    function shown() {
      back(3526.5)
      var sent = -1, during = 0, seen = ''
      watch(260, function (n) {
        if (n == 10) sent = here('miss')
        if (n > 10 && state() == 'shown') { during++; seen = String(mob.getSyncedData('leshy_show')) || seen }
      }, function (n) { return n > 20 && during > 0 && state() != 'shown' }, function (ended) {
        watch(10, nothing, function () { return /^hunt/.test(state()) }, function (hunts) {
          data.shown = { ticks: during, told: seen }
          check('shown', function () { return sent == 1 && ended && during > 38 && during < 60 && / miss /.test(seen) && hunts ? true : 'the command returned ' + sent + ', ' + during + ' ticks shown, told "' + seen + '", now in ' + state() },
            'in the middle of a hunt it shows its miss when asked, and hunts on')
          outOfReach()
        })
      })
    }

    function outOfReach() {
      back(3530.5)
      t.cmd('fill 3542 151 24 3542 156 24 minecraft:stone')
      put(3542.5, 157, 24.5)
      var order = []
      watch(1500, function () { var s = state().replace(/^calm.*/, 'calm'); if (order[order.length - 1] != s) order.push(s) }, function () { return state() == 'leave_be' }, function (there, n) {
        data.outOfReach = { ticks: n, order: order.join(' ') }
        var baffled = order.filter(function (s) { return s == 'hunt.baffled' }).length, searched = order.filter(function (s) { return s == 'search' }).length
        watch(100, nothing, function () { return state() != 'leave_be' }, function (left) {
          var held = state()
          put(Number(mob.getX()) + 4, 151, Number(mob.getZ()))
          watch(20, nothing, function () { return /^hunt/.test(state()) }, function (hunts) {
            check('out of reach', function () { return there && baffled >= 1 && searched == 1 && !left && hunts ? true : order.join(' ') + '; five seconds on ' + held + '; with them beside it ' + state() },
              'a player on a pillar: it stares, searches once and leaves them be, and hunts when they come down beside it')
            shaft()
          })
        })
      })
    }

    // Whom it cannot get at, down a shaft or behind walls: it leaves them be, and that lasts.
    function apart(name, lay, x, y, says, then) {
      t.cmd('fill 3542 151 24 3542 156 24 minecraft:air')
      back(3530.5)
      mode('survival')
      lay()
      put(x, y, 24.5)
      var left = 0, order = []
      watch(1300, function () {
        var s = state().replace(/^calm.*/, 'calm')
        if (order[order.length - 1] != s) order.push(s)
        if (s == 'leave_be') left++
      }, function () { return left >= 100 }, function (there, n) {
        data[name] = { ticks: n, order: order.join(' ') }
        check(name, function () { return there && order.filter(function (s) { return s == 'leave_be' }).length == 1 ? true : order.join(' ') + '; left alone for ' + left + ' ticks' }, says)
        then()
      })
    }
    function shaft() {
      apart('down a shaft', function () {
        t.cmd('fill 3541 143 23 3543 149 25 minecraft:stone')
        t.cmd('fill 3542 144 24 3542 150 24 minecraft:air')
      }, 3542.5, 144, 'a player six blocks down a shaft: it stares, and leaves them be for long', walled)
    }
    function walled() {
      t.cmd('fill 3541 143 23 3543 149 25 minecraft:air')
      t.cmd('fill 3542 150 24 3542 150 24 minecraft:stone')
      apart('walled in', function () {
        t.cmd('fill 3540 151 22 3544 154 26 minecraft:stone')
        t.cmd('fill 3541 151 23 3543 153 25 minecraft:air')
      }, 3542.5, 151, 'a player in a hut of stone: the same, near as they are', turns)
    }
    function turns() {
      t.cmd('fill 3540 151 22 3544 154 26 minecraft:air')
      back(3542.5)
      put(3526.5, 151, 27.5)
      var was = null, most = 0, noticed = 0
      watch(80, function () {
        var yaw = Number(mob.getYaw())
        if (state() == 'hunt.notice') { noticed++; if (was != null) most = Math.max(most, Math.abs(((yaw - was) % 360 + 540) % 360 - 180)) }
        was = yaw
      }, function () { return noticed > 0 && state() != 'hunt.notice' }, function (done) {
        data.turns = { ticks: noticed, most: most }
        check('turns', function () { return done && noticed > 25 && noticed < 45 && most < 4.6 ? true : noticed + ' ticks, at most ' + most.toFixed(2) + ' degrees in one, now in ' + state() }, 'a player behind it: it turns at its own rate, though its way would turn it too')
        home()
      })
    }
    function home() {
      mode('creative')
      back(3526.5)
      watch(400, function (n) {
        if (n == 5) mob.setPosition(3576.5, 151, 24.5)
      }, function (n) { return n > 20 && Number(mob.getX()) < 3559 }, function (there) {
        check('goes home', function () { return there ? true : 'it is at ' + Number(mob.getX()).toFixed(1) + ' in ' + state() }, 'fifty blocks from its home it goes back')
        falls()
      })
    }

    function falls() {
      mode('creative')
      back(3560.5)
      var clip = '', order = []
      watch(200, function (n) {
        if (n == 5) mob.setPosition(3560.5, 158, 24.5)
        var s = state().replace(/^calm.*/, 'calm')
        if (order[order.length - 1] != s) order.push(s)
        if (s == 'land') clip = String(Mind.clip(mob)) || clip
      }, function (n) { return n > 20 && order.length > 2 && /^calm/.test(state()) }, function () {
        data.falls = { order: order.join(' '), clip: clip }
        check('falls', function () { return order.join(' ') == 'calm fall land calm' && / land_feet$/.test(clip) ? true : order.join(' ') + ', told "' + clip + '"' }, 'seven blocks down: it falls, and lands on its feet with that clip')
        finish()
      })
    }
  }
}
