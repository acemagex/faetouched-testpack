// B-171 (2026-12-13): /vein and the looping memory step, on the pack's own tin files. Needs -Dstint.test=true and
// -Dheddle.test=true; without them every row says skipped. Helpers: v0a_stint_vein_common.js (module V's).
//   N7 command   /vein tin 12, run through the server's own command dispatcher as the stand-in standing at Y 150.5
//                (its source's entity, so the player branch: the base is the block over its head, ceil(150.5 + 1.8) =
//                153, where a source with no entity would give 152): that block is a tin vein block, nothing of the vein is below it, it has 12
//                blocks; a stand-in marks it, and the record holds all 12 (face-connected, as Stint's blob fill finds
//                it); the pack's tier-1 memory step loops (its state keeps the 40-tick pause); a right-click asking for
//                a replay is taken and says nothing (the author met "it cannot be shown again now" on every other block);
//                the old name, /tinvein, places nothing (B-206; it goes with the next release, and this check with it)
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_n7_forced'] = ['execute in minecraft:overworld run forceload remove 2672 0 2687 15']

TEST_WORLD_TESTS['N7'] = {
  id: 'N7', title: 'Tin veins: /vein places a vein above you, and the memory step loops', from: 'the author\'s first play of the memory step (B-171)',
  timeout: 30 * 20, expect: 10,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_n7_forced', 2672, 0, 2687, 15)
    var a = e.standIn('n7_player', '0000000001b7', 2676.5, 150.5, 6.5)
    var Replay = Java.loadClass('dev.acemagex.stint.step.RecallStep$RecallAct$Replay')
    var ActRefused = Java.loadClass('dev.acemagex.stint.api.ActResult$Refused')
    var X = 2676, Y = 150, Z = 6  // the stand-in's feet at Y + 0.5
    var base = e.at(X, Y + 3, Z)  // the player branch: ceil(150.5 + 1.8); a source with no entity would give Y + 2
    var VEIN = 'faetouched:tin_vein'
    var Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var isVein = function (pos) { return String(Registries.BLOCK.getKey(e.level.getBlockState(pos).getBlock())) == VEIN }
    var rec = function () { return e.records().at(e.level.getDimensionKey(), base) }
    t.data.cleanup = function () {
      e.endAll(a)
      var r = rec()
      if (r.isPresent()) { var en = e.StintMod.engine(); var raw = en.file().get(r.get().identity()); if (raw.isPresent()) en.prune(raw.get()) }
      for (var x = X - 13; x <= X + 13; x++) for (var y = Y; y <= Y + 16; y++) for (var z = Z - 13; z <= Z + 13; z++) if (isVein(e.at(x, y, z))) e.put(x, y, z, e.Blocks.AIR)
      unforce()
    }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(X, Y, Z))) return false
      e.floor(2672, 0, 2686, 13)
      var placed = -1
      e.check('the old name', function () {
        var source = e.server.createCommandSourceStack().withLevel(e.level).withEntity(a).withPosition(a.position())
        var gave = e.server.getCommands().getDispatcher().execute('tinvein 12', source)
        return gave == 0 && !isVein(base) ? true : '/tinvein 12 answered ' + gave + ', base vein ' + isVein(base)
      }, '/tinvein 12 places nothing: it only says the new name')
      e.check('command', function () {
        // the stand-in as the source's entity, at its own position, with the server's permission (the command wants 2)
        var source = e.server.createCommandSourceStack().withLevel(e.level).withEntity(a).withPosition(a.position())
        placed = e.server.getCommands().getDispatcher().execute('vein tin 12', source)
        var count = 0, below = 0
        for (var x = X - 13; x <= X + 13; x++) for (var y = Y - 1; y <= Y + 16; y++) for (var z = Z - 13; z <= Z + 13; z++) {
          if (!isVein(e.at(x, y, z))) continue
          count++
          if (y < Y + 3) below++
        }
        return placed == 12 && isVein(base) && !isVein(base.below()) && below == 0 && count == 12 ? true
          : 'placed ' + placed + ', stand-in at y ' + a.getY() + ' height ' + a.getBbHeight() + ', base vein ' + isVein(base) + ', counted ' + count + ', below the base ' + below
      }, '/vein tin 12 run by a player: 12 vein blocks, the lowest the block just over the head, none below it')
      e.check('marked', function () {
        e.markBlock(a, X, Y + 3, Z)
        var r = rec()
        return r.isPresent() && r.get().target().members().size() == 12 && String(r.get().targetFile()).endsWith(':vein/tin') ? true
          : 'record ' + r.isPresent() + (r.isPresent() ? ', members ' + r.get().target().members().size() + ', file ' + r.get().targetFile() : '')
      }, 'a stand-in marks it: the pack\'s tin target takes all 12 blocks (the command\'s vein is face-connected)')
      e.check('looping', function () {
        var r = rec()
        if (!r.isPresent()) return 'no record'
        var st = e.VeinTest.state(e.key(r.get()), 'memory')
        return st != null && st.contains('loop_gap') && st.getInt('loop_gap') == 40 ? true : 'state ' + st
      }, 'the pack\'s tier-1 memory step loops, its state keeping the 40-tick pause between passes')
      e.check('silent right-click', function () {
        var r = rec()
        if (!r.isPresent()) return 'no record'
        // a step's refusal is only a message to the player: read it through the test switch's record
        e.StintMod.takeRefusalForTest('n7_player')
        var res = e.StintApi.stints().act(a, r.get().identity(), 'memory', new Replay())
        var said = String(e.StintMod.takeRefusalForTest('n7_player'))
        return !(res instanceof ActRefused) && said == 'none' && e.VeinTest.answers(e.key(r.get()), 'memory') == '0/0' ? true
          : 'result ' + res + ', said "' + said + '", answers ' + e.VeinTest.answers(e.key(r.get()), 'memory')
      }, 'a right-click asking for a replay is taken and says nothing; nothing is answered by it')
      t.fromRows('Tin vein command')
      return true
    })
  }
}
