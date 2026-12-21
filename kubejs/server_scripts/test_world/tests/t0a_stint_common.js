// Shared helpers for Stint's test world rows, modules T and U (B-142; suite/stint/docs/testing.md). A headless server
// has no client, so a mark goes through Heddle's own server path (UnusedUseService.receive, as H15 and K3 do) with
// Stint's note built by Stint's own code (net/MarkNote.of, the code its client half runs: the lesson of B-129), for a
// stand-in player of each test's own (the runner starts every test at once). Heddle accepts a stand-in under
// -Dheddle.test=true; Stint's test files exist only under -Dstint.test=true. Each test builds its blobs at y 150 in a
// chunk of its own, forceloaded for the run.

// The environment a Stint row needs, or a reason it must be skipped.
function stintEnv(t) {
  if (!Platform.isLoaded('stint')) return { skip: 'Stint is not installed' }
  var Bool = Java.loadClass('java.lang.Boolean')
  if (!Bool.getBoolean('stint.test') || !Bool.getBoolean('heddle.test')) return { skip: 'the server needs -Dstint.test=true and -Dheddle.test=true' }
  var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
  var e = {
    server: server,
    level: server.overworld(),
    BlockPos: Java.loadClass('net.minecraft.core.BlockPos'),
    Direction: Java.loadClass('net.minecraft.core.Direction'),
    Vec3: Java.loadClass('net.minecraft.world.phys.Vec3'),
    Blocks: Java.loadClass('net.minecraft.world.level.block.Blocks'),
    Items: Java.loadClass('net.minecraft.world.item.Items'),
    ItemStack: Java.loadClass('net.minecraft.world.item.ItemStack'),
    GameType: Java.loadClass('net.minecraft.world.level.GameType'),
    ResourceLocation: Java.loadClass('net.minecraft.resources.ResourceLocation'),
    Optional: Java.loadClass('java.util.Optional'),
    HashMap: Java.loadClass('java.util.HashMap'),
    StintApi: Java.loadClass('dev.acemagex.stint.api.StintApi'),
    StintMod: Java.loadClass('dev.acemagex.stint.Stint'),
    Score: Java.loadClass('dev.acemagex.stint.test.TestOpen$Score'),
    MarkNote: Java.loadClass('dev.acemagex.stint.net.MarkNote'),
    HeddleApi: Java.loadClass('dev.acemagex.heddle.api.HeddleApi'),
    Service: Java.loadClass('dev.acemagex.heddle.input.UnusedUseService'),
    Payload: Java.loadClass('dev.acemagex.heddle.input.UnusedUsePayload'),
    Kind: Java.loadClass('dev.acemagex.heddle.input.UnusedUsePayload$Kind')
  }
  e.records = function () { return e.StintApi.records(server) }
  e.at = function (x, y, z) { return new e.BlockPos(x, y, z) }
  e.put = function (x, y, z, block) { e.level.setBlockAndUpdate(e.at(x, y, z), block.defaultBlockState()) }
  e.id = function (s) { return e.ResourceLocation.parse(s) }
  var tick = 300000 + Math.floor(Math.random() * 100000)
  // A stand-in of the test's own, in survival, at a place.
  e.standIn = function (name, uuidTail, x, y, z) {
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var fake = FakePlayerFactory.get(e.level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-' + uuidTail), name))
    fake.setGameMode(e.GameType.SURVIVAL)
    fake.setPos(x, y, z)
    fake.getInventory().clearContent()
    return fake
  }
  // A mark through Heddle's own server path, the note built with Stint's own code from what the stand-in's client would
  // hold at the block: the server's record there, as the client's map would show it. Returns null when Heddle took the
  // report, or its reason for dropping it.
  e.markBlock = function (fake, x, y, z) {
    var pos = e.at(x, y, z)
    var seen = e.records().at(e.level.getDimensionKey(), pos).map(function (r) { return r.identity() })

    var notes = e.MarkNote.notes(seen)   // built in Java: the 64-bit note never passes through a script number
    tick += 40
    return e.Service.instance().receive(fake, new e.Payload(e.Kind.BLOCK, pos, e.Direction.UP, e.Vec3.atCenterOf(pos), 0, fake.getInventory().selected, false, notes), tick)
  }
  e.markEntity = function (fake, entity) {

    var notes = e.MarkNote.notes(e.records().of(entity).map(function (r) { return r.identity() }))
    tick += 40
    var pos = entity.blockPosition()
    return e.Service.instance().receive(fake, new e.Payload(e.Kind.ENTITY, pos, e.Direction.UP, entity.position(), entity.getId(), fake.getInventory().selected, false, notes), tick)
  }
  e.record = function (x, y, z) { return e.records().at(e.level.getDimensionKey(), e.at(x, y, z)) }
  e.step = function (rv, id) {
    var steps = rv.steps()
    for (var i = 0; i < steps.size(); i++) if (String(steps.get(i).id()) == id) return steps.get(i)
    return null
  }
  e.state = function (rv, id) { var s = e.step(rv, id); return s == null ? 'none' : String(s.state()) }
  e.act = function (fake, rv, step, score) { return e.StintApi.stints().act(fake, rv.identity(), step, new e.Score(score)) }
  e.count = function (fake, item) {
    var n = 0
    var inv = fake.getInventory()
    for (var i = 0; i < inv.getContainerSize(); i++) { var s = inv.getItem(i); if (s.getItem() == item) n += s.getCount() }
    return n
  }
  e.endSession = function (fake, rv) {
    e.HeddleApi.activities().get(fake, e.id('stint:session'), rv.identity().asKey()).ifPresent(function (a) { a.end() })
  }
  // A row: fn answers true, or what it saw instead.
  e.check = function (name, fn, describe) {
    var got
    try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
    t.log(name + ': ' + got)
    t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
  }
  return e
}

// Forceloads a test's chunks for the run, and lifts them in its cleanup.
function stintForce(t, key, x0, z0, x1, z1) {
  var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
  server.persistentData.putString(key, '1')
  t.cmd('execute in minecraft:overworld run forceload add ' + x0 + ' ' + z0 + ' ' + x1 + ' ' + z1)
  return function () {
    server.persistentData.remove(key)
    t.cmd('execute in minecraft:overworld run forceload remove ' + x0 + ' ' + z0 + ' ' + x1 + ' ' + z1)
  }
}
