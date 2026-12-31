// The Leshy and six hounds hunt one player together on a server.
//   howl       the hunt begins with a howl, and hounds stop to answer it
//   turns      blows are timed 10 ticks apart at the least, two bites to a round at the most, and at least 40 ticks between rounds;
//              each may land a few ticks after the mark it is timed by, a bite 2 and a gore 4, so what is seen is that much less
//   gore       the Leshy gores among its hounds, alone: none of them bites while it does
//   parts      they go to places round the player, feint, and rush at them
//   cost       what the seven take of the server's time with the group and without it, twice each, in one place
//   scatter    the hounds follow the Leshy again, and it dies: every hound runs, and nobody bites for as long as that lasts
//   disorder   then each hunts for itself, and one bites at a time
// One stone floor at y 150 in the overworld, its chunks held loaded and let go at the end. About three minutes.
// Needs Instinct 0.11.0, and -Dcantrip.standin=true for the player, who stands there and is healed every tick.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M9_KEY = 'tw_m9_pack'
var TW_M9_AREA = '4032 0 4095 47'
TEST_WORLD_RESTORES[TW_M9_KEY] = ['execute in minecraft:overworld run forceload remove ' + TW_M9_AREA, 'instinct groups true']

TEST_WORLD_TESTS['M9'] = {
  id: 'M9',
  title: 'The Leshy and its hounds take turns, and fall apart when it dies',
  from: 'Instinct (issue 45)',
  where: 'overworld',
  timeout: 20 * 60 * 6,
  expect: 180,
  run: function (t) {
    if (!Platform.isLoaded('entityjs') || global.leshyMind() == null) { t.done('skipped', 'EntityJS or Instinct is not installed'); return }
    var StandIn, testRun = false
    try {
      StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
      testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin')
    } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'no stand-in player: the server runs without Cantrip or -Dcantrip.standin=true'); return }
    var Cost = Java.loadClass('dev.acemagex.instinct.world.Cost')
    var level = t.level, server = t.server, Mind = global.leshyMind(), leshy = null, pack = [], me = null, data = {}, over = false, X = 4032, tick = 0
    var FILES = 'kubejs/data/faetouched/instinct/', GROUP = JsonIO.read(FILES + 'leshy.group.json'), BETWEEN = Number(GROUP.between), PAUSE = Number(GROUP.pause[0])
    var GORE = JsonIO.read(FILES + 'leshy.body.json').clips.gore.marks, BITE = JsonIO.read(FILES + 'hound.body.json').clips.bite.marks
    var stand = 32, idle = 0, blows = [], seen = {}, spoiled = [], most = 0, waits = {}, longest = 0, thrown = -99, still = false

    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function clear() { for (var y = 140; y <= 160; y += 10) for (var z = 0; z < 48; z += 16) t.cmd('fill ' + X + ' ' + y + ' ' + z + ' ' + (X + 63) + ' ' + (y + 9) + ' ' + (z + 15) + ' minecraft:air') }
    function middle() { return t.pos(X + 32, 151, 24).getCenter() }
    function sweep() { leshyNear(level, middle()).concat(leshyNear(level, middle(), 'faetouched:hound')).forEach(function (m) { m.discard() }) }
    function finish() {
      over = true
      t.cmd('instinct groups true')
      if (me != null) try { me.leave() } catch (err) { t.log('leave: ' + err) }
      sweep()
      clear()
      t.cmd('forceload remove ' + TW_M9_AREA)
      server.persistentData.remove(TW_M9_KEY)
      t.data(data)
      t.fromRows('the Leshy and its hounds hunt together on a server')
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
    function state(mob) { return String(Mind.state(mob)) }
    function put(id, x, z) {
      var mob = level.createEntity(id)
      mob.setPosition(X + x, 151, z)
      mob.setYaw(-90)
      level.addFreshEntity(mob)
      return mob
    }
    // One tick of the fight: whose blow fell, and what everyone does.
    function look() {
      tick++
      var p = me.player, h = Number(p.getHealth()), by = p.getLastHurtByMob(), holds = leshy != null && leshy.isAlive() && /^grab/.test(state(leshy))
      if (holds) { seen.grab = true; thrown = tick }
      if (h < 19.99 && tick - thrown > 40) { // what a throw does to them is no blow
        var gored = by != null && leshy != null && String(by.getStringUuid()) == String(leshy.getStringUuid())
        blows.push({ at: tick, gore: gored })
        if (gored) idle = 40
      }
      // it gores only out of a sprint: once it has gored, thrown them, or stands over them, they are put down where it must run again
      if (leshy != null && leshy.isAlive() && state(leshy) == 'hunt.caught') idle++
      if (thrown == tick - 20) idle = 40
      if (idle >= 40 && !still) { idle = 0; stand = Number(leshy.getX()) < X + 32 ? 50 : 14; p.teleportTo(X + stand, 151, 24.5) }
      p.setHealth(20)
      p.invulnerableTime = 0
      if (!holds && (Math.abs(Number(p.getX()) - X - stand) > 8 || Math.abs(Number(p.getZ()) - 24) > 10)) p.teleportTo(X + stand, 151, 24.5)
      var gores = leshy != null && leshy.isAlive() && state(leshy) == 'gore', biting = 0
      if (gores) seen.gore = true
      pack.forEach(function (m, i) {
        var s = state(m)
        seen[s] = (seen[s] || 0) + 1
        if (s == 'bite') { biting++; if (gores || holds) spoiled.push(tick) }
        waits[i] = s == 'hunt.there' ? (waits[i] || 0) + 1 : 0
        longest = Math.max(longest, waits[i])
      })
      most = Math.max(most, biting)
    }
    // Why these blows break the rules, or true.
    function kept(list, room) {
      var round = 1, pairs = 0
      for (var i = 1; i < list.length; i++) {
        var gap = list[i].at - list[i - 1].at
        var late = list[i - 1].gore ? Number(GORE.hook_end) - Number(GORE.hook) : Number(BITE.snap_end) - Number(BITE.snap)
        if (gap < BETWEEN - late) return 'two blows ' + gap + ' ticks apart at ' + list[i].at
        round = gap < PAUSE - late ? round + 1 : 1
        if (round > room) return round + ' blows in one round at ' + list[i].at
        if (round > 1 && (list[i].gore || list[i - 1].gore)) return 'a bite in the round of a gore at ' + list[i].at
        if (round == 2) pairs++
      }
      data.pairs = Math.max(data.pairs || 0, pairs)
      return true
    }

    server.persistentData.putBoolean(TW_M9_KEY, true)
    t.cmd('forceload add ' + TW_M9_AREA)
    watch(400, function () {}, function () {
      return [[1, 1], [62, 1], [1, 46], [62, 46]].every(function (p) { return level.isPositionEntityTicking(t.pos(X + p[0], 151, p[1])) })
    }, function (ready) {
      if (!ready) { t.row('setup', 'error', 'the chunks did not load'); finish(); return }
      sweep() // what a run cut off left behind
      clear()
      t.cmd('fill ' + X + ' 150 0 ' + (X + 63) + ' 150 47 minecraft:stone')
      me = StandIn.join(level, 'm9_player', X + 32, 151, 24.5)
      t.poll(1, function () {
        if (over) return true
        try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
        return false
      })
      // the game lets nothing hurt a player for the first 60 ticks after they join
      watch(70, function () {}, never, function () {
        leshy = put('faetouched:leshy', 8.5, 24.5)
        Mind.tell(leshy, 'alone', true) // these six are all: with its group switched off for the cost it would howl for more
        for (var i = 0; i < 6; i++) pack.push(put('faetouched:hound', 5.5, 14.5 + 4 * i))
        together()
      })
    })

    function together() {
      watch(1200, look, never, function () {
        var gores = blows.filter(function (b) { return b.gore }).length
        data.fight = { blows: blows.map(function (b) { return b.at + (b.gore ? 'g' : '') }).join(' '), states: seen, most: most, longestWait: longest }
        check('howl', function () { return seen['hunt.howl'] > 0 ? true : JSON.stringify(seen) }, 'hounds stop to howl as the hunt begins')
        var ok = kept(blows, 2) // before its text below, which says how many rounds of two it found
        check('turns', function () {
          return ok !== true ? ok : blows.length - gores >= 6 && data.pairs > 0 && most <= 2 ? true : JSON.stringify(data.fight)
        }, (blows.length - gores) + ' bites and ' + gores + ' gores in a minute, ' + (data.pairs || 0) + ' rounds of two')
        check('gore', function () { return gores >= 1 && spoiled.length == 0 ? true : gores + ' gores, bites beside them or a grab at ' + spoiled.join(' ') }, 'it gores among its hounds, and none bites meanwhile, nor while it holds them' + (seen.grab ? '' : ' (it never did)'))
        check('parts', function () { return seen['hunt.there'] > 0 && seen['hunt.feint'] > 0 && seen['hunt.rush'] > 0 && longest <= 120 ? true : longest + ' ticks in one place; ' + JSON.stringify(seen) }, 'they take places, feint and rush; the longest any stood in one was ' + longest + ' ticks')
        cost([true, false, true, false], [])
      })
    }

    // The same seven at the same place, with the group and without it.
    function cost(rounds, got) {
      if (rounds.length == 0) {
        data.cost = got
        var ms = function (on) { var l = got.filter(function (g) { return g.group == on }); return (l[0].ms + l[1].ms) / 2 }
        check('cost', function () { return got.every(function (g) { return g.creatures > 6.5 }) && ms(true) - ms(false) < 0.5 ? true : JSON.stringify(got) },
          'the seven take ' + ms(true).toFixed(3) + ' ms of a tick with the group, ' + ms(false).toFixed(3) + ' without it; the worst tick ' + Math.max(got[0].worst, got[2].worst).toFixed(1) + ' ms and ' + Math.max(got[1].worst, got[3].worst).toFixed(1))
        t.cmd('instinct groups true')
        gather()
        return
      }
      t.cmd('instinct groups ' + rounds[0])
      watch(60, look, never, function () {
        Cost.reset()
        watch(199, look, never, function () {
          var r = Cost.report()
          got.push({ group: rounds[0], ms: Number(r.ms()), worst: Number(r.worst()), creatures: Number(r.creatures()) })
          cost(rounds.slice(1), got)
        })
      })
    }

    // Switched on again, a group takes in only whoever is near its leader: the player stays in one place until each hound is.
    function gather() {
      var follows = function (m) { var its = Mind.leader(m); return its != null && String(its) == String(leshy.getStringUuid()) }
      still = true
      watch(600, look, function (n) { return n >= 60 && pack.every(follows) }, function (there, n) {
        data.gather = { ticks: n, follow: pack.filter(follows).length, far: pack.map(function (m) { return Math.round(Number(m.distanceToEntity(leshy))) }).join(' ') }
        scatter(there)
      })
    }

    function scatter(gathered) {
      blows = []
      most = 0
      leshy.kill()
      var died = tick, ran = false
      watch(140, function (n) {
        look()
        if (n != 14) return
        ran = pack.every(function (m) { var s = state(m); return s.indexOf('scatter') == 0 || s == 'bite' })
        data.scatter = { dead: !leshy.isAlive(), states: pack.map(state).join(' ') }
      }, never, function () {
        var early = blows.filter(function (b) { return b.at > died + 24 && b.at < died + 100 })
        data.scatter.early = early.length
        check('scatter', function () { return gathered && ran && early.length == 0 ? true : JSON.stringify([data.gather, data.scatter]) }, 'their leader is dead: every hound runs, and none bites for 100 ticks')
        blows = blows.filter(function (b) { return b.at >= died + 100 })
        most = 0
        watch(700, look, function () { return blows.length >= 3 }, function (there) {
          data.disorder = { blows: blows.map(function (b) { return b.at - died }).join(' '), most: most }
          check('disorder', function () { var ok = kept(blows, 1); return ok !== true ? ok : there && most <= 1 ? true : JSON.stringify(data.disorder) }, 'then each hunts for itself, and one bites at a time')
          finish()
        })
      })
    }
  }
}
