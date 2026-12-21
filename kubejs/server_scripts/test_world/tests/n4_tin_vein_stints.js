// The pack's tin veins worked end to end (B-150, B-156; tier 2 in the veins' new order since B-182, its web chiselled and
// its blocks popping one by one since B-206, on Stint 0.11.0: knowledge/apis/suite-stint.md, "The veins' new order"). The
// files under test are the pack's own (data/faetouched/stint/); the vein is placed by the pack's own feature. A stand-in
// plays the client's part through the servers' own paths, with module V's helpers (v0a_stint_vein_common.js). Needs
// -Dstint.test=true and -Dheddle.test=true; without them every row says skipped.
//   N4 files   both targets and both sequences load; a sequence whose drive names no step is refused (the control)
//   N5 tier 1  tin vein: marked; a click during the showing is refused (the control); every flash before the last but one
//              answered rightly, that one wrongly, which ends the attempt at once (one shot); harvested: the raw tin, the memory quale at the share right, no Cut, Richness
//   N6 tier 2  deepslate tin vein: the memory on its own blocks first, every flash answered; without spikes the next
//              step does not begin (a control); with two it does not pass (the minimum of three, a control); every spike
//              but the last on an ideal place, the last beside a taken one; a bare hand cuts and strikes nothing (controls);
//              the whole web chiselled with a pickaxe; each spike home at its third strike; then the light, and the blocks
//              going one by one, the split at each spike as its block goes: Cut from the spikes and the chisel together, the memory quale from the answers, the vein harvested, the spikes returned
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
TEST_WORLD_RESTORES['tw_n5_forced'] = ['execute in minecraft:overworld run forceload remove 2608 0 2623 15']
TEST_WORLD_RESTORES['tw_n6_forced'] = ['execute in minecraft:overworld run forceload remove 2640 0 2655 15']

// N4's control: a sequence that must be refused at load, generated only under the test switch.
if (Platform.isLoaded('stint') && Java.loadClass('java.lang.Boolean').getBoolean('stint.test')) {
  ServerEvents.generateData('after_mods', function (event) {
    event.json('faetouched:stint/sequence/t_broken_vein', { format: 1, steps: [
      { id: 'mark', type: 'stint:mark' },
      { id: 'drive', type: 'stint:drive', settings: { props: 'nothing', effect: 'faetouched:vein_split' } }] })
  })
}

TEST_WORLD_TESTS['N4'] = {
  id: 'N4', title: 'Tin vein stints: the pack\'s target and sequence files load', from: 'systems suite segment 5, second half (B-150)',
  timeout: 10 * 20, expect: 1,
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var data = e.StintMod.data()
    e.check('targets', function () {
      var bad = []
      var want = [e.id('faetouched:vein/tin'), e.id('faetouched:vein/deepslate_tin')]
      for (var i = 0; i < want.length; i++) {
        var f = data.target(want[i])
        if (!f.isPresent() || f.get().ore() !== true) bad.push(String(want[i]))
      }
      return bad.length == 0 ? true : 'missing or not ore: ' + bad.join(', ') + '; refused ' + data.refused()
    }, 'faetouched:vein/tin and faetouched:vein/deepslate_tin load as ore targets')
    e.check('nothing of ours refused', function () {
      var text = String(data.refused())
      var ours = ['faetouched:vein/tin', 'faetouched:vein/deepslate_tin', 'faetouched:vein/tier1', 'faetouched:vein/tier2', 'faetouched:vein/tier2_traced', 'faetouched:vein/tier2_chiselled']
      return ours.every(function (id) { return text.indexOf(id) < 0 }) ? true : text
    }, 'neither vein target nor vein sequence is refused')
    e.check('the new order', function () {
      var f = data.target(e.id('faetouched:vein/deepslate_tin'))
      var s = data.sequence(e.id('faetouched:vein/tier2_chiselled'))
      var traced = data.sequence(e.id('faetouched:vein/tier2_traced'))
      var old = data.sequence(e.id('faetouched:vein/tier2'))
      if (!f.isPresent() || !s.isPresent() || !traced.isPresent() || !old.isPresent()) return 'target ' + f.isPresent() + ', new ' + s.isPresent() + ', traced ' + traced.isPresent() + ', old ' + old.isPresent()
      function steps(q) {
        var ids = []
        q.get().steps().forEach(function (d) { ids.push(String(d.id())) })
        return ids.join(' ')
      }
      return String(f.get().sequence()) == 'faetouched:vein/tier2_chiselled' && steps(s) == 'mark memory spikes chisel hammer' && s.get().finish().isPresent()
        && steps(traced) == 'mark memory spikes trace hammer' ? true : f.get().sequence() + ': ' + steps(s) + '; traced ' + steps(traced)
    }, 'the deepslate vein plays mark, memory, spikes, chisel, hammer, then its finish; both older tier 2 files still load with the steps they had, for veins already in play on them')
    e.check('control: broken sequence refused', function () {
      var text = String(data.refused())
      return text.indexOf('faetouched:t_broken_vein') >= 0 && text.indexOf('which is not a stint:set_props step before it') >= 0 ? true : 'refused list: ' + text
    }, 'a sequence whose drive names no set_props step is refused at load, with that reason')
    t.fromRows('tin vein files')
  }
}

// Builds a vein of 27 blocks, a 3 by 3 by 3 cube of the vein block, hanging in the air with every outer face open. Since
// B-166 the pack's veins are placed by Lode only when a chunk is generated, so the test builds its own; the shape does not
// matter to these rows. Returns the vein blocks found, highest first. (filler and feature are kept for the callers.)
function tinVeinPlaced(t, e, x0, filler, feature, block) {
  t.cmd('execute in minecraft:overworld run fill ' + x0 + ' 100 0 ' + (x0 + 15) + ' 115 15 minecraft:air')
  t.cmd('execute in minecraft:overworld run fill ' + (x0 + 7) + ' 107 7 ' + (x0 + 9) + ' 109 9 faetouched:' + block)
  var Built = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
  var want = Built.BLOCK.get(e.id('faetouched:' + block))
  var found = []
  for (var y = 115; y >= 100; y--) for (var x = x0; x < x0 + 16; x++) for (var z = 0; z < 16; z++) {
    if (e.level.getBlockState(e.at(x, y, z)).getBlock() == want) found.push(e.at(x, y, z))
  }
  return found
}

// What the harvest of either tier must have left in the stand-in's inventory.
function tinYieldChecks(t, e, fake, size, richness, cut, memory) {
  var Built = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
  var rawTin = Built.ITEM.get(e.id('faetouched:raw_tin'))
  var stacks = []
  var inv = fake.getInventory()
  for (var i = 0; i < inv.getContainerSize(); i++) { var s = inv.getItem(i); if (s.getItem() == rawTin) stacks.push(s) }
  e.check('raw tin', function () {
    var n = e.count(fake, rawTin)
    return n == size ? true : n + ' raw tin from ' + size + ' blocks'
  }, 'the harvest gives one raw tin a block, into the inventory')
  e.check('cut', function () {
    if (stacks.length == 0) return 'no raw tin'
    var got = Number(Qualia.read(stacks[0], 'faetouched:cut'))
    var stored = Qualia.isStored(stacks[0], 'faetouched:cut')
    if (cut == null) return !stored ? true : 'cut stored as ' + got
    return stored && got == cut ? true : 'cut level ' + got + ' (stored ' + stored + '), expected ' + cut
  }, cut == null ? 'no spikes, so no Cut is written to the raw tin' : 'the raw tin is Cut at level ' + cut + ' of rough, fair, clean: the spikes\' accuracy')
  e.check('memory', function () {
    if (stacks.length == 0) return 'no raw tin'
    var got = Number(Qualia.read(stacks[0], 'faetouched:vein_memory'))
    return Qualia.isStored(stacks[0], 'faetouched:vein_memory') && got == memory ? true : 'memory ' + got + ', expected ' + memory
  }, 'the raw tin carries the share of the sequence answered rightly, ' + memory + ' percent')
  e.check('richness', function () {
    if (stacks.length == 0) return 'no raw tin'
    var got = Number(Qualia.read(stacks[0], 'faetouched:richness'))
    var written = richness == 0 || Qualia.isStored(stacks[0], 'faetouched:richness')
    return written && Math.abs(got - richness) < 0.001 ? true : 'richness ' + got + ' (stored ' + written + '), the vein drew ' + richness
  }, 'the raw tin carries the Richness the vein drew')
}

// Puts the stand-in beside a member, so Heddle's reach checks and Stint's session distance hold.
function tinStandBy(fake, pos) { fake.setPos(pos.getX() + 0.5, pos.getY() + 1, pos.getZ() + 0.5) }

// The flashes a sequence must have for a Richness, 3 to 7: 3 + richness x 0.04, rounded.
function tinFlashes(richness) { return Math.max(3, Math.min(7, 3 + Math.round(richness * 0.04))) }

// The clicks of the memory step once its showing has ended: every flash answered on its own point, but that with
// 'missAt' 0 or more, that click goes to another block, one with open sky above it (never the flashed block), and no
// click follows it.
function tinAnswer(e, fake, rv, key, members, missAt) {
  var n = e.VeinTest.flashes(key, 'memory')
  var Face = Java.loadClass('dev.acemagex.heddle.api.Anchor$Face')
  for (var k = 0; k < n && (missAt < 0 || k <= missAt); k++) {
    var flash = e.VeinTest.flash(key, 'memory', k)
    var at = flash
    if (k == missAt) {
      for (var m = 0; m < members.size(); m++) {
        var pos = members.get(m)
        if (pos.equals(flash.pos()) || !e.level.getBlockState(pos.above()).isAir()) continue
        at = new Face(pos, e.Direction.UP, 0.5, 0.5)
        break
      }
      if (at === flash) return 'no other open block to miss on'
    }
    tinStandBy(fake, at.pos())
    if (!e.clickAt(fake, rv, e.RECALL_SCENE, at, false)) return 'click ' + k + ' was off the vein'
  }
  return null
}

TEST_WORLD_TESTS['N5'] = {
  id: 'N5', title: 'Tin vein stints: a tin vein marked, its memory answered and harvested', from: 'the pack\'s veins on the memory step (B-156)',
  timeout: 90 * 20, expect: 40,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var unforce = stintForce(t, 'tw_n5_forced', 2608, 0, 2623, 15)
    var a = e.standIn('n5_player', '0000000000a5', 2616.5, 117, 8.5)
    t.data.cleanup = function () {
      e.endAll(a)
      t.cmd('execute in minecraft:overworld run fill 2608 100 0 2623 115 15 minecraft:air')
      unforce()
    }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(2616, 108, 8))) return false
      var vein = tinVeinPlaced(t, e, 2608, 'stone', 'vein_tin', 'tin_vein')
      if (vein.length == 0) { t.row('placed', 'fail', 'no tin vein was built'); t.fromRows('tin vein tier 1'); return true }
      var top = vein[0]
      function rec() { return e.record(top.getX(), top.getY(), top.getZ()) }
      tinStandBy(a, top)
      e.markBlock(a, top.getX(), top.getY(), top.getZ())
      if (!rec().isPresent()) { t.row('marked', 'fail', 'no record'); t.fromRows('tin vein tier 1'); return true }
      var key = e.key(rec().get())
      var members = rec().get().target().members()
      var size = Number(members.size())
      var richness = Number(rec().get().numbers().get('richness'))
      var want = tinFlashes(richness)
      t.log('tier 1: ' + vein.length + ' blocks placed, the marked blob ' + size + ', richness ' + richness + ', flashes ' + e.VeinTest.flashes(key, 'memory'))
      e.check('marked', function () {
        return e.state(rec().get(), 'memory') == 'PENDING' && e.VeinTest.flashes(key, 'memory') == want ? true
          : 'memory ' + e.state(rec().get(), 'memory') + ', flashes ' + e.VeinTest.flashes(key, 'memory') + ', expected ' + want
      }, 'the mark begins the memory, with 3 to 7 flashes by the Richness drawn')
      e.check('control: watch first', function () {
        var first = e.VeinTest.flash(key, 'memory', 0)
        tinStandBy(a, first.pos())
        if (!e.clickAt(a, rec().get(), e.RECALL_SCENE, first, false)) return 'the click was off the vein, so nothing was tried'
        return e.VeinTest.answers(key, 'memory') == '0/0' ? true : 'answers ' + e.VeinTest.answers(key, 'memory')
      }, 'a click during the showing is refused: no answer taken')
      t.poll(1, function () {
        if (Number(e.VeinTest.now()) < Number(e.VeinTest.showEnd(key, 'memory'))) return false
        e.check('answered', function () {
          var why = tinAnswer(e, a, rec().get(), key, members, want - 2)
          return why == null ? true : why
        }, 'every flash before the last but one answered rightly, that one on another block')
        t.after(5, function () {
          e.check('ended', function () {
            return !rec().isPresent() ? true : 'memory ' + e.state(rec().get(), 'memory') + ', answers ' + e.VeinTest.answers(key, 'memory')
          }, 'the wrong click ends the attempt with a flash still unanswered, the stint completes and the vein is harvested')
          tinYieldChecks(t, e, a, size, richness, null, Math.floor((want - 2) * 100 / want))
          t.fromRows('tin vein tier 1')
        })
        return true
      })
      return true
    })
  }
}

TEST_WORLD_TESTS['N6'] = {
  id: 'N6', title: 'Tin vein stints: a deepslate tin vein remembered, spiked, its web chiselled, hammered and popped block by block', from: 'the veins\' new order (B-182, B-206)',
  timeout: 150 * 20, expect: 60,
  cleanup: function (t) { if (t.data.cleanup) t.data.cleanup() },
  run: function (t) {
    var e = veinEnv(t)
    if (e.skip) { t.done('skipped', e.skip); return }
    var Built = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var spike = Built.ITEM.get(e.id('faetouched:spike'))
    var Face = Java.loadClass('dev.acemagex.heddle.api.Anchor$Face')
    var unforce = stintForce(t, 'tw_n6_forced', 2640, 0, 2655, 15)
    var a = e.standIn('n6_player', '0000000000a6', 2648.5, 117, 8.5)
    t.data.cleanup = function () {
      e.endAll(a)
      t.cmd('execute in minecraft:overworld run fill 2640 100 0 2655 115 15 minecraft:air')
      unforce()
    }
    t.poll(2, function () {
      if (!e.level.isPositionEntityTicking(e.at(2648, 108, 8))) return false
      var vein = tinVeinPlaced(t, e, 2640, 'deepslate', 'vein_deepslate_tin', 'deepslate_tin_vein')
      if (vein.length == 0) { t.row('placed', 'fail', 'no deepslate tin vein was built'); t.fromRows('tin vein tier 2'); return true }
      var top = vein[0]
      function rec() { return e.record(top.getX(), top.getY(), top.getZ()) }
      tinStandBy(a, top)
      e.markBlock(a, top.getX(), top.getY(), top.getZ())
      if (!rec().isPresent()) { t.row('marked', 'fail', 'no record'); t.fromRows('tin vein tier 2'); return true }
      var key = e.key(rec().get())
      var size = Number(rec().get().target().members().size())
      var richness = Number(rec().get().numbers().get('richness'))
      var spikes = Math.max(3, Math.min(4, Math.round(size * 0.1)))
      var want = tinFlashes(richness)
      t.log('tier 2: ' + vein.length + ' blocks placed, the marked blob ' + size + ', richness ' + richness + ', spikes ' + spikes)
      e.check('memory first', function () {
        return e.state(rec().get(), 'memory') == 'PENDING' && e.VeinTest.flashes(key, 'memory') == want && !e.VeinTest.state(key, 'memory').contains('web') ? true
          : 'memory ' + e.state(rec().get(), 'memory') + ', flashes ' + e.VeinTest.flashes(key, 'memory') + ', expected ' + want
      }, 'the mark begins the memory on the vein\'s own blocks, with 3 to 7 flashes by the Richness drawn')
      t.poll(1, function () {
      if (Number(e.VeinTest.now()) < Number(e.VeinTest.showEnd(key, 'memory'))) return false
      e.check('answered', function () {
        var why = tinAnswer(e, a, rec().get(), key, rec().get().target().members(), -1)
        return why != null ? why : e.state(rec().get(), 'memory') == 'PASSED' ? true : 'memory ' + e.state(rec().get(), 'memory') + ' after ' + e.VeinTest.answers(key, 'memory')
      }, 'every flash answered on its block, and the memory passes')
      tinStandBy(a, top)
      e.check('control: no spikes, no begin', function () {
        var r = rec().get()
        return e.state(r, 'spikes') == 'PENDING' && e.VeinTest.state(key, 'spikes') == null ? true : 'spikes ' + e.state(r, 'spikes')
      }, 'without spikes in the inventory the spikes step does not begin')
      e.give(a, spike, 2)
      tinStandBy(a, top)
      e.markBlock(a, top.getX(), top.getY(), top.getZ())
      e.check('begun, none drawn', function () {
        return e.VeinTest.state(key, 'spikes') != null && rec().get().inputs().isEmpty() && e.count(a, spike) == 2 ? true
          : 'inputs ' + rec().get().inputs() + ', in hand ' + e.count(a, spike)
      }, 'with two spikes the step begins and draws none yet')
      var ideals = []
      for (var i = 0; i < spikes; i++) ideals.push(e.VeinTest.ideal(key, 'spikes', i))
      if (ideals.some(function (p) { return p == null })) { t.row('ideals', 'fail', 'fewer ideal places than ' + spikes); t.fromRows('tin vein tier 2'); return true }
      // the places clicked: each ideal place but the last, then a spot on the first one's face a quarter to 0.6 of a block
      // from that taken place (grid 3 since B-172) and 2 or more from the untaken one, so it scores nothing
      var places = ideals.slice(0, spikes - 1)
      var first = ideals[0]
      places.push(new Face(first.pos(), first.face(), first.u() < 0.5 ? 0.75 : 0.25, first.v()))
      var at = 0
      t.poll(3, function () {
        if (at == 2 && e.VeinTest.props(key, 'spikes').size() == 2 && e.count(a, spike) == 0) {
          e.check('control: two are not enough', function () {
            return e.state(rec().get(), 'spikes') == 'PENDING' ? true : 'spikes ' + e.state(rec().get(), 'spikes')
          }, 'with two spikes set the step has not passed: three is the least, whatever the size says')
          e.give(a, spike, spikes - 2)
        } else if (at == 2) {
          t.row('control: two are not enough', 'fail', 'not reached: ' + e.VeinTest.props(key, 'spikes').size() + ' props, ' + e.count(a, spike) + ' spikes in hand')
        }
        if (at < places.length) {
          var place = places[at++]
          tinStandBy(a, place.pos())
          e.clickAt(a, rec().get(), e.SPIKES_SCENE, place, true)
          return false
        }
        var accuracy = String(e.VeinTest.accuracy(key, 'spikes'))
        e.check('set', function () {
          var step = e.step(rec().get(), 'spikes')
          var score = step.score().isPresent() ? step.score().getAsDouble() : -1
          return e.state(rec().get(), 'spikes') == 'PASSED' && Math.abs(score - (spikes - 1) / spikes) < 1e-9 ? true
            : 'spikes ' + e.state(rec().get(), 'spikes') + ' ' + score + ', accuracy ' + accuracy
        }, 'each spike on an ideal place scores 1, the one beside a taken place 0')
        var Hand = Java.loadClass('net.minecraft.world.InteractionHand')
        var pick = Built.ITEM.get(e.id('minecraft:iron_pickaxe'))
        tinStandBy(a, top)
        e.check('control: a bare hand cuts nothing', function () {
          var n = Number(e.VeinTest.chisel(a, key, 'chisel'))
          return n == 0 && e.state(rec().get(), 'chisel') == 'PENDING' ? true : n + ' clicks cut, chisel ' + e.state(rec().get(), 'chisel')
        }, 'a hand with no tool cuts none of the web')
        a.setItemInHand(Hand.MAIN_HAND, new e.ItemStack(pick, 1))
        var cuts = Number(e.VeinTest.chisel(a, key, 'chisel'))
        a.setItemInHand(Hand.MAIN_HAND, new e.ItemStack(pick, 0))
        t.log('tier 2: the web of ' + size + ' blocks took ' + cuts + ' clicks')
        function strikeAll() {
          for (var s = 0; s < spikes; s++) {
            tinStandBy(a, e.VeinTest.propBlock(key, 'spikes', 'p' + s))
            if (!e.strike(a, key, 'p' + s)) return 'no spike p' + s
          }
          return null
        }
        // Heddle takes a player's clicks a few ticks apart at least, so the rounds are parted
        t.after(20, function () {
          // the last click's cut has spread by now (8 to 12 ticks since Stint 0.13.0), and the step passes only then
          e.check('chiselled', function () {
            var step = e.step(rec().get(), 'chisel')
            var score = step.score().isPresent() ? Number(step.score().getAsDouble()) : -1
            return e.state(rec().get(), 'chisel') == 'PASSED' && Math.abs(score - 1) < 1e-9 && cuts > spikes ? true : 'chisel ' + e.state(rec().get(), 'chisel') + ' ' + score + ' after ' + cuts + ' clicks'
          }, 'clicks all along the web with a pickaxe cut the whole of it, which scores 1')
          e.check('control: a bare hand', function () {
            var why = strikeAll()
            if (why != null) return why
            var states = String(e.VeinTest.props(key, 'spikes'))
            return states.indexOf('driven') < 0 && e.state(rec().get(), 'hammer') == 'PENDING' ? true : states
          }, 'a hand with no tool drives no spike in')
          a.setItemInHand(Hand.MAIN_HAND, new e.ItemStack(pick, 1))
          t.after(20, function () {
          var early = strikeAll()
          t.after(20, function () {
          if (early == null) early = strikeAll()
          e.check('two strikes', function () {
            return early == null && String(e.VeinTest.props(key, 'spikes')).indexOf('driven') < 0 ? true : early + ' ' + e.VeinTest.props(key, 'spikes')
          }, 'two strikes of a pickaxe leave every spike standing proud')
          t.after(20, function () {
          e.check('struck', function () {
            var why = strikeAll()
            return why == null && String(e.VeinTest.props(key, 'spikes')).split('driven').length - 1 == spikes ? true : why + ' ' + e.VeinTest.props(key, 'spikes')
          }, 'the third strike drives each spike home')
          // the spikes take 8 ticks to sink, then the light its own time, read from the pack's file (the author tunes it),
          // then the pop its 40: just before the light's end nothing has gone
          var light = Number(JsonIO.read('kubejs/data/faetouched/stint/sequence/vein/tier2_chiselled.json').finish.light_ticks)
          t.after(Math.max(1, light - 10), function () {
          e.check('lit first', function () {
            return rec().isPresent() && e.count(a, Built.ITEM.get(e.id('faetouched:raw_tin'))) == 0 ? true : 'record ' + rec().isPresent() + ', raw tin ' + e.count(a, Built.ITEM.get(e.id('faetouched:raw_tin')))
          }, 'while the light runs no block has gone')
          t.after(40, function () {
          e.check('one by one', function () {
            var n = e.count(a, Built.ITEM.get(e.id('faetouched:raw_tin')))
            return n > 0 && n < size ? true : n + ' raw tin of ' + size
          }, 'halfway through the pop some blocks have gone and paid, and some stand')
          t.after(40, function () {
            e.check('popped', function () {
              var n = e.VeinTest.effects(key)
              return n == spikes && !rec().isPresent() ? true : n + ' split effects for ' + spikes + ' spikes, record ' + rec().isPresent()
            }, 'the split plays at each spike as its block goes, and the stint completes')
            e.check('spikes back', function () {
              var n = e.count(a, spike)
              return n == spikes ? true : n + ' of ' + spikes + ' spikes in the inventory'
            }, 'the completed stint gives the spikes back')
            // the spikes' (spikes - 1) / spikes, 0.67 or 0.75, and the chisel's 1: their mean is 'fair', level 2
            tinYieldChecks(t, e, a, size, richness, 2, 100)
            t.fromRows('tin vein tier 2')
          })
          })
          })
          })
          })
          })
        })
        return true
      })
      return true
      })
      return true
    })
  }
}
