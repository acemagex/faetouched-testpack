// The tin vein blocks, the spike and the two quales (B-146; knowledge/apis/suite-stint.md, "The tiered vein"), in the
// overworld, chunk (90, 0), x 1440 to 1455, forceloaded for the run. Every row that says a vein does something has a
// control on the loose tin ore that answers the other way.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_N1_KEY = 'tw_n1_forced'
TEST_WORLD_RESTORES[TW_N1_KEY] = ['execute in minecraft:overworld run forceload remove 1440 0 1455 15']

TEST_WORLD_TESTS['N1'] = {
  id: 'N1',
  title: 'Tin veins: the blocks, their tags and loot, a hand break, the spike and the quales',
  from: 'systems suite segment 5, first half (B-146)',
  timeout: 20 * 30,
  expect: 1,
  run: function (t) {
    var server = t.server
    var level = server.overworld()
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var Registries = Java.loadClass('net.minecraft.core.registries.Registries')
    var Built = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
    var Items = Java.loadClass('net.minecraft.world.item.Items')
    var Block = Java.loadClass('net.minecraft.world.level.block.Block')
    var GameType = Java.loadClass('net.minecraft.world.level.GameType')
    var InteractionHand = Java.loadClass('net.minecraft.world.InteractionHand')
    var Enchantments = Java.loadClass('net.minecraft.world.item.enchantment.Enchantments')
    var Action = Java.loadClass('net.minecraft.network.protocol.game.ServerboundPlayerActionPacket$Action')
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var rl = function (id) { return ResourceLocation.parse(id) }
    var VEINS = [
      { id: 'faetouched:tin_vein', tag: 'faetouched:veins/tin', short: 'tin vein' },
      { id: 'faetouched:deepslate_tin_vein', tag: 'faetouched:veins/deepslate_tin', short: 'deepslate tin vein' }
    ]
    var fake = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000f1'), 'n1_player'))
    var at = function (x, y, z) { return new BlockPos(x, y, z) }
    var blockOf = function (id) { return Built.BLOCK.get(rl(id)) }
    var put = function (p, id) { level.setBlockAndUpdate(p, blockOf(id).defaultBlockState()) }
    var idAt = function (p) { return String(Built.BLOCK.getKey(level.getBlockState(p).getBlock())) }
    var spot = at(1448, 150, 4)
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    function dropsOf(id, tool) {
      var p = at(1448, 150, 8)
      put(p, id)
      fake.setItemInHand(InteractionHand.MAIN_HAND, tool)
      var out = []
      Block.getDrops(level.getBlockState(p), level, p, null, fake, tool).forEach(function (s) {
        out.push(s.getCount() + 'x ' + String(Built.ITEM.getKey(s.getItem())))
      })
      put(p, 'minecraft:air')
      fake.setItemInHand(InteractionHand.MAIN_HAND, ItemStack.EMPTY)
      return out.join(', ')
    }
    function enchanted(key, lvl) {
      var stack = new ItemStack(Items.IRON_PICKAXE)
      stack.enchant(level.registryAccess().registryOrThrow(Registries.ENCHANTMENT).getHolderOrThrow(key), lvl)
      return stack
    }

    server.persistentData.putString(TW_N1_KEY, '1')
    t.cmd('execute in minecraft:overworld run forceload add 1440 0 1455 15')
    t.poll(2, function () {
      if (!level.isPositionEntityTicking(spot)) return false
      VEINS.forEach(function (vein) {
        check(vein.short + ' unbreakable', function () {
          put(spot, vein.id)
          var state = level.getBlockState(spot)
          var speed = Number(state.getDestroySpeed(level, spot))
          var blast = Number(state.getBlock().getExplosionResistance())
          var mining = Number(state.getDestroyProgress(fake, level, spot))
          put(spot, 'faetouched:tin_ore')
          var oreSpeed = Number(level.getBlockState(spot).getDestroySpeed(level, spot))
          return speed == -1 && blast > 1.0e30 && mining == 0 && oreSpeed == 3 ? true
            : 'speed ' + speed + ', blast ' + blast + ', progress ' + mining + ', loose ore speed ' + oreSpeed
        }, 'destroy speed -1, blast resistance past any explosion, no mining progress; the loose ore has speed 3')
        check(vein.short + ' tags', function () {
          put(spot, vein.id)
          var names = []
          level.getBlockState(spot).getTags().forEach(function (tag) { names.push(String(tag.location())) })
          var want = ['minecraft:wither_immune', 'minecraft:dragon_immune', 'create:non_breakable', vein.tag]
          var missing = want.filter(function (n) { return names.indexOf(n) < 0 })
          var bad = names.filter(function (n) { return n.indexOf('c:ores') == 0 || n.indexOf('c:stones') == 0 || n.indexOf('mineable/') >= 0 })
          return missing.length == 0 && bad.length == 0 ? true : 'missing ' + missing + ', banned ' + bad + ' of ' + names
        }, 'carries the two immunity tags, create:non_breakable and its vein tag, and no c:ores, c:stones or mineable tag')
        check(vein.short + ' no item', function () {
          var has = function (id) { return Built.ITEM.keySet().contains(rl(id)) }
          return !has(vein.id) && has('faetouched:tin_ore') ? true
            : 'vein item ' + has(vein.id) + ', ore item ' + has('faetouched:tin_ore')
        }, 'the vein has no item form (the loose ore has one)')
        check(vein.short + ' loot ignores enchantments', function () {
          var bare = dropsOf(vein.id, ItemStack.EMPTY)
          var silk = dropsOf(vein.id, enchanted(Enchantments.SILK_TOUCH, 1))
          var fortune = dropsOf(vein.id, enchanted(Enchantments.FORTUNE, 3))
          var control = dropsOf('faetouched:tin_ore', enchanted(Enchantments.SILK_TOUCH, 1))
          var one = '1x faetouched:raw_tin'
          return bare == one && silk == one && fortune == one && control == '1x faetouched:tin_ore' ? true
            : 'bare [' + bare + '], silk [' + silk + '], fortune [' + fortune + '], loose ore with silk [' + control + ']'
        }, 'one raw tin with no tool, Silk Touch and Fortune III alike; the loose ore with Silk Touch gives itself')
        check(vein.short + ' hand break', function () {
          fake.setPos(1448.5, 150, 5.5)
          fake.setGameMode(GameType.SURVIVAL)
          put(spot, vein.id)
          var top = level.getMaxBuildHeight()
          fake.gameMode.handleBlockBreakAction(spot, Action.START_DESTROY_BLOCK, Direction.UP, top, 1)
          fake.gameMode.handleBlockBreakAction(spot, Action.STOP_DESTROY_BLOCK, Direction.UP, top, 2)
          var survival = idAt(spot)
          fake.setGameMode(GameType.CREATIVE)
          fake.gameMode.handleBlockBreakAction(spot, Action.START_DESTROY_BLOCK, Direction.UP, top, 3)
          var creative = idAt(spot)
          fake.setGameMode(GameType.SURVIVAL)
          return survival == vein.id && creative == 'minecraft:air' ? true : 'after survival ' + survival + ', after creative ' + creative
        }, 'survival mining leaves it standing; a creative player breaks it by hand, as with bedrock')
      })
      check('harvest as a stint does', function () {
        var HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi')
        var BreakRequest = Java.loadClass('dev.acemagex.heddle.api.BreakRequest')
        var cause = rl('faetouched:spike')
        fake.setGameMode(GameType.SURVIVAL)
        put(spot, 'faetouched:tin_vein')
        var refused = HeddleApi.actions().breakBlock(fake, spot, BreakRequest.of(cause).noTool().anyDistance())
        var stays = idAt(spot) == 'faetouched:tin_vein'
        var r = HeddleApi.actions().breakBlock(fake, spot, BreakRequest.of(cause).noTool().anyDistance().collectDrops()
          .allowUnbreakable(function (s) { return s.getBlock() == blockOf('faetouched:tin_vein') }))
        var drops = []
        if (String(r).indexOf('Broken') == 0) r.drops().forEach(function (s) { drops.push(s.getCount() + 'x ' + String(Built.ITEM.getKey(s.getItem()))) })
        return String(refused).indexOf('Refused') == 0 && stays && drops.join() == '1x faetouched:raw_tin' && idAt(spot) == 'minecraft:air' ? true
          : 'without allow ' + refused + ', with allow ' + r + ' drops ' + drops
      }, 'Heddle\'s no-tool break, allowing the vein, takes it and hands back one raw tin; without allowing it, refused')
      check('spike recipe', function () {
        var found = server.getRecipeManager().byKey(rl('faetouched:spike'))
        if (!found.isPresent()) return 'no recipe faetouched:spike'
        var result = found.get().value().getResultItem(level.registryAccess())
        return result.getCount() == 4 && String(Built.ITEM.getKey(result.getItem())) == 'faetouched:spike' ? true : String(result)
      }, 'the recipe faetouched:spike gives four spikes')
      check('quales', function () {
        var stack = new ItemStack(Built.ITEM.get(rl('faetouched:raw_tin')))
        var plain = Number(Qualia.lines(stack).size())
        Qualia.set(stack, 'faetouched:cut', 'clean')
        Qualia.set(stack, 'faetouched:richness', 40)
        var graded = []
        var lines = Qualia.lines(stack)
        for (var i = 0; i < lines.size(); i++) graded.push(String(lines.get(i).getString()))
        var text = graded.join(' | ')
        return plain == 0 && graded.length == 2 && text.indexOf('40%') >= 0 ? true : 'plain lines ' + plain + ', graded ' + text
      }, 'faetouched:cut and faetouched:richness load: plain raw tin shows no line, graded raw tin shows both')
      server.persistentData.remove(TW_N1_KEY)
      t.cmd('execute in minecraft:overworld run forceload remove 1440 0 1455 15')
      t.fromRows('the tin vein blocks, spike and quales')
      return true
    })
  }
}
