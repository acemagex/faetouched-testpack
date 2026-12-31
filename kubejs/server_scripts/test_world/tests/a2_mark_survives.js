// Spike A2 (knowledge/archive/proposals/systems-suite-spike.md; prototypes/suite-spike/README.md; B-119 rerun with real
// qualia): does a real quale value (faetouched:a_purity, in the qualia:values data component) survive being moved and
// stored?
//   real movement: a column of chest, hopper, two Create chutes (gravity), an item vault, a hopper and a chest;
//   handler round trips: in and out of a depot, a Supplementaries sack and a Sophisticated backpack.
// The rest of the checklist's rows, as recorded on 2026-12-01: belt, funnel and chute passed by the author's own play
// with the stand-in mark; the compacting upgrade and Polymorph are dropped (both craft, which A3 answers); a package,
// Create: Mobile Packages, Create: Better Belt and Terrastorage's sort and merge are known from the code to keep data
// components (reference/research/2026-12-01-spike-a2-code-reads.md), so they are not tested (rule 2).
// Skipped when Qualia is not installed.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

var TwA2ItemCaps = Java.loadClass('net.neoforged.neoforge.capabilities.Capabilities$ItemHandler')
var TwA2Mth = Java.loadClass('net.minecraft.util.Mth')
var TwA2BackpackWrapper = Platform.isLoaded('sophisticatedbackpacks') ? Java.loadClass('net.p3pp3rf1y.sophisticatedbackpacks.backpack.wrapper.BackpackWrapper') : null

var TW_A2_QUALE = 'faetouched:a_purity'
var TW_A2_VALUE = 70

function twA2Graded(t, count) {
  var s = t.stack('minecraft:raw_iron', count, null)
  Qualia.set(s, TW_A2_QUALE, TW_A2_VALUE)
  return s
}

function twA2Describe(t, s) {
  return {
    id: t.describe(s).id,
    count: Number(s.getCount()),
    stored: Boolean(Qualia.isStored(s, TW_A2_QUALE)),
    purity: Number(Qualia.read(s, TW_A2_QUALE))
  }
}

// Puts a graded stack in through a handler (every slot in turn) and takes everything out again, reading the quale back.
function twA2RoundTrip(t, handler, stack, wantVal) {
  var left = stack.copy()
  for (var i = 0; i < handler.getSlots() && !left.isEmpty(); i++) left = handler.insertItem(i, left, false)
  var inserted = stack.getCount() - left.getCount()
  var out = []
  for (var j = 0; j < handler.getSlots(); j++) {
    var got = handler.extractItem(j, 64, false)
    if (!got.isEmpty()) out.push(got)
  }
  var back = 0, kept = 0, lost = []
  out.forEach(function (s) {
    back += s.getCount()
    if (t.sameStack(s, stack) && Qualia.isStored(s, TW_A2_QUALE) && Number(Qualia.read(s, TW_A2_QUALE)) == wantVal) kept += s.getCount()
    else lost.push(JSON.stringify(twA2Describe(t, s)))
  })
  return { inserted: inserted, back: back, kept: kept, lost: lost }
}

function twA2Row(t, name, r) {
  if (r.inserted == 0) t.row(name, 'error', 'it took nothing in')
  else if (r.back != r.inserted) t.row(name, 'fail', r.inserted + ' in, ' + r.back + ' out')
  else if (r.lost.length) t.row(name, 'fail', 'came out changed: ' + r.lost.join(', '))
  else t.row(name, 'pass', r.kept + ' in and out, a_purity ' + TW_A2_VALUE + ' intact')
}

TEST_WORLD_TESTS['A2'] = {
  id: 'A2',
  title: 'Does the mark survive being moved?',
  from: 'systems suite spike, tier A (B-119 rerun with real qualia)',
  timeout: 20 * 60,
  expect: 4,
  run: function (t) {
    if (!Platform.isLoaded('qualia') || typeof Qualia === 'undefined') { t.done('skipped', 'Qualia is not installed'); return }
    var y = t.y
    // The column, top to bottom.
    var cx = t.x + 2, cz = t.z + 2
    t.setblock(cx, y + 6, cz, 'minecraft:chest[facing=north]')
    t.setblock(cx, y + 5, cz, 'minecraft:hopper[facing=down]')
    t.setblock(cx, y + 4, cz, 'create:chute')
    t.setblock(cx, y + 3, cz, 'create:chute')
    t.setblock(cx, y + 2, cz, 'create:item_vault')
    t.setblock(cx, y + 1, cz, 'minecraft:hopper[facing=down]')
    t.setblock(cx, y, cz, 'minecraft:chest[facing=north]')
    // Rule 3, fewest items: the column is about graded and plain staying apart, so one of each; each handler round
    // trip is about one stack keeping its quale, so one graded piece.
    var graded = twA2Graded(t, 1)
    var plain = t.stack('minecraft:raw_iron', 1, null)
    t.putSlot(cx, y + 6, cz, 0, graded.copy())
    t.putSlot(cx, y + 6, cz, 1, plain.copy())

    // The handler blocks, placed now, used once they have ticked (a depot sets itself up on its first tick).
    var dx = t.x + 6, sx = t.x + 8
    var handlersDone = false
    t.setblock(dx, y, cz, 'create:depot')
    t.setblock(sx, y, cz, 'supplementaries:sack')
    t.after(5, function () {
      try { var h = t.itemHandler(dx, y, cz); if (h == null) t.row('depot (handler)', 'error', 'no item handler'); else twA2Row(t, 'depot (handler)', twA2RoundTrip(t, h, twA2Graded(t, 1), TW_A2_VALUE)) } catch (err) { t.row('depot (handler)', 'error', String(err)) }
      try {
        var sh = t.itemHandler(sx, y, cz)
        if (sh == null) t.row('Supplementaries sack (handler)', 'error', 'the placed sack has no item handler for a script: the test needs another way in')
        else twA2Row(t, 'Supplementaries sack (handler)', twA2RoundTrip(t, sh, twA2Graded(t, 1), TW_A2_VALUE))
      } catch (err) { t.row('Supplementaries sack (handler)', 'error', String(err)) }
      try {
        var pack = t.stack('sophisticatedbackpacks:backpack', 1, null)
        // A new backpack has no contents id until it is first opened, and until then Sophisticated hands out an empty
        // handler that takes nothing (first run, 2026-12-01; ModItems' item capability). Give it one, as opening does.
        if (TwA2BackpackWrapper != null) TwA2BackpackWrapper.fromStack(pack).setContentsUuid(TwA2Mth.createInsecureUUID())
        var bh = pack.getCapability(TwA2ItemCaps.ITEM)
        if (bh == null) t.row('Sophisticated backpack (handler)', 'error', 'the backpack item has no item handler for a script: the test needs another way in')
        else twA2Row(t, 'Sophisticated backpack (handler)', twA2RoundTrip(t, bh, twA2Graded(t, 1), TW_A2_VALUE))
      } catch (err) { t.row('Sophisticated backpack (handler)', 'error', String(err)) }
      handlersDone = true
    })

    // The column: done as soon as the bottom chest holds both pieces, or when nothing has moved for 5 s.
    var where = function () {
      var out = {}
      ;[['source chest', y + 6], ['hopper', y + 5], ['upper chute', y + 4], ['lower chute', y + 3], ['item vault', y + 2], ['lower hopper', y + 1], ['bottom chest', y]].forEach(function (p) {
        var n = 0
        t.contents(cx, p[1], cz).forEach(function (s) { n += s.count })
        if (n) out[p[0]] = n
      })
      return out
    }
    var last = '', still = 0
    t.poll(5, function () {
      if (!handlersDone) return false
      var bottom = t.contents(cx, y, cz)
      var total = 0
      bottom.forEach(function (s) { total += s.count })
      var spread = JSON.stringify(where())
      if (total < 2) {
        if (spread == last) still += 5
        else { still = 0; last = spread }
        if (still < 100) return false
        t.row('hopper, chutes and item vault (real movement)', 'fail', 'stopped; items are at ' + spread)
      } else {
        var be = t.be(cx, y, cz)
        var gradedBack = 0, plainBack = 0, changed = []
        for (var i = 0; i < be.getContainerSize(); i++) {
          var s = be.getItem(i)
          if (s.isEmpty()) continue
          if (t.sameStack(s, graded) && Qualia.isStored(s, TW_A2_QUALE) && Number(Qualia.read(s, TW_A2_QUALE)) == TW_A2_VALUE) gradedBack += s.getCount()
          else if (t.sameStack(s, plain) && !Qualia.isStored(s, TW_A2_QUALE) && Number(Qualia.read(s, TW_A2_QUALE)) == 0) plainBack += s.getCount()
          else changed.push(JSON.stringify(twA2Describe(t, s)))
        }
        if (gradedBack == 1 && plainBack == 1 && !changed.length) t.row('hopper, chutes and item vault (real movement)', 'pass', 'one graded (a_purity ' + TW_A2_VALUE + ') and one plain went through and came out in separate stacks, value intact')
        else t.row('hopper, chutes and item vault (real movement)', 'fail', 'came out ' + gradedBack + ' graded, ' + plainBack + ' plain' + (changed.length ? ', changed: ' + changed.join(', ') : ''))
      }
      t.row('belt, funnel and chute', 'skipped', 'passed by the author\'s own play (2026-12-01, with the stand-in mark): data components survived all three')
      t.row('compacting upgrade and Polymorph', 'skipped', 'dropped: both craft, and A3 answers crafting')
      t.row('package, Create: Mobile Packages, Create: Better Belt, Terrastorage\'s sort and merge', 'skipped', 'known from the code: all keep data components (read in the installed jars, reference/research/2026-12-01-spike-a2-code-reads.md; recorded in the spike plan)')
      t.fromRows('a package, Mobile Packages, Better Belt and Terrastorage\'s sort are known from the code to keep data components')
      return true
    })
  }
}
