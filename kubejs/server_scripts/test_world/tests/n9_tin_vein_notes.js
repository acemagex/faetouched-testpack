// A vein begun while the memory step was still in the live veins (it left them on 2026-12-23): its record names the old
// file, sequence/vein/tier1.json, so it must still play to its end on it. A target of the test's own names that file, on
// shroomlights. The rows on that step's looks and notes moved here from N7, N8 and N9. Needs -Dstint.test=true and
// -Dheddle.test=true; without them every row says skipped. Helpers: module V's (v0a_stint_vein_common.js) and N5's
// (n4_tin_vein_stints.js: tinAnswer, tinStandBy, tinFlashes).
//   N9 marked       27 shroomlights marked: the memory step begins, 3 to 7 flashes by the Richness drawn
//   N9 looping      its state keeps the 40-tick pause between passes
//   N9 outline      its shown data, as sent, carries the flash's outline: each flash's own colour, medium, seen through
//   N9 right-click  a right-click asking for a replay is taken and says nothing
//   N9 notes        every flash answered: one note a right answer, each two semitones above the last from 0.7071
//   N9 finished     the stint completes and the blocks are harvested, with a Recall of 100 as before
// This file and the four old sequence files go together, once Stint drops the step.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_n9_forced'] = ['execute in minecraft:overworld run forceload remove 2704 0 2719 15']

if (Platform.isLoaded('stint') && Java.loadClass('java.lang.Boolean').getBoolean('stint.test')) {
  ServerEvents.generateData('after_mods', function (event) {
    event.json('faetouched:stint/target/t_old_vein', { format: 1, kind: 'heddle:block_blob', blocks: 'minecraft:shroomlight', max_size: 64, floor: 'ore',
      numbers: { richness: { type: 'random', min: 0, max: 100, whole: true } }, shown: ['richness'], sequence: 'faetouched:vein/tier1' })
  })
}

TEST_WORLD_TESTS['N9'] = {
  id: 'N9', title: 'Tin veins: one begun before the memory step went still finishes', from: 'the memory step leaves the veins (the author, 2026-12-23)',
  timeout: 90 * 20, expect: 40,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var RecallStep = Java.loadClass('dev.acemagex.stint.step.RecallStep')
    var unforce = stintForce(t, 'tw_n9_forced', 2704, 0, 2719, 15)
    var a = e.standIn('n9_player', '0000000001c9', 2712.5, 117, 8.5)
    t.data.cleanup = function () {
      e.endAll(a)
      t.cmd('execute in minecraft:overworld run fill 2704 100 0 2719 115 15 minecraft:air')
      e.Sender.clearForTest('n9_player')
      if (t.data.key) RecallStep.clearNotesForTest(t.data.key)
      unforce()
    }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(2712, 108, 8))) return false
      t.cmd('execute in minecraft:overworld run fill 2704 100 0 2719 115 15 minecraft:air')
      t.cmd('execute in minecraft:overworld run fill 2711 107 7 2713 109 9 minecraft:shroomlight')
      var top = e.at(2712, 109, 8)
      e.Sender.clearForTest('n9_player')
      function rec() { return e.record(top.getX(), top.getY(), top.getZ()) }
      tinStandBy(a, top)
      e.markBlock(a, top.getX(), top.getY(), top.getZ())
      if (!rec().isPresent()) { t.row('marked', 'fail', 'no record'); t.fromRows('tin vein begun before'); return true }
      var key = e.key(rec().get())
      t.data.key = key
      var members = rec().get().target().members()
      var n = Number(e.VeinTest.flashes(key, 'memory'))
      e.check('marked', function () {
        return e.state(rec().get(), 'memory') == 'PENDING' && members.size() == 27 && n == tinFlashes(Number(rec().get().numbers().get('richness'))) ? true
          : 'memory ' + e.state(rec().get(), 'memory') + ', members ' + members.size() + ', flashes ' + n
      }, 'the mark begins the memory on the old file, with 3 to 7 flashes by the Richness drawn')
      e.check('looping', function () {
        var st = e.VeinTest.state(key, 'memory')
        return st != null && st.contains('loop_gap') && st.getInt('loop_gap') == 40 ? true : 'state ' + st
      }, 'the memory step loops, its state keeping the 40-tick pause between passes')
      e.check('right-click', function () {
        var Replay = Java.loadClass('dev.acemagex.stint.step.RecallStep$RecallAct$Replay')
        var ActRefused = Java.loadClass('dev.acemagex.stint.api.ActResult$Refused')
        // a step's refusal is only a message to the player: read it through the test switch's record
        e.StintMod.takeRefusalForTest('n9_player')
        var res = e.StintApi.stints().act(a, rec().get().identity(), 'memory', new Replay())
        var said = String(e.StintMod.takeRefusalForTest('n9_player'))
        return !(res instanceof ActRefused) && said == 'none' && e.VeinTest.answers(key, 'memory') == '0/0' ? true
          : 'result ' + res + ', said "' + said + '", answers ' + e.VeinTest.answers(key, 'memory')
      }, 'a right-click asking for a replay is taken and says nothing; nothing is answered by it')
      // a stand-in is in no player list, so it is sent a record only once it watches the chunk, after the mark (as N8's)
      e.StintMod.senderForTest().watchForTest(a, e.level, new e.ChunkPos(top))
      t.after(3, function () {
        e.check('outline', function () {
          var log = e.Sender.sentForTest('n9_player')
          for (var i = 0; i < log.size(); i++) if (String(log.get(i)).indexOf('outline=flash/medium/through') >= 0) return true
          return log.size() + ' lines sent, none with the outline'
        }, 'the shown data carries the flash\'s outline: in each flash\'s own colour, medium, seen through')
      })
      t.poll(1, function () {
        if (Number(e.VeinTest.now()) < Number(e.VeinTest.showEnd(key, 'memory'))) return false
        var why = tinAnswer(e, a, rec().get(), key, members, -1)
        t.after(5, function () {
          e.check('notes', function () {
            if (why != null) return 'answering: ' + why
            var notes = RecallStep.notesForTest(key)
            var want = []
            for (var k = 0; k < n; k++) want.push('minecraft:block.note_block.bell@' + (0.7071 * Math.pow(2, 2 * k / 12)).toFixed(3))
            var got = []
            for (var i = 0; i < notes.size(); i++) got.push(String(notes.get(i)))
            return got.join(' ') == want.join(' ') ? true : 'played ' + (got.join(' ') || 'nothing') + '; expected ' + want.join(' ')
          }, 'one note a right answer, the last answer\'s too, each two semitones above the last from 0.7071')
          e.check('finished', function () {
            var light = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ITEM.get(e.id('minecraft:shroomlight'))
            var inv = a.getInventory()
            for (var i = 0; i < inv.getContainerSize(); i++) {
              var s = inv.getItem(i)
              if (s.getItem() == light) return !rec().isPresent() && e.count(a, light) == 27 && Number(Qualia.read(s, 'faetouched:vein_memory')) == 100 ? true
                : 'record ' + rec().isPresent() + ', ' + e.count(a, light) + ' shroomlights, recall ' + Qualia.read(s, 'faetouched:vein_memory')
            }
            return 'no shroomlight in the inventory, record ' + rec().isPresent()
          }, 'the stint completes: all 27 blocks harvested, with a Recall of 100')
          t.fromRows('tin vein begun before')
        })
        return true
      })
      return true
    })
  }
}
