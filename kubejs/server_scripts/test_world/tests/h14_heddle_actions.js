// Heddle 0.7.0's builds 2 to 5 in a running game (B-123; suite/heddle/docs/testing.md, H14): a tool's rules, a
// player's data copied through its saved form, breaking as a player with a real tool, the cost that never breaks the
// tool, and the arbiter. A headless server has no player, so the rows act through a machine's stand-in player
// (NeoForge's FakePlayer), which the arbiter refuses unless the server runs with -Dheddle.test=true (the headless
// tool's --jvm-prop heddle.test=true); that property also registers the two test kinds heddle:test_low (priority 10,
// claims heddle:attack, survival only, kept through logout) and heddle:test_high (priority 20, the same claim, ends
// when outranked) and the touch guard heddle:test_guard. Without it the arbiter rows and the guard row say skipped,
// and the row "stand-in refused" runs instead (only while the switch is off, config included). A FakePlayer's own tick and die() do nothing, so the rows
// call the arbiter's tick handler (ActivitiesImpl.onTick) and post its death themselves: a stand-in's full
// ServerPlayer.doTick reaches other mods' code, and in the 2026-12-09 runs one of them sent it a packet through the
// common networking library and threw (its connection has no channel). Logout cannot happen without a real player:
// the clock standing still while logged out is a person-only check; kept activities coming back are driven on a
// stand-in by H16's logout row (ActivitiesImpl.onLogout and onLogin), and only the game's own events reaching them
// are left to a person.
//   tool_can yes / no / stick, hand / unknown
//                                 an iron pickaxe can dig as a pickaxe; an axe, a stick and an empty hand cannot; an
//                                 ability no mod made says no, naming it
//   correctFor                    a pickaxe is the right tool for stone and not for dirt (the player's harvest test says
//                                 yes to dirt)
//   saved and restored            a running activity and the clock reach a second player through the attachments' saved
//                                 form (copyAttachmentsFrom, as on respawn), after a wait so the clock has moved
//   break stone                   breakBlock with an iron pickaxe breaks stone, drops into the world, wears the tool by 1
//   collect drops                 with collectDrops the drops come back (cobblestone) and nothing falls
//   refusals                      dirt (the wrong tool), bedrock (unbreakable), air, a block 20 away (reach), obsidian
//                                 under maxHardness 5, a break a BreakEvent listener cancels (the block stays), and
//                                 obsidian with a wooden pickaxe
//   any tool, any distance        with anyTool a pickaxe breaks dirt; with anyDistance a block 20 away breaks
//   guard one asker               (-Dheddle.test=true only, which registers the guard) heddle:test_guard refuses one
//                                 position for one asker only
//   spawn protection              (dedicated server only) a block inside spawn protection is refused for a non-operator
//   charge                        2 points left: a cost of 1 before a stone break would take the last (WouldBreak), 3
//                                 left it is taken; a real charge wears 1; an unbreakable pickaxe is Free; shears at 2
//                                 left on short grass count their own wear of 1 (WouldBreak)
//   arbiter                       conflicts (the higher pauses the lower; its end resumes it), an end time (running a tick
//                                 before it, ended at the tick after it), saved and restored after the wait (the clock
//                                 carried), game mode (an event's change ends a survival-only activity at the next tick,
//                                 a change with no event at the once-a-second check; begin refused outside survival),
//                                 death ends it
//   stand-in refused              (switch off only) a machine's stand-in is refused before the kind is looked up
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

// A BreakEvent listener that cancels a break at one position, for the "cancelled" row (set by the row, cleared after).
var H14_CANCEL_AT = { pos: null }
try {
  NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.level.BlockEvent$BreakEvent'), function (e) {
    if (H14_CANCEL_AT.pos != null && e.getPos().equals(H14_CANCEL_AT.pos)) e.setCanceled(true)
  })
} catch (err) {
  console.error('[testworld] H14: could not listen to BreakEvent: ' + err)
}

TEST_WORLD_TESTS['H14'] = {
  id: 'H14',
  title: 'Heddle 0.7.0: tool rules, player data, acting as a player, the cost, the arbiter',
  from: 'systems suite phase 2a, segment 1 (B-123)',
  timeout: 30 * 20,
  expect: 1,
  run: function (t) {
    if (typeof Heddle === 'undefined') { t.done('skipped', 'Heddle\'s script binding is not loaded'); return }
    var HeddleApi, actions, tools, acts
    try {
      HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi')
      actions = HeddleApi.actions()
      tools = HeddleApi.tools()
      acts = HeddleApi.activities()
    } catch (err) { t.done('skipped', 'Heddle 0.7.0\'s services are not there: ' + err); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
    var Items = Java.loadClass('net.minecraft.world.item.Items')
    var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var InteractionHand = Java.loadClass('net.minecraft.world.InteractionHand')
    var GameType = Java.loadClass('net.minecraft.world.level.GameType')
    var DataComponents = Java.loadClass('net.minecraft.core.component.DataComponents')
    var Unbreakable = Java.loadClass('net.minecraft.world.item.component.Unbreakable')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var BreakRequest = Java.loadClass('dev.acemagex.heddle.api.BreakRequest')
    var BeginRequest = Java.loadClass('dev.acemagex.heddle.api.BeginRequest')
    var ItemEntity = Java.loadClass('net.minecraft.world.entity.item.ItemEntity')
    var AABB = Java.loadClass('net.minecraft.world.phys.AABB')
    var FakePlayerFactory = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory')
    var LivingDeathEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent')
    var NeoForge = Java.loadClass('net.neoforged.neoforge.common.NeoForge')
    var LOW = ResourceLocation.fromNamespaceAndPath('heddle', 'test_low')
    var HIGH = ResourceLocation.fromNamespaceAndPath('heddle', 'test_high')
    var CAUSE = LOW

    // a crash inside the player's tick arrives as ReportedException("Ticking player"): name the real cause and where
    function why(err) {
      try {
        var j = err.javaException
        if (j) {
          var c = j.getReport ? j.getReport().getException() : j
          var s = String(c)
          var st = c.getStackTrace()
          for (var i = 0; i < Math.min(5, st.length); i++) s += ' at ' + st[i]
          return s
        }
      } catch (e2) { }
      return String(err)
    }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + why(err)); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    function stack(item) { return new ItemStack(item) }
    // KubeJS hides getClass() from scripts; a record's text starts with its case's name (Broken[...], Refused[...])
    function kind(r) { return String(r).split('[')[0] }
    function key(component) {
      try { return String(component.getContents().getKey()) } catch (err) { return String(component) }
    }
    function at(x, y, z) { return new BlockPos(x, y, z) }
    function put(pos, block) { level.setBlockAndUpdate(pos, block.defaultBlockState()) }
    function itemsNear(pos) { return level.getEntitiesOfClass(ItemEntity, new AABB(pos).inflate(3)).size() }
    function clearItems(pos) { level.getEntitiesOfClass(ItemEntity, new AABB(pos).inflate(3)).forEach(function (e) { e.discard() }) }

    // ---- a tool's rules ----
    var toolCan = Heddle.condition({ type: 'tool_can', ability: 'pickaxe_dig' })
    check('tool_can yes', function () { return Heddle.test(toolCan, Heddle.context(level).item(stack(Items.IRON_PICKAXE)).build()) === true }, 'an iron pickaxe can dig as a pickaxe')
    check('tool_can no', function () { return Heddle.test(toolCan, Heddle.context(level).item(stack(Items.IRON_AXE)).build()) === false }, 'an axe cannot')
    check('tool_can stick, hand', function () {
      var stick = Heddle.test(toolCan, Heddle.context(level).item(stack(Items.STICK)).build())
      var hand = Heddle.test(toolCan, Heddle.context(level).item(ItemStack.EMPTY).build())
      return stick === false && hand === false ? true : 'stick ' + stick + ', empty hand ' + hand
    }, 'a stick and an empty hand cannot')
    check('tool_can unknown', function () {
      var why = Heddle.reason(Heddle.condition({ type: 'tool_can', ability: 'h14_nobody_made_this' }), Heddle.context(level).item(stack(Items.IRON_PICKAXE)).build())
      return why != null && why.indexOf('h14_nobody_made_this') >= 0 ? true : why
    }, 'an ability no loaded mod has made answers no, naming it')
    check('correctFor', function () {
      var pick = stack(Items.IRON_PICKAXE)
      var stone = tools.correctFor(pick, Blocks.STONE.defaultBlockState())
      var dirt = tools.correctFor(pick, Blocks.DIRT.defaultBlockState())
      return stone === true && dirt === false ? true : 'stone ' + stone + ', dirt ' + dirt
    }, 'a pickaxe is the right tool for stone and not for dirt')

    // ---- the test switch: the JVM property registers the test kinds and the test guard; the switch itself (property
    // or debug.allow_fake_players) lets a stand-in begin activities ----
    var testRun = false
    try { testRun = Java.loadClass('java.lang.Boolean').getBoolean('heddle.test') } catch (err) { testRun = false }
    var switchOn = testRun
    try { switchOn = Java.loadClass('dev.acemagex.heddle.ServerConfig').allowFakePlayers() } catch (err) { switchOn = testRun }

    // ---- a stand-in player at the test spot ----
    var fake = FakePlayerFactory.getMinecraft(level)
    fake.setGameMode(GameType.SURVIVAL)
    fake.setPos(40.5, 150, 2.5)
    function hold(s) { fake.setItemInHand(InteractionHand.MAIN_HAND, s); return s }
    var spot = at(40, 150, 0)

    // ---- breaking as a player ----
    clearItems(spot)
    put(spot, Blocks.STONE)
    var pick = hold(stack(Items.IRON_PICKAXE))
    check('break stone', function () {
      var r = actions.breakBlock(fake, spot, BreakRequest.of(CAUSE))
      var broken = kind(r) == 'Broken'
      var air = level.getBlockState(spot).isAir()
      var wear = pick.getDamageValue()
      var dropped = itemsNear(spot)
      return broken && air && wear == 1 && dropped >= 1 ? true : 'result ' + r + ', air ' + air + ', damage ' + wear + ', item entities ' + dropped
    }, 'an iron pickaxe breaks stone through the game\'s own break: the block is gone, the drop falls, the tool wears by 1')
    clearItems(spot)
    put(spot, Blocks.STONE)
    check('collect drops', function () {
      var r = actions.breakBlock(fake, spot, BreakRequest.of(CAUSE).collectDrops())
      var drops = r.drops()
      var cobble = drops.size() == 1 && String(drops.get(0).getItem()) == String(Items.COBBLESTONE)
      return cobble && itemsNear(spot) == 0 ? true : 'drops ' + drops + ', item entities ' + itemsNear(spot)
    }, 'with collectDrops the stone\'s drop (cobblestone) comes back in the result and nothing falls')
    function refusal(name, pos, block, request, want, describe) {
      check(name, function () {
        if (block != null) put(pos, block)
        var r = actions.breakBlock(fake, pos, request)
        var k = kind(r) == 'Refused' ? key(r.reason()) : 'not refused: ' + r
        var stays = block == null || String(level.getBlockState(pos).getBlock()) == String(block)   // no is(): overloads tie in Rhino
        return k == want && stays ? true : k + (stays ? '' : ', and the block is gone')
      }, describe)
    }
    refusal('wrong tool', spot, Blocks.DIRT, BreakRequest.of(CAUSE), 'heddle.action.wrong_tool', 'a pickaxe is refused on dirt (not the right tool)')
    refusal('unbreakable', spot, Blocks.BEDROCK, BreakRequest.of(CAUSE), 'heddle.action.unbreakable', 'bedrock is refused (hardness -1)')
    put(spot, Blocks.AIR)
    refusal('air', spot, null, BreakRequest.of(CAUSE), 'heddle.action.nothing', 'air is refused (nothing to break)')
    refusal('out of reach', at(40, 150, 20), Blocks.STONE, BreakRequest.of(CAUSE), 'heddle.action.out_of_reach', 'stone 20 blocks away is refused')
    put(at(40, 150, 20), Blocks.AIR)
    hold(stack(Items.DIAMOND_PICKAXE))
    refusal('too hard', spot, Blocks.OBSIDIAN, BreakRequest.of(CAUSE).maxHardness(5), 'heddle.action.too_hard', 'obsidian (hardness 50) is refused under maxHardness 5, even with a diamond pickaxe')
    hold(stack(Items.IRON_PICKAXE))
    H14_CANCEL_AT.pos = spot
    refusal('cancelled', spot, Blocks.STONE, BreakRequest.of(CAUSE), 'heddle.action.refused', 'a break a BreakEvent listener cancels is refused, and the block stays')
    H14_CANCEL_AT.pos = null
    hold(stack(Items.WOODEN_PICKAXE))
    refusal('obsidian, wooden pickaxe', spot, Blocks.OBSIDIAN, BreakRequest.of(CAUSE), 'heddle.action.wrong_tool', 'a wooden pickaxe is refused on obsidian (it would drop nothing)')
    hold(stack(Items.IRON_PICKAXE))
    function broke(name, pos, block, request, describe) {
      check(name, function () {
        put(pos, block)
        var r = actions.breakBlock(fake, pos, request)
        var air = level.getBlockState(pos).isAir()
        clearItems(pos)
        return kind(r) == 'Broken' && air ? true : 'result ' + r + ', air ' + air
      }, describe)
    }
    broke('any tool', spot, Blocks.DIRT, BreakRequest.of(CAUSE).anyTool(), 'with anyTool a pickaxe breaks dirt')
    broke('any distance', at(40, 150, 20), Blocks.STONE, BreakRequest.of(CAUSE).anyDistance(), 'with anyDistance stone 20 blocks away breaks')
    if (!testRun) t.row('guard one asker', 'skipped', 'heddle:test_guard is registered only under -Dheddle.test=true')
    else check('guard one asker', function () {
      var Guard
      try { Guard = Java.loadClass('dev.acemagex.heddle.action.TestTouchGuard') } catch (err) { return 'no test guard: ' + err }
      var GUARDED = ResourceLocation.fromNamespaceAndPath('heddle', 'h14_guarded')
      var r1, r2
      try {
        Guard.refusePos = spot
        Guard.refuseAsker = GUARDED
        put(spot, Blocks.STONE)
        r1 = actions.breakBlock(fake, spot, BreakRequest.of(GUARDED))
        var stays = !level.getBlockState(spot).isAir()
        r2 = actions.breakBlock(fake, spot, BreakRequest.of(CAUSE))
        clearItems(spot)
        return kind(r1) == 'Refused' && key(r1.reason()).indexOf('test guard') >= 0 && stays && kind(r2) == 'Broken' ? true
          : 'guarded asker ' + r1 + ', block stayed ' + stays + ', other asker ' + r2
      } finally {
        Guard.refusePos = null
        Guard.refuseAsker = null
      }
    }, 'a touch guard refusing one position for one asker (heddle:test_guard) refuses that asker and lets another break there')
    // only a dedicated server protects spawn (MinecraftServer.isUnderSpawnProtection answers false, and IntegratedServer
    // keeps that), and only onto an empty spot, so nothing at the world's spawn is overwritten
    var protectAt = level.getSharedSpawnPos().offset(1, 3, 1)
    if (!server.isDedicated()) t.row('spawn protection', 'skipped', 'single player: only a dedicated server protects spawn')
    else if (!level.getBlockState(protectAt).isAir()) t.row('spawn protection', 'skipped', 'something stands at ' + protectAt.toShortString() + ', which the row would overwrite')
    else check('spawn protection', function () {
      var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
      var UUID = Java.loadClass('java.util.UUID')
      var list = server.getPlayerList()
      var op = new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000a1'), 'h14_op')
      var sp = level.getSharedSpawnPos()
      var pos = protectAt
      var hadOps = !list.getOps().isEmpty()
      var r
      try {
        if (!hadOps) list.op(op)                            // vanilla protects spawn only while some player is an operator
        put(pos, Blocks.STONE)
        fake.setPos(sp.getX() + 1.5, sp.getY() + 3, sp.getZ() + 3.5)
        r = actions.breakBlock(fake, pos, BreakRequest.of(CAUSE))
      } finally {
        if (!hadOps) list.deop(op)
        put(pos, Blocks.AIR)
        fake.setPos(40.5, 150, 2.5)
      }
      if (server.getSpawnProtectionRadius() <= 0) return 'spawn protection is off on this server (radius ' + server.getSpawnProtectionRadius() + ')'
      return kind(r) == 'Refused' && key(r.reason()) == 'heddle.action.protected' ? true : 'result ' + r
    }, 'a block inside spawn protection is refused for a player who is not an operator')

    // ---- the cost ----
    put(spot, Blocks.STONE)
    check('charge', function () {
      var p = hold(stack(Items.IRON_PICKAXE))
      var max = p.getMaxDamage()
      p.setDamageValue(max - 2)
      var two = kind(actions.charge(fake, InteractionHand.MAIN_HAND, 1, spot, true))
      p.setDamageValue(max - 3)
      var three = kind(actions.charge(fake, InteractionHand.MAIN_HAND, 1, spot, true))
      p.setDamageValue(10)
      actions.charge(fake, InteractionHand.MAIN_HAND, 1, null, false)
      var worn = p.getDamageValue()
      var u = hold(stack(Items.IRON_PICKAXE))
      u.set(DataComponents.UNBREAKABLE, new Unbreakable(true))
      var free = kind(actions.charge(fake, InteractionHand.MAIN_HAND, 5, spot, false))
      put(spot, Blocks.SHORT_GRASS)
      var shears = hold(stack(Items.SHEARS))
      shears.setDamageValue(shears.getMaxDamage() - 2)
      var sh = kind(actions.charge(fake, InteractionHand.MAIN_HAND, 1, spot, true))
      put(spot, Blocks.AIR)
      var ok = two == 'WouldBreak' && three == 'Taken' && worn == 11 && free == 'Free' && sh == 'WouldBreak'
      return ok ? true : '2 left ' + two + ' (WouldBreak), 3 left ' + three + ' (Taken), worn ' + worn + ' (11), unbreakable ' + free + ' (Free), shears ' + sh + ' (WouldBreak)'
    }, 'never the last point: the coming break\'s own wear counts; a real charge wears through hurtAndBreak; an unbreakable tool is free; shears count their own wear even on short grass')

    // ---- the arbiter (needs -Dheddle.test=true) ----
    if (!testRun) {
      // the switch off: a machine's stand-in is refused before the kind is looked up, so this needs no test kind
      if (switchOn) {
        t.row('stand-in refused', 'skipped', 'debug.allow_fake_players is on in heddle-server.toml, so stand-ins are let in')
      } else {
        check('stand-in refused', function () {
          var b = acts.begin(fake, BeginRequest.of(LOW, 'z'))
          return kind(b) == 'Refused' && key(b.reason()) == 'heddle.activity.fake_player' ? true : 'begin ' + b
        }, 'without the test switch, a machine\'s stand-in player is refused (heddle.activity.fake_player)')
      }
      t.row('arbiter', 'skipped', 'the server runs without -Dheddle.test=true, so the test kinds are not registered')
      t.row('saved and restored', 'skipped', 'needs the test kinds')
      t.fromRows('Heddle 0.7.0\'s tool rules, acting as a player and the cost (the arbiter skipped)')
      return
    }
    function status(b) { return kind(b) }
    function endAll() { acts.list(fake).forEach(function (v) { acts.get(fake, v.kind(), v.key()).ifPresent(function (a) { a.end() }) }) }
    endAll()
    check('conflicts', function () {
      var low = acts.begin(fake, BeginRequest.of(LOW, 'a'))
      var high = acts.begin(fake, BeginRequest.of(HIGH, 'b'))
      var lowAct = low.activity()
      var pausedWhileHigh = lowAct.paused()
      high.activity().end()
      var resumed = !lowAct.paused() && lowAct.running()
      var refusedEqual = status(acts.begin(fake, BeginRequest.of(LOW, 'c')))
      return status(low) == 'Started' && status(high) == 'Started' && pausedWhileHigh && resumed && refusedEqual == 'Refused' ? true
          : 'low ' + status(low) + ', high ' + status(high) + ', paused ' + pausedWhileHigh + ', resumed ' + resumed + ', equal ' + refusedEqual
    }, 'a higher activity on a shared claim pauses the lower; its end resumes it; another of equal priority is refused')
    // 'a' (test_low) keeps running into the wait below, where the clock has moved, for 'saved and restored'
    var begunExpiring = acts.begin(fake, BeginRequest.of(HIGH, 'e').endsAt(acts.clock(fake) + 3))
    acts.onTick(fake)                                       // a tick before the end time: still running
    var runningBeforeEnd = begunExpiring.activity() != null && begunExpiring.activity().running()
    t.after(6, function () {
      check('end time', function () {
        var a = begunExpiring.activity()
        var stillAfterWait = a.running()                    // nothing has ticked it since: the end comes only with a tick
        acts.onTick(fake)
        return status(begunExpiring) == 'Started' && runningBeforeEnd && stillAfterWait && !a.running() ? true
          : 'begun ' + status(begunExpiring) + ', running at a tick before its end ' + runningBeforeEnd + ', running before the tick after it ' + stillAfterWait + ', still running ' + a.running()
      }, 'an activity begun with an end time 3 ticks ahead runs at a tick before it and has ended at the first tick after it')
      check('saved and restored', function () {
        var other = null
        try {
          var GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
          var UUID = Java.loadClass('java.util.UUID')
          other = FakePlayerFactory.get(level, new GameProfile(UUID.fromString('00000000-0000-0000-0000-0000000000b4'), 'h14_second'))
        } catch (err) { return 'could not make a second stand-in player: ' + err }
        var mine = acts.clock(fake)
        other.copyAttachmentsFrom(fake, true)
        var views = acts.list(other)
        var has = false
        views.forEach(function (v) { if (String(v.kind()) == String(LOW) && String(v.key()) == 'a') has = true })
        var dc = Math.abs(acts.clock(other) - mine)
        // the fake's clock has run 6 ticks or more since it was made, so a clock that was not carried (a fresh one
        // reads 0 when made) would differ by that much
        return has && mine >= 4 && dc <= 1 ? true : 'activities ' + views + ', clock ' + mine + ', clock difference ' + dc
      }, 'a running activity and the player\'s clock (6 ticks along) reach a second player through the attachments\' saved form (as at a respawn)')
      endAll()
      check('game mode', function () {
        var ticks0 = fake.tickCount
        var quiet, quietEnded, secondEnded, ended, refused
        try {
          fake.tickCount = 7                                // not a whole second: only an event's check may end it
          // a change that posts no event (ServerPlayerGameMode.changeGameModeForPlayer): nothing at this tick ...
          quiet = acts.begin(fake, BeginRequest.of(LOW, 'q')).activity()
          fake.gameMode.changeGameModeForPlayer(GameType.CREATIVE)
          acts.onTick(fake)
          quietEnded = !quiet.running()
          // ... but the once-a-second check finds it
          fake.tickCount = 20
          acts.onTick(fake)
          secondEnded = !quiet.running()
          fake.gameMode.changeGameModeForPlayer(GameType.SURVIVAL)
          // the event's path: ended at the next tick, even off the whole second
          fake.tickCount = 27
          var a = acts.begin(fake, BeginRequest.of(LOW, 'g')).activity()
          fake.setGameMode(GameType.CREATIVE)
          acts.onTick(fake)
          ended = !a.running()
          refused = status(acts.begin(fake, BeginRequest.of(LOW, 'h')))
        } finally {
          fake.setGameMode(GameType.SURVIVAL)
          fake.tickCount = ticks0
        }
        return !quietEnded && secondEnded && ended && refused == 'Refused' ? true
          : 'quiet change ended at once ' + quietEnded + ', at the whole second ' + secondEnded + ', event change ended at the next tick ' + ended + ', begin in creative ' + refused
      }, 'creative after a game-mode event ends a survival-only activity at the next tick; a change with no event waits for the once-a-second check; begin is refused outside survival')
      check('death', function () {
        var begun = acts.begin(fake, BeginRequest.of(LOW, 'd'))
        if (status(begun) != 'Started') return 'begin ' + begun
        var a = begun.activity()
        NeoForge.EVENT_BUS.post(new LivingDeathEvent(fake, level.damageSources().generic()))
        return !a.running() ? true : 'still running after death'
      }, 'death ends an activity whose kind ends on death')
      endAll()
      put(spot, Blocks.AIR)
      t.fromRows('Heddle 0.7.0\'s tool rules, player data, acting as a player, the cost and the arbiter')
    })
  }
}
