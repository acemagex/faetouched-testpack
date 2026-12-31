// Spike A6 (knowledge/archive/proposals/systems-suite-spike.md; prototypes/suite-spike/README.md; B-119 rerun with real
// qualia): two fluids of one kind with different data.
//   - Potion rows (kept as they were on 2026-12-01): Create holds every potion as create:potion with different potion
//     contents; fills a fluid tank and a basin, and pumps both through a pipe toward one tank.
//   - Qualia rows (B-119): minecraft:water carrying two values of faetouched:a_purity (30 and 80) in its own tank,
//     basin, and pipe+pump rig on the same plot. Skipped with a reason when Qualia is not installed, without affecting
//     the potion rows.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

var TwA6PotionFluid = Java.loadClass('com.simibubi.create.content.fluids.potion.PotionFluid')
var TwA6BottleType = Java.loadClass('com.simibubi.create.content.fluids.potion.PotionFluid$BottleType')
var TwA6PotionContents = Java.loadClass('net.minecraft.world.item.alchemy.PotionContents')
var TwA6Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
var TwA6ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')

var TW_A6_MB = 100                 // millibuckets of each fluid: enough to show a refusal, a tenth of a bucket
var TW_A6_SETTLE = 40              // ticks the second fluid gets to move: the pump moves about 32 mB a tick
var TW_A6_QUALE = 'faetouched:a_purity'
var TW_A6_QA = 30
var TW_A6_QB = 80

function twA6Potion(id, amount) {
  var holder = TwA6Registries.POTION.getHolder(TwA6ResourceLocation.parse(id)).get()
  return TwA6PotionFluid.of(amount, new TwA6PotionContents(holder), TwA6BottleType.REGULAR)
}

function twA6Water(value, amount) {
  var fs = Fluid.of('minecraft:water', amount)
  Qualia.set(fs, TW_A6_QUALE, value)
  return fs
}

function twA6FluidsWithQuale(t, x, y, z) {
  var out = []
  var h = t.fluidHandler(x, y, z)
  if (h == null) return out
  for (var i = 0; i < h.getTanks(); i++) {
    var fs = h.getFluidInTank(i)
    if (fs.isEmpty()) continue
    out.push({
      tank: i,
      id: String(TwA6Registries.FLUID.getKey(fs.getFluid())),
      amount: Number(fs.getAmount()),
      stored: Boolean(Qualia.isStored(fs, TW_A6_QUALE)),
      purity: Number(Qualia.read(fs, TW_A6_QUALE))
    })
  }
  return out
}

TEST_WORLD_TESTS['A6'] = {
  id: 'A6',
  title: 'Two fluids of one kind with different data',
  from: 'systems suite spike, tier A (B-119 rerun with real qualia)',
  timeout: 20 * 60,
  expect: 5,
  run: function (t) {
    var hasQualia = Platform.isLoaded('qualia') && typeof Qualia !== 'undefined'
    var y = t.y, z = t.z + 4
    var tx = t.x + 2, bx = t.x + 6
    var qtx = t.x + 10, qbx = t.x + 13
    t.setblock(tx, y, z, 'create:fluid_tank')
    t.setblock(bx, y, z, 'create:basin')
    if (hasQualia) {
      t.setblock(qtx, y, z, 'create:fluid_tank')
      t.setblock(qbx, y, z, 'create:basin')
    }
    var pending = hasQualia ? 2 : 1
    var onPipeDone = function () {
      pending--
      if (pending <= 0) t.fromRows()
    }

    // A tank sets itself up on its first tick, so wait a few before filling. Rule 3, smallest amounts: 100 mB of each
    // fluid shows a refusal as well as a bucket does.
    t.after(5, function () {
      var A = 'minecraft:swiftness', B = 'minecraft:night_vision'
      var show = function (list) { return list.length ? list.map(function (f) { return f.amount + ' ' + f.id + ' (' + f.potion + ')' }).join(', ') : 'nothing' }
      var showQ = function (list) { return list.length ? list.map(function (f) { return f.amount + ' ' + f.id + ' (' + (f.stored ? 'a_purity ' + f.purity : 'plain') + ')' }).join(', ') : 'nothing' }

      try {
        var a = t.fill(tx, y, z, twA6Potion(A, TW_A6_MB))
        var b = t.fill(tx, y, z, twA6Potion(B, TW_A6_MB))
        var held = t.fluids(tx, y, z)
        var keptA = held.length == 1 && held[0].potion == A && held[0].amount == a
        if (a == 0) t.row('fluid tank', 'error', 'the empty tank took none of the first potion')
        else if (b == 0 && keptA) t.row('fluid tank', 'pass', 'took ' + a + ' of the first, refused the second; holds ' + show(held))
        else t.row('fluid tank', 'fail', 'took ' + a + ' of the first and ' + b + ' of the second; holds ' + show(held))
      } catch (err) { t.row('fluid tank', 'error', String(err)) }

      try {
        var a2 = t.fill(bx, y, z, twA6Potion(A, TW_A6_MB))
        var b2 = t.fill(bx, y, z, twA6Potion(B, TW_A6_MB))
        var inBasin = t.fluids(bx, y, z)
        var total = 0, blended = false, atA = 0, atB = 0
        inBasin.forEach(function (f) {
          total += f.amount
          if (f.potion == A) atA += f.amount
          else if (f.potion == B) atB += f.amount
          else blended = true
        })
        var note = 'took ' + a2 + ' of the first and ' + b2 + ' of the second; holds ' + show(inBasin)
        if (a2 == 0) t.row('basin', 'error', 'the empty basin took none of the first potion')
        else if (blended) t.row('basin', 'fail', 'something other than the two potions is inside: ' + note)
        else if (total != a2 + b2) t.row('basin', 'fail', 'the amounts do not add up: ' + note)
        // Each potion must hold exactly what was put in of it: a basin that took the second fill into the first
        // potion's stack would add up and still have lost the second (the B-119 review).
        else if (atA != a2 || atB != b2) t.row('basin', 'fail', 'one potion was taken in as the other: ' + note)
        else t.row('basin', 'pass', (b2 > 0 ? 'kept both side by side' : 'refused the second') + '; ' + note)
      } catch (err) { t.row('basin', 'error', String(err)) }

      if (!hasQualia) {
        t.row('fluid tank (qualia)', 'skipped', 'Qualia is not installed')
        t.row('basin (qualia)', 'skipped', 'Qualia is not installed')
        t.row('pipe and pump (qualia)', 'skipped', 'Qualia is not installed')
      } else {
        try {
          var qa = t.fill(qtx, y, z, twA6Water(TW_A6_QA, TW_A6_MB))
          var qb = t.fill(qtx, y, z, twA6Water(TW_A6_QB, TW_A6_MB))
          var qHeld = twA6FluidsWithQuale(t, qtx, y, z)
          var keptQA = qHeld.length == 1 && qHeld[0].id == 'minecraft:water' && qHeld[0].stored && qHeld[0].purity == TW_A6_QA && qHeld[0].amount == qa
          if (qa == 0) t.row('fluid tank (qualia)', 'error', 'the empty tank took none of the first graded water')
          else if (qb == 0 && keptQA) t.row('fluid tank (qualia)', 'pass', 'took ' + qa + ' of a_purity ' + TW_A6_QA + ', refused a_purity ' + TW_A6_QB + '; holds ' + showQ(qHeld))
          else t.row('fluid tank (qualia)', 'fail', 'took ' + qa + ' of the first and ' + qb + ' of the second; holds ' + showQ(qHeld))
        } catch (err) { t.row('fluid tank (qualia)', 'error', String(err)) }

        try {
          var qa2 = t.fill(qbx, y, z, twA6Water(TW_A6_QA, TW_A6_MB))
          var qb2 = t.fill(qbx, y, z, twA6Water(TW_A6_QB, TW_A6_MB))
          var qBasin = twA6FluidsWithQuale(t, qbx, y, z)
          var qTotal = 0, qBlended = false, qAtA = 0, qAtB = 0
          qBasin.forEach(function (f) {
            qTotal += f.amount
            if (f.id != 'minecraft:water' || !f.stored) qBlended = true
            else if (f.purity == TW_A6_QA) qAtA += f.amount
            else if (f.purity == TW_A6_QB) qAtB += f.amount
            else qBlended = true
          })
          var qNote = 'took ' + qa2 + ' of a_purity ' + TW_A6_QA + ' and ' + qb2 + ' of a_purity ' + TW_A6_QB + '; holds ' + showQ(qBasin)
          if (qa2 == 0) t.row('basin (qualia)', 'error', 'the empty basin took none of the first graded water')
          else if (qBlended) t.row('basin (qualia)', 'fail', 'something other than the two graded waters is inside: ' + qNote)
          else if (qTotal != qa2 + qb2) t.row('basin (qualia)', 'fail', 'the amounts do not add up: ' + qNote)
          else if (qAtA != qa2 || qAtB != qb2) t.row('basin (qualia)', 'fail', 'one value was taken in as the other: ' + qNote)
          else t.row('basin (qualia)', 'pass', (qb2 > 0 ? 'kept both side by side' : 'refused the second') + '; ' + qNote)
        } catch (err) { t.row('basin (qualia)', 'error', String(err)) }

        twA6QualiaPipe(t, showQ, onPipeDone)
      }

      twA6Pipe(t, show, onPipeDone)
    })
  }
}

// The pipe row, as the checklist runs it: one potion pumped through a pipe into an empty tank, then the other pumped
// toward that tank through the same pipe. Read in Create 6.0.10 (a researcher, 2026-12-01): the pump pushes out of
// its facing side and takes rotation as a small cog, so a creative motor turns it through a cogwheel beside it; a
// network moves only fluid that matches its own (FluidStack.isSameFluidSameComponents) and a tank's fill refuses a
// different one, simulating before it drains, so the second potion is expected to stay in the source and nothing to
// be lost.
//   source tank - pipe - pump (facing east) - pipe - target tank, along x at z2; the cogwheel north of the pump, the
//   motor west of the cogwheel, facing east into it.
function twA6Pipe(t, show, onDone) {
  var A = 'minecraft:swiftness', B = 'minecraft:night_vision'
  var y = t.y, z2 = t.z + 10, px = t.x + 6
  var src = px - 2, dst = px + 2
  t.setblock(src, y, z2, 'create:fluid_tank')
  t.setblock(px - 1, y, z2, 'create:fluid_pipe[west=true,east=true]')
  t.setblock(px, y, z2, 'create:mechanical_pump[facing=east]')
  t.setblock(px + 1, y, z2, 'create:fluid_pipe[west=true,east=true]')
  t.setblock(dst, y, z2, 'create:fluid_tank')
  t.setblock(px, y, z2 - 1, 'create:cogwheel[axis=x]')
  t.setblock(px - 1, y, z2 - 1, 'create:creative_motor[facing=east]{ScrollValue:64}')
  var amount = function (list, potion) { var n = 0; list.forEach(function (f) { if (f.potion == potion) n += f.amount }); return n }
  var finish = function (status, note) { t.row('pipe and pump', status, note); onDone() }

  t.after(5, function () {
    var a = t.fill(src, y, z2, twA6Potion(A, TW_A6_MB))
    if (a != TW_A6_MB) { finish('error', 'the source tank took ' + a + ' of the first potion, not ' + TW_A6_MB); return }
    // The control: the first potion must reach the empty target, checked every 5 ticks.
    var waited = 0
    t.poll(5, function () {
      waited += 5
      var inDst = t.fluids(dst, y, z2)
      if (amount(inDst, A) < TW_A6_MB) {
        if (waited < 300) return false
        finish('error', 'the pump moved only ' + amount(inDst, A) + ' of ' + TW_A6_MB + ' in 15 s: the rig does not run (source holds ' + show(t.fluids(src, y, z2)) + ')')
        return true
      }
      t.log('the first potion reached the target in about ' + waited + ' ticks')
      var b = t.fill(src, y, z2, twA6Potion(B, TW_A6_MB))
      if (b != TW_A6_MB) { finish('error', 'the emptied source took ' + b + ' of the second potion, not ' + TW_A6_MB + '; it holds ' + show(t.fluids(src, y, z2))); return true }
      // The second potion: a fail is known the moment any of it reaches the target, so check every 5 ticks; a
      // refusal can only be known by its not arriving, so give it TW_A6_SETTLE ticks, the time the control took
      // plus several times what 100 mB needs at the pump's rate.
      var settle = Math.max(TW_A6_SETTLE, waited)
      var second = 0
      t.poll(5, function () {
        second += 5
        var s = t.fluids(src, y, z2), d = t.fluids(dst, y, z2)
        var note = 'target holds ' + show(d) + '; source holds ' + show(s)
        var other = d.concat(s).filter(function (f) { return f.potion != A && f.potion != B })
        if (other.length) { finish('fail', 'something other than the two potions appeared: ' + note); return true }
        if (amount(d, B) > 0) { finish('fail', 'the second potion got into the target: ' + note); return true }
        if (second < settle) return false
        // A refusal looks the same as a rig that stopped: the pump must still be turning.
        var pump = t.be(px, y, z2)
        var speed = pump == null ? 0 : Number(pump.getSpeed())
        if (speed == 0) finish('error', 'the pump stopped turning after the first potion, so the second could not be tested: ' + note)
        else if (amount(d, A) + amount(s, A) != TW_A6_MB || amount(s, B) != TW_A6_MB) finish('fail', 'fluid was lost or made: ' + note)
        else finish('pass', 'the first potion went through; the second stayed in the source, refused, and nothing was lost: ' + note)
        return true
      })
      return true
    })
  })
}

// Same pipe rig at z = t.z + 2 (clear of the tanks/basins at z + 4 and the potion pipe at z + 10), using
// minecraft:water carrying faetouched:a_purity 30 then 80.
function twA6QualiaPipe(t, showQ, onDone) {
  var y = t.y, z3 = t.z + 2, px = t.x + 6
  var src = px - 2, dst = px + 2
  t.setblock(src, y, z3, 'create:fluid_tank')
  t.setblock(px - 1, y, z3, 'create:fluid_pipe[west=true,east=true]')
  t.setblock(px, y, z3, 'create:mechanical_pump[facing=east]')
  t.setblock(px + 1, y, z3, 'create:fluid_pipe[west=true,east=true]')
  t.setblock(dst, y, z3, 'create:fluid_tank')
  t.setblock(px, y, z3 - 1, 'create:cogwheel[axis=x]')
  t.setblock(px - 1, y, z3 - 1, 'create:creative_motor[facing=east]{ScrollValue:64}')
  var amountQ = function (list, val) {
    var n = 0
    list.forEach(function (f) { if (f.id == 'minecraft:water' && f.stored && f.purity == val) n += f.amount })
    return n
  }
  var finish = function (status, note) { t.row('pipe and pump (qualia)', status, note); onDone() }

  t.after(5, function () {
    try {
      var a = t.fill(src, y, z3, twA6Water(TW_A6_QA, TW_A6_MB))
      if (a != TW_A6_MB) { finish('error', 'the source tank took ' + a + ' of the first graded water, not ' + TW_A6_MB); return }
      var waited = 0
      t.poll(5, function () {
        waited += 5
        var inDst = twA6FluidsWithQuale(t, dst, y, z3)
        var changed = inDst.filter(function (f) { return f.id != 'minecraft:water' || !f.stored || f.purity != TW_A6_QA })
        if (changed.length) {
          finish('fail', 'the first graded water arrived changed in the target: ' + showQ(inDst))
          return true
        }
        if (amountQ(inDst, TW_A6_QA) < TW_A6_MB) {
          if (waited < 300) return false
          finish('error', 'the pump moved only ' + amountQ(inDst, TW_A6_QA) + ' of ' + TW_A6_MB + ' in 15 s: the rig does not run (source holds ' + showQ(twA6FluidsWithQuale(t, src, y, z3)) + ')')
          return true
        }
        t.log('the first graded water (a_purity ' + TW_A6_QA + ') reached the target in about ' + waited + ' ticks')
        var b = t.fill(src, y, z3, twA6Water(TW_A6_QB, TW_A6_MB))
        if (b != TW_A6_MB) { finish('error', 'the emptied source took ' + b + ' of the second graded water, not ' + TW_A6_MB + '; it holds ' + showQ(twA6FluidsWithQuale(t, src, y, z3))); return true }
        var settle = Math.max(TW_A6_SETTLE, waited)
        var second = 0
        t.poll(5, function () {
          second += 5
          var s = twA6FluidsWithQuale(t, src, y, z3), d = twA6FluidsWithQuale(t, dst, y, z3)
          var note = 'target holds ' + showQ(d) + '; source holds ' + showQ(s)
          var other = d.concat(s).filter(function (f) { return f.id != 'minecraft:water' || !f.stored || (f.purity != TW_A6_QA && f.purity != TW_A6_QB) })
          if (other.length) { finish('fail', 'a fluid value changed or blended: ' + note); return true }
          if (amountQ(d, TW_A6_QB) > 0) { finish('fail', 'the second graded water got into the target: ' + note); return true }
          if (second < settle) return false
          var pump = t.be(px, y, z3)
          var speed = pump == null ? 0 : Number(pump.getSpeed())
          if (speed == 0) finish('error', 'the pump stopped turning after the first graded water, so the second could not be tested: ' + note)
          else if (amountQ(d, TW_A6_QA) + amountQ(s, TW_A6_QA) != TW_A6_MB || amountQ(s, TW_A6_QB) != TW_A6_MB) finish('fail', 'fluid was lost or made: ' + note)
          else finish('pass', 'water at a_purity ' + TW_A6_QA + ' went through intact; water at a_purity ' + TW_A6_QB + ' stayed in the source, refused, and nothing was lost: ' + note)
          return true
        })
        return true
      })
    } catch (err) { finish('error', String(err)) }
  })
}
