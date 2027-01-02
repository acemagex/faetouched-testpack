// What an iron blank becomes at the smith's anvil, by the pattern at its foot (data/faetouched/anneal/work/, startup_scripts/
// faetouched_smithing.js). Anneal's own rows strike with works of their own; this asks whether the pack's files say what they should:
//   picks    each of the three patterns picks its own work of anneal:blade_blank, no pattern and a stick pick none
//   alike    a head takes the blade's blows and limits, is quenched as it is, and ends with the smith's grades
//   makes    what comes off the anvil is the head of the pack's tool, and the hot piece looks like it
//   recipes  each pattern can be made
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['HH2'] = {
  id: 'HH2', title: 'A pattern at the anvil: a blade, a pickaxe head or an axe head of one blank', from: 'patterns at the anvil', where: 'lab', timeout: 30 * 20, expect: 5,
  run: function (t) {
    if (!Item.exists('anneal:blade_pattern') || !Item.exists('faetouched:haft_pickaxe_head')) { t.done('skipped', 'Anneal 0.3.0 or Haft and Helm is not installed'); return }
    var AnnealData = Java.loadClass('dev.acemagex.anneal.data.AnnealData')
    var Optional = Java.loadClass('java.util.Optional')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var defs = AnnealData.server()
    function item(id) { return Registries.ITEM.get(ResourceLocation.parse(id)) }
    function work(id) { return defs.works().get(ResourceLocation.parse(id)) }
    function picked(pattern) {
      var got = defs.chosen(item('anneal:blade_blank'), pattern == null ? Optional.empty() : Optional.of(item(pattern)))
      return got.isPresent() ? String(got.get()) : 'none'
    }
    function row(name, says, checks) {
      var wrong = []
      try {
        checks(function (what, got, wanted) { if (String(got) != String(wanted)) wrong.push(what + ' ' + got + ', not ' + wanted) })
      } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.row(name, wrong.length ? 'fail' : 'pass', says + (wrong.length ? ' (' + wrong.join('; ') + ')' : ''))
    }
    var HEADS = [['faetouched:pickaxe_head', 'faetouched:pattern_pickaxe_head', 'faetouched:haft_pickaxe_head'], ['faetouched:axe_head', 'faetouched:pattern_axe_head', 'faetouched:haft_axe_head']]

    row('picks', 'each pattern picks its own work, and nothing else picks one', function (is) {
      is('the blade\'s', picked('anneal:blade_pattern'), 'anneal:plain_blade')
      HEADS.forEach(function (h) { is(h[1], picked(h[1]), h[0]) })
      is('no pattern', picked(null), 'none')
      is('a stick', picked('minecraft:stick'), 'none')
    })
    row('alike', 'a head takes the blade\'s blows and limits, and ends with a smith\'s grades', function (is) {
      var blade = work('anneal:plain_blade')
      HEADS.forEach(function (h) {
        is(h[0] + ' as the blade', String(work(h[0]).shaping()), String(blade.shaping()))
        is(h[0] + ' ends with grades', AnnealData.finish(ResourceLocation.parse(h[0])).isPresent(), Platform.isLoaded('qualia'))
      })
    })
    row('makes', 'the heads are those of the pack\'s tools, and the hot piece looks like them', function (is) {
      HEADS.forEach(function (h) {
        is(h[0] + ' makes', String(Registries.ITEM.getKey(work(h[0]).result().item())), h[2])
        is(h[0] + ' looks like', String(Registries.ITEM.getKey(work(h[0]).look())), h[2])
      })
    })
    row('recipes', 'each pattern can be made', function (is) {
      ['faetouched:pattern_blade', 'faetouched:pattern_pickaxe_head', 'faetouched:pattern_axe_head'].forEach(function (id) {
        is(id, t.server.getRecipeManager().byKey(ResourceLocation.parse(id)).isPresent(), true)
      })
    })
    t.fromRows()
  }
}
