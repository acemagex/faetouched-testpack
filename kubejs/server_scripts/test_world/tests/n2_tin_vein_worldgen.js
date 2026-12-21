// The tin vein worldgen (B-146; moved to Lode in B-166). Since B-166 the two vein features are gone and Lode places the
// veins from the pack's files in data/faetouched/lode/vein/, when a chunk is first complete. This test checks the move:
// the biomes hold neither old vein feature (and still hold the loose tin ore's, so the reading itself works), and Lode
// holds both of the pack's ores. What the generator places is judged by L1 over thousands of new chunks.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['N2'] = {
  id: 'N2',
  title: 'Tin vein worldgen: the old vein features are gone from the biomes',
  from: 'systems suite segment 5, first half (B-146); B-166',
  timeout: 20 * 60,
  expect: 1,
  run: function (t) {
    var level = t.server.overworld()
    var Registries = Java.loadClass('net.minecraft.core.registries.Registries')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    function features(biome) {
      var b = level.registryAccess().registryOrThrow(Registries.BIOME).get(ResourceLocation.parse(biome))
      var out = []
      b.getGenerationSettings().features().forEach(function (step) {
        step.stream().forEach(function (h) { var k = h.unwrapKey(); if (k.isPresent()) out.push(String(k.get().location())) })
      })
      return out
    }
    check('old vein features gone', function () {
      var plains = features('minecraft:plains')
      var old = plains.filter(function (f) { return f == 'faetouched:vein_tin' || f == 'faetouched:vein_deepslate_tin' })
      var loose = plains.indexOf('faetouched:ore_tin') >= 0
      return old.length == 0 && loose ? true : 'old features ' + old + ', loose tin ore present ' + loose
    }, 'plains holds neither old vein feature, and still the loose tin ore\'s (the control: the reading finds features)')
    check('Lode holds the pack\'s ores', function () {
      var ResourceKey = Java.loadClass('net.minecraft.resources.ResourceKey')
      var reg = level.registryAccess().registry(ResourceKey.createRegistryKey(ResourceLocation.parse('lode:vein')))
      if (!reg.isPresent()) return 'no lode:vein registry (is Lode installed?)'
      var ids = []
      reg.get().keySet().forEach(function (id) { ids.push(String(id)) })
      var missing = ['faetouched:tin', 'faetouched:deepslate_tin'].filter(function (w) { return ids.indexOf(w) < 0 })
      return missing.length == 0 ? true : 'missing ' + missing + ' among ' + ids
    }, 'the lode:vein registry holds faetouched:tin and faetouched:deepslate_tin')
    t.fromRows('tin vein worldgen')
    return true
  }
}
