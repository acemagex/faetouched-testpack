// Knack 0.2.0's ramp and burst on the server (B-125; suite/knack/docs/testing.md, K4). Their test knacks and the test
// pickaxe tool type are pack data under faetouched:, generated here (as K1 does) ONLY when the server runs with
// -Dknack.test=true. A headless server has no client: mining is posted as NeoForge's LeftClickBlock for a stand-in, the
// player's ticks as PlayerTickEvent.Post (a stand-in's own tick does nothing), activation goes through Heddle's unused
// right-click (as K3), and the client's copy of the knack's data is read from Knack's knack:state entry (what Knack sent
// to the player). Two stand-ins of K4's own, k4r_player for the ramp and k4b_player for the burst, each started clean:
// a posted death ends its runs and clears its data and streaks (a death keeps cooldowns, so clean() clears those
// itself), and the first row waits out Knack's 10-tick margin.
//   ramp skips a cancelled press  a START another listener cancelled starts no streak
//   ramp rises      mining with faetouched:k_ramp (max 2 over 20 ticks, step 0.5) raises the step to 2, and the server's
//                   dig speed on stone with the modifier is twice the base
//   ramp off hand   the server replaces the held stack: the modifier is kept for Knack's margin (the client may still hold
//                   the pickaxe), then off, the step kept; the pickaxe back: on again
//   ramp falls      mining stopped: after grace_ticks (30) the client's copy falls to 1 while the server's step and the
//                   modifier hold for Knack's margin; then both are gone
//   ramp worn       with the per-block cost (1) and the game's point taking the last of the tool, a break refuses the
//                   cost and the step is held at worn_max_multiplier (1.5)
//   outside survival  a change to creative takes the modifier off at the next tick, with no margin
//   ramp leftover bar  a bar saved with no streak behind it is cleared at the next tick
//   burst starts    a press starts faetouched:k_burst (4 times for 30 ticks, cooldown 40, activation cost 2): the run, the
//                   cooldown at 70 ticks, the wear, 4 times the dig speed
//   burst its tool  the stack replaced by one that does not carry it: the modifier kept for the margin, then off (the
//                   run goes on); the pickaxe back: 4 times again
//   burst margin    between the stated end and the run's own end still 4 times; after it RAN_OUT, and base speed
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

if (Platform.isLoaded('knack') && Java.loadClass('java.lang.Boolean').getBoolean('knack.test')) {
  ServerEvents.generateData('after_mods', function (event) {
    event.json('faetouched:knack/knack/k_ramp', { format: 1, behaviour: 'knack:ramp',
      settings: { max_multiplier: 2, ramp_ticks: 20, grace_ticks: 30, step: 0.5, worn_max_multiplier: 1.5, block_bonus_ticks: 8 }, cost: { when: 'block', amount: 1 } })
    event.json('faetouched:knack/knack/k_burst', { format: 1, behaviour: 'knack:burst',
      settings: { multiplier: 4, duration_ticks: 30, cooldown_ticks: 40 }, cost: { when: 'activation', amount: 2 } })
    // every pickaxe but one marked with the test quale a_purity: K6 marks its own to reach the pack's faetouched:pickaxe
    event.json('faetouched:knack/tool_type/k_pick', { format: 1, order: -999, stacks: { type: 'heddle:all', conditions: [
      { type: 'heddle:tool_can', ability: 'pickaxe_dig' },
      { type: 'heddle:not', condition: { type: 'qualia:quale_is', quale: 'faetouched:a_purity', at_least: 1 } }] },
      slots: [{ id: 'active', kind: 'active', source: 'conferred', knacks: ['faetouched:k_ramp', 'faetouched:k_burst'] }] })
  })
}

var K4_END = null
var K4_SEEN = { ended: [] }
if (Platform.isLoaded('knack') && Java.loadClass('java.lang.Boolean').getBoolean('knack.test')) {
  try {
    // only K4's burst stand-in counts
    KnackEvents.ended(function (e) { if (String(e.player.getGameProfile().getName()) == 'k4b_player') K4_SEEN.ended.push(String(e.knack) + ' ' + String(e.reason)) })
  } catch (err) {
    console.error('[testworld] K4: could not listen to KnackEvents: ' + err)
  }
}
TEST_WORLD_TESTS['K4'] = {
  id: 'K4',
  title: 'Knack: the ramp and the burst, by attribute, with the guarded fall; the ramp stalls and takes its bonus',
  from: 'systems suite phase 2a, segment 3 (B-125)',
  timeout: 40 * 20,
  expect: 11,
  cleanup: function (t) {
    if (K4_END != null) { try { K4_END() } catch (err) { console.error('[testworld] K4: cleanup: ' + err) } }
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
    var Attributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
    var List = Java.loadClass('java.util.List')
    var JsonParser = Java.loadClass('com.google.gson.JsonParser')
    var RuleContext = Java.loadClass('dev.acemagex.heddle.api.RuleContext')
    var Outputs = Java.loadClass('dev.acemagex.heddle.api.Outputs')
    var NeoForge = Java.loadClass('net.neoforged.neoforge.common.NeoForge')
    var LivingDeathEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent')
    var PlayerTickPost = Java.loadClass('net.neoforged.neoforge.event.tick.PlayerTickEvent$Post')
    var LeftClick = Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$LeftClickBlock')
    var Action = Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$LeftClickBlock$Action')
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
    var UUID = Java.loadClass('java.util.UUID')
    var SpeedGuard = Java.loadClass('dev.acemagex.knack.behaviour.speed.SpeedGuard')
    var RampMining = Java.loadClass('dev.acemagex.knack.behaviour.ramp.RampMining')
    var PlayerActions = HeddleApi.actions()
    var BreakEvent = Java.loadClass('net.neoforged.neoforge.event.level.BlockEvent$BreakEvent')
    var BreakRequest = Java.loadClass('dev.acemagex.heddle.api.BreakRequest')
    var service = Service.instance()
    var running = KnackMod.running()
    var rules = HeddleApi.rules(server.registryAccess())
    var rampPlayer = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000c4'), 'k4r_player'))
    var burstPlayer = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000004b4'), 'k4b_player'))
    function id(s) { return ResourceLocation.parse(s) }
    var RAMP = id('faetouched:k_ramp')
    var BURST = id('faetouched:k_burst')
    var stone = Blocks.STONE.defaultBlockState()
    var near = new BlockPos(72, 150, 0)
    // what the stand-in mines: a real block, as a client never begins at air, and since Knack 0.4.3 a block that breaks at
    // once (air does) is one tick of mining. Its swing needs no posting: a stand-in's count of ticks since one stays at 0
    var rock = new BlockPos(72, 150, 1)
    var tick = 300000

    // a clean start for a stand-in: a posted death ends its runs, clears its data (Knack) and forgets its streaks (the
    // ramp), its cooldowns are cleared, and a posted tick with an empty hand takes its modifiers off
    function clean(fake) {
      fake.setGameMode(GameType.SURVIVAL)
      NeoForge.EVENT_BUS.post(new LivingDeathEvent(fake, level.damageSources().generic()))
      running.clearCooldown(fake, RAMP)
      running.clearCooldown(fake, BURST)
      fake.setItemInHand(InteractionHand.MAIN_HAND, ItemStack.EMPTY)
      NeoForge.EVENT_BUS.post(new PlayerTickPost(fake))
    }
    K4_END = function () { clean(rampPlayer); clean(burstPlayer); level.setBlock(rock, Blocks.AIR.defaultBlockState(), 3) }
    level.setBlock(rock, stone, 3)
    rampPlayer.setPos(72.5, 150, 2.5)
    burstPlayer.setPos(76.5, 150, 2.5)
    clean(rampPlayer)
    clean(burstPlayer)

    function grant(knack) {
      var stack = new ItemStack(Items.IRON_PICKAXE)
      var outcome = rules.outcome(JsonParser.parseString('{ "type": "knack:grant", "knack": "' + knack + '" }')).getOrThrow()
      var out = Outputs.ofItems(List.of(stack))
      outcome.apply(RuleContext.of(level).item(stack).build(), out)
      return out.items().get(0)
    }
    function hold(fake, stack) { fake.setItemInHand(InteractionHand.MAIN_HAND, stack); return stack }
    function postTick(fake) { NeoForge.EVENT_BUS.post(new PlayerTickPost(fake)) }
    function click(fake, action, pos) { NeoForge.EVENT_BUS.post(new LeftClick(fake, pos, Direction.UP, action)) }
    function modifier(fake, knack) {
      var m = fake.getAttribute(Attributes.BLOCK_BREAK_SPEED).getModifier(SpeedGuard.modifierId(knack))
      return m == null ? 0 : m.amount() + 1
    }
    // the step as the server reads it (held through a fall's margin) and as Knack sent it to the client
    function serverStep(fake, knack) { var d = running.data(fake, knack); return d.contains('step') ? d.getDouble('step') : 1 }
    function clientStep(fake, knack) { var d = KnackMod.STATE.get(fake).entry(knack).data(); return d.contains('step') ? d.getDouble('step') : 1 }
    // the HUD bar's pixels in the client's copy, as Knack sent it (0 when none)
    function clientBar(fake, knack) { var d = KnackMod.STATE.get(fake).entry(knack).data(); return d.contains('bar') ? d.getInt('bar') : 0 }
    function press(fake, knack) {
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
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    function close(a, b) { return Math.abs(a - b) < 0.001 }
    // posts a tick for the stand-in every tick, n times, then calls next
    function ticks(fake, n, each, next) {
      var i = 0
      function step() {
        postTick(fake)
        if (each) each(i)
        i++
        if (i < n) t.after(1, step); else next()
      }
      step()
    }

    t.after(12, stallRows)

    // B-181: the server counts only ticks spent mining, and a finished block adds its bonus
    function stallRows() {
      var fake = rampPlayer
      hold(fake, grant('faetouched:k_ramp'))
      postTick(fake)
      click(fake, Action.START, rock)
      ticks(fake, 6, null, function () {
        click(fake, Action.ABORT, rock)
        var barAtRelease = clientBar(fake, RAMP)
        ticks(fake, 18, null, function () {
          var held = serverStep(fake, RAMP)
          var barHeld = clientBar(fake, RAMP)
          click(fake, Action.START, rock)
          ticks(fake, 8, null, function () {
            check('ramp stalls', function () {
              var s = serverStep(fake, RAMP)
              var bar = clientBar(fake, RAMP)
              return close(held, 1) && close(s, 1.5) && barAtRelease > 0 && barHeld == barAtRelease && bar > barHeld
                ? true : 'after 6 ticks mined and 18 not: ' + held + ', after 8 more mined: ' + s + ', bar ' + barAtRelease + ', ' + barHeld + ', ' + bar
            }, 'nothing builds while not mining (24 ticks passed, 10 needed for a step), and mining goes on from where it was')
            click(fake, Action.ABORT, rock)
            bonusRow()
          })
        })
      })
      function bonusRow() {
        clean(fake)
        hold(fake, grant('faetouched:k_ramp'))
        t.after(12, function () {
          var at = new BlockPos(72, 150, 6)
          level.setBlock(at, stone, 3)
          postTick(fake)
          click(fake, Action.START, at)
          ticks(fake, 3, null, function () {
            var before = serverStep(fake, RAMP)
            click(fake, Action.STOP, at)
            NeoForge.EVENT_BUS.post(new BreakEvent(level, at, stone, fake))
            postTick(fake)
            check('ramp block bonus', function () {
              var s = serverStep(fake, RAMP)
              return close(before, 1) && close(s, 1.5) ? true : 'before the break ' + before + ', after ' + s
            }, 'finishing the block adds its bonus (k_ramp\'s 8 ticks): the first step comes with a few ticks mined')
            level.setBlock(at, Blocks.AIR.defaultBlockState(), 3)
            clean(fake)
            t.after(12, rampRows)
          })
        })
      }
    }

    function rampRows() {
      var fake = rampPlayer
      var pick = hold(fake, grant('faetouched:k_ramp'))
      postTick(fake)
      var base = fake.getDigSpeed(stone, near)
      check('ramp skips a cancelled press', function () {
        var ev = new LeftClick(fake, rock, Direction.UP, Action.START)
        ev.setCanceled(true)
        NeoForge.EVENT_BUS.post(ev)
        return RampMining.streak(fake, RAMP).isEmpty() ? true : 'a streak began from a cancelled press'
      }, 'a START another listener cancelled (as a timed input\'s suppression does) starts no streak')
      click(fake, Action.START, rock)
      ticks(fake, 24, null, function () {
        check('ramp rises', function () {
          var s = serverStep(fake, RAMP)
          var speed = fake.getDigSpeed(stone, near)
          return close(s, 2) && close(clientStep(fake, RAMP), 2) && close(modifier(fake, RAMP), 2) && close(speed, 2 * base)
            ? true : 'step ' + s + ', client ' + clientStep(fake, RAMP) + ', modifier ' + modifier(fake, RAMP) + ', speed ' + speed + ' over base ' + base
        }, 'mining raises the step to 2 within ramp_ticks, and the dig speed on stone is twice the base')
        // the server replaces the held stack (as an outcome or a script would): the client still holds the pickaxe for
        // one network window, so the server keeps the modifier for Knack's margin before it takes it off
        hold(fake, new ItemStack(Items.STICK))
        postTick(fake)
        var kept = modifier(fake, RAMP)
        // sampled again near the margin's last tick (the 8th posted tick after the swap), not only at once
        var late = 0
        ticks(fake, 11, function (i) { if (i == 7) late = modifier(fake, RAMP) }, function () {
          check('ramp off hand', function () {
            var off = modifier(fake, RAMP)
            var step = serverStep(fake, RAMP)
            hold(fake, pick)
            postTick(fake)
            var back = modifier(fake, RAMP)
            return close(kept, 2) && close(late, 2) && off == 0 && close(step, 2) && close(back, 2)
              ? true : 'modifier just after ' + kept + ', near the margin\'s end ' + late + ', after it ' + off + ', step kept ' + step + ', the pickaxe back ' + back
          }, 'another item held: the modifier kept for the margin (the client may still hold the pickaxe), then off, the step kept; the pickaxe back: on again')
          rampFall(fake, pick, base)
        })
      })
    }

    function rampFall(fake, pick, base) {
      // back to the block, then let go: the grace window runs from the last tick mined, not from a late release (B-181)
      click(fake, Action.START, rock)
      click(fake, Action.ABORT, rock)
      var fellAt = -1
      var atFall = null
      ticks(fake, 50, function (i) {
        if (fellAt < 0 && clientStep(fake, RAMP) == 1) {
          fellAt = i
          atFall = { server: serverStep(fake, RAMP), modifier: modifier(fake, RAMP), bar: clientBar(fake, RAMP) }
        }
      }, function () {
        check('ramp falls', function () {
          var after = { server: serverStep(fake, RAMP), modifier: modifier(fake, RAMP), speed: fake.getDigSpeed(stone, near) }
          return fellAt >= 25 && atFall != null && atFall.bar == 0 && close(atFall.server, 2) && close(atFall.modifier, 2)
            && close(after.server, 1) && after.modifier == 0 && close(after.speed, base)
            ? true : 'the client fell at tick ' + fellAt + ' with the server at ' + JSON.stringify(atFall) + ', then ' + JSON.stringify(after)
        }, 'after grace_ticks the client falls to 1 at once while the server\'s step and modifier hold for the margin; then both are gone')
        rampWorn(fake)
      })
    }

    function rampWorn(fake) {
      var pick = hold(fake, grant('faetouched:k_ramp'))
      postTick(fake)
      click(fake, Action.START, rock)
      ticks(fake, 24, null, function () {
        var top = serverStep(fake, RAMP)
        pick.setDamageValue(pick.getMaxDamage() - 2)
        var at = new BlockPos(72, 150, 6)
        level.setBlock(at, stone, 3)
        var before = pick.getDamageValue()
        // the player turns to this block: only breaking the block begun ends it (B-181)
        click(fake, Action.START, at)
        PlayerActions.breakBlock(fake, at, BreakRequest.of(id('faetouched:k4_break')).anyDistance())
        var worn = pick.getDamageValue() - before
        ticks(fake, 3, null, function () {
          check('ramp worn', function () {
            var capped = RampMining.streak(fake, RAMP).map(function (s) { return s.capped() }).orElse(false)
            var stillMining = RampMining.streak(fake, RAMP).map(function (s) { return s.destroying() }).orElse(true)
            return close(top, 2) && worn == 1 && capped && !stillMining && close(clientStep(fake, RAMP), 1.5) && clientBar(fake, RAMP) == 16
              ? true : 'top ' + top + ', worn by ' + worn + ', capped ' + capped + ', still mining after the break ' + stillMining + ', client step ' + clientStep(fake, RAMP)
          }, 'with the cost and the game\'s point taking the last of the tool, the cost is refused (the game\'s 1 only) and the step held at 1.5; the break ends the block')
          check('outside survival', function () {
            var before = modifier(fake, RAMP)
            fake.gameMode.changeGameModeForPlayer(GameType.CREATIVE)
            postTick(fake)
            var after = modifier(fake, RAMP)
            fake.gameMode.changeGameModeForPlayer(GameType.SURVIVAL)
            return before > 1 && after == 0 ? true : 'modifier ' + before + ' in survival, ' + after + ' at the next tick in creative'
          }, 'a change to creative takes every Knack modifier off at the next tick, with no margin (the client allows none outside survival)')
          click(fake, Action.ABORT, rock)
          // B-181: a bar saved with no streak behind it (a logout, a restart) is cleared at the next tick
          clean(fake)
          hold(fake, grant('faetouched:k_ramp'))
          running.updateData(fake, RAMP, function (tag) { var c = tag.copy(); c.putInt('bar', 5); return c })
          var left = clientBar(fake, RAMP)
          postTick(fake)
          check('ramp leftover bar', function () {
            var now = clientBar(fake, RAMP)
            return left == 5 && now == 0 ? true : 'before the tick ' + left + ', after it ' + now
          }, 'a bar with no streak behind it is cleared at the next tick')
          burstRows()
        })
      })
    }

    function burstRows() {
      var fake = burstPlayer
      var markEnded = K4_SEEN.ended.length
      var pick = hold(fake, grant('faetouched:k_burst'))
      postTick(fake)
      var base = fake.getDigSpeed(stone, near)
      var wearBefore = pick.getDamageValue()
      var clockAt = acts.clock(fake)
      press(fake, 'faetouched:k_burst')
      postTick(fake)
      check('burst starts', function () {
        var run = running.run(fake, BURST)
        var cooldown = running.cooldownUntil(fake, BURST) - clockAt
        var worn = fake.getItemInHand(InteractionHand.MAIN_HAND).getDamageValue() - wearBefore
        var speed = fake.getDigSpeed(stone, near)
        return run.isPresent() && cooldown >= 70 && cooldown <= 71 && worn == 2 && close(speed, 4 * base)
          ? true : 'run ' + run.isPresent() + ', cooldown ' + cooldown + ', worn ' + worn + ', speed ' + speed + ' over base ' + base
      }, 'a press starts the run, the cooldown is 70 ticks (duration and cooldown), the activation cost wears 2, the dig speed is 4 times')
      var heldPick = fake.getItemInHand(InteractionHand.MAIN_HAND)
      hold(fake, new ItemStack(Items.STICK))
      postTick(fake)
      var keptBurst = modifier(fake, BURST)
      var lateBurst = 0
      ticks(fake, 11, function (i) { if (i == 7) lateBurst = modifier(fake, BURST) }, function () {
        check('burst its tool', function () {
          var off = modifier(fake, BURST)
          hold(fake, heldPick)
          postTick(fake)
          var back = fake.getDigSpeed(stone, near)
          return close(keptBurst, 4) && close(lateBurst, 4) && off == 0 && running.run(fake, BURST).isPresent() && close(back, 4 * base)
            ? true : 'modifier just after ' + keptBurst + ', near the margin\'s end ' + lateBurst + ', after it ' + off + ', speed back ' + back
        }, 'the stack replaced by one that does not carry it: the modifier kept for the margin, then off (the run goes on); the pickaxe back: 4 times again')
      })
      // inside the margin: past the stated end (30) and before the run's own end (40)
      t.after(34, function () {
        postTick(fake)
        var run = running.run(fake, BURST)
        var now = acts.clock(fake)
        var inside = run.isPresent() && now > run.get().endsAt().getAsLong() && now < run.get().holdsUntil().getAsLong()
        var during = fake.getDigSpeed(stone, near)
        t.after(10, function () {
          acts.onTick(fake)
          postTick(fake)
          check('burst margin', function () {
            var after = fake.getDigSpeed(stone, near)
            var ranOut = K4_SEEN.ended.slice(markEnded).indexOf('faetouched:k_burst RAN_OUT') >= 0
            return inside && close(during, 4 * base) && running.run(fake, BURST).isEmpty() && ranOut && modifier(fake, BURST) == 0 && close(after, base)
              ? true : 'inside the margin ' + inside + ' at ' + now + ', speed there ' + during + ', run left ' + running.run(fake, BURST).isPresent()
                + ', ended ' + K4_SEEN.ended.slice(markEnded) + ', after ' + after + ' over base ' + base
          }, 'between the stated end and the run\'s own end still 4 times; after it the run has ended RAN_OUT and the speed is the base')
          t.data({ rampStep: serverStep(rampPlayer, RAMP), burstCooldown: running.cooldownUntil(fake, BURST) - acts.clock(fake) })
          t.fromRows()
        })
      })
    }
  }
}
