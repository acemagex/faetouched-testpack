// Cantrip 0.5.0's play stop, worked by a stand-in player through the station he will use (B-220; the station and what is given with
// it are /cantrip test station in test_world/cantrip_pens.js).
//   the station        the command puts both ready staves in it, gives the raw gems, curios and spellbook, and teaches all cuts but S6
//   cut and set        a raw gem cut into S7 by the screen's own slots, set on a face in place of another, the staff taken up again
//   held               S7 wound up and cast; then a stint's own session ends one, and refuses one
//   curios             O1 and R1 put on in the pack's own slots: both halves count; taken off, neither does
//   feet               O2 worn on the feet, a slot the pack defines itself since Curios has none
// Needs -Dcantrip.standin=true, as C1. The runner starts every test at once and both use the pens, so this one waits until C1 has
// left them.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['C2'] = {
  id: 'C2',
  title: 'Cantrip 0.5.0: the station, held spells and curios',
  from: 'systems suite, Cantrip 0.5.0 (B-220)',
  timeout: 20 * 150,
  expect: 60,
  run: function (t) {
    var Cantrip, StandIn, Stations, Request, Act, Click, Heddle, Begin, Items
    try {
      Cantrip = Java.loadClass('dev.acemagex.cantrip.Cantrip')
      StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
      Stations = Java.loadClass('dev.acemagex.cantrip.station.Stations')
      Request = Java.loadClass('dev.acemagex.cantrip.station.StationRequest')
      Act = Java.loadClass('dev.acemagex.cantrip.station.StationRequest$Act')
      Items = Java.loadClass('dev.acemagex.cantrip.staff.CantripItems')
      Click = Java.loadClass('net.minecraft.world.inventory.ClickType')
      Heddle = Java.loadClass('dev.acemagex.heddle.api.HeddleApi')
      Begin = Java.loadClass('dev.acemagex.heddle.api.BeginRequest')
    } catch (err) { t.done('skipped', 'Cantrip 0.5.0 is not there: ' + err); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dcantrip.standin=true'); return }
    var Opt = Java.loadClass('java.util.Optional')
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
          finish('Cantrip 0.5.0: stopped at ' + what)
        }
      })
    }
    var beat = function () {
      if (!ticking) return
      try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
      t.after(1, beat)
    }
    var pos = new (Java.loadClass('net.minecraft.core.BlockPos'))(CP_X + 20, CP_Y + 3, CP_Z - 4)
    var station = function () { return lab.getBlockEntity(pos).stacks() }
    // Read in Java: on Java 25 Rhino cannot read the item holders (Items.STAFF, Items.CUT_GEM), and the throw passes any catch.
    var spells = function (stack) { return String(StandIn.spells(stack)) }
    var bag = function (id) {
      var inv = me.player.getInventory()
      for (var i = 0; i < 36; i++) if (twItemId(inv.getItem(i)) == id) return i
      return -1
    }
    // A slot of the bag as the menu numbers it: the three rows first, then the hotbar.
    var place = function (i) { return Number(Stations.SLOT_INVENTORY) + (i < 9 ? 27 + i : i - 9) }
    var spent = function (s) { return Number(Cantrip.staves().of(me.player.getUuid()).state(twRl(s)).spent()) }
    var seen = {}

    var go = function () {
    try { me = StandIn.join(lab, name, CP_X + 17.5, 80, CP_Z) } catch (err) { t.row('a stand-in', 'error', String(err)); t.fromRows('Cantrip 0.5.0: no stand-in'); return }
    beat()
    // Not silently: what the command says when it stops is in the log then.
    step(5, 'the station', function () { server.runCommand('execute as ' + name + ' at @s run cantrip test station') })
    step(40, 'the station', function () {
      var known = Items.CASTER.get(me.player).known()
      var missing = ['faetouched:cantrip_raw_j1', 'faetouched:cantrip_raw_j5', 'faetouched:cantrip_spellbook', 'faetouched:cantrip_o1', 'faetouched:cantrip_o3', 'faetouched:cantrip_r1', 'faetouched:cantrip_r4'].filter(function (x) { return bag(x) < 0 })
      var staves = spells(station().getItem(0)) + ' and ' + spells(station().getItem(1))
      t.row('the station', staves == 's1,s2,s3,s4 and s1,s2,s3,s5' && missing.length == 0 && known.size() == 8 && !known.contains(twRl('faetouched:s6')) ? 'pass' : 'fail',
        'staves ' + staves + '; not given: ' + (missing.join(', ') || 'nothing') + '; cuts known ' + known.size() + ' (wanted 8, all but S6)')
    })
    step(5, 'cut and set', function () {
      Java.loadClass('com.lowdragmc.lowdraglib2.gui.factory.BlockUIMenuType').openUI(me.player, pos)
      var menu = me.player.containerMenu
      menu.clicked(place(bag('faetouched:cantrip_raw_j1')), 0, Click.QUICK_MOVE, me.player)
      Stations.request(me.player, new Request(menu.containerId, Act.CHOOSE, Opt.of(twRl('faetouched:s7'))))
      menu.clicked(Number(Stations.SLOT_CUT), 0, Click.PICKUP, me.player)
      menu.clicked(Number(Stations.SLOT_FACES) + 1, 0, Click.PICKUP, me.player)                   // S7 on face 2, S2 in the hand
      var left = Number(station().getItem(2).getCount())
      var now = spells(station().getItem(0))
      menu.clicked(place(35), 0, Click.PICKUP, me.player)                                         // S2 into the bag
      menu.clicked(Number(Stations.SLOT_BENCH), 0, Click.QUICK_MOVE, me.player)
      me.player.closeMenu()
      var staff = bag('faetouched:cantrip_staff')
      t.row('cut and set', now == 's1,s7,s3,s4' && left == 7 && staff >= 0 ? 'pass' : 'fail', 'the staff then holds ' + now + '; raw gems left ' + left + ' of 8; the staff taken up: ' + (staff >= 0))
      var inv = me.player.getInventory()
      var stack = inv.getItem(staff)
      inv.setItem(staff, inv.getItem(inv.selected))
      inv.setItem(inv.selected, stack)
      me.aim(CP_X + 23, CP_Y + 3, CP_Z - 2)                                                       // the lane's floor, for a burst that needs ground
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
      finish('Cantrip 0.5.0: the play stop, by a stand-in')
    })
    }
    var wait = function () { if (cpState(server).contains('on')) t.after(20, wait); else go() }
    t.after(40, wait)                                             // C1 has put them up by then, if it runs
  }
}
