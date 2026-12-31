// Armour making's sheet of mail (knowledge/gameplay/professions/armour-making-slices.md, slice 2): a board, the loose rings laid on it
// and the sheet they are linked to, by dragging along a lit path (suite/stint/docs/linking.md). Placeholders with plain names. No
// recipe makes them: `/loot give @s loot faetouched:armour_rings_kit` gives them. What is linked and how is
// data/faetouched/stint/{target,sequence}/armour/.

// Without Stint 0.29.0 or later (the first with a board) nothing is registered, and nothing is logged.
var ArmourRingBoard = null
if (Platform.isLoaded('stint')) {
  try { ArmourRingBoard = Java.loadClass('dev.acemagex.stint.api.block.LinkBoardBlock') } catch (err) { ArmourRingBoard = null }
}
if (ArmourRingBoard != null) {
  StartupEvents.registry('item', function (event) {
    var Properties = Java.loadClass('net.minecraft.world.item.Item$Properties')
    var VanillaItem = Java.loadClass('net.minecraft.world.item.Item')
    var BlockItem = Java.loadClass('net.minecraft.world.item.BlockItem')
    var Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var Location = Java.loadClass('net.minecraft.resources.ResourceLocation')
    event.createCustom('faetouched:armour_loose_rings', function () { return new VanillaItem(new Properties()) })
    event.createCustom('faetouched:armour_mail_sheet', function () { return new VanillaItem(new Properties()) })
    event.createCustom('faetouched:armour_ring_board', function () { return new BlockItem(Registries.BLOCK.get(Location.parse('faetouched:armour_ring_board')), new Properties()) })
  })

  StartupEvents.registry('block', function (event) {
    var BlockProperties = Java.loadClass('net.minecraft.world.level.block.state.BlockBehaviour$Properties')
    var SoundType = Java.loadClass('net.minecraft.world.level.block.SoundType')
    var Location = Java.loadClass('net.minecraft.resources.ResourceLocation')
    event.createCustom('faetouched:armour_ring_board', function () {
      return new ArmourRingBoard(BlockProperties.of().strength(1.5).sound(SoundType.WOOD), Location.parse('faetouched:armour/ring_board'))
    })
  })
}
