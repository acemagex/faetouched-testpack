// From a log to a cast in survival (issue 125, Cantrip 0.13.0 and Stint 0.21.0), worked by a stand-in player through what a real one
// does: server_scripts/faetouched_staff_making.js and the stints data/faetouched/stint/sequence/staff/. All placeholders.
//   the recipes        they are there; a broken staff burns
//   refused            a log that is not stripped stays a log, and so does one with no room above it; each says why beside itself
//   a bare hand        it begins nothing and takes no chip of a stave, and the tool then takes that same one (the control)
//   the stave          the carving tool used on a stripped log makes a stave two blocks high, and it can be carved at once
//   side by side       a log beside that stave stays a log (the control)
//   ruined             a chip out of the stave itself gives a broken staff and no staff (the control)
//   carved             every chip around the stave taken gives a staff with the frame F1, of its log's wood
//   two staves         two alike are carried, and the tracing table takes the one in the hand, though the other lies before it
//   on the table       the staff it took is seen above it, once, and a word says to follow the line
//   the glyph          the line followed: a staff comes back with L1, the other has none, and none is seen above the table
//   the study          the line followed: S1 is known; a second time it does not begin
//   the workshop       the raw gem cut into S1 on the cutting block, set on face 1 at the staff stand, the staff attuned at the stone
//   the cast           face 1 pressed at a cow, which it hurts
// Needs -Dcantrip.standin=true, as C1. In the lab, 256 blocks past the pens, so it runs beside C1 and C2.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['C3'] = {
  id: 'C3',
  title: 'Cantrip 0.13.0: one staff from a log to a cast, in survival',
  from: 'systems suite, Cantrip 0.13.0 (issue 125)',
  timeout: 20 * 180,
  expect: 60,
  run: function (t) {
    if (!Item.exists('faetouched:cantrip_carving_tool')) { t.done('skipped', 'the pack\'s staff making is not there: it needs Cantrip 0.13.0 and Stint 0.21.0'); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dcantrip.standin=true'); return }
    var StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
    var Items = Java.loadClass('dev.acemagex.cantrip.staff.CantripItems')
    var StintMod = Java.loadClass('dev.acemagex.stint.Stint')
    var Workpiece = Java.loadClass('dev.acemagex.stint.work.Workpiece')
    var Patterns = Java.loadClass('dev.acemagex.stint.pattern.Patterns')
    var Carving = Java.loadClass('dev.acemagex.stint.step.Carving')
    var Sample = Java.loadClass('dev.acemagex.stint.step.TraceStep$Sample')
    var Face = Java.loadClass('dev.acemagex.heddle.api.Anchor$Face')
    var CellChip = Java.loadClass('dev.acemagex.heddle.api.CellChip')
    var PickSample = Java.loadClass('dev.acemagex.heddle.api.PickSample')
    var Touched = Java.loadClass('dev.acemagex.heddle.api.Touched$Block')
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
    var HitResult = Java.loadClass('net.minecraft.world.phys.BlockHitResult')
    var Hand = Java.loadClass('net.minecraft.world.InteractionHand')
    var Opt = Java.loadClass('java.util.Optional')
    var List = Java.loadClass('java.util.List')
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var lab = twLevel(server, CP_LAB)

    var name = 'c3_player'
    var X = 0, Y = CP_Y, Z = CP_Z + 256                           // a chunk of its own; Y is the level one stands on
    var STAFF = 'faetouched:cantrip_staff', TOOL = 'faetouched:cantrip_carving_tool', BROKEN = 'cantrip:broken_staff'
    var me = null
    var ticking = true
    var run = function (c) { twCmd(server, CP_LAB, c) }
    var noneShown = 'kill @e[type=minecraft:item_display,tag=faetouched_staff_making,x=' + X + ',y=' + Y + ',z=' + Z + ',dx=15,dy=4,dz=15]'
    var finish = function (note) {
      ticking = false
      try { me.leave() } catch (err) { t.log('leave: ' + err) }
      run('kill @e[type=minecraft:cow,tag=c3]')
      run(noneShown)
      run('fill ' + X + ' ' + Y + ' ' + Z + ' ' + (X + 15) + ' ' + (Y + 4) + ' ' + (Z + 15) + ' minecraft:air')
      run('kill @e[type=minecraft:item,x=' + X + ',y=' + Y + ',z=' + Z + ',dx=15,dy=4,dz=15]')
      run('forceload remove ' + X + ' ' + Z)
      t.fromRows(note)
    }
    var at = 0                                                    // each step comes so many ticks after the last
    var step = function (after, what, fn) {
      at += after
      t.after(at, function () {
        if (!ticking) return
        try { fn() } catch (err) {
          t.row(what, 'error', String(err))
          finish('from a log to a cast: stopped at ' + what)
        }
      })
    }
    var beat = function () {
      if (!ticking) return
      try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
      t.after(1, beat)
    }
    var pos = function (x) { return new BlockPos(X + x, Y, Z + 4) }
    var put = function (x, dy, block) { run('setblock ' + (X + x) + ' ' + (Y + dy) + ' ' + (Z + 4) + ' ' + block) }
    // In front of a block, half a block up, so both blocks of a stave are in reach.
    var stand = function (x) { run('tp ' + name + ' ' + (X + x + 0.5) + ' ' + (Y + 0.5) + ' ' + (Z + 6.5) + ' 180 20') }
    var blockAt = function (x) { return twBlockId(lab.getBlockState(pos(x))) }
    var inv = function () { return me.player.getInventory() }
    var bag = function (id) {
      for (var i = 0; i < 36; i++) if (twItemId(inv().getItem(i)) == id) return i
      return -1
    }
    var count = function (id) {
      var n = 0
      for (var i = 0; i < 36; i++) if (twItemId(inv().getItem(i)) == id) n += Number(inv().getItem(i).getCount())
      return n
    }
    var hold = function (id) {
      var i = bag(id)
      if (i < 0) throw new Error('no ' + id + ' to hold')
      var stack = inv().getItem(i)
      inv().setItem(i, inv().getItem(inv().selected))
      inv().setItem(inv().selected, stack)
    }
    var emptyHand = function () {
      for (var i = 0; i < 9; i++) if (inv().getItem(i).isEmpty()) { inv().selected = i; return }
      throw new Error('no empty hand')
    }
    var use = function (x) {
      var hit = new HitResult(new Vec3(X + x + 0.5, Y + 0.5, Z + 5), Direction.SOUTH, pos(x), false)
      return String(me.player.gameMode.useItemOn(me.player, lab, me.player.getMainHandItem(), Hand.MAIN_HAND, hit))
    }
    var recordAt = function (x) { return StintMod.engine().at(lab.getDimensionKey(), pos(x)) }
    var touch = function (x, face) { return String(StintMod.engine().touch(me.player, new Touched(pos(x), face, new Vec3(X + x + 0.5, Y + 0.5, Z + 4.5)))) }
    // A staff's parts, as its component writes itself: a script cannot read Cantrip's holders (B-220).
    var parts = function (stack) { return String(stack.getComponentsPatch()) }
    var stroke = 7000
    // The tag by its full signature: of two forms with three arguments KubeJS prefers the one with a Vec3, since it can make one of
    // anything, and what that throws passes every catch.
    var tag = Carving['tag(int,double,double)'](1, 0.5, 0.5)
    // One chip through the path a player's picks take.
    var chip = function (x, cell, face, millis) {
      var rec = recordAt(x)
      if (!rec.isPresent()) return
      var picked = new PickSample(Opt.of(new Face(pos(x), Direction.UP, 0.5, 0.5)), face, cell, millis, List.of(new CellChip(cell, face, tag)))
      StintMod.CARVE_PICKS.replayForTest(me.player, rec.get(), picked, stroke)
    }
    // Follows a line of the block's top, corner to corner, in small steps.
    var trace = function (x, id, points) {
      stroke++
      var last = 'nothing was asked'
      for (var i = 0; i + 1 < points.length; i++) {
        for (var k = 0; k <= 20; k++) {
          var rec = recordAt(x)
          if (!rec.isPresent()) return 'the stint ended'
          var f = k / 20
          var p = new Vec3(X + x + points[i][0] + (points[i + 1][0] - points[i][0]) * f, Y + 1.001, Z + 4 + points[i][1] + (points[i + 1][1] - points[i][1]) * f)
          last = String(StintMod.engine().act(me.player, rec.get().identity(), id, new Sample(stroke, p)))
        }
      }
      return last
    }
    var seen = {}
    // The last word the pack told this player, and whether it stood beside its block or fell back to the hotbar.
    var said = function () {
      var last = typeof SM_SAID == 'undefined' ? null : SM_SAID[String(me.player.getStringUuid())]
      return last == null ? 'nothing' : last.word + (last.beside ? ' beside it' : ' over the hotbar')
    }
    var laid = function () {
      var n = 0
      lab.getAllEntities().forEach(function (e) { if (e.getTags().contains('faetouched_staff_making')) n++ })
      return n
    }

    run('forceload add ' + X + ' ' + Z)
    step(40, 'a stand-in', function () {
      run(noneShown)
      run('fill ' + X + ' ' + (Y - 1) + ' ' + Z + ' ' + (X + 15) + ' ' + (Y - 1) + ' ' + (Z + 15) + ' minecraft:stone')
      run('fill ' + X + ' ' + Y + ' ' + Z + ' ' + (X + 15) + ' ' + (Y + 4) + ' ' + (Z + 15) + ' minecraft:air')
      run('fill ' + X + ' ' + Y + ' ' + (Z + 6) + ' ' + (X + 15) + ' ' + Y + ' ' + (Z + 6) + ' minecraft:smooth_stone_slab[type=bottom]')
      me = StandIn.join(lab, name, X + 1.5, Y + 0.5, Z + 6.5)
      beat()
      server.runCommandSilent('gamemode survival ' + name)
      inv().clearContent()
      Items.CASTER.update(me.player, function (c) { return c.withKnown(Java.loadClass('java.util.Set').of()) })
    })

    step(5, 'the recipes', function () {
      var manager = server.getRecipeManager()
      var missing = ['carving_tool', 'tracing_table', 'study', 'cutting_block', 'staff_stand', 'attuning_stone', 'raw_gem', 'sticks_from_broken_staff'].filter(function (p) { return !manager.byKey(twRl('faetouched:' + 'staff_making/' + p)).isPresent() })
      var burns = Number(Item.of(BROKEN).getBurnTime(null))
      t.row('the recipes', missing.length == 0 && burns == 400 ? 'pass' : 'fail', 'missing: ' + (missing.join(', ') || 'none') + '; a broken staff burns ' + burns + ' ticks (wanted 400)')
      server.runCommandSilent('give ' + name + ' ' + TOOL)
    })

    step(5, 'refused', function () {
      put(1, 0, 'minecraft:oak_log')
      stand(1)
      hold(TOOL)
      use(1)
      var whole = blockAt(1), first = said()
      put(1, 0, 'minecraft:stripped_oak_log')
      put(1, 1, 'minecraft:stone')
      use(1)
      t.row('refused', whole == 'minecraft:oak_log' && first == 'strip_first beside it' && blockAt(1) == 'minecraft:stripped_oak_log' && said() == 'no_room beside it' ? 'pass' : 'fail',
        'not stripped it is ' + whole + ' and says ' + first + '; with a stone above it it is ' + blockAt(1) + ' and says ' + said())
      put(1, 1, 'minecraft:air')
      put(1, 0, 'minecraft:air')
    })

    // Placed by Stint and not by the tool, which would begin it. A touch it refuses leaves no record.
    step(5, 'a bare hand', function () {
      var placed = String(Java.loadClass('dev.acemagex.stint.api.StintApi').workpieces().placeFrom(me.player, pos(1), Direction.UP, Item.of('minecraft:stripped_oak_log'), true, Opt.of(twRl('faetouched:stave_1'))))
      var grid = Workpiece.at(lab, pos(1)).get().grid()
      var corner = grid.index(0, 0, 15)
      emptyHand()
      touch(1, Direction.SOUTH)
      var begun = recordAt(1).isPresent()
      stroke++
      chip(1, corner, Direction.SOUTH, 100)
      var bare = !Workpiece.at(lab, pos(1)).get().grid().solid(corner)
      hold(TOOL)
      touch(1, Direction.SOUTH)
      stroke++
      chip(1, corner, Direction.SOUTH, 100)
      var tool = !Workpiece.at(lab, pos(1)).get().grid().solid(corner)
      t.row('a bare hand', placed == 'DONE' && !begun && !bare && tool ? 'pass' : 'fail', 'the stave: ' + placed + '; begun with a bare hand: ' + begun + ', a chip taken with it: ' + bare + '; the same with the tool: ' + tool)
      put(1, 1, 'minecraft:air')
      put(1, 0, 'minecraft:air')
    })

    step(5, 'the stave', function () {
      put(3, 0, 'minecraft:stripped_oak_log')
      stand(3)
      hold(TOOL)
      use(3)
      var tall = Workpiece.at(lab, pos(3)).isPresent() && Workpiece.at(lab, pos(3).above()).isPresent()
      if (!tall) throw new Error('the tool made no stave of a log with room above it: ' + blockAt(3) + ' stands there')
      // No second click: the tool's own has begun the carving.
      var corner = Workpiece.at(lab, pos(3)).get().grid().index(0, 0, 15)
      stroke++
      chip(3, corner, Direction.SOUTH, 100)
      var tool = !Workpiece.at(lab, pos(3)).get().grid().solid(corner)
      t.row('the stave', tall && tool ? 'pass' : 'fail', 'two blocks of stave: ' + tall + '; a chip taken at once: ' + tool)
    })
    // A second stave beside the first would be one piece with it, which Stint does not begin: its log stays a log.
    step(5, 'side by side', function () {
      put(2, 0, 'minecraft:stripped_oak_log')
      hold(TOOL)
      use(2)
      t.row('side by side', blockAt(2) == 'minecraft:stripped_oak_log' ? 'pass' : 'fail', 'the log beside a stave is ' + blockAt(2))
      put(2, 0, 'minecraft:air')
    })

    // Straight in from the south, through the wood and one cell into the shaft.
    step(5, 'ruined', function () {
      var grid = Workpiece.at(lab, pos(3)).get().grid()
      stroke++
      for (var z = 15; z >= 8; z--) chip(3, grid.index(8, 8, z), Direction.SOUTH, (16 - z) * 100)
    })
    step(5, 'ruined', function () {
      t.row('ruined', count(BROKEN) == 1 && count(STAFF) == 0 && blockAt(3) == 'minecraft:air' ? 'pass' : 'fail', 'broken staves ' + count(BROKEN) + ', staves ' + count(STAFF) + ', what stands there: ' + blockAt(3))
    })

    step(5, 'carved', function () {
      put(5, 0, 'minecraft:stripped_oak_log')
      stand(5)
      hold(TOOL)
      use(5)
      if (!recordAt(5).isPresent()) throw new Error('the carve did not begin')
      seen.millis = 0
      seen.rounds = 0
      stroke++
    })
    // One layer of open cells a tick, as many ticks as the log is deep.
    var directions = [Direction.SOUTH, Direction.NORTH, Direction.EAST, Direction.WEST, Direction.UP, Direction.DOWN]
    for (var r = 0; r < 24; r++) {
      step(1, 'carved', function () {
        if (!recordAt(5).isPresent()) return
        seen.rounds++
        var grid = Workpiece.at(lab, pos(5)).get().grid()
        var stave = Patterns.get(twRl('faetouched:stave_1')).get().cells()
        var chips = []
        for (var i = 0; i < Number(grid.size()); i++) {
          if (!grid.solid(i) || stave.has(i)) continue
          for (var d = 0; d < 6; d++) if (grid.open(i, directions[d])) { chips.push([i, directions[d]]); break }
        }
        for (var c = 0; c < chips.length; c++) {
          seen.millis += 10
          chip(5, chips[c][0], chips[c][1], seen.millis)
        }
      })
    }
    step(5, 'carved', function () {
      var i = bag(STAFF)
      var what = i < 0 ? 'no staff' : parts(inv().getItem(i))
      var oak = what.indexOf('faetouched:w1') >= 0
      t.row('carved', count(STAFF) == 1 && count(BROKEN) == 1 && what.indexOf('faetouched:f1') >= 0 && oak && blockAt(5) == 'minecraft:air' && said() == 'carved beside it' ? 'pass' : 'fail', 'after ' + seen.rounds + ' rounds: staves ' + count(STAFF) + ', and it says ' + said() + '; of the log\'s wood: ' + oak + '; ' + what.slice(0, 200))
      if (i < 0) finish('from a log to a cast: no staff came of the carving')
    })

    // A staff like it lies in the first slot, and the carved one is in the hand, three slots on: the first that fits would be the wrong one.
    var FIRST = 0, HAND = 3
    var glyphed = function (i) { return parts(inv().getItem(i)).indexOf('faetouched:l1') >= 0 }
    step(5, 'two staves', function () {
      put(8, 0, 'faetouched:cantrip_tracing_table')
      stand(8)
      inv().selected = HAND
      hold(STAFF)
      var free = 9                                                // what lay in the first slot goes into the bag
      while (!inv().getItem(free).isEmpty()) free++
      inv().setItem(free, inv().getItem(FIRST))
      inv().setItem(FIRST, inv().getItem(HAND).copy())
      seen.staves = count(STAFF)
      touch(8, Direction.UP)
      use(8)
    })
    step(5, 'two staves', function () {
      var left = twItemId(inv().getItem(FIRST)), hand = twItemId(inv().getItem(HAND))
      t.row('two staves', seen.staves == 2 && left == STAFF && hand != STAFF && count(STAFF) == 1 ? 'pass' : 'fail', 'carried ' + seen.staves + ', then ' + count(STAFF) + '; in the first slot: ' + left + '; in the hand: ' + hand)
      t.row('on the table', laid() == 1 && said() == 'follow beside it' ? 'pass' : 'fail', 'seen above the table: ' + laid() + '; it says ' + said())
      seen.said = trace(8, 'trace', [[0.25, 0.25], [0.75, 0.5], [0.25, 0.75]])
    })
    step(5, 'the glyph', function () {
      var i = -1
      for (var k = 0; k < 36; k++) if (glyphed(k)) i = k
      var what = i < 0 ? 'no staff has it' : parts(inv().getItem(i))
      t.row('the glyph', count(STAFF) == 2 && i >= 0 && !glyphed(FIRST) && what.indexOf('faetouched:f1') >= 0 && blockAt(8) == 'faetouched:cantrip_tracing_table' && laid() == 0 && said() == 'traced beside it' ? 'pass' : 'fail', seen.said.slice(0, 80) + '; staves ' + count(STAFF) + '; the one in the first slot has it: ' + glyphed(FIRST) + '; seen above the table ' + laid() + '; it says ' + said() + '; ' + what.slice(0, 200))
      inv().setItem(FIRST, Item.of('minecraft:air'))               // one staff goes on from here
    })

    var knows = function () { return Items.CASTER.get(me.player).known().contains(twRl('faetouched:s1')) }
    step(5, 'the study', function () {
      put(11, 0, 'faetouched:cantrip_study')
      stand(11)
      seen.before = knows()
      emptyHand()
      touch(11, Direction.UP)
      seen.first = said()
      seen.said = trace(11, 'follow', [[0.25, 0.5], [0.75, 0.5]])
    })
    step(5, 'the study', function () {
      var learned = knows()
      seen.then = said()                                          // Cantrip says what was learned, so the pack's own word is gone
      delete SM_SAID[String(me.player.getStringUuid())]
      var again = touch(11, Direction.UP)
      var stands = recordAt(11).isPresent()
      if (stands) again += '; ' + trace(11, 'follow', [[0.25, 0.5], [0.75, 0.5]])
      t.row('the study', !seen.before && learned && !stands && seen.first == 'follow beside it' && seen.then == 'nothing' && said() == 'nothing' ? 'pass' : 'fail', 'S1 known before: ' + seen.before + ', after: ' + learned + '; it says ' + seen.first + ', then ' + seen.then + ', the second time ' + said() + ' (begun: ' + stands + '); ' + seen.said.slice(0, 60) + '; again: ' + again.slice(0, 160))
    })

    // The blocks' parts pressed as Helve hands a player's presses on.
    var RAW = 'faetouched:cantrip_raw_j1', GEM = 'faetouched:cantrip_gem_j1'
    var press = function (what, kind, x, owner, part, held) {
      if (!cpPress(me.player, kind, pos(x), owner, part, held)) throw new Error(what + ' is refused')
    }
    var hands = function (x) { return lab.getBlockEntity(pos(x)).hands() }
    step(5, 'the workshop', function () {
      put(12, 0, 'faetouched:cantrip_cutting_block')
      put(13, 0, 'faetouched:cantrip_staff_stand')
      put(14, 0, 'faetouched:cantrip_attuning_stone')
      stand(13)
      server.runCommandSilent('give ' + name + ' ' + RAW)
    })
    step(5, 'the workshop', function () {
      hold(RAW)
      press('the raw gem', 'cantrip:cutting_block', 12, hands(12), 'raw')
    })
    // The marks round the raw gem are this player's own, and come once it lies there.
    step(10, 'the workshop', function () {
      var marks = lab.getBlockEntity(pos(12)).arc(me.player).orElse(null)
      if (marks == null) throw new Error('no marks round the raw gem for this player')
      press('the cut', 'cantrip:cutting_block', 12, marks, String(marks.part(twRl('faetouched:s1')).orElse('no mark of S1')), true)
      emptyHand()
      press('the cut gem', 'cantrip:cutting_block', 12, hands(12), 'tray')
      hold(STAFF)
      press('the staff, set down', 'cantrip:staff_stand', 13, hands(13), 'shaft')
      hold(GEM)
      press('face 1', 'cantrip:staff_stand', 13, hands(13), 'face_0')
      emptyHand()
      press('the staff, taken up', 'cantrip:staff_stand', 13, hands(13), 'shaft')
      hold(STAFF)
      var before = Items.CASTER.get(me.player).staff().isPresent()
      press('the stone', 'cantrip:attuning_stone', 14, hands(14), 'stone', true)
      var now = String(StandIn.spells(inv().getItem(bag(STAFF)))), own = Items.CASTER.get(me.player).staff().isPresent()
      t.row('the workshop', now.split(',')[0] == 's1' && count(RAW) == 0 && count(GEM) == 0 && !before && own ? 'pass' : 'fail',
        'the staff then holds ' + now + '; gems left in the bag ' + (count(RAW) + count(GEM)) + '; a staff was the player\'s own before: ' + before + ', after: ' + own)
      run('summon minecraft:cow ' + (X + 14.5) + ' ' + Y + ' ' + (Z + 11.5) + ' {NoAI:1b,Tags:["c3"]}')
    })
    step(20, 'the cast', function () {
      me.aim(X + 14.5, Y + 0.7, Z + 11.5)
      seen.cast = me.press(1)
    })
    step(20, 'the cast', function () {
      var hurt = 0, cows = 0
      lab.getAllEntities().forEach(function (e) {
        if (!e.getTags().contains('c3')) return
        cows++
        hurt = Number(e.getMaxHealth()) - Number(e.getHealth())
      })
      t.row('the cast', seen.cast == 'CAST' && (cows == 0 || hurt > 0) ? 'pass' : 'fail', 'face 1 answered ' + seen.cast + '; the cow lost ' + (cows == 0 ? 'all its health' : hurt))
      finish('from a log to a cast in survival, by a stand-in')
    })
  }
}
