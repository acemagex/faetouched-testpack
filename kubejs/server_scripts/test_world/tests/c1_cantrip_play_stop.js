// Cantrip 0.4.0's play stop, worked by a stand-in player through the commands he will type (B-212; the pens and the ready staves
// are test_world/cantrip_pens.js, the parts prototypes/magic/pack-slice.js).
//   the files          Cantrip read the pack's parts: eight spells, the Species and the break display
//   the pens           /cantrip test pens: five seconds later every creature is there, alive, in its pen
//   staff 1            the command's staff is attuned, full and has four spells; each face cast from the lane at a creature
//   what shows         the chilled, the rooted and the broken carry the quales the look file reads
//   a sword            on the golem: its Physical 50, and the meter it fills; a cow broken by a sword carries no mark
//   refilled           an emptied pen is full again
//   staff 2            its four faces cast, the last of them the summons, which stand and then go with their owner
// Needs -Dcantrip.standin=true (a stand-in player on a connection that goes nowhere).

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['C1'] = {
  id: 'C1',
  title: 'Cantrip 0.4.0: the pens, the two staves and what shows',
  from: 'systems suite, Cantrip 0.4.0 (B-212)',
  timeout: 20 * 90,
  expect: 25,
  run: function (t) {
    var Cantrip, StandIn
    try {
      Cantrip = Java.loadClass('dev.acemagex.cantrip.Cantrip')
      StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
    } catch (err) { t.done('skipped', 'Cantrip 0.4.0 is not there: ' + err); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dcantrip.standin=true'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var lab = twLevel(server, CP_LAB)
    var defs = Cantrip.definitions()
    var id = function (s) { return twRl(s) }
    t.row('the files', defs.spells().size() == 8 && defs.species().size() == 1 && defs.breakDisplay().isPresent() ? 'pass' : 'fail',
      defs.spells().size() + ' spells, ' + defs.species().size() + ' species, break display ' + defs.breakDisplay().isPresent())

    var me = null
    var ticking = true
    var asMe = function (c) { server.runCommandSilent('execute as ' + String(me.player.getGameProfile().getName()) + ' at @s run ' + c) }
    var finish = function (note) {
      ticking = false
      try { asMe('cantrip test pens clear') } catch (err) { t.log('clear: ' + err) }
      try { me.leave() } catch (err) { t.log('leave: ' + err) }
      t.fromRows(note)
    }
    var at = 0                                                    // each step comes so many ticks after the last
    var step = function (after, name, fn) {
      at += after
      t.after(at, function () {
        if (!ticking) return
        try { fn() } catch (err) {
          t.row(name, 'error', String(err))
          finish('Cantrip 0.4.0: stopped at ' + name)
        }
      })
    }
    var beat = function () {
      if (!ticking) return
      try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
      t.after(1, beat)
    }
    var pen = function (i) { return cpAlive(lab, i) }
    var aimAt = function (e) { me.aim(Number(e.getX()), Number(e.getY()) + Number(e.getBbHeight()) / 2, Number(e.getZ())) }
    var lost = function (e) { return Number(e.getMaxHealth()) - Number(e.getHealth()) }
    var above = function (i) { var c = cpCorner(i); twCmd(server, CP_LAB, 'tp ' + String(me.player.getGameProfile().getName()) + ' ' + (c.x + 4.5) + ' ' + (CP_Y + 3) + ' ' + (CP_Z - 0.6)) }
    var has = function (e, label) { return Qualia.test(e, 'faetouched:cantrip_status', 'has', label) }
    var answers = {}
    var seen = {}

    try { me = StandIn.join(lab, 'c1_player', CP_X + 17.5, 80, CP_Z) } catch (err) { t.row('a stand-in', 'error', String(err)); t.fromRows('Cantrip 0.4.0: no stand-in'); return }
    beat()
    asMe('cantrip test pens')
    step(140, 'the pens', function () {
      var counts = CP_PENS.map(function (p, i) { return pen(i).length })
      t.row('the pens', counts.join() == '1,1,6,1' ? 'pass' : 'fail', 'alive five seconds after they were filled: ' + counts.join(', ') + ' (wanted 1, 1, 6, 1)')
      if (counts.indexOf(0) >= 0) { finish('Cantrip 0.4.0: a pen is empty'); return }
      asMe('cantrip test staff 1')
    })
    step(5, 'staff 1', function () {
      above(1)
    })
    step(5, 'staff 1', function () {
      seen.golem = pen(1)[0]
      seen.golem.setNoAi(true)                                    // a stroll would take it out of the ring before the last pulse
      aimAt(seen.golem)
      answers.s4 = me.press(4)
    })
    step(30, 'staff 1', function () {
      seen.rooted = has(seen.golem, 'rooted')
      above(3)
    })
    step(5, 'staff 1', function () {
      seen.bear = pen(3)[0]
      seen.bear.setNoAi(true)
      aimAt(seen.bear)
      answers.s3 = me.press(3)
      seen.chill = has(seen.bear, 'chill')
    })
    step(12, 'staff 1', function () { aimAt(seen.bear); answers.s2 = me.press(2) })
    step(12, 'staff 1', function () { aimAt(seen.bear); answers.s1 = me.press(1) })
    step(20, 'staff 1', function () {
      var cast = ['s1', 's2', 's3', 's4'].map(function (k) { return answers[k] })
      t.row('staff 1', cast.join() == 'CAST,CAST,CAST,CAST' && lost(seen.bear) > 20 ? 'pass' : 'fail', 'S1 to S4 answered ' + cast.join(', ') + '; the large one lost ' + lost(seen.bear))
      t.log('S3 on the large one: chill ' + seen.chill)
      above(1)
    })
    // A sword on the golem until it breaks: 6 against Physical 50 lands 3, and 15 fill its meter.
    step(5, 'a sword', function () {
      var g = seen.golem
      g.setHealth(60)
      var src = lab.damageSources().playerAttack(me.player)
      g.invulnerableTime = 0
      var was = Number(g.getHealth())
      g.attack(src, 6)
      seen.sword = was - Number(g.getHealth())
      for (var i = 0; i < 6; i++) { g.invulnerableTime = 0; g.attack(src, 6) }
    })
    step(2, 'a sword', function () {
      var cow = Java.loadClass('net.minecraft.world.entity.EntityType').COW.create(lab)
      cow.setPos(CP_X + 2.5, CP_Y + 3, CP_Z - 3.5)
      cow.setNoAi(true)
      lab.addFreshEntity(cow)
      for (var i = 0; i < 3; i++) { cow.invulnerableTime = 0; cow.attack(lab.damageSources().playerAttack(me.player), 2) }
      var marked = Qualia.isStored(cow, 'faetouched:cantrip_status') || Qualia.isStored(cow, 'faetouched:cantrip_break')
      var broken = Cantrip.worlds().at(lab).battle().breaks().broken(cow.getUuid(), Number(lab.getLevelData().getGameTime()))
      cow.discard()
      t.row('a sword', seen.sword == 3 && broken && !marked ? 'pass' : 'fail', '6 on the golem took ' + seen.sword + ' (wanted 3); a cow broken by a sword: broken ' + broken + ', marked ' + marked)
      t.row('what shows', seen.rooted && seen.chill && has(seen.golem, 'broken') ? 'pass' : 'fail',
        'rooted ' + seen.rooted + ', chill ' + seen.chill + ', broken ' + has(seen.golem, 'broken') + ', break step ' + Qualia.read(seen.golem, 'faetouched:cantrip_break'))
      seen.wolf = pen(0)[0]
      seen.wolf.kill()
    })
    step(150, 'refilled', function () {
      t.row('refilled', pen(0).length == 1 && pen(0)[0] != seen.wolf ? 'pass' : 'fail', 'the first pen holds ' + pen(0).length + ' seven seconds after its creature died')
      asMe('cantrip test staff 2')
      above(3)
    })
    ;[4, 1, 2, 3].forEach(function (face) {
      step(14, 'staff 2', function () { aimAt(seen.bear); answers['two' + face] = me.press(face) })
    })
    step(5, 'staff 2', function () {
      seen.minions = lab.getEntitiesWithin(AABB.of(CP_X - 10, CP_Y - 2, CP_Z - 10, CP_X + 60, CP_Y + 10, CP_Z + 20)).stream()
        .filter(function (e) { return String(TwRegistries.ENTITY_TYPE.getKey(e.getEntityType())) == 'faetouched:cantrip_minion' }).count()
      var cast = [1, 2, 3, 4].map(function (f) { return answers['two' + f] })
      t.row('staff 2', cast.join() == 'CAST,CAST,CAST,CAST' && seen.minions == 3 ? 'pass' : 'fail', 'its faces answered ' + cast.join(', ') + '; minions standing ' + seen.minions + ' (wanted 3: S5, L1 and the frame F2, one each)')
      finish('Cantrip 0.4.0: the play stop, by a stand-in')
    })
  }
}
