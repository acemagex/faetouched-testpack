// PLACEHOLDERS, all of it: the tool and the two stations a survival player needs to bring one staff from a log to a cast (issue
// 125), so that every step can be tried in play. The real tools, stations, shapes, sources and recipes are the author's. What
// belongs to this, and how to take it out: knowledge/technical/suite-bridges/cantrip-log-to-cast.md.

// Needs Cantrip 0.13.0 (it can ask before the work) and Stint 0.21.0 (it takes the staff in the hand, and a player it refuses does
// not hold the station): without either nothing is registered, and the server script does nothing. A Stint from 0.14.0 on is not
// noticed here, but it could put the glyph on another staff the player carries.
var StaffMaking = false
if (Platform.isLoaded('cantrip') && Platform.isLoaded('stint')) {
  try {
    Java.loadClass('dev.acemagex.cantrip.staff.Asking')
    Java.loadClass('dev.acemagex.stint.api.WorkpieceResult')
    StaffMaking = true
  } catch (err) { StaffMaking = false }
}
if (StaffMaking) {
  StartupEvents.registry('block', function (event) {
    var VanillaBlock = Java.loadClass('net.minecraft.world.level.block.Block')
    var BlockProperties = Java.loadClass('net.minecraft.world.level.block.state.BlockBehaviour$Properties')
    var SoundType = Java.loadClass('net.minecraft.world.level.block.SoundType')
    ;['faetouched:cantrip_tracing_table', 'faetouched:cantrip_study'].forEach(function (id) {
      event.createCustom(id, function () { return new VanillaBlock(BlockProperties.of().strength(2.5).sound(SoundType.WOOD)) })
    })
  })

  StartupEvents.registry('item', function (event) {
    var Properties = Java.loadClass('net.minecraft.world.item.Item$Properties')
    var VanillaItem = Java.loadClass('net.minecraft.world.item.Item')
    var BlockItem = Java.loadClass('net.minecraft.world.item.BlockItem')
    var Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var Location = Java.loadClass('net.minecraft.resources.ResourceLocation')
    event.createCustom('faetouched:cantrip_carving_tool', function () { return new VanillaItem(new Properties().stacksTo(1)) })
    ;['faetouched:cantrip_tracing_table', 'faetouched:cantrip_study'].forEach(function (id) {
      event.createCustom(id, function () { return new BlockItem(Registries.BLOCK.get(Location.parse(id)), new Properties()) })
    })
  })
}
