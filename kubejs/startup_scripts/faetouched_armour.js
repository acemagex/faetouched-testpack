// Armour making's first plate (issue 122; knowledge/gameplay/professions/armour-making-slices.md, slice 1): a flat knee plate, hammered
// mark by mark over a ball stake on Anneal's anvil, and what it becomes. Placeholders with plain names, and no recipe makes the flat one:
// `/give @s faetouched:armour_knee_flat`. Its metal and its work are data/faetouched/anneal/.

// Anneal 0.2.0 is the first with plates. With an older one neither item is registered, and the work file is passed over in silence.
if (Platform.isLoaded('anneal') && !/^0\.[01]\./.test(String(Platform.getInfo('anneal').version))) {
  StartupEvents.registry('item', function (event) {
    var VanillaItem = Java.loadClass('net.minecraft.world.item.Item')
    var Properties = Java.loadClass('net.minecraft.world.item.Item$Properties')
    var ids = ['faetouched:armour_knee_flat', 'faetouched:armour_knee']
    ids.forEach(function (id) {
      event.createCustom(id, function () { return new VanillaItem(new Properties()) })
    })
  })
}
