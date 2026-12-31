// E2, the pack's gas machines on Effluvia (suite/effluvia/docs/testing.md). Each stands in glass, set up so that the gas would
// not get there by itself. Rows:
//   push     a fan facing up lifts a sinking gas to the top of its shaft
//   pull     a fan facing up draws a rising gas down to itself
//            (both turn slowly, a step in 11 ticks: gas they did not hold would drift back in between)
//   nozzle   a pulling nozzle passes gas through the fan into a collector that no cloud touches
//   vent     without a turning shaft, a rising gas goes out above and a sinking one below, and the tank empties by as much
//   pipe     an open pipe end puts gas into the cell at its mouth
// No layer may be lost on the way in the first three. Nothing announces a fan placed by /setblock and no player is near to scan
// for it, so the test names its fans in the shared set, as the placing of one does (faetouched_gas_fans.js).
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

var E2_EVERY = 5      // ticks between two looks
var E2_CEILING = 600  // ticks until what has not happened has failed
var E2_SLOW = 32      // RPM of the two fans without a nozzle

TEST_WORLD_TESTS['E2'] = {
  id: 'E2',
  title: 'Effluvia: vent, pipe end, fans and nozzle',
  from: 'EFF-9',
  timeout: 20 * 45,
  expect: 15,
  run: function (t) {
    if (!Platform.isLoaded('effluvia')) { t.row('push', 'skipped', 'Effluvia is not installed'); t.fromRows(); return }
    var Stack = Java.loadClass('net.neoforged.neoforge.fluids.FluidStack')
    var Fluids = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').FLUID
    var Location = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var Shared = Java.loadClass('java.util.HashSet')
    var RISING = 'faetouched:hydrogen'
    var SINKING = 'faetouched:carbon_dioxide'
    var y = t.y + 1
    var z = t.z + 5
    var stack = (gas, mb) => new Stack(Fluids.get(Location.parse(gas)), mb)
    var air = (x, y1, y2) => { for (var yy = y1; yy <= y2; yy++) t.setblock(x, yy, z, 'minecraft:air') }
    var layers = (x, y1, y2, gas) => {
      var n = 0
      for (var yy = y1; yy <= y2; yy++) if (String(Effluvia.gasAt(t.level, t.pos(x, yy, z))) == gas) n += Number(Effluvia.layersAt(t.level, t.pos(x, yy, z)))
      return n
    }
    var put = (x, yy, gas) => {
      var n = Number(Effluvia.add(t.level, t.pos(x, yy, z), gas, 8))
      if (n != 8) t.log('only ' + n + ' of 8 layers of ' + gas + ' went in at ' + x + ' ' + yy + ' ' + z)
    }
    // A fan facing up on a creative motor. Its speed's sign says whether it pushes.
    var fan = (x, speed) => {
      t.setblock(x, y, z, 'create:creative_motor[facing=up]{ScrollValue:' + speed + '}')
      t.setblock(x, y + 1, z, 'create:encased_fan[facing=up]')
      var set = global.faetouchedGasShared.get('fans')
      if (set == null) { set = new Shared(); global.faetouchedGasShared.put('fans', set) }
      set.add(String(t.level.getDimension()) + '|' + x + ',' + (y + 1) + ',' + z)
    }
    var turns = x => {
      var be = t.be(x, y + 1, z)
      if (be == null) return 'no fan'
      return 'speed ' + be.getSpeed() + ', ' + (be.airCurrent == null || be.airCurrent.direction == null ? 'no current' : (be.airCurrent.pushing == true ? 'pushing ' : 'pulling ') + be.airCurrent.maxDistance)
    }

    t.cmd('fill ' + t.x + ' ' + y + ' ' + (z - 1) + ' ' + (t.x + 15) + ' ' + (y + 8) + ' ' + (z + 1) + ' minecraft:glass')
    var push = t.x + 1, pull = t.x + 4, nozzle = t.x + 7, up = t.x + 11, down = t.x + 13
    air(push, y + 2, y + 6)
    fan(push, E2_SLOW)
    air(pull, y + 2, y + 5) // as far as it reaches at this speed
    fan(pull, -E2_SLOW)
    air(nozzle, y + 3, y + 5)
    fan(nozzle, -256)
    t.setblock(nozzle, y + 2, z, 'create:nozzle[facing=up]')
    t.setblock(nozzle + 1, y + 1, z, 'faetouched:gas_collector')
    air(up, y + 3, y + 5)
    t.setblock(up, y + 4, z, 'faetouched:gas_vent')
    air(down, y + 3, y + 5)
    t.setblock(down, y + 4, z, 'faetouched:gas_vent')
    // Tank, pump and one pipe in a row; the motor turns the pump through a cogwheel above it. The mouth is walled in.
    var pz = z + 5
    t.cmd('fill ' + (t.x + 1) + ' ' + y + ' ' + (pz - 1) + ' ' + (t.x + 6) + ' ' + (y + 3) + ' ' + (pz + 1) + ' minecraft:glass')
    t.setblock(t.x + 2, y + 1, pz, 'create:fluid_tank')
    t.setblock(t.x + 3, y + 1, pz, 'create:mechanical_pump[facing=east]')
    t.setblock(t.x + 4, y + 1, pz, 'create:glass_fluid_pipe[axis=x]')
    t.setblock(t.x + 5, y + 1, pz, 'minecraft:air')
    t.setblock(t.x + 3, y + 2, pz, 'create:cogwheel[axis=x]')
    t.setblock(t.x + 2, y + 2, pz, 'create:creative_motor[facing=east]{ScrollValue:256}')
    var mouth = t.pos(t.x + 5, y + 1, pz)

    var vents = [[up, y + 5, RISING], [down, y + 3, SINKING]]
    var held = x => Number(ventTank(t.be(x, y + 4, z)).getFluid().getAmount())
    var collected = () => { var all = t.fluids(nozzle + 1, y + 1, z); return all.length == 1 && all[0].id == RISING ? all[0].amount : 0 }
    // Each says whether it has happened, and what there is to see.
    var checks = {
      push: () => {
        var top = layers(push, y + 5, y + 6, SINKING), all = layers(push, y + 2, y + 6, SINKING)
        return [top >= 6 && all == 8, top + ' of ' + all + ' layers in the top two cells; ' + turns(push)]
      },
      pull: () => {
        var low = layers(pull, y + 2, y + 3, RISING), all = layers(pull, y + 2, y + 5, RISING)
        return [low >= 6 && all == 8, low + ' of ' + all + ' layers in the lowest two cells; ' + turns(pull)]
      },
      nozzle: () => {
        var mb = collected(), left = layers(nozzle, y + 3, y + 5, RISING)
        return [mb == 1000 && left == 0, mb + ' mB in the collector, ' + left + ' layers left; ' + turns(nozzle)]
      },
      vent: () => {
        var seen = vents.map(v => [layers(v[0], v[1], v[1], v[2]), held(v[0])])
        return [seen.every(s => s[0] == 4 && s[1] == 0), 'above and below: ' + seen.map(s => s[0] + ' layers out, ' + s[1] + ' mB in the tank').join('; ')]
      },
      pipe: () => {
        var n = String(Effluvia.gasAt(t.level, mouth)) == RISING ? Number(Effluvia.layersAt(t.level, mouth)) : 0
        return [n > 0, n + ' layers at the mouth; the tank holds ' + JSON.stringify(t.fluids(t.x + 2, y + 1, pz))]
      }
    }
    // The gas goes in once the machines have started.
    t.after(20, function () {
      put(push, y + 2, SINKING)
      put(pull, y + 5, RISING)
      put(nozzle, y + 5, RISING)
      vents.forEach(v => { ventTank(t.be(v[0], y + 4, z)).fill(stack(v[2], 500), TwFluidAction.EXECUTE) })
      t.log('the pipe\'s tank took ' + t.fill(t.x + 2, y + 1, pz, stack(RISING, 8000)) + ' mB')
      var passed = {}
      var ticks = 0
      t.poll(E2_EVERY, function () {
        ticks += E2_EVERY
        var open = Object.keys(checks).filter(name => {
          if (passed[name] !== undefined) return false
          var is = checks[name]()
          if (is[0]) passed[name] = is[1] + ', after ' + ticks + ' ticks'
          return !is[0]
        })
        if (open.length > 0 && ticks < E2_CEILING) return false
        Object.keys(checks).forEach(name => {
          if (passed[name] !== undefined) t.row(name, 'pass', passed[name])
          else t.row(name, 'fail', checks[name]()[1])
        })
        t.fromRows()
        return true
      })
    })
  }
}
