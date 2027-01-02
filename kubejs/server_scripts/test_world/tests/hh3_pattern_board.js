// Hand and Hearth's pattern board beside Anneal's anvil. Each mod's own rows use a stand-in for the other; only here both are real.
//   recipe   the board can be made
//   picks    a click on a hanging pattern picks it: the anvil goes by it, and a blank would become what the pack's file says
//   swaps    the one laid at the anvil by hand comes back to the player, and the next click takes its place
//   gone     taken down, or its board broken, the anvil has none; what hung there falls, and no copy of it
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['HH3'] = {
  id: 'HH3', title: 'A pattern picked on a board beside the anvil', from: 'patterns at the anvil', where: 'lab', timeout: 30 * 20, expect: 4,
  run: function (t) {
    if (!Item.exists('handandhearth:pattern_board') || !Item.exists('faetouched:pattern_pickaxe_head')) { t.done('skipped', 'Hand and Hearth 0.10.0 or Anneal 0.4.0 is not installed'); return }
    var AnnealData = Java.loadClass('dev.acemagex.anneal.data.AnnealData')
    var Use = Java.loadClass('dev.acemagex.helve.api.Use')
    var Phase = Java.loadClass('dev.acemagex.helve.api.Use$Phase')
    var SurfaceId = Java.loadClass('dev.acemagex.helve.api.SurfaceId')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var ServerPlayer = Java.loadClass('net.minecraft.server.level.ServerPlayer')
    var ClientInformation = Java.loadClass('net.minecraft.server.level.ClientInformation')
    var Fakes = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var GameType = Java.loadClass('net.minecraft.world.level.GameType')
    var InteractionHand = Java.loadClass('net.minecraft.world.InteractionHand')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var Optional = Java.loadClass('java.util.Optional')
    var PICKAXE = 'faetouched:pattern_pickaxe_head', AXE = 'faetouched:pattern_axe_head', BLADE = 'anneal:blade_pattern'
    var X = t.x + 2, Y = t.y, Z = t.z + 2

    // the anvil takes nothing from a machine's stand-in, so this is a player of their own; what they are sent goes nowhere
    var profile = new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000d3'), 'hh3_smith')
    var player = new ServerPlayer(t.server, t.level, profile, ClientInformation.createDefault())
    player.connection = Fakes.get(t.level, profile).connection
    player.setGameMode(GameType.SURVIVAL)
    player.setPos(X + 0.5, Y, Z + 2.5)

    function check(name, says, fn) {
      var wrong = []
      try { fn(function (ok, what) { if (!ok) wrong.push(what) }) } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.row(name, wrong.length ? 'fail' : 'pass', says + (wrong.length ? ' (' + wrong.join('; ') + ')' : ''))
    }
    function hold(id) { player.setItemInHand(InteractionHand.MAIN_HAND, Item.of(id)) }
    function has(id) { return Number(player.getInventory().countItem(Registries.ITEM.get(ResourceLocation.parse(id)))) }
    function click(peg, sneaks) {
      var board = t.be(X + 1, Y, Z)
      player.setShiftKeyDown(!!sneaks)
      var use = new Use(player, new SurfaceId(ResourceLocation.parse('handandhearth:pattern_board'), board.getBlockPos()), 'peg_' + peg, Phase.PRESS)
      var yes = board.mayUse(use).yes()
      if (yes) board.used(use)
      player.setShiftKeyDown(false)
      return yes
    }
    function hangs(peg) { return twItemId(t.be(X + 1, Y, Z).hangs(peg)) }
    function stands() { return twItemId(t.be(X, Y, Z).pattern()) }
    function becomes() {
      var got = AnnealData.server().chosen(Registries.ITEM.get(ResourceLocation.parse('anneal:blade_blank')), Optional.of(t.be(X, Y, Z).pattern().getItem()))
      return got.isPresent() ? String(got.get()) : 'none'
    }

    t.setblock(X, Y, Z, 'anneal:smiths_anvil')
    t.setblock(X + 1, Y, Z, 'handandhearth:pattern_board[facing=south,standing=true]')

    t.after(5, function () {
      check('recipe', 'the board can be made', function (is) {
        is(t.server.getRecipeManager().byKey(ResourceLocation.parse('faetouched:pattern_board')).isPresent(), 'no recipe')
      })
      check('picks', 'a click picks a hanging pattern for the anvil', function (is) {
        var two = [PICKAXE, AXE]
        two.forEach(function (id, peg) { hold(id); is(click(peg), id + ' was not hung up') })
        is(hangs(0) == PICKAXE && hangs(1) == AXE, 'there hang ' + hangs(0) + ' and ' + hangs(1))
        hold('minecraft:stick')
        is(!click(2), 'a stick was hung up')
        hold('anneal:smiths_hammer')
        is(click(0) && stands() == PICKAXE && t.be(X, Y, Z).picked().isPresent(), 'the anvil goes by ' + stands())
        is(becomes() == 'faetouched:pickaxe_head', 'a blank would become ' + becomes())
      })
      check('swaps', 'the last act counts, and what was laid by hand comes back', function (is) {
        player.getInventory().clearContent()
        t.be(X, Y, Z).setPattern(Item.of(BLADE), Direction.SOUTH)
        is(click(1) && stands() == AXE && becomes() == 'faetouched:axe_head', 'after the click the anvil goes by ' + stands())
        is(has(BLADE) == 1 && has(PICKAXE) == 0 && has(AXE) == 0, 'the player has ' + has(BLADE) + ' blade, ' + has(PICKAXE) + ' pickaxe head, ' + has(AXE) + ' axe head')
      })
      player.getInventory().clearContent()
      var down = click(1, true), after = stands(), got = has(AXE)
      click(0)
      var again = stands()
      t.level.destroyBlock(t.pos(X + 1, Y, Z), false)
      var broken = stands()
      t.after(5, function () {
        check('gone', 'taken down or broken with its board, it picks nothing more', function (is) {
          is(down && got == 1 && after == 'minecraft:air', 'taken down the anvil goes by ' + after + ', and the player has ' + got)
          is(again == PICKAXE && broken == 'minecraft:air', 'with the board broken the anvil goes by ' + broken + ' (before: ' + again + ')')
          var AABB = Java.loadClass('net.minecraft.world.phys.AABB'), ItemEntity = Java.loadClass('net.minecraft.world.entity.item.ItemEntity'), fell = 0
          t.level.getEntitiesOfClass(ItemEntity, new AABB(X - 4, Y - 2, Z - 4, X + 5, Y + 4, Z + 5)).forEach(function (e) {
            if (twItemId(e.getItem()) == PICKAXE) fell += Number(e.getItem().getCount())
            e.discard()
          })
          is(fell == 1, fell + ' pickaxe patterns fell')
        })
        t.setblock(X, Y, Z, 'minecraft:air')
        t.fromRows()
      })
    })
  }
}
