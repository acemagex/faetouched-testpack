// Stint 0.3.1 and Heddle 0.11.1: a touch that is not a stint's (B-168; suite/stint/docs/api-sketch-0.3.1.md, module V).
// Needs -Dstint.test=true and -Dheddle.test=true; without them every row says skipped.
//   V11 input        events posted to the bus as Heddle's UnusedUseService posts them, isHandled() read back: a block in a
//                    chunk the server has not loaded, and an ordinary loaded block, are no stint's (the press goes on);
//                    an air click (a miss) whose ray ends on a moss vein block marks nothing; a hit on the same block marks
//                    it (the control inside the row). Stint's input claims through Heddle: the moss block claimed by kind
//                    for use before any stint, dirt not; the marked vein's place claimed for attack too; gone at its end;
//                    marked again and reset by command, kept released with no claim; a touch starts it again, claimed
//                    again; pruned by command, the record and its claim gone
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_v11_forced'] = ['execute in minecraft:overworld run forceload remove 1856 0 1871 15']

TEST_WORLD_TESTS['V11'] = {
  id: 'V11', title: 'Stint 0.3.1: a touch that is not a stint\'s goes on; a miss marks nothing; the input claims', from: 'B-168 (the cause of B-167: Knack\'s presses swallowed)',
  timeout: 30 * 20, expect: 10,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_v11_forced', 1856, 0, 1871, 15)
    var a = e.standIn('v11_player', '0000000001a1', 1859.5, 151, 6.5)
    t.data.cleanup = function () { e.endAll(a); unforce() }
    var UnusedUseEvent = Java.loadClass('dev.acemagex.heddle.api.UnusedUseEvent')
    var BlockHitResult = Java.loadClass('net.minecraft.world.phys.BlockHitResult')
    var NeoForge = Java.loadClass('net.neoforged.neoforge.common.NeoForge')
    var Map = Java.loadClass('java.util.Map')
    var PickButton = Java.loadClass('dev.acemagex.heddle.api.PickButton')
    var EndReason = Java.loadClass('dev.acemagex.stint.api.StintEndReason')
    // an unused right-click as Heddle posts it; answers whether a listener (Stint) took it
    function post(hit) {
      var ev = new UnusedUseEvent(a, hit, false, Map.of())
      NeoForge.EVENT_BUS.post(ev)
      return ev.isHandled()
    }
    function claimAt(pos, button) {
      var c = e.HeddleApi.inputClaims().at(e.level, pos, button)
      return c.isPresent() ? c.get().band() : -1
    }
    var X = 1858, Y = 150, Z = 4
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(X, Y, Z))) return false
      e.floor(1856, 0, 1867, 12)
      for (var i = 0; i < 3; i++) e.put(X + i, Y, Z, e.Blocks.MOSS_BLOCK)
      e.put(X, Y, Z + 3, e.Blocks.DIRT)
      var vein = e.at(X + 1, Y, Z)
      var dirt = e.at(X, Y, Z + 3)
      e.check('unloaded', function () {
        // far from every forced chunk and every player: the server holds no chunk there
        var far = e.at(-29000000, 150, 29000000)
        if (e.level.isLoaded(far)) return 'the far block is loaded, so this row cannot test an unloaded touch'
        var handled = post(new BlockHitResult(e.Vec3.atCenterOf(far), e.Direction.UP, far, false))
        return !handled && !e.records().at(e.level.getDimensionKey(), far).isPresent() ? true : 'handled ' + handled
      }, 'a touch on a block in a chunk the server has not loaded is no stint\'s: the press goes on (K3\'s case)')
      e.check('ordinary', function () {
        var handled = post(new BlockHitResult(e.Vec3.atCenterOf(dirt), e.Direction.UP, dirt, false))
        return !handled && !e.records().at(e.level.getDimensionKey(), dirt).isPresent() ? true : 'handled ' + handled
      }, 'a touch on an ordinary loaded block is no stint\'s: the press goes on, so a knack there still starts')
      e.check('kind claim', function () {
        return claimAt(vein, PickButton.USE) == 20 && claimAt(dirt, PickButton.USE) == -1 && claimAt(vein, PickButton.ATTACK) == -1 ? true
          : 'vein use ' + claimAt(vein, PickButton.USE) + ', dirt use ' + claimAt(dirt, PickButton.USE) + ', vein attack ' + claimAt(vein, PickButton.ATTACK)
      }, 'before any stint, a moss block is claimed by kind for use in the stint band (20), dirt is not, and attack is not')
      e.check('miss', function () {
        var handled = post(BlockHitResult.miss(e.Vec3.atCenterOf(vein), e.Direction.UP, vein))
        return !handled && !e.records().at(e.level.getDimensionKey(), vein).isPresent() ? true : 'handled ' + handled + ', record ' + e.records().at(e.level.getDimensionKey(), vein).isPresent()
      }, 'an air click whose ray ends on a vein block marks nothing, and the press goes on')
      e.check('hit marks', function () {
        var handled = post(new BlockHitResult(e.Vec3.atCenterOf(vein), e.Direction.UP, vein, false))
        return handled && e.records().at(e.level.getDimensionKey(), vein).isPresent() ? true : 'handled ' + handled + ', record ' + e.records().at(e.level.getDimensionKey(), vein).isPresent()
      }, 'control: a hit on the same block marks the vein, and the press is the stint\'s')
      e.check('place claim', function () {
        var rv = e.records().at(e.level.getDimensionKey(), vein)
        if (!rv.isPresent()) return 'no record'
        var rec = e.StintMod.engine().file().get(rv.get().identity())
        return rec.isPresent() && e.StintMod.engine().places().claimed(rec.get()) && claimAt(vein, PickButton.ATTACK) == 20 && claimAt(e.at(X, Y, Z), PickButton.ATTACK) == 20 && claimAt(dirt, PickButton.ATTACK) == -1 ? true
          : 'claimed ' + (rec.isPresent() && e.StintMod.engine().places().claimed(rec.get())) + ', vein attack ' + claimAt(vein, PickButton.ATTACK) + ', dirt attack ' + claimAt(dirt, PickButton.ATTACK)
      }, 'the marked vein\'s place is claimed for attack and use on every member, and nowhere else')
      e.check('place ends', function () {
        var rv = e.records().at(e.level.getDimensionKey(), vein)
        if (!rv.isPresent()) return 'no record'
        var en = e.StintMod.engine()
        en.end(en.file().get(rv.get().identity()).get(), EndReason.TARGET_GONE, e.Optional.empty(), e.Optional.empty())
        return claimAt(vein, PickButton.ATTACK) == -1 && claimAt(vein, PickButton.USE) == 20 ? true : 'vein attack ' + claimAt(vein, PickButton.ATTACK) + ', use ' + claimAt(vein, PickButton.USE)
      }, 'the record ended: its place claim stops (attack free again), and the kind claim stays for use')
      function recOf() {
        var rv = e.records().at(e.level.getDimensionKey(), vein)
        return rv.isPresent() ? e.StintMod.engine().file().get(rv.get().identity()) : e.Optional.empty()
      }
      e.check('reset', function () {
        // marked again, then reset by command: the record stays, released, and claims nothing
        post(new BlockHitResult(e.Vec3.atCenterOf(vein), e.Direction.UP, vein, false))
        var before = claimAt(vein, PickButton.ATTACK)
        var r = recOf()
        if (!r.isPresent()) return 'not marked again (attack ' + before + ')'
        e.StintMod.engine().end(r.get(), EndReason.RESET_BY_COMMAND, e.Optional.empty(), e.Optional.empty())
        var after = recOf()
        return before == 20 && after.isPresent() && after.get().released && claimAt(vein, PickButton.ATTACK) == -1 && !e.StintMod.engine().places().claimed(after.get()) ? true
          : 'attack before ' + before + ', record ' + after.isPresent() + ', released ' + (after.isPresent() && after.get().released) + ', attack after ' + claimAt(vein, PickButton.ATTACK)
      }, 'marked again, then reset by command: the record stays released, and its place claim stops')
      e.check('started again', function () {
        // a touch on a released record's member starts it again, and it claims its place again
        var handled = post(new BlockHitResult(e.Vec3.atCenterOf(vein), e.Direction.UP, vein, false))
        var r = recOf()
        return handled && r.isPresent() && !r.get().released && claimAt(vein, PickButton.ATTACK) == 20 ? true
          : 'handled ' + handled + ', record ' + r.isPresent() + ', released ' + (r.isPresent() && r.get().released) + ', attack ' + claimAt(vein, PickButton.ATTACK)
      }, 'a touch on the released record starts it again, and its place is claimed again')
      e.check('pruned', function () {
        var r = recOf()
        if (!r.isPresent()) return 'no record to prune'
        e.StintMod.engine().prune(r.get())
        return !recOf().isPresent() && claimAt(vein, PickButton.ATTACK) == -1 ? true : 'record ' + recOf().isPresent() + ', attack ' + claimAt(vein, PickButton.ATTACK)
      }, 'pruned by command (no end posted): the record and its place claim are gone')
      t.fromRows('Stint 0.3.1 input')
      return true
    })
  }
}
