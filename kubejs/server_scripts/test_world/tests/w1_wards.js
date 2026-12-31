// Wards (issue 27; server_scripts/faetouched_wards.js). A ward at 5128 150 8 in the overworld, its land kept loaded for the
// run. Every spawn goes through the game's own EntityType.spawn, as the kind of spawn named. Each row that says a spawn is
// refused has one beside it that is allowed.
//   imprint    a token puts the ward on the server's list, and its data on the block entity
//   natural    a zombie that spawns by nature: refused under, over and near the ward and a block inside the radius, allowed
//              2 blocks past it
//   others     a spawner's and an egg's zombie, and a creeper by nature, are allowed beside the ward
//   again      the same after the script has forgotten everything and reads the server's saved data (a true restart: the
//              hidden client's scene, prototypes/wards)
//   groups     every token stands for some creature, and the one for spiders refuses a cave spider and lets a husk through
//   rider      one spider in a hundred brings a skeleton. Refused, it must not stay on the spider's back: the spider would
//              wait for it to steer, and never move
//   far        a listed ward whose chunk isn't loaded keeps nothing away, and stays on the list
//   itself     a ward that is missing from the list puts itself back within 6 seconds
//   off        the same token again takes the imprint off
//   replaced   its block replaced by a command: the next zombie is allowed, and the ward is off the list
//   broken     broken by a hand: off the list at once, and it drops itself
//   cost       one spawn event with no ward, one, 200 spread out and 200 in one place; the numbers are in the results file
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_w1_forced'] = ['execute in minecraft:overworld run forceload remove 5120 0 5199 15']

TEST_WORLD_TESTS['W1'] = {
  id: 'W1', title: 'Wards: what they refuse, what they let through, and what it costs', from: 'issue 27', where: 'overworld',
  timeout: 60 * 20, expect: 10,
  cleanup: function (t) {
    if (t.wardsEnd != null) t.wardsEnd()
  },
  run: function (t) {
    var level = t.level, server = t.server, saved = server.persistentData
    var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
    var SpawnType = Java.loadClass('net.minecraft.world.entity.MobSpawnType')
    var SpawnEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.FinalizeSpawnEvent')
    var Bus = Java.loadClass('net.neoforged.neoforge.common.NeoForge').EVENT_BUS
    var Clock = Java.loadClass('dev.acemagex.heddle.timed.TestTimedHandler')
    var AABB = Java.loadClass('net.minecraft.world.phys.AABB')
    var ItemEntity = Java.loadClass('net.minecraft.world.entity.item.ItemEntity')
    var InteractionHand = Java.loadClass('net.minecraft.world.InteractionHand')
    var Fakes = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var X = 5128, Y = 150, Z = 8, LINE = WARD_LIST + 'minecraft:overworld', had = String(saved.getString(LINE)), zombie = null, spider = null

    function list() { return String(saved.getString(LINE)) }
    // Gives the server this list, as if it had been saved so. The script then knows nothing of its own any more.
    function given(text) {
      if (text == '') saved.remove(LINE)
      else saved.putString(LINE, text)
      WARD_INDEX = {}
    }
    function check(name, fn, says) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.row(name, got === true ? 'pass' : 'fail', says + (got === true ? '' : ' (got ' + got + ')'))
    }
    // Whether a creature that spawns so is let into the world.
    function letIn(type, how, x, y, z) {
      var mob = type.spawn(level, t.pos(x, y, z), how), is = mob != null && mob.isAddedToLevel()
      if (mob != null) mob.discard()
      return is
    }
    function ward() { return level.getBlock(X, Y, Z) }
    function place(tokens) {
      t.setblock(X, Y, Z, WARD)
      tokens.forEach(function (token) { wardImprint(ward(), token) })
    }
    // The mean time of one spawn event of this kind at this x, in microseconds. The first calls warm it up.
    function timed(how, x) {
      return timedCall(4000, function () {
        Bus.post(new SpawnEvent(zombie, level, x, Y, Z + 0.5, level.getCurrentDifficultyAt(zombie.blockPosition()), how, null, null))
      })
    }
    function timedCall(n, fn) {
      var from = 0
      for (var i = 0; i < 2 * n; i++) {
        if (i == n) from = Number(Clock.nanos())
        fn()
      }
      return Math.round((Number(Clock.nanos()) - from) / n / 10) / 100
    }

    t.wardsEnd = function () {
      t.setblock(X, Y, Z, 'minecraft:air')
      given(had)
      t.cmd('forceload remove 5120 0 5199 15')
      saved.remove('tw_w1_forced')
    }
    saved.putString('tw_w1_forced', '1')
    t.cmd('forceload add 5120 0 5199 15')

    t.poll(2, function () {
      if (!level.isPositionEntityTicking(t.pos(X, Y, Z)) || !level.isPositionEntityTicking(t.pos(X + WARD_RADIUS + 2, Y, Z))) return false
      given('')
      check('imprint', function () {
        place(['undead'])
        return list() == X + ' ' + Y + ' ' + Z + ' undead' && wardImprints(ward()).join() == 'undead' ? true : 'list "' + list() + '", block ' + wardImprints(ward())
      }, 'the imprinted ward stands in the block and on the list')
      var natural = function () {
        var out = []
        if (letIn(EntityType.ZOMBIE, SpawnType.NATURAL, X + 10, Y, Z)) out.push('let in 10 blocks away')
        if (letIn(EntityType.ZOMBIE, SpawnType.NATURAL, X + WARD_RADIUS - 1, Y, Z)) out.push('let in a block inside the radius')
        if (letIn(EntityType.ZOMBIE, SpawnType.NATURAL, X, 300, Z)) out.push('let in at y 300')
        if (letIn(EntityType.ZOMBIE, SpawnType.NATURAL, X, -50, Z)) out.push('let in at y -50')
        if (!letIn(EntityType.ZOMBIE, SpawnType.NATURAL, X + WARD_RADIUS + 2, Y, Z)) out.push('refused past the radius')
        return out.length ? out.join('; ') : true
      }
      check('natural', natural, 'zombies that spawn by nature are refused in the whole column and allowed 2 blocks past it')
      check('others', function () {
        var out = []
        if (!letIn(EntityType.ZOMBIE, SpawnType.SPAWNER, X + 10, Y, Z)) out.push('a zombie from a spawner refused')
        if (!letIn(EntityType.ZOMBIE, SpawnType.SPAWN_EGG, X + 10, Y, Z)) out.push('a zombie from an egg refused')
        if (!letIn(EntityType.CREEPER, SpawnType.NATURAL, X + 10, Y, Z)) out.push('a creeper refused')
        return out.length ? out.join('; ') : true
      }, 'zombies from a spawner and an egg, and a natural creeper, are allowed beside the ward')
      check('again', function () { given(list()); return natural() }, 'the same from the saved data of the server alone')
      check('groups', function () {
        var kinds = {}, empty = []
        Object.keys(WARD_TOKENS).forEach(function (token) {
          kinds[token] = Object.keys(wardKinds(token, wardTime(level))).sort()
          if (kinds[token].length == 0) empty.push(token)
        })
        t.data({ kinds: kinds })
        wardImprint(ward(), 'undead')
        wardImprint(ward(), 'spiders')
        var spider = letIn(EntityType.CAVE_SPIDER, SpawnType.NATURAL, X + 10, Y, Z), husk = letIn(EntityType.HUSK, SpawnType.NATURAL, X + 10, Y, Z)
        wardImprint(ward(), 'spiders')
        wardImprint(ward(), 'undead')
        return !spider && husk && empty.length == 0 ? true : 'cave spider let in ' + spider + ', husk let in ' + husk + ', tokens for nothing: ' + empty
      }, 'every token stands for some creature; imprinted with spiders alone the ward refuses a cave spider and allows a husk')
      for (var i = 0; i < 3000 && spider == null; i++) {
        spider = EntityType.SPIDER.spawn(level, t.pos(X + 10, Y, Z), SpawnType.NATURAL)
        if (spider != null && !spider.isVehicle()) { spider.discard(); spider = null }
      }
      check('far', function () {
        var line = X + ' ' + Y + ' -33 undead', before = list()
        given(line)
        var loaded = level.getChunkSource().getChunkNow(X >> 4, -33 >> 4) != null
        var over = wardsOver(level, X + 0.5, -8.5).length, by = wardAgainst(level, 'minecraft:zombie', X + 0.5, -8.5), after = list()
        given(before)
        return !loaded && over == 1 && by == null && after == line ? true : 'loaded ' + loaded + ', in reach ' + over + ', refused by ' + by + ', list after "' + after + '"'
      }, 'a ward in a chunk that is not loaded keeps nothing away and stays on the list')

      given('')
      var since = Number(server.getTickCount())
      t.poll(5, function () {
        var waited = Number(server.getTickCount()) - since
        if (list() == '' && waited < 120) return false
        check('rider', function () {
          if (spider == null) return 'no spider with a rider in 3000'
          var alone = !spider.isVehicle(), there = spider.isAddedToLevel()
          spider.discard()
          return alone && there ? true : 'spider there ' + there + ', without its rider ' + alone
        }, 'a spider whose skeleton the ward refuses is there without it, and free to move')
        check('itself', function () { return list() == X + ' ' + Y + ' ' + Z + ' undead' ? true : 'list "' + list() + '" after ' + waited + ' ticks' }, 'a ward missing from the list puts itself back within 6 seconds')
        check('off', function () {
          var on = wardImprint(ward(), 'undead')
          return !on && list() == '' && letIn(EntityType.ZOMBIE, SpawnType.NATURAL, X + 10, Y, Z) ? true : 'still on ' + on + ', list "' + list() + '"'
        }, 'the same token again takes the imprint off, and zombies come')
        check('replaced', function () {
          place(['undead'])
          var before = letIn(EntityType.ZOMBIE, SpawnType.NATURAL, X + 10, Y, Z)
          t.setblock(X, Y, Z, 'minecraft:stone')
          var after = letIn(EntityType.ZOMBIE, SpawnType.NATURAL, X + 10, Y, Z)
          return !before && after && list() == '' ? true : 'let in before ' + before + ', after ' + after + ', list "' + list() + '"'
        }, 'once another block has taken its place zombies come, and it is off the list')
        check('broken', function () {
          place(['undead'])
          var listed = list(), box = new AABB(X - 2, Y - 2, Z - 2, X + 3, Y + 3, Z + 3), drops = []
          var hand = Fakes.getMinecraft(level)
          hand.setItemInHand(InteractionHand.MAIN_HAND, t.stack('minecraft:iron_pickaxe', 1))
          hand.gameMode.destroyBlock(t.pos(X, Y, Z))
          level.getEntitiesOfClass(ItemEntity, box).forEach(function (one) { drops.push(t.describe(one.getItem()).id); one.discard() })
          return listed != '' && list() == '' && drops.join() == WARD ? true : 'listed "' + listed + '", then "' + list() + '", dropped ' + drops
        }, 'broken by a hand it is off the list at once and drops itself')

        check('cost', function () {
          zombie = EntityType.ZOMBIE.create(level)
          var spread = [], near = [], cost = {}
          for (var i = 0; i < 199; i++) {
            spread.push((X + 3000 + (i % 20) * 70) + ' 64 ' + (Math.floor(i / 20) * 70) + ' undead')
            near.push((X + i % 14) + ' 64 ' + (Z - 7 + Math.floor(i / 14)) + ' gone_token')
          }
          given('')
          cost.not_natural = timed(SpawnType.COMMAND, X + 10.5)
          cost.no_ward = timed(SpawnType.NATURAL, X + 10.5)
          place(['undead'])
          cost.one_refuses = timed(SpawnType.NATURAL, X + 10.5)
          cost.one_out_of_reach = timed(SpawnType.NATURAL, X + WARD_RADIUS + 7.5)
          cost.ward_looks_at_itself = timedCall(1000, function () { wardListItself(ward()) })
          given(spread.concat([X + ' ' + Y + ' ' + Z + ' undead']).join(';'))
          cost.spread_200_refuse = timed(SpawnType.NATURAL, X + 10.5)
          cost.spread_200_look_at_a_player = timedCall(1000, function () { wardAway({ level: level, x: X + 10.5, z: Z + 0.5 }) })
          cost.index_of_200_made_anew = timedCall(50, function () { WARD_INDEX = {}; wardIndex(level) })
          // in how many of the squares each ward lies: a spawn looks at one square, so more of them would only make the index bigger
          var most = {}, squares = wardIndex(level).squares
          Object.keys(squares).forEach(function (key) {
            squares[key].forEach(function (one) { var at = one.x + ' ' + one.z; most[at] = (most[at] || 0) + 1 })
          })
          cost.squares_of_a_ward_at_most = Math.max.apply(null, Object.keys(most).map(function (at) { return most[at] }))
          given(near.concat([X + ' ' + Y + ' ' + Z + ' undead']).join(';'))
          cost.near_200_refuse = timed(SpawnType.NATURAL, X + 10.5)
          t.data({ microseconds: cost })
          console.info('[wards] microseconds: ' + JSON.stringify(cost))
          // only a list that is walked for every spawn would come near these limits
          return cost.spread_200_refuse < 3 * cost.one_refuses + 20 && cost.squares_of_a_ward_at_most <= 4 ? true : JSON.stringify(cost)
        }, 'with 200 wards in the world a spawn costs about what it costs with one')
        t.fromRows('Wards')
        return true
      })
      return true
    })
  }
}
