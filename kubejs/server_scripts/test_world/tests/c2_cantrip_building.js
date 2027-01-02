// The staff workshop's play stop, worked by a stand-in player at the blocks a player uses (B-220; the blocks and what is given with them
// are /cantrip test workshop in test_world/cantrip_pens.js).
//   the workshop       the command puts a ready staff on each stand, gives the raw gems, curios and spellbook, and teaches all cuts but S6
//   an old station     one placed under its old name, with a staff and raw gems in it, is a staff stand that holds both
//   cut and set        a raw gem cut into S7 on the cutting block, set on a face in place of another, the staff taken up again
//   held               S7 wound up and cast; then a stint's own session ends one, and refuses one
//   curios             O1 and R1 put on in the pack's own slots: both halves count; taken off, neither does
//   feet               O2 worn on the feet, a slot the pack defines itself since Curios has none
// Needs -Dcantrip.standin=true, as C1. The runner starts every test at once and both use the pens, so this one waits until C1 has
// left them.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['C2'] = {
  id: 'C2',
  title: 'Cantrip: the staff workshop, held spells and curios',
  from: 'systems suite, Cantrip 0.5.0 (B-220) and 0.27.0',
  timeout: 20 * 150,
  expect: 60,
  run: function (t) {
    var Cantrip, StandIn, Heddle, Begin, Items
    try {
      Cantrip = Java.loadClass('dev.acemagex.cantrip.Cantrip')
      StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
      Items = Java.loadClass('dev.acemagex.cantrip.staff.CantripItems')
      Heddle = Java.loadClass('dev.acemagex.heddle.api.HeddleApi')
      Begin = Java.loadClass('dev.acemagex.heddle.api.BeginRequest')
    } catch (err) { t.done('skipped', 'Cantrip is not there: ' + err); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dcantrip.standin=true'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var lab = twLevel(server, CP_LAB)
    var me = null
    var ticking = true
    var name = 'c2_player'
    var asMe = function (c) { server.runCommandSilent('execute as ' + name + ' at @s run ' + c) }
    var finish = function (note) {
      ticking = false
      try { asMe('cantrip test pens clear') } catch (err) { t.log('clear: ' + err) }
      try { me.leave() } catch (err) { t.log('leave: ' + err) }
      t.fromRows(note)
    }
    var at = 0                                                    // each step comes so many ticks after the last
    var step = function (after, what, fn) {
      at += after
      t.after(at, function () {
        if (!ticking) return
        try { fn() } catch (err) {
          t.row(what, 'error', String(err))
          finish('the staff workshop: stopped at ' + what)
        }
      })
    }
    var beat = function () {
      if (!ticking) return
      try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
      t.after(1, beat)
    }
    // Where the command sets them: your stand, the cutting block, the other stand. And a place beside them for the old station.
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var MINE = new BlockPos(CP_X + 8, CP_Y + 3, CP_Z - 4), CUTTING = new BlockPos(CP_X + 10, CP_Y + 3, CP_Z - 4)
    var OTHER = new BlockPos(CP_X + 12, CP_Y + 3, CP_Z - 4), OLD = new BlockPos(CP_X + 20, CP_Y + 3, CP_Z - 4)
    var block = function (pos) { return lab.getBlockEntity(pos) }
    // Read in Java: on Java 25 Rhino cannot read the item holders (Items.STAFF, Items.CUT_GEM), and the throw passes any catch.
    var spells = function (stack) { return String(StandIn.spells(stack)) }
    var bag = function (id) {
      var inv = me.player.getInventory()
      for (var i = 0; i < 36; i++) if (twItemId(inv.getItem(i)) == id) return i
      return -1
    }
    var hold = function (id) {
      var inv = me.player.getInventory(), i = bag(id)
      if (i < 0) throw new Error('no ' + id + ' to hold')
      var stack = inv.getItem(i)
      inv.setItem(i, inv.getItem(inv.selected))
      inv.setItem(inv.selected, stack)
    }
    var emptyHand = function () {
      var inv = me.player.getInventory()
      if (inv.getItem(inv.selected).isEmpty()) return
      for (var i = 9; i < 36; i++) {
        if (!inv.getItem(i).isEmpty()) continue
        inv.setItem(i, inv.getItem(inv.selected))
        inv.setItem(inv.selected, Item.of('minecraft:air'))
        return
      }
      throw new Error('no room in the bag')
    }
    var press = function (what, kind, pos, owner, part, held) {
      if (!cpPress(me.player, kind, pos, owner, part, held)) throw new Error(what + ' is refused')
    }
    var spent = function (s) { return Number(Cantrip.staves().of(me.player.getUuid()).state(twRl(s)).spent()) }
    var seen = {}

    var go = function () {
    try { me = StandIn.join(lab, name, CP_X + 17.5, 80, CP_Z) } catch (err) { t.row('a stand-in', 'error', String(err)); t.fromRows('the staff workshop: no stand-in'); return }
    beat()
    // Not silently: what the command says when it stops is in the log then.
    step(5, 'the workshop', function () { server.runCommand('execute as ' + name + ' at @s run cantrip test workshop') })
    step(50, 'the workshop', function () {
      var known = Items.CASTER.get(me.player).known()
      var missing = ['faetouched:cantrip_raw_j2', 'faetouched:cantrip_raw_j5', 'faetouched:cantrip_spellbook', 'faetouched:cantrip_o1', 'faetouched:cantrip_o3', 'faetouched:cantrip_r1', 'faetouched:cantrip_r4'].filter(function (x) { return bag(x) < 0 })
      var staves = spells(block(MINE).staff()) + ' and ' + spells(block(OTHER).staff())
      var raw = Number(block(CUTTING).raw().getCount())
      t.row('the workshop', staves == 's1,s2,s3,s4 and s1,s2,s3,s5' && raw == 8 && missing.length == 0 && known.size() == 8 && !known.contains(twRl('faetouched:s6')) ? 'pass' : 'fail',
        'staves ' + staves + '; raw gems on the cutting block ' + raw + ' (wanted 8); not given: ' + (missing.join(', ') || 'nothing') + '; cuts known ' + known.size() + ' (wanted 8, all but S6)')
      // As a command or a structure of an older world would set it, its contents written as the old block wrote them.
      twCmd(server, CP_LAB, 'setblock ' + OLD.getX() + ' ' + OLD.getY() + ' ' + OLD.getZ() + ' faetouched:cantrip_workstation{Items:[{Slot:0b,id:"faetouched:cantrip_staff",count:1},{Slot:2b,id:"faetouched:cantrip_raw_j1",count:5}]}')
    })
    step(5, 'an old station', function () {
      var is = twBlockId(lab.getBlockState(OLD)), item = String(TwRegistries.ITEM.getKey(TwRegistries.ITEM.get(twRl('faetouched:cantrip_workstation'))))
      var stand = is == 'faetouched:cantrip_staff_stand' ? block(OLD) : null
      var on = stand == null ? 'nothing' : twItemId(stand.staff())
      var left = stand == null ? null : stand.remains()
      var foot = left == null || left.size() != 1 ? 'not one stack' : twItemId(left.get(0)) + ' x' + Number(left.get(0).getCount())
      t.row('an old station', on == 'faetouched:cantrip_staff' && foot == 'faetouched:cantrip_raw_j1 x5' && item == 'faetouched:cantrip_staff_stand' ? 'pass' : 'fail',
        'placed, it is ' + is + '; on it ' + on + '; at its foot ' + foot + '; its item is ' + item)
      twCmd(server, CP_LAB, 'setblock ' + OLD.getX() + ' ' + OLD.getY() + ' ' + OLD.getZ() + ' minecraft:air')
      twCmd(server, CP_LAB, 'kill @e[type=minecraft:item,x=' + (OLD.getX() - 2) + ',y=' + (OLD.getY() - 1) + ',z=' + (OLD.getZ() - 2) + ',dx=4,dy=3,dz=4]')
    })
    step(5, 'cut and set', function () {
      var marks = block(CUTTING).arc(me.player).orElse(null)
      if (marks == null) throw new Error('no marks round the raw gem for this player')
      press('the cut', 'cantrip:cutting_block', CUTTING, marks, String(marks.part(twRl('faetouched:s7')).orElse('no mark of S7')), true)
      var left = Number(block(CUTTING).raw().getCount())
      emptyHand()
      press('the cut gem', 'cantrip:cutting_block', CUTTING, block(CUTTING).hands(), 'tray')
      hold('faetouched:cantrip_gem_j1')
      press('face 2', 'cantrip:staff_stand', MINE, block(MINE).hands(), 'face_1')                 // S7 on it, S2 in the hand
      var now = spells(block(MINE).staff()), back = bag('faetouched:cantrip_gem_j1') < 0
      emptyHand()
      press('the staff', 'cantrip:staff_stand', MINE, block(MINE).hands(), 'shaft')
      var staff = bag('faetouched:cantrip_staff')
      t.row('cut and set', now == 's1,s7,s3,s4' && left == 7 && back && staff >= 0 && block(MINE).staff().isEmpty() ? 'pass' : 'fail',
        'the staff then holds ' + now + '; raw gems left ' + left + ' of 8; the gem left the hand: ' + back + '; the staff taken up: ' + (staff >= 0))
      hold('faetouched:cantrip_staff')
      me.aim(CP_X + 13, CP_Y + 3, CP_Z - 2)                                                       // the lane's floor, for a burst that needs ground
    })
    step(15, 'held', function () { seen.begun = me.press(2); seen.before = spent('faetouched:s7') })
    step(34, 'held', function () { seen.after = spent('faetouched:s7') })
    step(60, 'held', function () {
      seen.again = me.press(2)
      seen.session = String(Heddle.activities().begin(me.player, Begin.of(twRl('stint:session'), 'c2'))).indexOf('Started') >= 0
    })
    step(3, 'held', function () {
      var list = Heddle.activities().list(me.player)
      // The kind's own name, from the mod: no registry holds it, so the ID check could not confirm it written out here.
      var held = String(Java.loadClass('dev.acemagex.cantrip.cast.Casting').CHANNEL)
      var kinds = []
      for (var i = 0; i < list.size(); i++) kinds.push(String(list.get(i).kind()))
      seen.during = me.press(2)
      var session = Heddle.activities().get(me.player, twRl('stint:session'), 'c2')
      if (session.isPresent()) session.get().end()
      t.row('held', seen.begun == 'CHANNEL' && seen.before == 0 && seen.after == 1 && seen.again == 'CHANNEL' && seen.session && kinds.indexOf(held) < 0 && seen.during == 'CLAIMED' ? 'pass' : 'fail',
        'S7 answered ' + seen.begun + ', spent ' + seen.before + ' then ' + seen.after + '; again ' + seen.again + '; a stint\'s session began ' + seen.session + ', then running: ' + kinds.join(', ') + '; a press during it ' + seen.during)
      server.runCommandSilent('curios replace hands 0 ' + name + ' with faetouched:cantrip_o1')
      server.runCommandSilent('curios replace necklace 0 ' + name + ' with faetouched:cantrip_r1')
    })
    step(5, 'curios', function () {
      var w = Cantrip.staves().wornBy(me.player.getUuid())
      seen.on = String(w.sources()) + String(w.results())
      server.runCommandSilent('curios replace hands 0 ' + name + ' with minecraft:air')
      server.runCommandSilent('curios replace necklace 0 ' + name + ' with minecraft:air')
    })
    step(5, 'curios', function () {
      var off = Cantrip.staves().wornBy(me.player.getUuid())
      t.row('curios', seen.on == '[faetouched:o1][faetouched:r1]' && off.isEmpty() ? 'pass' : 'fail', 'on: ' + seen.on + '; taken off, nothing left: ' + off.isEmpty())
      // Feet is a slot the pack defines itself (Curios has none): O2 is worn there.
      server.runCommandSilent('curios replace feet 0 ' + name + ' with faetouched:cantrip_o2')
    })
    step(5, 'feet', function () {
      var worn = String(Cantrip.staves().wornBy(me.player.getUuid()).sources())
      server.runCommandSilent('curios replace feet 0 ' + name + ' with minecraft:air')
      t.row('feet', worn.indexOf('faetouched:o2') >= 0 ? 'pass' : 'fail', 'O2 on the feet: ' + worn)
      finish('the staff workshop\'s play stop, by a stand-in')
    })
    }
    var wait = function () { if (cpState(server).contains('on')) t.after(20, wait); else go() }
    t.after(40, wait)                                             // C1 has put them up by then, if it runs
  }
}
