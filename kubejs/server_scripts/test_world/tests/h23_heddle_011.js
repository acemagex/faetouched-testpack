// Heddle 0.11.0 (B-152, suite/heddle/docs/api-sketch-0.11.md): the zone watch's fixes and a mod's own cause (section 6).
// A strip of test cells at y 150 in chunk (11, 0), x 176 to 190, forceloaded for the run, watched over y 150 to 153.
//   water within      flowing water in a glass cell becomes a source with no event: one notice, UNKNOWN (0.10.0 said
//                     FLUID, telling still and flowing water apart by identity)
//   crop under a mob  wheat grows (forced random ticks) under a villager making the game's griefing check every tick:
//                     with the server setting mob_guess_yields off (the default; the author kept today's behaviour,
//                     2026-12-12), its growth is still put on the villager, MOB, as in 0.10.0
//   cane under a mob  sugar cane grows a block into the air where a villager hangs (no gravity), griefing every tick:
//                     with the setting off, the new cane's notice is MOB, as in 0.10.0
//   a mod's key       a cause noted under heddle:test_h23, then stone set with no event: one notice, OTHER, the key read
//                     back (ZoneDisturbance's seventh component, present exactly with OTHER)
// Needs -Dheddle.test=true (TestGrazing.griefCheck).

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_H23_KEY = 'tw_h23_forced'
TEST_WORLD_RESTORES[TW_H23_KEY] = ['execute in minecraft:overworld run forceload remove 176 0 191 15']

TEST_WORLD_TESTS['H23'] = {
  id: 'H23',
  title: 'Heddle 0.11.0: the zone watch\'s fixes and a mod\'s own cause',
  from: 'systems suite, Heddle 0.11.0 (B-152)',
  timeout: 90 * 20,
  expect: 4,
  run: function (t) {
    var HeddleApi
    try { HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi'); Java.loadClass('dev.acemagex.heddle.api.Claims').USE } catch (err) { t.done('skipped', 'Heddle 0.11.0 is not there: ' + err); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('heddle.test') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dheddle.test=true'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var LiquidBlock = Java.loadClass('net.minecraft.world.level.block.LiquidBlock')
    var Integer = Java.loadClass('java.lang.Integer')
    var BoundingBox = Java.loadClass('net.minecraft.world.level.levelgen.structure.BoundingBox')
    var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
    var WatchRequest = Java.loadClass('dev.acemagex.heddle.api.WatchRequest')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var TestGrazing = Java.loadClass('dev.acemagex.heddle.zone.TestGrazing')
    var KEY = ResourceLocation.fromNamespaceAndPath('heddle', 'test_h23')
    function at(x, y, z) { return new BlockPos(x, y, z) }
    function put(p, b) { level.setBlockAndUpdate(p, b.defaultBlockState()) }
    function idOf(state) { return String(state.getBlock().builtInRegistryHolder().key().location()) }
    var notices = []
    var watch = null
    var spawned = []
    function since(mark) { return notices.slice(mark) }
    function text(list) { return JSON.stringify(list.map(function (n) { return n.pos + ' ' + n.cause + ' ' + n.found + (n.key ? ' ' + n.key : '') })) }
    function row(name, ok, describe, list) { t.row(name, ok ? 'pass' : 'fail', describe + (ok ? '' : ' (got ' + text(list) + ')')) }
    function cleanup() {
      if (watch != null) watch.stop()
      spawned.forEach(function (e) { try { e.discard() } catch (err) { } })
      server.persistentData.remove(TW_H23_KEY)
      t.cmd('execute in minecraft:overworld run forceload remove 176 0 191 15')
    }
    function villagerAt(x, y, z) {
      var v = EntityType.VILLAGER.create(level)
      v.setPos(x, y, z)
      v.setNoAi(true)
      v.setNoGravity(true)
      level.addFreshEntity(v)
      spawned.push(v)
      return v
    }

    server.persistentData.putString(TW_H23_KEY, '1')
    t.cmd('execute in minecraft:overworld run forceload add 176 0 191 15')
    t.poll(2, function () {
      if (!level.isPositionEntityTicking(at(182, 150, 6))) return false
      for (var x = 176; x <= 190; x++) for (var z = 1; z <= 12; z++) { put(at(x, 149, z), Blocks.STONE); put(at(x, 150, z), Blocks.STONE); for (var y = 151; y <= 154; y++) put(at(x, y, z), Blocks.AIR) }
      // the water cell: glass round 178 151 3
      ;[at(177, 151, 3), at(179, 151, 3), at(178, 151, 2), at(178, 151, 4)].forEach(function (p) { put(p, Blocks.GLASS) })
      // the crop: farmland and wheat at 182, a villager standing in the wheat
      put(at(182, 150, 3), Blocks.FARMLAND)
      put(at(182, 151, 3), Blocks.WHEAT)
      // the cane: sand by a walled source, cane on the sand, the air above it watched
      put(at(186, 150, 3), Blocks.SAND)
      ;[at(188, 150, 3), at(187, 150, 2), at(187, 150, 4)].forEach(function (p) { put(p, Blocks.GLASS) })
      put(at(187, 150, 3), Blocks.WATER)
      put(at(186, 151, 3), Blocks.SUGAR_CANE)
      t.after(10, waterWithin)
      return true
    })

    function startWatch() {
      watch = HeddleApi.zoneWatches().watch(new WatchRequest(ResourceLocation.fromNamespaceAndPath('heddle', 'test_h23'), level,
        BoundingBox.fromCorners(at(176, 150, 1), at(190, 153, 12)), function (d) {
          notices.push({ pos: d.pos().getX() + ',' + d.pos().getY() + ',' + d.pos().getZ(), cause: String(d.cause()), found: idOf(d.found()),
            key: d.key().isPresent() ? String(d.key().get()) : '' })
        }))
    }

    function waterWithin() {
      // flowing water set with no updates, the watch started on it, then a source set the same way in the same tick
      var cell = at(178, 151, 3)
      level.setBlock(cell, Blocks.WATER.defaultBlockState().setValue(LiquidBlock.LEVEL, Integer.valueOf(1)), 2)
      startWatch()
      var mark = notices.length
      level.setBlock(cell, Blocks.WATER.defaultBlockState(), 2)
      t.after(20, function () {                            // the shared check passes the whole box in a tick
        var got = since(mark).filter(function (n) { return n.pos == '178,151,3' })
        row('water within', got.length == 1 && got[0].cause == 'UNKNOWN' && got[0].found == 'minecraft:water',
          'flowing water in a watched cell turning to a source with no event: one notice, UNKNOWN (not FLUID)', since(mark))
        cropUnderMob()
      })
    }

    function cropUnderMob() {
      var mark = notices.length
      var crop = at(182, 151, 3)
      var v = villagerAt(182.5, 151, 3.5)
      var tries = 0
      t.poll(1, function () {
        TestGrazing.griefCheck(v)                         // the game's griefing check, as a villager makes it every tick or two
        var before = String(level.getBlockState(crop))
        for (var k = 0; k < 20 && String(level.getBlockState(crop)) == before; k++) level.getBlockState(crop).randomTick(level, crop, level.getRandom())
        if (String(level.getBlockState(crop)) != before) {
          t.after(3, function () {
            var got = since(mark).filter(function (n) { return n.pos == '182,151,3' })
            row('crop under a mob', got.length >= 1 && got.every(function (n) { return n.cause == 'MOB' && n.found == 'minecraft:wheat' }),
              'wheat growing under a villager making the griefing check, mob_guess_yields off (the default): put on the villager, MOB, as in 0.10.0 (' + got.length + ')', since(mark))
            v.discard()
            caneUnderMob()
          })
          return true
        }
        if (++tries > 200) { t.row('crop under a mob', 'inconclusive', 'the wheat did not grow in 200 ticks of forced random ticks'); v.discard(); caneUnderMob(); return true }
        return false
      })
    }

    function caneUnderMob() {
      var mark = notices.length
      var cane = at(186, 151, 3)
      var above = at(186, 152, 3)
      var v = villagerAt(186.5, 152, 3.5)
      var tries = 0
      t.poll(1, function () {
        TestGrazing.griefCheck(v)
        for (var k = 0; k < 20 && level.getBlockState(above).getBlock() != Blocks.SUGAR_CANE; k++) level.getBlockState(cane).randomTick(level, cane, level.getRandom())
        if (level.getBlockState(above).getBlock() == Blocks.SUGAR_CANE) {
          t.after(3, function () {
            var got = since(mark).filter(function (n) { return n.pos == '186,152,3' })
            row('cane under a mob', got.length == 1 && got[0].cause == 'MOB' && got[0].found == 'minecraft:sugar_cane',
              'sugar cane growing into the air where a villager hangs, griefing every tick, mob_guess_yields off: one notice there, MOB, as in 0.10.0', since(mark))
            v.discard()
            modKey()
          })
          return true
        }
        if (++tries > 100) { t.row('cane under a mob', 'inconclusive', 'the cane did not grow in 100 ticks of forced random ticks'); v.discard(); modKey(); return true }
        return false
      })
    }

    function modKey() {
      var mark = notices.length
      var p = at(189, 151, 6)
      HeddleApi.zoneWatches().noteCause(level, p, KEY, null, 2)
      level.setBlock(p, Blocks.STONE.defaultBlockState(), 2)
      t.after(5, function () {
        var got = since(mark).filter(function (n) { return n.pos == '189,151,6' })
        row('a mod\'s key', got.length == 1 && got[0].cause == 'OTHER' && got[0].key == 'heddle:test_h23' && got[0].found == 'minecraft:stone',
          'a cause noted under heddle:test_h23, then stone set with no event: one notice, OTHER, the key read back', since(mark))
        cleanup()
        t.fromRows('Heddle 0.11.0: the zone watch')
      })
    }
  }
}
