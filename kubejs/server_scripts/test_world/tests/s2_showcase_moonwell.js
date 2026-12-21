// Showcase test S2: Station 2 — The Moonwell & Alchemical Basin (B-107; prototypes/test-world/showcase.md).
// Verifies fluid merging (weighted purity, union with 20% min_share, ward group dominance), Alembic MadeEvent
// carry rule with named inputs and named output slots (elixir vs dross), and Create mixing & spout graded fluids.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['S2'] = {
  id: 'S2',
  title: 'Showcase S2 (Moonwell): fluid merge min_share, Alembic named slots, Create graded fluid recipes',
  from: 'B-107 showcase (prototypes/test-world/showcase.md)',
  timeout: 20 * 30,
  expect: 4,
  run: function (t) {
    if (!Platform.isLoaded('qualia') || typeof Qualia === 'undefined' || typeof Heddle === 'undefined') {
      t.done('skipped', 'Qualia or Heddle is not loaded')
      return
    }
    var server = t.server
    var level = t.level
    var rm = server.getRecipeManager()
    var HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi')
    var MadeEvent = Java.loadClass('dev.acemagex.heddle.api.MadeEvent')
    var ArrayList = Java.loadClass('java.util.ArrayList')
    var FluidAction = Java.loadClass('net.neoforged.neoforge.fluids.capability.IFluidHandler$FluidAction')
    var P = 'faetouched:showcase_purity', C = 'faetouched:showcase_cut', M = 'faetouched:showcase_marks', V = 'faetouched:showcase_vigour'

    function moon(amount, pur, marks) {
      var fs = Fluid.of('faetouched:moonwater', amount)
      Qualia.set(fs, P, pur)
      Qualia.set(fs, M, marks)
      return fs
    }

    // 1. Fluid merge below 20% min_share (2000 + 200 = 9% share)
    try {
      var rSmall = HeddleApi.mergers().mergeFluids(moon(2000, 90, ['moonlit', 'strong_ward']), moon(200, 25, ['dusk', 'faint_ward']))
      var okSmall = false
      var noteSmall = 'refused'
      if (rSmall.isPresent()) {
        var f = rSmall.get()
        var p1 = Number(Qualia.read(f, P))
        var hasMoon = Qualia.test(f, M, 'has', 'moonlit')
        var hasStrong = Qualia.test(f, M, 'has', 'strong_ward')
        var hasDusk = Qualia.test(f, M, 'has', 'dusk')
        var hasFaint = Qualia.test(f, M, 'has', 'faint_ward')
        okSmall = p1 == 84 && hasMoon && hasStrong && !hasDusk && !hasFaint
        noteSmall = 'purity ' + p1 + ' (exp 84), moonlit=' + hasMoon + ', strong_ward=' + hasStrong + ', dusk=' + hasDusk + ' (exp false), faint_ward=' + hasFaint
      }
      t.row('fluid merge below share', okSmall ? 'pass' : 'fail', noteSmall)
    } catch (err) { t.row('fluid merge below share', 'error', String(err)) }

    // 2. Fluid merge above 20% min_share (2000 + 1000 = 33% share)
    try {
      var rBig = HeddleApi.mergers().mergeFluids(moon(2000, 90, ['moonlit', 'strong_ward']), moon(1000, 25, ['dusk', 'faint_ward']))
      var okBig = false
      var noteBig = 'refused'
      if (rBig.isPresent()) {
        var f2 = rBig.get()
        var p2 = Number(Qualia.read(f2, P))
        var hasDusk2 = Qualia.test(f2, M, 'has', 'dusk')
        var hasStrong2 = Qualia.test(f2, M, 'has', 'strong_ward')
        var hasFaint2 = Qualia.test(f2, M, 'has', 'faint_ward')
        okBig = p2 == 68 && hasDusk2 && hasStrong2 && !hasFaint2
        noteBig = 'purity ' + p2 + ' (exp 68), dusk=' + hasDusk2 + ' (exp true), strong_ward=' + hasStrong2 + ', faint_ward=' + hasFaint2
      }
      t.row('fluid merge above share', okBig ? 'pass' : 'fail', noteBig)
    } catch (err) { t.row('fluid merge above share', 'error', String(err)) }

    // 3. Alembic MadeEvent with named inputs & named output slots (elixir, dross)
    try {
      var silver = Item.of('faetouched:silver_ingot', 1)
      Qualia.set(silver, P, 88); Qualia.set(silver, C, 'clean'); Qualia.set(silver, M, ['silvered'])
      var bath = moon(500, 90, ['moonlit', 'strong_ward'])
      var outs = Heddle.outputs().item('elixir', Item.of('minecraft:honey_bottle', 1)).item('dross', Item.of('faetouched:lead_nugget', 1)).build()
      var ctx = Heddle.context(level).itemSubject('metal', silver).fluidSubject('bath', bath).build()
      var inI = new ArrayList(); inI.add(silver)
      var inF = new ArrayList(); inF.add(bath)
      var done = MadeEvent.post(twRl('faetouched:showcase_alembic'), inI, inF, outs, ctx)
      var el = done.item('elixir').get()
      var dr = done.item('dross').get()
      var elP = Number(Qualia.read(el, P))
      var elV = Number(Qualia.read(el, V))
      var elM = Qualia.test(el, M, 'has', ['silvered', 'moonlit', 'strong_ward'])
      var drC = String(Qualia.written(dr, C))
      var drNoP = !Qualia.isStored(dr, P)
      t.row('alembic named slots', elP == 88 && Math.abs(elV - 8.8) < 0.05 && elM && drC == 'clean' && drNoP ? 'pass' : 'fail',
        'elixir purity ' + elP + ' vigour ' + elV + ' marks=' + elM + '; dross cut ' + drC + ' plainPurity=' + drNoP)
    } catch (err) { t.row('alembic named slots', 'error', String(err)) }

    // 4 & 5. Gated Create mixing & spout filling
    var mixHolder = rm.byKey(twRl('faetouched:showcase_wash_silver'))
    if (!mixHolder.isPresent()) {
      t.row('create spout graded', 'skipped', 'gate off: minecraft/local/suite-test.json is absent')
      t.row('create mix graded', 'skipped', 'gate off: minecraft/local/suite-test.json is absent')
      t.fromRows('Station 2 Moonwell (non-gated rows; Create recipes skipped because gate is off)')
      return
    }

    try {
      var Filling = Java.loadClass('com.simibubi.create.content.fluids.spout.FillingBySpout')
      var goodAmt = Number(Filling.getRequiredAmountForItem(level, Item.of('minecraft:glass_bottle', 1), moon(1000, 90, ['moonlit'])))
      var badAmt = Number(Filling.getRequiredAmountForItem(level, Item.of('minecraft:glass_bottle', 1), moon(1000, 25, ['dusk'])))
      t.row('create spout graded', goodAmt == 250 && badAmt < 0 ? 'pass' : 'fail',
        'spout takes ' + goodAmt + ' mB of pure moonwater (exp 250) and ' + badAmt + ' of turbid (exp <0)')
    } catch (err) { t.row('create spout graded', 'error', String(err)) }

    var bx = t.x + 2, by = t.y, bz = t.z + 2
    t.setblock(bx, by, bz, 'create:basin')
    t.setblock(bx + 2, by, bz, 'create:basin')
    t.after(5, function () {
      try {
        var BasinRecipe = Java.loadClass('com.simibubi.create.content.processing.basin.BasinRecipe')
        var ItemCap = Java.loadClass('net.neoforged.neoforge.capabilities.Capabilities$ItemHandler').BLOCK
        var FluidCap = Java.loadClass('net.neoforged.neoforge.capabilities.Capabilities$FluidHandler').BLOCK
        var be1 = t.be(bx, by, bz), be2 = t.be(bx + 2, by, bz)
        var sGood = Item.of('faetouched:silver_ingot', 1); Qualia.set(sGood, P, 88)
        level.getCapability(ItemCap, be1.getBlockPos(), null).insertItem(0, sGood.copy(), false)
        level.getCapability(ItemCap, be1.getBlockPos(), null).insertItem(1, Item.of('minecraft:amethyst_shard', 1), false)
        level.getCapability(FluidCap, be1.getBlockPos(), null).fill(moon(500, 90, ['moonlit']), FluidAction.EXECUTE)
        var goodMatch = BasinRecipe.match(be1, mixHolder.get().value())

        level.getCapability(ItemCap, be2.getBlockPos(), null).insertItem(0, sGood.copy(), false)
        level.getCapability(ItemCap, be2.getBlockPos(), null).insertItem(1, Item.of('minecraft:amethyst_shard', 1), false)
        level.getCapability(FluidCap, be2.getBlockPos(), null).fill(moon(500, 25, ['dusk']), FluidAction.EXECUTE)
        var badMatch = BasinRecipe.match(be2, mixHolder.get().value())
        t.row('create mix graded', goodMatch && !badMatch ? 'pass' : 'fail',
          'Create basin match: pure moonwater=' + goodMatch + ', turbid moonwater=' + badMatch)
      } catch (err) { t.row('create mix graded', 'error', String(err)) }
      t.fromRows('Station 2 Moonwell mechanics')
    })
  }
}
