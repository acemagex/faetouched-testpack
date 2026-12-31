// The Leshy leaps by itself on a server: Instinct asks for a leap where walking leads nowhere, its state tree takes it, and
// faetouched_leshy.js flies it (leshyAsk, leshyCross). The leap itself is M2's to test.
//   gap            hunting over a gap six wide: out of its sprint, onto its hands, and on at a sprint without a stop
//   up a ledge     four blocks up onto its feet, and on
//   from standing  three blocks from the edge
//   round          a wall it can walk round it walks round
//   will not       a player on an island three blocks wide: it stares, and never leaps
//   broken off     a wall put in its way in mid-air: it falls, the clients are told, and it hunts on
//   course         /leshy course: its gap and its ledge are leapt, nothing of it is left after "course off"
//   cost           what its looks for a leap take, in all these: of any one tick, the first after the server's start with the rest,
//                  and altogether. By the clock, so a pause of Java's own in a look counts: one tick over the limit is worth a second run
// Stone floors at y 150 in the overworld, their chunks held loaded and let go at the end. About 2 minutes.
// Needs Instinct, and -Dcantrip.standin=true for the player.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M5_KEY = 'tw_m5_leshy_leaps'
var TW_M5_AREA = '3648 0 3711 31'
TEST_WORLD_RESTORES[TW_M5_KEY] = ['execute in minecraft:overworld run forceload remove ' + TW_M5_AREA]

TEST_WORLD_TESTS['M5'] = {
  id: 'M5',
  title: 'The Leshy leaps by itself while it hunts, where walking leads nowhere',
  from: 'Instinct (issue 45)',
  where: 'overworld',
  timeout: 20 * 60 * 5,
  expect: 120,
  run: function (t) {
    if (!Platform.isLoaded('entityjs') || global.leshyMind() == null) { t.done('skipped', 'EntityJS or Instinct is not installed'); return }
    var StandIn, testRun = false
    try {
      StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
      testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin')
    } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'no stand-in player: the server runs without Cantrip or -Dcantrip.standin=true'); return }
    var level = t.level, server = t.server, Mind = global.leshyMind(), mob = null, me = null, data = {}, over = false, X = 3648, asks = []
    var ticks = [], whole = [], now = null // milliseconds: of each tick that looked, of each look from its beginning to its end, and the one it is on

    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function clear() { for (var y = 140; y <= 160; y += 10) t.cmd('fill ' + X + ' ' + y + ' 0 ' + (X + 63) + ' ' + (y + 9) + ' 31 minecraft:air') }
    function stone(x0, y0, z0, x1, y1, z1) { t.cmd('fill ' + (X + x0) + ' ' + y0 + ' ' + z0 + ' ' + (X + x1) + ' ' + y1 + ' ' + z1 + ' minecraft:stone') }
    function finish() {
      over = true
      Mind.crosses('faetouched:leshy', leshyAsk, leshyCross)
      if (me != null) try { me.leave() } catch (err) { t.log('leave: ' + err) }
      leshyNear(level, t.pos(X + 32, 151, 16).getCenter()).forEach(function (m) { m.discard() })
      clear()
      t.cmd('forceload remove ' + TW_M5_AREA)
      server.persistentData.remove(TW_M5_KEY)
      t.data(data)
      t.fromRows('the Leshy leaps by itself on a server')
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
    function state() { return String(Mind.state(mob)) }
    function flight() { return global.leshyFlights[String(mob.getStringUuid())] }

    server.persistentData.putBoolean(TW_M5_KEY, true)
    t.cmd('forceload add ' + TW_M5_AREA)
    // Every look is timed, in each tick that it goes on: they are what a leap costs the server. None is made again, for a player meets
    // the first try. A look ends where leshyAsk keeps nothing of it.
    Mind.crosses('faetouched:leshy', function (m, ask) {
      var from = Date.now()
      leshyAsk(m, ask)
      var took = Date.now() - from
      ticks.push(took)
      if (now == null) now = { ms: 0, ticks: 0, most: 0 }
      now.ms += took
      now.ticks++
      now.most = Math.max(now.most, took)
      if (leshyLooks[String(m.getStringUuid())] != null) return
      whole.push(now)
      asks.push([Number(m.tickCount), (Number(m.getX()) - X).toFixed(1), Number(ask.clear()).toFixed(1), Number(ask.speed()).toFixed(3), Number(ask.paced()), now.ms + 'ms in ' + now.ticks + ', at most ' + now.most, String(m.persistentData.getString('leshy_leapt'))].join(' '))
      now = null
    }, leshyCross)

    // It senses 30 blocks, so whom it shall hunt starts nearer than that, and it lets go whoever is over 48 from where it was put.
    // Each ground is laid afresh: the near floor to x + 23, then what it has to get over. land: what it shall land on, or none for no leap.
    var cases = [
      { name: 'gap', lay: function () { stone(30, 150, 0, 63, 150, 31) }, from: 7.5, prey: 36.5, on: 53.5, up: 151, kind: 'run', land: 'hands', says: 'over six blocks of nothing, out of its sprint, and on' },
      { name: 'up a ledge', lay: function () { stone(24, 150, 0, 63, 154, 31) }, from: 12.5, prey: 40.5, up: 155, land: 'feet', says: 'four blocks up, onto its feet, and on' },
      { name: 'from standing', lay: function () { stone(30, 150, 0, 63, 150, 31) }, from: 20.5, prey: 45.5, up: 151, kind: 'stand', land: 'hands', says: 'three blocks from the edge, with no run-up' },
      { name: 'round', lay: function () { stone(24, 150, 0, 63, 150, 31); stone(14, 151, 11, 14, 158, 21) }, from: 2.5, prey: 28.5, up: 151, says: 'a wall eleven wide: it walks round it' },
      { name: 'will not', lay: function () { stone(31, 150, 15, 33, 150, 17) }, from: 4.5, prey: 32.5, up: 151, stays: true, says: 'a player on an island three wide: it stares at them, and stays' }
    ]
    var at = -1

    watch(400, function () {}, function () {
      return [[1, 1], [62, 1], [1, 30], [62, 30]].every(function (p) { return level.isPositionEntityTicking(t.pos(X + p[0], 151, p[1])) })
    }, function (ready) {
      if (!ready) { t.row('setup', 'error', 'the chunks did not load'); finish(); return }
      clear()
      stone(0, 150, 0, 63, 150, 31)
      me = StandIn.join(level, 'm5_player', X + 60, 151, 16.5)
      t.poll(1, function () {
        if (over) return true
        try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
        return false
      })
      next()
    })

    // Instinct may go by the land as it was for 20 ticks more, so the Leshy comes after that.
    function begin(c, then) {
      if (mob != null) mob.discard()
      clear()
      stone(0, 150, 0, 23, 150, 31)
      c.lay()
      t.cmd('tp ' + String(me.player.getGameProfile().getName()) + ' ' + (X + c.prey) + ' ' + c.up + ' 16.5')
      watch(21, function () {}, function () { return false }, function () {
        mob = level.createEntity('faetouched:leshy')
        mob.setPosition(X + c.from, 151, 16.5)
        mob.setYaw(-90)
        mob.setBodyYaw(-90)
        mob.setYHeadRot(-90)
        level.addFreshEntity(mob)
        Mind.tell(mob, 'alone', true) // it calls no hounds: M12 has those
        then()
      })
    }

    function next() {
      var c = cases[++at]
      if (c == null) { course(); return }
      begin(c, function () { hunt(c) })
    }

    function hunt(c) {
      asks = []
      var order = [], leaps = [], plan = null, health = -1, after = -1, slow = 9, was = null
      watch(700, function (n) {
        if (health < 0) health = Number(mob.getHealth())
        var s = state(), f = flight(), x = Number(mob.getX()), z = Number(mob.getZ())
        if (order[order.length - 1] != s) order.push(s)
        if (f != null && f.plan !== plan) {
          plan = f.plan
          leaps.push(plan.kind + ' ' + plan.land)
          // it lands beside them, and would stop there at once: they are on from there, for it to run after
          if (c.on != null) t.cmd('tp ' + String(me.player.getGameProfile().getName()) + ' ' + (X + c.on) + ' ' + c.up + ' 16.5')
        }
        // the ten ticks after it: how slow it gets. The first without a flight still shows the flight's own last step, the end of the landing clip
        if (plan != null && f == null && after < 10) { after++; if (after > 0) slow = Math.min(slow, Math.sqrt((x - was[0]) * (x - was[0]) + (z - was[1]) * (z - was[1]))) }
        was = [x, z]
      }, function () { return state() == 'hunt.caught' || state() == 'gore' || c.stays && state() == 'leave_be' }, function (there, n) {
        data[c.name] = { ticks: n, asks: asks.slice(0, 40), order: order.join(' '), leaps: leaps, slow: slow, end: String(mob.persistentData.getString('leshy_leapt')) }
        check(c.name, function () {
          var told = order.join(' ') + '; leaps: ' + leaps.join(', ') + '; ' + data[c.name].end
          if (!there || Number(mob.getHealth()) < health) return told + ', health ' + mob.getHealth()
          if (c.land == null) return leaps.length == 0 ? true : told
          if (leaps.length != 1 || leaps[0].split(' ')[1] != c.land || c.kind != null && leaps[0].split(' ')[0] != c.kind) return told
          if (order.indexOf('hunt.baffled') >= 0) return 'it finds no way though it leapt: ' + told
          if (c.kind == 'run' && slow < Number(LeshyPaces.sprint.blocksPerTick) * 0.8) return 'it runs on at only ' + slow.toFixed(3) + ' blocks a tick'
          return Math.abs(Number(mob.getY()) - c.up) < 0.1 ? true : 'it stands at ' + mob.getY()
        }, c.says)
        next()
      })
    }

    // The author's play-test course, built above the empty plot: over its gap, then up its ledge once they have gone up there.
    function course() {
      if (mob != null) mob.discard()
      clear()
      asks = []
      var name = String(me.player.getGameProfile().getName()), as = 'execute as ' + name + ' at @s positioned ' + (X + 4) + ' 151 16 run leshy course', seen = [], plan = null
      t.cmd('tp ' + name + ' ' + (X + 4) + ' 151 16')
      t.cmd(as)
      mob = leshyNear(level, t.pos(X + 6, 182, 16).getCenter())[0]
      if (mob == null) { t.row('course', 'fail', 'the command puts no Leshy there'); broken(); return }
      var y0 = Number(mob.getY()), up = false, health = Number(mob.getHealth())
      watch(900, function () {
        var f = flight()
        if (f != null && f.plan !== plan) { plan = f.plan; seen.push(plan.land) }
        if (!up && seen.length == 1 && f == null) { up = true; t.cmd('tp ' + name + ' ' + (X + 50) + ' ' + (y0 + 4) + ' 12.5') }
      }, function () { return up && Number(mob.getY()) > y0 + 3.9 && flight() == null }, function (there) {
        data.course = { asks: asks.slice(0, 80), leaps: seen, y: Number(mob.getY()) - y0, state: state() }
        var whole = Number(mob.getHealth()) >= health
        t.cmd(as + ' off')
        watch(3, function () {}, function () { return false }, function () {
          var left = 0
          for (var x = 0; x < 60; x += 3) for (var z = 5; z < 28; z++) for (var y = 180; y < 187; y++) if (t.blockId(X + x, y, z) != 'minecraft:air') left++
          check('course', function () { return there && whole && seen.join(' ') == 'hands feet' && left == 0 && leshyNear(level, t.pos(X + 30, 182, 16).getCenter()).length == 0 ? true : seen.join(' ') + ', in ' + data.course.state + ' at height ' + data.course.y + ', ' + mob.persistentData.getString('leshy_leapt') + ', ' + left + ' blocks left' }, '/leshy course: over the gap onto its hands, up the ledge onto its feet, and nothing left after "course off"')
          broken()
        })
      })
    }

    function broken() {
      begin(cases[0], cutOff)
    }

    function cutOff() {
      var cut = false, told = ''
      watch(500, function () {
        var f = flight()
        if (f == null || cut || f.t < f.plan.off + 3) return
        cut = true
        stone(25, 145, 0, 26, 165, 31)
      }, function () { return cut && flight() == null }, function (off) {
        told = String(mob.getSyncedData('leshy_plan'))
        var s = state(), end = String(mob.persistentData.getString('leshy_leapt'))
        data.broken = { state: s, told: told, end: end }
        check('broken off', function () { return off && told == '' && !/leap/.test(s) && /^broken off/.test(end) ? true : 'cut ' + cut + ', now in ' + s + ', the clients are told "' + told + '", ' + end }, 'a wall in its way in mid-air: it lets go of its leap, and the clients know')
        var sum = whole.reduce(function (a, b) { return a + b.ms }, 0), most = ticks.reduce(function (a, b) { return Math.max(a, b) }, 0)
        var dear = whole.reduce(function (a, b) { return b.ms > a.ms ? b : a }, { ms: 0, ticks: 0, most: 0 }), first = ticks.slice(0, 40)
        data.cost = { looks: whole.length, all: sum, most: most, dearest: dear, first: first }
        check('cost', function () { return whole.length > 0 && sum < whole.length * 5 && most < 20 ? true : 'the first ticks: ' + first.join(' ') + '; more than 9: ' + ticks.filter(function (n) { return n > 9 }).join(' ') },
          whole.length + ' looks took ' + sum + ' ms together, the dearest ' + dear.ms + ' in ' + dear.ticks + ' ticks, and no tick more than ' + most)
        finish()
      })
    }
  }
}
