// The Leshy grabs by itself on a server: whom it has caught it lifts, carries to a wall and throws at it.
//   carries    a wall 11 blocks off: it walks there with them in its hand, though they sneak all the while, as fast as it walks without
//   thrown     the wall hurts them, nothing did before, and they stand free of every block
//   open       with no wall about it throws them the way it faces, and only the ground ends that
//   missed     one who steps back as it reaches is missed, and it stands a second
//   freed      one who hurts it enough on the way is set down at once; less does nothing
//   leaves     one who leaves the game in its hand takes nothing of it along
// Stone at y 150 in the overworld, its chunks held loaded and let go at the end. About a minute.
// Needs Instinct 0.11.0, and -Dcantrip.standin=true for the player.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M11_KEY = 'tw_m11_leshy_grabs'
var TW_M11_AREA = '4288 0 4351 31'
TEST_WORLD_RESTORES[TW_M11_KEY] = ['execute in minecraft:overworld run forceload remove ' + TW_M11_AREA]

TEST_WORLD_TESTS['M11'] = {
  id: 'M11',
  title: 'The Leshy grabs, carries and throws by itself',
  from: 'Instinct (issue 45)',
  where: 'overworld',
  timeout: 20 * 60 * 4,
  expect: 70,
  run: function (t) {
    if (!Platform.isLoaded('entityjs') || global.leshyMind() == null) { t.done('skipped', 'EntityJS or Instinct is not installed'); return }
    var StandIn, testRun = false
    try {
      StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
      testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin')
    } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'no stand-in player: the server runs without Cantrip or -Dcantrip.standin=true'); return }
    var level = t.level, server = t.server, Mind = global.leshyMind(), mob = null, me = null, data = {}, over = false, X = 4288, WALL = 18
    var WALK = Number(LeshyPaces.walk.blocksPerTick)

    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function clear() { for (var y = 145; y <= 165; y += 10) t.cmd('fill ' + X + ' ' + y + ' 0 ' + (X + 63) + ' ' + (y + 9) + ' 31 minecraft:air') }
    function finish() {
      over = true
      if (me != null) try { me.leave() } catch (err) { t.log('leave: ' + err) }
      leshyNear(level, t.pos(X + 32, 151, 16).getCenter()).forEach(function (m) { m.discard() })
      clear()
      t.cmd('forceload remove ' + TW_M11_AREA)
      server.persistentData.remove(TW_M11_KEY)
      t.data(data)
      t.fromRows('the Leshy grabs by itself on a server')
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
    function never() { return false }
    function state() { return String(Mind.state(mob)) }
    function hearts() { return Number(me.player.getHealth()) }
    function named() { return String(me.player.getGameProfile().getName()) }
    function held() { var root = me.player.getRootVehicle(); return root != null && String(root.getStringUuid()) == String(mob.getStringUuid()) }
    // it at x + 6.5 with the player 3 blocks before it, and a wall five high at x + wall
    function begin(wall) {
      if (mob != null) mob.discard()
      clear()
      t.cmd('fill ' + X + ' 150 0 ' + (X + 63) + ' 150 31 minecraft:stone')
      if (wall > 0) t.cmd('fill ' + (X + wall) + ' 151 0 ' + (X + wall) + ' 155 31 minecraft:stone')
      t.cmd('tp ' + named() + ' ' + (X + 9.5) + ' 151 16.5')
      me.player.setHealth(20)
      mob = level.createEntity('faetouched:leshy')
      mob.setPosition(X + 6.5, 151, 16.5)
      mob.setYaw(-90)
      mob.setBodyYaw(-90)
      mob.setYHeadRot(-90)
      level.addFreshEntity(mob)
      Mind.tell(mob, 'alone', true) // it calls no hounds: M12 has those
    }

    server.persistentData.putBoolean(TW_M11_KEY, true)
    t.cmd('forceload add ' + TW_M11_AREA)
    watch(400, function () {}, function () {
      return [[1, 1], [62, 1], [1, 30], [62, 30]].every(function (p) { return level.isPositionEntityTicking(t.pos(X + p[0], 151, p[1])) })
    }, function (ready) {
      if (!ready) { t.row('setup', 'error', 'the chunks did not load'); finish(); return }
      clear()
      t.cmd('fill ' + X + ' 150 0 ' + (X + 63) + ' 150 31 minecraft:stone')
      me = StandIn.join(level, 'm11_player', X + 40, 151, 16.5)
      t.poll(1, function () {
        if (over) return true
        try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
        return false
      })
      // the game lets nothing hurt a player for the first 60 ticks after they join
      watch(70, function () {}, never, carries)
    })

    function carries() {
      begin(WALL)
      var order = [], from = null, walked = 0, ticks = 0, high = 99, x = 0, hurt = 0, at = null, off = 0
      watch(700, function (n) {
        var s = state()
        me.player.setShiftKeyDown(at == null) // as their own game says in every tick while they hold the key
        if (order[order.length - 1] != s) order.push(s)
        if (held()) {
          if (from == null) from = Number(mob.getX())
          hurt = Math.max(hurt, 20 - hearts())
          if (s == 'grab.carry') {
            if (x != 0) { walked += Number(mob.getX()) - x; ticks++ }
            x = Number(mob.getX())
            if (ticks > 20) { high = Math.min(high, Number(me.player.getY()) - 151); off = Math.max(off, Number(me.player.getVehicle().distanceToEntity(me.player))) }
          }
          return
        }
        if (from != null && at == null && hearts() < 19.99) at = { x: Number(me.player.getX()) - X, lost: 20 - hearts() }
      }, function () { return order.indexOf('recover') >= 0 && state() != 'recover' && at != null }, function (there, n) {
        data.carries = { ticks: n, order: order.join(' '), pace: ticks == 0 ? 0 : walked / ticks, high: high, off: off, stands: Number(mob.getX()) - X, hurt: hurt, at: at }
        check('carries', function () {
          if (!/hunt\.caught grab\.reach grab\.carry grab\.aim grab\.throw recover/.test(order.join(' '))) return JSON.stringify(data.carries)
          if (walked < 3 || walked / ticks < WALK * 0.8) return 'it walks ' + walked.toFixed(1) + ' blocks at ' + (walked / ticks).toFixed(3)
          return high > 3 && off < 1 ? true : 'they hang ' + high.toFixed(1) + ' up, ' + off.toFixed(1) + ' from their seat'
        }, 'it lifts whom it has caught, and walks ' + walked.toFixed(1) + ' blocks to the wall with them ' + high.toFixed(1) + ' up')
        check('thrown', function () {
          if (hurt > 0.01) return 'its hand hurts them by ' + hurt
          if (at == null || at.x < WALL - 2) return JSON.stringify(at)
          return level.noCollision(me.player, me.player.getBoundingBox()) ? true : 'they are in a block'
        }, 'the wall takes ' + (at == null ? 0 : at.lost.toFixed(1)) + ' half hearts from them, and nothing did before')
        open()
      })
    }

    function open() {
      begin(0)
      var order = [], was = false, from = 0, far = 0
      watch(300, function () {
        var s = state()
        if (order[order.length - 1] != s) order.push(s)
        if (held()) { was = true; from = Number(me.player.getX()) } else if (was) far = Math.max(far, Number(me.player.getX()) - from)
      }, function () { return was && !held() && state() != 'grab.throw' && Number(me.player.getY()) < 151.1 }, function (there, n) {
        data.open = { ticks: n, order: order.join(' '), far: far }
        check('open', function () { return there && /grab\.reach grab\.throw/.test(order.join(' ')) && far > 6 ? true : JSON.stringify(data.open) }, 'with no wall it throws them ' + far.toFixed(1) + ' blocks, the way it faces')
        missed()
      })
    }

    function missed() {
      begin(WALL)
      var order = [], left = 0, was = false
      watch(200, function (n) {
        var s = state()
        if (order[order.length - 1] != s) order.push(s)
        if (s == 'grab.reach' && left == 0) left = n
        if (left > 0 && n == left + 8) me.player.teleportTo(X + 13.5, 151, 16.5)
        if (held()) was = true
      }, function () { return order.indexOf('recover') >= 0 && state() != 'recover' }, function (there) {
        data.missed = order.join(' ')
        check('missed', function () { return there && !was && /grab\.reach grab\.miss recover/.test(order.join(' ')) ? true : data.missed + ', held ' + was }, 'one who steps back eight ticks after it reaches is missed')
        freed()
      })
    }

    function freed() {
      begin(WALL)
      var began = 0, kept = null, order = []
      function hit(much) { mob.invulnerableTime = 0; t.cmd('damage ' + String(mob.getStringUuid()) + ' ' + much + ' minecraft:player_attack by ' + named()) }
      watch(400, function (n) {
        var s = state()
        if (order[order.length - 1] != s) order.push(s)
        if (s != 'grab.carry') return
        if (began == 0) began = n
        if (n == began + 10) hit(8)
        if (n == began + 30) { kept = held(); hit(8) }
      }, function () { return kept != null && state() == 'recover' }, function (there) {
        data.freed = { order: order.join(' '), kept: kept, up: Number(me.player.getY()) - 151 }
        check('freed', function () { return there && kept === true && !held() && mob.getPassengers().isEmpty() ? true : JSON.stringify(data.freed) }, 'eight half hearts from them do nothing, as much again and it sets them down')
        leaves()
      })
    }

    function leaves() {
      watch(80, function () {}, never, function () {
        begin(WALL)
        watch(200, function () {}, function () { return state() == 'grab.carry' }, function (there) {
          var id = String(mob.getStringUuid())
          me.leave()
          watch(5, function () {}, never, function () {
            data.leaves = { state: state(), gone: mob.isRemoved(), riders: Number(mob.getPassengers().size()) }
            check('leaves', function () { return there && !mob.isRemoved() && mob.getPassengers().isEmpty() && !/^grab/.test(state()) && leshyNear(level, t.pos(X + 32, 151, 16).getCenter()).some(function (m) { return String(m.getStringUuid()) == id }) ? true : JSON.stringify(data.leaves) }, 'one who leaves in its hand is let go first: it stays where it is')
            me = null
            finish()
          })
        })
      })
    }
  }
}
