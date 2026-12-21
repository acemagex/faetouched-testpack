// Showcase test S4: Station 4 — The Quench Forge & Iron Shadow (B-107; prototypes/test-world/showcase.md).
// Verifies the script-registered showcase_iron_shadow condition, blade forging carry rule, quenching via MadeEvent
// in open Moonwater (over amethyst hearth) vs Iron Shadow, and blade attribute modifiers (keen vs brittle vs plain).
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['S4'] = {
  id: 'S4',
  title: 'Showcase S4 (Quench Forge): iron shadow condition, forging, quenching MadeEvent, blade attributes',
  from: 'B-107 showcase (prototypes/test-world/showcase.md)',
  timeout: 20 * 30,
  expect: 3,
  run: function (t) {
    if (!Platform.isLoaded('qualia') || typeof Qualia === 'undefined' || typeof Heddle === 'undefined') {
      t.done('skipped', 'Qualia or Heddle is not loaded')
      return
    }
    var server = t.server
    var level = t.level
    var ra = server.registryAccess()
    var rm = server.getRecipeManager()
    var MadeEvent = Java.loadClass('dev.acemagex.heddle.api.MadeEvent')
    var CraftingInput = Java.loadClass('net.minecraft.world.item.crafting.CraftingInput')
    var ArrayList = Java.loadClass('java.util.ArrayList')
    var P = 'faetouched:showcase_purity', T = 'faetouched:showcase_temper', M = 'faetouched:showcase_marks'

    function bladeDamageBonus(stack) {
      var mods = stack.getAttributeModifiers().modifiers()
      var sum = 0
      for (var i = 0; i < mods.size(); i++) {
        var entry = mods.get(i)
        var mid = entry.modifier().id()
        if (String(mid.getNamespace()) == 'qualia' && String(mid.getPath()).indexOf('effect/faetouched/showcase_blade/') == 0 && String(entry.attribute().getRegisteredName()) == 'minecraft:generic.attack_damage') {
          sum += Number(entry.modifier().amount())
        }
      }
      return sum
    }

    // 1. Place open amethyst hearth on west side of plot and iron block cage on east side
    var openX = t.x + 2, ironX = t.x + 13, z = t.z + 8
    t.setblock(openX, t.y - 1, z, 'minecraft:amethyst_block')
    t.setblock(ironX, t.y, z + 1, 'minecraft:iron_block')

    t.after(3, function () {
      try {
        var shadowCond = Heddle.condition({ type: 'faetouched:showcase_iron_shadow' })
        var openShadow = Heddle.test(shadowCond, Heddle.context(level).position(t.pos(openX, t.y, z)).build())
        var ironShadow = Heddle.test(shadowCond, Heddle.context(level).position(t.pos(ironX, t.y, z)).build())
        t.row('iron shadow condition', !openShadow && ironShadow ? 'pass' : 'fail',
          'open air=' + openShadow + ' (exp false), beside iron_block=' + ironShadow + ' (exp true)')
      } catch (err) { t.row('iron shadow condition', 'error', String(err)) }

      // 2. Quench in open moonwater over amethyst hearth -> keen + moonlit
      try {
        var bIn = Item.of('minecraft:iron_sword', 1)
        Qualia.set(bIn, P, 88); Qualia.set(bIn, T, 'annealed'); Qualia.set(bIn, M, ['silvered'])
        var moon = Fluid.of('faetouched:moonwater', 500)
        Qualia.set(moon, P, 90); Qualia.set(moon, M, ['moonlit', 'strong_ward'])
        var ctxOpen = Heddle.context(level)
          .position(t.pos(openX, t.y, z))
          .item(bIn)
          .itemSubject('blade', bIn)
          .fluidSubject('quench', moon)
          .blockSubject('hearth', t.pos(openX, t.y - 1, z))
          .build()
        var inI = new ArrayList(); inI.add(bIn)
        var inF = new ArrayList(); inF.add(moon)
        var outs = Heddle.outputs().item(bIn.copy()).build()
        var outOpen = MadeEvent.post(twRl('faetouched:showcase_quench'), inI, inF, outs, ctxOpen).items().get(0)
        var tOpen = String(Qualia.written(outOpen, T))
        var mOpen = Qualia.test(outOpen, M, 'has', ['silvered', 'moonlit', 'strong_ward'])
        t.row('quench open moonwater', tOpen == 'keen' && mOpen ? 'pass' : 'fail',
          'temper=' + tOpen + ' (exp keen), marks silvered+moonlit+strong_ward=' + mOpen)

        // 3. Quench poor blade in iron shadow -> brittle
        var bPoor = Item.of('minecraft:iron_sword', 1)
        Qualia.set(bPoor, P, 20); Qualia.set(bPoor, T, 'annealed')
        var plainWater = Fluid.of('minecraft:water', 500)
        var ctxIron = Heddle.context(level)
          .position(t.pos(ironX, t.y, z))
          .item(bPoor)
          .itemSubject('blade', bPoor)
          .fluidSubject('quench', plainWater)
          .blockSubject('hearth', t.pos(ironX, t.y - 1, z))
          .build()
        var inI2 = new ArrayList(); inI2.add(bPoor)
        var inF2 = new ArrayList(); inF2.add(plainWater)
        var outIron = MadeEvent.post(twRl('faetouched:showcase_quench'), inI2, inF2, Heddle.outputs().item(bPoor.copy()).build(), ctxIron).items().get(0)
        var tIron = String(Qualia.written(outIron, T))
        t.row('quench iron shadow', tIron == 'brittle' ? 'pass' : 'fail', 'temper=' + tIron + ' (exp brittle)')

        // 4. Blade attributes: keen positive, brittle -2, plain 0 (normal-world safety!)
        var keenBonus = bladeDamageBonus(outOpen)
        var brittleBonus = bladeDamageBonus(outIron)
        var plainBonus = bladeDamageBonus(Item.of('minecraft:iron_sword', 1))
        t.row('blade attributes', keenBonus >= 7 && brittleBonus == -2 && plainBonus == 0 ? 'pass' : 'fail',
          'keen=' + keenBonus + ' (exp >=7), brittle=' + brittleBonus + ' (exp -2), plain=' + plainBonus + ' (exp 0)')
      } catch (err) { t.row('quench mechanics', 'error', String(err)) }

      // 5. Gated forging recipe
      var forgeHolder = rm.byKey(twRl('faetouched:showcase_forge_blade'))
      if (!forgeHolder.isPresent()) {
        t.row('forge blade recipe', 'skipped', 'gate off: minecraft/local/suite-test.json is absent')
      } else {
        try {
          var s1 = Item.of('faetouched:silver_ingot', 1); Qualia.set(s1, P, 90); Qualia.set(s1, M, ['silvered'])
          var s2 = Item.of('faetouched:silver_ingot', 1); Qualia.set(s2, P, 70)
          var list = new ArrayList(); list.add(s1); list.add(s2); list.add(Item.of('minecraft:stick', 1))
          var forged = forgeHolder.get().value().assemble(CraftingInput.of(1, 3, list), ra)
          var fP = Number(Qualia.read(forged, P))
          var fT = String(Qualia.written(forged, T))
          var fM = Qualia.test(forged, M, 'has', 'silvered')
          t.row('forge blade recipe', fP == 80 && fT == 'annealed' && fM ? 'pass' : 'fail',
            'forged purity=' + fP + ' (exp 80), temper=' + fT + ' (exp annealed), silvered=' + fM)
        } catch (err) { t.row('forge blade recipe', 'error', String(err)) }
      }

      t.fromRows('Station 4 Quench Forge mechanics')
    })
  }
}
