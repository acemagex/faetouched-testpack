// From a standing tree to a staff that casts, in survival (issue 125): the whole way in one go, by a stand-in player. C3 works the
// steps in between with their refusals and calls Stint itself; here each step is what a player's client sends, so a step that no
// longer reaches the next one ends the run there.
//   begun              a sneaking right-click with an axe on the foot of a grown oak begins the felling (Pollard)
//   the notch          both lines followed, on the side the tree leans to
//   the back cut       held on the other side and let go while the trunk creaks
//   the fall           the tree comes down and leaves its log
//   the wood           the log struck with the axe until it gives its wood, and that picked up
//   made               a crafting table made of it, set down and opened, and everything else made there
//   stripped           a log set down, and the axe used on it
//   the stave          the carving tool used on that
//   carved             every chip around the stave taken, walking round it: a staff of oak with the frame F1
//   the glyph          the staff given to the tracing table and the line followed
//   the study          its line followed: S1 is known
//   the gem            the raw gem laid on the cutting block, and the mark of S1 held
//   set                the staff put on the stand, the gem set on its first face, the staff taken up
//   one's own          the staff held to the attuning stone
//   the cast           face 1 pressed at a cow, which it hurts, the player still in survival
// What the player has at the start is given by /function faetouched:try/tree_to_staff, which the author plays the same way with: what
// digging, hunting, a furnace and a first axe bring, and nothing of wood. The land, the tree and the cow are set there. Walking is a
// jump to the place.
//
// How a client's part is played: a click on a block goes to the game's own handling of it, and one that nothing used is reported to
// Heddle, as its client does. Strokes, held buttons and presses on the workshop's parts are the mods' own messages, handed to the
// player's connection, so the server checks their order, reach and pace. Crafting is clicks in the open menu.
// Needs -Dcantrip.standin=true, as C1. In the lab, 512 blocks past the pens.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['C4'] = {
  id: 'C4',
  title: 'Cantrip: from a standing tree to a staff that casts, in survival',
  from: 'systems suite, issue 125',
  timeout: 20 * 300,
  expect: 90,
  cleanup: function (t) { if (t.leaveAll) t.leaveAll() },
  run: function (t) {
    var missing = ['cantrip', 'stint', 'heddle', 'helve', 'pollard', 'dynamictrees'].filter(function (m) { return !Platform.isLoaded(m) })
    if (missing.length > 0 || !Item.exists('faetouched:cantrip_staff_stand')) { t.done('skipped', 'not here: ' + (missing.join(', ') || 'the staff workshop')); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dcantrip.standin=true'); return }

    var StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
    var Items = Java.loadClass('dev.acemagex.cantrip.staff.CantripItems')
    var Workpiece = Java.loadClass('dev.acemagex.stint.work.Workpiece')
    var Patterns = Java.loadClass('dev.acemagex.stint.pattern.Patterns')
    var Carving = Java.loadClass('dev.acemagex.stint.step.Carving')
    var Stint = Java.loadClass('dev.acemagex.stint.api.StintApi')
    var Trunk = Java.loadClass('dev.acemagex.pollard.tree.Trunk')
    var Lean = Java.loadClass('dev.acemagex.pollard.rules.Lean')
    var FelledLog = Java.loadClass('dev.acemagex.pollard.log.FelledLog')
    var Face = Java.loadClass('dev.acemagex.heddle.api.Anchor$Face')
    var CellChip = Java.loadClass('dev.acemagex.heddle.api.CellChip')
    var PickSample = Java.loadClass('dev.acemagex.heddle.api.PickSample')
    var PickReport = Java.loadClass('dev.acemagex.heddle.api.PickReport')
    var Phase = Java.loadClass('dev.acemagex.heddle.api.PickPhase')
    var Button = Java.loadClass('dev.acemagex.heddle.api.PickButton')
    var Pick = Java.loadClass('dev.acemagex.heddle.scene.ScenePayloads$Pick')
    var UnusedUse = Java.loadClass('dev.acemagex.heddle.input.UnusedUsePayload')
    var UsedOn = Java.loadClass('dev.acemagex.heddle.input.UnusedUsePayload$Kind')
    var SurfaceId = Java.loadClass('dev.acemagex.helve.api.SurfaceId')
    var Show = Java.loadClass('dev.acemagex.helve.surface.SurfaceMessages$Show')
    var Gone = Java.loadClass('dev.acemagex.helve.surface.SurfaceMessages$Gone')
    var PressPart = Java.loadClass('dev.acemagex.helve.surface.SurfaceMessages$PressPart')
    var EndPress = Java.loadClass('dev.acemagex.helve.surface.SurfaceMessages$EndPress')
    var ToServer = Java.loadClass('net.minecraft.network.protocol.common.ServerboundCustomPayloadPacket')
    var ToClient = Java.loadClass('net.minecraft.network.protocol.common.ClientboundCustomPayloadPacket')
    var ChunksSent = Java.loadClass('net.minecraft.network.protocol.game.ClientboundChunkBatchFinishedPacket')
    var ChunksCame = Java.loadClass('net.minecraft.network.protocol.game.ServerboundChunkBatchReceivedPacket')
    var Interact = Java.loadClass('net.minecraft.network.protocol.game.ServerboundInteractPacket')
    var ItemEntity = Java.loadClass('net.minecraft.world.entity.item.ItemEntity')
    var Click = Java.loadClass('net.minecraft.world.inventory.ClickType')
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
    var HitResult = Java.loadClass('net.minecraft.world.phys.BlockHitResult')
    var Hand = Java.loadClass('net.minecraft.world.InteractionHand')
    var Opt = Java.loadClass('java.util.Optional')
    var ArrayList = Java.loadClass('java.util.ArrayList')
    var None = Java.loadClass('java.util.Map').of()
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var lab = twLevel(server, CP_LAB)

    var NAME = 'c4_player'
    var X = 0, Y = CP_Y, Z = CP_Z + 512                           // Y is the level one stands on
    // The oak Pollard's own rows grow, about eleven logs of it, by the code Dynamic Trees writes a tree's shape with.
    var OAK = 'JOJOOOJx+XfbPyy9xPvj+b0np9uZ9p+beePz98MP0yOJXU8xOPnkj9WJvWWJXWXvtv'
    var AXE = 'minecraft:iron_axe', LOG = 'minecraft:oak_log', STAFF = 'faetouched:cantrip_staff', TOOL = 'faetouched:cantrip_carving_tool'
    var RAW = 'faetouched:cantrip_raw_j1', GEM = 'faetouched:cantrip_gem_j1', S1 = 'faetouched:s1'
    var me = null, p = null, channel = null
    var ticking = true
    var seen = {}
    var run = function (c) { twCmd(server, CP_LAB, c) }
    var box = function (what, from, to) { run('fill ' + (X - 24) + ' ' + from + ' ' + Z + ' ' + (X + 39) + ' ' + to + ' ' + (Z + 31) + ' ' + what) }
    var sweep = function (kind) { run('kill @e[type=' + kind + ',x=' + (X - 32) + ',y=' + (Y - 4) + ',z=' + (Z - 8) + ',dx=79,dy=40,dz=47]') }
    var left = false
    t.leaveAll = function () {
      if (left) return
      left = true
      ticking = false
      try { if (me != null) me.leave() } catch (err) { t.log('leave: ' + err) }
      box('minecraft:air', Y, Y + 15)
      box('minecraft:air', Y + 16, Y + 31)
      box('minecraft:stone', Y - 1, Y - 1)
      ;['minecraft:cow', 'minecraft:item', 'minecraft:item_display', 'pollard:felled_log'].forEach(sweep)
      run('forceload remove ' + (X - 32) + ' ' + Z + ' ' + (X + 47) + ' ' + (Z + 31))
    }

    // ---- the order of things ------------------------------------------------------------------------------------------------

    // Each step comes once the one before it is done, and the first that fails is the last.
    var plan = []
    var stop = function (what) {
      ticking = false
      t.fromRows('from a standing tree to a cast: stopped at ' + what)
    }
    var tried = function (what, fn) {
      try { return fn() } catch (err) {
        t.row(what, 'error', String(err))
        stop(what)
        return null
      }
    }
    var next = function () {
      if (!ticking || plan.length == 0) return
      var s = plan.shift()
      var look = function (ticks) {
        if (!ticking) return
        var done = tried(s.what, s.fn)
        if (!ticking) return
        if (s.most == 0 || done === true) { t.after(1, next); return }
        if (ticks <= 0) {
          t.row(s.what, 'fail', 'waited ' + s.most + ' ticks in vain for ' + s.of)
          stop(s.what)
          return
        }
        t.after(1, function () { look(ticks - 1) })
      }
      t.after(s.after, function () { look(s.most) })
    }
    var step = function (after, what, fn) { plan.push({ after: after, what: what, most: 0, fn: fn }) }
    // Asked every tick until it says true.
    var until = function (most, what, of, fn) { plan.push({ after: 1, what: what, most: most, of: of, fn: fn }) }
    var row = function (what, good, note) {
      t.row(what, good ? 'pass' : 'fail', note)
      if (!good) stop(what)
    }

    // ---- the player's client ------------------------------------------------------------------------------------------------

    var send = function (message) { p.connection.handleCustomPayload(new ToServer(message)) }
    // The workshop's parts as this client was last told of them: a place, then the kind of surface, then each part's revision.
    var shown = {}
    var place = function (pos) { return pos.getX() + ',' + pos.getY() + ',' + pos.getZ() }
    var hear = function () {
      for (var m = channel.readOutbound(); m != null; m = channel.readOutbound()) {
        if (m instanceof ChunksSent) p.connection.handleChunkBatchReceived(new ChunksCame(16))
        if (!(m instanceof ToClient)) continue
        var told = m.payload()
        if (!(told instanceof Show) && !(told instanceof Gone)) continue
        var there = place(told.id().pos()), kind = String(told.id().kind())
        if (shown[there] == null) shown[there] = {}
        delete shown[there][kind]
        if (told instanceof Gone) continue
        var parts = {}
        told.parts().forEach(function (one) { parts[String(one.part().key())] = Number(one.revision()) })
        shown[there][kind] = parts
      }
    }
    var beat = function () {
      if (!ticking) return
      try {
        me.tick()
        hear()
      } catch (err) { t.log('a tick of the stand-in: ' + err) }
      t.after(1, beat)
    }
    var walk = function (x, z) {
      p.setPositionAndRotation(x, Y, z, 0, 0)
      lab.getChunkSource().move(p)
    }

    // ---- the bag -------------------------------------------------------------------------------------------------------------

    var inv = function () { return p.getInventory() }
    var bag = function (id) {
      for (var i = 0; i < 36; i++) if (twItemId(inv().getItem(i)) == id) return i
      return -1
    }
    var count = function (id) {
      var n = 0
      for (var i = 0; i < 36; i++) if (twItemId(inv().getItem(i)) == id) n += Number(inv().getItem(i).getCount())
      return n
    }
    var click = function (slot, button, kind) { p.containerMenu.clicked(slot, button, kind, p) }
    // Into the hand by the hotbar's number key over its slot.
    var hold = function (id) {
      var i = bag(id)
      if (i < 0) throw new Error('no ' + id + ' to hold')
      if (i < 9) inv().selected = i
      else click(i, Number(inv().selected), Click.SWAP)
    }
    var emptyHand = function () {
      for (var i = 0; i < 9; i++) if (inv().getItem(i).isEmpty()) { inv().selected = i; return }
      throw new Error('no empty hand')
    }
    // A staff's parts, as its component writes itself: a script cannot read Cantrip's holders (B-220).
    var parts = function (id) { return bag(id) < 0 ? 'none' : String(inv().getItem(bag(id)).getComponentsPatch()) }
    // One thing made in the open menu, a grid `wide` across: one of each into its place, then the result into the bag.
    var make = function (id, wide, grid) {
      var slotOf = function (i) { return wide == 2 ? (i < 9 ? 36 + i : i) : (i < 9 ? 37 + i : i + 1) }
      for (var g = 0; g < grid.length; g++) {
        if (grid[g] == null) continue
        var from = bag(grid[g])
        if (from < 0) throw new Error('no ' + grid[g] + ' for ' + id)
        click(slotOf(from), 0, Click.PICKUP)
        click(1 + g, 1, Click.PICKUP)
        click(slotOf(from), 0, Click.PICKUP)
      }
      var comes = twItemId(p.containerMenu.getSlot(0).getItem())
      if (comes != id) throw new Error('that makes ' + comes + ', not ' + id)
      click(0, 0, Click.QUICK_MOVE)
    }

    // ---- clicks, strokes and presses ------------------------------------------------------------------------------------------

    // A right-click on a block. `alone`: the pack's script answers it on the server alone, so the client sees no use for it.
    var use = function (pos, face, at, alone) {
      me.aim(at.x(), at.y(), at.z())
      if (!p.canInteractWithBlock(pos, 1)) throw new Error('out of reach: ' + pos)
      var hit = new HitResult(at, face, pos, false)
      var hands = [Hand.MAIN_HAND, Hand.OFF_HAND]
      for (var h = 0; h < 2; h++) {
        var stack = p.getItemInHand(hands[h])
        var said = String(p.gameMode.useItemOn(p, lab, stack, hands[h], hit))
        if (said == 'PASS' && !stack.isEmpty()) said = String(p.gameMode.useItem(p, lab, stack, hands[h]))
        if (said != 'PASS' && !alone) return said
      }
      send(new UnusedUse(UsedOn.BLOCK, pos, face, at, -1, Number(inv().selected), false, None))
      return 'reported'
    }
    var middle = function (pos, up) { return new Vec3(pos.getX() + 0.5, pos.getY() + up, pos.getZ() + 0.5) }
    var stroke = 0
    var held = null
    var pick = function (phase, samples) {
      var list = new ArrayList()
      samples.forEach(function (s) { list.add(s) })
      send(new Pick(new PickReport(twRl(held.scene), held.target, held.volume, held.button, phase, held.stroke, list)))
    }
    var since = function () { return Math.max(0, Date.now() - held.from) }
    var sampleOn = function (at, face, part) { return function (millis) { return new PickSample(Opt.of(at), face, part, millis) } }
    var down = function (scene, target, volume, button, sample) {
      held = { scene: scene, target: target, volume: volume, button: button, stroke: ++stroke, from: Date.now() }
      pick(Phase.PRESS, [sample(0)])
    }
    var up = function (sample) {
      pick(Phase.RELEASE, [sample(since())])
      held = null
    }
    // One held stroke along a line, eight points of it a tick. `begin` answers { target, volume, samples: [function (millis)] }.
    var drag = function (what, begin) {
      var line = null, i = 0
      until(200, what, 'the end of a stroke', function () {
        if (line == null) {
          line = begin()
          down('stint:trace', line.target, line.volume, Button.USE, line.samples[0])
          return false
        }
        var now = since()
        if (i < line.samples.length) pick(Phase.SAMPLES, line.samples.slice(i, i + 8).map(function (s) { return s(now) }))
        i += 8
        if (i < line.samples.length) return false
        up(line.samples[line.samples.length - 1])
        return true
      })
    }
    var press = function (kind, pos, part) {
      var here = (shown[place(pos)] || {})[kind]
      if (here == null || here[part] == null) throw new Error('the client was never shown ' + part + ' of ' + kind + '; there it knows ' + JSON.stringify(shown[place(pos)] || {}))
      send(new PressPart(new SurfaceId(twRl(kind), pos), part, here[part]))
    }
    var letGo = function () { send(new EndPress()) }
    var recordAt = function (pos) { return Stint.records(server).at(lab.getDimensionKey(), pos) }

    // ---- where things stand ---------------------------------------------------------------------------------------------------

    var TABLE = 0, STAVE = 1, TRACING = 2, STUDY = 3, CUTTING = 4, STAND = 5, STONE = 6
    var spot = function (n) { return new BlockPos(X + 4 + 4 * n, Y, Z + 8) }
    var before = function (n) { walk(X + 4.5 + 4 * n, Z + 10.5) }
    var setDown = function (n, id) {
      before(n)
      hold(id)
      var said = use(spot(n).below(), Direction.UP, middle(spot(n), 0))
      var stands = twBlockId(lab.getBlockState(spot(n)))
      if (stands != id) throw new Error(id + ' was not set down (' + said + '): there is ' + stands)
    }

    // ---- the land ---------------------------------------------------------------------------------------------------------------

    // A spot whose tree leans a little to the west, away from the workshop: a lean follows from the place alone.
    var base = null
    for (var x = X - 10; x <= X - 6 && base == null; x++) {
      for (var z = Z + 12; z <= Z + 22 && base == null; z++) {
        var leans = Lean.at(new BlockPos(x, Y, z))
        if (String(leans.toward()) == 'west' && Number(leans.degrees()) <= 2) base = new BlockPos(x, Y, z)
      }
    }
    if (base == null) { t.done('error', 'no spot whose tree leans west'); return }
    var tree = Java.loadClass('dev.acemagex.heddle.api.TargetIdentity').of(twRl('pollard:tree'), lab.getDimensionKey(), new (Java.loadClass('dev.acemagex.heddle.api.TargetId$AtBlock'))(base))
    run('forceload add ' + (X - 32) + ' ' + Z + ' ' + (X + 47) + ' ' + (Z + 31))
    step(40, 'the land', function () {
      box('minecraft:air', Y, Y + 15)
      box('minecraft:stone', Y - 1, Y - 1)
      run('setblock ' + base.getX() + ' ' + (Y - 1) + ' ' + base.getZ() + ' minecraft:dirt')
      run('dt settree ' + base.getX() + ' ' + (Y - 1) + ' ' + base.getZ() + ' dynamictrees:oak ' + OAK + ' 0 0')
      me = StandIn.join(lab, NAME, base.getX() - 2.5, Y, base.getZ() + 0.5)
      p = me.player
      channel = p.connection.getConnection().channel()
      inv().clearContent()
      server.runCommandSilent('execute as ' + NAME + ' run function faetouched:try/tree_to_staff')
      beat()
    })

    // ---- the tree ---------------------------------------------------------------------------------------------------------------

    // The trunk's thickness in pixels from its middle to its bark, as wide as it is drawn.
    var radius = function () { return Number(Trunk.at(lab, base).get().radius()) }
    var stateOf = function (id) {
      var rec = Stint.records(server).get(tree).orElse(null)
      var state = 'no such step'
      if (rec == null) return 'no work on the tree'
      rec.steps().forEach(function (s) { if (String(s.id()) == id) state = String(s.state()) })
      return state
    }
    step(20, 'begun', function () {
      if (!Trunk.at(lab, base).isPresent()) throw new Error('no oak was grown at ' + base + ': ' + twBlockId(lab.getBlockState(base)))
      walk(base.getX() - 2.5, base.getZ() + 0.5)
      hold(AXE)
      p.setShiftKeyDown(true)
      seen.said = use(base, Direction.WEST, new Vec3(base.getX() + 0.5 - radius() / 16, Y + 0.5, base.getZ() + 0.5))
    })
    step(2, 'begun', function () {
      p.setShiftKeyDown(false)
      row('begun', stateOf('notch') == 'PENDING', 'an oak, blocks thick: ' + radius() / 8 + '; the click was ' + seen.said + '; the notch is ' + stateOf('notch'))
    })

    // The notch's two cuts, seen by one who stands west of the trunk: right is south. The bark is a sheet of cells, 32 to a block,
    // that goes 0.2 blocks past the cuts on every side; the level cut is 0.375 blocks up, and the other comes down to it from 0.75.
    var cut = function (fromUp) {
      drag('the notch', function () {
        var half = radius() / 16
        var wide = Math.round((2 * half + 0.4) * 32), high = Math.round((0.375 + 0.4) * 32)
        var samples = [], n = Math.ceil(2 * half / 0.03)
        for (var i = 0; i <= n; i++) {
          var right = -half + 2 * half * i / n
          var over = fromUp + (0.375 - fromUp) * i / n
          var column = Math.floor(right * 32 + wide / 2), line = Math.floor((0.5625 - over) * 32 + high / 2)
          samples.push(sampleOn(new Face(base, Direction.WEST, 0.5, 0.5), Direction.WEST, line * wide + column))
        }
        return { target: tree, volume: 'surface', samples: samples }
      })
    }
    cut(0.375)
    cut(0.75)
    step(2, 'the notch', function () { row('the notch', stateOf('notch') == 'PASSED', 'it is ' + stateOf('notch')) })

    // A pixel of the radius takes 7 ticks and a trunk 48 at least; the last 24 of them it creaks.
    var bark = sampleOn(new Face(base, Direction.EAST, 0.5, 0.5), Direction.EAST, 0)
    var clock = function () { return Number(lab.getLevelData().getGameTime()) }
    step(5, 'the back cut', function () {
      walk(base.getX() + 3.5, base.getZ() + 0.5)
      me.aim(base.getX() + 0.5, Y + 0.44, base.getZ() + 0.5)
      down('pollard:saw', tree, 'cut', Button.USE, bark)
      seen.saws = Math.max(48, Math.round(7 * radius())) - 24 + 8
      seen.from = clock()
    })
    until(400, 'the back cut', 'the creak', function () {
      if (clock() - seen.from < seen.saws) return false
      seen.sawn = stateOf('back_cut')
      up(bark)
      return true
    })
    var logs = function () {
      var out = []
      lab.getAllEntities().forEach(function (e) { if (e instanceof FelledLog && !e.isRemoved()) out.push(e) })
      return out
    }
    step(2, 'the back cut', function () {
      var stands = Trunk.at(lab, base).isPresent()
      row('the back cut', seen.sawn == 'PENDING' && !stands, 'held for ' + seen.saws + ' ticks, ' + seen.sawn + ' until let go; the trunk still stands: ' + stands)
    })
    until(600, 'the fall', 'the log', function () { return logs().length > 0 })
    step(20, 'the fall', function () { row('the fall', logs().length == 1, 'logs lying there: ' + logs().length + '; the player has ' + Number(p.getHealth()) + ' health') })

    // Struck from two blocks beside it, each time the arm is ready again.
    until(1200, 'the wood', 'the log to give its wood', function () {
      var log = logs()[0]
      if (log == null) return true
      if (Number(p.getAttackStrengthScale(0.5)) < 1) return false
      var part = null
      log.getParts().forEach(function (one) { if (part == null && one.isPickable()) part = one })
      if (part == null) return false
      var at = part.getBoundingBox().getCenter()
      walk(at.x(), at.z() + 2)
      hold(AXE)
      me.aim(at.x(), at.y(), at.z())
      p.connection.handleInteract(Interact.createAttackPacket(part, false))
      seen.blows = (seen.blows || 0) + 1
      return false
    })
    until(400, 'the wood', 'the wood to be picked up', function () {
      var lies = null
      lab.getAllEntities().forEach(function (e) { if (lies == null && e instanceof ItemEntity && !e.isRemoved() && twItemId(e.getItem()) == LOG) lies = e })
      if (lies == null) return true
      walk(lies.getX(), lies.getZ())
      return false
    })
    step(2, 'the wood', function () { row('the wood', count(LOG) >= 6, seen.blows + ' blows, ' + count(LOG) + ' logs in the bag (six are needed)') })

    // ---- what is made of it -------------------------------------------------------------------------------------------------------

    var P = 'minecraft:oak_planks', S = 'minecraft:stick', A = 'minecraft:amethyst_shard', C = 'minecraft:crafting_table'
    step(2, 'made', function () {
      for (var i = 0; i < 5; i++) make(P, 2, [LOG])
      make(C, 2, [P, P, P, P])
      setDown(TABLE, C)
      seen.said = use(spot(TABLE), Direction.SOUTH, new Vec3(X + 4.5, Y + 0.5, Z + 9))
      if (p.containerMenu == p.inventoryMenu) throw new Error('the crafting table did not open: ' + seen.said)
    })
    var paper = 'minecraft:paper', book = 'minecraft:book', cane = 'minecraft:sugar_cane', rock = 'minecraft:stone', lapis = 'minecraft:lapis_lazuli', smooth = 'minecraft:smooth_stone'
    var making = [
      [C, [P, P, null, P, P]], [S, [P, null, null, P]], [S, [P, null, null, P]],
      [paper, [cane, cane, cane]], [paper, [cane, cane, cane]], [paper, [cane, cane, cane]],
      [book, [paper, paper, null, paper, 'minecraft:leather']], [book, [paper, paper, null, paper, 'minecraft:leather']], [book, [paper, paper, null, paper, 'minecraft:leather']],
      ['minecraft:bookshelf', [P, P, P, book, book, book, P, P, P]],
      ['minecraft:stonecutter', [null, 'minecraft:iron_ingot', null, rock, rock, rock]],
      ['minecraft:smooth_stone_slab', [smooth, smooth, smooth]],
      ['minecraft:lapis_block', [lapis, lapis, lapis, lapis, lapis, lapis, lapis, lapis, lapis]],
      [TOOL, ['minecraft:iron_ingot', 'minecraft:flint', S]],
      ['minecraft:armor_stand', [S, S, S, null, S, null, S, 'minecraft:smooth_stone_slab', S]],
      ['faetouched:cantrip_tracing_table', [C, 'minecraft:flint', A]],
      ['faetouched:cantrip_study', ['minecraft:bookshelf', A]],
      ['faetouched:cantrip_cutting_block', ['minecraft:stonecutter', A]],
      ['faetouched:cantrip_staff_stand', ['minecraft:armor_stand', A]],
      ['faetouched:cantrip_attuning_stone', ['minecraft:lapis_block', A]],
      [RAW, [A, 'minecraft:coal']]
    ]
    making.forEach(function (m) { step(1, 'made', function () { make(m[0], 3, m[1]) }) })
    step(1, 'made', function () {
      p.closeMenu()
      var lacks = [TOOL, 'faetouched:cantrip_tracing_table', 'faetouched:cantrip_study', 'faetouched:cantrip_cutting_block', 'faetouched:cantrip_staff_stand', 'faetouched:cantrip_attuning_stone', RAW].filter(function (id) { return count(id) != 1 })
      row('made', lacks.length == 0 && count(LOG) >= 1, (making.length + 6) + ' times something was made; missing at the end: ' + (lacks.join(', ') || 'none') + '; logs left ' + count(LOG))
    })

    // ---- the staff ------------------------------------------------------------------------------------------------------------------

    var stave = spot(STAVE)
    step(2, 'stripped', function () {
      setDown(STAVE, LOG)
      hold(AXE)
      seen.said = use(stave, Direction.SOUTH, new Vec3(stave.getX() + 0.5, Y + 0.5, stave.getZ() + 1))
      var now = twBlockId(lab.getBlockState(stave))
      row('stripped', now == 'minecraft:stripped_oak_log', 'the axe: ' + seen.said + '; it is ' + now)
    })
    step(5, 'the stave', function () {
      hold(TOOL)
      use(stave, Direction.SOUTH, new Vec3(stave.getX() + 0.5, Y + 0.5, stave.getZ() + 1), true)
      var tall = Workpiece.at(lab, stave).isPresent() && Workpiece.at(lab, stave.above()).isPresent()
      row('the stave', tall && recordAt(stave).isPresent(), 'two blocks of stave: ' + tall + ' (there is ' + twBlockId(lab.getBlockState(stave)) + '); the carving begun: ' + recordAt(stave).isPresent())
    })
    // From each side in turn, only what that side shows, ten chips a tick, each as large as it can be without touching the stave: as
    // fast as the server lets a stroke go.
    var sides = [Direction.SOUTH, Direction.EAST, Direction.NORTH, Direction.WEST]
    var carve = { side: 0, cell: 0, found: 0, chips: 0, idle: 0 }
    until(1200, 'carved', 'the staff to come free', function () {
      var piece = Workpiece.at(lab, stave)
      if (!recordAt(stave).isPresent() || !piece.isPresent()) return true
      var side = sides[carve.side % 4]
      var at = new Face(stave, Direction.UP, 0.5, 0.5)
      if (held == null) {
        walk(stave.getX() + 0.5 + 2 * side.getX(), stave.getZ() + 0.5 + 2 * side.getZ())
        me.aim(stave.getX() + 0.5, Y + 1, stave.getZ() + 0.5)
        hold(TOOL)
        down('stint:carve', recordAt(stave).get().identity(), 'workpiece', Button.ATTACK, sampleOn(at, side, 0))
        carve.cell = 0
        carve.found = 0
        return false
      }
      var grid = piece.get().grid().copy()                       // the chips of this tick are taken from it as they are found
      var keep = Patterns.get(twRl('faetouched:stave_1')).get().cells()
      var size = Number(grid.size()), chips = [], now = since()
      for (; carve.cell < size && chips.length < 10; carve.cell++) {
        var i = carve.cell
        if (!grid.solid(i) || keep.has(i) || !grid.open(i, side)) continue
        for (var n = 3; n > 0; n--) {
          var chip = new CellChip(i, side, Carving['tag(int,double,double)'](n, 0.5, 0.5))
          var cells = Carving.cells(grid, chip), spoils = false
          for (var c = 0; c < cells.size() && !spoils; c++) spoils = keep.has(cells.getInt(c))
          if (spoils) continue
          var one = new ArrayList()
          one.add(chip)
          chips.push(new PickSample(Opt.of(at), side, i, now, one))
          grid.remove(cells)
          break
        }
      }
      if (chips.length > 0) pick(Phase.SAMPLES, chips)
      carve.chips += chips.length
      carve.found += chips.length
      if (carve.cell < size) return false
      carve.cell = 0
      if (carve.found > 0) { carve.found = 0; carve.idle = 0; return false }
      up(sampleOn(at, side, 0))                                    // nothing more to take from here
      carve.side++
      if (++carve.idle > 8) throw new Error('nothing is left to take, and the staff is not free')
      return false
    })
    step(5, 'carved', function () {
      held = null
      var what = parts(STAFF)
      row('carved', count(STAFF) == 1 && count('cantrip:broken_staff') == 0 && what.indexOf('faetouched:f1') >= 0 && what.indexOf('faetouched:w1') >= 0,
        carve.chips + ' chips from ' + (carve.side + 1) + ' sides; staves ' + count(STAFF) + ', broken ones ' + count('cantrip:broken_staff') + '; ' + what.slice(0, 200))
    })

    // A line on a block's top, through these points.
    var follow = function (what, n, points) {
      drag(what, function () {
        if (!recordAt(spot(n)).isPresent()) throw new Error('the click began nothing there: it was ' + seen.said)
        var samples = []
        for (var i = 0; i + 1 < points.length; i++) {
          for (var k = 0; k <= 20; k++) {
            var u = points[i][0] + (points[i + 1][0] - points[i][0]) * k / 20, v = points[i][1] + (points[i + 1][1] - points[i][1]) * k / 20
            samples.push(sampleOn(new Face(spot(n), Direction.UP, u, v), Direction.UP, 0))
          }
        }
        return { target: recordAt(spot(n)).get().identity(), volume: 'faces', samples: samples }
      })
    }
    step(5, 'the glyph', function () {
      setDown(TRACING, 'faetouched:cantrip_tracing_table')
      hold(STAFF)
      seen.said = use(spot(TRACING), Direction.UP, middle(spot(TRACING), 1))
    })
    follow('the glyph', TRACING, [[0.25, 0.25], [0.75, 0.5], [0.25, 0.75]])
    step(5, 'the glyph', function () { row('the glyph', count(STAFF) == 1 && parts(STAFF).indexOf('faetouched:l1') >= 0, 'staves ' + count(STAFF) + '; ' + parts(STAFF).slice(0, 200)) })

    var knows = function () { return Items.CASTER.get(p).known().contains(twRl(S1)) }
    step(5, 'the study', function () {
      setDown(STUDY, 'faetouched:cantrip_study')
      emptyHand()
      seen.before = knows()
      seen.said = use(spot(STUDY), Direction.UP, middle(spot(STUDY), 1))
    })
    follow('the study', STUDY, [[0.25, 0.5], [0.75, 0.5]])
    step(5, 'the study', function () { row('the study', !seen.before && knows(), 'S1 known before: ' + seen.before + ', after: ' + knows()) })

    // ---- the workshop -----------------------------------------------------------------------------------------------------------------

    step(5, 'the gem', function () {
      setDown(CUTTING, 'faetouched:cantrip_cutting_block')
      hold(RAW)
    })
    step(5, 'the gem', function () { press('cantrip:cutting_block', spot(CUTTING), 'raw') })
    // The marks round the raw gem are a surface of this player's own, which their client is shown beside the block's.
    step(10, 'the gem', function () {
      letGo()
      var own = Object.keys(shown[place(spot(CUTTING))]).filter(function (kind) { return kind.indexOf('cuts/') > 0 })
      if (own.length != 1) throw new Error('surfaces of the player\'s own at the raw gem: ' + own.length + '; it left the hand: ' + (count(RAW) == 0))
      press(own[0], spot(CUTTING), String(lab.getBlockEntity(spot(CUTTING)).arc(p).get().part(twRl(S1)).orElse('no mark of S1')))
    })
    step(25, 'the gem', function () {
      letGo()
      emptyHand()
    })
    step(2, 'the gem', function () { press('cantrip:cutting_block', spot(CUTTING), 'tray') })
    step(2, 'the gem', function () {
      letGo()
      row('the gem', count(GEM) == 1 && count(RAW) == 0, 'cut gems ' + count(GEM) + ', raw ones ' + count(RAW))
    })

    step(5, 'set', function () {
      setDown(STAND, 'faetouched:cantrip_staff_stand')
      hold(STAFF)
    })
    step(5, 'set', function () { press('cantrip:staff_stand', spot(STAND), 'shaft') })
    step(5, 'set', function () {
      letGo()
      seen.put = count(STAFF) == 0
      hold(GEM)
      press('cantrip:staff_stand', spot(STAND), 'face_0')
    })
    step(5, 'set', function () {
      letGo()
      emptyHand()
      press('cantrip:staff_stand', spot(STAND), 'shaft')
    })
    var spells = function () { return bag(STAFF) < 0 ? 'no staff' : String(StandIn.spells(inv().getItem(bag(STAFF)))) }
    step(5, 'set', function () {
      letGo()
      row('set', seen.put && spells().split(',')[0] == 's1' && count(GEM) == 0, 'the staff stood there: ' + seen.put + '; taken up, it holds ' + spells())
    })

    step(5, 'one\'s own', function () {
      setDown(STONE, 'faetouched:cantrip_attuning_stone')
      hold(STAFF)
      seen.own = Items.CASTER.get(p).staff().isPresent()
    })
    step(5, 'one\'s own', function () { press('cantrip:attuning_stone', spot(STONE), 'stone') })
    step(25, 'one\'s own', function () {
      letGo()
      var now = Items.CASTER.get(p).staff().isPresent()
      row('one\'s own', now, 'a staff was the player\'s own before: ' + seen.own + ', after the hold: ' + now)
      run('summon minecraft:cow ' + (X + 28.5) + ' ' + Y + ' ' + (Z + 16.5) + ' {NoAI:1b,Tags:["c4"]}')
    })

    step(20, 'the cast', function () {
      me.aim(X + 28.5, Y + 0.7, Z + 16.5)
      seen.cast = String(me.press(1))
    })
    step(20, 'the cast', function () {
      var hurt = 0, cows = 0
      lab.getAllEntities().forEach(function (e) {
        if (!e.getTags().contains('c4')) return
        cows++
        hurt = Number(e.getMaxHealth()) - Number(e.getHealth())
      })
      var mode = String(p.gameMode.getGameModeForPlayer())
      row('the cast', seen.cast == 'CAST' && (cows == 0 || hurt > 0) && mode.toLowerCase() == 'survival', 'face 1 answered ' + seen.cast + '; the cow lost ' + (cows == 0 ? 'all its health' : hurt) + '; the player plays in ' + mode)
      if (ticking) t.fromRows('from a standing tree to a staff that casts in survival, by a stand-in')
    })
    next()
  }
}
