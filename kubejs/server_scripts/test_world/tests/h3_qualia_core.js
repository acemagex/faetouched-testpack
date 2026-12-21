// Qualia 0.2.0's core in a running game (B-097; suite/qualia/docs/testing.md). The logic that needs no game (the shapes,
// rounding, the combine rules, every loading refusal, landing and merging values, the codecs, the client's view of the
// sync) is covered by Qualia's own JUnit tests; this checks only what needs the game, each row one fact, through the
// /qualia and /heddle commands, whose return value is the answer (read through Brigadier, as H1 does: t.cmd returns
// nothing). The test quales are the pack's, in kubejs/data/faetouched/qualia/quale/ (not the test world's Paxi datapack:
// the headless tool's test tier drops Paxi): faetouched:h3_purity (a percentage on items and fluids, default 0, weighted)
// faetouched:h3_cut (levels rough, fair, clean on items, default rough) and faetouched:h3_marks (labels a, b, weak,
// strong, group [weak, strong], items and fluids, union with a 10% share). A fourth, faetouched:h3_generated, is
// declared below through KubeJS's data generation, the way suite/qualia/docs/scripts.md tells a script to declare one.
//   declared        the test quales are declared (qualia list: 4 or more)
//   generated       the quale a script declared through generateData is declared (its default, 0, not -1)
//   refused         a bad definition is refused by the loader's own checks (qualia check: 0); the file named in the
//                   refusal is covered by JUnit
//   item set        a value set on an item is stored (1 entry)
//   item reads      the saved form written by hand reads back (70)
//   item default    an item set to the default is a plain stack (0 entries)
//   item merge      an item at 70 and a plain one blend by the weighted combine (35)
//   fluid set       a value set on a fluid stack is stored (1 entry)
//   fluid default   a fluid set to the default is plain (0 entries)
//   quantity        qualia:quale through a Heddle rule (heddle eval) reads the item's value (70)
//   condition       qualia:quale_is through a Heddle rule: fair meets at_least fair (2), a plain item does not (1)
//   from score      qualia:set_quale_from_score writes cut from a score of 0.72 (clean, 3)
//   set on a fluid  qualia:set_quale writes a fluid output when the quale lists items and fluids (55)
//   fluid blend     two fluids blend by the weighted combine through Heddle's merger (1000 at 80, 3000 at 40: 50)
//   labels join     two fluids with different labels join to both (faetouched:h3_marks, union with a 10% share)
//   labels under share  a side under the share brings no label
//   labels stronger adding a stronger label of a group to an item holding the weaker leaves the stronger alone (through
//                   the set_quale rule with mode add, which reads the result back; /qualia set answers a count)
//   labels remove   /qualia set ... remove takes the only label off an item, which is then plain (0 stored)
//   sync server     the definitions channel holds the test quales (4 or more)
//   sync client     the client side received them: only a run with a client can answer; skipped on a dedicated server
//   script          the Qualia binding reads and sets a value from a server script
// Skipped when Qualia is not installed.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

// A quale declared from a script, as the scripts page says (Qualia reads data files only). Harmless in any world: no
// thing carries it unless a test sets it.
if (Platform.isLoaded('qualia')) {
  ServerEvents.generateData('after_mods', function (event) {
    event.json('faetouched:qualia/quale/h3_generated', { format: 1, shape: 'percentage', carriers: ['item'], colour: '#80C080' })
  })
}

TEST_WORLD_TESTS['H3'] = {
  id: 'H3',
  title: 'Qualia\'s core in a running game: declared qualia, values on items and fluids, Heddle rules, the merger, sync, the script binding',
  from: 'systems suite phase 1, segment 3 (B-097)',
  timeout: 20 * 20,
  expect: 1,
  run: function (t) {
    if (!Platform.isLoaded('qualia')) { t.done('skipped', 'Qualia is not installed'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var dispatcher = server.getCommands().getDispatcher()
    var source = server.createCommandSourceStack().withSuppressedOutput()
    function row(name, command, ok, describe) {
      var got
      try { got = Number(dispatcher.execute(command, source)) } catch (err) { t.row(name, 'error', command + ' threw ' + err); return }
      t.log(name + ': ' + command + ' -> ' + got)
      t.row(name, ok(got) ? 'pass' : 'fail', describe + ' (returned ' + got + ')')
    }
    function is(n) { return function (got) { return got == n } }
    var P = 'faetouched:h3_purity'
    var C = 'faetouched:h3_cut'
    var IRON70 = 'minecraft:raw_iron[qualia:values={format:1,values:{"' + P + '":70}}]'
    var IRON_FAIR = 'minecraft:raw_iron[qualia:values={format:1,values:{"' + C + '":2}}]'

    row('declared', 'qualia list', function (n) { return n >= 4 }, 'the test quales are declared')
    row('generated', 'qualia get item minecraft:raw_iron 1 faetouched:h3_generated', is(0), 'a quale a script declared through generateData loads (its default)')
    row('refused', 'qualia check faetouched:h3_bad {"format":1,"shape":"percentage","carriers":["fluid"],"colour":"red"}', is(0),
      'a quale on fluids with no combine is refused by the loader\'s checks')
    row('item set', 'qualia set item minecraft:raw_iron 1 ' + P + ' 70', is(1), 'a value set on an item is stored')
    row('item reads', 'qualia get item ' + IRON70 + ' 1 ' + P, is(70), 'the saved form, written by hand, reads back')
    row('item default', 'qualia set item ' + IRON70 + ' 1 ' + P + ' 0', is(0), 'an item set to the default is a plain stack')
    row('item merge', 'qualia merge item minecraft:raw_iron 1 item ' + IRON70 + ' 1 read ' + P, is(35), 'a plain item and one at 70 blend by the weighted combine')
    row('fluid set', 'qualia set fluid minecraft:water 1000 {} ' + P + ' 70', is(1), 'a value set on a fluid stack is stored')
    row('fluid default', 'qualia set fluid minecraft:water 1000 {"' + P + '":40} ' + P + ' 0', is(0), 'a fluid set to the default is plain')
    row('quantity', 'heddle eval quantity with ' + IRON70 + ' {"type":"qualia:quale","quale":"' + P + '"}', is(70), 'qualia:quale answers through a Heddle rule')
    row('condition yes', 'heddle eval condition with ' + IRON_FAIR + ' {"type":"qualia:quale_is","quale":"' + C + '","at_least":"fair"}', is(2),
      'qualia:quale_is: fair is at least fair')
    row('condition no', 'heddle eval condition with minecraft:raw_iron {"type":"qualia:quale_is","quale":"' + C + '","at_least":"fair"}', is(1),
      'qualia:quale_is: a plain item reads as rough, the default')
    row('from score', 'qualia rule outcome item minecraft:raw_iron 1 score 0.72 read ' + C + ' {"type":"qualia:set_quale_from_score","quale":"' + C + '"}', is(3),
      'qualia:set_quale_from_score lands 0.72 on clean')
    row('set on a fluid', 'qualia rule outcome fluid minecraft:water 1000 {} read ' + P + ' {"type":"qualia:set_quale","quale":"' + P + '","value":55}', is(55),
      'qualia:set_quale writes a fluid output')
    row('fluid blend', 'qualia merge fluid minecraft:water 1000 {"' + P + '":80} fluid minecraft:water 3000 {"' + P + '":40} read ' + P, is(50),
      'two fluids blend by the weighted combine through Heddle\'s merger')
    // labels (faetouched:h3_marks: a, b, weak, strong, group [weak, strong], union with a 10% share). A merge read
    // returns the stored set as bits: a 1, b 2, weak 4, strong 8.
    var M = 'faetouched:h3_marks'
    row('labels join', 'qualia merge fluid minecraft:water 1000 {"' + M + '":["a"]} fluid minecraft:water 500 {"' + M + '":["b"]} read ' + M, is(3),
      'two fluids with different labels join to both (a and b: 3)')
    row('labels under share', 'qualia merge fluid minecraft:water 1000 {"' + M + '":["a"]} fluid minecraft:water 50 {"' + M + '":["b"]} read ' + M, is(1),
      'a side under the 10% share brings no label (only a: 1)')
    row('labels stronger', 'qualia rule outcome item minecraft:raw_iron[qualia:values={format:1,values:{"' + M + '":4}}] 1 read ' + M
      + ' {"type":"qualia:set_quale","quale":"' + M + '","mode":"add","value":"strong"}', is(8),
      'adding strong to an item holding weak leaves strong alone (8): the stronger label removes the weaker')
    row('labels remove', 'qualia set item minecraft:raw_iron[qualia:values={format:1,values:{"' + M + '":1}}] 1 ' + M + ' a remove', is(0),
      '/qualia set with the mode remove takes the only label off: a plain stack')
    row('sync server', 'qualia sync', function (n) { return n >= 4 }, 'the definitions channel holds the test quales')
    if (server.isDedicated()) {
      t.row('sync client', 'skipped', 'needs a client: a dedicated server has none; segment 5\'s single-player run answers it')
    } else {
      row('sync client', 'qualia sync client', function (n) { return n >= 4 }, 'the client side received the definitions')
    }
    try {
      var stack = Item.of('minecraft:raw_iron')
      var before = Qualia.read(stack, P)
      Qualia.set(stack, P, 70)
      var after = Qualia.read(stack, P)
      t.log('script: before ' + before + ', after ' + after + ', written ' + Qualia.written(stack, C))
      t.row('script', before == 0 && after == 70 ? 'pass' : 'fail', 'the Qualia binding reads 0, sets 70 and reads it back (read ' + before + ', then ' + after + ')')
    } catch (err) {
      t.row('script', 'error', 'the Qualia binding threw ' + err)
    }
    t.fromRows('Qualia\'s core through its commands, Heddle\'s rules and the script binding')
  }
}
