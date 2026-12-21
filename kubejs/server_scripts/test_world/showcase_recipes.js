// B-107 Showcase (The Veilwright's Court; prototypes/test-world/showcase.md):
// All showcase recipes sit behind the same local test gate as H4, H12 and H13
// (minecraft/local/suite-test.json, closed by default and git-ignored), so a normal
// world never loads any of them. Every recipe uses an explicit faetouched:showcase_* ID
// and removes no vanilla or pack recipes.

var SHOWCASE_GATE_ON = (function () {
  try {
    var text = String(JsonIO.readString('local/suite-test.json'))
    return text != 'null' && text.length > 0
  } catch (err) { return false }
})()

if (SHOWCASE_GATE_ON) {
  ServerEvents.recipes(function (event) {
    if (typeof Qualia == 'undefined') {
      console.error('[showcase] Qualia is not loaded; skipping showcase recipes')
      return
    }
    var P = 'faetouched:showcase_purity'
    var C = 'faetouched:showcase_cut'
    var M = 'faetouched:showcase_marks'

    function guarded(name, make) {
      try { make() } catch (err) { console.error('[showcase] recipe ' + name + ' failed: ' + err) }
    }

    // Station 1: Ore Yard & Assay Bench
    guarded('showcase_refine_silver', function () {
      event.shapeless('faetouched:silver_ingot', [
        '#faetouched:showcase_silver_ores',
        '#faetouched:showcase_silver_ores',
        'minecraft:coal'
      ]).id('faetouched:showcase_refine_silver').modifyResult('faetouched:showcase_refine_silver')
    })
    guarded('showcase_trim_silver', function () {
      event.stonecutting(
        'faetouched:silver_sheet',
        Qualia.ingredient('faetouched:silver_ingot', [
          { quale: P, at_least: 80 },
          { quale: C, exactly: 'clean' }
        ])
      ).id('faetouched:showcase_trim_silver')
    })

    // Station 2: Moonwell & Alchemical Basin (Create mixing + spout filling with graded fluids)
    guarded('showcase_wash_silver', function () {
      event.recipes.create.mixing('faetouched:argetlam_ingot', [
        Qualia.ingredient('faetouched:silver_ingot', { quale: P, at_least: 50 }),
        'minecraft:amethyst_shard',
        Qualia.sizedFluid('faetouched:moonwater', { quale: P, at_least: 75 }, 250)
      ]).id('faetouched:showcase_wash_silver')
    })
    guarded('showcase_moon_phial', function () {
      event.recipes.create.filling('minecraft:honey_bottle', [
        'minecraft:glass_bottle',
        Qualia.sizedFluid('faetouched:moonwater', { quale: P, at_least: 75 }, 250)
      ]).id('faetouched:showcase_moon_phial')
    })

    // Station 4: Quench Forge (blade blank from two Station 1 silver ingots + stick)
    guarded('showcase_forge_blade', function () {
      event.shaped('minecraft:iron_sword', ['S', 'S', 'T'], {
        S: 'faetouched:silver_ingot',
        T: 'minecraft:stick'
      }).id('faetouched:showcase_forge_blade').modifyResult('faetouched:showcase_forge_blade')
    })

    // Station 5: Sigil Bench & Warding Lectern (twins, has/lacks, stored, pick_each, smithing, ward binding)
    guarded('showcase_seal_pure', function () {
      event.shapeless('faetouched:sidhe_silver_ingot', [
        Qualia.ingredient('faetouched:silver_ingot', { quale: P, at_least: 75 }),
        'minecraft:lapis_lazuli'
      ]).id('faetouched:showcase_seal_pure').modifyResult('faetouched:showcase_seal_pure')
    })
    guarded('showcase_seal_dross', function () {
      event.shapeless('faetouched:lead_ingot', [
        Qualia.ingredient('faetouched:silver_ingot', { quale: P, at_most: 74 }),
        'minecraft:lapis_lazuli'
      ]).id('faetouched:showcase_seal_dross')
    })
    guarded('showcase_attune_moon', function () {
      event.shapeless('faetouched:sidhe_silver_ingot', [
        Qualia.ingredient('faetouched:sidhe_silver_ingot', { quale: M, has: 'moonlit' }),
        'minecraft:amethyst_shard'
      ]).id('faetouched:showcase_attune_moon').modifyResult('faetouched:showcase_attune_moon')
    })
    guarded('showcase_attune_plain', function () {
      event.shapeless('faetouched:sidhe_silver_ingot', [
        Qualia.ingredient('faetouched:sidhe_silver_ingot', { quale: M, lacks: 'moonlit' }),
        'minecraft:amethyst_shard'
      ]).id('faetouched:showcase_attune_plain').modifyResult('faetouched:showcase_attune_plain')
    })
    guarded('showcase_assay_graded', function () {
      event.shapeless('faetouched:silver_nugget', [
        Qualia.ingredient('faetouched:silver_ingot', { quale: P, stored: true }),
        'minecraft:flint'
      ]).id('faetouched:showcase_assay_graded')
    })
    guarded('showcase_assay_plain', function () {
      event.shapeless('faetouched:lead_nugget', [
        Qualia.ingredient('faetouched:silver_ingot', { quale: P, stored: false }),
        'minecraft:flint'
      ]).id('faetouched:showcase_assay_plain')
    })
    guarded('showcase_fae_lot', function () {
      event.shapeless('minecraft:amethyst_shard', [
        'minecraft:amethyst_shard',
        'minecraft:amethyst_shard',
        'minecraft:lapis_lazuli'
      ]).id('faetouched:showcase_fae_lot').modifyResult('faetouched:showcase_fae_lot')
    })
    guarded('showcase_bind_ward', function () {
      event.shapeless('minecraft:iron_sword', [
        'minecraft:iron_sword',
        'faetouched:sidhe_silver_ingot'
      ]).id('faetouched:showcase_bind_ward').modifyResult('faetouched:showcase_bind_ward')
    })
    guarded('showcase_smith_talisman', function () {
      event.recipes.minecraft.smithing_transform(
        'minecraft:prismarine_shard',
        'minecraft:netherite_upgrade_smithing_template',
        Qualia.ingredient('faetouched:silver_sheet', { quale: P, at_least: 75 }),
        'minecraft:amethyst_shard'
      ).id('faetouched:showcase_smith_talisman')
    })
    guarded('showcase_charge_talisman', function () {
      event.shapeless('minecraft:prismarine_shard', [
        'minecraft:prismarine_shard',
        'faetouched:silver_ingot'
      ]).id('faetouched:showcase_charge_talisman').modifyResult('faetouched:showcase_charge_talisman')
    })

    // Station 6: Tailor's Loom & Armour Lining (3 wool + string so it never collides with vanilla carpet)
    guarded('showcase_weave_lining', function () {
      event.shapeless('minecraft:white_carpet', [
        'minecraft:white_wool',
        'minecraft:white_wool',
        'minecraft:white_wool',
        'minecraft:string'
      ]).id('faetouched:showcase_weave_lining').modifyResult('faetouched:showcase_weave_lining')
    })
    guarded('showcase_line_helmet', function () {
      event.shapeless('minecraft:iron_helmet', [
        'minecraft:iron_helmet',
        'minecraft:white_carpet'
      ]).id('faetouched:showcase_line_helmet').modifyResult('faetouched:showcase_line_helmet')
    })
    guarded('showcase_line_chestplate', function () {
      event.shapeless('minecraft:iron_chestplate', [
        'minecraft:iron_chestplate',
        'minecraft:white_carpet'
      ]).id('faetouched:showcase_line_chestplate').modifyResult('faetouched:showcase_line_chestplate')
    })
  })

  // Register Qualia.carry callbacks for every showcase crafting recipe with a carry rule.
  var SHOWCASE_CARRY_RECIPES = [
    'faetouched:showcase_refine_silver',
    'faetouched:showcase_forge_blade',
    'faetouched:showcase_seal_pure',
    'faetouched:showcase_attune_moon',
    'faetouched:showcase_attune_plain',
    'faetouched:showcase_fae_lot',
    'faetouched:showcase_bind_ward',
    'faetouched:showcase_charge_talisman',
    'faetouched:showcase_weave_lining',
    'faetouched:showcase_line_helmet',
    'faetouched:showcase_line_chestplate'
  ]

  SHOWCASE_CARRY_RECIPES.forEach(function (targetId) {
    ServerEvents.modifyRecipeResult(targetId, function (event) {
      var out = event.item
      try {
        if (typeof Qualia != 'undefined') out = Qualia.carry(targetId, event.grid, event.item)
      } catch (err) {
        console.error('[showcase] carry failed for ' + targetId + ': ' + err)
      }
      event.success(out)
    })
  })
}
