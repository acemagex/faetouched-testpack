// Heddle 0.2.0's core in a running game (B-095; suite/heddle/docs/testing.md). The logic that needs no game (reading
// rules, the joining types, unknown types, late binding, the merge walk, the format version) is covered by Heddle's own
// JUnit tests; this checks only what needs the game, each row one fact, all through the /heddle debug commands, whose
// return value is the answer (documented in suite/heddle/docs/commands.md; read through Brigadier, below):
//   types      the types registered at load are there (Heddle's own 11 or more)
//   condition  a joining rule says yes in game (2), and a no with a reason written as a text component reads (1, not 0)
//   unknown    a type no mod registers reads and says no (1), not an error (0)
//   context    the score given to the command reaches a rule (a curve of the score at 0.5: 50)
//   outcome    an outcome runs against an item given with "with" (1 + the output count: 2)
//   merge      real item components: equal custom_data joins (2), different custom_data with no merger stays apart (1)
//   made       the made notice reaches a script listener, which changes the output (count 5), through KubeJS's
//              NativeEvents with no binding from Heddle (the claim read in KubeJS's source; passed headless 2026-12-01)
//   sync       the sync service is up with Heddle's own channel (1 channel or more); reaching a client is the author's launch
// Skipped when Heddle is not installed.
// The "unknown type" and the made notice's process ID are vanilla IDs on purpose: any valid ID works for both, a block's
// ID is certainly no rule type, and the pack's ID guard accepts only confirmed IDs.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

var H1_PROCESS = 'minecraft:crafting_table'

// The made notice's listener, added once per script load.
if (Platform.isLoaded('heddle')) {
  try {
    NativeEvents.onEvent(Java.loadClass('dev.acemagex.heddle.api.MadeEvent'), function (e) {
      if (String(e.process()) != H1_PROCESS) return
      var items = e.outputs().items()
      if (items.size() > 0) items.set(0, Item.of('minecraft:stone', 5))
    })
  } catch (err) {
    console.error('[testworld] H1: could not listen to Heddle\'s MadeEvent: ' + err)
  }
}

TEST_WORLD_TESTS['H1'] = {
  id: 'H1',
  title: 'Heddle\'s core in a running game: registration, the commands, the context, merge, the made notice, sync',
  from: 'systems suite phase 1, segment 2a (B-095)',
  timeout: 20 * 20,
  expect: 1,
  run: function (t) {
    if (!Platform.isLoaded('heddle')) { t.done('skipped', 'Heddle is not installed'); return }
    // t.cmd gives back nothing (KubeJS 7's runCommandSilent is void), so the commands go straight to Brigadier, whose
    // execute returns the command's own number. The source is the server's, with its output suppressed.
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var dispatcher = server.getCommands().getDispatcher()
    var source = server.createCommandSourceStack().withSuppressedOutput()
    function row(name, command, ok, describe) {
      var got
      try { got = Number(dispatcher.execute(command, source)) } catch (err) { t.row(name, 'error', command + ' threw ' + err); return }
      t.log(name + ': ' + command + ' -> ' + got)
      t.row(name, ok(got) ? 'pass' : 'fail', describe + ' (returned ' + got + ')')
    }
    row('types', 'heddle types', function (n) { return n >= 11 }, 'the types registered at load')
    row('condition yes', 'heddle eval condition {"type":"all","conditions":[{"type":"compare","left":2,"op":">","right":1}]}',
      function (n) { return n == 2 }, 'all of one true comparison says yes')
    row('condition reason', 'heddle eval condition {"type":"compare","left":1,"op":">","right":2,"reason":{"text":"too small"}}',
      function (n) { return n == 1 }, 'a no whose reason is a text component reads and answers no')
    row('unknown', 'heddle eval condition {"type":"minecraft:stone"}', function (n) { return n == 1 }, 'an unknown type reads and says no')
    row('context', 'heddle eval quantity score 0.5 {"type":"curve","input":{"type":"score"},"points":[[0,0],[1,100]]}',
      function (n) { return n == 50 }, 'the command\'s score reaches the rule')
    row('outcome', 'heddle eval outcome with minecraft:stone []', function (n) { return n == 2 }, 'an empty sequence runs with the given item as output')
    row('merge equal', 'heddle merge minecraft:stone[custom_data={h:1}] minecraft:stone[custom_data={h:1}]', function (n) { return n == 2 }, 'equal data join')
    row('merge apart', 'heddle merge minecraft:stone[custom_data={h:1}] minecraft:stone[custom_data={h:2}]', function (n) { return n == 1 }, 'different data with no merger stay apart')
    row('made', 'heddle made ' + H1_PROCESS + ' with minecraft:dirt', function (n) { return n == 5 }, 'a script listener changed the made notice\'s output')
    row('sync', 'heddle sync', function (n) { return n >= 1 }, 'the sync service has its channels')
    t.fromRows('Heddle\'s core through its commands')
  }
}
