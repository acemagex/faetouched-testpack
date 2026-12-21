// What can remove a vein block (B-146; reference/research/2026-12-10-stint-unbreakable-reads.md and
// reference/research/2026-12-12-vein-removers-read.md),
// in the overworld, chunks x 158 to 160 and z 0 (x 2528 to 2575), forceloaded for the run. Each remover acts on a vein
// block and, beside it, on a control block that the same remover does take or move: a row passes only when the control
// went and the vein block is still there. The machines run off a creative motor.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_N3_KEY = 'tw_n3_forced'
TEST_WORLD_RESTORES[TW_N3_KEY] = ['execute in minecraft:overworld run forceload remove 2528 0 2575 15']

TEST_WORLD_TESTS['N3'] = {
  id: 'N3',
  title: 'Tin veins: a deployer, a drill, a piston, TNT, the wither and the dragon leave a vein block where it is',
  from: 'systems suite segment 5, first half (B-146)',
  timeout: 20 * 60 * 3,
  expect: 40,
  run: function (t) {
    var server = t.server
    var level = server.overworld()
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Built = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var WitherBoss = Java.loadClass('net.minecraft.world.entity.boss.wither.WitherBoss')
    var VEIN = 'faetouched:tin_vein'
    var DEEP = 'faetouched:deepslate_tin_vein'
    var blockOf = function (id) { return Built.BLOCK.get(ResourceLocation.parse(id)) }
    var at = function (x, y, z) { return new BlockPos(x, y, z) }
    var idAt = function (x, y, z) { return String(Built.BLOCK.getKey(level.getBlockState(at(x, y, z)).getBlock())) }
    // A silent command hides its parse error (a wrong property name places nothing), so every placement is checked.
    var set = function (x, y, z, state) {
      t.cmd('execute in minecraft:overworld run setblock ' + x + ' ' + y + ' ' + z + ' ' + state + ' replace')
      var want = state.split('[')[0].split('{')[0]
      if (idAt(x, y, z) != want) t.row('setblock ' + want, 'error', 'nothing placed at ' + x + ' ' + y + ' ' + z + ': ' + state)
    }
    var run = function (cmd) { t.cmd('execute in minecraft:overworld run ' + cmd) }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    // A deployer at x facing east works on the block two along (x + 2); its shaft points down, onto the motor.
    function deployer(x, y, z, target) {
      set(x, y - 1, z, 'create:creative_motor[facing=up]{ScrollValue:128}')
      set(x, y, z, 'create:deployer[facing=east,axis_along_first=true]{Mode:"PUNCH",Inventory:[{Slot:0b,id:"minecraft:diamond_pickaxe",count:1}]}')
      set(x + 2, y, z, target)
    }
    // A drill at x facing east mines the block in front; its shaft is at the back.
    function drill(x, y, z, target) {
      set(x - 1, y, z, 'create:creative_motor[facing=east]{ScrollValue:128}')
      set(x, y, z, 'create:mechanical_drill[facing=east]')
      set(x + 1, y, z, target)
    }
    function piston(x, y, z, target) {
      set(x, y, z, 'minecraft:piston[facing=east]')
      set(x + 1, y, z, target)
      set(x - 1, y, z, 'minecraft:redstone_block')
    }

    server.persistentData.putString(TW_N3_KEY, '1')
    run('forceload add 2528 0 2575 15')
    var started = false
    var waited = 0
    t.poll(10, function () {
      if (!started) {
        if (!level.isPositionEntityTicking(at(2529, 120, 8)) || !level.isPositionEntityTicking(at(2574, 120, 8))) return false
        started = true
        run('fill 2528 110 0 2575 130 15 minecraft:air')
        deployer(2532, 120, 2, VEIN)
        deployer(2532, 120, 5, 'faetouched:tin_ore')
        drill(2532, 120, 8, VEIN)
        drill(2532, 120, 11, 'faetouched:tin_ore')
        piston(2540, 120, 2, VEIN)
        piston(2540, 120, 5, 'minecraft:stone')
        // TNT between a vein block and stone, both one block away.
        set(2551, 119, 4, 'minecraft:obsidian')
        set(2550, 120, 4, VEIN)
        set(2552, 120, 4, 'minecraft:stone')
        run('summon minecraft:tnt 2551.5 120 4.5 {fuse:10}')
        // A blue wither skull falling on a vein block, and another on obsidian (which it takes: resistance cut to 0.8).
        set(2562, 120, 4, DEEP)
        set(2570, 120, 4, 'minecraft:obsidian')
        run('summon minecraft:wither_skull 2562.5 124 4.5 {dangerous:1b,Motion:[0.0,-0.6,0.0],acceleration_power:0.1d}')
        run('summon minecraft:wither_skull 2570.5 124 4.5 {dangerous:1b,Motion:[0.0,-0.6,0.0],acceleration_power:0.1d}')
        return false
      }
      waited += 10
      var controls = idAt(2534, 120, 5) == 'minecraft:air' && idAt(2533, 120, 11) == 'minecraft:air'
      if (!controls && waited < 20 * 60) return false
      // Both machines' controls are done (or a minute has passed): give the vein the same time again.
      if (waited < 20 * 10) return false
      t.after(20 * 10, function () {
        check('deployer', function () {
          return idAt(2534, 120, 5) == 'minecraft:air' && idAt(2534, 120, 2) == VEIN ? true
            : 'control ' + idAt(2534, 120, 5) + ', vein spot ' + idAt(2534, 120, 2)
        }, 'a punching deployer with a diamond pickaxe broke the loose ore; the vein block is still there')
        check('drill', function () {
          return idAt(2533, 120, 11) == 'minecraft:air' && idAt(2533, 120, 8) == VEIN ? true
            : 'control ' + idAt(2533, 120, 11) + ', vein spot ' + idAt(2533, 120, 8)
        }, 'a mechanical drill broke the loose ore; the vein block is still there')
        check('piston', function () {
          return idAt(2542, 120, 5) == 'minecraft:stone' && idAt(2541, 120, 2) == VEIN && idAt(2542, 120, 2) == 'minecraft:air' ? true
            : 'control beyond ' + idAt(2542, 120, 5) + ', vein spot ' + idAt(2541, 120, 2) + ', beyond ' + idAt(2542, 120, 2)
        }, 'a piston pushed stone along; the vein block is still there, unmoved')
        check('tnt', function () {
          return idAt(2552, 120, 4) == 'minecraft:air' && idAt(2550, 120, 4) == VEIN ? true
            : 'control ' + idAt(2552, 120, 4) + ', vein spot ' + idAt(2550, 120, 4)
        }, 'TNT destroyed the stone beside it; the vein block is still there')
        check('blue wither skull', function () {
          return idAt(2570, 120, 4) == 'minecraft:air' && idAt(2562, 120, 4) == DEEP ? true
            : 'control ' + idAt(2570, 120, 4) + ', vein spot ' + idAt(2562, 120, 4)
        }, 'a blue wither skull destroyed obsidian; the vein block is still there')
        check('wither and dragon', function () {
          var vein = blockOf(VEIN).defaultBlockState()
          var deep = blockOf(DEEP).defaultBlockState()
          var stone = blockOf('minecraft:stone').defaultBlockState()
          var dragon = level.createEntity('minecraft:ender_dragon')
          var p = at(2564, 120, 8)
          var got = [WitherBoss.canDestroy(stone), WitherBoss.canDestroy(vein), WitherBoss.canDestroy(deep),
            stone.canEntityDestroy(level, p, dragon), vein.canEntityDestroy(level, p, dragon), deep.canEntityDestroy(level, p, dragon)]
          return got.join() == 'true,false,false,true,false,false' ? true : got.join()
        }, 'the wither\'s own test and the dragon\'s take stone and refuse both vein blocks')
        // Mowzie's Mobs left the pack on 2026-12-17 (722370dc): its row runs only where the jar is
        if (Platform.isLoaded('mowziesmobs')) {
          check('Mowzie geomancy', function () {
            var Geomancy = Java.loadClass('com.bobmowzie.mowziesmobs.server.potion.EffectGeomancy')
            var Tags = Java.loadClass('com.bobmowzie.mowziesmobs.datagen.MMBlockTags')
            var takes = function (id) { return Geomancy.checkBlock(blockOf(id).defaultBlockState(), Tags.GEOMANCY_TUNNELABLE) }
            var got = [takes('minecraft:stone'), takes(VEIN), takes(DEEP)]
            return got.join() == 'true,false,false' ? true : got.join()
          }, 'geomancy tunnels through stone and neither vein block')
        }
        check('Twilight mobs', function () {
          var EntityUtil = Java.loadClass('twilightforest.util.entities.EntityUtil')
          var mob = level.createEntity('minecraft:zombie')
          var takes = function (id) {
            set(2564, 120, 12, id)
            return EntityUtil.canDestroyBlock(level, at(2564, 120, 12), mob)
          }
          var got = [takes('minecraft:stone'), takes(VEIN), takes(DEEP)]
          return got.join() == 'true,false,false' ? true : got.join()
        }, 'Twilight Forest\'s own block breaking test takes stone and neither vein block')
        // Zombie Break & Build is off the test tier: its row runs when the run adds the jar (--extra-mod).
        if (Platform.isLoaded('zbb')) {
          check('Zombie Break and Build', function () {
            var Health = Java.loadClass('com.tik.zbb.utilities.BlockHealthCalculator')
            var config = Java.loadClass('com.tik.zbb.config.ConfigManager').getConfigSnapshot()
            var refuses = function (id) {
              set(2564, 120, 12, id)
              return Health.isUnbreakableBlock(level.getBlockState(at(2564, 120, 12)), at(2564, 120, 12), level, config)
            }
            var got = [refuses('minecraft:dirt'), refuses(VEIN), refuses(DEEP)]
            return got.join() == 'false,true,true' ? true : got.join()
          }, 'its monsters may dig dirt and neither vein block')
        }
        run('fill 2528 110 0 2575 130 15 minecraft:air')
        run('kill @e[type=minecraft:item,x=2528,y=110,z=0,dx=48,dy=20,dz=16]')
        server.persistentData.remove(TW_N3_KEY)
        run('forceload remove 2528 0 2575 15')
        t.fromRows('what can remove a vein block')
      })
      return true
    })
  }
}
