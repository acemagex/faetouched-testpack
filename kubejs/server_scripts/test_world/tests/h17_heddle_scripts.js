// Heddle 0.7.0 from a script (B-123; suite/heddle/docs/testing.md, H17): the binding's new members, called the way a
// pack script calls them, through KubeJS's own conversions ([x, y, z] to a position, a name to an enum constant, text
// to an ID). Most IDs are passed as ResourceLocation objects, and one call in each of two rows (actions,
// playerData) as text: the ID guard reads the main folder's dumps, so the text calls were written by a Node script once the IDs were confirmed on the branch
// (knowledge/maintainer/knowledge-tools.md, "ID Guard & Command Checks"). The rows act through a stand-in player of
// their own (the runner interleaves tests). The PlayerData row needs -Dheddle.test=true, which registers the
// PlayerData test_data; without it that row says skipped.
//   actions        Heddle.actions.mayTouch passes (an ID object and an ID as text); breakBlock with options collects
//                  stone's drop; charge simulates a cost of 1 on a fresh pickaxe (Taken) and a cost that would break it
//                  (WouldBreak); an unknown option and a flag given as text throw; maxHardness 1 refuses stone
//   activities     Heddle.activities.clock answers a number and list answers the player's activities (empty for a stand-in
//                  without the switch, one test_low with it)
//   playerData     Heddle.playerData reads test_data as plain values after Java sets it, by an ID object and by text;
//                  an unknown ID throws
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['H17'] = {
  id: 'H17',
  title: 'Heddle 0.7.0 from a script: Heddle.actions, Heddle.activities, Heddle.playerData',
  from: 'systems suite phase 2a, segment 1 (B-123)',
  timeout: 20 * 20,
  expect: 1,
  run: function (t) {
    if (typeof Heddle === 'undefined') { t.done('skipped', 'Heddle\'s script binding is not loaded'); return }
    if (typeof Heddle.actions === 'undefined') { t.done('skipped', 'Heddle\'s binding has no actions (before 0.7.0)'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var Items = Java.loadClass('net.minecraft.world.item.Items')
    var ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
    var InteractionHand = Java.loadClass('net.minecraft.world.InteractionHand')
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var GameType = Java.loadClass('net.minecraft.world.level.GameType')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    function heddleId(path) { return ResourceLocation.fromNamespaceAndPath('heddle', path) }
    var CAUSE = heddleId('h17')
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('heddle.test') } catch (err) { testRun = false }
    var fake = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000b8'), 'h17_player'))
    fake.setGameMode(GameType.SURVIVAL)
    fake.setPos(80.5, 150, 2.5)
    var spot = [80, 150, 0]
    var spotPos = new BlockPos(80, 150, 0)
    function kind(r) { return String(r).split('[')[0] }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }

    check('actions', function () {
      fake.setItemInHand(InteractionHand.MAIN_HAND, new ItemStack(Items.IRON_PICKAXE))
      level.setBlockAndUpdate(spotPos, Blocks.STONE.defaultBlockState())
      var may = Heddle.actions.mayTouch(fake, spot, 'break', CAUSE)
      // the same with the ID as text, as every page example writes it (KubeJS makes the ResourceLocation)
      var mayText = Heddle.actions.mayTouch(fake, spot, 'break', 'heddle:h17').passed()
      var r = Heddle.actions.breakBlock(fake, spot, CAUSE, { collectDrops: true, maxHardness: 5 })
      var drops = kind(r) == 'Broken' ? r.drops() : null
      var cobble = drops != null && drops.size() == 1 && String(drops.get(0).getItem()) == String(Items.COBBLESTONE)
      var air = level.getBlockState(spotPos).isAir()
      var taken = kind(Heddle.actions.charge(fake, 'main_hand', 1, null, true))
      var pick = fake.getMainHandItem()
      pick.setDamageValue(pick.getMaxDamage() - 1)
      var wouldBreak = kind(Heddle.actions.charge(fake, 'main_hand', 1, null, true))
      var badOption = false
      try { Heddle.actions.breakBlock(fake, spot, CAUSE, { anyTol: true }) } catch (err) { badOption = String(err).indexOf('unknown option') >= 0 }
      var badFlag = false
      try { Heddle.actions.breakBlock(fake, spot, CAUSE, { anyTool: 'false' }) } catch (err) { badFlag = String(err).indexOf('true or false') >= 0 }
      // maxHardness bites: stone (hardness 1.5) under maxHardness 1 is refused and stays
      fake.setItemInHand(InteractionHand.MAIN_HAND, new ItemStack(Items.IRON_PICKAXE))
      level.setBlockAndUpdate(spotPos, Blocks.STONE.defaultBlockState())
      var hard = Heddle.actions.breakBlock(fake, spot, CAUSE, { maxHardness: 1 })
      var tooHard = kind(hard) == 'Refused' && String(hard.reason().getContents().getKey()) == 'heddle.action.too_hard' && !level.getBlockState(spotPos).isAir()
      return may.passed() && mayText && cobble && air && taken == 'Taken' && wouldBreak == 'WouldBreak' && badOption && badFlag && tooHard ? true
        : 'mayTouch ' + may + ', mayTouch by text ' + mayText + ', result ' + r + ', air ' + air + ', charge ' + taken + ' then ' + wouldBreak + ', unknown option refused ' + badOption
          + ', a flag of text refused ' + badFlag + ', stone under maxHardness 1 ' + hard
    }, 'mayTouch passes; breakBlock with collectDrops hands stone\'s cobblestone back and the block is gone; charge simulates Taken, then WouldBreak at 1 point left; an unknown option and a flag given as text throw; stone under maxHardness 1 is refused and stays')

    check('activities', function () {
      var clock = Heddle.activities.clock(fake)
      var acts = Java.loadClass('dev.acemagex.heddle.api.HeddleApi').activities()
      var BeginRequest = Java.loadClass('dev.acemagex.heddle.api.BeginRequest')
      var LOW = heddleId('test_low')
      var want = testRun ? 1 : 0
      var begun = testRun ? kind(acts.begin(fake, BeginRequest.of(LOW, 'h17'))) : 'none'
      if (testRun && begun != 'Started') return 'test_low was not begun under the test switch: ' + begun
      var list = Heddle.activities.list(fake)
      var keyOk = want == 0 || (list.size() > 0 && String(list.get(0).key()) == 'h17')
      if (testRun) acts.get(fake, LOW, 'h17').ifPresent(function (a) { a.end() })
      return typeof clock == 'number' && list.size() == want && keyOk ? true : 'clock ' + clock + ' (' + typeof clock + '), list ' + list + ', want ' + want
    }, 'Heddle.activities.clock answers a number; list answers the activities (one test_low under the test switch, none otherwise)')

    if (!testRun) {
      t.row('playerData', 'skipped', 'the PlayerData test_data is registered only under -Dheddle.test=true')
    } else {
      check('playerData', function () {
        var Test = Java.loadClass('dev.acemagex.heddle.script.TestPlayerData')
        var Value = Java.loadClass('dev.acemagex.heddle.script.TestPlayerData$Value')
        Test.DATA.set(fake, new Value(7, 'seven'))
        var v = Heddle.playerData(fake, heddleId('test_data'))
        var vText = Heddle.playerData(fake, 'heddle:test_data')
        var unknown = false
        try { Heddle.playerData(fake, heddleId('h17_nothing')) } catch (err) { unknown = String(err).indexOf('no PlayerData') >= 0 }
        return v != null && v.count == 7 && v.word == 'seven' && vText != null && vText.count == 7 && unknown ? true : 'value ' + v + ', by text ' + vText + ', unknown ID refused ' + unknown
      }, 'Heddle.playerData reads test_data as plain values ({count: 7, word: "seven"}) after Java sets it, by an ID object and by text; an unknown ID throws')
    }
    level.setBlockAndUpdate(spotPos, Blocks.AIR.defaultBlockState())
    t.fromRows('Heddle 0.7.0 from a script')
  }
}
