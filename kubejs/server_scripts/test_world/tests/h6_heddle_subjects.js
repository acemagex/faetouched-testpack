// Heddle 0.4.0's named subjects, chance and if in a running game (B-099; suite/heddle/docs/testing.md). The logic that
// needs no game (the "subject" key read and taken off, a missing subject's stand-ins, the seeded draws, if's branches,
// the binding's late reading) is covered by Heddle's JUnit tests; a present subject needs a real stack or entity, which
// plain Java tests cannot make (no bootstrap), so those facts are here, each row one fact. Command rows read the
// /heddle eval number through Brigadier as H1 does; binding rows use the Heddle object (0.4.0) where one command
// cannot show the fact (an entity gone between building a context and asking it; what an outcome's view holds).
//   item subject       a rule focused on a named item subject reads it (2); unfocused it does not (1, the control)
//   fluid subject      a rule focused on a named fluid subject reads its amount (500)
//   by name            a script type reads a named subject by name, with no focus (250)
//   qualia subject     Qualia 0.3.0's qualia:quale, unchanged, reads parent A's purity (70) and parent B's (0, its
//                      default): the two subjects stay apart
//   entity subject     a rule focused on a summoned pig, named through an entity selector, reads it (2)
//   entity gone        through the binding: the same rule says yes for a pig, and no (heddle.rule.no_subject) once the
//                      pig is discarded, in the same context
//   outcome on subject an outcome focused on one of two named slots doubles it alone: 1 + 2 + 1 = 4 (3 if the focus
//                      failed); read apart through the binding, focused 1/2 and unfocused 2/1 (positional/slot)
//   input not written  through the binding: an outcome focused on an input (a subject with no slot) writes nothing
//   nested slots       through the binding: inside an if focused on product, an outcome focused on slag reaches it
//   focus copies none  through the binding: a focus shares the subject's stack and is made once per name
//   seed repeats       chance 0.5 with seed 7 answers the same twice
//   seeds differ       chance 0.5 over seeds 1 to 20 answers both ways (the control: a constant answer fails)
//   if then / if else  if runs its then (3), its else (3), and nothing with no else (2)
//   new types          sections 3b and 3c through the command: a seeded if/round/random repeats in range; pick never
//                      runs a zero weight; the guard turns an overflowing product into 0 inside a sum (5)
//   read at load       a rule read at the top of this file, while the scripts load, answers when the test runs (3)
//   mutation           the author's example with items: two parents' purity and a chance of 1 give the offspring 90
//   later step reads the write  through the binding: an if focused on a slot reads what the step before it wrote
// The IDs faetouched:h6_* are Heddle rule types, not registry entries (reference/dumps/extra-ids.txt for the ID guard;
// tools/headless-test.json's ignoreIds). Skipped when Heddle 0.4.0's binding is not loaded (no Heddle object).
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

// Read at the top of the file, as a pack maker would: on a dedicated server's first load no server exists yet, so the
// binding defers the read to the rule's first use (suite/heddle/docs/scripts.md, "When a script may read a rule").
var H6_READ_AT_LOAD = typeof Heddle !== 'undefined' ? Heddle.quantity({ type: 'sum', terms: [1, 2] }) : null
var H6_READY_AT_LOAD = typeof Heddle !== 'undefined' ? Heddle.isReady() : null

if (typeof HeddleEvents !== 'undefined') {
  HeddleEvents.registerTypes(function (event) {
    // yes when the context's item is the settings' id
    event.condition('faetouched:h6_holds', function (ctx, settings) {
      var s = ctx.item().orElse(null)
      return s != null && !s.isEmpty() && String(s.id) == settings.id
    })
    // the amount of a named subject's fluid (settings.name), else of the context's own fluid
    event.quantity('faetouched:h6_fluid_amount', function (ctx, settings) {
      var f = settings.name ? ctx.subject(settings.name).flatMap(function (x) { return x.fluid() }).orElse(null) : ctx.fluid().orElse(null)
      return f == null ? 0 : f.getAmount()
    })
    // yes when the context's entity is of the settings' type
    event.condition('faetouched:h6_entity_is', function (ctx, settings) {
      var e = ctx.entity().orElse(null)
      if (e == null) return false
      var types = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE
      return String(types.getKey(e.getType())) == settings.id
    })
    // doubles every positional item output
    event.outcome('faetouched:h6_double', function (ctx, outputs, settings) {
      var items = outputs.items()
      for (var i = 0; i < items.size(); i++) items.set(i, items.get(i).copyWithCount(items.get(i).getCount() * 2))
    })
  })
}

TEST_WORLD_TESTS['H6'] = {
  id: 'H6',
  title: 'Heddle 0.4.0: named subjects reach every kind of rule, an outcome acts on a named slot, a seeded chance repeats, if picks a branch',
  from: 'systems suite phase 1, segment 6 (B-099)',
  timeout: 20 * 20,
  expect: 1,
  run: function (t) {
    if (typeof Heddle === 'undefined' || typeof HeddleEvents === 'undefined') { t.done('skipped', 'Heddle 0.4.0\'s script binding is not loaded'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var dispatcher = server.getCommands().getDispatcher()
    var source = server.createCommandSourceStack().withSuppressedOutput()
    var level = server.overworld()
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
    var P = 'faetouched:h3_purity'
    var IRON70 = 'minecraft:raw_iron[qualia:values={format:1,values:{"' + P + '":70}}]'

    // ---- subjects through /heddle eval ----
    row('item subject', 'heddle eval condition subject ore item minecraft:raw_iron {"type":"faetouched:h6_holds","id":"minecraft:raw_iron","subject":"ore"}', is(2), 'a rule focused on a named item subject reads it')
    row('item subject control', 'heddle eval condition subject ore item minecraft:raw_iron {"type":"faetouched:h6_holds","id":"minecraft:raw_iron"}', is(1), 'unfocused, the same rule does not see the subject')
    row('fluid subject', 'heddle eval quantity subject brine fluid minecraft:water 500 {"type":"faetouched:h6_fluid_amount","subject":"brine"}', is(500), 'a rule focused on a named fluid subject reads its amount')
    row('by name', 'heddle eval quantity subject gas_a fluid minecraft:water 250 subject gas_b fluid minecraft:lava 100 {"type":"faetouched:h6_fluid_amount","name":"gas_a"}', is(250), 'a script type reads a named subject by name, unfocused')
    if (typeof Qualia !== 'undefined') {
      row('qualia subject', 'heddle eval quantity subject parent_a item ' + IRON70 + ' subject parent_b item minecraft:raw_iron {"type":"qualia:quale","quale":"' + P + '","subject":"parent_a"}', is(70), 'Qualia\'s quale quantity, unchanged, reads parent A')
      row('qualia subject apart', 'heddle eval quantity subject parent_a item ' + IRON70 + ' subject parent_b item minecraft:raw_iron {"type":"qualia:quale","quale":"' + P + '","subject":"parent_b"}', is(0), 'and parent B, its default: the subjects stay apart')
    } else {
      t.row('qualia subject', 'skipped', 'Qualia is not loaded')
    }
    run('summon minecraft:pig 0 150 0 {Tags:["h6_pig"],NoAI:1b,NoGravity:1b,Invulnerable:1b}')
    row('entity subject', 'heddle eval condition subject target entity @e[tag=h6_pig,limit=1] {"type":"faetouched:h6_entity_is","id":"minecraft:pig","subject":"target"}', is(2), 'a rule focused on a named entity reads it')
    run('kill @e[tag=h6_pig]')

    // ---- what one command cannot show: through the binding ----
    check('entity gone', function () {
      var pig = Java.loadClass('net.minecraft.world.entity.EntityType').PIG.create(level)
      var ctx = Heddle.context(level).entitySubject('target', pig).build()
      var rule = Heddle.condition({ type: 'faetouched:h6_entity_is', id: 'minecraft:pig', subject: 'target' })
      var before = Heddle.test(rule, ctx)
      pig.discard()
      var after = Heddle.reason(rule, ctx)
      return before === true && after != null && after.indexOf('No subject named target') >= 0 ? true : 'before ' + before + ', after ' + after
    }, 'yes while the pig is there, no once it is discarded, in the same context')
    // Two named slots and no positional output, so the number tells: focused on offspring 1 + 2 + 1 = 4; a focus that
    // did not narrow (or did nothing) would leave both slots at 1 and answer 3, since an unfocused outcome writes only
    // positional outputs and there are none.
    row('outcome on subject', 'heddle eval outcome subject offspring item minecraft:dirt subject slag item minecraft:cobblestone {"type":"faetouched:h6_double","subject":"offspring"}', is(4), 'the named slot offspring doubles and slag does not (1 + 2 + 1; 3 if the focus failed)')
    // The command's one number cannot tell the slot from the positional output (both start at 1), so the control reads
    // them apart through the binding: focused, only the slot doubles; unfocused, only the positional output does.
    check('outcome on subject apart', function () {
      function once(rule) {
        var out = Heddle.outputs().item(Item.of('minecraft:stone')).item('offspring', Item.of('minecraft:dirt')).build()
        Heddle.apply(Heddle.outcome(rule), Heddle.context(level).build(), out)
        return out.items().get(0).getCount() + '/' + out.item('offspring').get().getCount()
      }
      var focused = once({ type: 'faetouched:h6_double', subject: 'offspring' })
      var plain = once({ type: 'faetouched:h6_double' })
      return focused == '1/2' && plain == '2/1' ? true : 'focused ' + focused + ', unfocused ' + plain + ' (positional/slot)'
    }, 'focused, only the slot doubles (1/2); unfocused, only the positional output (2/1)')
    check('input not written', function () {
      var ctx = Heddle.context(level).itemSubject('ore', Item.of('minecraft:dirt')).build()
      var out = Heddle.outputs().item(Item.of('minecraft:stone')).build()
      Heddle.apply(Heddle.outcome({ type: 'faetouched:h6_double', subject: 'ore' }), ctx, out)
      var stone = out.items().get(0).getCount()
      var ore = ctx.subject('ore').get().item().get().getCount()
      return stone == 1 && ore == 1 ? true : 'stone ' + stone + ', ore ' + ore
    }, 'an outcome focused on an input (no slot) writes neither the outputs nor the input')
    check('nested slots', function () {
      var out = Heddle.outputs().item('product', Item.of('minecraft:iron_ingot')).item('slag', Item.of('minecraft:cobblestone')).build()
      Heddle.apply(Heddle.outcome({ type: 'if', subject: 'product', condition: { type: 'all', conditions: [] },
        then: [{ type: 'faetouched:h6_double' }, { type: 'faetouched:h6_double', subject: 'slag' }] }), Heddle.context(level).build(), out)
      var p = out.item('product').get().getCount()
      var s = out.item('slag').get().getCount()
      return p == 2 && s == 2 ? true : 'product ' + p + ', slag ' + s
    }, 'inside an if focused on product, an outcome focused on slag still reaches its slot')
    check('focus copies none', function () {
      var ctx = Heddle.context(level).itemSubject('ore', Item.of('minecraft:raw_iron')).build()
      var a = ctx.focus('ore').get()
      var b = ctx.focus('ore').get()
      var shared = a.item().get() === ctx.subject('ore').get().item().get()
      return a === b && shared ? true : 'same context ' + (a === b) + ', shared stack ' + shared
    }, 'a focus shares the subject\'s own stack and is made once per name')

    // ---- chance and the seed ----
    var first = row('seed repeats', 'heddle eval condition seed 7 {"type":"chance","probability":0.5}', function (n) { return n == 1 || n == 2 }, 'a seeded chance answers')
    row('seed repeats again', 'heddle eval condition seed 7 {"type":"chance","probability":0.5}', is(first), 'the same seed answers the same')
    var yes = 0
    for (var seed = 1; seed <= 20; seed++) if (run('heddle eval condition seed ' + seed + ' {"type":"chance","probability":0.5}') == 2) yes++
    t.row('seeds differ', yes > 0 && yes < 20 ? 'pass' : 'fail', 'over seeds 1 to 20 a 0.5 chance answers both ways (' + yes + ' yes)')

    // ---- if ----
    var YES = '{"type":"compare","left":1,"op":"<","right":2}'
    var NO = '{"type":"compare","left":3,"op":"<","right":2}'
    row('if then', 'heddle eval outcome with minecraft:stone {"type":"if","condition":' + YES + ',"then":{"type":"faetouched:h6_double"}}', is(3), 'if runs its then (1 + 2)')
    row('if else', 'heddle eval outcome with minecraft:stone {"type":"if","condition":' + NO + ',"then":[],"else":{"type":"faetouched:h6_double"}}', is(3), 'if runs its else (1 + 2)')
    row('if no else', 'heddle eval outcome with minecraft:stone {"type":"if","condition":' + NO + ',"then":{"type":"faetouched:h6_double"}}', is(2), 'with no else, nothing runs (1 + 1)')

    // ---- sections 3b and 3c in game, one row for the lot (their edges are JUnit's) ----
    check('new types', function () {
      var Q = '{"type":"if","condition":{"type":"chance","probability":1},"then":{"type":"round","step":10,"value":{"type":"random","min":0,"max":100,"whole":true}},"else":-1}'
      var a = run('heddle eval quantity seed 7 ' + Q)
      var b = run('heddle eval quantity seed 7 ' + Q)
      var picked = run('heddle eval outcome with minecraft:stone seed 3 {"type":"pick","options":[{"weight":0,"outcome":{"type":"faetouched:h6_double"}},{"weight":{"type":"quotient","dividend":1,"divisor":0,"fallback":2},"outcome":[]}]}')
      var guarded = run('heddle eval quantity {"type":"sum","terms":[{"type":"product","factors":[1e200,1e200]},5]}')
      var ok = a == b && a >= 0 && a <= 100 && a % 10 == 0 && picked == 2 && guarded == 5
      return ok ? true : 'seeded if/round/random ' + a + ' and ' + b + ', pick ' + picked + ' (2: the zero weight never runs), guarded sum ' + guarded + ' (5)'
    }, 'a seeded if/round/random repeats within 0 to 100 in tens; pick never runs a zero weight; an overflowing product counts as 0')

    // ---- a rule read while the scripts loaded ----
    check('read at load', function () {
      var v = Heddle.value(H6_READ_AT_LOAD, Heddle.context(level).build())
      t.log('read at load: the binding was ' + (H6_READY_AT_LOAD ? 'ready (read at once)' : 'not ready (read at first use)') + ' when this file loaded')
      return v == 3 ? true : v
    }, 'a rule read at the top of the file answers when the test runs')

    // ---- the author's mutation example, with items for parents and offspring ----
    if (typeof Qualia !== 'undefined') {
      check('mutation', function () {
        var rule = Heddle.outcome({ type: 'if',
          condition: { type: 'all', conditions: [
            { type: 'qualia:quale_is', subject: 'parent_a', quale: P, at_least: 50 },
            { type: 'qualia:quale_is', subject: 'parent_b', quale: P, at_most: 10 },
            { type: 'chance', probability: { type: 'curve', input: { type: 'qualia:quale', subject: 'parent_a', quale: P }, points: [[0, 0], [70, 1]] } }] },
          then: { type: 'qualia:set_quale', subject: 'offspring', quale: P, value: 90 } })
        var ctx = Heddle.context(level).seed(1)
          .itemSubject('parent_a', Qualia.set(Item.of('minecraft:raw_iron'), P, 70))
          .itemSubject('parent_b', Item.of('minecraft:raw_iron')).build()
        var out = Heddle.outputs().item('offspring', Item.of('minecraft:raw_iron')).item(Item.of('minecraft:raw_iron')).build()
        Heddle.apply(rule, ctx, out)
        var child = Qualia.read(out.item('offspring').get(), P)
        var other = Qualia.read(out.items().get(0), P)
        return child == 90 && other == 0 ? true : 'offspring ' + child + ', the positional output ' + other
      }, 'both parents qualify and the chance (1 at purity 70) holds: the offspring alone gets purity 90')
      // A later step reads an earlier step's write: the slot's current stack stands in for the subject. The product
      // starts at purity 0; step one sets 90; step two's if, focused on product, doubles it only if it reads 90.
      check('later step reads the write', function () {
        var out = Heddle.outputs().item('product', Item.of('minecraft:raw_iron')).build()
        Heddle.apply(Heddle.outcome([
          { type: 'qualia:set_quale', subject: 'product', quale: P, value: 90 },
          { type: 'if', subject: 'product', condition: { type: 'qualia:quale_is', quale: P, at_least: 80 }, then: { type: 'faetouched:h6_double' } }]),
          Heddle.context(level).itemSubject('product', Item.of('minecraft:raw_iron')).build(), out)
        var s = out.item('product').get()
        return s.getCount() == 2 && Qualia.read(s, P) == 90 ? true : 'count ' + s.getCount() + ', purity ' + Qualia.read(s, P)
      }, 'the if reads purity 90 written by the step before it (the subject as given has 0) and doubles the product')
    }
    t.fromRows('Heddle 0.4.0\'s subjects, chance and if')
  }
}
