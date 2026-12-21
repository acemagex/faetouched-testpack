// Showcase test S3: Station 3 — The Fae-Touched Paddock (B-107; prototypes/test-world/showcase.md).
// Verifies cow breeding inheritance & vigour-curved moonlit mutation, normal-world safety (two plain cows stay
// plain), sheep vigour inheritance, livestock scale/health/uncureable-regeneration effects, and asks for visual
// judgment of the three tint modes, emissive overlay and glow through stone when a player is present.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['S3'] = {
  id: 'S3',
  title: 'Showcase S3 (Fae Paddock): breeding mutation, plain safety, livestock scale & regen, look by eye',
  from: 'B-107 showcase (prototypes/test-world/showcase.md)',
  timeout: 20 * 35,
  expect: 5,
  run: function (t) {
    if (!Platform.isLoaded('qualia') || typeof Qualia === 'undefined' || typeof Heddle === 'undefined') {
      t.done('skipped', 'Qualia or Heddle is not loaded')
      return
    }
    var level = t.level
    var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
    var MobEffects = Java.loadClass('net.minecraft.world.effect.MobEffects')
    var EffectCures = Java.loadClass('net.neoforged.neoforge.common.EffectCures')
    var Attributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
    var M = 'faetouched:showcase_marks', V = 'faetouched:showcase_vigour'
    var made = []
    t._s3Made = made

    function mk(type, dx, dz) {
      var e = EntityType[type].create(level)
      e.setPos(t.x + dx + 0.5, t.y, t.z + dz + 0.5)
      e.setNoAi(true); e.setInvulnerable(true); e.setNoGravity(true)
      level.addFreshEntity(e)
      made.push(e)
      return e
    }

    var centre = t.pos(t.x + 8, t.y, t.z + 8)
    var waited = 0
    t.poll(2, function () {
      if (!level.isPositionEntityTicking(centre)) {
        if (++waited > 100) { t.done('error', 'plot chunk never ticked entities'); return true }
        return false
      }
      try {
        // 1. Cow breeding: silver + dusk high vigour -> mean vigour + moonlit mutation (repeatable by seed)
        var cowA = mk('COW', 2, 4), cowB = mk('COW', 4, 4), calf = mk('COW', 6, 4)
        Qualia.set(cowA, M, ['silvered']); Qualia.set(cowA, V, 8.5)
        Qualia.set(cowB, M, ['dusk']); Qualia.set(cowB, V, 8.5)
        var passA = '', passB = '', gotMoon = false, vigourOk = true
        for (var seed = 1; seed <= 12; seed++) {
          Qualia.clear(calf, M); Qualia.clear(calf, V)
          Qualia.breed(cowA, cowB, calf, { seed: seed })
          var m1 = Qualia.test(calf, M, 'has', 'moonlit')
          if (m1) gotMoon = true
          if (Math.abs(Number(Qualia.read(calf, V)) - 8.5) > 0.05) vigourOk = false
          passA += m1 ? '1' : '0'
        }
        for (var seed2 = 1; seed2 <= 12; seed2++) {
          Qualia.clear(calf, M); Qualia.clear(calf, V)
          Qualia.breed(cowA, cowB, calf, { seed: seed2 })
          passB += Qualia.test(calf, M, 'has', 'moonlit') ? '1' : '0'
        }
        t.row('cow breeding mutation', gotMoon && vigourOk && passA == passB ? 'pass' : 'fail',
          'moonlit appeared=' + gotMoon + ', vigour 8.5 kept=' + vigourOk + ', seeded sequence=' + passA + ' vs ' + passB)

        // 2. Normal-world safety: two plain cows breed a plain calf
        var pA = mk('COW', 2, 8), pB = mk('COW', 4, 8), pCalf = mk('COW', 6, 8)
        Qualia.breed(pA, pB, pCalf, { seed: 1 })
        var plainOk = !Qualia.isStored(pCalf, M) && !Qualia.isStored(pCalf, V)
        t.row('plain cows stay plain', plainOk ? 'pass' : 'fail',
          'plain parents produced stored marks=' + Qualia.isStored(pCalf, M) + ', vigour=' + Qualia.isStored(pCalf, V))

        // 3. Livestock attributes (scale + max_health) and uncureable regeneration
        var stunted = mk('COW', 8, 8)
        Qualia.set(stunted, V, 1.5)
        var highScale = Number(cowA.getAttributeValue(Attributes.SCALE))
        var lowScale = Number(stunted.getAttributeValue(Attributes.SCALE))
        var highHp = Number(cowA.getMaxHealth())
        var hadRegen = cowA.hasEffect(MobEffects.REGENERATION)
        cowA.removeEffectsCuredBy(EffectCures.MILK)
        var afterMilk = cowA.hasEffect(MobEffects.REGENERATION)
        t.row('livestock effects', highScale > 1.15 && lowScale < 0.9 && highHp > 15 && hadRegen && afterMilk ? 'pass' : 'fail',
          'highScale=' + highScale + ', lowScale=' + lowScale + ', highMaxHp=' + highHp + ', regenBeforeMilk=' + hadRegen + ', afterMilk=' + afterMilk)

        // 4. Sheep breeding mean vigour
        var sA = mk('SHEEP', 10, 4), sB = mk('SHEEP', 12, 4), lamb = mk('SHEEP', 14, 4)
        Qualia.set(sA, V, 9.0); Qualia.set(sA, M, ['moonlit'])
        Qualia.set(sB, V, 5.0)
        Qualia.breed(sA, sB, lamb, { seed: 3 })
        var lVig = Number(Qualia.read(lamb, V))
        t.row('sheep breeding', Math.abs(lVig - 7.0) < 0.05 ? 'pass' : 'fail', 'lamb vigour=' + lVig + ' (exp 7.0)')
      } catch (err) {
        t.row('paddock mechanics', 'error', String(err))
        t.fromRows('Station 3 Fae Paddock')
        return true
      }

      if (t.server.getPlayerList().getPlayers().size() > 0) {
        t.judgment('Station 3 mechanics passed. Visit /testworld showcase Station 3 and check: do the three cows show colourise, hue_shift and multiply tints with giant vs stunted scale, does the silver cow glow through the stone wall, and does a moonlit calf show emissive stripes?')
      } else {
        t.row('look by eye', 'skipped', 'headless server: judge tints, emissive overlay and glow through stone in single-player at /testworld showcase')
        t.fromRows('Station 3 Fae Paddock mechanics')
      }
      return true
    })
  },
  cleanup: function (t) {
    if (t._s3Made) t._s3Made.forEach(function (e) { try { e.discard() } catch (err) {} })
  }
}
