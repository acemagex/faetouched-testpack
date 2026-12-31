// The Sheerie by itself on a server: it leads a traveller to a chest or into the mud, and nothing tells which before the end.
//   ready      it has looked for its places before anybody comes: put near it after 40 seconds, they are noticed within 3
//   kind       /sheerie spawn and kind: it notices the traveller, leads them to a chest that nobody has opened, and brightens there
//   waits      while they stand still it stops and flickers, and goes on when they come up
//   sly        /sheerie sly: it leads them the same way to the mud, and goes out there
//   alike      up to the end both show the same clips and brightness in the same order, at the same pace
//   harmless   the traveller has lost no health; killed, twelve of them drop nothing
// One stone floor at y 150 in the End, where it is always dark under an open sky: a chest at one end, mud at the other. Its chunks are held
// loaded and let go at the end. About two minutes. Needs Instinct 0.34.0, and -Dcantrip.standin=true for the player.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M13_KEY = 'tw_m13_sheerie'
var TW_M13_AREA = '3888 -16 3983 47'
TEST_WORLD_RESTORES[TW_M13_KEY] = ['execute in minecraft:the_end run kill @e[type=faetouched:sheerie]', 'execute in minecraft:the_end run forceload remove ' + TW_M13_AREA]

TEST_WORLD_TESTS['M13'] = {
  id: 'M13',
  title: 'The Sheerie leads kindly and slyly, alike until the end',
  from: 'Instinct (knowledge/world/creatures/sheerie.md)',
  where: 'overworld',
  timeout: 20 * 60 * 4,
  expect: 100,
  run: function (t) {
    if (!Platform.isLoaded('entityjs') || global.leshyMind() == null) { t.done('skipped', 'EntityJS or Instinct is not installed'); return }
    var StandIn, testRun = false
    try {
      StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
      testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin')
    } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'no stand-in player: the server runs without Cantrip or -Dcantrip.standin=true'); return }
    var END = 'minecraft:the_end', server = t.server, level = twLevel(server, END), Mind = global.leshyMind()
    var mob = null, me = null, data = {}, over = false, X = 3904, hearts = 0
    var CHEST = { x: X + 61.5, z: 16.5, half: 0.5 }, MUD = { x: X + 2.5, z: 16.5, half: 2.5 } // both far enough off wherever it has drifted to

    function cmd(c) { return twCmd(server, END, c) }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function middle() { return t.pos(X + 31, 152, 16).getCenter() }
    function sheeries() { return leshyNear(level, middle(), 'faetouched:sheerie') }
    function clear() { for (var y = 140; y <= 160; y += 10) cmd('fill ' + X + ' ' + y + ' 0 ' + (X + 63) + ' ' + (y + 9) + ' 31 minecraft:air'); cmd('setblock ' + (X + 31) + ' 150 -14 minecraft:air') }
    function finish() {
      over = true
      if (me != null) try { me.leave() } catch (err) { t.log('leave: ' + err) }
      sheeries().forEach(function (m) { m.discard() })
      clear()
      cmd('forceload remove ' + TW_M13_AREA)
      server.persistentData.remove(TW_M13_KEY)
      t.data(data)
      t.fromRows('the Sheerie leads kindly and slyly')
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
    function never() { return false }

    server.persistentData.putBoolean(TW_M13_KEY, true)
    cmd('forceload add ' + TW_M13_AREA)
    watch(1200, nothing, function () {
      return [[-15, -15], [78, -15], [-15, 46], [78, 46], [31, 16]].every(function (p) { return level.isPositionEntityTicking(t.pos(X + p[0], 151, p[1])) })
    }, function (ready) {
      if (!ready) { t.row('setup', 'error', 'the chunks did not load'); finish(); return }
      sheeries().forEach(function (m) { m.discard() }) // what a run cut off left behind
      clear()
      cmd('fill ' + X + ' 150 0 ' + (X + 63) + ' 150 31 minecraft:stone')
      cmd('fill ' + X + ' 149 14 ' + (X + 4) + ' 150 18 minecraft:mud')
      cmd('setblock ' + (X + 31) + ' 150 -14 minecraft:stone') // where the traveller stands, too far off to be noticed
      cmd('setblock ' + (X + 61) + ' 151 16 minecraft:chest{LootTable:"minecraft:chests/simple_dungeon"}')
      me = StandIn.join(level, 'm13_player', X + 31.5, 151, 8.5)
      t.poll(1, function () {
        if (over) return true
        try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
        return false
      })
      watch(70, nothing, never, function () {
        hearts = Number(me.player.getHealth())
        lead('kind', CHEST, function () { lead('sly', MUD, alike) })
      })
    })

    // One lead from its beginning to its end. The player stands still until it has waited, then goes after it.
    function lead(means, goal, then) {
      sheeries().forEach(function (m) { m.discard() })
      me.player.teleportTo(X + 31.5, 151, means == 'kind' ? -13.5 : 8.5)
      cmd('execute positioned ' + (X + 31.5) + ' 151 8.5 rotated 0 0 run sheerie spawn')
      cmd('execute positioned ' + (X + 31.5) + ' 151 8.5 run sheerie ' + means)
      mob = sheeries()[0]
      if (mob == null || !Mind.drives(mob)) { t.row(means, 'fail', '/sheerie spawn put none there, or one without its tree'); finish(); return }
      var px = X + 31.5, pz = 8.5, looks = [], states = [], waited = 0, crept = 0, fastest = 0, ended = null, was = null, wentOn = false, more = 0, noticed = -1, before = ''
      // the first look after a start is the slow one, so the first lead shows whether it was done before anybody came
      watch(means == 'kind' ? 800 : 1, nothing, never, function () {
        before = String(Mind.state(mob))
        px = Number(mob.getX())
        pz = Number(mob.getZ()) + (Number(mob.getZ()) > 16 ? -7 : 7)
        me.player.teleportTo(px, 151, pz)
        watch(2000, function (n) {
          var s = String(Mind.state(mob)), clip = String(Mind.clip(mob)).split(' ')[2], look = (clip == null ? 'hovers' : clip) + ' at ' + Number(Mind.glow(mob))
          var x = Number(mob.getX()), z = Number(mob.getZ()), step = was == null ? 0 : Math.sqrt((x - was.x) * (x - was.x) + (z - was.z) * (z - was.z))
          was = { x: x, z: z }
          if (states[states.length - 1] != s) states.push(s)
          if (noticed < 0 && s.indexOf('beckon') == 0) noticed = n
          if (s == 'there' || s == 'wink') {
            if (ended == null) ended = { state: s, off: Math.sqrt(Math.pow(Math.max(0, Math.abs(x - goal.x) - goal.half), 2) + Math.pow(Math.max(0, Math.abs(z - goal.z) - goal.half), 2)) }
            return
          }
          if (looks.indexOf(look) < 0) looks.push(look)
          if (s.indexOf('lead') != 0) return
          fastest = Math.max(fastest, step)
          if (s.indexOf('lead.wait') == 0) { waited++; if (waited > 5) crept = Math.max(crept, step) } else if (waited > 0) wentOn = true
          if (waited < 40) return
          var dx = x - px, dz = z - pz, off = Math.sqrt(dx * dx + dz * dz)
          if (off < 3.2) return
          px += dx / off * 0.2
          pz += dz / off * 0.2
          me.player.teleportTo(px, 151, pz)
        }, function () { return ended != null && ++more > 5 }, function (there, n) {
          var d = data[means] = { ticks: n, before: before, noticed: noticed, ended: ended, looks: looks.join(', '), states: states.slice(0, 40).join(' '), waited: waited, crept: crept, fastest: fastest, wentOn: wentOn, glowAtEnd: Number(Mind.glow(mob)) }
          var off = ended == null ? '?' : ended.off.toFixed(1)
          if (means == 'kind') {
            check('ready', function () { return before == 'drift' && noticed >= 0 && noticed <= 60 ? true : JSON.stringify(d) }, 'it notices the traveller ' + noticed + ' ticks after they came')
            check('kind', function () { return there && ended.state == 'there' && ended.off < 4 && d.glowAtEnd == 15 ? true : JSON.stringify(d) }, 'it leads to the chest, ' + off + ' blocks from it at the end, and brightens there')
            check('waits', function () { return waited >= 40 && crept < 0.02 && wentOn ? true : JSON.stringify(d) }, 'it stands and waits while they do, and goes on when they come up')
          } else check('sly', function () { return there && ended.state == 'wink' && ended.off < 4 && d.glowAtEnd == 0 && states.indexOf('there') < 0 ? true : JSON.stringify(d) }, 'it leads into the mud, ' + off + ' blocks from it at the end, and goes out')
          then()
        })
      })
    }

    // items and orbs on the floor, with where they lie; far below, BetterEnd's plants break and drop theirs
    function lies() {
      var found = []
      level.getEntities().forEach(function (e) {
        var type = String(e.getType()) // kubejs-lint-ignore getType: KubeJS's own, the ID string
        if ((type == 'minecraft:item' || type == 'minecraft:experience_orb') && Math.abs(Number(e.getX()) - X - 31) < 40 && Number(e.getY()) > 140) found.push(String(e.getName().getString()) + ' at ' + Math.round(Number(e.getX()) - X) + ' ' + Math.round(Number(e.getY())) + ' ' + Math.round(Number(e.getZ())))
      })
      return found
    }

    function alike() {
      check('alike', function () {
        return data.kind.looks == data.sly.looks && Math.abs(data.kind.fastest - data.sly.fastest) < 0.02 ? true : data.kind.looks + ' with ' + data.kind.fastest + ' a tick, but ' + data.sly.looks + ' with ' + data.sly.fastest
      }, 'until the end both show the same: ' + data.kind.looks)
      sheeries().forEach(function (m) { m.discard() })
      for (var i = 0; i < 12; i++) cmd('execute positioned ' + (X + 31.5) + ' 151 8.5 rotated 0 0 run sheerie spawn') // a drop by chance would show
      watch(10, nothing, never, function () {
        var lay = lies(), many = sheeries().length
        cmd('kill @e[type=faetouched:sheerie]')
        watch(30, nothing, never, function () {
          data.lay = lay // whatever lay there before: none of it is the killed one's
          var left = lies().length - lay.length
          check('harmless', function () { return Number(me.player.getHealth()) >= hearts && many == 12 && left == 0 && sheeries().length == 0 ? true : 'health ' + me.player.getHealth() + ' of ' + hearts + ', ' + many + ' killed, left behind ' + left + ': ' + lies().join(', ') }, 'the traveller lost no health, and twelve killed ones drop nothing')
          finish()
        })
      })
    }
  }
}
