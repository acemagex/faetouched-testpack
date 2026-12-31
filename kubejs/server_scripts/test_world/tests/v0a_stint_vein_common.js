// Shared helpers for Stint 0.2.0's vein rows, module V and U3 (B-149; suite/stint/docs/testing.md). On top of module T's
// stintEnv (t0a_stint_common.js). A headless server has no client, so the rows play the client's part through the
// servers' own paths, as module T and K5 do:
//   - a spike's click is a pick report built by Stint's own code (test/VeinTest.click, the report SetPropsClient makes),
//     sent through Heddle's wire codec, and handed to a pick service of Heddle's own class (scene/PickService, the
//     class Heddle's payload handler calls: its gate checks the report's rate, order, time and reach, then calls Stint's
//     registered handler); Heddle keeps its running service private, so the row makes one and registers Stint's
//     handler in it, the same handler class Stint registers;
//   - a beat's hit goes to Heddle's own server checks (TimedInputsImpl.receiveHit), as H16 and K5 do, and the stand-in's
//     Heddle tick (results, the run counting out) is the row's to call, since a stand-in is in no level's tick list.
function veinEnv(t) {
  var e = stintEnv(t)
  if (e.skip) return e
  e.VeinTest = Java.loadClass('dev.acemagex.stint.test.VeinTest')
  e.Sender = Java.loadClass('dev.acemagex.stint.net.Sender')
  e.Timed = Java.loadClass('dev.acemagex.heddle.timed.TimedInputsImpl').instance()
  e.Hit = Java.loadClass('dev.acemagex.heddle.timed.TimedPayloads$Hit')
  e.ChunkPos = Java.loadClass('net.minecraft.world.level.ChunkPos')
  var PickService = Java.loadClass('dev.acemagex.heddle.scene.PickService')
  var SetPropsPicks = Java.loadClass('dev.acemagex.stint.step.SetPropsPicks')
  e.Place = Java.loadClass('dev.acemagex.stint.step.SetProps$Place')
  e.picks = new PickService()
  e.picks.register(SetPropsPicks.SCENE, new SetPropsPicks())
  // 0.3.0: the memory step's picks, in the same service (B-151)
  var RecallPicks = Java.loadClass('dev.acemagex.stint.step.RecallPicks')
  e.picks.register(RecallPicks.SCENE, new RecallPicks())
  // 0.8.0: the hammer's (B-182)
  var HammerPicks = Java.loadClass('dev.acemagex.stint.step.HammerPicks')
  e.picks.register(HammerPicks.SCENE, new HammerPicks())
  // 0.18.0: the sounding step's (issue 51)
  var SoundPicks = Java.loadClass('dev.acemagex.stint.step.SoundPicks')
  e.picks.register(SoundPicks.SCENE, new SoundPicks())
  e.picks.fix()
  e.SPIKES_SCENE = SetPropsPicks.SCENE
  e.RECALL_SCENE = RecallPicks.SCENE
  var stroke = 0
  // a click on member m's face (a Direction), at u, v; nothing back (a refusal reaches the stand-in's action bar)
  e.click = function (fake, rv, m, face, u, v) {
    var members = rv.target().members()
    stroke++
    e.picks.receive(fake, e.VeinTest.click(rv.identity(), m, members.get(m), face, u, v, stroke))
  }
  // 0.3.0: a click at a face point (a Java Anchor.Face) for a scene, left (answer) or right (use); false when it is off the members
  e.clickAt = function (fake, rv, scene, at, use) {
    stroke++
    var report = e.VeinTest.clickAt(scene, rv.identity(), rv.target().members(), at, use, stroke)
    if (report == null) return false
    e.picks.receive(fake, report)
    return true
  }
  // 0.8.0: a strike on a spike by its key, left-click; false when there is no such spike
  e.strike = function (fake, key, prop) {
    stroke++
    var report = e.VeinTest.strike(key, 'spikes', prop, stroke)
    if (report == null) return false
    e.picks.receive(fake, report)
    return true
  }
  e.give = function (fake, item, n) { fake.getInventory().add(new e.ItemStack(item, n)) }
  e.heddleTick = function (fake) { e.HeddleApi.activities().onTick(fake); e.Timed.onTick(fake) }
  e.key = function (rv) { return String(rv.identity().asKey()) }
  var nanos = 0
  // the input of kind stint:beat the stand-in runs, or null
  e.beatInput = function (fake) {
    var all = e.HeddleApi.timedInputs().all(fake)
    for (var i = 0; i < all.size(); i++) if (String(all.get(i).kind()) == 'stint:beat' && all.get(i).running()) return all.get(i)
    return null
  }
  // a hit for beat b at pos, through Heddle's server checks; null when taken, else why not
  e.hit = function (fake, b, pos) {
    var input = e.beatInput(fake)
    if (input == null) return 'no beat running'
    nanos += 600 * 1000000
    return e.Timed.receiveHit(fake, new e.Hit(e.Timed.wireOf(input), b, 0.25, pos, e.Direction.UP), nanos)
  }
  // the beat number that may be struck now (one ahead of the player's clock since the run started), or -1
  e.due = function (fake) {
    var input = e.beatInput(fake)
    if (input == null) return -1
    var since = e.HeddleApi.activities().clock(fake) - input.startedAt()
    return Math.floor(since / 10)
  }
  e.items = function (fake, item) { return e.count(fake, item) }
  e.onFloor = function (x0, y0, z0, x1, y1, z1, item) {
    var AABB = Java.loadClass('net.minecraft.world.phys.AABB')
    var ItemEntity = Java.loadClass('net.minecraft.world.entity.item.ItemEntity')
    var n = 0
    e.level.getEntitiesOfClass(ItemEntity, new AABB(x0, y0, z0, x1, y1, z1)).forEach(function (it) { if (it.getItem().getItem() == item) n += it.getItem().getCount() })
    return n
  }
  e.endAll = function (fake) {
    e.HeddleApi.activities().list(fake).forEach(function (v) { e.HeddleApi.activities().get(fake, v.kind(), v.key()).ifPresent(function (x) { x.end() }) })
  }
  // a stone floor at y 149, air above, over a box of the test's own
  e.floor = function (x0, z0, x1, z1) {
    for (var x = x0; x <= x1; x++) for (var z = z0; z <= z1; z++) { e.put(x, 149, z, e.Blocks.STONE); for (var y = 150; y <= 153; y++) e.put(x, y, z, e.Blocks.AIR) }
  }
  return e
}
