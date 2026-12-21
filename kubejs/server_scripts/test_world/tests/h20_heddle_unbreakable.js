// Heddle 0.9.0's break with no tool that may take a protected unbreakable block (B-136, H3; suite/heddle/docs/
// api-sketch-0.9.md, section 6), in a running game, in chunk (9, 0), x 144 to 159, forceloaded for the run. H3's first
// test: whether the game's own break path (ServerPlayerGameMode.destroyBlock) runs whole on a block of destroy speed -1.
//   bedrock refused        without allowUnbreakable, bedrock is refused (heddle.action.unbreakable)
//   bedrock broken         with noTool().allowUnbreakable(is bedrock).anyDistance().collectDrops() it is broken and
//                          the position is air (bedrock drops nothing by loot, so no drops)
//   other unbreakable      allowUnbreakable for bedrock does not let a barrier through
//   no tool, dirt          noTool().collectDrops() breaks dirt and hands back dirt; the iron pickaxe held stays in its
//                          slot with no wear
//   no tool, stone         stone needs a pickaxe for drops, so a no-tool break of it removes it and gives nothing
// Needs -Dheddle.test=true (a stand-in player's break as in H14).

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_H20_KEY = 'tw_h20_forced'
TEST_WORLD_RESTORES[TW_H20_KEY] = ['execute in minecraft:overworld run forceload remove 144 0 159 15']

TEST_WORLD_TESTS['H20'] = {
  id: 'H20',
  title: 'Heddle 0.9.0: a no-tool break that may take a protected unbreakable block',
  from: 'systems suite phase 2b, segment 1 (B-136)',
  timeout: 20 * 20,
  expect: 1,
  run: function (t) {
    var HeddleApi, BreakRequest
    try {
      HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi')
      BreakRequest = Java.loadClass('dev.acemagex.heddle.api.BreakRequest')
      BreakRequest.of(Java.loadClass('net.minecraft.resources.ResourceLocation').fromNamespaceAndPath('heddle', 'x')).noTool()
    } catch (err) { t.done('skipped', 'Heddle 0.9.0\'s no-tool break is not there: ' + err); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('heddle.test') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dheddle.test=true'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var Items = Java.loadClass('net.minecraft.world.item.Items')
    var ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
    var InteractionHand = Java.loadClass('net.minecraft.world.InteractionHand')
    var GameType = Java.loadClass('net.minecraft.world.level.GameType')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var CAUSE = ResourceLocation.fromNamespaceAndPath('heddle', 'test_h20')
    var actions = HeddleApi.actions()
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var fake = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000c5'), 'h20_player'))
    fake.setGameMode(GameType.SURVIVAL)
    fake.setPos(150.5, 150, 6.5)
    function at(x, y, z) { return new BlockPos(x, y, z) }
    function put(p, b) { level.setBlockAndUpdate(p, b.defaultBlockState()) }
    function kind(r) { return String(r).split('[')[0] }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    var isBedrock = function (s) { return s.getBlock() == Blocks.BEDROCK }

    server.persistentData.putString(TW_H20_KEY, '1')
    t.cmd('execute in minecraft:overworld run forceload add 144 0 159 15')
    t.poll(2, function () {
      if (!level.isPositionEntityTicking(at(150, 150, 4))) return false
      var spot = at(150, 150, 4)
      check('bedrock refused', function () {
        put(spot, Blocks.BEDROCK)
        var r = actions.breakBlock(fake, spot, BreakRequest.of(CAUSE).noTool().anyDistance())
        return kind(r) == 'Refused' && String(r).indexOf('heddle.action.unbreakable') >= 0 && level.getBlockState(spot).getBlock() == Blocks.BEDROCK ? true : String(r)
      }, 'without allowUnbreakable bedrock is refused as unbreakable')
      check('bedrock broken', function () {
        put(spot, Blocks.BEDROCK)
        var r = actions.breakBlock(fake, spot, BreakRequest.of(CAUSE).noTool().allowUnbreakable(isBedrock).anyDistance().collectDrops())
        return kind(r) == 'Broken' && level.getBlockState(spot).isAir() ? true : 'result ' + r + ', now ' + level.getBlockState(spot)
      }, 'the game\'s own break runs whole on bedrock (destroy speed -1) when the asker protects it: Broken, and the position is air')
      check('other unbreakable', function () {
        put(spot, Blocks.BARRIER)
        var r = actions.breakBlock(fake, spot, BreakRequest.of(CAUSE).noTool().allowUnbreakable(isBedrock).anyDistance())
        var stays = level.getBlockState(spot).getBlock() == Blocks.BARRIER
        put(spot, Blocks.AIR)
        return kind(r) == 'Refused' && stays ? true : 'result ' + r + ', barrier stays ' + stays
      }, 'allowing bedrock does not let a barrier through')
      check('no tool, dirt', function () {
        var pick = new ItemStack(Items.IRON_PICKAXE)
        fake.setItemInHand(InteractionHand.MAIN_HAND, pick)
        put(spot, Blocks.DIRT)
        var r = actions.breakBlock(fake, spot, BreakRequest.of(CAUSE).noTool().collectDrops())
        var held = fake.getMainHandItem()
        var dirt = 0
        if (kind(r) == 'Broken') r.drops().forEach(function (s) { if (s.getItem() == Items.DIRT) dirt += s.getCount() })
        return kind(r) == 'Broken' && dirt == 1 && held.getItem() == Items.IRON_PICKAXE && held.getDamageValue() == 0 ? true
          : 'result ' + r + ', dirt ' + dirt + ', held ' + held + ' damage ' + held.getDamageValue()
      }, 'dirt broken with no tool hands back one dirt; the iron pickaxe is back in the hand with no wear')
      check('no tool, stone', function () {
        put(spot, Blocks.STONE)
        var r = actions.breakBlock(fake, spot, BreakRequest.of(CAUSE).noTool().collectDrops())
        return kind(r) == 'Broken' && r.drops().isEmpty() && level.getBlockState(spot).isAir() ? true : 'result ' + r
      }, 'stone (which needs a pickaxe for drops) broken with no tool is removed and gives nothing')
      server.persistentData.remove(TW_H20_KEY)
      t.cmd('execute in minecraft:overworld run forceload remove 144 0 159 15')
      t.fromRows('a no-tool break that may take a protected unbreakable block')
      return true
    })
  }
}
