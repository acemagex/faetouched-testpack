// Haft and Helm's first three tools (issue 122; suite/haftandhelm/docs/index.md): a pickaxe, an axe and a sword of parts that
// borrow the game's iron looks, a doublet and a cap that borrow its leather ones, two cloths to line them with, the mending bench, a whetstone and a rag. All
// placeholders with plain names. No recipe makes them: `/haftandhelm kit` gives the tools, `/haftandhelm kit pieces` what they are
// put together from, `/haftandhelm kit armour` the garments and theirs, `/haftandhelm kit cloth` the linings. Their parts, pieces,
// traits, wear and mends are data/faetouched/haftandhelm/.

// Without Haft and Helm 0.2.0 or later (the first with a bench) nothing is registered. Without the mod nothing is logged either.
var HaftBench = null
if (Platform.isLoaded('haftandhelm')) {
  try { HaftBench = Java.loadClass('dev.acemagex.haftandhelm.api.block.MendingBenchBlock') } catch (err) { HaftBench = null }
}
// 0.3.0 is the first that puts tools together from pieces: with an older one there are no pieces, and the two kits that need them
// (loot_table/haft_kit.json, haft_pieces.json) are left out without a word.
var HaftMakes = HaftBench != null && !/^0\.[0-2]\./.test(String(Platform.getInfo('haftandhelm').version))
// 0.4.0 is the first with garments. With an older one the doublet, the cap and their kit (loot_table/haft_armour.json) are left out too.
var HaftWorn = HaftMakes && !/^0\.3\./.test(String(Platform.getInfo('haftandhelm').version))
// 0.5.0 is the first with traits. With an older one the two cloths and their kit (loot_table/haft_cloth.json) are left out too.
var HaftLined = HaftWorn && !/^0\.4\./.test(String(Platform.getInfo('haftandhelm').version))
if (HaftBench != null) {
  StartupEvents.registry('item', function (event) {
    var WearingItem = Java.loadClass('dev.acemagex.haftandhelm.api.item.WearingItem')
    var Properties = Java.loadClass('net.minecraft.world.item.Item$Properties')
    var Components = Java.loadClass('net.minecraft.core.component.DataComponents')
    var Tiers = Java.loadClass('net.minecraft.world.item.Tiers')
    var Digger = Java.loadClass('net.minecraft.world.item.DiggerItem')
    var Sword = Java.loadClass('net.minecraft.world.item.SwordItem')
    var BlockTags = Java.loadClass('net.minecraft.tags.BlockTags')
    var VanillaItem = Java.loadClass('net.minecraft.world.item.Item')
    var BlockItem = Java.loadClass('net.minecraft.world.item.BlockItem')
    var Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var Location = Java.loadClass('net.minecraft.resources.ResourceLocation')

    // Sound, each is the game's own iron tool: its speed, its reach and its blow.
    event.createCustom('faetouched:haft_pickaxe', function () {
      return new WearingItem(new Properties().component(Components.TOOL, Tiers.IRON.createToolProperties(BlockTags.MINEABLE_WITH_PICKAXE)).attributes(Digger.createAttributes(Tiers.IRON, 1, -2.8)))
    })
    event.createCustom('faetouched:haft_axe', function () {
      return new WearingItem(new Properties().component(Components.TOOL, Tiers.IRON.createToolProperties(BlockTags.MINEABLE_WITH_AXE)).attributes(Digger.createAttributes(Tiers.IRON, 6, -3.1)))
    })
    event.createCustom('faetouched:haft_sword', function () {
      return new WearingItem(new Properties().component(Components.TOOL, Sword.createToolProperties()).attributes(Sword.createAttributes(Tiers.IRON, 3, -2.4)))
    })
    // The rag, the two heads that also fly off, and what else the tools are put together from, each by its piece file.
    var plain = ['faetouched:haft_pickaxe_head', 'faetouched:haft_axe_head', 'faetouched:haft_rag']
    if (HaftMakes) {
      plain.push('faetouched:haft_soft_pickaxe_head', 'faetouched:haft_sword_blade', 'faetouched:haft_sword_hilt', 'faetouched:haft_handle', 'faetouched:haft_long_handle', 'faetouched:haft_wedge')
    }
    if (HaftWorn) {
      plain.push('faetouched:haft_doublet_cloth', 'faetouched:haft_plate', 'faetouched:haft_mail')
      var WearingArmor = Java.loadClass('dev.acemagex.haftandhelm.api.item.WearingArmor')
      var ArmorMaterials = Java.loadClass('net.minecraft.world.item.ArmorMaterials')
      var ArmorType = Java.loadClass('net.minecraft.world.item.ArmorItem$Type')
      // On the body they borrow the game's leather, undyed; bare, they protect as it does.
      event.createCustom('faetouched:haft_doublet', function () { return new WearingArmor(ArmorMaterials.LEATHER, ArmorType.CHESTPLATE, new Properties()) })
      event.createCustom('faetouched:haft_cap', function () { return new WearingArmor(ArmorMaterials.LEATHER, ArmorType.HELMET, new Properties()) })
    }
    if (HaftLined) plain.push('faetouched:haft_sea_silk', 'faetouched:haft_moon_silk')
    plain.forEach(function (id) {
      event.createCustom(id, function () { return new VanillaItem(new Properties()) })
    })
    event.createCustom('faetouched:haft_whetstone', function () { return new VanillaItem(new Properties().durability(64)) })
    event.createCustom('faetouched:haft_mending_bench', function () { return new BlockItem(Registries.BLOCK.get(Location.parse('faetouched:haft_mending_bench')), new Properties()) })
  })

  StartupEvents.registry('block', function (event) {
    var BlockProperties = Java.loadClass('net.minecraft.world.level.block.state.BlockBehaviour$Properties')
    var SoundType = Java.loadClass('net.minecraft.world.level.block.SoundType')
    event.createCustom('faetouched:haft_mending_bench', function () { return new HaftBench(BlockProperties.of().strength(2.5).sound(SoundType.WOOD)) })
  })
}
