// Heddle 0.9.0's kinds of target (B-136, H1; suite/heddle/docs/api-sketch-0.9.md, section 3), in a running game. A
// blob of coal blocks across the chunk border at x 112 (chunks 6 and 7, forceloaded for the run, with a restore list),
// and a pig as an entity target followed across that border and into the nether.
//   blob from any member      heddle:block_blob (read from a target file through Targets.read) finds the same blob,
//                             members and identity from each member, on both sides of the border; size 5
//   anchors                   the exposed faces it lists are only those not covered by another member or a full block
//   still there / gone        THERE as placed; GONE once a member is replaced
//   harvest                   with the test cause the harvest breaks every member, no tool, the drops collected
//                             (coal blocks need a pickaxe for drops, so a no-tool harvest gives none: planks are used)
//   harvest other dimension   a harvest by a player in another dimension is refused whole, nothing broken
//   entity follows            heddle:entity finds the pig; an activity anchored with ActivityAnchor.following(pig) on
//                             heddle:test_session (maxDistance 8) keeps running when the pig crosses the chunk border
//                             within 8 blocks, the identity has no dimension, Targets.entity finds it in the nether
//                             after it is teleported there, and the activity then ends TOO_FAR (not in the player's level)
//   area anchor               an activity anchored around a 21-block box (110 150 5 to 130 151 5) keeps running with the
//                             player 2 blocks from the box's far end and 17 from its lowest block (maxDistance 8)
// Needs -Dheddle.test=true (a stand-in's activities; heddle:test_session; heddle:test_guard's HARVEST asker).

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_H18_KEY = 'tw_h18_forced'
TEST_WORLD_RESTORES[TW_H18_KEY] = ['execute in minecraft:overworld run forceload remove 96 0 127 15', 'execute in minecraft:the_nether run forceload remove 0 0']

TEST_WORLD_TESTS['H18'] = {
  id: 'H18',
  title: 'Heddle 0.9.0: kinds of target, anchors and an entity followed',
  from: 'systems suite phase 2b, segment 1 (B-136)',
  timeout: 60 * 20,
  expect: 1,
  run: function (t) {
    var HeddleApi
    try { HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi'); HeddleApi.targets() } catch (err) { t.done('skipped', 'Heddle 0.9.0\'s targets are not there: ' + err); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('heddle.test') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dheddle.test=true'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var GameType = Java.loadClass('net.minecraft.world.level.GameType')
    var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
    var JsonParser = Java.loadClass('com.google.gson.JsonParser')
    var HashSet = Java.loadClass('java.util.HashSet')
    var Optional = Java.loadClass('java.util.Optional')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var FindContext = Java.loadClass('dev.acemagex.heddle.api.FindContext')
    var TargetQuery = Java.loadClass('dev.acemagex.heddle.api.TargetQuery')
    var HarvestContext = Java.loadClass('dev.acemagex.heddle.api.HarvestContext')
    var TouchedBlock = Java.loadClass('dev.acemagex.heddle.api.Touched$Block')
    var TouchedEntity = Java.loadClass('dev.acemagex.heddle.api.Touched$OfEntity')
    var ActivityAnchor = Java.loadClass('dev.acemagex.heddle.api.ActivityAnchor')
    var BeginRequest = Java.loadClass('dev.acemagex.heddle.api.BeginRequest')
    var BoundingBox = Java.loadClass('net.minecraft.world.level.levelgen.structure.BoundingBox')
    var Guard = Java.loadClass('dev.acemagex.heddle.action.TestTouchGuard')
    var Rules = HeddleApi.rules()
    var targets = HeddleApi.targets()
    var acts = HeddleApi.activities()
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var fake = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000c2'), 'h18_player'))
    fake.setGameMode(GameType.SURVIVAL)
    var SESSION = ResourceLocation.fromNamespaceAndPath('heddle', 'test_session')
    function at(x, y, z) { return new BlockPos(x, y, z) }
    function kind(r) { return String(r).split('[')[0] }
    function spec(json) { return targets.read(JsonParser.parseString(json).getAsJsonObject(), new HashSet(), Rules).getOrThrow() }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    function endAll() { acts.list(fake).forEach(function (v) { acts.get(fake, v.kind(), v.key()).ifPresent(function (a) { a.end() }) }) }

    server.persistentData.putString(TW_H18_KEY, '1')
    t.cmd('execute in minecraft:overworld run forceload add 96 0 127 15')
    t.cmd('execute in minecraft:the_nether run forceload add 0 0')
    // a blob of five coal blocks across x 111 | 112, at y 150, in the air
    var blob = [at(110, 150, 5), at(111, 150, 5), at(112, 150, 5), at(113, 150, 5), at(112, 151, 5)]
    t.poll(2, function () {
      if (!level.isPositionEntityTicking(at(110, 150, 5)) || !level.isPositionEntityTicking(at(113, 150, 5))) return false
      blob.forEach(function (p) { level.setBlockAndUpdate(p, Blocks.COAL_BLOCK.defaultBlockState()) })
      level.setBlockAndUpdate(at(110, 150, 6), Blocks.STONE.defaultBlockState())       // covers one face (full and solid)
      level.setBlockAndUpdate(at(111, 150, 6), Blocks.OAK_FENCE.defaultBlockState())   // covers nothing (not a full face)
      rows()
      return true
    })

    var pigId = null
    function rows() {
      var coal = spec('{"kind":"block_blob","blocks":"minecraft:coal_block","max_size":16}')
      var found = []
      check('blob from any member', function () {
        for (var i = 0; i < blob.length; i++) {
          var f = coal.find(new FindContext(level, Optional.empty(), new TouchedBlock(blob[i], Direction.UP, Vec3.atCenterOf(blob[i]))))
          if (kind(f) != 'Found') return 'from ' + blob[i] + ': ' + f
          found.push(f.target())
        }
        var first = found[0]
        for (var j = 1; j < found.length; j++) if (!found[j].equals(first)) return 'different from ' + blob[j] + ': ' + found[j]
        var size = coal.numbers(new TargetQuery(server, first)).get('size')
        return first.members().size() == 5 && String(first.identity().asKey()) == 'heddle:block_blob|minecraft:overworld|b:110,150,5' && size == 5 ? true
          : 'members ' + first.members() + ', key ' + first.identity().asKey() + ', size ' + size
      }, 'the same five members and identity (the lowest, 110 150 5) from each member, across the chunk border; size 5')
      if (found.length == 0) { t.fromRows('kinds of target'); return }
      var target = found[0]
      check('anchors', function () {
        var faces = coal.anchors(new TargetQuery(server, target))
        // 5 blocks have 30 faces; 8 touch another member; the stone covers 1 (south of 110); the fence covers none
        var hasStoneSide = false
        var hasFenceSide = false
        faces.forEach(function (a) {
          if (a.pos().equals(at(110, 150, 5)) && String(a.face()) == 'south') hasStoneSide = true
          if (a.pos().equals(at(111, 150, 5)) && String(a.face()) == 'south') hasFenceSide = true
        })
        return faces.size() == 21 && !hasStoneSide && hasFenceSide ? true : faces.size() + ' faces, stone side listed ' + hasStoneSide + ', fence side listed ' + hasFenceSide
      }, '21 exposed faces: not the 8 between members nor the one the stone covers; the one beside the fence counts')
      check('still there / gone', function () {
        var before = String(coal.stillThere(new TargetQuery(server, target)))
        level.setBlockAndUpdate(at(113, 150, 5), Blocks.STONE.defaultBlockState())
        var after = String(coal.stillThere(new TargetQuery(server, target)))
        level.setBlockAndUpdate(at(113, 150, 5), Blocks.COAL_BLOCK.defaultBlockState())
        return before == 'THERE' && after == 'GONE' ? true : before + ' then ' + after
      }, 'THERE as placed, GONE once a member is replaced')
      // planks drop themselves with no tool (coal blocks need a pickaxe for drops, G1 of the sketch)
      var planks = [at(100, 150, 9), at(101, 150, 9), at(101, 151, 9)]
      planks.forEach(function (p) { level.setBlockAndUpdate(p, Blocks.OAK_PLANKS.defaultBlockState()) })
      var plankSpec = spec('{"kind":"block_blob","blocks":["minecraft:oak_planks"]}')
      var plankTarget = plankSpec.find(new FindContext(level, Optional.empty(), new TouchedBlock(planks[2], Direction.UP, Vec3.atCenterOf(planks[2])))).target()
      check('harvest other dimension', function () {
        var nether = null
        server.getAllLevels().forEach(function (l) { if (String(l.getDimensionKey().location()) == 'minecraft:the_nether') nether = l })
        var away = FakePlayerFactory.get(nether, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000c3'), 'h18_away'))
        var h = plankSpec.harvest(new HarvestContext(away, plankTarget, Guard.HARVEST))
        var still = planks.every(function (p) { return level.getBlockState(p).getBlock() == Blocks.OAK_PLANKS })
        return h.refused() == 3 && h.drops().isEmpty() && still ? true : 'refused ' + h.refused() + ', drops ' + h.drops() + ', planks still ' + still
      }, 'a harvest by a player in the nether is refused whole: nothing broken in either dimension')
      check('harvest', function () {
        fake.setPos(100.5, 150, 12.5)
        var h = plankSpec.harvest(new HarvestContext(fake, plankTarget, Guard.HARVEST))
        var gone = planks.every(function (p) { return level.getBlockState(p).isAir() })
        var count = 0
        h.drops().forEach(function (s) { if (s.getItem() == Java.loadClass('net.minecraft.world.item.Items').OAK_PLANKS) count += s.getCount() })
        return gone && count == 3 && h.refused() == 0 ? true : 'gone ' + gone + ', planks dropped ' + count + ', refused ' + h.refused()
      }, 'the harvest breaks all three members with no tool and hands back 3 planks')
      entityRows()
    }

    function entityRows() {
      var pigSpec = spec('{"kind":"entity","entities":"minecraft:pig"}')
      var pig = EntityType.PIG.create(level)
      pig.setPos(108.5, 150, 2.5)
      pig.setNoAi(true)
      pig.setNoGravity(true)
      level.addFreshEntity(pig)
      fake.setPos(110.5, 150, 2.5)
      endAll()
      var f = pigSpec.find(new FindContext(level, Optional.empty(), new TouchedEntity(pig)))
      var id = kind(f) == 'Found' ? f.target().identity() : null
      pigId = String(pig.getUuid())
      var begun = acts.begin(fake, BeginRequest.of(SESSION, 'h18_pig').anchor(ActivityAnchor.following(pig)))
      check('entity found', function () {
        return id != null && id.dimension().isEmpty() && kind(begun) == 'Started' ? true : 'found ' + f + ', begun ' + begun   // kubejs-lint-ignore dimension: TargetIdentity.dimension(), not a Level
      }, 'heddle:entity finds the pig, its identity has no dimension, and an activity follows it')
      pig.teleportTo(113.5, 150, 2.5)            // across the border, 3 blocks from the player
      t.after(25, function () {
        for (var i = 0; i < 25; i++) acts.onTick(fake)
        check('entity across a border', function () {
          var running = acts.get(fake, SESSION, 'h18_pig').isPresent()
          var still = String(pigSpec.stillThere(new TargetQuery(server, f.target())))
          return running && still == 'THERE' ? true : 'running ' + running + ', still ' + still
        }, 'the pig crossed the chunk border within 8 blocks: the activity still runs and the target is still there')
        t.cmd('execute in minecraft:the_nether run tp ' + String(pig.getUuid()) + ' 0.5 100 0.5')
        t.poll(2, function () {
          var there = targets.entity(server, id.id().uuid())
          if (!there.isPresent() || String(there.get().getCommandSenderWorld().getDimensionKey().location()) != 'minecraft:the_nether') return false
          for (var k = 0; k < 25; k++) acts.onTick(fake)
          t.after(21, function () {
            for (var m = 0; m < 25; m++) acts.onTick(fake)
            check('entity in the nether', function () {
              var found2 = targets.entity(server, id.id().uuid())
              var running = acts.get(fake, SESSION, 'h18_pig').isPresent()
              return found2.isPresent() && !running ? true : 'found ' + found2.isPresent() + ', running ' + running
            }, 'Targets.entity finds the pig in the nether under the same identity, and the activity ended (the pig is not in the player\'s level: TOO_FAR)')
            areaRow()
          })
          return true
        })
      })
    }

    function areaRow() {
      endAll()
      var box = BoundingBox.fromCorners(at(110, 150, 5), at(130, 151, 5))
      fake.setPos(127.5, 150, 7.5)                // 17 blocks from the lowest member, 2 from the box
      var begun = acts.begin(fake, BeginRequest.of(SESSION, 'h18_area').anchor(ActivityAnchor.around(level.getDimensionKey(), box)))
      t.after(21, function () {
        for (var i = 0; i < 25; i++) acts.onTick(fake)
        check('area anchor', function () {
          var running = acts.get(fake, SESSION, 'h18_area').isPresent()
          return kind(begun) == 'Started' && running ? true : 'begun ' + begun + ', running ' + running
        }, 'an activity around a 21-block box keeps running with the player 2 blocks from its far end and 17 from its lowest member (maxDistance 8)')
        endAll()
        if (pigId != null) t.cmd('kill ' + pigId)                 // the pig, wherever it is (the nether by now)
        server.persistentData.remove(TW_H18_KEY)
        t.cmd('execute in minecraft:overworld run forceload remove 96 0 127 15')
        t.cmd('execute in minecraft:the_nether run forceload remove 0 0')
        t.fromRows('kinds of target, anchors and an entity followed')
      })
    }
  }
}
