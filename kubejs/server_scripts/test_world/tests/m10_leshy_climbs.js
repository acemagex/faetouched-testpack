// The Leshy climbs by itself on a server: Instinct asks for a crossing where walking leads nowhere, its state tree takes a climb, and
// faetouched_leshy.js plays it (leshyAsk, leshyCross). Which ledges it climbs is tools/test-leshy-leap.js's to test.
//   two up         a player right over it on a ledge two blocks high: it comes to the foot, climbs, and has them
//   three up       three blocks, the player farther in: it hunts on up there
//   slantwise      the ledge lies across its way: it turns square to it first
//   called         its caller on a ledge three high: /leshy come climbs too
//   turned away    it stands at the foot with its back to the ledge: it turns to it and climbs
//   let go         pushed off its plan with its body in the ledge's corner: it is put where it can stand, and hunts on
//   taken away     removed while it hangs: nothing of it stays behind
// In all of them it is never hurt, never in a block once it stands, and goes no faster than its clip.
// Stone at y 150 in the overworld, its chunks held loaded and let go at the end. About two minutes.
// Needs Instinct 0.11.0, and -Dcantrip.standin=true for the player.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M10_KEY = 'tw_m10_leshy_climbs'
var TW_M10_AREA = '4160 0 4223 31'
TEST_WORLD_RESTORES[TW_M10_KEY] = ['execute in minecraft:overworld run forceload remove ' + TW_M10_AREA]

TEST_WORLD_TESTS['M10'] = {
  id: 'M10',
  title: 'The Leshy climbs ledges two and three blocks up by itself',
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
    var level = t.level, server = t.server, Mind = global.leshyMind(), mob = null, me = null, data = {}, over = false, X = 4160

    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function clear() { for (var y = 145; y <= 165; y += 10) t.cmd('fill ' + X + ' ' + y + ' 0 ' + (X + 63) + ' ' + (y + 9) + ' 31 minecraft:air') }
    function stone(x0, y0, z0, x1, y1, z1) { t.cmd('fill ' + (X + x0) + ' ' + y0 + ' ' + z0 + ' ' + (X + x1) + ' ' + y1 + ' ' + z1 + ' minecraft:stone') }
    function name() { return String(me.player.getGameProfile().getName()) }
    function finish() {
      over = true
      if (me != null) try { me.leave() } catch (err) { t.log('leave: ' + err) }
      leshyNear(level, t.pos(X + 32, 151, 16).getCenter()).forEach(function (m) { m.discard() })
      clear()
      t.cmd('forceload remove ' + TW_M10_AREA)
      server.persistentData.remove(TW_M10_KEY)
      t.data(data)
      t.fromRows('the Leshy climbs by itself on a server')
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

    server.persistentData.putBoolean(TW_M10_KEY, true)
    t.cmd('forceload add ' + TW_M10_AREA)

    // The near floor reaches to x + 23, the ledge begins at x + 24. at: where the player stands on it.
    var cases = [
      { name: 'two up', high: 2, at: [24.8, 16.5], says: 'a player right over it, two blocks up: it climbs and has them' },
      { name: 'three up', high: 3, at: [34.5, 16.5], says: 'three blocks up, the player ten blocks in: it climbs and hunts on' },
      { name: 'slantwise', high: 3, at: [30.5, 26.5], from: [14.5, 8.5], says: 'the ledge across its way: it turns square to it and climbs' },
      { name: 'called', high: 3, at: [32.5, 16.5], called: true, says: 'its caller on a ledge: it climbs to them' },
      { name: 'let go', high: 3, at: [34.5, 16.5], push: true, says: 'pushed off its climb with its body in the ledge: it is put where it can stand' },
      { name: 'turned away', high: 2, at: [32.5, 16.5], from: [21.5, 16.5], yaw: 90, called: true, says: 'its back to the ledge at its foot: it turns to it and climbs' },
      { name: 'taken away', high: 3, at: [34.5, 16.5], gone: true, says: 'removed while it hangs by its hands: nothing of it stays' }
    ]
    var at = -1

    watch(400, function () {}, function () {
      return [[1, 1], [62, 1], [1, 30], [62, 30]].every(function (p) { return level.isPositionEntityTicking(t.pos(X + p[0], 151, p[1])) })
    }, function (ready) {
      if (!ready) { t.row('setup', 'error', 'the chunks did not load'); finish(); return }
      clear()
      stone(0, 150, 0, 63, 150, 31)
      me = StandIn.join(level, 'm10_player', X + 60, 151, 16.5)
      t.poll(1, function () {
        if (over) return true
        try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
        return false
      })
      next()
    })

    function next() {
      var c = cases[++at]
      if (c == null) { finish(); return }
      if (mob != null) mob.discard()
      clear()
      stone(0, 150, 0, 23, 150, 31)
      stone(24, 150, 0, 63, 150 + c.high, 31)
      t.cmd('gamemode ' + (c.called ? 'creative' : 'survival') + ' ' + name())
      t.cmd('tp ' + name() + ' ' + (X + c.at[0]) + ' ' + (151 + c.high) + ' ' + c.at[1])
      mob = level.createEntity('faetouched:leshy')
      mob.setPosition(X + (c.from == null ? 12.5 : c.from[0]), 151, c.from == null ? 16.5 : c.from[1])
      var yaw = c.yaw == null ? -90 : c.yaw
      mob.setYaw(yaw)
      mob.setBodyYaw(yaw)
      mob.setYHeadRot(yaw)
      level.addFreshEntity(mob)
      Mind.tell(mob, 'alone', true) // it calls no hounds: M12 has those
      var order = [], climbs = [], plan = null, health = -1, fast = 0, was = null, hung = 0, pushed = false, inside = '', top = 151 + c.high
      watch(500, function (n) {
        if (n == 3 && c.called) t.cmd('execute as ' + name() + ' at @s run leshy come')
        if (health < 0) health = Number(mob.getHealth())
        var s = state(), f = flight(), x = Number(mob.getX()), y = Number(mob.getY()), z = Number(mob.getZ())
        if (order[order.length - 1] != s) order.push(s)
        if (f != null && f.plan !== plan) { plan = f.plan; climbs.push(plan.kind + ' ' + plan.up) }
        if (f != null && was != null) fast = Math.max(fast, Math.abs(x - was[0]) + Math.abs(y - was[1]) + Math.abs(z - was[2]))
        was = [x, y, z]
        if (f == null) return
        var up = y - f.plan.y, on = (x - f.plan.x) * f.plan.dx
        if (up > 0.2 && up < c.high - 0.1 && on > 0.3) {
          hung++
          if (c.gone) { mob.discard(); return }
          if (c.push && !pushed) { pushed = true; mob.setPosition(x, y, z + 0.6) }
        }
      }, function () {
        if (pushed && flight() == null && inside == '') inside = level.noCollision(mob, mob.getBoundingBox()) ? 'stands free' : 'is in a block'
        if (c.gone) return mob.isRemoved()
        return c.push ? pushed && flight() == null && Number(mob.getY()) > top - 0.1 : climbs.length > 0 && flight() == null && Number(mob.getY()) > top - 0.1
      }, function (there, n) {
        data[c.name] = { ticks: n, order: order.join(' '), climbs: climbs, fast: fast, hung: hung, inside: inside, end: String(mob.persistentData.getString('leshy_leapt')) }
        check(c.name, function () {
          var told = order.join(' ') + '; ' + climbs.join(', ') + '; ' + data[c.name].end + '; at height ' + (Number(mob.getY()) - 151).toFixed(2)
          if (!there || climbs[0] != 'climb ' + c.high) return told
          if (c.gone) return flight() == null && leshyNear(level, t.pos(X + 24, 152, 16).getCenter()).length == 0 ? true : told + '; something of it is left'
          if (Number(mob.getHealth()) < health) return told + '; hurt'
          if (order.indexOf(c.called ? 'called.climb' : 'hunt.climb') < 0 || hung < 3) return told + '; carried by its hands for ' + hung + ' ticks'
          if (c.push) return inside == 'stands free' ? true : told + '; let go it ' + inside
          if (climbs.length != 1 || fast > 0.45) return told + '; up to ' + fast.toFixed(2) + ' blocks a tick'
          return level.noCollision(mob, mob.getBoundingBox()) && Math.abs(Number(mob.getY()) - top) < 0.1 ? true : told + '; in a block'
        }, c.says)
        next()
      })
    }
  }
}
