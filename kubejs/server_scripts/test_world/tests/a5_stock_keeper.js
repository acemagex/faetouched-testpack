// Spike A5 (knowledge/archive/proposals/systems-suite-spike.md; prototypes/suite-spike/README.md; B-119 rerun with real
// qualia): what do Create's stock keeper and factory gauge make of ten real values of one item (faetouched:a_purity
// 10 to 100, plus one plain stack)?
//
// Builds the stock network by script (the earlier rig of 279d5f0, now with real Qualia values and a smouldering blaze
// burner beside the stock ticker so the author can open the stock keeper screen directly): an item vault holding one
// plain stack of 64 raw iron and ten stacks of 64 raw iron graded at a_purity 10, 20, ..., 100; a packager on top
// facing up into the vault; a stock link on the packager's north face; a stock ticker on the same network with a blaze
// burner behind it; and a factory gauge on its own stone block, tuned to the network and filtered to plain raw iron.
//
// Reads the stock ticker's accurate summary and the gauge's count by script, checks every expected value survived
// intact, and ends asking for the author's judgment with the numbers and a short step to look in game.
// Skipped when Qualia is not installed.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

var TW_A5_QUALE = 'faetouched:a_purity'
var TW_A5_VALUES = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]

TEST_WORLD_TESTS['A5'] = {
  id: 'A5',
  title: 'Create\'s stock keeper and gauge with ten marks',
  from: 'systems suite spike, tier A (B-119 rerun with real qualia)',
  timeout: 20 * 60,
  expect: 5,
  run: function (t) {
    if (!Platform.isLoaded('qualia') || typeof Qualia === 'undefined') { t.done('skipped', 'Qualia is not installed'); return }
    var TwA5Mth = Java.loadClass('net.minecraft.util.Mth')
    var TwA5UUIDUtil = Java.loadClass('net.minecraft.core.UUIDUtil')
    var TwA5PanelSlot = Java.loadClass('com.simibubi.create.content.logistics.factoryBoard.FactoryPanelBlock$PanelSlot')

    var y = t.y
    var vx = t.x + 4, vz = t.z + 6          // vault, packager above it, stock link on the packager's north face
    var tx = t.x + 8, tz = t.z + 6          // stock ticker, with a blaze burner behind it (tz - 1) as the keeper
    var gx = t.x + 11, gz = t.z + 6         // a stone block with the factory gauge on top
    var net = TwA5Mth.createInsecureUUID()
    var ints = TwA5UUIDUtil.uuidToIntArray(net)
    var freq = '{Freq:[I;' + ints[0] + ',' + ints[1] + ',' + ints[2] + ',' + ints[3] + ']}'
    var step = 'placing the vault'

    var read = function () {
      try {
        step = 'reading the stock ticker\'s summary'
        var ticker = t.be(tx, y, tz)
        if (ticker == null) { t.done('error', 'no stock ticker block entity'); return }
        var list = ticker.getAccurateSummary().getStacks()
        var entries = []
        for (var i = 0; i < list.size(); i++) {
          var big = list.get(i)
          var d = t.describe(big.stack)
          if (d.id != 'minecraft:raw_iron') continue
          entries.push({
            stored: Boolean(Qualia.isStored(big.stack, TW_A5_QUALE)),
            purity: Number(Qualia.read(big.stack, TW_A5_QUALE)),
            count: Number(big.count)
          })
        }
        entries.sort(function (a, b) { return a.purity - b.purity })
        step = 'reading the gauge'
        var panel = t.be(gx, y + 1, gz).panels.get(TwA5PanelSlot.TOP_LEFT)
        var gaugeCount = Number(panel.getLevelInStorage())
        var total = 0
        entries.forEach(function (e) { total += e.count })
        var plain = entries.filter(function (e) { return !e.stored && e.purity == 0 })
        var graded = entries.filter(function (e) { return e.stored })
        var seenValues = graded.map(function (e) { return e.purity })
        var valuesMatch = plain.length == 1 && plain[0].count == 64 && graded.length == TW_A5_VALUES.length
        if (valuesMatch) {
          for (var k = 0; k < TW_A5_VALUES.length; k++) {
            if (graded[k].purity != TW_A5_VALUES[k] || graded[k].count != 64) { valuesMatch = false; break }
          }
        }
        var authorStep = 'Right-click the blaze burner behind the stock ticker to see the 11 raw iron entries, and look at the factory gauge beside it (set to plain raw iron). Judge whether what both show is tolerable.'
        t.data({
          quale: TW_A5_QUALE,
          expectedValues: TW_A5_VALUES,
          stockEntriesForRawIron: entries.length,
          entries: entries,
          totalRawIron: total,
          gaugeCountsPlainRawIron: gaugeCount,
          step: authorStep
        })
        t.log('stock list: ' + entries.length + ' entries for raw iron (values ' + JSON.stringify(seenValues) + ', plain ' + plain.length + '), ' + total + ' in all; the gauge set to plain raw iron counts ' + gaugeCount)
        if (entries.length == 0) { t.done('error', 'the stock summary holds no raw iron: the network did not see the vault (link, packager or frequency)'); return }
        if (total != 11 * 64) { t.fail('the network counts ' + total + ' raw iron, not the ' + (11 * 64) + ' in the vault'); return }
        if (!valuesMatch) { t.fail('the stock summary values did not match 1 plain + a_purity 10..100 of 64 each: ' + JSON.stringify(entries)); return }
        if (!panel.isActive()) { t.done('error', 'the gauge\'s panel is not active: it never joined the network'); return }
        if (gaugeCount == 0 && plain.length) { t.done('error', 'the gauge counts 0 while the network holds plain raw iron: it is not reading the network'); return }
        t.judgment('The stock list holds ' + entries.length + ' raw iron entries (1 plain and 10 graded at a_purity 10 to 100, 64 each), and the factory gauge set to plain raw iron counts ' + gaugeCount + ' of ' + total + '. ' + authorStep)
      } catch (err) { t.done('error', 'while ' + step + ': ' + err) }
    }

    try {
      t.setblock(vx, y, vz, 'create:item_vault')
      step = 'loading the vault'
      t.after(10, function () {
        try {
          var vault = t.itemHandler(vx, y, vz)
          if (vault == null) { t.done('error', 'the item vault has no item handler'); return }
          var stacks = [t.stack('minecraft:raw_iron', 64, null)]
          for (var m = 0; m < TW_A5_VALUES.length; m++) {
            var s = t.stack('minecraft:raw_iron', 64, null)
            Qualia.set(s, TW_A5_QUALE, TW_A5_VALUES[m])
            stacks.push(s)
          }
          var refused = 0
          stacks.forEach(function (st) {
            var left = st
            for (var i = 0; i < vault.getSlots() && !left.isEmpty(); i++) left = vault.insertItem(i, left, false)
            refused += left.getCount()
          })
          if (refused) { t.done('error', 'the vault refused ' + refused + ' raw iron while being loaded'); return }
          step = 'placing the packager, stock link, ticker and keeper'
          t.setblock(vx, y + 1, vz, 'create:packager[facing=up]')
          t.setblock(vx, y + 1, vz - 1, 'create:stock_link[face=wall,facing=north]' + freq)
          t.setblock(tx, y, tz, 'create:stock_ticker[facing=south]' + freq)
          t.setblock(tx, y, tz - 1, 'create:blaze_burner[blaze=smouldering,facing=south]')
          step = 'placing the gauge'
          t.setblock(gx, y, gz, 'minecraft:stone')
          t.setblock(gx, y + 1, gz, 'create:factory_gauge[face=floor,facing=south]')
          // Set the gauge up at once, before its first tick, so it never sits with no panel.
          var gauge = t.be(gx, y + 1, gz)
          if (gauge == null) { t.done('error', 'the factory gauge was not placed (no block entity)'); return }
          gauge.addPanel(TwA5PanelSlot.TOP_LEFT, net)
          var panel = gauge.panels.get(TwA5PanelSlot.TOP_LEFT)
          if (panel == null) { t.done('error', 'the gauge has no top-left panel after addPanel'); return }
          panel.setNetwork(net)
          panel.setFilter(t.stack('minecraft:raw_iron', 1, null))
          t.log('network ' + net + '; gauge panel active: ' + panel.isActive())
          step = 'waiting for the network'
          t.after(60, read)
        } catch (err) { t.done('error', 'while ' + step + ': ' + err) }
      })
    } catch (err) { t.done('error', 'while ' + step + ': ' + err) }
  }
}
