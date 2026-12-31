// Cantrip's first playable staff (systems suite phase 2, B-212; suite/cantrip/docs/api-sketch-0.4.md, section 10): the pack's
// staff and its five cut gems, of Cantrip's own item classes, and the test creatures of the pens. All placeholders with plain
// names. The parts' files are written by prototypes/magic/pack-slice.js, the pens and the ready staves by
// server_scripts/test_world/cantrip_pens.js, the textures by tools/placeholder-art.mjs. With 0.5.0 (B-220, api-sketch-0.5.md, section 9)
// come the workstation, raw gems, the spellbook and seven test curios, and with 0.19.0 the staff workshop's blocks, worked by hand in the
// world (knowledge/gameplay/diegetic-ui/staff-station.md).

// Cantrip before 0.4.0 has no staff to register: with one the pack loads as if none of this were here.
var CantripStaff = null
if (Platform.isLoaded('cantrip')) {
  try { CantripStaff = Java.loadClass('dev.acemagex.cantrip.api.item.StaffItem') } catch (err) { CantripStaff = null }
}
// And before 0.5.0 no workstation.
var CantripStation = null
if (CantripStaff != null) {
  try { CantripStation = Java.loadClass('dev.acemagex.cantrip.api.block.WorkstationBlock') } catch (err) { CantripStation = null }
}
// Before 0.19.0 no workshop: each of its blocks by its name here and the name of its class.
var CantripWorkshop = {}
if (CantripStation != null) {
  ;[['faetouched:cantrip_staff_stand', 'StaffStandBlock'], ['faetouched:cantrip_cutting_block', 'CuttingBlock'], ['faetouched:cantrip_attuning_stone', 'AttuningBlock'], ['faetouched:cantrip_reading_stand', 'ReadingBlock']].forEach(function (b) {
    try { CantripWorkshop[b[0]] = Java.loadClass('dev.acemagex.cantrip.api.block.' + b[1]) } catch (err) { /* an older Cantrip */ }
  })
}
// The old station goes only when the author has played the workshop and says so (staff-station.md, "Changing Over"). Switched on, its name
// is one more name of the staff stand: a station in a world or a chest is a stand then, with all that lay in it. It can't be taken back.
var OLD_STATION_GOES = false
var cantripStationGone = false                                // set as the blocks are registered, which is before the items are
if (CantripStaff != null) {
  StartupEvents.registry('item', function (event) {
    var Properties = Java.loadClass('net.minecraft.world.item.Item$Properties')
    var CutGemItem = Java.loadClass('dev.acemagex.cantrip.api.item.CutGemItem')
    var Attributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
    var Modifiers = Java.loadClass('net.minecraft.world.item.component.ItemAttributeModifiers')
    var Modifier = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
    var SlotGroup = Java.loadClass('net.minecraft.world.entity.EquipmentSlotGroup')
    var VanillaItem = Java.loadClass('net.minecraft.world.item.Item')

    // 2 damage in all (1 more than a bare hand), and the hand's own speed: Better Combat gives it a wand's stab, and keeps a
    // right-click back for most of a swing's cooldown, so a slow staff would hold its own spells up.
    event.createCustom('faetouched:cantrip_staff', function () {
      var melee = Modifiers.builder()
        .add(Attributes.ATTACK_DAMAGE, new Modifier(VanillaItem.BASE_ATTACK_DAMAGE_ID, 1, 'add_value'), SlotGroup.MAINHAND)
        .build()
      return new CantripStaff(new Properties().attributes(melee))
    })
    ;['faetouched:cantrip_gem_j1', 'faetouched:cantrip_gem_j2', 'faetouched:cantrip_gem_j3', 'faetouched:cantrip_gem_j4', 'faetouched:cantrip_gem_j5'].forEach(function (id) {
      event.createCustom(id, function () { return new CutGemItem(new Properties()) })
    })
    if (CantripStation == null) return
    var SpellbookItem = Java.loadClass('dev.acemagex.cantrip.api.item.SpellbookItem')
    var BlockItem = Java.loadClass('net.minecraft.world.item.BlockItem')
    var Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var Location = Java.loadClass('net.minecraft.resources.ResourceLocation')
    if (!cantripStationGone) event.createCustom('faetouched:cantrip_workstation', function () { return new BlockItem(Registries.BLOCK.get(Location.parse('faetouched:cantrip_workstation')), new Properties()) })
    Object.keys(CantripWorkshop).forEach(function (id) {
      event.createCustom(id, function () { return new BlockItem(Registries.BLOCK.get(Location.parse(id)), new Properties()) })
    })
    event.createCustom('faetouched:cantrip_spellbook', function () { return new SpellbookItem(new Properties()) })
    ;['faetouched:cantrip_raw_j1', 'faetouched:cantrip_raw_j2', 'faetouched:cantrip_raw_j3', 'faetouched:cantrip_raw_j4', 'faetouched:cantrip_raw_j5'].forEach(function (id) {
      event.createCustom(id, function () { return new VanillaItem(new Properties()) })
    })
    ;['faetouched:cantrip_o1', 'faetouched:cantrip_o2', 'faetouched:cantrip_o3', 'faetouched:cantrip_r1', 'faetouched:cantrip_r2', 'faetouched:cantrip_r3', 'faetouched:cantrip_r4'].forEach(function (id) {
      event.createCustom(id, function () { return new VanillaItem(new Properties().stacksTo(1)) })
    })
  })

  if (CantripStation != null) {
    StartupEvents.registry('block', function (event) {
      var BlockProperties = Java.loadClass('net.minecraft.world.level.block.state.BlockBehaviour$Properties')
      var SoundType = Java.loadClass('net.minecraft.world.level.block.SoundType')
      if (OLD_STATION_GOES) {
        var Location = Java.loadClass('net.minecraft.resources.ResourceLocation')
        try {
          CantripWorkshop['faetouched:cantrip_staff_stand'].takesOver(Location.parse('faetouched:cantrip_workstation'), Location.parse('faetouched:cantrip_staff_stand'))
          cantripStationGone = true
        } catch (err) {                                       // before Cantrip 0.25.0 what lies in a station would be lost
          console.warn('The old staff station stays: this Cantrip has no stand that can take its place. ' + err)
        }
      }
      if (!cantripStationGone) event.createCustom('faetouched:cantrip_workstation', function () { return new CantripStation(BlockProperties.of().strength(2.5).sound(SoundType.WOOD)) })
      Object.keys(CantripWorkshop).forEach(function (id) {
        event.createCustom(id, function () { return new CantripWorkshop[id](BlockProperties.of().strength(2.5).sound(SoundType.WOOD).noOcclusion()) })
      })
    })
  }

  if (Platform.isLoaded('entityjs')) {
    StartupEvents.registry('entity_type', function (event) {
      var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')

      // A copy inherits neither its class's size nor its attributes, so both are written out: a class that asks for one it
      // lacks would throw. None is a Monster (the test world is Peaceful, where the game removes those), none is of the monster
      // category (Zombies Break Build lets that category dig), none is saved.
      var copy = function (id, of, like, width, height, numbers) {
        var b = event.createCustom(id, of, function (modify) { })
        b.mobCategory('creature')
        b.sized(width, height)
        b.clientTrackingRange(10)
        b.saves(false)
        b.noEggItem()
        b.attributes(function (a) { Object.keys(numbers).forEach(function (k) { a.add(k, numbers[k]) }) })
        if (Platform.isClientEnvironment()) b.setRendererFromType(like)
      }
      copy('faetouched:cantrip_e1', 'net.minecraft.world.entity.animal.Wolf', EntityType.WOLF, 0.6, 0.85, {
        'minecraft:generic.max_health': 20, 'minecraft:generic.armor': 2, 'minecraft:generic.movement_speed': 0.3,
        'minecraft:generic.attack_damage': 2, 'minecraft:generic.follow_range': 16
      })
      copy('faetouched:cantrip_e2', 'net.minecraft.world.entity.animal.IronGolem', EntityType.IRON_GOLEM, 1.4, 2.7, {
        'minecraft:generic.max_health': 60, 'minecraft:generic.armor': 0, 'minecraft:generic.movement_speed': 0.25,
        'minecraft:generic.attack_damage': 2, 'minecraft:generic.follow_range': 16, 'minecraft:generic.knockback_resistance': 1,
        'minecraft:generic.step_height': 1
      })
      copy('faetouched:cantrip_e3', 'net.minecraft.world.entity.animal.Pig', EntityType.PIG, 0.9, 0.9, {
        'minecraft:generic.max_health': 12, 'minecraft:generic.armor': 0, 'minecraft:generic.movement_speed': 0.25,
        'minecraft:generic.attack_damage': 2, 'minecraft:generic.follow_range': 16, 'minecraft:generic.scale': 0.5
      })
      copy('faetouched:cantrip_e4', 'net.minecraft.world.entity.animal.PolarBear', EntityType.POLAR_BEAR, 1.4, 1.4, {
        'minecraft:generic.max_health': 300, 'minecraft:generic.armor': 0, 'minecraft:generic.movement_speed': 0.25,
        'minecraft:generic.attack_damage': 2, 'minecraft:generic.follow_range': 20, 'minecraft:generic.knockback_resistance': 0.5,
        'minecraft:generic.scale': 2
      })
      copy('faetouched:cantrip_minion', 'net.minecraft.world.entity.animal.IronGolem', EntityType.IRON_GOLEM, 1.4, 2.7, {
        'minecraft:generic.max_health': 20, 'minecraft:generic.armor': 0, 'minecraft:generic.movement_speed': 0.3,
        'minecraft:generic.attack_damage': 2, 'minecraft:generic.follow_range': 24, 'minecraft:generic.knockback_resistance': 0.5,
        'minecraft:generic.scale': 0.5
      })
    })
  }
}
