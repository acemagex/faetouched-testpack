// Heddle 0.7.0's unused right-click, the server's half (B-123; suite/heddle/docs/testing.md, H15). A headless server has
// no client to send heddle:unused_use, so the rows hand reports to the server's checks directly
// (UnusedUseService.receive) for a machine's stand-in player, which the service accepts only under -Dheddle.test=true
// (the headless tool's --jvm-prop heddle.test=true); without it the rows say skipped. The client's half (the game's
// right-click falling through, the fresh press, the sneaking and mining switches on the client) is the person-only
// check. Each report gets its own tick, since the service counts reports per second.
//   posted            a report at a block in reach posts UnusedUseEvent once, with its note and its hit
//   miss / entity     a miss posts a miss; a report at a pig in reach posts an entity hit
//   while mining      a press made while mining is posted with whileMining (input.while_mining is on by default)
//   out of reach      a block 30 away is dropped
//   point checks      a block hit's point 5 blocks off the block, a miss's point that is not a number, and a miss's
//                     point 58 blocks away are dropped
//   switches          the server checks both switches again (while mining off, sneaking never)
//   item in use       a report while a shield is raised is dropped (an open menu has no row: see the note above it)
//   another slot      a report naming another hotbar slot is dropped
//   spectator         a spectator's report is dropped
//   rate              the 11th report in one second is dropped (input.unused_use_per_second is 10)
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

// Only under the switch H15 needs to run at all: in an ordinary game the list would grow with every idle right-click.
var H15_SEEN = { list: [] }
try {
  if (Java.loadClass('java.lang.Boolean').getBoolean('heddle.test')) NativeEvents.onEvent(Java.loadClass('dev.acemagex.heddle.api.UnusedUseEvent'), function (e) {
    var note = e.note(Java.loadClass('net.minecraft.resources.ResourceLocation').fromNamespaceAndPath('heddle', 'test_note'))
    H15_SEEN.list.push({ hit: String(e.getHit().getType()), whileMining: e.whileMining(), note: note.isPresent() ? Number(note.getAsLong()) : -1 })
  })
} catch (err) {
  console.error('[testworld] H15: could not listen to UnusedUseEvent: ' + err)
}

TEST_WORLD_TESTS['H15'] = {
  id: 'H15',
  title: 'Heddle 0.7.0: the unused right-click, the server\'s checks and the event',
  from: 'systems suite phase 2a, segment 1 (B-123)',
  timeout: 20 * 20,
  expect: 1,
  run: function (t) {
    var Service
    try { Service = Java.loadClass('dev.acemagex.heddle.input.UnusedUseService') } catch (err) { t.done('skipped', 'Heddle 0.7.0\'s unused right-click is not there: ' + err); return }
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('heddle.test') } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'the server runs without -Dheddle.test=true: stand-in players\' reports are refused'); return }
    var service = Service.instance()
    if (service == null) { t.done('skipped', 'no running service'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
    var HashMap = Java.loadClass('java.util.HashMap')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var Payload = Java.loadClass('dev.acemagex.heddle.input.UnusedUsePayload')
    var Kind = Java.loadClass('dev.acemagex.heddle.input.UnusedUsePayload$Kind')
    var GameType = Java.loadClass('net.minecraft.world.level.GameType')
    var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var fake = FakePlayerFactory.getMinecraft(level)
    fake.setGameMode(GameType.SURVIVAL)
    fake.setPos(60.5, 150, 2.5)
    var slot = fake.getInventory().selected
    var tick = 100000
    function nextTick() { tick += 40; return tick }
    function notes() {
      // one long per mod since Heddle 0.9.0 (made a java.lang.Long here, as a JS number is a double)
      var m = new HashMap()
      m.put(ResourceLocation.fromNamespaceAndPath('heddle', 'test_note'), Java.loadClass('java.lang.Long').valueOf('42'))
      return m
    }
    function report(kind, pos, entityId, s, whileMining) {
      return new Payload(kind, pos, Direction.SOUTH, Vec3.atCenterOf(pos), entityId, s, whileMining, notes())
    }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    function seen() { return H15_SEEN.list.length }
    var near = new BlockPos(60, 150, 0)
    level.setBlockAndUpdate(near, Java.loadClass('net.minecraft.world.level.block.Blocks').STONE.defaultBlockState())

    check('posted', function () {
      var before = seen()
      var why = service.receive(fake, report(Kind.BLOCK, near, 0, slot, false), nextTick())
      var last = H15_SEEN.list[seen() - 1]
      return why == null && seen() == before + 1 && last.hit == 'BLOCK' && last.note == 42 && !last.whileMining ? true : 'dropped: ' + why + ', events ' + (seen() - before) + ', last ' + JSON.stringify(last)
    }, 'a report at a block in reach posts UnusedUseEvent once, carrying its block hit and the mod\'s note')
    check('miss', function () {
      var before = seen()
      var why = service.receive(fake, report(Kind.MISS, near, 0, slot, false), nextTick())
      return why == null && seen() == before + 1 && H15_SEEN.list[seen() - 1].hit == 'MISS' ? true : 'dropped: ' + why
    }, 'a miss posts a miss')
    check('entity', function () {
      var pig = EntityType.PIG.create(level)
      pig.setPos(61.5, 150, 3.5)
      pig.setNoAi(true)
      level.addFreshEntity(pig)
      var before = seen()
      var why = service.receive(fake, report(Kind.ENTITY, BlockPos.containing(pig.position()), pig.getId(), slot, false), nextTick())
      pig.discard()
      return why == null && seen() == before + 1 && H15_SEEN.list[seen() - 1].hit == 'ENTITY' ? true : 'dropped: ' + why
    }, 'a report at a pig in reach posts an entity hit')
    check('while mining', function () {
      var before = seen()
      var why = service.receive(fake, report(Kind.BLOCK, near, 0, slot, true), nextTick())
      return why == null && seen() == before + 1 && H15_SEEN.list[seen() - 1].whileMining === true ? true : 'dropped: ' + why
    }, 'a press made while mining is posted, marked whileMining (input.while_mining is on by default)')
    function dropped(name, payloadFn, want, describe) {
      check(name, function () {
        var before = seen()
        var why = service.receive(fake, payloadFn(), nextTick())
        return why != null && String(why).indexOf(want) >= 0 && seen() == before ? true : 'answer ' + why + ', events ' + (seen() - before)
      }, describe)
    }
    dropped('out of reach', function () { return report(Kind.BLOCK, new BlockPos(60, 150, 30), 0, slot, false) }, 'out of reach', 'a block 30 away is dropped')
    function reportAt(kind, pos, at) { return new Payload(kind, pos, Direction.SOUTH, at, 0, slot, false, notes()) }
    dropped('point off the block', function () { return reportAt(Kind.BLOCK, near, new Vec3(60.5, 150.5, 5.5)) }, 'a point off the block',
      'a block hit whose point lies 5 blocks from the block is dropped (vanilla\'s bound on a use-on, 1.0000001 per axis)')
    dropped('point not a number', function () { return reportAt(Kind.MISS, near, new Vec3(0 / 0, 150, 0)) }, 'not a number', 'a miss whose point is not a number is dropped')
    dropped('miss out of reach', function () { return reportAt(Kind.MISS, near, new Vec3(60.5, 150, 60.5)) }, 'a point out of reach', 'a miss whose point lies 58 blocks away is dropped')
    var InputSettings = Java.loadClass('dev.acemagex.heddle.input.InputSettings')
    check('switches', function () {
      var mining = service.receive(fake, report(Kind.BLOCK, near, 0, slot, true), nextTick(), new InputSettings(false, false))
      var sneaking
      try {
        fake.setShiftKeyDown(true)
        sneaking = service.receive(fake, report(Kind.BLOCK, near, 0, slot, false), nextTick(), new InputSettings(true, true))
      } finally {
        fake.setShiftKeyDown(false)
      }
      return String(mining).indexOf('while mining') >= 0 && String(sneaking).indexOf('sneaking') >= 0 ? true : 'while mining off ' + mining + ', sneaking never ' + sneaking
    }, 'the server checks both switches again: a press while mining with while_mining off, and a sneaking press with sneaking_at_usable never, are dropped')
    // No row for an open menu: a stand-in's openMenu opens nothing, and a script that makes a menu itself has KubeJS
    // reflect the menu's class, which made the dedicated server load the client-only RecipeBookCategories (2026-12-09).
    // The check (player.containerMenu != player.inventoryMenu) is read in UnusedUseService.receive.
    check('item in use', function () {
      var why
      var InteractionHand = Java.loadClass('net.minecraft.world.InteractionHand')
      var ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
      var Items = Java.loadClass('net.minecraft.world.item.Items')
      try {
        fake.setItemInHand(InteractionHand.OFF_HAND, new ItemStack(Items.SHIELD))
        fake.startUsingItem(InteractionHand.OFF_HAND)
        why = service.receive(fake, report(Kind.BLOCK, near, 0, slot, false), nextTick())
      } finally {
        fake.stopUsingItem()
        fake.setItemInHand(InteractionHand.OFF_HAND, ItemStack.EMPTY)
      }
      return String(why).indexOf('an item is in use') >= 0 ? true : 'answer ' + why
    }, 'a report while an item is in use (a raised shield) is dropped')
    dropped('another slot', function () { return report(Kind.BLOCK, near, 0, (slot + 1) % 9, false) }, 'another hotbar slot', 'a report naming another hotbar slot is dropped')
    check('spectator', function () {
      var why
      try {
        fake.setGameMode(GameType.SPECTATOR)
        why = service.receive(fake, report(Kind.BLOCK, near, 0, slot, false), nextTick())
      } finally {
        fake.setGameMode(GameType.SURVIVAL)
      }
      return why != null && String(why).indexOf('spectator') >= 0 ? true : 'answer ' + why
    }, 'a spectator\'s report is dropped')
    check('rate', function () {
      var at = nextTick()
      var answers = []
      for (var i = 0; i < 11; i++) answers.push(service.receive(fake, report(Kind.BLOCK, near, 0, slot, false), at))
      var first10 = answers.slice(0, 10).every(function (a) { return a == null })
      return first10 && answers[10] != null && String(answers[10]).indexOf('too many') >= 0 ? true : 'answers ' + answers
    }, 'ten reports in one second are taken and the eleventh is dropped (input.unused_use_per_second 10)')
    level.setBlockAndUpdate(near, Java.loadClass('net.minecraft.world.level.block.Blocks').AIR.defaultBlockState())
    t.fromRows('Heddle 0.7.0\'s unused right-click, the server\'s half')
  }
}
