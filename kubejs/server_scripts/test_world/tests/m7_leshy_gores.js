// The Leshy gores by itself on a server: out of its sprint, at the player it hunts.
//   gores      one blow between its hook marks, without slowing, and it runs on past them and turns back
//   notice     its head goes down 18 ticks before the blow: about 0.9 seconds (the author's), for one who stands and one who runs
//   flees      one who runs from it at a player's sprint is struck too
//   near       and one ten blocks off, for whom its sprint begins just before
//   aside      one who walks aside once the head goes down is not
//   held       whom it hit cannot walk, for as long as faetouched:gored lasts, and then can (needs Cantrip with cantrip:give_status)
//   edge       with a drop behind the player it stops before it, and falls nowhere
//   staggered  broken in the middle of a gore it stops, and does nothing until its guard is back
// One stone floor at y 150 in the overworld, its chunks held loaded and let go at the end. About 1 and a half minutes.
// Needs Instinct, and -Dcantrip.standin=true for the player.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M7_KEY = 'tw_m7_leshy_gores'
var TW_M7_AREA = '3776 0 3839 31'
TEST_WORLD_RESTORES[TW_M7_KEY] = ['execute in minecraft:overworld run forceload remove ' + TW_M7_AREA]

TEST_WORLD_TESTS['M7'] = {
  id: 'M7',
  title: 'The Leshy gores out of its sprint: one blow, a stun, and on past them',
  from: 'Instinct (issue 45)',
  where: 'overworld',
  timeout: 20 * 60 * 4,
  expect: 90,
  run: function (t) {
    if (!Platform.isLoaded('entityjs') || global.leshyMind() == null) { t.done('skipped', 'EntityJS or Instinct is not installed'); return }
    var StandIn, testRun = false
    try {
      StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
      testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin')
    } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'no stand-in player: the server runs without Cantrip or -Dcantrip.standin=true'); return }
    var level = t.level, server = t.server, Mind = global.leshyMind(), mob = null, me = null, data = {}, over = false, X = 3776
    var SPRINT = Number(LeshyPaces.sprint.blocksPerTick)
    var HOOK = Number(JsonIO.read('kubejs/data/faetouched/instinct/leshy.body.json').clips.gore.marks.hook) // ticks from its head going down to its blow
    var version = String(Platform.getInfo('cantrip').version)
    var knows = Number(version.split('.')[0]) > 0 || Number(version.split('.')[1]) >= 6 // its rule words came with 0.6.0

    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function clear() { for (var y = 140; y <= 160; y += 10) t.cmd('fill ' + X + ' ' + y + ' 0 ' + (X + 63) + ' ' + (y + 9) + ' 31 minecraft:air') }
    function finish() {
      over = true
      if (me != null) try { me.leave() } catch (err) { t.log('leave: ' + err) }
      leshyNear(level, t.pos(X + 32, 151, 16).getCenter()).forEach(function (m) { m.discard() })
      clear()
      t.cmd('forceload remove ' + TW_M7_AREA)
      server.persistentData.remove(TW_M7_KEY)
      t.data(data)
      t.fromRows('the Leshy gores by itself on a server')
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
    // the game tick since which everyone who sees it is told that it gores, or -1
    function shows() { var w = String(Mind.clip(mob)).split(' '); return w[2] == 'gore' ? Number(w[1]) : -1 }
    function now() { return Number(level.getTime()) }
    function hearts() { return Number(me.player.getHealth()) }
    function named() { return String(me.player.getGameProfile().getName()) }
    // it at x + 6, the player at x + prey, and the floor as far as x + floor
    function begin(prey, floor) {
      if (mob != null) mob.discard()
      clear()
      t.cmd('fill ' + X + ' 150 0 ' + (X + floor) + ' 150 31 minecraft:stone')
      t.cmd('tp ' + named() + ' ' + (X + prey) + ' 151 16.5')
      t.cmd('effect give ' + named() + ' minecraft:instant_health 1 4')
      mob = level.createEntity('faetouched:leshy')
      mob.setPosition(X + 6.5, 151, 16.5)
      mob.setYaw(-90)
      mob.setBodyYaw(-90)
      mob.setYHeadRot(-90)
      level.addFreshEntity(mob)
      Mind.tell(mob, 'alone', true) // it calls no hounds: M12 has those
    }

    server.persistentData.putBoolean(TW_M7_KEY, true)
    t.cmd('forceload add ' + TW_M7_AREA)
    watch(400, function () {}, function () {
      return [[1, 1], [62, 1], [1, 30], [62, 30]].every(function (p) { return level.isPositionEntityTicking(t.pos(X + p[0], 151, p[1])) })
    }, function (ready) {
      if (!ready) { t.row('setup', 'error', 'the chunks did not load'); finish(); return }
      clear()
      t.cmd('fill ' + X + ' 150 0 ' + (X + 63) + ' 150 31 minecraft:stone')
      me = StandIn.join(level, 'm7_player', X + 32, 151, 16.5)
      t.poll(1, function () {
        if (over) return true
        try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
        return false
      })
      // the game lets nothing hurt a player for the first 60 ticks after they join
      watch(70, function () {}, function () { return false }, gores)
    })

    function gores() {
      begin(32.5, 63)
      var order = [], blows = 0, was = -1, hurt = 0, slow = 9, x = null, at = null, stop = 0, held = 0, shoved = 0, told = -1
      watch(500, function () {
        if (told < 0) told = shows()
        var s = state(), h = hearts(), here = Number(mob.getX())
        if (order[order.length - 1] != s) order.push(s)
        if (was >= 0 && h < was - 0.01) { blows++; hurt = was - h; at = { state: s, notice: now() - told, gap: Number(mob.distanceToEntity(me.player)), px: Number(me.player.getX()) } }
        if (s == 'gore' && x != null && order[order.length - 1] == s && ++stop > 1) slow = Math.min(slow, here - x)
        if (at != null) { shoved = Math.max(shoved, Number(me.player.getX()) - at.px); if (Number(me.player.getAttributeValue('minecraft:generic.movement_speed')) == 0) held++ }
        was = h
        x = here
      }, function () { return at != null && order.indexOf('turn') >= 0 && state() != 'turn' && held >= 0 && order.length > 5 }, function (there, n) {
        data.gores = { ticks: n, order: order.join(' '), blows: blows, hurt: hurt, at: at, slow: slow, shoved: shoved, held: held }
        check('gores', function () {
          if (!/hunt\.sprint gore turn (hunt|grab)/.test(order.join(' ')) || blows != 1) return JSON.stringify(data.gores)
          if (at.state != 'gore' || hurt < 4) return JSON.stringify(data.gores)
          if (slow < SPRINT * 0.95) return 'it slows to ' + slow.toFixed(3) + ' blocks a tick'
          return shoved > 0.5 ? true : 'it pushes them only ' + shoved.toFixed(2) + ' blocks'
        }, 'out of its sprint: one blow, at its pace, and they are thrown along its way; it runs on and turns back')
        moving('flees', function () { flees(at.notice) })
      })
    }

    // The player runs from it, or walks out of its way once it shows the gore.
    var notices = []
    function moving(what, then) {
      var flee = what == 'flees', far0 = what == 'near' ? 16.5 : 24.5
      if (mob != null) mob.discard()
      // the last blow's pause is the player's, and outlives whoever struck it
      watch(65, function () {}, function () { return false }, function () { begin(far0, 63); moves(what, flee, far0, then) })
    }
    function moves(what, flee, far0, then) {
      var told = -1, was = -1, seen = null, px = X + far0, pz = 16.5, goes = false, gap = -1
      watch(500, function () {
        var h = hearts(), far = Number(mob.distanceToEntity(me.player))
        if (told < 0) { told = shows(); if (told >= 0) gap = far }
        if (seen == null && was >= 0 && h < was - 0.01) seen = { notice: now() - told, gap: far }
        was = h
        if (!goes && what != 'near' && (flee ? state() == 'hunt.sprint' && far < 10 : told >= 0)) { goes = true; px = Number(me.player.getX()); pz = Number(me.player.getZ()) }
        if (goes && seen == null) { if (flee) px += 0.28; else pz += 0.21; me.player.teleportTo(px, 151, pz) }
      }, function () { return seen != null || told >= 0 && state() != 'gore' }, function (there) {
        data[what] = { from: gap, struck: seen, ran: px - X - far0, aside: pz - 16.5 }
        if (flee) check('flees', function () { return seen != null && gap > 0 ? true : JSON.stringify(data.flees) }, 'one who runs from it at a player\'s sprint is struck, its head down from ' + gap.toFixed(1) + ' blocks off')
        else if (what == 'near') check('near', function () { return seen != null && seen.notice >= HOOK && seen.notice <= HOOK + 2 ? true : JSON.stringify(data.near) }, 'one it finds ten blocks off is struck too, its head down from ' + gap.toFixed(1) + ' blocks off')
        else check('aside', function () { return there && told >= 0 && seen == null ? true : JSON.stringify(data.aside) }, 'one who walks aside once its head goes down is not struck')
        then()
      })
    }
    function flees(first) {
      notices = [first, data.flees.struck == null ? -1 : data.flees.struck.notice]
      data.notice = notices
      check('notice', function () { return notices.every(function (n) { return n >= HOOK && n <= HOOK + 2 }) ? true : JSON.stringify(notices) }, 'its head goes down ' + notices.join(' and ') + ' ticks before the blow, for one who stands and one who runs')
      moving('near', function () { moving('aside', held1) })
    }

    // The status by Cantrip's own word for it: a creature it holds cannot walk, and it ends by itself.
    function held1() {
      if (!knows) { t.row('held', 'skipped', 'Cantrip ' + version + ' has no cantrip:give_status'); edge(); return }
      begin(32.5, 63)
      var from = -1, to = -1, was = -1, hit = -1
      watch(500, function (n) {
        var h = hearts(), roots = leshyHeldBy(me.player)
        if (was >= 0 && h < was - 0.01 && hit < 0) hit = n
        if (roots && from < 0) from = n
        if (!roots && from >= 0 && to < 0) to = n
        was = h
      }, function () { return to >= 0 }, function (there) {
        data.held = { hit: hit, from: from, to: to }
        check('held', function () { return there && from - hit <= 1 && Math.abs(to - from - 30) <= 2 ? true : JSON.stringify(data.held) }, 'whom it hit is held for its status\'s 30 ticks, and let go')
        edge()
      })
    }
    function leshyHeldBy(player) {
      return Number(player.getAttributeValue('minecraft:generic.movement_speed')) <= 0.0001
    }

    function edge() {
      begin(32.5, 33)
      var seen = false, low = 999, far = 0
      watch(400, function () {
        if (state() == 'gore') seen = true
        low = Math.min(low, Number(mob.getY()))
        far = Math.max(far, Number(mob.getX()) - X)
      }, function () { return seen && state() != 'gore' }, function (there) {
        data.edge = { low: low, far: far, then: state() }
        check('edge', function () { return there && low > 150.9 && far < 34.5 ? true : JSON.stringify(data.edge) }, 'one block of floor behind them, where its clip would take it three: it stops before the drop')
        staggered()
      })
    }

    // Its guard is broken as in a fight: by a player's blow that fills its meter at once.
    function staggered() {
      if (!knows) { t.row('staggered', 'skipped', 'Cantrip ' + version + ' has no cantrip:broken'); finish(); return }
      begin(32.5, 63)
      var broke = -1, order = [], moved = 0, x = 0, ends = -1
      watch(600, function (n) {
        var s = state()
        if (order[order.length - 1] != s) order.push(s)
        if (broke < 0 && s == 'gore') { broke = n; t.cmd('damage ' + String(mob.getStringUuid()) + ' 45 minecraft:player_attack by ' + named()) }
        if (s == 'staggered') moved += Math.abs(Number(mob.getX()) - x)
        if (broke >= 0 && order.indexOf('staggered') >= 0 && s != 'staggered' && ends < 0) ends = n
        x = Number(mob.getX())
      }, function (n) { return ends >= 0 || broke >= 0 && n > broke + 40 && order.indexOf('staggered') < 0 }, function () {
        data.staggered = { order: order.join(' '), moved: moved, lasted: ends - broke, health: Number(mob.getHealth()) }
        check('staggered', function () { return / gore staggered /.test(order.join(' ') + ' ') && moved < 1.5 && ends - broke > 60 ? true : JSON.stringify(data.staggered) }, 'broken in the middle of a gore it stops, and stands until its guard is back')
        finish()
      })
    }
  }
}
