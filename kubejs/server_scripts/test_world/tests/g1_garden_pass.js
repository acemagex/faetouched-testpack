// What the author's garden pass stands on (issue 124; prototypes/suite-plan/author-test-list.md): a stand-in player runs
// /function faetouched:try/garden, and Trellis's own rules say whether what it gives can be played to the win. That a
// staked, begun and tended garden is won is Trellis's own test (its rows garden-sockets, garden-ring and garden-win).
//   kit     from creative the player comes to survival, with one tool and four different seeds
//   field   12 by 12 blocks of grass, short grass standing on it, may be staked from corner to corner
//   begin   those four seeds may begin a garden there, and none is a crossbreed that must be won first
//   win     two of them breed what the pass names for the mana it names, and one round of it wins
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['G1'] = {
  id: 'G1', title: 'The garden pass: what the command gives can be staked, begun and won', from: 'issue 124',
  timeout: 20 * 10, expect: 1,
  run: function (t) {
    if (!Platform.isLoaded('trellis')) { t.done('skipped', 'Trellis is not loaded'); return }
    var Tool = Java.loadClass('dev.acemagex.trellis.core.world.GardeningTool')
    var Seeds = Java.loadClass('dev.acemagex.trellis.core.world.SeedItem')
    var Data = Java.loadClass('dev.acemagex.trellis.core.world.TrellisData')
    var Begin = Java.loadClass('dev.acemagex.trellis.core.rules.BeginCheck')
    var Fakes = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var GameType = Java.loadClass('net.minecraft.world.level.GameType')
    var ArrayList = Java.loadClass('java.util.ArrayList')
    var SIZE = 12, x = t.x + 2, z = t.z + 2, ground = t.y - 1

    t.cmd('fill ' + [x, ground, z, x + SIZE - 1, ground, z + SIZE - 1].join(' ') + ' minecraft:grass_block')
    t.setblock(x + 3, t.y, z + 3, 'minecraft:short_grass')
    var player = Fakes.get(t.level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000c1'), 'g1_gardener'))
    var bag = player.getInventory()
    bag.clearContent()
    player.setGameMode(GameType.CREATIVE)
    player.setPos(x + 6.5, t.y, z - 0.5)
    t.server.getCommands().performPrefixedCommand(player.createCommandSourceStack().withPermission(2).withSuppressedOutput(), 'function faetouched:try/garden')

    t.after(2, function () {
      var tools = 0, four = new ArrayList(), names = []
      for (var i = 0; i < bag.getContainerSize(); i++) {
        var stack = bag.getItem(i), id = twItemId(stack)
        if (id == 'trellis:gardening_tool') tools += Number(stack.getCount())
        if (id == 'trellis:seed') { four.add(String(Seeds.species(stack))); names.push(String(Seeds.species(stack))) }
      }
      bag.clearContent()
      var mode = String(player.gameMode.getGameModeForPlayer().getName())
      t.row('kit', tools == 1 && names.length == 4 && mode == 'survival' ? 'pass' : 'fail', tools + ' tool, seeds: ' + names.join(', ') + '; ' + mode)

      var stake = Tool.stakeProblem(t.level, t.pos(x, ground, z), t.pos(x + SIZE - 1, ground, z + SIZE - 1))
      t.row('field', stake == null ? 'pass' : 'fail', stake == null ? 'may be staked' : 'refused: ' + stake)

      var data = Data.get()
      var check = Begin.check(four, SIZE, SIZE, data)
      var bredOnly = names.filter(function (s) { return data.pairs().isCrossbreed(s) })
      t.row('begin', check.ok() && !bredOnly.length ? 'pass' : 'fail', (check.ok() ? 'tier ' + check.plan().tier() : 'refused: ' + check.refused()) + (bredOnly.length ? '; to be won first: ' + bredOnly.join(', ') : ''))

      var child = data.pairs().child('faetouched:dewcap', 'faetouched:glimmerbean')
      var bred = child.isPresent() ? String(child.get()) : 'nothing'
      var price = child.isPresent() ? Number(data.settings().prices().brushPerDifficulty()) * Number(data.species(bred).get().difficulty()) : -1
      var rounds = check.ok() ? Number(check.plan().tierDef().rounds()) : -1
      var brought = names.indexOf('faetouched:dewcap') >= 0 && names.indexOf('faetouched:glimmerbean') >= 0
      t.row('win', brought && bred == 'faetouched:moonbell' && price == 30 && rounds == 1 ? 'pass' : 'fail', 'Dewcap and Glimmerbean, ' + (brought ? 'both given' : 'NOT both given') + ', breed ' + bred + ' for ' + price + ' mana; rounds to grow: ' + rounds)
      t.fromRows('What the garden pass stands on')
    })
  }
}
