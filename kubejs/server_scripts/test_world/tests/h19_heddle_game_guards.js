// Heddle 0.9.0's touch guards asked from the game's own events (B-136, H2; suite/heddle/docs/api-sketch-0.9.md, section
// 7), in a running game. heddle:test_guard guards the positions the rows put in TestTouchGuard.guarded, as a stint
// guards a vein: every GAME question there is refused, and a SUITE one unless its asker is heddle:test_harvest. In chunk
// (8, 0), x 128 to 143, forceloaded for the run.
//   suite asks          mayTouch at a guarded block: the harvest asker passes, another asker is refused (origin SUITE)
//   stand-in break      a stand-in's own break (ServerPlayerGameMode.destroyBlock, as a player's and a deployer's:
//                       Create's DeployerHandler.tryHarvestBlock posts the same BreakEvent through
//                       CommonHooks.fireBlockBreak with its stand-in) is refused and the block stays; the guard was
//                       asked GAME BREAK heddle:game/break
//   own break           breakBlock with the harvest asker breaks the guarded block: asked as SUITE, and the BreakEvent of
//                       Heddle's own break not asked again as GAME
//   explosion           a TNT between a guarded and an unguarded dirt block: the guarded one stays, the other goes
//   placement           a stand-in placing stone into a guarded position is refused (asked GAME PLACE, placing
//                       minecraft:stone); into an unguarded one it is placed
//   lava onto water     lava flowing down onto a guarded water source: the stone it would make is refused (its state
//                       set back), so the water stays water; an unguarded pair makes stone. (Lava beside water is not
//                       used: water flows into lava, a fluid spread, which this build does not guard.)
//   fluid spread        not guarded: the author ruled out a server-side mixin (2026-12-11); a held zone that is
//                       disturbed fails its stint instead (Stint's to notice); the row says skipped
// Needs -Dheddle.test=true (the test guard, a stand-in's placement).

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_H19_KEY = 'tw_h19_forced'
TEST_WORLD_RESTORES[TW_H19_KEY] = ['execute in minecraft:overworld run forceload remove 128 0 143 15']

TEST_WORLD_TESTS['H19'] = {
  id: 'H19',
  title: 'Heddle 0.9.0: touch guards asked from the game\'s events',
  from: 'systems suite phase 2b, segment 1 (B-136)',
  timeout: 40 * 20,
  expect: 1,
  run: function (t) {
    var HeddleApi, Guard
    try {
      HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi')
      Guard = Java.loadClass('dev.acemagex.heddle.action.TestTouchGuard')
      Java.loadClass('dev.acemagex.heddle.api.GameCauses')
    } catch (err) { t.done('skipped', 'Heddle 0.9.0\'s game guards are not there: ' + err); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('heddle.test') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dheddle.test=true: no test guard'); return }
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
    var TouchActor = Java.loadClass('dev.acemagex.heddle.api.TouchActor$Player')
    var TouchKind = Java.loadClass('dev.acemagex.heddle.api.TouchKind')
    var BreakRequest = Java.loadClass('dev.acemagex.heddle.api.BreakRequest')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var actions = HeddleApi.actions()
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var fake = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000c4'), 'h19_player'))
    fake.setGameMode(GameType.SURVIVAL)
    fake.setPos(134.5, 150, 6.5)
    var OTHER = ResourceLocation.fromNamespaceAndPath('heddle', 'test_other')
    function at(x, y, z) { return new BlockPos(x, y, z) }
    function put(p, b) { level.setBlockAndUpdate(p, b.defaultBlockState()) }
    function kind(r) { return String(r).split('[')[0] }
    function askedOf(p) { var out = []; Guard.asked.forEach(function (s) { out.push(String(s)) }); return out.join('; ') }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    function guard(p) { Guard.guarded.add(p) }
    function cleanup() {
      Guard.guarded.clear()
      Guard.asked.clear()
      server.persistentData.remove(TW_H19_KEY)
      t.cmd('execute in minecraft:overworld run forceload remove 128 0 143 15')
    }

    server.persistentData.putString(TW_H19_KEY, '1')
    t.cmd('execute in minecraft:overworld run forceload add 128 0 143 15')
    Guard.guarded.clear()
    Guard.asked.clear()
    t.poll(2, function () {
      if (!level.isPositionEntityTicking(at(130, 150, 2))) return false
      rows()
      return true
    })

    function rows() {
      var stone = at(130, 150, 2)
      put(stone, Blocks.STONE)
      guard(stone)
      check('suite asks', function () {
        var yes = actions.mayTouch(new TouchActor(fake), level, stone, TouchKind.BREAK, Guard.HARVEST)
        var no = actions.mayTouch(new TouchActor(fake), level, stone, TouchKind.BREAK, OTHER)
        var seen = askedOf()
        return yes.passed() && !no.passed() && seen.indexOf('SUITE BREAK heddle:test_harvest none') >= 0 && seen.indexOf('SUITE BREAK heddle:test_other none') >= 0 ? true
          : 'harvest ' + yes + ', other ' + no + ', asked ' + seen
      }, 'at a guarded block the harvest asker passes and another is refused, both asked as SUITE')
      Guard.asked.clear()
      check('stand-in break', function () {
        fake.setItemInHand(InteractionHand.MAIN_HAND, new ItemStack(Items.IRON_PICKAXE))
        var broke = fake.gameMode.destroyBlock(stone)
        var stays = level.getBlockState(stone).getBlock() == Blocks.STONE
        var seen = askedOf()
        return !broke && stays && seen.indexOf('GAME BREAK heddle:game/break none') >= 0 ? true : 'broke ' + broke + ', stays ' + stays + ', asked ' + seen
      }, 'a stand-in\'s own break of a guarded block is refused (the BreakEvent a player\'s break and a deployer\'s punch post), the block stays, asked GAME BREAK')
      Guard.asked.clear()
      check('own break', function () {
        var r = actions.breakBlock(fake, stone, BreakRequest.of(Guard.HARVEST))
        var seen = askedOf()
        return kind(r) == 'Broken' && level.getBlockState(stone).isAir() && seen.indexOf('GAME') < 0 ? true : 'result ' + r + ', asked ' + seen
      }, 'Heddle\'s own break with the harvest asker breaks the guarded block, asked as SUITE only (its BreakEvent not asked again as GAME)')
      // explosion: a TNT with a guarded dirt block west of it and an unguarded one east
      var westDirt = at(133, 150, 10)
      var eastDirt = at(135, 150, 10)
      put(westDirt, Blocks.DIRT)
      put(eastDirt, Blocks.DIRT)
      guard(westDirt)
      t.cmd('execute in minecraft:overworld run summon minecraft:tnt 134.5 150 10.5 {fuse:2}')
      t.after(15, function () {
        check('explosion', function () {
          var west = level.getBlockState(westDirt).getBlock() == Blocks.DIRT
          var east = level.getBlockState(eastDirt).isAir()
          return west && east ? true : 'guarded stays ' + west + ', unguarded gone ' + east
        }, 'a TNT between a guarded and an unguarded dirt block takes the unguarded one only')
        placementRows()
      })
    }

    function placementRows() {
      Guard.asked.clear()
      var floor = at(138, 149, 2)
      var guardedSpot = at(138, 150, 2)
      var floor2 = at(140, 149, 2)
      var freeSpot = at(140, 150, 2)
      put(floor, Blocks.STONE)
      put(floor2, Blocks.STONE)
      guard(guardedSpot)
      fake.setPos(139.5, 150, 4.5)
      check('placement', function () {
        fake.setItemInHand(InteractionHand.MAIN_HAND, new ItemStack(Items.STONE, 8))
        fake.gameMode.useItemOn(fake, level, fake.getMainHandItem(), InteractionHand.MAIN_HAND, new BlockHitResult(new Vec3(138.5, 150.0, 2.5), Direction.UP, floor, false))
        fake.gameMode.useItemOn(fake, level, fake.getMainHandItem(), InteractionHand.MAIN_HAND, new BlockHitResult(new Vec3(140.5, 150.0, 2.5), Direction.UP, floor2, false))
        var guardedEmpty = level.getBlockState(guardedSpot).isAir()
        var freePlaced = level.getBlockState(freeSpot).getBlock() == Blocks.STONE
        var seen = askedOf()
        return guardedEmpty && freePlaced && seen.indexOf('GAME PLACE heddle:game/place minecraft:stone') >= 0 ? true
          : 'guarded empty ' + guardedEmpty + ', free placed ' + freePlaced + ', asked ' + seen
      }, 'a stand-in placing stone into a guarded position is refused (asked GAME PLACE, placing minecraft:stone); the unguarded position takes it')
      // lava flowing down onto water: the guarded water stays water, the unguarded one becomes stone
      var water = at(132, 150, 13)
      var lava = at(132, 151, 13)
      var water2 = at(138, 150, 13)
      var lava2 = at(138, 151, 13)
      ;[at(131, 150, 13), at(133, 150, 13), at(132, 150, 12), at(132, 150, 14), at(132, 149, 13),
        at(137, 150, 13), at(139, 150, 13), at(138, 150, 12), at(138, 150, 14), at(138, 149, 13),
        at(131, 151, 13), at(133, 151, 13), at(132, 151, 12), at(132, 151, 14),
        at(137, 151, 13), at(139, 151, 13), at(138, 151, 12), at(138, 151, 14)].forEach(function (q) { put(q, Blocks.STONE) })
      guard(water)
      put(water, Blocks.WATER)
      put(water2, Blocks.WATER)
      put(lava, Blocks.LAVA)
      put(lava2, Blocks.LAVA)
      t.after(60, function () {
        check('lava onto water', function () {
          var guardedWater = level.getBlockState(water).getBlock() == Blocks.WATER
          var freeStone = level.getBlockState(water2).getBlock() == Blocks.STONE
          var seen = askedOf()
          return guardedWater && freeStone && seen.indexOf('GAME PLACE heddle:game/fluid minecraft:stone') >= 0 ? true
            : 'guarded still water ' + guardedWater + ' (' + level.getBlockState(water) + '), unguarded stone ' + freeStone + ' (' + level.getBlockState(water2) + '), asked ' + seen
        }, 'lava flowing down onto a guarded water source makes no stone there (asked GAME PLACE heddle:game/fluid placing minecraft:stone, its state set back); onto unguarded water it makes stone')
        t.row('fluid spread', 'skipped', 'not guarded, by the author\'s rule (2026-12-11): a held zone that is disturbed fails its stint instead; no server-side mixin')
        cleanup()
        t.fromRows('touch guards from the game\'s events')
      })
    }
  }
}
