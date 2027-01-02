// Patterns for the smith's anvil (suite/anneal/docs/patterns.md; knowledge/gameplay/professions/smithing-by-colour.md): one stands at
// the anvil's foot and says what an iron blank becomes. Anneal brings the blade's; these two make the heads of Haft and Helm's tools
// (faetouched_haft.js). Their works are data/faetouched/anneal/work/, their recipes server_scripts/faetouched_smithing.js.

// Anneal 0.3.0 is the first with patterns. With an older one neither item is registered, and the two work files are passed over in
// silence: each asks for its pattern first.
if (Platform.isLoaded('anneal') && !/^0\.[0-2]\./.test(String(Platform.getInfo('anneal').version))) {
  StartupEvents.registry('item', function (event) {
    var VanillaItem = Java.loadClass('net.minecraft.world.item.Item')
    var Properties = Java.loadClass('net.minecraft.world.item.Item$Properties')
    var ids = ['faetouched:pattern_pickaxe_head', 'faetouched:pattern_axe_head']
    ids.forEach(function (id) {
      event.createCustom(id, function () { return new VanillaItem(new Properties().stacksTo(1)) })
    })
  })
}
