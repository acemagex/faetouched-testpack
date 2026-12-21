// Showcase test S8: Station 8 — The Veil-Gate Finale (B-107; prototypes/test-world/showcase.md).
// Verifies Sentinel score outcome (qualia:set_quale_from_score), multi-quale Sentinel attributes and glowing,
// Sentinel loot table combining dying entity vigour and weapon purity, conversion spawn rule (and plain safety),
// on_death keep+then vs clear declarations, and asks for visual/respawn judgment when a player is present.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['S8'] = {
  id: 'S8',
  title: 'Showcase S8 (Veil-Gate Finale): Sentinel score & attributes, trophy loot, conversion rule, on_death rules',
  from: 'B-107 showcase (prototypes/test-world/showcase.md)',
  timeout: 20 * 35,
  expect: 4,
  run: function (t) {
    if (!Platform.isLoaded('qualia') || typeof Qualia === 'undefined' || typeof Heddle === 'undefined') {
      t.done('skipped', 'Qualia or Heddle is not loaded')
      return
    }
    var server = t.server
    var level = t.level
    var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
    var Attributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
    var MobEffects = Java.loadClass('net.minecraft.world.effect.MobEffects')
    var P = 'faetouched:showcase_purity', M = 'faetouched:showcase_marks', V = 'faetouched:showcase_vigour'
    var made = []
    t._s8Made = made

    var centre = t.pos(t.x + 8, t.y, t.z + 8)
    var waited = 0
    t.poll(2, function () {
      if (!level.isPositionEntityTicking(centre)) {
        if (++waited > 100) { t.done('error', 'plot chunk never ticked entities'); return true }
        return false
      }
      try {
        // 1. Sentinel score outcome + multi-quale attributes + server glowing
        var golem = EntityType.IRON_GOLEM.create(level)
        golem.setPos(t.x + 8.5, t.y, t.z + 8.5)
        golem.setNoAi(true); golem.setInvulnerable(true); golem.setNoGravity(true)
        level.addFreshEntity(golem); made.push(golem)
        var out = Heddle.outcome([
          { type: 'qualia:set_quale_from_score', quale: V, carrier: 'entity' },
          { type: 'qualia:set_quale', quale: M, carrier: 'entity', value: ['moonlit', 'silvered'] }
        ])
        Heddle.apply(out, Heddle.context(level).entity(golem).score(0.9).build(), Heddle.outputs().build())
        var gVig = Number(Qualia.read(golem, V))
        var gHp = Number(golem.getMaxHealth())
        var gScale = Number(golem.getAttributeValue(Attributes.SCALE))
        var gGlow = golem.hasEffect(MobEffects.GLOWING)
        // Base 100 + 9.0*12 (108) + moonlit 20 = 228
        t.row('sentinel score & attributes', Math.abs(gVig - 9.0) < 0.05 && gHp >= 225 && gScale > 1.25 && gGlow ? 'pass' : 'fail',
          'vigour=' + gVig + ' (exp 9.0), maxHp=' + gHp + ' (exp 228), scale=' + gScale + ', glowing=' + gGlow)

        // 2. Sentinel loot table reads both dying Sentinel vigour and weapon purity
        var blade = Item.of('minecraft:iron_sword', 1); Qualia.set(blade, P, 88)
        var drops = scRollLoot(server, level, 'faetouched:showcase_sentinel_loot', golem, null, blade)
        var trophy = drops.size() > 0 ? drops.get(0) : null
        var tPur = trophy ? Number(Qualia.read(trophy, P)) : -1
        var tMarks = trophy ? Qualia.test(trophy, M, 'has', ['silvered', 'moonlit', 'royal_ward']) : false
        t.row('sentinel trophy loot', trophy != null && twItemId(trophy) == 'faetouched:argetlam_ingot' && tPur == 89 && tMarks ? 'pass' : 'fail',
          'trophy purity=' + tPur + ' (exp 89 = floor(9*6 + 88*0.4)), marks=' + tMarks)

        // 3. Conversion spawn rule fires when showcase_vigour present and leaves plain witch untouched
        var witchGraded = EntityType.WITCH.create(level)
        Qualia.set(witchGraded, V, 5.0)
        Qualia.spawned(witchGraded, { type: 'conversion' })
        var wV = Number(Qualia.read(witchGraded, V))
        var wDusk = Qualia.test(witchGraded, M, 'has', 'dusk')
        var witchPlain = EntityType.WITCH.create(level)
        Qualia.spawned(witchPlain, { type: 'conversion' })
        var wPlainOk = !Qualia.isStored(witchPlain, V) && !Qualia.isStored(witchPlain, M)
        t.row('conversion spawn rule', Math.abs(wV - 7.0) < 0.05 && wDusk && wPlainOk ? 'pass' : 'fail',
          'graded witch -> vigour ' + wV + ' (exp 7.0) dusk=' + wDusk + '; plain witch stayed plain=' + wPlainOk)

        // 4. Player on_death definitions: showcase_vigour keep+then, showcase_marks clear
        var QualiaApi = Java.loadClass('dev.acemagex.qualia.api.QualiaApi')
        var qV = QualiaApi.quale(twRl(V)), qM = QualiaApi.quale(twRl(M))
        var vDeath = qV.isPresent() && qV.get().onDeath().keep() && qV.get().onDeath().then().isPresent()
        var mDeath = qM.isPresent() && !qM.get().onDeath().keep()
        t.row('on_death declarations', vDeath && mDeath ? 'pass' : 'fail',
          'vigour keep+then=' + vDeath + ', marks clear=' + mDeath)
      } catch (err) {
        t.row('finale mechanics', 'error', String(err))
        t.fromRows('Station 8 Finale')
        return true
      }

      if (t.server.getPlayerList().getPlayers().size() > 0) {
        t.judgment('Station 8 mechanics passed. Run /testworld showcase, walk through to Station 8, offer your Starfall Iron to fight the Veil Sentinel (gold glow over white, amethyst colourise, flame burst), then ring the Mortality Bell after drinking a Moonlit Draught to verify Vigour halves and Marks clear on respawn.')
      } else {
        t.row('finale & respawn by eye', 'skipped', 'headless server: judge Sentinel look and Mortality Bell respawn in single-player at /testworld showcase')
        t.fromRows('Station 8 Veil-Gate Finale mechanics')
      }
      return true
    })
  },
  cleanup: function (t) {
    if (t._s8Made) t._s8Made.forEach(function (e) { try { e.discard() } catch (err) {} })
  }
}
