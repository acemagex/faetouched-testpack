// Qualia 0.5.0: what a quale does, in a running game (B-102; suite/qualia/docs/effects-attributes.md, testing.md). What needs no game
// (the effect file's reader and its refusals, the reconciler's plan, the health share, the mob-effect steps, ids by slot)
// is Qualia's JUnit tests'; every fact about a real entity is here, one per row. Attributes are read with vanilla's
// /attribute ... get, Qualia's holdings with /qualia effects, both through Brigadier, as H3 and H8 read numbers. The
// entities sit in one overworld chunk at x 4096, z 4096, y 150 (forceloaded for the run, so they tick, with a restore list
// in case the run is cut off), held in place, and are discarded at the end.
//   files                  the effect files load (/qualia effect list: at least H10's 8; H11's load too), none is refused, check accepts a good file
//                          given as text and refuses a bad one
//   health follows         a zombie given toughness 100 has maximum health 40
//   share kept             and stands at 40 of 40
//   damage follows         its attack damage is 7 (3 + 4)
//   cleared                toughness cleared: maximum 20, health 20, damage 3
//   saved                  a zombie with toughness 100 hurt to 33: its saved data holds qualia:health at 33 and none of
//                          Qualia's modifiers (every one is transient)
//   loaded                 a zombie made from that saved data (Entity.load clamps its health to 20) stands at 33 of 40
//                          with damage 7 after joining
//   stray removed          a zombie made from data holding a saved Qualia modifier (+5 maximum health) loses it at join
//   conversion             a villager with toughness 100 struck by lightning becomes a witch with the witch file's armour 5
//   default curve at spawn a husk with no stored value, under a file giving +10 maximum health at the default: 30 of 30
//   merged live            a live zombie at 40 of 40 changed by /data merge (a load into an entity already in a level), then
//                          hurt to 25: its saved data holds qualia:health at 25 (no stale pending value from the merge)
//   formula                a skeleton whose maximum health is toughness x 0.2 + vigour x 0.1: 40, then 50 once vigour is set
//   item                   a zombie holding an iron sword with edge 100 hits 6 harder than one holding a plain iron sword
//   formula, item          a zombie holding a golden sword whose damage is edge x 0.1 + temper x 0.05: +5 once edge 50 is
//                          written on the held stack, +10 once temper 100 is (each in the next tick)
//   two pieces             a zombie in a helmet and a chestplate with plating 100 has 8 more armour than one in plain
//                          pieces (one modifier per slot); helmets off, 4 more
//   effect on              a cow with vigour 85 has regeneration, infinite, amplifier 0, with no neoforge:cures in its
//                          saved form (milk does not cure it)
//   particles              and holds one live particle entry
//   milk                   removeEffectsCuredBy(milk) leaves it on
//   merged cures           a cow already under a weaker regeneration potion, given vigour 85: Qualia's effect merges into
//                          the potion's instance (MobEffectInstance.update keeps the potion's cures, so Qualia resets
//                          them) and survives milk
//   effect off             vigour cleared: regeneration gone, Qualia's record empty
//   potion on top          vigour 85 again, a stronger regeneration (amplifier 1, 2 s) given by /effect over it, then
//                          vigour cleared: the potion stays and Qualia's record stays
//   potion ends            after the potion runs out, Qualia's infinite regeneration, cleared while hidden, is gone by
//                          itself and the record empty (0.8.2, B-114: the reconcile looks again when the potion ends)
//   reload                 the reload pass, run by /qualia effects reload (a real /reload cuts the test world's runner
//                          off, as H2 notes, and posting the reload's TagsUpdatedEvent runs every other mod's listener
//                          too: one of them threw in a headless run), leaves a zombie's modifiers the same in number and
//                          value and a held sword's bonus counted once
// A player's respawn at full health cannot happen on a headless server (no player): segment 8b's play stop checks it.
// The IDs faetouched:h10_* are test quales and effect files, held by no registry (reference/dumps/extra-ids.txt;
// tools/headless-test.json's ignoreIds).
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES

// The chunk H10 forceloads (fixed, so a run cut off mid-way is put back by the restore list, as A7's): x 4096 to 4111,
// z 4096 to 4111 in the overworld (a test world's overworld is void, so forceloading it costs nothing).
var TW_H10_X = 4096, TW_H10_Z = 4096
var TW_H10_KEY = 'tw_h10_forced'
TEST_WORLD_RESTORES[TW_H10_KEY] = ['execute in minecraft:overworld run forceload remove ' + TW_H10_X + ' ' + TW_H10_Z]

TEST_WORLD_TESTS['H10'] = {
  id: 'H10',
  title: 'Qualia 0.5.0: effect files drive attributes on entities and items, the health kept across a load, mob effects and particles',
  from: 'systems suite phase 1, segment 8a (B-102)',
  timeout: 40 * 20,
  expect: 15,
  run: function (t) {
    if (typeof Qualia === 'undefined') { t.done('skipped', 'Qualia\'s script binding is not loaded'); return }
    var server = t.server
    var dispatcher = server.getCommands().getDispatcher()
    var source = server.createCommandSourceStack().withSuppressedOutput()
    var level = server.overworld()
    var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
    var EquipmentSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot')
    var ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
    var AABB = Java.loadClass('net.minecraft.world.phys.AABB')
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var CompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
    var TagParser = Java.loadClass('net.minecraft.nbt.TagParser')
    var MobEffects = Java.loadClass('net.minecraft.world.effect.MobEffects')
    var EffectCures = Java.loadClass('net.neoforged.neoforge.common.EffectCures')
    var TOUGH = 'faetouched:h10_toughness', VIGOUR = 'faetouched:h10_vigour'
    var EDGE = 'faetouched:h10_edge', TEMPER = 'faetouched:h10_temper', PLATING = 'faetouched:h10_plating'
    var HEALTH = 'minecraft:generic.max_health', DAMAGE = 'minecraft:generic.attack_damage', ARMOR = 'minecraft:generic.armor'
    var STRAY = 'qualia:effect/faetouched/h10_zombie/0/entity'
    var REGEN = MobEffects.REGENERATION
    var made = []
    // one chunk, forceloaded for the run so that held entities tick (equipment is read in a tick) and area searches see them
    var BX = TW_H10_X, BZ = TW_H10_Z
    var wasForced = false
    var finished = false
    function run(command) { return Number(dispatcher.execute(command, source)) }
    function row(name, command, ok, describe) {
      var got
      try { got = run(command) } catch (err) { t.row(name, 'error', command + ' threw ' + err); return null }
      t.log(name + ': ' + command + ' -> ' + got)
      t.row(name, ok(got) ? 'pass' : 'fail', describe + ' (returned ' + got + ')')
      return got
    }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    function is(n) { return function (x) { return x == n } }
    // places 3 blocks apart inside the chunk, five to a line (0 to 24 fit)
    function at(i) { return { x: BX + 1 + (i % 5) * 3, z: BZ + 1 + Math.floor(i / 5) * 3 } }
    function hold(e, i) {
      var p = at(i)
      e.setPos(p.x + 0.5, 150, p.z + 0.5)
      e.setNoGravity(true)
      e.setInvulnerable(true)
      if (e.setNoAi) e.setNoAi(true)
      return e
    }
    // an entity made by script and added directly (no spawn event, so no spawn rule)
    function spawn(type, i) { var e = hold(EntityType[type].create(level), i); level.addFreshEntity(e); made.push(e); return e }
    // an entity made from saved data, as a chunk load makes one (Entity.load before it joins the level)
    function fromData(tag, i) {
      tag.remove('UUID')
      var e = EntityType.create(tag, level).orElse(null)
      if (e == null) return null
      hold(e, i)
      level.addFreshEntity(e)
      made.push(e)
      return e
    }
    function id(e) { return e.getStringUuid() }
    function set(e, quale, v) { return run('qualia set entity ' + id(e) + ' ' + quale + ' ' + v) }
    function attr(e, a) { return run('attribute ' + id(e) + ' ' + a + ' get') }
    function held(e, part) { return run('qualia effects ' + id(e) + ' ' + part) }
    function saved(e) { return String(e.saveWithoutId(new CompoundTag())) }
    function near(cls, i) {
      var p = at(i)
      var list = level.getEntitiesOfClass(Java.loadClass(cls), new AABB(p.x - 2, 147, p.z - 2, p.x + 3, 154, p.z + 3))
      return list.size() > 0 ? list.get(0) : null
    }
    function regen(e) { return e.getEffect(REGEN) }
    // also the test's cleanup (below), so a run cut off or timed out leaves no entity and no forceloaded chunk
    var tidy = function () {
      made.forEach(function (e) { try { e.discard() } catch (err) { } })
      made = []
      try { if (!wasForced) run('forceload remove ' + BX + ' ' + BZ) } catch (err) { }
      wasForced = true
      server.persistentData.remove(TW_H10_KEY)
    }
    t.h10tidy = tidy
    function finish() {
      if (finished) return
      finished = true
      tidy()
      t.fromRows('Qualia 0.5.0 effects')
    }
    function phase(fn) { return function () { try { fn() } catch (err) { t.row('phase', 'error', 'threw ' + err) ; finish() } } }

    var z, zi, zj, zf, za, zb, zr, cow
    try {
      // /forceload query on a chunk not forced throws ("not marked for force loading") rather than answering 0
      try { wasForced = run('forceload query ' + BX + ' ' + BZ) > 0 } catch (err) { wasForced = false }
      if (!wasForced) {
        server.persistentData.putString(TW_H10_KEY, '1')
        run('forceload add ' + BX + ' ' + BZ)
      }
    } catch (err) {
      t.row('setup', 'error', 'threw ' + err)
      finish()
      return
    }
    // A chunk forceloaded now is loaded over the next ticks: an entity added before then is not tracked (no lookup by
    // UUID, no area search, no tick) until the chunk loads, though NeoForge's join event, and so Qualia's join, has
    // already fired at the add (the first fixed-chunk run: every entity row failed). Wait.
    var centre = new BlockPos(BX + 8, 150, BZ + 8), waited = 0
    t.poll(1, function () {
      if (level.isPositionEntityTicking(centre)) { body(); return true }
      if (++waited > 200) { t.row('chunk', 'error', 'the chunk at ' + BX + ' ' + BZ + ' does not tick entities 200 ticks after /forceload add'); finish(); return true }
      return false
    })

    function body() {
    try {
      // ---- the files ----
      var GOOD = '{"format":1,"quale":"' + TOUGH + '","on":{"entities":["minecraft:zombie"]},"attributes":[{"attribute":"' + ARMOR + '","operation":"add_value","through":{"points":[[0,0],[100,1]]}}]}'
      var BAD = '{"format":1,"quale":"' + TOUGH + '","on":{"entities":["minecraft:zombie"]},"refresh":20,"attributes":[]}'
      check('files', function () {
        var listed = run('qualia effect list'), refused = run('qualia effect refused')
        var good = run('qualia effect check faetouched:h10_zombie ' + GOOD), bad = run('qualia effect check faetouched:h10_bad ' + BAD)
        // at least H10's eight: H11's three effect files (segment 8b) load beside them
        return listed >= 8 && refused == 0 && good == 1 && bad == 0 ? true : 'listed ' + listed + ', refused ' + refused + ', good ' + good + ', bad ' + bad
      }, 'H10\'s eight effect files load (with any other test\'s), none is refused, check accepts a good file and refuses one with an unknown key')

      // ---- an entity's attributes follow its quale ----
      z = spawn('ZOMBIE', 0)
      set(z, TOUGH, 100)
      row('health follows', 'attribute ' + id(z) + ' ' + HEALTH + ' get', is(40), 'a zombie given toughness 100 has maximum health 40 (20 + 100% of base)')
      check('share kept', function () { return z.getHealth() == 40 ? true : 'health ' + z.getHealth() }, 'its health follows the maximum: 40 of 40')
      row('damage follows', 'attribute ' + id(z) + ' ' + DAMAGE + ' get', is(7), 'its attack damage is 7 (3 + 4)')
      set(z, TOUGH, 0)
      check('cleared', function () {
        var m = attr(z, HEALTH), d = attr(z, DAMAGE)
        return m == 20 && z.getHealth() == 20 && d == 3 ? true : 'maximum ' + m + ', health ' + z.getHealth() + ', damage ' + d
      }, 'toughness cleared: maximum 20, health 20, damage 3')

      // ---- the health kept across a save and a load ----
      var z2 = spawn('ZOMBIE', 1)
      set(z2, TOUGH, 100)
      z2.setHealth(33)
      var tag2 = z2.saveWithoutId(new CompoundTag())
      check('saved', function () {
        var s = String(tag2)
        return s.indexOf('qualia:health') >= 0 && /health:33(\.0)?f/.test(s) && s.indexOf('effect/faetouched/') < 0 ? true : s
      }, 'a zombie at 33 of 40 saves qualia:health at 33 and none of Qualia\'s modifiers')
      tag2.putString('id', 'minecraft:zombie')
      var z3 = fromData(tag2, 2)
      check('loaded', function () {
        if (z3 == null) return 'EntityType.create gave nothing'
        var m = attr(z3, HEALTH), d = attr(z3, DAMAGE)
        return m == 40 && z3.getHealth() == 33 && d == 7 ? true : 'maximum ' + m + ', health ' + z3.getHealth() + ', damage ' + d
      }, 'a zombie made from that data stands at 33 of 40 with damage 7 after joining (the load alone clamps it to 20)')
      var z4 = fromData(TagParser.parseTag('{id:"minecraft:zombie",attributes:[{id:"' + HEALTH + '",base:20.0d,modifiers:[{id:"' + STRAY + '",amount:5.0d,operation:"add_value"}]}]}'), 3)
      check('stray removed', function () {
        if (z4 == null) return 'EntityType.create gave nothing'
        var m = attr(z4, HEALTH), n = held(z4, 'modifiers')
        return m == 20 && n == 0 ? true : 'maximum ' + m + ', Qualia holds ' + n + ' modifier(s)'
      }, 'a saved Qualia modifier (+5 maximum health) on a zombie with no toughness is gone at join: maximum 20')

      // ---- a conversion: a villager struck by lightning becomes a witch ----
      // (Villager.thunderHit does nothing in Peaceful: the difficulty is raised for the call and always put back, as H8.)
      var peaceful = String(level.getDifficulty()) == 'PEACEFUL'
      var witch = null
      try {
        if (peaceful) run('difficulty easy')
        var vil = spawn('VILLAGER', 4)
        set(vil, TOUGH, 100)
        var bolt = EntityType.LIGHTNING_BOLT.create(level)
        var vp = at(4)
        bolt.setPos(vp.x + 0.5, 150, vp.z + 0.5)
        vil.thunderHit(level, bolt)
        witch = near('net.minecraft.world.entity.monster.Witch', 4)
        if (witch != null) made.push(witch)
      } catch (err) {
        t.log('the conversion threw ' + err)
      } finally {
        if (peaceful) run('difficulty peaceful')
      }
      check('conversion', function () {
        if (witch == null) return 'no witch: the villager did not convert'
        var a = attr(witch, ARMOR)
        return a == 5 ? true : 'armour ' + a
      }, 'the witch a villager with toughness 100 becomes has the witch file\'s armour 5')

      // ---- the default curve at a first join ----
      var husk = spawn('HUSK', 5)
      check('default curve at spawn', function () {
        var m = attr(husk, HEALTH)
        return m == 30 && husk.getHealth() == 30 ? true : 'maximum ' + m + ', health ' + husk.getHealth()
      }, 'a husk with no stored frailty, under a file giving +10 maximum health at the default, stands at 30 of 30')

      // ---- a load into an entity already in a level ----
      var z6 = spawn('ZOMBIE', 6)
      set(z6, TOUGH, 100)
      check('merged live', function () {
        run('data merge entity ' + id(z6) + ' {Silent:1b}')
        z6.setHealth(25)
        var s = saved(z6), m = attr(z6, HEALTH)
        return m == 40 && s.indexOf('qualia:health') >= 0 && /health:25(\.0)?f/.test(s) ? true : 'maximum ' + m + ', data ' + s
      }, 'a live zombie changed by /data merge, then hurt to 25 of 40, saves qualia:health at 25')

      // ---- a formula over two qualia ----
      var sk = spawn('SKELETON', 7)
      set(sk, TOUGH, 100)
      check('formula', function () {
        var first = attr(sk, HEALTH)
        set(sk, VIGOUR, 100)
        var second = attr(sk, HEALTH)
        return first == 40 && second == 50 ? true : 'toughness alone ' + first + ', with vigour ' + second
      }, 'a skeleton\'s maximum health is toughness x 0.2 + vigour x 0.1 over 20: 40, then 50 once vigour 100 is set')

      // ---- items: set up now, read after the equipment tick ----
      zi = spawn('ZOMBIE', 8)
      zi.setItemSlot(EquipmentSlot.MAINHAND, Qualia.set(Item.of('minecraft:iron_sword'), EDGE, 100))
      zj = spawn('ZOMBIE', 9)
      zj.setItemSlot(EquipmentSlot.MAINHAND, Item.of('minecraft:iron_sword'))
      zf = spawn('ZOMBIE', 10)
      zf.setItemSlot(EquipmentSlot.MAINHAND, Item.of('minecraft:golden_sword'))
      za = spawn('ZOMBIE', 11)
      za.setItemSlot(EquipmentSlot.HEAD, Qualia.set(Item.of('minecraft:iron_helmet'), PLATING, 100))
      za.setItemSlot(EquipmentSlot.CHEST, Qualia.set(Item.of('minecraft:iron_chestplate'), PLATING, 100))
      zb = spawn('ZOMBIE', 12)
      zb.setItemSlot(EquipmentSlot.HEAD, Item.of('minecraft:iron_helmet'))
      zb.setItemSlot(EquipmentSlot.CHEST, Item.of('minecraft:iron_chestplate'))
      zr = spawn('ZOMBIE', 13)
      set(zr, TOUGH, 100)

      // ---- mob effects and particles ----
      cow = spawn('COW', 14)
      set(cow, VIGOUR, 85)
      check('effect on', function () {
        var e = regen(cow)
        if (e == null) return 'no regeneration'
        var s = String(cow.saveWithoutId(new CompoundTag()))
        return e.isInfiniteDuration() && e.getAmplifier() == 0 && s.indexOf('neoforge:cures') < 0 ? true : 'infinite ' + e.isInfiniteDuration() + ', amplifier ' + e.getAmplifier() + ', data ' + s
      }, 'a cow with vigour 85 has regeneration, infinite, amplifier 0, saved with no cures')
      row('particles', 'qualia effects ' + id(cow) + ' particles', is(1), 'the cow holds one live particle entry')
      check('milk', function () {
        cow.removeEffectsCuredBy(EffectCures.MILK)
        return regen(cow) != null ? true : 'milk removed it'
      }, 'removeEffectsCuredBy(milk) leaves Qualia\'s regeneration on')
      var cow2 = spawn('COW', 15)
      run('effect give ' + id(cow2) + ' minecraft:regeneration 30 0')
      set(cow2, VIGOUR, 85)
      check('merged cures', function () {
        cow2.removeEffectsCuredBy(EffectCures.MILK)
        var e = regen(cow2)
        return e != null && e.isInfiniteDuration() ? true : 'regeneration ' + e
      }, 'Qualia\'s regeneration merged into a weaker potion already there (vanilla keeps the potion\'s cures) still survives milk')
      set(cow, VIGOUR, 0)
      check('effect off', function () {
        var n = held(cow, 'effects')
        return regen(cow) == null && n == 0 ? true : 'regeneration ' + regen(cow) + ', record ' + n
      }, 'vigour cleared: regeneration gone, Qualia\'s record empty')
      set(cow, VIGOUR, 85)
      run('effect give ' + id(cow) + ' minecraft:regeneration 2 1')
      set(cow, VIGOUR, 0)
      check('potion on top', function () {
        var e = regen(cow), n = held(cow, 'effects')
        if (e == null) return 'no regeneration, record ' + n
        return e.getAmplifier() == 1 && !e.isInfiniteDuration() && n == 1 ? true : 'amplifier ' + e.getAmplifier() + ', infinite ' + e.isInfiniteDuration() + ', record ' + n
      }, 'a stronger potion over Qualia\'s regeneration stays when vigour is cleared, and Qualia keeps its record')
    } catch (err) {
      t.row('setup', 'error', 'threw ' + err)
      finish()
      return
    }

    // ---- items, a tick later ----
    var plainF, plainArmour
    t.after(4, phase(function () {
      check('item', function () {
        var a = attr(zi, DAMAGE), b = attr(zj, DAMAGE)
        return a - b == 6 ? true : 'with edge ' + a + ', plain ' + b
      }, 'a zombie holding an iron sword with edge 100 hits 6 harder than one holding a plain iron sword')
      plainF = attr(zf, DAMAGE)
      Qualia.set(zf.getMainHandItem(), EDGE, 50)
      plainArmour = attr(za, ARMOR) - attr(zb, ARMOR)
      za.setItemSlot(EquipmentSlot.HEAD, ItemStack.EMPTY)
      zb.setItemSlot(EquipmentSlot.HEAD, ItemStack.EMPTY)
      t.after(4, phase(function () {
        var afterEdge = attr(zf, DAMAGE) - plainF
        Qualia.set(zf.getMainHandItem(), TEMPER, 100)
        var helmetsOff = attr(za, ARMOR) - attr(zb, ARMOR)
        check('two pieces', function () {
          return plainArmour == 8 && helmetsOff == 4 ? true : 'both pieces ' + plainArmour + ', chestplates only ' + helmetsOff
        }, 'a helmet and a chestplate with plating 100 give 8 more armour than plain ones (one modifier per slot); helmets off, 4')
        t.after(4, phase(function () {
          var afterTemper = attr(zf, DAMAGE) - plainF
          check('formula, item', function () {
            return afterEdge == 5 && afterTemper == 10 ? true : 'after edge 50 ' + afterEdge + ', after temper 100 ' + afterTemper
          }, 'a golden sword\'s damage is edge x 0.1 + temper x 0.05 of the held stack: +5 once edge 50 is written, +10 once temper 100 is')
          t.after(60, phase(function () {
            check('potion ends', function () {
              var e = regen(cow)
              var rec = held(cow, 'effects')
              if (e != null) return 'regeneration ' + e.getAmplifier() + (e.isInfiniteDuration() ? ', infinite' : ', timed') + ' still on, record ' + rec
              return rec == 0 ? true : 'regeneration gone, record ' + rec
            }, 'once the potion runs out, Qualia\'s hidden regeneration, cleared while hidden, is taken off by itself and the record emptied (B-114, Q4)')
            check('reload', function () {
              var before = [attr(zr, HEALTH), attr(zr, DAMAGE), held(zr, 'modifiers'), attr(zi, DAMAGE)]
              var passed = run('qualia effects reload')
              var after = [attr(zr, HEALTH), attr(zr, DAMAGE), held(zr, 'modifiers'), attr(zi, DAMAGE)]
              var ok = passed > 0 && before[0] == 40 && before[1] == 7 && before[2] == 2 && before.join() == after.join()
              return ok ? true : 'pass over ' + passed + ' entities, before ' + before.join(' ') + ', after ' + after.join(' ')
            }, 'the reload pass leaves a zombie at 40 and 7 with two modifiers, and a held sword\'s bonus counted once')
            finish()
          }))
        }))
      }))
    }))
    }
  },
  cleanup: function (t) { if (t.h10tidy) t.h10tidy() }
}
