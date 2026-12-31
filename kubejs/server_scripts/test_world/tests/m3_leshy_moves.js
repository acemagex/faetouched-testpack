// The Leshy's moves shown on command, on a server (B-224; "a move shown on command" in faetouched_leshy.js): what
// tools/test-leshy-moves.js cannot show without a world. The clips and the stand in its hand are drawn on the player's
// computer, and how they look is the author's to judge.
//   grab   /leshy grab: a stand where the hand shuts, the clients told, it stands, walks its three blocks, stands, and is free again
//   miss   /leshy miss: no stand, it does not move, and is free again
//   again  /leshy grab a second time in the middle of a show: the first ends, the second begins with a stand of its own
//   gore   /leshy gore: a stand in the middle of its lane; the clients are told each time it comes by, at a sprint and nine blocks off
//   clear  /leshy stay takes every stand away again
// One stone floor at y 150 in the overworld, its chunks held loaded and let go at the end. About a minute.
// Tests run at the same time, and /leshy and the clean-up here reach 64 blocks: its ground lies farther than that from M2's.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M3_KEY = 'tw_m3_leshy_moves'
var TW_M3_AREA = '3392 160 3455 191'
TEST_WORLD_RESTORES[TW_M3_KEY] = ['execute in minecraft:overworld run forceload remove ' + TW_M3_AREA]

TEST_WORLD_TESTS['M3'] = {
  id: 'M3',
  title: 'The Leshy shows its gore, its grab and its miss by command, with a stand for the player, and clears up after',
  from: 'B-224',
  where: 'overworld',
  timeout: 20 * 60 * 4,
  expect: 70,
  run: function (t) {
    if (!Platform.isLoaded('entityjs')) { t.done('skipped', 'EntityJS is not installed'); return }
    var level = t.level, server = t.server, dispatcher = server.getCommands().getDispatcher()
    var source = server.createCommandSourceStack().withSuppressedOutput(), mob = null, data = {}
    var onlooker = leshyOnlooker(t, 'm3_onlooker', 3424.5, 156, 194.5)
    if (onlooker == null) { t.done('skipped', 'nobody is near: the server runs without -Dcantrip.standin=true, and no player is within 64 blocks'); return }
    var G = global.leshyShow, mid = t.pos(3424, 151, 176).getCenter()

    function run(command) { return Number(dispatcher.execute('execute in minecraft:overworld ' + command, source)) }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function finish() {
      onlooker.leave()
      leshyNear(level, mid).forEach(function (m) { m.discard() })
      leshyClearStands(level, mid)
      t.cmd('fill 3392 150 160 3455 150 191 minecraft:air')
      t.cmd('forceload remove ' + TW_M3_AREA)
      server.persistentData.remove(TW_M3_KEY)
      t.data(data)
      t.fromRows('the Leshy\'s moves shown on a server')
    }
    function watch(ticks, each, then) {
      var n = 0
      t.poll(1, function () {
        n++
        try { each(n) } catch (err) { t.row('watching', 'error', 'threw ' + err); finish(); return true }
        if (n < ticks) return false
        try { then() } catch (err) { t.row('after watching', 'error', 'threw ' + err); finish() }
        return true
      })
    }
    function stands() {
      var list = level.getEntitiesOfClass(LeshyStand, LeshyAABB.ofSize(mid, 128, 64, 128)), found = []
      for (var i = 0; i < list.size(); i++) if (list.get(i).getTags().contains(LESHY_STAND)) found.push(list.get(i))
      return found
    }
    function told() { var s = mob.getSyncedData('leshy_show'); return s == null ? '' : String(s) }
    function place(x, z) {
      if (mob != null) mob.discard()
      mob = level.createEntity('faetouched:leshy')
      mob.setPosition(x, 151, z)
      mob.setYaw(-90)
      mob.setBodyYaw(-90)
      mob.setYHeadRot(-90)
      level.addFreshEntity(mob)
    }
    function here(n) { return 'positioned ' + Number(mob.getX()).toFixed(1) + ' 151 ' + Number(mob.getZ()).toFixed(1) + ' run leshy ' + n }

    server.persistentData.putBoolean(TW_M3_KEY, true)
    t.cmd('forceload add ' + TW_M3_AREA)
    var ready = 0
    t.poll(1, function () {
      if (++ready > 400) { t.row('setup', 'error', 'the chunks did not load'); finish(); return true }
      if (!level.isPositionEntityTicking(t.pos(3393, 151, 161)) || !level.isPositionEntityTicking(t.pos(3454, 151, 190))) return false
      t.cmd('fill 3392 150 160 3455 150 191 minecraft:stone')
      try { grab() } catch (err) { t.row('setup', 'error', 'threw ' + err); finish() }
      return true
    })

    function grab() {
      place(3400.5, 176.5)
      var sent = -1, first = null, word = '', x0 = 0, walked = [999, -999], began = -1, total = G.grab + G.carry + G.settle + Math.ceil(Number(LeshyMoves.throw.ticks)) + 6, during = 0, early = 0
      watch(20 + total + 34, function (n) {
        if (n == 20) { x0 = Number(mob.getX()); sent = run(here('grab')) }
        if (n > 20 && began < 0 && told() != '') began = n // its tree stands aside first
        if (began > 0 && n == began + 1) { first = stands().map(function (s) { return [Number(s.getX()) - x0, Number(s.getY()), Number(s.getZ()) - Number(mob.getZ()), s.isNoGravity()] }); word = told() }
        var at = began < 0 ? 0 : n - began
        if (at > 0 && at < G.grab - 2 && Math.abs(Number(mob.getX()) - x0) > 0.05) early++
        if (at > G.grab + 10 && at < G.grab + G.carry - 4) { var m = leshyMotion(mob).speed; walked = [Math.min(walked[0], m), Math.max(walked[1], m)] }
        if (at > 0 && at < total - 4 && mob.persistentData.contains('leshy_show')) during++
      }, function () {
        var went = Number(mob.getX()) - x0, hold = LeshyMoves.grab.hold[Math.round(Number(LeshyMoves.grab.marks.shut))]
        data.grab = { sent: sent, stand: first, told: word, went: went, walked: walked, left: stands().length, after: told(), early: early }
        check('grab', function () {
          if (sent != 1) return 'the command returned ' + sent
          if (first == null || first.length != 1) return (first == null ? 'no' : first.length) + ' stands'
          if (Math.abs(first[0][0] - Number(hold[2])) > 0.05 || Math.abs(first[0][2] - Number(hold[0])) > 0.05 || first[0][1] != 151 || first[0][3] !== true) return 'the stand at ' + first[0] + ', the hand shuts ' + hold[2] + ' ahead'
          var w = word.split(' ')
          if (w.length != 4 || w[2] != 'grab' || !(Number(w[3]) > 0)) return 'told "' + word + '"'
          if (early > 0) return 'it moved while it grabbed, ' + early + ' ticks'
          if (Math.abs(walked[0] - Number(LeshyPaces.walk.blocksPerTick)) > 0.004 || Math.abs(walked[1] - Number(LeshyPaces.walk.blocksPerTick)) > 0.004) return 'it carried at ' + walked[0].toFixed(4) + ' to ' + walked[1].toFixed(4) + ' blocks a tick'
          if (went < 2.2 || went > 3.4) return 'it went ' + went.toFixed(2) + ' blocks'
          if (during < total - 10) return 'the show ended early, after ' + during
          if (mob.persistentData.contains('leshy_show') || told() != '' || stands().length != 0) return 'after it: told "' + told() + '", ' + stands().length + ' stands'
          return true
        }, 'one stand where the hand shuts, weightless; the clients told; it stands for the grab, carries at the walk\'s own pace for three blocks, and ends free with the stand gone')
        miss()
      })
    }

    function miss() {
      place(3400.5, 176.5)
      var sent = -1, n1 = -1, word = '', x0 = 0, far = 0
      watch(20 + 40 + 24, function (n) {
        if (n == 20) { x0 = Number(mob.getX()); sent = run(here('miss')) }
        if (n == 27) { n1 = stands().length; word = told() }
        if (n > 20 && n < 60) far = Math.max(far, Math.abs(Number(mob.getX()) - x0))
      }, function () {
        data.miss = { sent: sent, stands: n1, told: word, far: far, after: told() }
        check('miss', function () {
          if (sent != 1 || n1 != 0) return 'the command returned ' + sent + ', ' + n1 + ' stands'
          if (word.split(' ')[2] != 'miss') return 'told "' + word + '"'
          if (far > 0.05) return 'it moved ' + far.toFixed(2)
          if (mob.persistentData.contains('leshy_show') || told() != '') return 'not free after it: "' + told() + '"'
          return true
        }, 'no stand; the clients told; it keeps its place and is free again after two seconds')
        again()
      })
    }

    function again() {
      place(3400.5, 176.5)
      var sent = [], first = '', second = '', ids = [], count = -1, kept = -1
      watch(20 + 20 + 12 + 30, function (n) {
        if (n == 20) sent.push(run(here('grab')))
        if (n == 27) { first = told(); ids.push(stands().map(function (s) { return s.getId() }).join(',')) }
        if (n == 40) sent.push(run(here('grab')))
        if (n == 45) { second = told(); ids.push(stands().map(function (s) { return s.getId() }).join(',')); count = stands().length }
        // a gore asked for in the middle of a show keeps the stand it sets up
        if (n == 52) sent.push(run('positioned 3424.5 151 166.5 rotated 0 0 run leshy gore'))
        if (n == 60) kept = stands().length
      }, function () {
        data.again = { sent: sent, first: first, second: second, ids: ids, count: count, kept: kept, after: told() }
        check('again', function () {
          if (sent.join() != '1,1,1') return 'the commands returned ' + sent
          var a = first.split(' '), b = second.split(' ')
          if (a[2] != 'grab' || b[2] != 'grab' || a[0] == b[0] || !(Number(b[1]) > Number(a[1]))) return 'told "' + first + '", then "' + second + '"'
          if (count != 1 || ids[0] == ids[1] || b[3] != ids[1]) return count + ' stands, ' + ids + ', told of ' + b[3]
          if (kept != 1 || mob.persistentData.contains('leshy_show') || !mob.persistentData.contains('leshy_gore')) return 'after the gore: ' + kept + ' stands'
          return true
        }, 'a second grab during a show begins anew: the clients are told again, with a new stand and the old one gone; a gore asked for then keeps its stand')
        run(here('stay'))
        gore()
      })
    }

    function gore() {
      place(3424.5, 176.5)
      var sent = -1, first = null, seen = {}, bad = '', last = '', gone = ''
      watch(20 + 520, function (n) {
        if (n == 20) sent = run('positioned 3424.5 151 166.5 rotated 0 0 run leshy gore')
        if (n == 23) first = stands().map(function (s) { return [Number(s.getX()), Number(s.getZ())] })
        var word = told()
        if (n > 23 && gone == '' && stands().length == 0) gone = 'after ' + n + ' ticks, the Leshy at ' + Number(mob.getX()).toFixed(1) + ' ' + Number(mob.getZ()).toFixed(1)
        if (n > 23 && word != '' && word != last) {
          last = word
          // polled after the creature's own tick: it has moved once more since it told, and its speed is this tick's
          var w = word.split(' '), gap = Math.abs(Number(mob.getX()) - first[0][0]), m = leshyMotion(mob).speed
          seen[w[0]] = [gap, m]
          if (w[2] != 'gore' || gap > 9.21 || gap < 8.4 || m < Number(LeshyPaces.sprint.blocksPerTick) * 0.9) bad = 'told "' + word + '" ' + gap.toFixed(2) + ' off at ' + m.toFixed(3)
        }
      }, function () {
        var count = Object.keys(seen).length
        data.gore = { sent: sent, stand: first, seen: seen }
        check('gore', function () {
          if (sent != 1 || first == null || first.length != 1) return 'the command returned ' + sent + ', ' + (first == null ? 'no' : first.length) + ' stands'
          if (Math.abs(first[0][0] - 3424.5) > 1.5 || Math.abs(first[0][1] - 176.5) > 1.5) return 'the stand at ' + first[0]
          if (bad != '') return bad
          if (count < 2) return 'told of ' + count + ' gores in 26 seconds'
          if (stands().length != 1) return stands().length + ' stands now, gone ' + gone
          return true
        }, 'a stand in the middle of its lane; each time it comes by, the clients are told once, with it at its sprint and nine blocks off; the stand stays')
        var cleared = run(here('stay'))
        check('clear', function () {
          if (cleared != 1 || stands().length != 0) return 'the command returned ' + cleared + ', ' + stands().length + ' stands left'
          if (mob.persistentData.contains('leshy_gore') || told() != '') return 'it still gores'
          return true
        }, '/leshy stay takes the stand away, and it gores no more')
        finish()
      })
    }
  }
}
