// Showcase test S7: Station 7 — The Hunt & Trial Grounds (B-107; prototypes/test-world/showcase.md).
// Verifies dimension-gated spawn rule (bright day rank 0 vs dark night rank 100 in faetouched:testlab, and
// normal-world safety in overworld), quarry scale/health attributes, and Heddle loot table reading this_entity & tool.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['S7'] = {
  id: 'S7',
  title: 'Showcase S7 (Trial Grounds): dimension-gated spawn scaling, overworld safety, graded quarry loot',
  from: 'B-107 showcase (prototypes/test-world/showcase.md)',
  timeout: 20 * 40,
  expect: 5,
  run: function (t) {
    if (!Platform.isLoaded('qualia') || typeof Qualia === 'undefined' || typeof Heddle === 'undefined') {
      t.done('skipped', 'Qualia or Heddle is not loaded')
      return
    }
    var server = t.server
    var level = t.level
    var over = server.overworld()
    var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
    var Attributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
    var P = 'faetouched:showcase_purity', M = 'faetouched:showcase_marks', V = 'faetouched:showcase_vigour'
    var made = []
    t._s7Made = made
    t._s7PrevRank = Number(server.persistentData.getDouble('showcase_rank'))
    t._s7PrevTime = Number(level.getLevelData().getDayTime())

    // Build bright pad (west) and enclosed dark box (east) on plot so combined light differs sharply.
    var bx = t.x + 3, dx = t.x + 12, z = t.z + 8
    t.setblock(bx, t.y - 1, z, 'minecraft:glowstone')
    t.cmd('fill ' + (dx - 2) + ' ' + (t.y + 2) + ' ' + (z - 2) + ' ' + (dx + 2) + ' ' + (t.y + 2) + ' ' + (z + 2) + ' minecraft:obsidian')
    t.cmd('fill ' + (dx - 2) + ' ' + t.y + ' ' + (z - 2) + ' ' + (dx + 2) + ' ' + (t.y + 1) + ' ' + (z - 2) + ' minecraft:obsidian')
    t.cmd('fill ' + (dx - 2) + ' ' + t.y + ' ' + (z + 2) + ' ' + (dx + 2) + ' ' + (t.y + 1) + ' ' + (z + 2) + ' minecraft:obsidian')
    t.cmd('fill ' + (dx - 2) + ' ' + t.y + ' ' + (z - 1) + ' ' + (dx - 2) + ' ' + (t.y + 1) + ' ' + (z + 1) + ' minecraft:obsidian')
    t.cmd('fill ' + (dx + 2) + ' ' + t.y + ' ' + (z - 1) + ' ' + (dx + 2) + ' ' + (t.y + 1) + ' ' + (z + 1) + ' minecraft:obsidian')

    var centre = t.pos(t.x + 8, t.y, t.z + 8)
    var waited = 0
    t.poll(2, function () {
      if (!level.isPositionEntityTicking(centre)) {
        if (++waited > 100) { t.done('error', 'plot chunk never ticked entities'); return true }
        return false
      }
      t.after(6, function () {
        try {
          // 1. Bright day, rank 0
          server.runCommandSilent('time set 6000')
          server.runCommandSilent('weather clear')
          server.persistentData.putDouble('showcase_rank', 0)
          var gBright = EntityType.GOAT.create(level)
          gBright.setPos(bx + 0.5, t.y, z + 0.5)
          gBright.setNoAi(true); gBright.setInvulnerable(true)
          level.addFreshEntity(gBright); made.push(gBright)
          Qualia.spawned(gBright, { type: 'dispenser', seed: 11 })

          // 2. Dark night, rank 100
          server.runCommandSilent('time set 18000')
          server.persistentData.putDouble('showcase_rank', 100)
          var gDark = EntityType.GOAT.create(level)
          gDark.setPos(dx + 0.5, t.y, z + 0.5)
          gDark.setNoAi(true); gDark.setInvulnerable(true)
          level.addFreshEntity(gDark); made.push(gDark)
          Qualia.spawned(gDark, { type: 'dispenser', seed: 11 })

          var vB = Number(Qualia.read(gBright, V))
          var vD = Number(Qualia.read(gDark, V))
          var mB = Qualia.test(gBright, M, 'has', 'silvered')
          var mD = Qualia.test(gDark, M, 'has', 'dusk')
          t.row('spawn scaling', vD >= vB + 4.0 && mB && mD ? 'pass' : 'fail',
            'bright day rank 0 -> vigour ' + vB + ' silvered=' + mB + '; dark night rank 100 -> vigour ' + vD + ' dusk=' + mD)

          // 3. Normal-world safety: goat spawned in minecraft:overworld stays completely plain
          var sp = over.getSharedSpawnPos()
          var gOver = EntityType.GOAT.create(over)
          gOver.setPos(Number(sp.getX()) + 0.5, 150, Number(sp.getZ()) + 0.5)
          gOver.setNoAi(true); gOver.setNoGravity(true); gOver.setInvulnerable(true)
          over.addFreshEntity(gOver); made.push(gOver)
          Qualia.spawned(gOver, { type: 'dispenser', seed: 11 })
          var overPlain = !Qualia.isStored(gOver, V) && !Qualia.isStored(gOver, M)
          t.row('overworld spawn safety', overPlain ? 'pass' : 'fail',
            'overworld goat stored vigour=' + Qualia.isStored(gOver, V) + ', marks=' + Qualia.isStored(gOver, M) + ' (exp false/false)')

          // 4. Quarry attributes follow vigour
          var scaleD = Number(gDark.getAttributeValue(Attributes.SCALE))
          var scaleB = Number(gBright.getAttributeValue(Attributes.SCALE))
          t.row('quarry attributes', scaleD > scaleB && Number(gDark.getMaxHealth()) > Number(gBright.getMaxHealth()) ? 'pass' : 'fail',
            'dark scale=' + scaleD + ' hp=' + gDark.getMaxHealth() + ' vs bright scale=' + scaleB + ' hp=' + gBright.getMaxHealth())

          // 5. Quarry loot table: with wightbane sword vs plain sword
          Qualia.set(gDark, V, 8.0)
          var wBlade = Item.of('minecraft:iron_sword', 1); Qualia.set(wBlade, M, ['wightbane'])
          var dropsGood = scRollLoot(server, level, 'faetouched:showcase_quarry_loot', gDark, null, wBlade)
          var dropsPlain = scRollLoot(server, level, 'faetouched:showcase_quarry_loot', gDark, null, Item.of('minecraft:iron_sword', 1))
          var gotIngotGood = null, gotShardGood = false, gotIngotPlain = null, gotShardPlain = false
          for (var i = 0; i < dropsGood.size(); i++) {
            var st1 = dropsGood.get(i)
            if (twItemId(st1) == 'faetouched:starfall_iron_ingot') gotIngotGood = st1
            if (twItemId(st1) == 'minecraft:amethyst_shard') gotShardGood = true
          }
          for (var j = 0; j < dropsPlain.size(); j++) {
            var st2 = dropsPlain.get(j)
            if (twItemId(st2) == 'faetouched:starfall_iron_ingot') gotIngotPlain = st2
            if (twItemId(st2) == 'minecraft:amethyst_shard') gotShardPlain = true
          }
          var lootOk = gotIngotGood != null && Number(Qualia.read(gotIngotGood, P)) == 80
            && Qualia.test(gotIngotGood, M, 'has', 'moonlit') && gotShardGood
            && gotIngotPlain != null && Number(Qualia.read(gotIngotPlain, P)) == 80
            && !Qualia.test(gotIngotPlain, M, 'has', 'moonlit') && !gotShardPlain
          t.row('quarry loot table', lootOk ? 'pass' : 'fail',
            'wightbane: purity=' + (gotIngotGood ? Qualia.read(gotIngotGood, P) : 'none') + ' moonlit=' + (gotIngotGood ? Qualia.test(gotIngotGood, M, 'has', 'moonlit') : false) + ' bonusShard=' + gotShardGood
            + '; plain: bonusShard=' + gotShardPlain)
        } catch (err) {
          t.row('trial grounds', 'error', String(err))
        }
        t.fromRows('Station 7 Trial Grounds mechanics')
      })
      return true
    })
  },
  cleanup: function (t) {
    if (t._s7Made) t._s7Made.forEach(function (e) { try { e.discard() } catch (err) {} })
    try {
      if (t._s7PrevRank != null) t.server.persistentData.putDouble('showcase_rank', t._s7PrevRank)
      if (t._s7PrevTime != null) t.server.runCommandSilent('time set ' + t._s7PrevTime)
    } catch (err) {}
  }
}
