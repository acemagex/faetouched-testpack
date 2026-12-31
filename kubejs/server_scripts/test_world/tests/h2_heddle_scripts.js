// Heddle 0.3.0's script types and medium interface in a running game (B-096; suite/heddle/docs/testing.md). The logic
// that needs no game (the guards, replacing a load, the namespace rule, the medium's stand-ins, loads from another
// thread) is covered by Heddle's own JUnit tests; this checks only what needs KubeJS and the game, each row one fact,
// through the /heddle debug commands read through Brigadier as H1 does:
//   script condition  a condition this file registers answers through /heddle eval (2: yes; and 1 for its "no")
//   script quantity   a quantity this file registers answers (42)
//   throws            a condition whose function throws says no (1), a quantity whose function throws is 0
//   wrong kind        a quantity that returns a string is 0, and a condition that returns a number says no (1)
//   mod namespace     the script's registrations of heddle:all and minecraft:h2_refused are refused by the namespace
//                     rule: heddle:all still answers as Heddle's own (2) and minecraft:h2_refused reads as unknown (1)
//   medium engine     which engine answers (0 none; 1 a script's; 2 a mod's, such as Effluvia, the pack's gas engine)
//   medium emit       250 mB of faetouched:steam emitted in open air: 250 accepted either way (vented with no engine)
//   medium read       the cell after it: nothing with no engine (0); the gas engine's steam (250) when it answers
//   medium simulate   a simulated emit of 250 mB answers 250, and the cell after it is empty (nothing placed)
//   medium simulating the spawn chunk's cell: simulating with the gas engine (1, its chunk ticks), not with none (0);
//                     and a cell in a chunk nobody loads is never simulating (0), so an always-true answer fails
// Reloads are not here: a reload in mid-run cuts the test world's runner off, so "a script type follows a reload" is a
// headless console run of its own (prototypes/heddle-reload/README.md), which reads the stamp registered below.
// The IDs are Heddle rule types, not registry entries (listed in reference/dumps/extra-ids.txt for the ID guard).
// Skipped when Heddle 0.3.0's script binding is not loaded (no HeddleEvents).
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

// A stamp drawn once per load of the server scripts: the reload check reads it through faetouched:h3_stamp.
var H2_LOAD_STAMP = 1 + Math.floor(Math.random() * 999999)

if (typeof HeddleEvents !== 'undefined') {
  HeddleEvents.registerTypes(function (event) {
    event.condition('faetouched:h2_ok', function (ctx, settings) { return settings.ok == true })
    event.quantity('faetouched:h2_answer', function (ctx, settings) { return 42 })
    event.condition('faetouched:h2_throws', function (ctx, settings) { throw new Error('H2: a script condition that throws') })
    event.quantity('faetouched:h2_throws', function (ctx, settings) { throw new Error('H2: a script quantity that throws') })
    event.quantity('faetouched:h2_text', function (ctx, settings) { return 'forty-two' })
    event.condition('faetouched:h2_number', function (ctx, settings) { return 1 })
    event.condition('heddle:all', function (ctx, settings) { return false })
    event.condition('minecraft:h2_refused', function (ctx, settings) { return true })
    event.quantity('faetouched:h3_stamp', function (ctx, settings) { return H2_LOAD_STAMP })
  })
}

TEST_WORLD_TESTS['H2'] = {
  id: 'H2',
  title: 'Heddle\'s script types and medium interface: script functions answer, fail safely, keep out of mods\' namespaces; the medium answers',
  from: 'systems suite phase 1, segment 2b (B-096)',
  timeout: 20 * 20,
  expect: 1,
  run: function (t) {
    if (typeof HeddleEvents === 'undefined') { t.done('skipped', 'Heddle\'s script binding (0.3.0) is not loaded'); return }
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var dispatcher = server.getCommands().getDispatcher()
    var source = server.createCommandSourceStack().withSuppressedOutput()
    function row(name, command, ok, describe) {
      var got
      try { got = Number(dispatcher.execute(command, source)) } catch (err) { t.row(name, 'error', command + ' threw ' + err); return null }
      t.log(name + ': ' + command + ' -> ' + got)
      t.row(name, ok(got) ? 'pass' : 'fail', describe + ' (returned ' + got + ')')
      return got
    }
    row('script condition yes', 'heddle eval condition {"type":"faetouched:h2_ok","ok":true}', function (n) { return n == 2 }, 'a script condition says yes')
    row('script condition no', 'heddle eval condition {"type":"faetouched:h2_ok","ok":false}', function (n) { return n == 1 }, 'the same says no for other settings')
    row('script quantity', 'heddle eval quantity {"type":"faetouched:h2_answer"}', function (n) { return n == 42 }, 'a script quantity answers')
    row('throws: condition', 'heddle eval condition {"type":"faetouched:h2_throws"}', function (n) { return n == 1 }, 'a throwing condition says no, not an error')
    row('throws: quantity', 'heddle eval quantity {"type":"faetouched:h2_throws"}', function (n) { return n == 0 }, 'a throwing quantity is 0')
    row('wrong kind: quantity', 'heddle eval quantity {"type":"faetouched:h2_text"}', function (n) { return n == 0 }, 'a quantity returning text is 0')
    row('wrong kind: condition', 'heddle eval condition {"type":"faetouched:h2_number"}', function (n) { return n == 1 }, 'a condition returning a number says no')
    row('mod namespace: heddle', 'heddle eval condition {"type":"all","conditions":[]}', function (n) { return n == 2 }, 'heddle:all is still Heddle\'s own')
    row('mod namespace: minecraft', 'heddle eval condition {"type":"minecraft:h2_refused"}', function (n) { return n == 1 }, 'a script type under minecraft: is refused and reads as unknown')
    var engine = row('medium engine', 'heddle medium engine', function (n) { return n == 0 || n == 1 || n == 2 }, 'none, a script\'s or a mod\'s engine answers (0 none, 1 script, 2 Java)')
    // Open air above the world's spawn chunk. It stays loaded in the test tier only: the full pack's Ksyxis
    // removes the spawn chunks, so there this needs a player near the spawn.
    var at = 'execute in minecraft:overworld positioned 0 150 0 run '
    row('medium emit', at + 'heddle medium emit faetouched:steam 250', function (n) { return n == 250 }, 'all 250 mB accepted (vented with no engine, placed by the gas engine)')
    row('medium read', at + 'heddle medium read', function (n) { return engine > 0 ? n == 250 : n == 0 }, engine > 0 ? 'the gas engine reads the steam back' : 'with no engine nothing is read')
    // A simulated emit at another open-air cell answers what it would take and places nothing there.
    var at2 = 'execute in minecraft:overworld positioned 0 170 0 run '
    row('medium simulate', at2 + 'heddle medium emit faetouched:steam 250 simulate', function (n) { return n == 250 }, 'a simulated emit answers 250')
    row('medium simulate places nothing', at2 + 'heddle medium read', function (n) { return n == 0 }, 'the cell after a simulated emit is empty')
    row('medium simulating', at + 'heddle medium simulating', function (n) { return engine > 0 ? n == 1 : n == 0 }, engine > 0 ? 'the gas engine steps the spawn chunk (it ticks)' : 'with no engine nothing simulates')
    // The control: a cell in a chunk nobody loads (shouldTickBlocksAt loads nothing) is never simulating.
    row('medium not simulating far away', 'execute in minecraft:overworld positioned 1000000 150 1000000 run heddle medium simulating', function (n) { return n == 0 }, 'a cell in an unloaded chunk is not simulating')
    t.fromRows('Heddle\'s script binding and medium through its commands')
  }
}
