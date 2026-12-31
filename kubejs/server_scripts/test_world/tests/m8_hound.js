// The placeholder hound by itself on a server: it hunts, and bites as it runs past.
//   command    /leshy hounds 3 puts three beside a Leshy, and /leshy remove takes them away with it
//   bites      it bites one who stands there once, circles, and comes again; its bite shows itself 12 ticks before
//   flees      one who runs from it at a player's sprint is bitten too
//   aside      one who walks aside once it shows its bite is not
//   calm       told to be calm, it lets them go
//   breathes   with its head under water it keeps all of its air, while a wolf beside it loses some
// One stone floor at y 150 in the overworld, its chunks held loaded and let go at the end. About a minute.
// Needs Instinct, and -Dcantrip.standin=true for the player.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M8_KEY = 'tw_m8_hound'
var TW_M8_AREA = '3904 0 3967 31'
TEST_WORLD_RESTORES[TW_M8_KEY] = ['execute in minecraft:overworld run kill @e[type=minecraft:wolf,tag=tw_m8]', 'execute in minecraft:overworld run forceload remove ' + TW_M8_AREA]

TEST_WORLD_TESTS['M8'] = {
  id: 'M8',
  title: 'The hound hunts, bites as it runs past, and circles',
  from: 'Instinct (issue 45)',
  where: 'overworld',
  timeout: 20 * 60 * 3,
  expect: 60,
  run: function (t) {
    if (!Platform.isLoaded('entityjs') || global.leshyMind() == null) { t.done('skipped', 'EntityJS or Instinct is not installed'); return }
    var StandIn, testRun = false
    try {
      StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
      testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin')
    } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'no stand-in player: the server runs without Cantrip or -Dcantrip.standin=true'); return }
    var level = t.level, server = t.server, Mind = global.leshyMind(), mob = null, wolf = null, me = null, data = {}, over = false, X = 3904
    var BITE = JsonIO.read('kubejs/data/faetouched/instinct/hound.body.json').clips.bite.marks

    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function clear() { for (var y = 140; y <= 160; y += 10) t.cmd('fill ' + X + ' ' + y + ' 0 ' + (X + 63) + ' ' + (y + 9) + ' 31 minecraft:air') }
    function middle() { return t.pos(X + 32, 151, 16).getCenter() }
    function hounds() { return leshyNear(level, middle(), 'faetouched:hound') }
    function finish() {
      over = true
      if (me != null) try { me.leave() } catch (err) { t.log('leave: ' + err) }
      leshyNear(level, middle()).concat(hounds()).forEach(function (m) { m.discard() })
      if (wolf != null) wolf.discard()
      clear()
      t.cmd('forceload remove ' + TW_M8_AREA)
      server.persistentData.remove(TW_M8_KEY)
      t.data(data)
      t.fromRows('the hound hunts by itself on a server')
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
    function shows() { var w = String(Mind.clip(mob)).split(' '); return w[2] == 'bite' ? Number(w[1]) : -1 }
    function hearts() { return Number(me.player.getHealth()) }
    function named() { return String(me.player.getGameProfile().getName()) }
    function begin(prey) {
      if (mob != null) mob.discard()
      t.cmd('tp ' + named() + ' ' + (X + prey) + ' 151 16.5')
      t.cmd('effect give ' + named() + ' minecraft:instant_health 1 4')
      mob = level.createEntity('faetouched:hound')
      mob.setPosition(X + 6.5, 151, 16.5)
      mob.setYaw(-90)
      level.addFreshEntity(mob)
    }

    server.persistentData.putBoolean(TW_M8_KEY, true)
    t.cmd('forceload add ' + TW_M8_AREA)
    watch(400, function () {}, function () {
      return [[1, 1], [62, 1], [1, 30], [62, 30]].every(function (p) { return level.isPositionEntityTicking(t.pos(X + p[0], 151, p[1])) })
    }, function (ready) {
      if (!ready) { t.row('setup', 'error', 'the chunks did not load'); finish(); return }
      leshyNear(level, middle()).concat(hounds()).forEach(function (m) { m.discard() }) // what a run cut off left behind
      clear()
      t.cmd('fill ' + X + ' 150 0 ' + (X + 63) + ' 150 31 minecraft:stone')
      command()
    })

    function command() {
      var at = 'execute in minecraft:overworld positioned ' + (X + 32) + ' 151 16 run leshy '
      t.cmd(at + 'spawn')
      t.cmd(at + 'hounds 3')
      watch(5, function () {}, function () { return false }, function () {
        var had = hounds().length, minds = hounds().filter(function (h) { return Mind.drives(h) }).length
        t.cmd(at + 'remove')
        watch(5, function () {}, function () { return false }, function () {
          data.command = { had: had, minds: minds, left: hounds().length + leshyNear(level, middle()).length }
          check('command', function () { return had == 3 && minds == 3 && data.command.left == 0 ? true : JSON.stringify(data.command) }, 'three hounds beside the Leshy, each with its tree, and all gone again')
          me = StandIn.join(level, 'm8_player', X + 32, 151, 16.5)
          t.poll(1, function () {
            if (over) return true
            try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
            return false
          })
          // the game lets nothing hurt a player for the first 60 ticks after they join
          watch(70, function () {}, function () { return false }, bites)
        })
      })
    }

    function bites() {
      begin(24.5)
      var hits = [], was = -1, told = -1, last = -1, order = []
      watch(700, function (n) {
        var h = hearts(), s = state(), shown = shows()
        if (order[order.length - 1] != s) order.push(s)
        if (shown >= 0 && shown != last) { last = shown; told = shown }
        if (was >= 0 && h < was - 0.01) hits.push({ at: n, hurt: was - h, notice: Number(level.getTime()) - told, state: s })
        was = h
      }, function () { return hits.length >= 2 }, function (there, n) {
        data.bites = { ticks: n, hits: hits, order: order.slice(0, 20).join(' ') }
        check('bites', function () {
          if (!there || !hits.every(function (h) { return h.state == 'bite' && h.hurt >= 2 && h.notice >= Number(BITE.snap) && h.notice <= Number(BITE.snap_end) })) return JSON.stringify(data.bites)
          return hits[1].at - hits[0].at >= 40 && /bite hunt\.loose hunt\.run/.test(order.join(' ')) ? true : JSON.stringify(data.bites)
        }, 'it bites twice, ' + (hits.length > 1 ? hits[1].at - hits[0].at : '?') + ' ticks apart, each shown before, and circles between')
        moving('flees', function () { moving('aside', calm) })
      })
    }

    // The player runs from it, or walks out of its way once it shows its bite.
    function moving(what, then) {
      var from = what == 'flees' ? 13.5 : 20.5
      begin(from)
      var told = -1, was = -1, hit = false, px = X + from, pz = 16.5, ran = 0, notice = -1, least = 99, order = []
      watch(500, function () {
        var h = hearts(), s = state()
        if (order[order.length - 1] != s) order.push(s)
        least = Math.min(least, Number(mob.distanceToEntity(me.player)))
        if (told < 0) told = shows()
        if (!hit && was >= 0 && h < was - 0.01) { hit = true; notice = Number(level.getTime()) - told }
        was = h
        // it bites one who stands from 5.2 blocks off: they run before that, and never stop
        if (what == 'flees' ? !hit && (ran > 0 || Number(mob.distanceToEntity(me.player)) < 6) : told >= 0 && pz < 22) {
          ran++
          if (what == 'flees') px += 0.28
          else pz += 0.21
          me.player.teleportTo(px, 151, pz)
        }
      }, function () { return hit || told >= 0 && state() != 'bite' || px > X + 61 /* the floor ends */ }, function (there) {
        data[what] = { shown: told >= 0, hit: hit, notice: notice, ticks: ran, ran: px - X - from, aside: pz - 16.5, least: least, order: order.slice(0, 20).join(' ') }
        if (what == 'flees') check('flees', function () { return hit && ran > 12 && notice >= Number(BITE.snap) && notice <= Number(BITE.snap_end) ? true : JSON.stringify(data.flees) }, 'one who runs from it without a stop is bitten after ' + data.flees.ran.toFixed(1) + ' blocks')
        else check('aside', function () { return there && told >= 0 && !hit ? true : JSON.stringify(data.aside) }, 'one who walks aside once it shows its bite is not bitten')
        then()
      })
    }

    function calm() {
      begin(28.5)
      watch(200, function () {}, function () { return state().indexOf('hunt') == 0 }, function (hunted) {
        Mind.tell(mob, 'calm', true)
        watch(60, function () {}, function () { return false }, function () {
          check('calm', function () { return hunted && state().indexOf('calm') == 0 ? true : 'hunted: ' + hunted + ', then ' + state() }, 'told to be calm it stops hunting')
          breathes()
        })
      })
    }

    // Both stand still on the bottom of the same water, without a mind, so that only their breath can differ.
    function breathes() {
      var under = 0
      t.cmd('fill ' + (X + 9) + ' 151 13 ' + (X + 15) + ' 154 19 minecraft:glass')
      t.cmd('fill ' + (X + 10) + ' 151 14 ' + (X + 14) + ' 153 18 minecraft:water')
      mob.discard()
      mob = level.createEntity('faetouched:hound')
      wolf = level.createEntity('minecraft:wolf')
      wolf.addTag('tw_m8')
      ;[[mob, 11.5], [wolf, 13.5]].forEach(function (one) {
        one[0].setNoAi(true)
        one[0].setPosition(X + one[1], 151, 16.5)
        level.addFreshEntity(one[0])
      })
      watch(60, function () { if (mob.isUnderWater() && wolf.isUnderWater()) under++ }, function () { return false }, function () {
        var full = Number(mob.getMaxAirSupply())
        data.breathes = { under: under, full: full, hound: Number(mob.getAirSupply()), wolf: Number(wolf.getAirSupply()) }
        check('breathes', function () { return under >= 50 && data.breathes.hound == full && data.breathes.wolf <= full - 40 ? true : JSON.stringify(data.breathes) }, 'under water for ' + under + ' ticks it has all of its air, a wolf beside it ' + data.breathes.wolf + ' of ' + full)
        finish()
      })
    }
  }
}
