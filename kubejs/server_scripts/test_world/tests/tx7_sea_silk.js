// Sea silk, from the pocket to the byssus (knowledge/gameplay/textiles-sea-silk.md; both scripts faetouched_sea_silk.js, data/faetouched/sea_silk.json,
// the pocket in data/faetouched/worldgen/). The blocks' own random ticks are called, as the game would. Every good end has a bad one beside it.
//   files      the pocket is in every sea of the tag; the recipes, both processes and the cloth's tags are there
//   grows      on gas a clam opens, grows its strand to the air and lays fine byssus there, a layer of gas for each; then it takes no more
//   hungry     with no gas it shuts and grows nothing; one miss in a strand makes plain byssus, three poor; what it missed before the strand is forgotten
//   cut        shears give the byssus with its grade and the clam begins anew; a bare hand gives nothing
//   fragile    a clam that is broken gives nothing, and its strand goes; so does one with no ground, or out of the water
//   rots       rotting wrack gives methane and becomes wasting, then spent wrack, which gives none
//   pocket     the pack's own pocket in a built sea: one clam, bubbles, wrack and gas; the clam grows on it
// Combing and spinning have wool's numbers, which TX4 plays, and the weaving is TX1's.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_TX7_KEY = 'tw_tx7_sea_silk'
var TW_TX7_AREA = '5248 0 5311 63'
TEST_WORLD_RESTORES[TW_TX7_KEY] = ['execute in minecraft:the_end run forceload remove ' + TW_TX7_AREA]

TEST_WORLD_TESTS['TX7'] = {
  id: 'TX7', title: 'Sea silk: from the pocket to the byssus', from: 'textiles', where: 'lab', timeout: 20 * 90, expect: 20,
  run: function (t) {
    if (!Item.exists('faetouched:rotting_wrack')) { t.done('skipped', 'Effluvia is not installed, or older than 0.1.0'); return }
    if (!Platform.isLoaded('handandhearth')) { t.done('skipped', 'Hand and Hearth is not installed'); return }
    var Effluvia = Java.loadClass('dev.acemagex.effluvia.api.EffluviaApi')
    var Data = Java.loadClass('dev.acemagex.handandhearth.data.HearthData')
    var RL = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var Drop = Java.loadClass('net.minecraft.world.entity.item.ItemEntity')
    var Box = Java.loadClass('net.minecraft.world.phys.AABB')
    var Hit = Java.loadClass('net.minecraft.world.phys.BlockHitResult')
    var player = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayerFactory').getMinecraft(t.level)
    var LEVELS = ['none', 'poor', 'plain', 'fine'], GRADE = 'faetouched:textile_grade', GAS = 'faetouched:methane'
    var CLAM = 'faetouched:fae_clam', STRAND = 'faetouched:sea_silk_strand', BYSSUS = 'faetouched:byssus_on_the_water'
    var X = t.x, Y = t.y, Z = t.z

    function check(name, says, fn) {
      var wrong = []
      try { fn(function (ok, what) { if (!ok) wrong.push(what) }) } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.row(name, wrong.length ? 'fail' : 'pass', says + (wrong.length ? ' (' + wrong.join('; ') + ')' : ''))
    }
    function ticks(level, pos, n) { for (var i = 0; i < n; i++) level.getBlockState(pos).randomTick(level, pos, level.random) }

    // A shaft of glass: at 1 the gas, at 2 the ground, at 3 the clam, at 4 to 6 water, at 7 the air over it.
    function shaft(x, layers) {
      var at = { clam: t.pos(X + x + 1, Y + 3, Z + 1) }
      for (var dx = 0; dx < 3; dx++) for (var dz = 0; dz < 3; dz++) for (var y = 0; y < 8; y++) {
        t.setblock(X + x + dx, Y + y, Z + dz, y < 7 ? 'minecraft:glass' : 'minecraft:air')
      }
      function put(y, id) { t.setblock(X + x + 1, Y + y, Z + 1, id) }
      at.gas = function (n) { put(1, n ? 'faetouched:methane_cloud[layers=' + n + ']' : 'minecraft:air') }
      at.left = function () { return Number(Effluvia.layersAt(t.level, at.clam.below(2))) }
      at.gas(layers)
      put(2, 'faetouched:blackened_silt')
      put(3, CLAM + '[waterlogged=true]')
      ;[4, 5, 6].forEach(function (y) { put(y, 'minecraft:water') })
      at.grow = function (n) { ticks(t.level, at.clam, n) }
      // "open, 3 long, fine", "shut, 1 long", or what stands where the clam should
      at.is = function () {
        var clam = t.level.getBlock(at.clam)
        if (String(clam.id) != CLAM) return String(clam.id)
        var long = 0, up = at.clam.above()
        while (String(t.level.getBlock(up).id) == STRAND) { long++; up = up.above() }
        var top = t.level.getBlock(up)
        return (String(clam.getProperties().get('open')) == 'true' ? 'open' : 'shut') + ', ' + long + ' long'
          + (String(top.id) == BYSSUS ? ', ' + LEVELS[Number(top.getProperties().get('age'))] : '')
      }
      return at
    }
    // What lies round a shaft's top, and it is gone then.
    function lying(at) {
      var all = []
      t.level.getEntitiesOfClass(Drop, new Box(at.clam.getCenter(), at.clam.above(4).getCenter()).inflate(2)).forEach(function (e) {
        var stack = e.getItem()
        all.push(Number(stack.getCount()) + ' ' + String(stack.id).split(':')[1] + ' ' + LEVELS[Number(Qualia.read(stack, GRADE))])
        e.discard()
      })
      return all.sort().join(', ')
    }
    function click(at, id) {
      var pos = at.clam.above(4)
      player.setItemInHand('main_hand', Item.of(id))
      player.gameMode.useItemOn(player, t.level, player.getMainHandItem(), 'main_hand', new Hit(pos.getCenter(), 'up', pos, false))
      var worn = Number(player.getMainHandItem().getDamageValue())
      player.getInventory().clearContent()
      return worn
    }

    function inTheLab() {
      check('files', 'the pocket is in the seas, and the craft has its recipes and processes', function (ok) {
        var keys = Java.loadClass('net.minecraft.core.registries.Registries'), Tag = Java.loadClass('net.minecraft.tags.TagKey'), seas = 0, without = []
        t.level.registryAccess().registryOrThrow(keys.BIOME).getTagOrEmpty(Tag.create(keys.BIOME, RL.parse('faetouched:clam_seas'))).forEach(function (land) {
          var has = false
          land.value().getGenerationSettings().features().forEach(function (step) {
            step.forEach(function (f) { if (f.unwrapKey().isPresent() && String(f.unwrapKey().get().location()) == 'faetouched:methane_pocket') has = true })
          })
          seas++
          if (!has) without.push(String(land.unwrapKey().get().location()))
        })
        ok(seas >= 5 && without.length == 0, 'of ' + seas + ' seas these have no pocket: ' + without.join(', '))
        var there = Data.server().definitions()
        ;['combing_byssus', 'spinning_sea_silk'].forEach(function (id) { ok(there.processes().containsKey(RL.parse('faetouched:' + id)), 'no process ' + id) })
        ;['rotting_wrack', 'bone_meal_from_spent_wrack', 'weave_sea_silk'].forEach(function (id) {
          ok(t.server.getRecipeManager().byKey(RL.parse('faetouched:' + id)).isPresent(), 'no recipe ' + id)
        })
        ok(Item.of('faetouched:sea_silk').hasTag('faetouched:textile_cloth') && Item.of('faetouched:sea_silk').hasTag('faetouched:haft_never_soaks'), 'sea silk misses a tag')
        ok(TEXTILE_MACHINES.machines['faetouched:hackler'].runs.some(function (r) { return r.id == 'faetouched:comb_byssus' }), 'the hackler takes no byssus')
      })

      check('grows', 'four layers of gas make a strand of three and fine byssus, and it rests', function (ok) {
        var at = shaft(0, 8)
        at.grow(1)
        ok(at.is() == 'open, 1 long' && at.left() == 7, 'after one tick it is ' + at.is() + ' with ' + at.left() + ' layers left')
        at.grow(3)
        ok(at.is() == 'open, 3 long, fine' && at.left() == 4, 'after four it is ' + at.is() + ' with ' + at.left() + ' layers left')
        at.grow(5)
        ok(at.is() == 'open, 3 long, fine' && at.left() == 4, 'it does not rest: ' + at.is() + ' with ' + at.left() + ' layers left')
      })

      check('hungry', 'misses tell on the byssus, and only those of its own strand', function (ok) {
        var at = shaft(4, 0)
        at.grow(5)
        ok(at.is() == 'shut, 0 long', 'with no gas it is ' + at.is())
        // [misses after the first block of strand, what comes of it]; the five misses from before count in none
        ;[[0, 'fine'], [1, 'plain'], [2, 'plain'], [3, 'poor'], [9, 'poor']].forEach(function (c) {
          at = shaft(4, 0)
          at.grow(5)
          at.gas(8)
          at.grow(1)
          at.gas(0)
          at.grow(c[0])
          var shut = at.is()
          at.gas(8)
          at.grow(3)
          ok(at.is() == 'open, 3 long, ' + c[1], c[0] + ' misses: ' + shut + ', then ' + at.is())
        })
        // another gas is none
        at = shaft(4, 0)
        t.setblock(X + 5, Y + 1, Z + 1, 'faetouched:steam_cloud[layers=8]')
        at.grow(2)
        ok(at.is() == 'shut, 0 long', 'on steam it is ' + at.is())
      })

      check('cut', 'shears give it with its grade, a bare hand gives nothing', function (ok) {
        player.setGameMode('survival')
        var at = shaft(8, 8)
        at.grow(4)
        lying(at)
        click(at, 'minecraft:stick')
        ok(at.is() == 'open, 3 long, fine' && lying(at) == '', 'a stick did something: ' + at.is())
        var worn = click(at, 'minecraft:shears'), got = lying(at)
        ok(got == '1 byssus fine' && at.is() == 'open, 0 long' && worn == 1, 'shears gave ' + (got || 'nothing') + ', the clam is ' + at.is() + ', the shears worn by ' + worn)
        ok(t.blockId(X + 9, Y + 4, Z + 1) == 'minecraft:water' && t.blockId(X + 9, Y + 7, Z + 1) == 'minecraft:air', 'where the strand was is ' + t.blockId(X + 9, Y + 4, Z + 1))
        at.gas(8)
        at.grow(4)
        player.gameMode.destroyBlock(at.clam.above(4))
        ok(lying(at) == '' && at.is() == 'open, 3 long', 'broken by hand it gave something, or the strand went: ' + at.is())
      })

      check('fragile', 'broken, groundless or dry it is gone, with its strand and for nothing', function (ok) {
        var at = shaft(12, 8)
        at.grow(4)
        lying(at)
        player.gameMode.destroyBlock(at.clam)
        var above = [1, 2, 3, 4].map(function (i) { return String(t.level.getBlock(at.clam.above(i)).id).split(':')[1] }).join(' ')
        ok(at.is() == 'minecraft:water' && above == 'water water water air', 'broken it is ' + at.is() + ', over it ' + above)
        ok(lying(at) == '', 'a broken clam gave something')
        at = shaft(12, 8)
        at.grow(2)
        t.setblock(X + 13, Y + 2, Z + 1, 'minecraft:air')
        at.grow(1)
        ok(at.is() == 'minecraft:water' && String(t.level.getBlock(at.clam.above()).id) == 'minecraft:water' && lying(at) == '', 'with no ground it is ' + at.is())
        at = shaft(12, 8)
        t.setblock(X + 13, Y + 3, Z + 1, CLAM + '[waterlogged=false]')
        at.grow(1)
        ok(at.is() == 'minecraft:air', 'out of the water it is ' + at.is())
        // what an explosion leaves of a strand
        at = shaft(12, 8)
        at.grow(4)
        t.setblock(X + 13, Y + 3, Z + 1, 'minecraft:water')
        ticks(t.level, at.clam.above(), 1)
        ok(String(t.level.getBlock(at.clam.above()).id) == 'minecraft:water' && String(t.level.getBlock(at.clam.above(4)).id) == 'minecraft:air', 'a strand with no clam stays')
      })

      check('rots', 'it gives methane, and is spent in the end', function (ok) {
        var at = shaft(0, 0), pos = at.clam.below(3) // in the glass under the cell of the gas
        ;[['rotting_wrack', 'wasting_wrack', 60], ['wasting_wrack', 'spent_wrack', 25]].forEach(function (c) {
          // 200 ticks, each on a whole one: it gives at half of them, or a quarter, so never less than this
          var gave = 0, most = 0, tries = 0
          for (var i = 0; i < 200; i++) {
            t.setblock(X + 1, Y, Z + 1, 'faetouched:' + c[0])
            ticks(t.level, pos, 1)
            if (String(Effluvia.gasAt(t.level, pos.above())) == GAS) gave++
            most = Math.max(most, at.left())
            at.gas(0)
          }
          ok(gave >= c[2] && gave < 200 && most == 1, c[0] + ' gave gas at ' + gave + ' of 200 ticks, ' + most + ' layers at most')
          t.setblock(X + 1, Y, Z + 1, 'faetouched:' + c[0])
          while (String(t.level.getBlock(pos).id) == 'faetouched:' + c[0] && tries++ < 3000) ticks(t.level, pos, 1)
          ok(String(t.level.getBlock(pos).id) == 'faetouched:' + c[1], c[0] + ' became ' + String(t.level.getBlock(pos).id))
          at.gas(0)
        })
        ticks(t.level, pos, 50)
        ok(at.left() == 0, 'spent wrack gave ' + at.left() + ' layers')
      })
    }

    // ---- a sea of 25 by 25 blocks in the End, 12 of stone under 8 of water
    var END = 'minecraft:the_end', sea = twLevel(t.server, END), EX = 5280, EY = 100, EZ = 32
    function there(c) { return twCmd(t.server, END, c) }
    function box(what, r, low, high, block) { there(what + ' ' + (EX - r) + ' ' + (EY + low) + ' ' + (EZ - r) + ' ' + (EX + r) + ' ' + (EY + high) + ' ' + (EZ + r) + ' ' + block) }
    t.server.persistentData.putBoolean(TW_TX7_KEY, true)
    there('forceload add ' + TW_TX7_AREA)
    function leave() {
      box('fill', 13, -12, 9, 'minecraft:air')
      there('forceload remove ' + TW_TX7_AREA)
      t.server.persistentData.remove(TW_TX7_KEY)
      t.fromRows('')
    }
    var waited = 0
    t.poll(5, function () {
      // Gas is read only where blocks tick, and a plot that was just loaded doesn't yet.
      var ready = [[-16, -16], [16, -16], [-16, 16], [16, 16]].every(function (c) { return sea.isPositionEntityTicking(t.pos(EX + c[0], EY, EZ + c[1])) })
        && [[0, 0], [15, 0], [0, 3], [15, 3]].every(function (c) { return t.level.isPositionEntityTicking(t.pos(X + c[0], Y, Z + c[1])) })
      if (!ready && (waited += 5) < 600) return false
      if (!ready) { t.row('pocket', 'fail', 'the lab and the land in the End did not load in 600 ticks'); leave(); return true }
      inTheLab()
      check('pocket', 'four of them, each with one clam that grows on it', function (ok) {
        for (var n = 0; n < 4; n++) {
          box('fill', 13, -12, 7, 'minecraft:stone')
          box('fill', 12, 0, 7, 'minecraft:water')
          there('place feature faetouched:methane_pocket ' + EX + ' ' + EY + ' ' + EZ)
          var has = {}, clam = null, lost = 0
          for (var x = -8; x <= 8; x++) for (var z = -8; z <= 8; z++) for (var y = -8; y <= 0; y++) {
            var pos = t.pos(EX + x, EY + y, EZ + z), id = String(sea.getBlock(pos).id)
            has[id] = (has[id] || 0) + 1
            if (id == CLAM) clam = pos
            if (id == 'faetouched:seeping_silt' && String(Effluvia.gasAt(sea, pos.below())) != GAS) lost++
          }
          var wrack = (has['faetouched:rotting_wrack'] || 0) + (has['faetouched:wasting_wrack'] || 0) + (has['faetouched:spent_wrack'] || 0)
          ok(has[CLAM] == 1 && clam.getY() == EY, 'there are ' + (has[CLAM] || 0) + ' clams')
          ok(has['faetouched:seeping_silt'] >= 2 && lost == 0, (has['faetouched:seeping_silt'] || 0) + ' places bubble, ' + lost + ' of them over no gas')
          ok(wrack >= 3 && wrack <= 6, wrack + ' wrack lies there')
          ok(has['faetouched:methane_cloud'] >= 5, (has['faetouched:methane_cloud'] || 0) + ' cells of gas')
          ok(has['faetouched:blackened_silt'] >= 10, (has['faetouched:blackened_silt'] || 0) + ' silt is black')
          if (clam == null) continue
          ticks(sea, clam, 3)
          var is = sea.getBlock(clam).getProperties(), third = String(sea.getBlock(clam.above(3)).id)
          ok(String(is.get('open')) == 'true' && third == STRAND, 'after three ticks the clam is ' + (String(is.get('open')) == 'true' ? 'open' : 'shut') + ', over it at 3 ' + third)
        }
      })
      leave()
      return true
    })
  }
}
