// Heddle 0.5.0's bridge to vanilla's predicates and loot tables, and the block subject, in a running game (B-100;
// suite/heddle/docs/testing.md). Almost all of it needs the game: a loot context needs a server level, vanilla's codecs
// and validator need the bootstrapped registries, and a stack or a block cannot be made in a plain Java test; the few
// facts that need none (settings refused before vanilla's codecs, a stand-in focus, a client level) are Heddle's JUnit
// tests. One fact per row. Command rows read /heddle eval's number through Brigadier (a condition: 2 yes, 1 no); binding
// rows use the Heddle object where one command cannot show the fact (a reason's text, a loot table rolled, a seed loop).
//   inline yes / no      an inline weather_check predicate answers yes in clear weather, and its opposite no
//   by id                a predicate file named by its ID (faetouched:h7_clear) answers yes
//   missing id           a predicate ID nobody wrote answers no, its reason naming it
//   needs                entity_properties with no entity answers no, its reason naming this_entity, and nothing throws
//   loop                 a predicate file whose heddle:rule names itself answers no, with no stack overflow
//   inverted             inverted killed_by_player with no player answers yes: the answer is always vanilla's
//   seed repeats         random_chance 0.5 over seeds 1 to 20 gives the same twenty answers twice, both answers occurring
//   subject focus        entity_properties is_baby, focused on a baby pig yes, on an adult no
//   loot_number          a score read through vanilla's score provider, of the focused entity (42)
//   loot condition       faetouched:h7_gated's heddle:rule drops one item for a pig, none for a cow
//   dying mob            the same table drops for a pig at no health (a mob's loot is rolled in die(): until removed)
//   loot function        faetouched:h7_graded's heddle:outcome grades the drop (Qualia's set_quale: purity 70)
//   block subject        block_state_property focused on a live block subject reads the block placed there
//   block moves position location_check with no offset, focused on the block, reads it (2); unfocused it does not (1)
//   unloaded block       a block subject in an unloaded chunk answers as missing, and the chunk stays unloaded
//   fluid_is             water by ID and by tag within a range yes; below a minimum and lava no
//   fluid_is when read   a fluid ID no fluid has (minecraft:stone) is refused when read; an undefined fluid tag says no
//   world quantities     light beside a glowstone at midnight (block 14, sky 15, combined 14), the time and the moon
//                        2 ticks after /time set 42000 (18000 to 18005, phase 1), a pig's health as a share (0.5) and
//                        in points (5)
// faetouched:h7_clear, faetouched:h7_gated and faetouched:h7_graded are this test's data (kubejs/data/faetouched/);
// faetouched:h7_missing is named so it is found missing. Skipped when Heddle 0.5.0's types are not registered.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['H7'] = {
  id: 'H7',
  title: 'Heddle 0.5.0: a rule uses a vanilla predicate, a loot table uses a rule, a block is a subject',
  from: 'systems suite phase 1, segment 6b (B-100)',
  timeout: 20 * 20,
  expect: 1,
  run: function (t) {
    if (typeof Heddle === 'undefined') { t.done('skipped', 'Heddle\'s script binding is not loaded'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var dispatcher = server.getCommands().getDispatcher()
    var source = server.createCommandSourceStack().withSuppressedOutput()
    var level = server.overworld()
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
    function run(command) { return Number(dispatcher.execute(command, source)) }
    function row(name, command, ok, describe) {
      var got
      try { got = run(command) } catch (err) { t.row(name, 'error', command + ' threw ' + err); return null }
      t.log(name + ': ' + command + ' -> ' + got)
      t.row(name, ok(got) ? 'pass' : 'fail', describe + ' (returned ' + got + ')')
      return got
    }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    function is(n) { return function (x) { return x == n } }
    try {
      Heddle.condition({ type: 'predicate', predicate: 'faetouched:h7_clear' })
    } catch (err) { t.done('skipped', 'Heddle 0.5.0\'s predicate type is not registered: ' + err); return }

    // ---- a rule uses a vanilla predicate ----
    run('weather clear')
    row('inline yes', 'heddle eval condition {"type":"predicate","predicate":{"condition":"minecraft:weather_check","raining":false}}', is(2), 'an inline predicate that holds answers yes')
    row('inline no', 'heddle eval condition {"type":"predicate","predicate":{"condition":"minecraft:weather_check","raining":true}}', is(1), 'an inline predicate that does not hold answers no')
    row('by id', 'heddle eval condition {"type":"predicate","predicate":"faetouched:h7_clear"}', is(2), 'a predicate file named by its ID answers yes')
    check('missing id', function () {
      var why = Heddle.reason(Heddle.condition({ type: 'predicate', predicate: 'faetouched:h7_missing' }), Heddle.context(level).build())
      return why != null && why.indexOf('faetouched:h7_missing') >= 0 ? true : why
    }, 'a predicate ID nobody wrote answers no, naming it')
    check('needs', function () {
      var rule = Heddle.condition({ type: 'predicate', predicate: { condition: 'minecraft:entity_properties', entity: 'this', predicate: { type: 'minecraft:pig' } } })
      var why = Heddle.reason(rule, Heddle.context(level).position(new BlockPos(0, 150, 0)).build())
      return why != null && why.indexOf('this_entity') >= 0 ? true : why
    }, 'a predicate reading an entity the context lacks answers no, its reason naming this_entity, without throwing')
    // faetouched:h7_loop is a predicate file holding heddle:rule whose rule names faetouched:h7_loop: each crossing makes a
    // fresh loot context, so vanilla's loop guard cannot see it; Heddle's depth guard answers no instead of the stack overflowing.
    row('loop', 'heddle eval condition {"type":"predicate","predicate":"faetouched:h7_loop"}', is(1), 'a loop through a predicate file and heddle:rule answers no, without a stack overflow')
    row('inverted','heddle eval condition {"type":"predicate","predicate":{"condition":"minecraft:inverted","term":{"condition":"minecraft:killed_by_player"}}}', is(2), 'not killed by a player, with no player, answers yes: vanilla\'s answer, not a refusal for the missing parameter')
    check('seed repeats', function () {
      var rule = Heddle.condition({ type: 'predicate', predicate: { condition: 'minecraft:random_chance', chance: 0.5 } })
      function pass() {
        var s = ''
        for (var seed = 1; seed <= 20; seed++) s += Heddle.test(rule, Heddle.context(level).seed(seed).build()) ? '1' : '0'
        return s
      }
      var a = pass()
      var b = pass()
      return a == b && a.indexOf('1') >= 0 && a.indexOf('0') >= 0 ? true : a + ' then ' + b
    }, 'a predicate that rolls draws from the context\'s seeded source: the same twenty answers twice, both answers occurring')

    run('summon minecraft:pig 4 150 0 {Tags:["h7_baby"],Age:-24000,NoAI:1b,NoGravity:1b,Invulnerable:1b}')
    run('summon minecraft:pig 6 150 0 {Tags:["h7_adult"],NoAI:1b,NoGravity:1b,Invulnerable:1b}')
    var BABY = '{"type":"predicate","subject":"p","predicate":{"condition":"minecraft:entity_properties","entity":"this","predicate":{"flags":{"is_baby":true}}}}'
    row('subject focus', 'heddle eval condition subject p entity @e[tag=h7_baby,limit=1] ' + BABY, is(2), 'a predicate focused on a baby pig reads it as this_entity')
    row('subject focus control', 'heddle eval condition subject p entity @e[tag=h7_adult,limit=1] ' + BABY, is(1), 'and on an adult pig says no')
    run('scoreboard objectives add h7_score dummy')
    run('scoreboard players set @e[tag=h7_baby,limit=1] h7_score 42')
    row('loot_number', 'heddle eval quantity subject p entity @e[tag=h7_baby,limit=1] {"type":"loot_number","subject":"p","provider":{"type":"minecraft:score","target":"this","score":"h7_score"}}', is(42), 'vanilla\'s score provider reads the focused entity\'s score')
    run('scoreboard objectives remove h7_score')
    run('kill @e[tag=h7_baby]')
    run('kill @e[tag=h7_adult]')

    // ---- a loot table uses a rule: rolled through Java, with this_entity an entity made and never added ----
    var LootParamsBuilder = Java.loadClass('net.minecraft.world.level.storage.loot.LootParams$Builder')
    var LCP = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParams')
    var LCPS = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParamSets')
    var ResourceKey = Java.loadClass('net.minecraft.resources.ResourceKey')
    var Registries = Java.loadClass('net.minecraft.core.registries.Registries')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
    function roll(table, entity) {
      var lt = server.reloadableRegistries().getLootTable(ResourceKey.create(Registries.LOOT_TABLE, ResourceLocation.parse(table)))
      var params = new LootParamsBuilder(level).withParameter(LCP.ORIGIN, new Vec3(0.5, 150, 0.5)).withParameter(LCP.THIS_ENTITY, entity).create(LCPS.CHEST)
      return lt.getRandomItems(params)
    }
    check('loot condition', function () {
      var pig = roll('faetouched:h7_gated', EntityType.PIG.create(level)).size()
      var cow = roll('faetouched:h7_gated', EntityType.COW.create(level)).size()
      return pig == 1 && cow == 0 ? true : 'pig ' + pig + ', cow ' + cow
    }, 'a pool gated by heddle:rule (this_entity is a pig) drops for a pig (1) and not for a cow (0)')
    check('dying mob', function () {
      var pig = EntityType.PIG.create(level)
      pig.setHealth(0)
      var alive = pig.isAlive()
      var n = roll('faetouched:h7_gated', pig).size()
      return !alive && n == 1 ? true : 'alive ' + alive + ', dropped ' + n
    }, 'a pig at no health (as in die(), where loot is rolled) still reads as this_entity: one drop')
    if (typeof Qualia !== 'undefined') {
      check('loot function', function () {
        var items = roll('faetouched:h7_graded', EntityType.PIG.create(level))
        var purity = items.size() == 1 ? Qualia.read(items.get(0), 'faetouched:h3_purity') : null
        return purity == 70 ? true : 'items ' + items.size() + ', purity ' + purity
      }, 'heddle:outcome hands the drop to qualia:set_quale, which grades it (purity 70)')
    } else {
      t.row('loot function', 'skipped', 'Qualia is not loaded')
    }

    // ---- a block as a subject ----
    run('setblock 2 150 2 minecraft:gold_block')
    row('block subject', 'heddle eval condition subject b block 2 150 2 {"type":"predicate","subject":"b","predicate":{"condition":"minecraft:block_state_property","block":"minecraft:gold_block"}}', is(2), 'a predicate focused on a live block subject reads the block there as block_state')
    var HERE = '{"type":"predicate","predicate":{"condition":"minecraft:location_check","predicate":{"block":{"blocks":"minecraft:gold_block"}}}'
    row('block moves position', 'heddle eval condition subject b block 2 150 2 ' + HERE + ',"subject":"b"}', is(2), 'focused on the block, a location_check with no offset reads the block\'s place')
    row('block moves position control', 'heddle eval condition subject b block 2 150 2 ' + HERE + '}', is(1), 'unfocused, it reads the command\'s own position, where there is no gold')
    run('setblock 2 150 2 minecraft:air')
    check('unloaded block', function () {
      var far = new BlockPos(1000000, 64, 1000000)
      var before = level.isLoaded(far)
      var why = Heddle.reason(Heddle.condition({ type: 'predicate', subject: 'far', predicate: { condition: 'minecraft:block_state_property', block: 'minecraft:stone' } }),
        Heddle.context(level).blockSubject('far', far).build())
      var after = level.isLoaded(far)
      return !before && !after && why != null && why.indexOf('No subject named far') >= 0 ? true : 'loaded before ' + before + ', after ' + after + ', reason ' + why
    }, 'a block subject in an unloaded chunk answers as a missing subject, and its chunk is not loaded')

    // ---- the world quantities and fluid_is (the author's call, 2026-12-03) ----
    check('fluid_is', function () {
      var W = 'subject t fluid minecraft:water 500 '
      var got = [
        run('heddle eval condition ' + W + '{"type":"fluid_is","subject":"t","fluid":"minecraft:water"}'),
        run('heddle eval condition ' + W + '{"type":"fluid_is","subject":"t","fluid":"#c:water","amount":{"min":100,"max":1000}}'),
        run('heddle eval condition ' + W + '{"type":"fluid_is","subject":"t","fluid":"minecraft:water","amount":{"min":501}}'),
        run('heddle eval condition ' + W + '{"type":"fluid_is","subject":"t","fluid":"minecraft:lava"}')].join(',')
      return got == '2,2,1,1' ? true : got
    }, 'water by ID yes, by tag within 100 to 1000 mB yes, 500 mB below a minimum of 501 no, lava no (2,2,1,1)')
    // Choice 28: with registries, an ID no fluid has is refused when read (minecraft:stone is a block, no fluid); a tag no
    // fluid tag has (minecraft:logs is a block and item tag) reads and answers no, as an empty tag does in vanilla.
    check('fluid_is when read', function () {
      var refused
      try { Heddle.condition({ type: 'fluid_is', fluid: 'minecraft:stone' }); refused = 'read' } catch (err) { refused = String(err) }
      var tagged = run('heddle eval condition subject t fluid minecraft:water 500 {"type":"fluid_is","subject":"t","fluid":"#minecraft:logs"}')
      return refused.indexOf('no fluid minecraft:stone') >= 0 && tagged == 1 ? true : 'stone: ' + refused + '; undefined fluid tag: ' + tagged
    }, 'a fluid ID no fluid has is refused when read; a fluid tag nobody defines answers no')
    // Light needs a few ticks to spread from the lamp. Midnight of day 2 (time set 42000) darkens the sky light to 4, so
    // the combined light (the default) is the lamp's 14 while sky light alone stays 15: the row tells combined from sky.
    // The sky's darkening is updated on a server tick, not by /time set (read in the same tick, combined was still 15),
    // so the clock is set 10 ticks in and read 2 ticks later; the time is then 18002, so it is checked within 0 to 5
    // ticks of midnight (set before the 10-tick wait, it read 6010).
    run('setblock 10 150 10 minecraft:glowstone')
    t.after(10, function () { run('time set 42000') })
    t.after(12, function () {
      check('world quantities', function () {
        function q(rule, ctx) { return Heddle.value(Heddle.quantity(rule), ctx) }
        var at = Heddle.context(level).position(new BlockPos(11, 150, 10)).build()
        var block = q({ type: 'light', kind: 'block' }, at)
        var sky = q({ type: 'light', kind: 'sky' }, at)
        var seen = q({ type: 'light' }, at)
        var time = q({ type: 'time_of_day' }, at)
        var moon = q({ type: 'moon_phase' }, at)
        var pig = EntityType.PIG.create(level)
        pig.setHealth(5)
        var withPig = Heddle.context(level).entity(pig).build()
        var share = q({ type: 'health' }, withPig)
        var points = q({ type: 'health', of: 'points' }, withPig)
        var ok = block == 14 && sky == 15 && seen == 14 && time >= 18000 && time <= 18005 && moon == 1 && share == 0.5 && points == 5
        return ok ? true : 'block light ' + block + ' (14), sky ' + sky + ' (15), combined ' + seen + ' (14 at midnight), time ' + time + ' (18000 to 18005), moon ' + moon + ' (1), health share ' + share + ' (0.5), points ' + points + ' (5)'
      }, 'beside a glowstone at midnight: block light 14, sky 15, combined 14 (the darkened sky is 4); after time set 42000: 18000 to 18005 ticks into day 2, moon phase 1; a pig at 5 of 10 health: share 0.5, points 5')
      run('setblock 10 150 10 minecraft:air')
      t.fromRows('Heddle 0.5.0\'s bridge to vanilla, the block subject, the world quantities and fluid_is')
    })
  }
}
