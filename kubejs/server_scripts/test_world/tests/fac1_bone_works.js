// The first factory, the Bone Works (issue 2; server_scripts/faetouched_factories.js). Two of them, with nobody near:
// a barrel and a hopper feed the intake, a hopper and a barrel empty the outlet, a creative motor turns the cogwheel.
//   A  set block by block, 7 plain fillers and 1 brass one
//      forms        by itself, and one better filler is no full set
//      flows        all bones come out as product at the plain yield, though a hopper inside is switched while it works
//      by hand      a click fills the intake, refuses other goods, and takes goods out again
//   B  put up from the schematic that its loot table gives, turned a quarter, all fillers brass, one left out
//      schematic    holds the frame, and no filler
//      unformed     does nothing, and names the empty place
//      gaps         the building mode finds just what is missing or wrong, in a turned factory too
//      turned       a click says of a block that is only turned the wrong way how it should stand
//      broken       a filler taken out while the controller works, three times: the batch at work is lost, the rest stays
//      ends         mended, it turns all that is left into product, at the brass yield
// The planted fault for "broken": node prototypes/first-factory/overlay.js <folder> --fault late-inputs
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_MODULES = typeof TEST_WORLD_MODULES == 'undefined' ? {} : TEST_WORLD_MODULES
TEST_WORLD_MODULES['FAC'] = { name: 'factories', on: true, why: 'issue 2 (2026-12-30): FAC1 runs the first factory on a server with nobody near' }

// The factory as it stands facing north: layers from bottom to top, rows from its front to its back, as in
// mbd2/machines/bone_works.json.
var FAC_LAYERS = [['COC', 'FDF', 'CCC'], ['@GC', 'FMF', 'CPC'], ['CGC', 'FHF', 'CFC'], ['CCC', 'CIC', 'CFC']]
var FAC_BLOCKS = {
  C: 'create:andesite_casing', G: 'minecraft:glass', F: 'minecraft:bricks', M: 'create:millstone', P: 'create:cogwheel[axis=y]',
  H: 'minecraft:hopper[facing=down]', D: 'minecraft:hopper[facing=north]', I: 'faetouched:bone_works_intake',
  O: 'faetouched:bone_works_outlet', '@': 'faetouched:bone_works'
}

TEST_WORLD_TESTS['FAC1'] = {
  id: 'FAC1', title: 'The first factory works by itself, and a break costs the batch at work', from: 'issue 2', timeout: 20 * 200, expect: 80,
  run: function (t) {
    if (!FACTORIES_ON) { t.done('skipped', 'the gate minecraft/local/first-factory.json is shut'); return }
    var IMachine = Java.loadClass('com.lowdragmc.mbd2.api.machine.IMachine')
    var it = FACTORY_FILE.bone_works, PER = it.raw_per_charge, LIMIT = 20 * 180

    // A place in the factory, counted from its lowest front left block: to the side, up, and back. A turned one faces east.
    function at(f, side, up, back) { return f.turned ? [f.x - back, f.y + up, f.z + side] : [f.x + side, f.y + up, f.z + back] }
    function put(p, block) { t.setblock(p[0], p[1], p[2], block) }
    // schematic: the item to put the frame up from; without one it is set block by block
    function build(x, z, schematic, filler, raw) {
      var f = { x: x, y: t.y + 2, z: z, turned: schematic != null, raw: raw }
      if (schematic != null) {
        var Settings = Java.loadClass('net.minecraft.world.level.levelgen.structure.templatesystem.StructurePlaceSettings')
        var pos = t.pos(x, f.y, z)
        Java.loadClass('com.simibubi.create.content.schematics.SchematicItem').loadSchematic(t.level, schematic)
          .placeInWorld(t.level, pos, pos, new Settings().setRotation('clockwise_90'), t.level.getRandom(), 3)
      }
      FAC_LAYERS.forEach(function (rows, y) {
        rows.forEach(function (row, back) {
          for (var i = 0; i < row.length; i++) {
            var sign = row.charAt(i)
            if (sign == 'F') put(at(f, i, y, back), filler)
            else if (schematic == null) put(at(f, i, y, back), FAC_BLOCKS[sign])
          }
        })
      })
      f.feed = at(f, 1, 5, 1)
      f.out = at(f, 1, -2, 0)
      put(f.out, 'minecraft:barrel')
      put(at(f, 1, -1, 0), 'minecraft:hopper[facing=down]')
      put(at(f, 1, 4, 1), 'minecraft:hopper[facing=down]')
      put(f.feed, 'minecraft:barrel')
      put(at(f, 1, 1, 3), 'create:cogwheel[axis=y]')
      put(at(f, 1, 0, 3), 'create:creative_motor[facing=up]')
      t.putSlot(f.feed[0], f.feed[1], f.feed[2], 0, t.stack(it.raw, raw))
      return f
    }
    function machineAt(p) { return IMachine.ofMachine(t.level, t.pos(p[0], p[1], p[2])).orElse(null) }
    function machine(f) { return machineAt(at(f, 0, 1, 0)) }
    function formed(f) { var m = machine(f); return m != null && m.isFormed() }
    function working(f) { return formed(f) && machine(f).getRecipeLogics().some(function (logic) { return logic.isWorking() }) }
    function tier(f) { return FACTORY_FILE.fillers[Number(machine(f).getCustomData().getInt(FACTORY_TIER))].name }
    function product(f) {
      var n = 0
      t.contents(f.out[0], f.out[1], f.out[2]).forEach(function (s) { if (s.id == it.product) n += s.count })
      return n
    }
    // Everything in the factory and around it, by item. What a step is working on is in no slot, so it isn't here.
    function goods(f) {
      var all = {}
      for (var x = 0; x < 3; x++) for (var y = -2; y < 6; y++) for (var z = 0; z < 3; z++) {
        var p = at(f, x, y, z)
        t.contents(p[0], p[1], p[2]).forEach(function (s) { all[s.id] = (all[s.id] || 0) + s.count })
      }
      return all
    }
    // What those goods are worth in raw ones.
    function worth(all, each) {
      return (all[it.raw] || 0) + PER * ((all[it.charge] || 0) + (all[it.ground] || 0) + (all[it.product] || 0) / each)
    }
    var start = Number(t.server.getTickCount()), ended = 0
    function now() { return Number(t.server.getTickCount()) - start }
    function end() { if (++ended == 2) t.fromRows() }

    // ---- A
    var a = build(t.x + 2, t.z + 5, null, FAC_BLOCKS.F, 32), one = at(a, 0, 2, 1)
    put(one, FACTORY_FILE.fillers[1].blocks[0])
    var wantA = a.raw / PER * it.yield.plain, formedAt = null, firstAt = null, switched = 0
    t.poll(1, function () {
      if (formedAt == null && formed(a)) {
        formedAt = now()
        t.row('forms', tier(a) == 'plain' ? 'pass' : 'fail', 'after ' + formedAt + ' ticks; one better filler makes it ' + tier(a))
      }
      if (firstAt == null && product(a) > 0) firstAt = now()
      if (switched < 10 && now() % 7 == 0 && working(a)) { // as redstone switches a hopper: a change inside the structure
        var hopper = at(a, 1, 2, 1), pos = t.pos(hopper[0], hopper[1], hopper[2])
        var ENABLED = Java.loadClass('net.minecraft.world.level.block.HopperBlock').ENABLED, state = t.level.getBlockState(pos)
        t.level.setBlock(pos, state.cycle(ENABLED), 2)
        switched++
      }
      if (product(a) < wantA && now() < LIMIT) return false
      t.data({ formed_after: formedAt, first_product_after: firstAt, all_after: now() })
      t.after(60, function () { // a while longer, for anything that comes too much
        var got = product(a)
        if (formedAt == null) t.row('forms', 'fail', 'not in ' + now() + ' ticks: ' + factoryMissing(machine(a)))
        t.row('flows', got == wantA && switched == 10 ? 'pass' : 'fail', got + ' of ' + wantA + ' product from ' + a.raw + ' raw goods, a hopper inside switched ' + switched + ' times; what is there: ' + JSON.stringify(goods(a)))
        byHand()
        end()
      })
      return true
    })

    // The empty factory's ports, clicked by a stand-in player
    function byHand() {
      var player = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory').getMinecraft(t.level)
      var Hit = Java.loadClass('net.minecraft.world.phys.BlockHitResult'), says = [], bag = player.getInventory()
      function click(p, held) {
        var pos = t.pos(p[0], p[1], p[2])
        player.setItemInHand('main_hand', held)
        var result = machineAt(p).useWithoutItem(t.level.getBlockState(pos), t.level, pos, player, new Hit(pos.getCenter(), 'up', pos, false))
        says.push(String(result) + ' ' + player.getMainHandItem().getCount())
      }
      var intake = at(a, 1, 3, 1), outlet = at(a, 1, 0, 0)
      bag.clearContent()
      click(intake, t.stack('minecraft:dirt', 3))
      click(outlet, t.stack(it.raw, 3))
      click(intake, t.stack(it.raw, 3)) // fewer than a charge needs, so they stay
      bag.clearContent()
      click(intake, Item.of('minecraft:air'))
      var back = 0
      for (var i = 0; i < bag.getContainerSize(); i++) if (String(bag.getItem(i).id) == it.raw) back += bag.getItem(i).getCount()
      bag.clearContent()
      var right = says[0] == 'PASS 3' && says[1] == 'PASS 3' && says[2].indexOf('SUCCESS') == 0 && says[2].endsWith(' 0') && back == 3
      t.row('by hand', right ? 'pass' : 'fail', 'dirt at the intake: ' + says[0] + '; bones at the outlet: ' + says[1] + '; bones at the intake: ' + says[2] + '; an empty hand gets back ' + back + ' of 3')
    }

    // ---- B
    var chest = [t.x + 6, t.y + 1, t.z + 1]
    put(chest, 'minecraft:barrel')
    t.cmd('loot insert ' + chest.join(' ') + ' loot faetouched:factories/bone_works_schematic')
    var schematic = t.level.getBlockEntity(t.pos(chest[0], chest[1], chest[2])).getItem(0)
    var b = build(t.x + 12, t.z + 5, schematic, FACTORY_FILE.fillers[1].blocks[0], 48), hole = at(b, 2, 1, 1)
    put(hole, 'minecraft:air')
    t.after(200, function () {
      var frame = factoryFrame('bone_works'), bounds = String(schematic.get('create:schematic_bounds'))
      var fits = 'x=' + frame.size[0] + ', y=' + frame.size[1] + ', z=' + frame.size[2]
      t.row('schematic', frame.slots == 8 && frame.blocks[BONE_WORKS] == 1 && bounds.indexOf(fits) >= 0 ? 'pass' : 'fail', frame.slots + ' slots left open; the file is ' + fits + ', the item says ' + bounds)
      var all = goods(b), says = String(factoryMissing(machine(b))), place = hole.join(' ')
      var still = !formed(b) && all[it.raw] == b.raw && Object.keys(all).length == 1
      t.row('unformed', still && says.indexOf(place) >= 0 ? 'pass' : 'fail', 'formed: ' + formed(b) + '; goods ' + JSON.stringify(all) + '; the empty place is ' + place + ' and it says: ' + says)
      var drain = at(b, 1, 0, 1) // the lower hopper, turned the wrong way: right block, wrong state
      put(drain, 'minecraft:hopper[facing=west]')
      var gaps = factoryGaps(machine(b), 'bone_works').map(function (gap) { return [gap.x, gap.y, gap.z].join(' ') + (gap.taken ? ' wrong' : ' empty') + ', wants ' + gap.state })
      var says2 = String(factoryMissing(machine(b)))
      put(drain, 'minecraft:hopper[facing=east]')
      t.row('turned', says2.indexOf(drain.join(' ')) >= 0 && says2.endsWith('is turned the wrong way: it should face east.') ? 'pass' : 'fail', says2)
      var both = gaps.length == 2 && gaps.some(function (gap) { return gap.indexOf(place + ' empty') == 0 && gap.indexOf('minecraft:bricks') > 0 })
        && gaps.some(function (gap) { return gap.indexOf(drain.join(' ') + ' wrong') == 0 && gap.indexOf('facing=east') > 0 })
      var whole = factoryGaps(machine(a), 'bone_works').length
      t.row('gaps', both && whole == 0 ? 'pass' : 'fail', gaps.join('; ') + '; in the whole factory ' + whole)
      put(hole, FACTORY_FILE.fillers[1].blocks[0])
      breakIt(1, b.raw, [], true)
    })
    // left: what the goods were worth after the last break
    function breakIt(turn, left, notes, right) {
      var worked = 0
      t.poll(1, function () {
        if (now() > LIMIT) { t.row('broken', 'fail', 'never at work for break ' + turn); end(); return true }
        if (!working(b)) { worked = 0; return false }
        if (++worked < 2 + 6 * turn) return false // at another moment of a step each time
        var before = worth(goods(b), it.yield.brass)
        put(hole, 'minecraft:air')
        t.after(5, function () {
          var after = worth(goods(b), it.yield.brass), lost = left - after
          notes.push(lost)
          if (formed(b) || Math.abs(before - after) > 0.001 || !(lost == PER || lost == 2 * PER)) right = false
          put(hole, FACTORY_FILE.fillers[1].blocks[0])
          if (turn < 3) { breakIt(turn + 1, after, notes, right); return }
          t.row('broken', right ? 'pass' : 'fail', 'lost at each break, in raw goods: ' + notes.join(', ') + ' (a batch is ' + PER + ', and the two steps may each have one)')
          finish(after / PER * it.yield.brass)
        })
        return true
      })
    }
    function finish(want) {
      t.poll(5, function () {
        if (product(b) < want && now() < LIMIT) return false
        t.after(60, function () {
          t.row('ends', product(b) == want && tier(b) == 'brass' ? 'pass' : 'fail', product(b) + ' of ' + want + ' product, as ' + tier(b))
          end()
        })
        return true
      })
    }
  }
}
