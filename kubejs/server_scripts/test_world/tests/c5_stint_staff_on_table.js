// A staff traced on all four faces at Stint's own tracing table (issue 121, Stint 0.31.0), in survival, by a stand-in player. The files:
// data/faetouched/stint/{piece,target,sequence}/staff/, all placeholders.
//   set on             the staff used on the table lies there, and its first side lights up with the same click
//   four faces         each side's line followed, and the glyph is on the face of that number and on none that is still to come; the arrow
//                      clicked, and the next side lights up by itself
//   an end             nothing is traced there, so it can't be tipped up
//   taken back         a sneaking click with an empty hand gives the staff back with four glyphs, and the table is empty
//   full               set on again and turned all round, no side begins: each face has its glyph for good (the control)
// Needs -Dcantrip.standin=true, as C1. In the lab, 384 blocks past the pens, so it runs beside C1 to C4.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['C5'] = {
  id: 'C5',
  title: 'Stint: a staff traced on all four faces at the tracing table, in survival',
  from: 'systems suite, issue 121',
  timeout: 20 * 60,
  expect: 15,
  run: function (t) {
    if (!Item.exists('stint:tracing_table') || !Item.exists('faetouched:cantrip_staff')) { t.done('skipped', 'not here: Stint 0.31.0 or the pack\'s staff'); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dcantrip.standin=true'); return }
    var StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
    var StintMod = Java.loadClass('dev.acemagex.stint.Stint')
    var Grid = Java.loadClass('dev.acemagex.stint.step.SurfaceGrid')
    var Trace = Java.loadClass('dev.acemagex.stint.step.TracePicks')
    var Table = Java.loadClass('dev.acemagex.stint.table.TablePicks')
    var Face = Java.loadClass('dev.acemagex.heddle.api.Anchor$Face')
    var AtBlock = Java.loadClass('dev.acemagex.heddle.api.TargetId$AtBlock')
    var Identity = Java.loadClass('dev.acemagex.heddle.api.TargetIdentity')
    var PickEvent = Java.loadClass('dev.acemagex.heddle.api.PickEvent')
    var PickReport = Java.loadClass('dev.acemagex.heddle.api.PickReport')
    var PickSample = Java.loadClass('dev.acemagex.heddle.api.PickSample')
    var Phase = Java.loadClass('dev.acemagex.heddle.api.PickPhase')
    var Button = Java.loadClass('dev.acemagex.heddle.api.PickButton')
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
    var HitResult = Java.loadClass('net.minecraft.world.phys.BlockHitResult')
    var Hand = Java.loadClass('net.minecraft.world.InteractionHand')
    var Opt = Java.loadClass('java.util.Optional')
    var ArrayList = Java.loadClass('java.util.ArrayList')
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var lab = twLevel(server, CP_LAB)

    var name = 'c5_player'
    var X = 0, Y = CP_Y, Z = CP_Z + 384
    var STAFF = 'faetouched:cantrip_staff'
    var at = new BlockPos(X + 4, Y, Z + 4)
    var me = null
    var ticking = true
    var run = function (c) { twCmd(server, CP_LAB, c) }
    var finish = function (note) {
      ticking = false
      try { me.leave() } catch (err) { t.log('leave: ' + err) }
      run('fill ' + X + ' ' + Y + ' ' + Z + ' ' + (X + 15) + ' ' + (Y + 4) + ' ' + (Z + 15) + ' minecraft:air')
      run('kill @e[type=minecraft:item,x=' + X + ',y=' + Y + ',z=' + Z + ',dx=15,dy=4,dz=15]')
      run('forceload remove ' + X + ' ' + Z)
      t.fromRows(note)
    }
    var when = 0
    var step = function (after, what, fn) {
      when += after
      t.after(when, function () {
        if (!ticking) return
        try { fn() } catch (err) {
          t.row(what, 'error', String(err))
          finish('a staff at the tracing table: stopped at ' + what)
        }
      })
    }
    var beat = function () {
      if (!ticking) return
      try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
      t.after(1, beat)
    }
    var hand = function () { return me.player.getMainHandItem() }
    var table = function () { return lab.getBlockEntity(at) }
    var record = function () { return StintMod.engine().at(lab.getDimensionKey(), at) }
    var parts = function (stack) { return String(stack.getComponentsPatch()) }
    // the numbers of the faces that have the glyph
    var glyphs = function (stack) {
      return parts(stack).split('Face[').slice(1).map(function (f, i) { return f.indexOf('faetouched:l1') >= 0 ? i + 1 : 0 }).filter(function (n) { return n > 0 }).join(' ')
    }
    var use = function (sneaking) {
      me.player.setShiftKeyDown(sneaking)
      var hit = new HitResult(new Vec3(X + 4.5, Y + 0.5, Z + 4.5), Direction.UP, at, false)
      me.player.gameMode.useItemOn(me.player, lab, hand(), Hand.MAIN_HAND, hit)
      me.player.setShiftKeyDown(false)
    }
    var strokes = 0
    var on = function (part) { return new PickSample(Opt.of(new Face(at, Direction.UP, 0.5, 0.5)), Direction.UP, part, 0) }
    var list = function (samples) {
      var out = new ArrayList()
      samples.forEach(function (s) { out.add(s) })
      return out
    }
    var click = function (what) {
      var target = Identity.of(Table.SCENE, lab.getDimensionKey(), new AtBlock(at))
      new Table().picked(new PickEvent(me.player, new PickReport(Table.SCENE, target, what, Button.USE, Phase.CLICK, ++strokes, list([on(0)]))))
    }
    // The line of sequence/staff/table_glyph.json, through the cells a crosshair would meet.
    var line = [[-0.04, -0.2], [0.04, 0], [-0.04, 0.2]]
    var trace = function () {
      var front = table().front().get(), surface = front.surface(), cells = []
      for (var i = 0; ; i++) {
        var c = Grid.at(surface, i)
        if (!c.isPresent()) break
        cells.push([c.get().x(), c.get().y(), c.get().z()])
      }
      var samples = [], identity = record().get().identity()
      strokes++
      for (var k = 0; k + 1 < line.length; k++) {
        for (var s = 0; s <= 24; s++) {
          var p = front.at(line[k][0] + (line[k + 1][0] - line[k][0]) * s / 24, line[k][1] + (line[k + 1][1] - line[k][1]) * s / 24)
          var px = p.x(), py = p.y(), pz = p.z(), best = 0, least = 1e9
          for (var n = 0; n < cells.length; n++) {
            var dx = cells[n][0] - px, dy = cells[n][1] - py, dz = cells[n][2] - pz, d = dx * dx + dy * dy + dz * dz
            if (d < least) { least = d; best = n }
          }
          samples.push(on(best))
        }
      }
      // one sample with the press, then as they come: a report holds 16 at most
      samples.forEach(function (s, i) {
        if (i > 0 && !record().isPresent()) return
        new Trace().picked(new PickEvent(me.player, new PickReport(Trace.SCENE, identity, Grid.KEY, Button.USE, i == 0 ? Phase.PRESS : Phase.SAMPLES, strokes, list([s]))))
      })
    }

    run('forceload add ' + X + ' ' + Z)
    step(40, 'a stand-in', function () {
      run('fill ' + X + ' ' + (Y - 1) + ' ' + Z + ' ' + (X + 15) + ' ' + (Y - 1) + ' ' + (Z + 15) + ' minecraft:stone')
      run('fill ' + X + ' ' + Y + ' ' + Z + ' ' + (X + 15) + ' ' + (Y + 4) + ' ' + (Z + 15) + ' minecraft:air')
      run('setblock ' + (X + 4) + ' ' + Y + ' ' + (Z + 4) + ' stint:tracing_table')
      me = StandIn.join(lab, name, X + 4.5, Y, Z + 6.2)
      beat()
      server.runCommandSilent('gamemode survival ' + name)
      me.player.getInventory().clearContent()
      me.player.getInventory().selected = 0
      server.runCommandSilent('give ' + name + ' ' + STAFF + '[cantrip:staff={frame:"faetouched:f1"}]')
    })
    step(5, 'set on', function () {
      if (twItemId(hand()) != STAFF) throw new Error('no staff in the hand: ' + hand())
      use(false)
      var ok = twItemId(table().held()) == STAFF && hand().isEmpty() && record().isPresent() && Number(table().side()) == 1
      t.row('set on', ok ? 'pass' : 'fail', 'on the table: ' + table().held() + '; in the hand: ' + hand() + '; side ' + table().side() + '; lit: ' + record().isPresent())
    })
    var seen = [], begun = []
    for (var f = 1; f <= 4; f++) {
      step(12, 'four faces', function () {
        var side = Number(table().side()), lit = record().isPresent()
        if (lit) trace()
        seen.push(side + (lit ? '' : ' did not light up') + ': ' + glyphs(table().held()) + (record().isPresent() ? ', still open' : ''))
        click('north')
      })
    }
    step(12, 'four faces', function () {
      var want = '1: 1; 2: 1 2; 3: 1 2 3; 4: 1 2 3 4'
      t.row('four faces', seen.join('; ') == want ? 'pass' : 'fail', seen.join('; ') + '; ' + parts(table().held()).slice(0, 300))
      click('east')
    })
    step(12, 'an end', function () {
      t.row('an end', Number(table().side()) == 1 ? 'pass' : 'fail', 'after a click on an arrow that isn\'t there side ' + table().side() + ' is up')
      use(true)
      t.row('taken back', table().held().isEmpty() && twItemId(hand()) == STAFF && glyphs(hand()) == '1 2 3 4' ? 'pass' : 'fail', 'in the hand: ' + hand() + ' with glyphs on ' + glyphs(hand()) + '; on the table: ' + table().held())
      use(false)
      begun.push(table().side() + (record().isPresent() ? ' began' : ''))
      click('north')
    })
    for (var g = 2; g <= 4; g++) {
      step(12, 'full', function () {
        begun.push(table().side() + (record().isPresent() ? ' began' : ''))
        click('north')
      })
    }
    step(1, 'full', function () {
      t.row('full', twItemId(table().held()) == STAFF && begun.join('; ') == '1; 2; 3; 4' ? 'pass' : 'fail', 'set on again: ' + table().held() + '; its sides: ' + begun.join('; '))
      finish('a staff traced on all four faces at the tracing table')
    })
  }
}
