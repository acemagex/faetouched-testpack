// E1, the pack's gases on Effluvia (suite/effluvia/docs/testing.md). Rows:
//   registered   every cloud and the collector are the mod's own blocks
//   layers       every layer count of every cloud is placed by /setblock and read back
//   runs         Effluvia runs every gas: a layer goes in at a cell, is read back by name and is taken out again
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

var E1_GASES = ['thistledown', 'steam', 'hydrogen', 'glimmermist', 'bog_miasma', 'carbon_dioxide', 'chlorine', 'condensate', 'zephyr', 'methane',
  'scalding_steam', 'sulfur_dioxide', 'rime', 'argent', 'moonwater_condensate', 'sulfuric_acid_mist', 'vermilion_condensate', 'quicksilver_condensate']

TEST_WORLD_TESTS['E1'] = {
  id: 'E1',
  title: 'Effluvia: the pack\'s eighteen gases',
  from: 'EFF-9',
  timeout: 20 * 20,
  expect: 1,
  run: function (t) {
    if (!Platform.isLoaded('effluvia')) { t.row('registered', 'skipped', 'Effluvia is not installed'); t.fromRows(); return }
    var blocks = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').BLOCK
    var Location = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var CloudBlock = Java.loadClass('dev.acemagex.effluvia.cloud.CloudBlock')
    var CollectorBlock = Java.loadClass('dev.acemagex.effluvia.gear.CollectorBlock')
    var x = t.x + 4, y = t.y + 4, z = t.z + 4
    var row = (name, wrong, good) => { t.row(name, wrong.length == 0 ? 'pass' : 'fail', wrong.length == 0 ? good : wrong.join('; ')) }

    var other = E1_GASES.filter(g => !(blocks.get(Location.parse('faetouched:' + g + '_cloud')) instanceof CloudBlock))
    if (!(blocks.get(Location.parse('faetouched:gas_collector')) instanceof CollectorBlock)) other.push('gas_collector')
    row('registered', other, '18 clouds and the collector')

    var misread = []
    var idle = []
    E1_GASES.forEach(g => {
      var cloud = 'faetouched:' + g + '_cloud'
      for (var n = 1; n <= 8; n++) {
        t.setblock(x, y, z, cloud + '[layers=' + n + ']')
        var got = String(t.state(x, y, z))
        if (got.indexOf(cloud) < 0 || got.indexOf('layers=' + n) < 0) misread.push(cloud + ' ' + n + ' read ' + got)
      }
      t.setblock(x, y, z, 'minecraft:air')
      try {
        var at = t.pos(x, y, z)
        var put = Number(Effluvia.add(t.level, at, 'faetouched:' + g, 1))
        var is = String(Effluvia.gasAt(t.level, at))
        var took = Number(Effluvia.take(t.level, at, 1))
        if (put != 1 || is != 'faetouched:' + g || took != 1) idle.push(g + ': put ' + put + ', read ' + is + ', took ' + took)
      } catch (err) { idle.push(g + ': ' + err) }
      t.setblock(x, y, z, 'minecraft:air')
    })
    row('layers', misread, '144 states placed and read back')
    row('runs', idle, '18 gases put in, read and taken out')
    t.fromRows()
  }
}
