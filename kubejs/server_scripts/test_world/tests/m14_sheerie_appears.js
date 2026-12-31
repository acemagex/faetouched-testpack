// Sheeries that come by themselves, on a server (server_scripts/faetouched_sheerie_appears.js, data/faetouched/sheerie.json).
//   always     a player comes about a building that is a destination: its Sheerie is there, so far off that it can lead there
//   one        15 seconds later there is still only one
//   kindly     no mud is in reach: when the player comes up to it, it leads them to the building all the same, and means well
//   again      taken away, it is followed by another, and not before its time
//   drifting   once the land is a bog, others come too, up to the most that the file names, and none of them where it is no bog
//   leave      the player goes: those that only drifted by are gone, and the building's own stays
//   cost       what the look at one row of chunks takes, and a look at the building that has its Sheerie
// One stone floor at y 150 in the End, where it is always dark under an open sky, with a swamp hut that stands only in its chunk's list.
// Its chunks are held loaded and let go at the end. About three minutes. Needs -Dcantrip.standin=true for the player.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M14_KEY = 'tw_m14_sheerie_appears'
var TW_M14_AREA = '4608 -64 4751 79'
TEST_WORLD_RESTORES[TW_M14_KEY] = ['execute in minecraft:the_end run kill @e[type=faetouched:sheerie]', 'execute in minecraft:the_end run forceload remove ' + TW_M14_AREA]

TEST_WORLD_TESTS['M14'] = {
  id: 'M14',
  title: 'Sheeries come by themselves: always one at a destination, and some that drift',
  from: 'Faetouched (knowledge/world/creatures/sheerie.md)',
  where: 'overworld',
  timeout: 20 * 60 * 6,
  expect: 200,
  run: function (t) {
    if (!Platform.isLoaded('entityjs') || global.leshyMind() == null) { t.done('skipped', 'EntityJS or Instinct is not installed'); return }
    var StandIn, testRun = false
    try {
      StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
      testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin')
    } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'no stand-in player: the server runs without Cantrip or -Dcantrip.standin=true'); return }
    var END = 'minecraft:the_end', server = t.server, level = twLevel(server, END), Mind = global.leshyMind(), rules = SheerieAppears
    var X = 4680, Z = 8, hut = null, me = null, own = null, data = {}, over = false, chunk = null, was = null

    function cmd(c) { return twCmd(server, END, c) }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function all() { return sheeriesRound(level, X, Z, 120) }
    function owned() { return all().filter(function (m) { return m.persistentData.contains('sheerie_of') }) }
    function drifters() { return all().filter(function (m) { return m.persistentData.contains('sheerie_drifts') }) }
    function off(mob) { // from the nearest side of the hut
      var dx = Math.max(hut.x0 - Number(mob.getX()), 0, Number(mob.getX()) - hut.x1), dz = Math.max(hut.z0 - Number(mob.getZ()), 0, Number(mob.getZ()) - hut.z1)
      return Math.sqrt(dx * dx + dz * dz)
    }
    function eachSlice(run) { for (var x = X - 72; x < X + 72; x += 16) run(x, x + 15) }
    function biome(id) { eachSlice(function (a, b) { cmd('fillbiome ' + a + ' 148 ' + (Z - 72) + ' ' + b + ' 159 ' + (Z + 71) + ' ' + id) }) }
    function floor(block) { eachSlice(function (a, b) { cmd('fill ' + a + ' 150 ' + (Z - 72) + ' ' + b + ' 150 ' + (Z + 71) + ' ' + block) }) }
    function finish() {
      over = true
      if (me != null) try { me.leave() } catch (err) { t.log('leave: ' + err) }
      all().forEach(function (m) { m.discard() })
      if (chunk != null) chunk.setAllStarts(new (Java.loadClass('java.util.HashMap'))())
      if (was != null) biome(was)
      floor('minecraft:air')
      cmd('forceload remove ' + TW_M14_AREA)
      server.persistentData.remove(TW_M14_KEY)
      t.data(data)
      t.fromRows('one is always at a destination, and others drift')
    }
    // Looks every tick until done says so or the time is up, then goes on. A fault ends the test, not the server.
    function watch(ticks, done, then) {
      var n = 0
      t.poll(1, function () {
        n++
        var there
        try { there = done(n) } catch (err) { t.row('watching', 'error', 'threw ' + err); finish(); return true }
        if (!there && n < ticks) return false
        try { then(there === true, n) } catch (err) { t.row('after watching', 'error', 'threw ' + err); finish() }
        return true
      })
    }

    server.persistentData.putBoolean(TW_M14_KEY, true)
    cmd('forceload add ' + TW_M14_AREA)
    watch(1200, function () {
      return [[-72, -72], [71, -72], [-72, 71], [71, 71], [0, 0]].every(function (p) { return level.isPositionEntityTicking(t.pos(X + p[0], 151, Z + p[1])) })
    }, function (ready) {
      if (!ready) { t.row('setup', 'error', 'the chunks did not load'); finish(); return }
      all().forEach(function (m) { m.discard() }) // what a run cut off left behind
      was = String(level.getBiome(t.pos(X, 151, Z)).unwrapKey().get().location())
      floor('minecraft:stone')
      // a hut as the world makes one: only its chunk knows of it, and no block of it stands there
      var Piece = Java.loadClass('net.minecraft.world.level.levelgen.structure.structures.SwampHutPiece')
      var piece = new Piece(Java.loadClass('net.minecraft.util.RandomSource').create(), X, Z), list = new (Java.loadClass('java.util.ArrayList'))()
      piece.move(0, 151 - Number(piece.getBoundingBox().minY()), 0)
      list.add(piece)
      var kind = null
      level.registryAccess().registryOrThrow(SheerieRegistries.STRUCTURE).holders().toList().forEach(function (h) { if (String(h.unwrapKey().get().location()) == 'minecraft:swamp_hut') kind = h.value() })
      chunk = level.getChunkSource().getChunkNow(X >> 4, Z >> 4)
      var Start = Java.loadClass('net.minecraft.world.level.levelgen.structure.StructureStart'), Pieces = Java.loadClass('net.minecraft.world.level.levelgen.structure.pieces.PiecesContainer')
      chunk.setStartForStructure(kind, new Start(kind, chunk.getPos(), 0, new Pieces(list)))
      var box = piece.getBoundingBox()
      hut = { x0: Number(box.minX()), x1: Number(box.maxX()) + 1, z0: Number(box.minZ()), z1: Number(box.maxZ()) + 1 }
      me = StandIn.join(level, 'm14_player', X + 64.5, 151, Z + 0.5)
      t.poll(1, function () {
        if (over) return true
        try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
        return false
      })
      watch(400, function () { return owned().length > 0 }, always)
    })

    function always(there, n) {
      var far = there ? off(owned()[0]) : -1
      data.always = { ticks: n, off: far, name: there ? String(owned()[0].persistentData.getString('sheerie_of')) : '' }
      var good = check('always', function () {
        return there && far >= rules.destinations.nearest - 1 && far <= rules.destinations.farthest + 1 ? true : JSON.stringify(data.always)
      }, n + ' ticks after a player came about the hut its Sheerie is there, ' + far.toFixed(1) + ' blocks from it')
      if (!good) { finish(); return }
      own = owned()[0]
      var most = 1
      watch(300, function () { most = Math.max(most, all().length); return false }, function () {
        check('one', function () { return most == 1 && all().length == 1 ? true : most + ' at the most, ' + all().length + ' now' }, 'there is one, 15 seconds on, and none where it is no bog')
        cost()
        kindly()
      })
    }

    function cost() {
      try {
        var Clock = Java.loadClass('dev.acemagex.heddle.timed.TestTimedHandler'), rows = 0, slowest = 0, sum = 0
        for (var turn = 0; turn < 40; turn++) {
          for (var row = -5; row <= 5; row++) {
            var began = Number(Clock.nanos())
            sheerieLooks(level, me.player, row, 5, 0)
            var took = (Number(Clock.nanos()) - began) / 1000
            if (turn < 20) continue // while it warms up
            rows++
            sum += took
            slowest = Math.max(slowest, took)
          }
        }
        data.cost = { rowMicros: sum / rows, slowestMicros: slowest, perTickMicros: sum / rows / SHEERIE_LOOKS }
        t.row('cost', 'pass', 'a row of chunks takes ' + (sum / rows).toFixed(0) + ' microseconds, ' + slowest.toFixed(0) + ' at the most: ' + (sum / rows / SHEERIE_LOOKS).toFixed(0) + ' a tick for each player')
      } catch (err) { t.row('cost', 'error', 'threw ' + err) }
    }

    // Nobody is near it until it has given up on mud; then the player stands still for a while and goes after it.
    function kindly() {
      var states = [], ended = null, px = 0, pz = 0
      watch(700, function () { return false }, function () {
        px = Number(own.getX()) + (Number(own.getX()) > X ? 7 : -7)
        pz = Number(own.getZ())
        me.player.teleportTo(px, 151, pz)
        watch(2400, function () {
          var s = String(Mind.state(own)), x = Number(own.getX()), z = Number(own.getZ())
          if (states[states.length - 1] != s) states.push(s)
          if (s == 'there' || s == 'wink') { ended = { state: s, off: off(own) }; return true }
          var dx = x - px, dz = z - pz, away = Math.sqrt(dx * dx + dz * dz)
          if (s.indexOf('lead') != 0 || away < 3.2) return false
          px += dx / away * 0.2
          pz += dz / away * 0.2
          me.player.teleportTo(px, 151, pz)
          return false
        }, function (there, n) {
          data.kindly = { ticks: n, ended: ended, states: states.slice(0, 40).join(' ') }
          check('kindly', function () {
            return there && ended.state == 'there' && ended.off < 4 && states.indexOf('beckon.kind') >= 0 ? true : JSON.stringify(data.kindly)
          }, 'with no mud in reach it leads to the hut, ' + (ended == null ? '?' : ended.off.toFixed(1)) + ' blocks from it at the end')
          again()
        })
      })
    }

    // At the same time the land becomes a bog, and the player stands in the middle of it: from there none drifts off the land that is held
    // loaded, where it would stand still until somebody comes back.
    function again() {
      own.discard()
      biome('minecraft:swamp')
      me.player.teleportTo(X + 0.5, 151, Z + 0.5)
      var back = 0, most = 0, drift = 0, first = 0, far = 0, crowd = null, pushed = 0, beside = {}
      watch(rules.destinations.next_after + 600, function (n) {
        // A stand-in has a player's weight and no client that holds it: left alone it slid 99 blocks in this row, and those it left
        // behind were not among the three any more. It is put back each tick, and what stood by when it had moved is written down.
        var step = Math.max(Math.abs(Number(me.player.getX()) - X - 0.5), Math.abs(Number(me.player.getZ()) - Z - 0.5))
        if (step > 0.01) {
          pushed = Math.max(pushed, step)
          level.getEntitiesOfClass(SheerieMob, me.player.getBoundingBox().inflate(4)).forEach(function (m) { beside[String(m.getType())] = true }) // kubejs-lint-ignore getType: KubeJS's own, the ID string
        }
        me.player.teleportTo(X + 0.5, 151, Z + 0.5)
        if (n % 5 != 0) return false
        most = Math.max(most, all().length)
        var now = drifters()
        drift = Math.max(drift, now.length)
        // the count that lets another come looks so far from the player to each side: rules.drifting.farthest + 16
        now.forEach(function (m) { far = Math.max(far, Math.abs(Number(m.getX()) - X - 0.5), Math.abs(Number(m.getZ()) - Z - 0.5)) })
        if (crowd == null && now.length > rules.drifting.most) crowd = now.map(function (m) {
          return { x: Math.round(Number(m.getX()) - X), y: Math.round(Number(m.getY())), z: Math.round(Number(m.getZ()) - Z), age: Number(m.tickCount), state: String(Mind.state(m)) }
        })
        if (first == 0 && drift > 0) first = n
        if (back == 0 && owned().length > 0) back = n
        return back > 0 && n > back + 100
      }, function () {
        data.again = { back: back, most: most, drift: drift, firstDrifter: first, farthest: Math.round(far), pushed: pushed, beside: Object.keys(beside), crowd: crowd }
        check('again', function () { return back >= rules.destinations.next_after && owned().length == 1 ? true : JSON.stringify(data.again) }, 'taken away, another comes ' + back + ' ticks later')
        check('drifting', function () {
          return drift >= 2 && drift <= rules.drifting.most && most <= rules.drifting.most + 1 ? true : JSON.stringify(data.again)
        }, 'over a bog ' + drift + ' others drift at the most, the first after ' + first + ' ticks')
        var left = me
        me = null
        over = true // no more ticks of the player
        left.leave()
        watch(260, function () { return drifters().length == 0 }, function (there, n) {
          data.left = drifters().map(function (m) {
            return { x: Math.floor(Number(m.getX())) - X, z: Math.floor(Number(m.getZ())) - Z, runs: level.isPositionEntityTicking(m.blockPosition()), age: Number(m.tickCount) }
          })
          check('leave', function () { return there && owned().length == 1 ? true : JSON.stringify(data.left) + ' drift still, and ' + owned().length + ' at the hut' }, 'the player goes, and ' + n + ' ticks later only the one of the hut is left')
          finish()
        })
      })
    }
  }
}
