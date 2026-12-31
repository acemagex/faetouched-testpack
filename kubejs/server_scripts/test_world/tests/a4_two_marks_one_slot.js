// Spike A4 (knowledge/archive/proposals/systems-suite-spike.md; prototypes/suite-spike/README.md; B-119 rerun with real
// qualia): two stacks that differ only in a real quale value (faetouched:a_purity 30 and 70), fed through a hopper
// into one furnace slot. They must not merge in the input slot, nothing may be lost or doubled, and the two plain
// results must stack.
// The checklist's rig (chest over hopper over fuelled furnace) with the fewest items that answer it (rule 3, the
// author's words, 2026-12-01: "You only need to smelt two items, one for each data type, to verify whether outputs
// stack"): one raw iron at a_purity 30 and one at a_purity 70. The second waits in the hopper while the first smelts;
// both ingots should end as one plain stack of 2 in the furnace's output slot.
// Skipped when Qualia is not installed.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

var TW_A4_QUALE = 'faetouched:a_purity'
var TW_A4_FIRST = 30
var TW_A4_SECOND = 70

TEST_WORLD_TESTS['A4'] = {
  id: 'A4',
  title: 'Two marks into one slot: is anything lost?',
  from: 'systems suite spike, tier A (B-119 rerun with real qualia)',
  timeout: 20 * 60,
  expect: 21,
  run: function (t) {
    if (!Platform.isLoaded('qualia') || typeof Qualia === 'undefined') { t.done('skipped', 'Qualia is not installed'); return }
    var first = t.stack('minecraft:raw_iron', 1, null)
    Qualia.set(first, TW_A4_QUALE, TW_A4_FIRST)
    var second = t.stack('minecraft:raw_iron', 1, null)
    Qualia.set(second, TW_A4_QUALE, TW_A4_SECOND)
    if (t.sameStack(first, second)) {
      t.fail('two raw iron stacks at a_purity ' + TW_A4_FIRST + ' and ' + TW_A4_SECOND + ' compared equal before smelting')
      return
    }
    var describe = function (s) {
      return { id: t.describe(s).id, count: Number(s.getCount()), stored: Boolean(Qualia.isStored(s, TW_A4_QUALE)), purity: Number(Qualia.read(s, TW_A4_QUALE)) }
    }

    var x = t.x + 4, y = t.y, z = t.z + 4
    t.setblock(x, y, z, 'minecraft:furnace[facing=north]')
    t.setblock(x, y + 1, z, 'minecraft:hopper[facing=down]')
    t.setblock(x, y + 2, z, 'minecraft:chest[facing=north]')
    t.putSlot(x, y, z, 1, t.stack('minecraft:coal', 1, null))
    t.putSlot(x, y + 2, z, 0, first)
    t.putSlot(x, y + 2, z, 1, second)
    var plainTwo = t.stack('minecraft:iron_ingot', 2, null)
    var count = function () {
      var raw = 0, ingots = 0, other = []
      ;[[x, y + 2, z], [x, y + 1, z], [x, y, z]].forEach(function (p) {
        t.contents(p[0], p[1], p[2]).forEach(function (s) {
          if (s.id == 'minecraft:raw_iron') raw += s.count
          else if (s.id == 'minecraft:iron_ingot') ingots += s.count
          else if (s.id != 'minecraft:coal') other.push(s.id)
        })
      })
      return { raw: raw, ingots: ingots, other: other }
    }
    // Done as soon as no raw iron is left; checked every 10 ticks. A smelt takes 200 ticks, so 300 ticks with no
    // change means the furnace has stopped.
    var lastRaw = -1, still = 0, mergedInInput = false
    t.poll(10, function () {
      var furnace = t.be(x, y, z)
      var inSlot = furnace.getItem(0)
      if (!inSlot.isEmpty() && inSlot.getCount() > 1) mergedInInput = true
      var c = count()
      if (c.raw > 0) {
        if (c.raw == lastRaw) still += 10
        else { still = 0; lastRaw = c.raw }
        if (still < 300) return false
      }
      var out = furnace.getItem(2)
      var seen = c.raw + ' raw iron left, ' + c.ingots + ' ingots out' + (c.other.length ? ', and ' + c.other.join(', ') : '') + '; the output slot holds ' + JSON.stringify(describe(out))
      t.log(seen)
      if (mergedInInput) t.fail('the two differently graded raw iron stacks (a_purity ' + TW_A4_FIRST + ' and ' + TW_A4_SECOND + ') merged in the furnace input slot; ' + seen)
      else if (c.raw + c.ingots != 2 || c.other.length) t.fail('2 raw iron in; ' + seen + ': something was lost or made')
      else if (c.raw > 0) t.fail('the furnace stopped with the second piece unsmelted: its ingot would not join the first (' + seen + ')')
      else if (!t.sameStack(out, plainTwo) || out.getCount() != 2 || Qualia.isStored(out, TW_A4_QUALE) || Number(Qualia.read(out, TW_A4_QUALE)) != 0) {
        t.fail('both smelted, but the ingots are not one plain stack of 2: ' + seen)
      } else t.pass('the second (a_purity ' + TW_A4_SECOND + ') waited behind the first (' + TW_A4_FIRST + '); both smelted into one plain stack of 2 ingots (no stored a_purity); nothing lost or doubled')
      return true
    })
  }
}
