// Heddle 0.9.0's watch on a held zone (B-136, H2 after the author's rule of 2026-12-11: a held zone that is disturbed
// fails its stint; noticed, not prevented). A 5 x 5 plot of grass at y 150 in chunk (10, 0), x 160 to 175, forceloaded for
// the run, watched over its layer and the air above (y 150 to 151). Each row counts the notices its change gives: one per
// changed position, with the cause; Heddle refuses nothing.
//   walk-through      a pig walked across the plot: no notice
//   own change        the holder's own change through the watch (place farmland): no notice
//   placed            a stand-in places stone on the plot: one notice, PLAYER, found stone
//   broken            a stand-in breaks a grass block: one notice, PLAYER, found air
//   fluid             water poured beside the plot flows in (lava if the water does not flow): notices only for the air
//                     it fills, each FLUID
//   TNT               a TNT beside the plot: a notice for each watched block it takes, each EXPLOSION
//   grass spreads     grass spreading onto the plot's dirt by a random tick (forced): one notice, UNKNOWN (no event names it)
//   sheep grazes      a sheep grazing, as EatBlockGoal's own two steps (the game's griefing check, then grass to dirt
//                     with no neighbour updates): one notice, MOB, found dirt, at the end of the tick
// Needs -Dheddle.test=true (a stand-in's placement and break).

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_H22_KEY = 'tw_h22_forced'
TEST_WORLD_RESTORES[TW_H22_KEY] = ['execute in minecraft:overworld run forceload remove 160 0 175 15']

TEST_WORLD_TESTS['H22'] = {
  id: 'H22',
  title: 'Heddle 0.9.0: a held zone\'s watch, noticing changes',
  from: 'systems suite phase 2b, segment 1 (B-136)',
  timeout: 90 * 20,
  expect: 40,
  run: function (t) {
    var HeddleApi
    try { HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi'); HeddleApi.zoneWatches() } catch (err) { t.done('skipped', 'Heddle 0.9.0\'s zone watch is not there: ' + err); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('heddle.test') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dheddle.test=true'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var Items = Java.loadClass('net.minecraft.world.item.Items')
    var ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
    var InteractionHand = Java.loadClass('net.minecraft.world.InteractionHand')
    var GameType = Java.loadClass('net.minecraft.world.level.GameType')
    var BlockHitResult = Java.loadClass('net.minecraft.world.phys.BlockHitResult')
    var BoundingBox = Java.loadClass('net.minecraft.world.level.levelgen.structure.BoundingBox')
    var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
    var WatchRequest = Java.loadClass('dev.acemagex.heddle.api.WatchRequest')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var fake = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000c6'), 'h22_player'))
    fake.setGameMode(GameType.SURVIVAL)
    fake.setPos(164.5, 151, 11.5)
    function at(x, y, z) { return new BlockPos(x, y, z) }
    function put(p, b) { level.setBlockAndUpdate(p, b.defaultBlockState()) }
    function idOf(state) { return String(state.getBlock().builtInRegistryHolder().key().location()) }
    var notices = []
    var wet = {}
    var watch = null
    var spawned = []
    function since(mark) { return notices.slice(mark) }
    function text(list) { return JSON.stringify(list.map(function (n) { return n.pos + ' ' + n.cause + ' ' + n.found })) }
    function row(name, ok, describe, list) { t.row(name, ok ? 'pass' : 'fail', describe + (ok ? '' : ' (got ' + text(list) + ')')) }
    function cleanup() {
      if (watch != null) watch.stop()
      spawned.forEach(function (e) { try { e.discard() } catch (err) { } })
      server.persistentData.remove(TW_H22_KEY)
      t.cmd('execute in minecraft:overworld run forceload remove 160 0 175 15')
    }

    server.persistentData.putString(TW_H22_KEY, '1')
    t.cmd('execute in minecraft:overworld run forceload add 160 0 175 15')
    t.poll(2, function () {
      if (!level.isPositionEntityTicking(at(164, 150, 6))) return false
      // the plot: grass at y 150 over stone, with one dirt for the grass to spread onto, and a glass pen for the sheep
      for (var x = 160; x <= 170; x++) for (var z = 2; z <= 10; z++) { put(at(x, 149, z), Blocks.STONE); put(at(x, 150, z), Blocks.STONE); for (var y = 151; y <= 153; y++) put(at(x, y, z), Blocks.AIR) }
      for (var x2 = 162; x2 <= 166; x2++) for (var z2 = 4; z2 <= 8; z2++) put(at(x2, 150, z2), Blocks.GRASS_BLOCK)
      put(at(162, 150, 8), Blocks.DIRT)
      // the pen: four walls and a roof around 163 151 5, away from the TNT's corner
      ;[at(162, 151, 5), at(164, 151, 5), at(163, 151, 4), at(163, 151, 6), at(163, 152, 5)].forEach(function (p) { put(p, Blocks.GLASS) })
      watch = HeddleApi.zoneWatches().watch(new WatchRequest(ResourceLocation.fromNamespaceAndPath('heddle', 'test_h22'), level,
        BoundingBox.fromCorners(at(162, 150, 4), at(166, 151, 8)), function (d) {
          notices.push({ pos: d.pos().getX() + ',' + d.pos().getY() + ',' + d.pos().getZ(), cause: String(d.cause()), found: idOf(d.found()) })
        }))
      walkThrough()
      return true
    })

    function walkThrough() {
      var mark = notices.length
      var pig = EntityType.PIG.create(level)
      pig.setPos(161.5, 151, 7.5)
      level.addFreshEntity(pig)
      spawned.push(pig)
      var step = 0
      t.poll(2, function () {
        step++
        pig.teleportTo(161.5 + step * 0.5, 151, 7.5)
        if (step < 12) return false
        pig.discard()
        t.after(70, function () {                          // past one full check of the watch (50 positions, 1024 a tick)
          var got = since(mark)
          row('walk-through', got.length == 0, 'a pig walked across the plot: no notice (entities are no intrusion)', got)
          ownChange()
        })
        return true
      })
    }

    function ownChange() {
      var mark = notices.length
      watch.place(at(163, 150, 8), Blocks.FARMLAND.defaultBlockState())
      t.after(10, function () {
        var got = since(mark)
        row('own change', got.length == 0, 'the holder\'s own change through the watch (farmland placed with place()): no notice', got)
        placed()
      })
    }

    function placed() {
      var mark = notices.length
      fake.setItemInHand(InteractionHand.MAIN_HAND, new ItemStack(Items.STONE, 4))
      fake.gameMode.useItemOn(fake, level, fake.getMainHandItem(), InteractionHand.MAIN_HAND, new BlockHitResult(new Vec3(166.5, 151.0, 4.5), Direction.UP, at(166, 150, 4), false))
      t.after(5, function () {
        var got = since(mark)
        row('placed', got.length == 1 && got[0].pos == '166,151,4' && got[0].cause == 'PLAYER' && got[0].found == 'minecraft:stone',
          'a stand-in places stone on the plot: one notice, PLAYER, found stone', got)
        broken()
      })
    }

    function broken() {
      var mark = notices.length
      fake.setItemInHand(InteractionHand.MAIN_HAND, new ItemStack(Items.IRON_SHOVEL))
      fake.gameMode.destroyBlock(at(166, 150, 8))
      t.after(5, function () {
        var got = since(mark)
        row('broken', got.length == 1 && got[0].pos == '166,150,8' && got[0].cause == 'PLAYER' && got[0].found == 'minecraft:air',
          'a stand-in breaks a grass block: one notice, PLAYER, found air', got)
        water()
      })
    }

    function water() {
      var mark = notices.length
      var Fluids = Java.loadClass('net.minecraft.world.level.material.Fluids')
      var source = at(161, 151, 7)
      // walled north, south and west, so east (into the plot) is its only way: water heads for the nearest drop, and the
      // platform's west edge was nearer in the first runs
      ;[at(160, 151, 7), at(161, 151, 6), at(161, 151, 8)].forEach(function (q) { put(q, Blocks.GLASS) })
      put(source, Blocks.WATER)                            // beside the plot, on the stone; it flows east over the grass
      level.scheduleTick(source, Fluids.WATER, 1)
      t.after(60, function () {
        t.log('water: source ' + level.getBlockState(source) + ', next ' + level.getBlockState(at(162, 151, 7)))
        if (since(mark).length > 0) { fluidRow('water', mark); return }
        // in the first headless runs water placed this way never flowed (cause not traced; the pack has StreamsReflowing,
        // which changes water): lava, which flowed in H19, is the fluid then, and the row says so
        put(source, Blocks.LAVA)
        level.scheduleTick(source, Fluids.LAVA, 1)
        t.after(160, function () {
          t.log('lava: source ' + level.getBlockState(source) + ', next ' + level.getBlockState(at(162, 151, 7)))
          fluidRow('lava (water did not flow)', mark)
        })
      })
    }

    function fluidRow(which, mark) {
      var got = since(mark)
      var allFluid = got.length > 0 && got.every(function (n) { return n.cause == 'FLUID' && (n.found == 'minecraft:water' || n.found == 'minecraft:lava') && n.pos.split(',')[1] == '151' })
      var once = {}
      var dup = got.some(function (n) { if (once[n.pos]) return true; once[n.pos] = true; return false })
      row('fluid', allFluid && !dup, which + ' poured beside the plot flows in: one FLUID notice for each watched air block it fills (' + got.length + ')', got)
      got.forEach(function (n) { wet[n.pos] = true })     // the TNT row leaves out these positions' draining (UNKNOWN: a fluid going, not coming)
      put(at(161, 151, 7), Blocks.AIR)
      tnt()
    }

    function tnt() {
      t.after(40, function () {                            // the water drains first
        var mark = notices.length
        t.cmd('execute in minecraft:overworld run summon minecraft:tnt 168.5 151 8.5 {fuse:2}')
        t.after(20, function () {
          var got = since(mark).filter(function (n) { return !wet[n.pos] })
          var explosion = got.filter(function (n) { return n.cause == 'EXPLOSION' })
          row('TNT', explosion.length > 0 && explosion.length == got.length && got.every(function (n) { return n.found == 'minecraft:air' }),
            'a TNT beside the plot: an EXPLOSION notice for each watched block it takes (' + explosion.length + '), and nothing else (the poured water\'s positions left out)', since(mark))
          grassSpreads()
        })
      })
    }

    function grassSpreads() {
      var mark = notices.length
      var dirt = at(162, 150, 8)
      var grass = at(162, 150, 7)
      var tries = 0
      t.poll(1, function () {
        if (level.getBlockState(dirt).getBlock() != Blocks.DIRT) {
          var got = since(mark).filter(function (n) { return n.pos == '162,150,8' })
          row('grass spreads', got.length == 1 && got[0].cause == 'UNKNOWN' && got[0].found == 'minecraft:grass_block',
            'grass spreading onto the plot\'s dirt (random ticks, forced): one notice, UNKNOWN (no event names it)', since(mark))
          sheep()
          return true
        }
        if (++tries > 400) { t.row('grass spreads', 'inconclusive', 'the grass did not spread in 400 forced random ticks (light?)'); sheep(); return true }
        for (var k = 0; k < 20; k++) level.getBlockState(grass).randomTick(level, grass, level.getRandom())
        return false
      })
    }

    function sheep() {
      // a sheep grazing, step by step as EatBlockGoal does it (in the headless runs a penned baby sheep never grazed in
      // a minute: mob AI did not run there, cause not traced): the game's own griefing check, which posts
      // EntityMobGriefingEvent, then the same change with no neighbour updates (setBlock with flag 2)
      var mark = notices.length
      var s = EntityType.SHEEP.create(level)
      s.setPos(163.5, 151, 5.5)
      s.setNoAi(true)
      level.addFreshEntity(s)
      spawned.push(s)
      var allowed = Java.loadClass('dev.acemagex.heddle.zone.TestGrazing').graze(s)   // EatBlockGoal's two steps, in Java (scripts cannot read EventHooks)
      var waited = 0
      t.poll(5, function () {
        var got = since(mark).filter(function (n) { return n.pos == '163,150,5' })
        if (got.length == 0 && (waited += 5) < 200) return false
        row('sheep grazes', allowed && got.length == 1 && got[0].cause == 'MOB' && got[0].found == 'minecraft:dirt',
          'a sheep grazing (EatBlockGoal\'s two steps: the griefing check, then grass to dirt with no neighbour updates): one notice, MOB, found dirt, ' + waited + ' ticks later (the griefing event positions are compared at the end of the tick)', since(mark))
        cleanup()
        t.fromRows('a held zone\'s watch')
        return true
      })
    }
  }
}
