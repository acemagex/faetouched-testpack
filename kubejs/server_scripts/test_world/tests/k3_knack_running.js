// Knack 0.1.0's activation, runs, cost and ends (B-124; suite/knack/docs/testing.md, K3). A headless server has no client,
// so activation goes through Heddle's own path (UnusedUseService.receive, as H15 does) with Knack's note in the report, for
// a stand-in player of K3's own (the runner starts every test at once, and H14 ends every activity of the shared
// FakePlayerFactory.getMinecraft player, as H16 found), which Heddle accepts under -Dheddle.test=true and Knack treats as
// real under -Dknack.test=true; without both the rows say skipped. Ends by time are driven by Heddle's onTick, death by
// posting LivingDeathEvent (as H14 does). Only the stand-in's events count, from a mark taken when the run starts (or a
// row's own mark); the cleanup and the opening clear end its runs and activities and clear its cooldowns, and the first row
// waits out Knack's 10-tick margin, so a K3 started again in the same server, after one that ended or was cut off, begins
// as the first did.
//   activates      a press with the note starts faetouched:k_flat (a knack:run run); KnackEvents.activated is seen
//   cost           the activation cost wears the shovel by 3
//   second press   a second press is ignored (still one run, no second cost)
//   break speed    with the run going the stand-in's dig speed on dirt is 4 times what it is without
//   margin         the run's stated end is 40 ticks after activation and its own end 10 later
//   margin speed   between the two, the server's dig speed is still 4 times
//   ran out        the run ends by itself (RAN_OUT)
//   cooldown       after the run, a press is refused by the cooldown (no run)
//   would break    with one point left a press starts nothing and takes nothing
//   other knack    a note naming another knack than the held one is not handled
//   not survival   in creative a press is not handled: a running mode is not switched off (only Knack's gate stops it)
//   per block      with k_flat_block running, breaking dirt wears the shovel by 3 (the game's 1, the knack's 2), and once
//                  it has ended by 1
//   both costs     k_flat_both takes 1 on activation and then 1 per block while it runs (2 with the game's)
//   mode toggles   faetouched:k_mode switches on and off (ACTIVATED_AGAIN, seen by KnackEvents.ended)
//   mode fresh tool ends, mode end command   a tool without the knack ends it with its note; /knack end ends it
//   one mode       switching on k_mode_b ends k_mode (STOPPED)
//   paused         heddle:test_high pauses a running mode; switching on another mode is then refused and the paused one
//                  stays (R1); the activity's end resumes it
//   plain beside a mode  starting a PLAIN run (k_flat_both) leaves the mode running
//   swap ends      knack:swap with the stand-in as actor ends its mode (R2)
//   death          a death ends both a run and a mode (DEATH), keeps the cooldown and clears the data
//   creative       a change to creative the game makes with no event clears the data at the once-a-second check
//   loaded press   a press on a loaded block (the pressed block's chunk forced, as a real player's is loaded) starts the
//                  plain run k_flat_both and takes its cost, Stint loaded or not (B-167)
// The presses from activates to per block's land on an unloaded block (the stand-in loads no chunks; per block's first
// breakDirt loads the chunk, so the rows after it press on a loaded one). With Stint loaded they are B-168's test: since
// Heddle 0.11.1 and Stint 0.3.1 a touch on a block the server has not loaded is no stint's, so the press reaches Knack
// (B-167 found it swallowed under Stint 0.3.0). The presses stay where they are.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES

// "loaded press" forces the overworld chunk of near (64, 150, 0); a K3 cut off before it releases the chunk leaves this
// flag, and the cleanup or the runner's next start releases it (as C1 does), so a forced chunk never outlives K3 and never
// loads the ground the earlier presses (B-168's test) must find unloaded
var TW_K3_KEY = 'faetouched_testworld_k3_forceload'
var TW_K3_RESTORE = ['execute in minecraft:overworld run forceload remove 64 0']
TEST_WORLD_RESTORES[TW_K3_KEY] = TW_K3_RESTORE

var K3_SEEN = { activated: [], ended: [] }
var K3_END = null
if (Platform.isLoaded('knack') && Java.loadClass('java.lang.Boolean').getBoolean('knack.test')) {
  try {
    // only K3's own stand-in counts: another test's Knack runs at the same time leave no entry here
    KnackEvents.activated(function (e) { if (String(e.player.getGameProfile().getName()) == 'k3_player') K3_SEEN.activated.push(String(e.knack)) })
    KnackEvents.ended(function (e) { if (String(e.player.getGameProfile().getName()) == 'k3_player') K3_SEEN.ended.push(String(e.knack) + ' ' + String(e.reason)) })
  } catch (err) {
    console.error('[testworld] K3: could not listen to KnackEvents: ' + err)
  }
}

TEST_WORLD_TESTS['K3'] = {
  id: 'K3',
  title: 'Knack 0.1.0: activation, runs, the cost and ends',
  from: 'systems suite phase 2a, segment 2 (B-124)',
  timeout: 30 * 20,
  expect: 1,
  cleanup: function (t) {
    if (K3_END != null) { try { K3_END() } catch (err) { console.error('[testworld] K3: cleanup: ' + err) } }
    if (t.server.persistentData.contains(TW_K3_KEY)) {
      TW_K3_RESTORE.forEach(function (c) { t.server.runCommandSilent(c) })
      t.server.persistentData.remove(TW_K3_KEY)
    }
  },
  run: function (t) {
    if (!Platform.isLoaded('knack')) { t.done('skipped', 'Knack is not installed'); return }
    var KnackMod = Java.loadClass('dev.acemagex.knack.Knack')
    var Bool = Java.loadClass('java.lang.Boolean')
    if (!Bool.getBoolean('knack.test') || !Bool.getBoolean('heddle.test')) { t.done('skipped', 'the server needs -Dknack.test=true and -Dheddle.test=true'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi')
    var acts = HeddleApi.activities()
    var BeginRequest = Java.loadClass('dev.acemagex.heddle.api.BeginRequest')
    var Started = Java.loadClass('dev.acemagex.heddle.api.Begun$Started')
    var Service = Java.loadClass('dev.acemagex.heddle.input.UnusedUseService')
    var Payload = Java.loadClass('dev.acemagex.heddle.input.UnusedUsePayload')
    var Kind = Java.loadClass('dev.acemagex.heddle.input.UnusedUsePayload$Kind')
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
    var CompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
    var HashMap = Java.loadClass('java.util.HashMap')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var GameType = Java.loadClass('net.minecraft.world.level.GameType')
    var InteractionHand = Java.loadClass('net.minecraft.world.InteractionHand')
    var ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
    var Items = Java.loadClass('net.minecraft.world.item.Items')
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var List = Java.loadClass('java.util.List')
    var JsonParser = Java.loadClass('com.google.gson.JsonParser')
    var RuleContext = Java.loadClass('dev.acemagex.heddle.api.RuleContext')
    var Outputs = Java.loadClass('dev.acemagex.heddle.api.Outputs')
    var NeoForge = Java.loadClass('net.neoforged.neoforge.common.NeoForge')
    var LivingDeathEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent')
    var PlayerTickPost = Java.loadClass('net.neoforged.neoforge.event.tick.PlayerTickEvent$Post')
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var PlayerActions = HeddleApi.actions()
    var BreakRequest = Java.loadClass('dev.acemagex.heddle.api.BreakRequest')
    var service = Service.instance()
    var running = KnackMod.running()
    var rules = HeddleApi.rules(server.registryAccess())
    var fake = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000c3'), 'k3_player'))
    var HIGH = ResourceLocation.fromNamespaceAndPath('heddle', 'test_high')
    var testKnacks = ['faetouched:k_flat', 'faetouched:k_flat_block', 'faetouched:k_flat_both', 'faetouched:k_mode', 'faetouched:k_mode_b']
    // the stand-in's runs, activities and cooldowns, so a K3 started again soon after (or cut off by a new run) begins
    // where the first did
    function endAll() {
      running.runs(fake).forEach(function (r) { r.stop() })
      acts.list(fake).forEach(function (v) { acts.get(fake, v.kind(), v.key()).ifPresent(function (a) { a.end() }) })
      testKnacks.forEach(function (k) { running.clearCooldown(fake, ResourceLocation.parse(k)) })
    }
    K3_END = endAll
    endAll()
    fake.setGameMode(GameType.SURVIVAL)
    fake.setPos(64.5, 150, 2.5)
    var near = new BlockPos(64, 150, 0)
    var tick = 200000
    var markActivated = K3_SEEN.activated.length
    var markEnded = K3_SEEN.ended.length
    function activated(knack) { return K3_SEEN.activated.slice(markActivated).indexOf(knack) >= 0 }
    function ended(text, since) { return K3_SEEN.ended.slice(since === undefined ? markEnded : since).indexOf(text) >= 0 }
    function mark() { return K3_SEEN.ended.length }
    function endedList() { return K3_SEEN.ended.slice(markEnded).join(', ') }
    function id(s) { return ResourceLocation.parse(s) }
    function grant(knack) {
      var stack = new ItemStack(Items.IRON_SHOVEL)
      var outcome = rules.outcome(JsonParser.parseString('{ "type": "knack:grant", "knack": "' + knack + '" }')).getOrThrow()
      var out = Outputs.ofItems(List.of(stack))
      outcome.apply(RuleContext.of(level).item(stack).build(), out)
      return out.items().get(0)
    }
    function hold(stack) { fake.setItemInHand(InteractionHand.MAIN_HAND, stack); return stack }
    function held() { return fake.getItemInHand(InteractionHand.MAIN_HAND) }
    function press(knack) {
      var notes = new HashMap()
      // the note Knack's client sends (Activation.noteFor, one long since Knack 0.3.0 on Heddle 0.9.0), built with Knack's
      // own code as before (B-129); a note that came back changed from its trip through the script (a long held as a
      // double would lose its low bits) is reported, so a row never passes on a note the client would not send
      var Activation = Java.loadClass('dev.acemagex.knack.act.Activation')
      notes.put(id('knack:activate'), Activation.noteFor('active', id(knack)))
      if (!Activation.agrees(notes.get(id('knack:activate')), 'active', id(knack))) console.error('[testworld] the knack:activate note changed on its way through the script')
      tick += 40
      return service.receive(fake, new Payload(Kind.BLOCK, near, Direction.SOUTH, Vec3.atCenterOf(near), 0, fake.getInventory().selected, false, notes), tick)
    }
    var breakAt = 4
    function breakDirt() {
      var pos = new BlockPos(64, 150, breakAt++)
      level.setBlock(pos, Blocks.DIRT.defaultBlockState(), 3)
      var before = held().getDamageValue()
      PlayerActions.breakBlock(fake, pos, BreakRequest.of(id('faetouched:k3_break')).anyDistance())
      return held().getDamageValue() - before
    }
    function setData(knack) {
      running.updateData(fake, id(knack), function (tag) { var c = tag.copy(); c.putInt('k3', 1); return c })
    }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    // A K3 cut off by a new run stops k_flat, and Knack keeps its speed for the 10-tick margin after a stop (not saved,
    // and no script can clear it), so the next K3 waits it out before it reads the base dig speed.
    t.after(12, begin)
    function begin() {
    var flat = id('faetouched:k_flat')
    var both = id('faetouched:k_flat_both')
    var dirt = Blocks.DIRT.defaultBlockState()
    var shovel = hold(grant('faetouched:k_flat'))
    var baseSpeed = fake.getDigSpeed(dirt, near)
    var wearBefore = shovel.getDamageValue()
    var clockAt = acts.clock(fake)
    check('activates', function () {
      press('faetouched:k_flat')
      var run = running.run(fake, flat)
      return run.isPresent() && activated('faetouched:k_flat') ? true : 'run ' + run.isPresent() + ', seen ' + K3_SEEN.activated.slice(markActivated)
    }, 'a press with the note starts the run, and KnackEvents.activated is seen')
    check('cost', function () {
      var worn = held().getDamageValue() - wearBefore
      return worn == 3 ? true : 'worn by ' + worn
    }, 'the activation cost wears the shovel by 3')
    check('second press', function () {
      var before = held().getDamageValue()
      press('faetouched:k_flat')
      var after = held().getDamageValue()
      return after == before && running.runs(fake).size() == 1 ? true : 'wear ' + before + ' -> ' + after + ', runs ' + running.runs(fake).size()
    }, 'a second press during the run is ignored and costs nothing')
    check('break speed', function () {
      var during = fake.getDigSpeed(dirt, near)
      return Math.abs(during - 4 * baseSpeed) < 0.001 ? true : 'base ' + baseSpeed + ', during ' + during
    }, 'with the run going, the dig speed on dirt is 4 times what it is without')
    check('margin', function () {
      var run = running.run(fake, flat).get()
      var stated = run.endsAt().getAsLong() - clockAt
      var own = run.holdsUntil().getAsLong() - run.endsAt().getAsLong()
      return stated >= 40 && stated <= 41 && own == 10 ? true : 'stated ' + stated + ', margin ' + own
    }, 'the stated end is 40 ticks after activation, and the run\'s own end 10 later')
    // inside the margin: past the stated end (40) and before the run's own end (50); real ticks move the clock
    t.after(45, function () {
      check('margin speed', function () {
        var run = running.run(fake, flat)
        var now = acts.clock(fake)
        var inside = run.isPresent() && now > run.get().endsAt().getAsLong() && now < run.get().holdsUntil().getAsLong()
        var during = fake.getDigSpeed(dirt, near)
        return inside && Math.abs(during - 4 * baseSpeed) < 0.001 ? true : 'inside the margin ' + inside + ' at ' + now + ', speed ' + during
      }, 'between the stated end and the run\'s own end, the server\'s dig speed is still 4 times')
      t.after(10, rest)
    })
    function rest() {
      acts.onTick(fake)
      check('ran out', function () {
        return running.run(fake, flat).isEmpty() && ended('faetouched:k_flat RAN_OUT') ? true : 'ended ' + endedList()
      }, 'the run ends by itself (RAN_OUT, seen by KnackEvents.ended)')
      check('cooldown', function () {
        press('faetouched:k_flat')
        return running.run(fake, flat).isEmpty() && running.cooldownUntil(fake, flat) > acts.clock(fake) ? true : 'cooldown until ' + running.cooldownUntil(fake, flat) + ' at ' + acts.clock(fake)
      }, 'after the run, a press is refused by the cooldown')
      check('would break', function () {
        var worn = hold(grant('faetouched:k_flat_both'))
        worn.setDamageValue(worn.getMaxDamage() - 1)
        running.clearCooldown(fake, both)
        press('faetouched:k_flat_both')
        return running.run(fake, both).isEmpty() && held().getDamageValue() == worn.getMaxDamage() - 1
          ? true : 'run ' + running.run(fake, both).isPresent()
      }, 'with one point left, a press starts nothing and takes nothing')
      check('other knack', function () {
        hold(grant('faetouched:k_flat_both'))
        press('faetouched:k_mode')
        return running.runs(fake).isEmpty() ? true : 'runs ' + running.runs(fake)
      }, 'a note naming another knack than the held one is not handled')
      check('not survival', function () {
        // a mode already on, then creative with no event and no tick (Heddle's survival-only rule has not ended it): a
        // press would switch it off (ACTIVATED_AGAIN), and only Knack's own gate refuses it outside survival
        hold(grant('faetouched:k_mode'))
        press('faetouched:k_mode')
        var on = running.run(fake, id('faetouched:k_mode')).isPresent()
        var m = mark()
        fake.gameMode.changeGameModeForPlayer(GameType.CREATIVE)
        press('faetouched:k_mode')
        var stillOn = running.run(fake, id('faetouched:k_mode')).isPresent() && !ended('faetouched:k_mode ACTIVATED_AGAIN', m)
        fake.gameMode.changeGameModeForPlayer(GameType.SURVIVAL)
        running.run(fake, id('faetouched:k_mode')).ifPresent(function (r) { r.stop() })
        return on && stillOn ? true : 'on ' + on + ', still on after the press in creative ' + stillOn + ', ended ' + endedList()
      }, 'in creative a press is not handled (a running mode is not switched off)')
      check('per block', function () {
        hold(grant('faetouched:k_flat_block'))
        press('faetouched:k_flat_block')
        var during = breakDirt()
        running.run(fake, id('faetouched:k_flat_block')).ifPresent(function (r) { r.stop() })
        var after = breakDirt()
        return during == 3 && after == 1 ? true : 'worn by ' + during + ' while running, ' + after + ' after'
      }, 'with k_flat_block running, breaking dirt wears the shovel by 3 (the game\'s 1, the knack\'s 2), and once it has ended by 1')
      check('both costs', function () {
        var s = hold(grant('faetouched:k_flat_both'))
        running.clearCooldown(fake, both)
        var before = s.getDamageValue()
        press('faetouched:k_flat_both')
        var onActivation = held().getDamageValue() - before
        var perBlock = breakDirt()
        running.run(fake, both).ifPresent(function (r) { r.stop() })
        return onActivation == 1 && perBlock == 2 ? true : 'activation ' + onActivation + ', a block ' + perBlock
      }, 'k_flat_both takes 1 on activation and then 1 per block while it runs (2 with the game\'s)')
      check('mode toggles', function () {
        var m = mark()
        hold(grant('faetouched:k_mode'))
        press('faetouched:k_mode')
        var on = running.run(fake, id('faetouched:k_mode')).isPresent()
        press('faetouched:k_mode')
        var off = running.run(fake, id('faetouched:k_mode')).isEmpty()
        return on && off && ended('faetouched:k_mode ACTIVATED_AGAIN', m) ? true : 'on ' + on + ', off ' + off + ', ended ' + endedList()
      }, 'k_mode switches on and off (ACTIVATED_AGAIN)')
      // B-157: a tool that does not carry the running mode ends it with the mode's note; B-138: so does /knack end
      check('mode fresh tool ends', function () {
        var m = mark()
        hold(grant('faetouched:k_mode'))
        press('faetouched:k_mode')
        var on = running.run(fake, id('faetouched:k_mode')).isPresent()
        hold(new ItemStack(Items.IRON_SHOVEL))
        press('faetouched:k_mode')
        return on && running.run(fake, id('faetouched:k_mode')).isEmpty() && ended('faetouched:k_mode ACTIVATED_AGAIN', m)
          ? true : 'on ' + on + ', run left ' + running.run(fake, id('faetouched:k_mode')).isPresent() + ', ended ' + endedList()
      }, 'a right-click from a tool that does not carry the running mode ends it (ACTIVATED_AGAIN)')
      check('mode end command', function () {
        var m = mark()
        hold(grant('faetouched:k_mode'))
        press('faetouched:k_mode')
        var on = running.run(fake, id('faetouched:k_mode')).isPresent()
        hold(ItemStack.EMPTY)
        server.getCommands().performPrefixedCommand(fake.createCommandSourceStack(), 'knack end faetouched:k_mode')
        return on && running.run(fake, id('faetouched:k_mode')).isEmpty() && ended('faetouched:k_mode STOPPED', m)
          ? true : 'on ' + on + ', run left ' + running.run(fake, id('faetouched:k_mode')).isPresent() + ', ended ' + endedList()
      }, '/knack end ends the caller\'s run with nothing carrying it (STOPPED)')
      check('one mode', function () {
        var m = mark()
        hold(grant('faetouched:k_mode'))
        press('faetouched:k_mode')
        hold(grant('faetouched:k_mode_b'))
        press('faetouched:k_mode_b')
        return running.run(fake, id('faetouched:k_mode')).isEmpty() && running.run(fake, id('faetouched:k_mode_b')).isPresent()
          && ended('faetouched:k_mode STOPPED', m) ? true : 'ended ' + endedList()
      }, 'switching on k_mode_b ends k_mode (STOPPED)')
      check('paused', function () {
        // k_mode_b runs from the row above; heddle:test_high (priority 20, claiming heddle:attack) outranks it
        var high = acts.begin(fake, BeginRequest.of(HIGH, 'k3'))
        if (!(high instanceof Started)) return 'heddle:test_high was not begun: ' + high
        var modeB = running.run(fake, id('faetouched:k_mode_b'))
        var paused = modeB.isPresent() && modeB.get().paused()
        hold(grant('faetouched:k_mode'))
        press('faetouched:k_mode')
        var refused = running.run(fake, id('faetouched:k_mode')).isEmpty() && running.run(fake, id('faetouched:k_mode_b')).isPresent()
        high.activity().end()
        var resumed = running.run(fake, id('faetouched:k_mode_b')).isPresent() && !running.run(fake, id('faetouched:k_mode_b')).get().paused()
        hold(grant('faetouched:k_mode_b'))
        return paused && refused && resumed ? true : 'paused ' + paused + ', the other refused and the paused kept ' + refused + ', resumed ' + resumed
      }, 'heddle:test_high pauses the mode; another mode is then refused and the paused one stays (R1); the activity\'s end resumes it')
      check('plain beside a mode', function () {
        hold(grant('faetouched:k_flat_both'))
        running.clearCooldown(fake, both)
        press('faetouched:k_flat_both')
        var bothRun = running.run(fake, id('faetouched:k_mode_b')).isPresent() && running.run(fake, both).isPresent()
        running.run(fake, both).ifPresent(function (r) { r.stop() })
        hold(grant('faetouched:k_mode_b'))
        return bothRun ? true : 'mode ' + running.run(fake, id('faetouched:k_mode_b')).isPresent() + ', plain ' + running.run(fake, both).isPresent()
      }, 'a PLAIN run never ends a mode (k_flat_both beside k_mode_b)')
      check('swap ends', function () {
        var stack = held()
        var outcome = rules.outcome(JsonParser.parseString('{ "type": "knack:swap", "slot": "active" }')).getOrThrow()
        var out = Outputs.ofItems(List.of(stack.copy()))
        outcome.apply(RuleContext.of(level).actor(fake).item(stack).build(), out)
        return running.run(fake, id('faetouched:k_mode_b')).isEmpty() ? true : 'k_mode_b still runs'
      }, 'knack:swap with the stand-in as actor ends its mode (R2)')
      check('death', function () {
        var m = mark()
        hold(grant('faetouched:k_mode'))
        press('faetouched:k_mode')
        hold(grant('faetouched:k_flat'))
        running.clearCooldown(fake, flat)
        press('faetouched:k_flat')
        setData('faetouched:k_flat')
        var started = running.run(fake, flat).isPresent() && running.run(fake, id('faetouched:k_mode')).isPresent()
        var hadData = !running.data(fake, flat).isEmpty()
        NeoForge.EVENT_BUS.post(new LivingDeathEvent(fake, level.damageSources().generic()))
        return started && hadData && running.runs(fake).isEmpty() && running.cooldownUntil(fake, flat) > acts.clock(fake)
          && ended('faetouched:k_flat DEATH', m) && ended('faetouched:k_mode DEATH', m) && running.data(fake, flat).isEmpty()
          ? true : 'started ' + started + ', data ' + hadData + ' -> ' + running.data(fake, flat) + ', runs ' + running.runs(fake).size() + ', ended ' + endedList()
      }, 'a death ends a run and a mode (DEATH), keeps the cooldown and clears the data')
      check('creative', function () {
        setData('faetouched:k_flat')
        var hadData = !running.data(fake, flat).isEmpty()
        // a change the game makes with no event, then the once-a-second check on a posted tick
        fake.gameMode.changeGameModeForPlayer(GameType.CREATIVE)
        fake.tickCount = 20
        NeoForge.EVENT_BUS.post(new PlayerTickPost(fake))
        var cleared = running.data(fake, flat).isEmpty()
        fake.setGameMode(GameType.SURVIVAL)
        return hadData && cleared ? true : 'data ' + hadData + ', cleared ' + cleared
      }, 'a change to creative the game makes with no event clears the data at the once-a-second check')
      // B-167: the press as a real player's is, on a loaded block. A real player's chunk is loaded around them; the
      // stand-in loads none, so the presses up to per block's (before its first breakDirt loads the chunk) land on an
      // unloaded block, which Stint 0.3.0 swallowed and Heddle 0.11.1 and Stint 0.3.1 leave to Knack (B-168). This row
      // forces the pressed block's chunk (TW_K3_RESTORE releases it if K3 is cut off), so it pins the real player's case
      // whatever loaded the chunk before, with Stint present.
      var cx = near.getX() >> 4
      var cz = near.getZ() >> 4
      var ChunkPos = Java.loadClass('net.minecraft.world.level.ChunkPos')
      var wasForced = level.getForcedChunks().contains(ChunkPos.asLong(cx, cz))
      if (!wasForced) {
        server.persistentData.putString(TW_K3_KEY, '1')
        level.setChunkForced(cx, cz, true)
      }
      t.after(5, function () {
        check('loaded press', function () {
          var loaded = level.isLoaded(near)
          var s = hold(grant('faetouched:k_flat_both'))
          running.clearCooldown(fake, both)
          var before = s.getDamageValue()
          press('faetouched:k_flat_both')
          var started = running.run(fake, both).isPresent()
          var cost = held().getDamageValue() - before
          running.run(fake, both).ifPresent(function (r) { r.stop() })
          return loaded && started && cost == 1 ? true : 'block loaded ' + loaded + ', run ' + started + ', cost ' + cost
        }, 'a press on a loaded block, as a real player\'s is, starts the plain run k_flat_both and takes its cost (Stint loaded or not; B-167)')
        if (!wasForced) {
          level.setChunkForced(cx, cz, false)
          server.persistentData.remove(TW_K3_KEY)
        }
        t.data({ running: Knack.running(fake).size(), cooldown: Knack.cooldown(fake, 'faetouched:k_flat'), charge: Knack.charge(fake, 'faetouched:k_flat') })
        t.fromRows()
      })
    }
    }
  }
}
