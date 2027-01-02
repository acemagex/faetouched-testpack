// What a smith's grades do for a tool of parts (knowledge/gameplay/professions/grades-by-craft.md; the trait files forged_*.json
// and temper_*.json in data/faetouched/haftandhelm/trait/). A sword and a pickaxe are put together from a graded blade or head, and
// each is held against the same tool of an ungraded piece:
//   plain        an ungraded one is the game's own iron tool, and its edge wears by 1 for each block
//   sword ...    how hard it hits and how long its edge lasts, for each grade in the table
//   pickaxe ...  how fast it digs, how long its edge lasts, and how long its head sits tight
//   ungraded     a blade straight from the anvil with no grade on it, and one that is only pure, are as plain as any
//   mining level the finest head breaks no more than the plain one
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['HH1'] = {
  id: 'HH1', title: 'Grades of metal: how hard a tool hits, how fast it digs, how long it lasts', from: 'grades in use', where: 'lab', timeout: 30 * 20, expect: 5,
  run: function (t) {
    if (!Platform.isLoaded('haftandhelm') || !Platform.isLoaded('anneal')) { t.done('skipped', 'Haft and Helm or Anneal is not installed'); return }
    var level = t.server.overworld()
    var ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
    var TagParser = Java.loadClass('net.minecraft.nbt.TagParser')
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var GameType = Java.loadClass('net.minecraft.world.level.GameType')
    var Fakes = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var smith = Fakes.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000f1'), 'hh1_smith'))
    smith.setGameMode(GameType.SURVIVAL)
    var STONE = Blocks.STONE.defaultBlockState(), OBSIDIAN = Blocks.OBSIDIAN.defaultBlockState(), at = new BlockPos(0, 200, 0)
    var LEVELS = { untempered: 1, straw: 2, bronze: 3, purple: 4, blue: 5 }

    // A piece as the anvil leaves it. What is at its quale's lowest is never stored.
    function piece(id, forging, temper, purity) {
      var values = []
      if (forging) values.push('"anneal:forging":' + forging)
      if (temper && temper != 'untempered') values.push('"anneal:temper":' + LEVELS[temper])
      if (purity) values.push('"anneal:purity":' + purity)
      return '{id:"' + id + '",count:1' + (values.length ? ',components:{"qualia:values":{format:1,values:{' + values.join(',') + '}}}' : '') + '}'
    }
    function tool(id, made) {
      var stack = ItemStack.parseOptional(level.registryAccess(), TagParser.parseTag('{id:"' + id + '",count:1,components:{"haftandhelm:made_of":[' + made + ']}}'))
      if (stack.isEmpty()) throw new Error('no ' + id + ' of ' + made)
      return stack
    }
    function sword(blade) { return tool('faetouched:haft_sword', '{place:"blade",item:' + blade + '},{place:"hilt",item:{id:"faetouched:haft_sword_hilt",count:1}}') }
    function pickaxe(head) {
      return tool('faetouched:haft_pickaxe', '{place:"head",item:' + head + '},{place:"haft",item:{id:"faetouched:haft_handle",count:1}},{place:"joint",item:{id:"faetouched:haft_wedge",count:1}}')
    }
    // The whole blow: a hand's own 1, what is added to it, and what multiplies that.
    function hits(stack) {
      var sum = 1, times = 1
      var all = stack.getAttributeModifiers().modifiers()
      for (var n = 0; n < all.size(); n++) {
        var e = all.get(n), amount = Number(e.modifier().amount())
        if (String(e.attribute().getRegisteredName()) != 'minecraft:generic.attack_damage') continue
        if (String(e.modifier().operation()).toLowerCase().indexOf('total') >= 0) times *= 1 + amount
        else sum += amount
      }
      return sum * times
    }
    function digs(stack) { return Number(stack.getDestroySpeed(STONE)) }
    // What a block of stone does to that part.
    function wear(stack, part) {
      var used = stack.copy()
      used.mineBlock(level, STONE, at, smith)
      var found = new RegExp(part + ':\\{wear:([0-9.]+)').exec(String(used.save(level.registryAccess())))
      return found == null ? 0 : Number(found[1])
    }
    function near(got, wanted) { return Math.abs(got - wanted) < 0.002 * Math.max(1, wanted) }
    function row(name, says, checks) {
      var wrong = []
      try {
        checks(function (what, got, wanted) { if (!near(got, wanted)) wrong.push(what + ' ' + got + ', not ' + wanted) })
      } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.row(name, wrong.length ? 'fail' : 'pass', says + (wrong.length ? ' (' + wrong.join('; ') + ')' : ''))
    }

    var plainSword, plainPick
    row('plain', 'an ungraded sword hits for 6 and digs as iron, and a block costs its edge 1', function (is) {
      plainSword = sword(piece('faetouched:haft_sword_blade'))
      plainPick = pickaxe(piece('faetouched:haft_pickaxe_head'))
      is('a blow', hits(plainSword), 6)
      is('digging', digs(plainPick), 6)
      is('the edge', wear(plainPick, 'edge'), 1)
      is('the head', wear(plainPick, 'head'), 0.6)
    })
    if (plainSword == null || plainPick == null) { t.done('fail', 'no plain tool to hold the others against'); return }

    // Written out from the page, not worked out as the files do: forging, temper, its bite, the edge's life, the head's.
    var TABLE = [
      [10, 'untempered', 1.1, 0.4125, 0.825],
      [0, 'straw', 1.1, 0.5625, 0.75],
      [50, 'purple', 1, 1.125, 1.125],
      [50, 'bronze', 1.05, 0.9844, 1.125],
      [95, 'straw', 1.1, 1.0969, 1.4625],
      [95, 'blue', 0.95, 1.95, 1.4625],
      [100, 'purple', 1, 1.5, 1.5]
    ]
    TABLE.forEach(function (g) {
      var of = 'forged ' + g[0] + '%, ' + g[1]
      row('sword ' + of, 'hits ' + g[2] + ' times as hard, its edge lasts ' + g[3] + ' times as long', function (is) {
        var it = sword(piece('faetouched:haft_sword_blade', g[0], g[1]))
        is('a blow', hits(it) / hits(plainSword), g[2])
        is('the edge', wear(plainSword, 'edge') / wear(it, 'edge'), g[3])
      })
      row('pickaxe ' + of, 'digs ' + g[2] + ' times as fast, its edge lasts ' + g[3] + ' times as long and its head sits ' + g[4] + ' times as long', function (is) {
        var it = pickaxe(piece('faetouched:haft_pickaxe_head', g[0], g[1]))
        is('digging', digs(it) / digs(plainPick), g[2])
        is('a blow', hits(it) / hits(plainPick), 1)
        is('the edge', wear(plainPick, 'edge') / wear(it, 'edge'), g[3])
        is('the head', wear(plainPick, 'head') / wear(it, 'head'), g[4])
      })
    })

    row('ungraded', 'a blade of the anvil with no grade, and one that is only pure, are as plain as any', function (is) {
      [piece('anneal:plain_blade'), piece('anneal:plain_blade', 0, null, 80)].forEach(function (blade) {
        is('a blow', hits(sword(blade)), 6)
        is('the edge', wear(sword(blade), 'edge'), wear(plainSword, 'edge'))
      })
    })
    row('from the anvil', 'a graded blade of Anneal is read as the pack\'s own is, and its Purity changes nothing', function (is) {
      is('in the tag', ItemStack.parseOptional(level.registryAccess(), TagParser.parseTag(piece('anneal:plain_blade'))).hasTag('faetouched:smith_blades') ? 1 : 0, 1)
      is('the anvil\'s', hits(sword(piece('anneal:plain_blade', 95, 'straw'))), 6.6)
      is('the pack\'s, pure', hits(sword(piece('faetouched:haft_sword_blade', 95, 'straw', 80))), 6.6)
      is('the anvil\'s, pure', hits(sword(piece('anneal:plain_blade', 95, 'straw', 80))), 6.6)
      is('its edge', wear(plainSword, 'edge') / wear(sword(piece('anneal:plain_blade', 95, 'straw', 80)), 'edge'), 1.0969)
    })
    row('mining level', 'neither the plain nor the finest head takes obsidian', function (is) {
      var fine = pickaxe(piece('faetouched:haft_pickaxe_head', 100, 'straw', 100))
      is('obsidian', plainPick.isCorrectToolForDrops(OBSIDIAN) || fine.isCorrectToolForDrops(OBSIDIAN) ? 1 : 0, 0)
      is('stone', fine.isCorrectToolForDrops(STONE) ? 1 : 0, 1)
    })
    t.fromRows()
  }
}
