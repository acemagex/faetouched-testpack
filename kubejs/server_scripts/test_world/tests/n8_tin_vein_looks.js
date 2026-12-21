// B-171 (2026-12-13): Stint 0.5.0's looks on the pack's own tin files, as far as a server can see them: the data every
// client draws from. Needs -Dstint.test=true and -Dheddle.test=true; without them every row says skipped. Helpers:
// v0a_stint_vein_common.js (module V's).
//   N8 wireframe a /vein vein marked by a stand-in: the summary its holder and a watcher are sent carries the tin
//                target's look: teal (3840D8C8), since B-182 an outline of the open faces, its frontmost edges, thin
//   N8 outline   the tier-1 memory step's shown data, as sent, carries the flash's outline: since B-172 in each
//                flash's own colour (Sender's line says outline=flash), medium, through (read through Sender's test log, which encodes and decodes each payload as a client would)
// A server draws nothing: whether the tint and the outline show, and how, is the author's page (docs/author-checks.md).
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_n8_forced'] = ['execute in minecraft:overworld run forceload remove 2688 0 2703 15']

TEST_WORLD_TESTS['N8'] = {
  id: 'N8', title: 'Tin veins: the wireframe and the flash\'s outline reach every client', from: 'the author\'s answers 79 and 80 (B-171)',
  timeout: 30 * 20, expect: 3,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_n8_forced', 2688, 0, 2703, 15)
    var a = e.standIn('n8_player', '0000000001b8', 2692.5, 150.5, 6.5)
    var w = e.standIn('n8_watch', '0000000001b9', 2696.5, 150, 6.5)
    var X = 2692, Y = 150, Z = 6
    var base = e.at(X, Y + 3, Z)   // the player branch: ceil(150.5 + 1.8)
    var VEIN = 'faetouched:tin_vein'
    var Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var isVein = function (pos) { return String(Registries.BLOCK.getKey(e.level.getBlockState(pos).getBlock())) == VEIN }
    var rec = function () { return e.records().at(e.level.getDimensionKey(), base) }
    t.data.cleanup = function () {
      e.endAll(a)
      var r = rec()
      if (r.isPresent()) { var en = e.StintMod.engine(); var raw = en.file().get(r.get().identity()); if (raw.isPresent()) en.prune(raw.get()) }
      for (var x = X - 13; x <= X + 13; x++) for (var y = Y; y <= Y + 16; y++) for (var z = Z - 13; z <= Z + 13; z++) if (isVein(e.at(x, y, z))) e.put(x, y, z, e.Blocks.AIR)
      e.Sender.clearForTest('n8_player')
      e.Sender.clearForTest('n8_watch')
      unforce()
    }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(X, Y, Z))) return false
      e.floor(2688, 0, 2702, 13)
      e.Sender.clearForTest('n8_player')
      e.Sender.clearForTest('n8_watch')
      var source = e.server.createCommandSourceStack().withLevel(e.level).withEntity(a).withPosition(a.position())
      e.server.getCommands().getDispatcher().execute('vein tin 12', source)
      e.markBlock(a, X, Y + 3, Z)
      // a stand-in is in no player list, so it is sent a record only once it watches the chunk, and a watch counts only the
      // records already in it (Sender.chunkSent): both watch after the mark, as V2's watcher does
      e.StintMod.senderForTest().watchForTest(a, e.level, new e.ChunkPos(base))
      e.StintMod.senderForTest().watchForTest(w, e.level, new e.ChunkPos(base))
      t.after(3, function () {
        var lines = function (name) {
          var log = e.Sender.sentForTest(name)
          var out = []
          for (var i = 0; i < log.size(); i++) out.push(String(log.get(i)))
          return out
        }
        var held = lines('n8_player')
        var watched = lines('n8_watch')
        t.log('holder: ' + held.join(' | '))
        t.log('watcher: ' + watched.join(' | '))
        var seen = function (ls, s) { for (var i = 0; i < ls.length; i++) if (ls[i].indexOf(s) >= 0) return true; return false }
        e.check('marked', function () {
          var r = rec()
          return r.isPresent() && String(r.get().targetFile()).endsWith(':vein/tin') ? true : 'record ' + r.isPresent()
        }, 'a stand-in marks the /vein vein with the pack\'s tin target')
        e.check('wireframe', function () {
          return seen(held, 'reveal=3840D8C8/OUTLINE/NEAR/shape/THIN') && seen(watched, 'reveal=3840D8C8/OUTLINE/NEAR/shape/THIN') ? true : 'holder ' + held.length + ' lines, watcher ' + watched.length + ' lines'
        }, 'the holder and a watcher are sent the tin target\'s look in the record\'s summary: teal 3840D8C8, an outline, its frontmost edges, the shape, thin')
        e.check('outline', function () {
          return seen(held, 'outline=flash/medium/through') && seen(watched, 'outline=flash/medium/through') ? true : 'holder ' + held.length + ' lines, watcher ' + watched.length + ' lines'
        }, 'the memory step\'s shown data carries the flash\'s outline as the tier-1 file asks: in each flash\'s own colour (B-172), medium, seen through')
        t.fromRows('Tin vein looks')
      })
      return true
    })
  }
}
