// Qualia 0.3.0's display, for the author's eye (B-098, the play stop of phase 1's segment 5; suite/qualia/docs/testing.md).
// What a script can check about the lines is H4's (their text, the tooltip path, a tank's lines) and Qualia's JUnit
// tests' (each line's colours and marks); what only eyes can judge is set up here, so the author builds nothing:
// the colours, the triangles, the lines' place under Tooltip Overhaul, and Jade's lines on a dropped item and a tank.
// On its plot it lays out, in the fewest stacks that show every case:
//   - a row of dropped items that never despawn or get picked up, each with a floating label (a text display) naming
//     its case, for Jade's dropped-item view;
//   - a chest at the front holding the same stacks, for the inventory tooltip (hover each);
//   - a Create fluid tank of graded water, for Jade's tank lines.
// The cases (the H3 quales and H4's grit): purity 90 (good, green, ▲), 50 (middle, yellow, no mark), 10 (bad, red, ▼);
// cut fair (levels, no bands: grey); grit 2.5 (a number, in its good band); marks a and strong (labels, grey); one stack
// holding cut, purity and the undeclared faetouched:h4_gone (several lines, an unknown value last in dark grey); a plain
// raw iron (the default: no line at all). The tank holds water at purity 90 with the label a (two lines under the bar).
// It ends asking for the author's judgment; nothing else here is a pass or a fail. Run with /testworld watch start H5.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['H5'] = {
  id: 'H5',
  title: 'Qualia\'s lines by eye: the tooltip (under Tooltip Overhaul), Jade on a dropped item and on a tank',
  from: 'systems suite phase 1, segment 4 (B-098), for segment 5\'s play stop',
  timeout: 20 * 20,
  expect: 2,
  run: function (t) {
    if (!Platform.isLoaded('qualia')) { t.done('skipped', 'Qualia is not installed'); return }
    var TagParser = Java.loadClass('net.minecraft.nbt.TagParser')
    var P = 'faetouched:h3_purity', C = 'faetouched:h3_cut', G = 'faetouched:h4_grit', M = 'faetouched:h3_marks'
    var cases = [
      { label: '1 purity 90: green, up triangle', values: '{"' + P + '":90}' },
      { label: '2 purity 50: yellow, no mark', values: '{"' + P + '":50}' },
      { label: '3 purity 10: red, down triangle', values: '{"' + P + '":10}' },
      { label: '4 cut fair: grey (no bands)', values: '{"' + C + '":2}' },
      { label: '5 grit 2.5: a number, green', values: '{"' + G + '":25}' },
      { label: '6 marks a, strong: labels', values: '{"' + M + '":9}' },
      { label: '7 three lines, unknown last', values: '{"' + C + '":2,"' + P + '":90,"faetouched:h4_gone":3}' },
      { label: '8 plain: no line', values: null }
    ]
    var itemSnbt = function (values) {
      return '{id:"minecraft:raw_iron",count:1' + (values == null ? '' : ',components:{"qualia:values":{format:1,values:' + values + '}}') + '}'
    }
    var stackOf = function (values) { return TwItemStack.parseOptional(t.server.registryAccess(), TagParser.parseTag(itemSnbt(values))) }

    // Commands whose answer counts, read through Brigadier (t.cmd returns nothing), run in the test's dimension.
    var dispatcher = t.server.getCommands().getDispatcher()
    var source = t.server.createCommandSourceStack().withSuppressedOutput()
    var run = function (command) {
      try { return Number(dispatcher.execute('execute in ' + t.dim + ' run ' + command, source)) } catch (err) { return 0 }
    }
    // Every entity H5 places carries the tag qualia_h5, and an earlier run's are killed wherever they are: plots are
    // numbered per run, so the last run's may sit on another test's plot now (the plot's clearing takes blocks only).
    run('kill @e[tag=qualia_h5]')
    // the row of dropped items with their labels, across the middle of the plot
    var rowZ = t.z + 7
    var summoned = 0
    cases.forEach(function (c, i) {
      var x = t.x + 1 + i * 2 + 0.5
      summoned += run('summon item ' + x + ' ' + (t.y + 1) + ' ' + (rowZ + 0.5) + ' {Item:' + itemSnbt(c.values) + ',PickupDelay:32767,Age:-32768,NoGravity:1b,Tags:["qualia_h5"]}')
      summoned += run('summon text_display ' + x + ' ' + (t.y + 1.9) + ' ' + (rowZ + 0.5) + ' {billboard:"center",alignment:"center",Tags:["qualia_h5"],text:\'"' + c.label.replace(/'/g, '') + '"\'}')
    })
    // the chest at the front, holding the same stacks
    var cx = t.x + 8, cz = t.z + 11
    t.setblock(cx, t.y, cz, 'minecraft:chest')
    // the tank behind the row
    var kx = t.x + 8, kz = t.z + 3
    t.setblock(kx, t.y, kz, 'create:fluid_tank')

    t.after(5, function () {
      var notes = []
      if (summoned != cases.length * 2) notes.push('only ' + summoned + ' of the ' + (cases.length * 2) + ' dropped items and labels were summoned')
      try {
        cases.forEach(function (c, i) { t.putSlot(cx, t.y, cz, i, stackOf(c.values)) })
      } catch (err) { notes.push('the chest could not be filled: ' + err) }
      try {
        var water = Fluid.of('minecraft:water', 4000)
        Qualia.set(water, P, 90)
        Qualia.set(water, M, 'a')
        if (t.fill(kx, t.y, kz, water) <= 0) notes.push('the tank took no water')
      } catch (err) { notes.push('the tank could not be filled: ' + err) }
      if (notes.length) { t.done('error', 'the setup failed, so there is nothing to judge: ' + notes.join('; ')); return }
      t.judgment('Qualia\'s lines: hover each stack in the chest (the tooltip, under Tooltip Overhaul), look at each dropped item and at the tank (Jade). Do the names, colours, triangles and order read right, and is the tooltip placement fine?',
        { cases: cases.map(function (c) { return c.label }), tank: 'water at purity 90 with the label a: two lines under the bar', where: 'chest at the front, items in the middle row, tank at the back' })
    })
  }
}
