// The Leshy howls for its hounds on a server.
//   howl       as it begins to hunt it stands and howls, everyone is told the clip, and no hound is there before howl_ahead is over
//   come       then as many as a howl brings, one after another, no nearer to it or to the player than its numbers say, and on open
//              ground, before a player who looks at it, behind one of its legs; each follows it and hunts with it
//   soon       and none is late: each has come within 12 blocks of the player 9 seconds after the howl began
//   cost       no tick of all the minds takes long while they come. One hound is put down before that and taken away again: the
//              first of its kind makes the server load what it needs, and what that took stands beside the results
//   rest       it hunts nobody for howl_calm, then hunts anew: it does not howl again so soon
//   alone      one told to be alone calls nobody
//   same       let go again, it loses them for a moment and finds them: that is the same hunt, and no howl
//   anew       after howl_calm without a hunt it howls for a new one; the player looks aside, and none comes up behind it
//   leaves     that hunt is over too: whoever it called runs off and is gone, and it stays with a hound that nobody called
//   far        two players both watch it from two sides, and none can come up near it unseen: they come from farther off, from behind
//              a ridge, and run in to it and its hunt
//   ground     the same with no ridge: they come up out of the ground near it, and none is led or has a state until it is out
// One stone floor at y 150 in the overworld, its chunks held loaded and let go at the end. About three and a half minutes.
// Needs Instinct 0.11.0, and -Dcantrip.standin=true for the players, who stand there and are healed every tick.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M12_KEY = 'tw_m12_leshy_howls'
var TW_M12_AREA = '4416 0 4479 47'
TEST_WORLD_RESTORES[TW_M12_KEY] = ['execute in minecraft:overworld run forceload remove ' + TW_M12_AREA]

TEST_WORLD_TESTS['M12'] = {
  id: 'M12',
  title: 'The Leshy howls as it begins to hunt, and its hounds come',
  from: 'Instinct (issue 45)',
  where: 'overworld',
  timeout: 20 * 60 * 5,
  expect: 210,
  run: function (t) {
    if (!Platform.isLoaded('entityjs') || global.leshyMind() == null) { t.done('skipped', 'EntityJS or Instinct is not installed'); return }
    var StandIn, testRun = false
    try {
      StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
      testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin')
    } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'no stand-in player: the server runs without Cantrip or -Dcantrip.standin=true'); return }
    var Cost = Java.loadClass('dev.acemagex.instinct.world.Cost')
    var level = t.level, server = t.server, Mind = global.leshyMind(), leshy = null, me = null, other = null, data = {}, over = false, X = 4416
    var NUMBERS = JsonIO.read('kubejs/data/faetouched/instinct/leshy.tree.json').numbers
    var LEG = JsonIO.read('kubejs/data/faetouched/instinct/leshy.body.json').front // blocks aside of its middle, from and to
    function number(name) { return Number(NUMBERS[name].value) }

    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function clear() { for (var y = 140; y <= 160; y += 10) for (var z = 0; z < 48; z += 16) t.cmd('fill ' + X + ' ' + y + ' ' + z + ' ' + (X + 63) + ' ' + (y + 9) + ' ' + (z + 15) + ' minecraft:air') }
    function middle() { return t.pos(X + 32, 151, 24).getCenter() }
    function hounds() { return leshyNear(level, middle(), 'faetouched:hound') }
    function sweep() { leshyNear(level, middle()).concat(hounds()).forEach(function (m) { m.discard() }) }
    function finish() {
      over = true
      ;[me, other].forEach(function (p) { if (p != null) try { p.leave() } catch (err) { t.log('leave: ' + err) } })
      sweep()
      clear()
      t.cmd('forceload remove ' + TW_M12_AREA)
      server.persistentData.remove(TW_M12_KEY)
      t.data(data)
      t.fromRows('the Leshy calls its hounds on a server')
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
    function hunts() { return /^hunt/.test(state(leshy)) }
    function follows(m) { var its = Mind.leader(m); return its != null && String(its) == String(leshy.getStringUuid()) }
    // How far aside of the Leshy's middle the player sees that one, who stands behind it; -1 for one who doesn't.
    function aside(m) {
      var x = Number(me.player.getX()), z = Number(me.player.getZ()), part = (x - Number(leshy.getX())) / (x - Number(m.getX()))
      return part > 0 && part < 1 ? Math.abs(z + (Number(m.getZ()) - z) * part - Number(leshy.getZ())) : -1
    }
    function named() { return String(me.player.getGameProfile().getName()) }
    function mode(m) { t.cmd('gamemode ' + m + ' ' + named()) }
    function stand(yaw) { t.cmd('tp ' + named() + ' ' + (X + 48.5) + ' 151 24.5 ' + (yaw == null ? 90 : yaw) + ' 0') } // looks at it, unless told otherwise
    function put(alone, x) {
      leshy = level.createEntity('faetouched:leshy')
      leshy.setPosition(X + (x == null ? 24.5 : x), 151, 24.5)
      leshy.setYaw(-90)
      leshy.setBodyYaw(-90)
      leshy.setYHeadRot(-90)
      level.addFreshEntity(leshy)
      if (alone) Mind.tell(leshy, 'alone', true)
    }

    server.persistentData.putBoolean(TW_M12_KEY, true)
    t.cmd('forceload add ' + TW_M12_AREA)
    watch(400, function () {}, function () {
      return [[1, 1], [62, 1], [1, 46], [62, 46]].every(function (p) { return level.isPositionEntityTicking(t.pos(X + p[0], 151, p[1])) })
    }, function (ready) {
      if (!ready) { t.row('setup', 'error', 'the chunks did not load'); finish(); return }
      sweep() // what a run cut off left behind
      clear()
      t.cmd('fill ' + X + ' 150 0 ' + (X + 63) + ' 150 47 minecraft:stone')
      me = StandIn.join(level, 'm12_player', X + 48.5, 151, 24.5)
      t.poll(1, function () {
        if (over) return true
        ;[me, other].forEach(function (p) { if (p != null) try { p.tick(); p.player.setHealth(20) } catch (err) { t.log('a tick of a stand-in: ' + err) } })
        return false
      })
      var from = Date.now(), first = level.createEntity('faetouched:hound')
      first.setPosition(X + 24.5, 151, 24.5)
      level.addFreshEntity(first)
      data.first_ms = Date.now() - from
      watch(5, function () {}, never, function () {
        sweep()
        stand()
        put(false)
        calls()
      })
    })

    // They are gone for it, and once it has hunted nobody for so long they are there again.
    function lose(quiet, then, yaw) {
      mode('creative')
      stand(yaw)
      var since = 0
      watch(quiet + 200, function () { since = /^calm/.test(state(leshy)) ? since + 1 : 0 }, function () { return since > quiet }, function (calm) {
        t.cmd('tp ' + String(leshy.getStringUuid()) + ' ' + (X + 24.5) + ' 151 24.5') // it may have strolled off
        stand(yaw)
        mode('survival')
        then(calm)
      })
    }

    function calls() {
      var began = -1, clip = '', came = [], ids = {}, near = {}
      Cost.reset()
      watch(150, function (n) {
        if (began < 0 && state(leshy) == 'howl') began = n
        if (state(leshy) == 'howl') clip = String(Mind.clip(leshy)) || clip
        hounds().forEach(function (h) {
          var id = String(h.getStringUuid())
          if (ids[id]) return
          ids[id] = true
          came.push({ at: n - began, far: Number(h.distanceToEntity(leshy)), clear: Number(h.distanceToEntity(me.player)), y: Number(h.getY()), aside: aside(h) })
        })
      }, function (n) { return began >= 0 && n >= began + 90 }, function (there) {
        var all = hounds(), worst = Number(Cost.report().worst())
        data.calls = { began: began, clip: clip, came: came, states: all.map(state).join(' '), leshy: state(leshy), worst: worst }
        check('howl', function () {
          return there && / land_feet$/.test(clip) && came.every(function (c) { return c.at >= number('howl_ahead') }) ? true : JSON.stringify(data.calls)
        }, 'it stands and howls as it begins to hunt, and nobody is there for ' + number('howl_ahead') + ' ticks')
        check('come', function () {
          if (came.length != number('howl_brings')) return came.length + ' came: ' + JSON.stringify(data.calls)
          for (var i = 0; i < came.length; i++) {
            var c = came[i]
            if (i > 0 && c.at - came[i - 1].at < number('howl_apart')) return 'they came at ' + came.map(function (o) { return o.at }).join(' ')
            if (c.far < number('howl_near') - 1 || c.far > number('howl_within') + 1 || c.clear < number('howl_clear') - 1 || Math.abs(c.y - 151) > 0.1 || c.aside < Number(LEG[0]) || c.aside > Number(LEG[1])) return JSON.stringify(c)
          }
          return all.every(follows) && all.every(function (h) { return /^(hunt|bite)/.test(state(h)) }) ? true : JSON.stringify(data.calls)
        }, came.length + ' hounds come up at ' + came.map(function (c) { return c.at }).join(', ') + ' ticks, follow it and hunt')
        check('cost', function () { return worst < 20 ? true : worst }, 'the worst tick of all minds took ' + worst.toFixed(1) + ' ms while they came')
        watch(90, function (n) {
          hounds().forEach(function (h) {
            var id = String(h.getStringUuid())
            if (near[id] == null && Number(h.distanceToEntity(me.player)) <= 12) near[id] = 90 + n
          })
        }, function () { return Object.keys(near).length >= came.length }, function (all) {
          var at = Object.keys(near).map(function (id) { return near[id] })
          data.soon = { near: at, states: hounds().map(state).join(' '), leshy: state(leshy) }
          check('soon', function () { return all && came.length > 0 ? true : JSON.stringify(data.soon) }, 'each is within 12 blocks of the player at ' + at.join(', ') + ' ticks')
          rest()
        })
      })
    }

    function rest() {
      hounds().forEach(function (h) { h.discard() })
      lose(number('howl_calm'), function (calm) {
        var howled = 0, hunted = 0
        watch(60, function () { if (state(leshy) == 'howl') howled++; if (hunts()) hunted++ }, never, function () {
          data.rest = { calm: calm, howled: howled, hunted: hunted, hounds: hounds().length }
          check('rest', function () { return calm && howled == 0 && hunted > 20 && hounds().length == 0 ? true : JSON.stringify(data.rest) + ' in ' + state(leshy) }, 'it hunts anew so soon after a howl, and does not howl again')
          alone()
        })
      })
    }

    function alone() {
      leshy.discard()
      stand()
      put(true)
      var howled = 0, hunted = 0
      watch(60, function () { if (state(leshy) == 'howl') howled++; if (hunts()) hunted++ }, never, function () {
        data.alone = { howled: howled, hunted: hunted, hounds: hounds().length }
        check('alone', function () { return howled == 0 && hunted > 20 && data.alone.hounds == 0 ? true : JSON.stringify(data.alone) + ' in ' + state(leshy) }, 'told to be alone it hunts and calls nobody')
        t.cmd('execute in minecraft:overworld positioned ' + Number(leshy.getX()).toFixed(1) + ' 151 ' + Number(leshy.getZ()).toFixed(1) + ' run leshy auto')
        lose(5, same)
      })
    }

    function same(calm) {
      var howled = 0, hunted = 0
      watch(60, function () { if (state(leshy) == 'howl') howled++; if (hunts()) hunted++ }, never, function () {
        data.same = { calm: calm, howled: howled, hunted: hunted, hounds: hounds().length }
        check('same', function () { return calm && howled == 0 && hunted > 20 && data.same.hounds == 0 ? true : JSON.stringify(data.same) + ' in ' + state(leshy) }, 'it lost them for a moment and hunts on, with no howl')
        lose(number('howl_calm'), anew, 0)
      })
    }

    function anew(calm) {
      var late = [], ids = {}
      watch(120, function () {
        var own = Number(leshy.distanceToEntity(me.player))
        hounds().forEach(function (h) {
          var id = String(h.getStringUuid()), far = Number(h.distanceToEntity(me.player))
          if (ids[id]) return
          ids[id] = true
          if (far > own + 1) late.push(far - own)
        })
      }, function () { return hounds().length == number('howl_brings') }, function (came, n) {
        data.anew = { calm: calm, ticks: n, hounds: hounds().length, late: late }
        check('anew', function () { return calm && came && late.length == 0 ? true : JSON.stringify(data.anew) + ' in ' + state(leshy) }, 'after ' + number('howl_calm') + ' ticks without a hunt it howls for a new one, and out of the player\'s sight they come up no farther off than it is')
        leaves()
      })
    }

    function leaves() {
      var had = hounds().length, quiet = number('howl_calm'), most = number('howl_gone'), early = 0, ran = 0
      var own = level.createEntity('faetouched:hound')
      own.setPosition(X + 20.5, 151, 30.5)
      level.addFreshEntity(own)
      var id = String(own.getStringUuid())
      function called(off) { return hounds().filter(function (h) { return String(h.getStringUuid()) != id && (!off || /^leave/.test(state(h))) }) }
      mode('creative')
      watch(quiet + most + 200, function (n) {
        if (n == quiet - 40) early = called(false).length - called(true).length
        ran = Math.max(ran, called(true).length)
      }, function (n) { return n > quiet && called(false).length == 0 }, function (gone, n) {
        data.leaves = { had: had, early: early, ran: ran, ticks: n, left: called(false).length, leshies: leshyNear(level, middle()).length, all: hounds().length }
        check('leaves', function () {
          return gone && had > 0 && early == had && ran > 0 && data.leaves.leshies == 1 && data.leaves.all == 1 ? true : JSON.stringify(data.leaves)
        }, 'the hunt is over: whoever it called runs off and is gone ' + n + ' ticks later, and it stays with the hound that nobody called')
        far()
      })
    }

    // A Leshy anew between two players who both watch it. Asks each of its hounds as it is first seen, until all have been there for so long.
    function two(its, theirs, mine, first, long, then) {
      sweep()
      if (other == null) other = StandIn.join(level, 'm12_other', X + theirs, 151, 24.5)
      t.cmd('tp ' + String(other.player.getGameProfile().getName()) + ' ' + (X + theirs) + ' 151 24.5 -90 0')
      t.cmd('tp ' + named() + ' ' + (X + mine) + ' 151 24.5 90 0')
      mode('survival')
      put(false, its)
      var came = [], ids = {}, last = 0
      watch(300, function (n) {
        hounds().forEach(function (h) {
          var id = String(h.getStringUuid())
          if (ids[id]) return
          ids[id] = true
          last = n
          came.push(first(h))
        })
      }, function (n) { return came.length >= number('howl_brings') && n >= last + long }, function () { then(came, hounds()) })
    }
    function gap(h) { return Math.min(Number(h.distanceToEntity(me.player)), Number(h.distanceToEntity(other.player))) }
    function fights(h) { return /^(hunt|bite)/.test(state(h)) && follows(h) }

    function far() {
      for (var i = 0; i < 3; i++) t.cmd('fill ' + (X + 9 + i) + ' ' + (151 + i) + ' 0 ' + (X + 13 - i) + ' ' + (151 + i) + ' 47 minecraft:stone')
      two(40.5, 26.5, 61.5, function (h) { return { far: Number(h.distanceToEntity(leshy)), y: Number(h.getY()), clear: gap(h) } }, 140, function (came, all) {
        data.far = { came: came, states: all.map(state).join(' '), now: all.map(function (h) { return Math.round(Number(h.distanceToEntity(leshy))) }) }
        check('far', function () {
          return came.length == number('howl_brings') && came.every(function (c) { return c.far > number('howl_within') && c.far < number('howl_far') + 2 && c.y > 150.9 && c.clear >= number('howl_clear') - 1.5 }) &&
            all.every(fights) ? true : JSON.stringify(data.far)
        }, 'two watch it: its hounds come from behind the ridge ' + came.map(function (c) { return Math.round(c.far) }).join(', ') + ' blocks off, and are in the hunt 7 seconds later')
        ground()
      })
    }

    function ground() {
      t.cmd('fill ' + (X + 9) + ' 151 0 ' + (X + 13) + ' 153 47 minecraft:air')
      t.cmd('fill ' + X + ' 148 0 ' + (X + 63) + ' 149 47 minecraft:stone') // one layer of it would not hide them
      two(34.5, 10.5, 58.5, function (h) { return { far: Number(h.distanceToEntity(leshy)), y: Number(h.getY()), clear: gap(h), state: state(h), led: Mind.leader(h) != null } }, number('howl_rise') + 40, function (came, all) {
        data.ground = { came: came, states: all.map(state).join(' '), y: all.map(function (h) { return Number(h.getY()) }), health: all.map(function (h) { return Number(h.getHealth()) }) }
        check('ground', function () {
          return came.length == number('howl_brings') && came.every(function (c) { return c.y < 150.1 && c.clear >= number('howl_clear') - 1.5 && c.state == '' && !c.led }) &&
            all.every(fights) && data.ground.y.every(function (y) { return y > 150.9 }) && data.ground.health.every(function (h) { return h == 20 }) ? true : JSON.stringify(data.ground)
        }, 'with no ridge they come up out of the ground, unhurt, and hunt two seconds after they are out')
        finish()
      })
    }
  }
}
