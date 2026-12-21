// Heddle 0.11.0's input claims (B-152, suite/heddle/docs/claims.md; api-sketch-0.11.md, section 2), on the server's side.
// A row of cells at y 150 in chunk (12, 0), x 192 to 207, forceloaded for the run.
//   a claimed box     a box claimed for use in band 20: a block inside answers PLACE 20 for use and nothing for attack
//   moved and stopped the claim moved to one block: the old place answers nothing, the new one answers; stopped: nothing
//   a claimed kind    an emerald block claimed by kind: it answers KIND 20 anywhere; an empty kind claim clears it
//   under the crosshair a stand-in player looking at the emerald block: under(player, use) answers KIND; atHit(player, hit)
//                     with a hit beyond reach answers nothing
//   an entity         a pig claimed as a place: at(pig, use) answers PLACE; another pig answers nothing
// Needs -Dheddle.test=true (a stand-in player).

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_H24_KEY = 'tw_h24_forced'
TEST_WORLD_RESTORES[TW_H24_KEY] = ['execute in minecraft:overworld run forceload remove 192 0 207 15']

TEST_WORLD_TESTS['H24'] = {
  id: 'H24',
  title: 'Heddle 0.11.0: claims on places for a player\'s input',
  from: 'systems suite, Heddle 0.11.0 (B-152)',
  timeout: 60 * 20,
  expect: 5,
  run: function (t) {
    var HeddleApi
    try { HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi'); HeddleApi.inputClaims() } catch (err) { t.done('skipped', 'Heddle 0.11.0\'s input claims are not there: ' + err); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('heddle.test') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dheddle.test=true'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var claims = HeddleApi.inputClaims()
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var BoundingBox = Java.loadClass('net.minecraft.world.level.levelgen.structure.BoundingBox')
    var BlockHitResult = Java.loadClass('net.minecraft.world.phys.BlockHitResult')
    var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
    var HashSet = Java.loadClass('java.util.HashSet')
    var PickButton = Java.loadClass('dev.acemagex.heddle.api.PickButton')
    var ClaimPlace = Java.loadClass('dev.acemagex.heddle.api.ClaimPlace')
    var InputClaimRequest = Java.loadClass('dev.acemagex.heddle.api.InputClaimRequest')
    var KindClaim = Java.loadClass('dev.acemagex.heddle.api.KindClaim')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var OWNER = ResourceLocation.fromNamespaceAndPath('heddle', 'test_h23')   // the test owner name H23 uses (reference/dumps/extra-ids.txt)
    function at(x, y, z) { return new BlockPos(x, y, z) }
    function put(p, b) { level.setBlockAndUpdate(p, b.defaultBlockState()) }
    function set1(x) { var s = new HashSet(); s.add(x); return s }
    function said(o) { return o.isPresent() ? o.get().source() + ' ' + o.get().band() : 'nothing' }
    var spawned = []
    var claim = null
    function cleanup() {
      try { if (claim != null) claim.stop() } catch (err) { }
      try { claims.claimKinds(new KindClaim(OWNER, 20, new HashSet(), new HashSet(), new HashSet())) } catch (err) { }
      spawned.forEach(function (e) { try { e.discard() } catch (err) { } })
      server.persistentData.remove(TW_H24_KEY)
      t.cmd('execute in minecraft:overworld run forceload remove 192 0 207 15')
    }

    server.persistentData.putString(TW_H24_KEY, '1')
    t.cmd('execute in minecraft:overworld run forceload add 192 0 207 15')
    t.poll(2, function () {
      if (!level.isPositionEntityTicking(at(198, 150, 6))) return false
      for (var x = 192; x <= 206; x++) for (var z = 1; z <= 12; z++) { put(at(x, 149, z), Blocks.STONE); put(at(x, 150, z), Blocks.STONE); for (var y = 151; y <= 154; y++) put(at(x, y, z), Blocks.AIR) }
      put(at(198, 151, 4), Blocks.EMERALD_BLOCK)
      try {
        rows()
      } catch (err) {
        t.row('claims', 'error', String(err))
      }
      cleanup()
      t.fromRows('Heddle 0.11.0: input claims')
      return true
    })

    function rows() {
      // a claimed box
      claim = claims.claim(new InputClaimRequest(OWNER, level, new ClaimPlace.Box(BoundingBox.fromCorners(at(193, 150, 8), at(195, 152, 10))), 20, set1(PickButton.USE)))
      var use = claims.at(level, at(194, 151, 9), PickButton.USE)
      var attack = claims.at(level, at(194, 151, 9), PickButton.ATTACK)
      t.row('a claimed box', said(use) == 'PLACE 20' && said(attack) == 'nothing' && use.get().outranks(10) && !use.get().outranks(20) ? 'pass' : 'fail',
        'a block inside a box claimed for use in band 20: use ' + said(use) + ' (outranks 10, not 20), attack ' + said(attack))
      // moved and stopped
      claim.move(new ClaimPlace.Blocks(set1(at(200, 151, 9))))
      var old = claims.at(level, at(194, 151, 9), PickButton.USE)
      var now = claims.at(level, at(200, 151, 9), PickButton.USE)
      claim.stop()
      var gone = claims.at(level, at(200, 151, 9), PickButton.USE)
      t.row('moved and stopped', said(old) == 'nothing' && said(now) == 'PLACE 20' && said(gone) == 'nothing' && !claim.live() ? 'pass' : 'fail',
        'moved to one block: the old place ' + said(old) + ', the new ' + said(now) + '; stopped: ' + said(gone))
      claim = null
      // a claimed kind
      claims.claimKinds(new KindClaim(OWNER, 20, set1(PickButton.USE), set1(Blocks.EMERALD_BLOCK), new HashSet()))
      var kind = claims.at(level, at(198, 151, 4), PickButton.USE)
      var stone = claims.at(level, at(197, 150, 4), PickButton.USE)
      // under the crosshair: a stand-in at 198.5 151 7.5 looking north and down at the emerald block's south face
      var fake = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000c7'), 'h24_player'))
      fake.setPos(198.5, 151, 7.5)
      fake.setYaw(180)
      fake.setPitch(20)
      fake.setYHeadRot(180)                                  // a living entity looks along its head, not its body
      var eye = fake.getEyePosition()
      var look = fake.getViewVector(1)
      var seen = level.clip(new (Java.loadClass('net.minecraft.world.level.ClipContext'))(eye, eye.add(look.scale(4.5)),
        Java.loadClass('net.minecraft.world.level.ClipContext$Block').OUTLINE, Java.loadClass('net.minecraft.world.level.ClipContext$Fluid').NONE, fake))
      t.log('stand-in: eye ' + eye + ', look ' + look + ', yaw ' + fake.getYaw() + ', pitch ' + fake.getPitch() + ', sees ' + seen.getType() + ' at ' + seen.getBlockPos())
      var under = claims.under(fake, PickButton.USE)
      var far = claims.atHit(fake, new BlockHitResult(new Vec3(198.5, 151.5, 30.5), Direction.UP, at(198, 151, 30), false), PickButton.USE)
      var cleared
      claims.claimKinds(new KindClaim(OWNER, 20, new HashSet(), new HashSet(), new HashSet()))
      cleared = claims.at(level, at(198, 151, 4), PickButton.USE)
      t.row('a claimed kind', said(kind) == 'KIND 20' && said(stone) == 'nothing' && said(cleared) == 'nothing' ? 'pass' : 'fail',
        'an emerald block claimed by kind: ' + said(kind) + '; stone ' + said(stone) + '; after an empty kind claim ' + said(cleared))
      t.row('under the crosshair', said(under) == 'KIND 20' && said(far) == 'nothing' ? 'pass' : 'fail',
        'a stand-in looking at the claimed emerald block: under ' + said(under) + '; a hit 23 blocks away through atHit(player, hit) ' + said(far))
      // an entity
      var pig = EntityType.PIG.create(level)
      pig.setPos(203.5, 151, 5.5)
      pig.setNoAi(true)
      level.addFreshEntity(pig)
      spawned.push(pig)
      var other = EntityType.PIG.create(level)
      other.setPos(204.5, 151, 5.5)
      other.setNoAi(true)
      level.addFreshEntity(other)
      spawned.push(other)
      claim = claims.claim(new InputClaimRequest(OWNER, level, new ClaimPlace.OfEntity(pig.getUuid()), 20, set1(PickButton.USE)))
      var p1 = claims.at(pig, PickButton.USE)
      var p2 = claims.at(other, PickButton.USE)
      t.row('an entity', said(p1) == 'PLACE 20' && said(p2) == 'nothing' ? 'pass' : 'fail', 'a pig claimed as a place: ' + said(p1) + '; another pig ' + said(p2))
    }
  }
}
