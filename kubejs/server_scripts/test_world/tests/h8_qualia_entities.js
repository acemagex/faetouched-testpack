// Qualia 0.4.0: entities as carriers, in a running game (B-101; suite/qualia/docs/testing.md). What needs no game (the
// quale file's entity carrier and on_death, the death copy, the breeding and spawn files, carry inputs, number, pick)
// is Qualia's JUnit tests'; an entity cannot be made in a plain Java test, so every fact about a real entity is here,
// one per row. Command rows read the /qualia or /heddle number through Brigadier, as H3 does; the rest use the Qualia
// object and the game's own calls (breeding, spawning, conversion). The entities sit in the overworld at y 150, held in
// place, and are discarded at the end.
//   set reads back       a value set on an entity reads back (70)
//   saved                the entity's saved data holds Qualia's attachment with its format number
//   default plain        set to the default, the entity carries nothing: no stored value, no attachment in its data
//   quale on subject     qualia:quale focused on an entity subject reads it (70)
//   quale_is on subject  qualia:quale_is focused on an entity subject says yes (2)
//   set_quale on subject qualia:set_quale focused on an entity subject writes it (55)
//   from score           qualia:set_quale_from_score focused on an entity subject: 0.72 gives 72
//   from number          qualia:set_quale_from_number on an entity lands by the shape: 3.79 stores 3.7 (37)
//   from number top      /qualia set ... from_number 12.7 on a 0-to-10 number lands at the top, 10.0 (100)
//   breeding             two silver cows bred by the game's own Animal.spawnChildFromBreeding give their calf silver
//   mutation repeats     the author's mutation example (h8_cow), run by /qualia breed over seeds 1 to 32 twice, gives the
//                        same sequence both times (a breed that ignored its seed would agree by luck about once in 230,000)
//   mutation varies      and over those seeds the chance gives both results
//   spawn rule           an endermite summoned with no data (spawn type command) gets toughness from progress 40: 3.2
//   dispensed spawn      an endermite spawned by EntityType.spawn with type dispenser, the call vanilla's dispenser makes
//                        (DispenseItemBehavior$1 passes MobSpawnType.DISPENSER, read in 1.21.1 by a reviewer), gets
//                        toughness from progress 100: 8.0
//   conversion keeps     a villager with vigour 50 struck by lightning (Villager.thunderHit) becomes a witch with vigour 50
//   conversion rule      and the witch's conversion spawn rule ran after the copy: toughness 5.0
//   dimension            a pig with vigour 30 moved to the nether still has vigour 30
//   computed carry       a carry entry's formula over inputs the script names: 0.6 x ore purity 70 + 0.4 x brine 50 = 62
//   carry by file names  an unnamed list is named by the rule's own inputs selectors: 62 again
//   caller name wins     a name the script gives wins over the rule's binding: 26, not 62
//   pick whole           pick_each over purity 30 and 90 gives 30 or 90, never a blend, and both over 12 runs
//   lines                Qualia.lines on an entity gives the formatter's line ("Vigour: 55%")
//   change event         QualiaEvents.entityChanged hears a write on an entity, with the old and the new value
//   context untouched    QualiaApi.breed and spawned leave the caller's context alone, repeat across fresh contexts of
//                        the same seed, and refuse a context of another level (0.9.0, B-114 H6)
// A player's death and respawn cannot happen on a headless server (no player): the death copy is JUnit's (DeathCopy),
// and H9, the play stop, checks it once by eye. The IDs faetouched:h8_* are test quales, rules and a script rule type,
// held by no registry (reference/dumps/extra-ids.txt; tools/headless-test.json's ignoreIds).
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

// The stand-in for "this player's progress" (a pack script's quantity, as the docs' zombie example): it answers the number
// the test puts in the server's persistent data, so a rule's curve can be checked against a known input.
if (typeof HeddleEvents !== 'undefined') {
  HeddleEvents.registerTypes(function (event) {
    event.quantity('faetouched:h8_progress', function (ctx, settings) {
      var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
      return server == null ? 0 : server.persistentData.getDouble('h8_progress')
    })
  })
}
// The script event: each change heard is written where the test reads it (scripts may load twice; persistent data is one).
if (typeof QualiaEvents !== 'undefined') {
  QualiaEvents.entityChanged(function (e) {
    if (e.quale != 'faetouched:h8_vigour') return
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    if (server != null) server.persistentData.putString('h8_change', e.oldValue + '>' + e.newValue + ':' + e.entity.getStringUuid())
  })
}

TEST_WORLD_TESTS['H8'] = {
  id: 'H8',
  title: 'Qualia 0.4.0: values on entities, the rule types on an entity subject, breeding, spawning and conversion rules, a computed carry entry, pick',
  from: 'systems suite phase 1, segment 7 (B-101)',
  timeout: 30 * 20,
  expect: 2,
  run: function (t) {
    if (typeof Qualia === 'undefined' || typeof Heddle === 'undefined') { t.done('skipped', 'Qualia or Heddle\'s script binding is not loaded'); return }
    var server = t.server
    var dispatcher = server.getCommands().getDispatcher()
    var source = server.createCommandSourceStack().withSuppressedOutput()
    var level = server.overworld()
    var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
    var MobSpawnType = Java.loadClass('net.minecraft.world.entity.MobSpawnType')
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
    var AABB = Java.loadClass('net.minecraft.world.phys.AABB')
    var CompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
    var V = 'faetouched:h8_vigour', C = 'faetouched:h8_coat', T = 'faetouched:h8_toughness', P = 'faetouched:h3_purity'
    var FORMAT_ONE = 'format' + ':1'   // the saved form's format number as the entity's data prints it
    var made = []
    // beside the world spawn (an area search finds no entity in an unloaded chunk). Its chunks stay loaded in the
    // test tier only: the full pack's Ksyxis removes the spawn chunks, so there this needs a player near the spawn.
    var SP = level.getSharedSpawnPos(), X = SP.getX(), Z = SP.getZ()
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
    // an entity made by script and added directly (no spawn event, so no spawn rule), held in place
    function spawn(type, x, z) {
      var e = EntityType[type].create(level)
      e.setPos(X + x + 0.5, 150, Z + z + 0.5)
      e.setNoGravity(true)
      e.setInvulnerable(true)
      if (e.setNoAi) e.setNoAi(true)
      level.addFreshEntity(e)
      made.push(e)
      return e
    }
    function id(e) { return e.getStringUuid() }
    function near(cls, x, z, filter) {
      var list = level.getEntitiesOfClass(Java.loadClass(cls), new AABB(X + x - 3, 147, Z + z - 3, X + x + 4, 154, Z + z + 4))
      for (var i = 0; i < list.size(); i++) if (!filter || filter(list.get(i))) return list.get(i)
      return null
    }
    function saved(e) { return String(e.saveWithoutId(new CompoundTag())) }

    try {
      // ---- values on an entity ----
      var a = spawn('PIG', -16, 4)
      run('qualia set entity ' + id(a) + ' ' + V + ' 70')
      row('set reads back', 'qualia get entity ' + id(a) + ' ' + V, is(70), 'a value set on an entity reads back')
      check('saved', function () {
        var s = saved(a)
        return s.indexOf('qualia:values') >= 0 && s.indexOf(FORMAT_ONE) >= 0 && s.indexOf('h8_vigour') >= 0 ? true : s
      }, 'the entity\'s saved data holds Qualia\'s attachment with its format number')
      var b = spawn('PIG', -13, 4)
      run('qualia set entity ' + id(b) + ' ' + V + ' 30')
      check('default plain', function () {
        var n = run('qualia set entity ' + id(b) + ' ' + V + ' 0')
        var s = saved(b)
        return n == 0 && !Qualia.isStored(b, V) && s.indexOf('qualia:values') < 0 ? true : 'stored count ' + n + ', data ' + s
      }, 'set to the default, the entity carries nothing: no stored value and no attachment in its data')

      // ---- the rule types on an entity subject ----
      row('quale on subject', 'heddle eval quantity subject target entity ' + id(a) + ' {"type":"qualia:quale","quale":"' + V + '","subject":"target"}', is(70), 'qualia:quale focused on an entity subject reads it')
      row('quale_is on subject', 'heddle eval condition subject target entity ' + id(a) + ' {"type":"qualia:quale_is","quale":"' + V + '","at_least":50,"subject":"target"}', is(2), 'qualia:quale_is focused on an entity subject says yes')
      run('heddle eval outcome subject target entity ' + id(a) + ' {"type":"qualia:set_quale","quale":"' + V + '","value":55,"subject":"target"}')
      row('set_quale on subject', 'qualia get entity ' + id(a) + ' ' + V, is(55), 'qualia:set_quale focused on an entity subject writes it')
      run('heddle eval outcome score 0.72 subject target entity ' + id(b) + ' {"type":"qualia:set_quale_from_score","quale":"' + V + '","subject":"target"}')
      row('from score', 'qualia get entity ' + id(b) + ' ' + V, is(72), 'qualia:set_quale_from_score focused on an entity subject: 0.72 gives 72')
      row('from number', 'qualia rule outcome entity ' + id(a) + ' read ' + T + ' {"type":"qualia:set_quale_from_number","quale":"' + T + '","number":3.79}', is(37), 'qualia:set_quale_from_number on an entity: 3.79 rounds down to 3.7')
      row('from number top', 'qualia set entity ' + id(a) + ' ' + T + ' from_number 12.7', is(100), '12.7 on a number from 0 to 10 lands at the top, 10.0')

      // ---- breeding: the game's own call ----
      check('breeding', function () {
        var ma = spawn('COW', -10, 8), mb = spawn('COW', -9, 8)
        run('qualia set entity ' + id(ma) + ' ' + C + ' silver')
        run('qualia set entity ' + id(mb) + ' ' + C + ' silver')
        ma.spawnChildFromBreeding(level, mb)
        var calf = near('net.minecraft.world.entity.animal.Cow', -10, 8, function (e) { return e.isBaby() })
        if (calf == null) return 'no calf was born'
        made.push(calf)
        return Qualia.written(calf, C) == '["silver"]' ? true : 'the calf\'s coat: ' + Qualia.written(calf, C)
      }, 'two silver cows bred by Animal.spawnChildFromBreeding give their calf silver (the breeding rule\'s inherit)')

      // ---- the author's mutation example, by /qualia breed with a seed ----
      var pa = spawn('COW', -4, 14), pb = spawn('COW', -3, 14), calf2 = spawn('COW', -2, 14)
      calf2.setAge(-24000)
      run('qualia set entity ' + id(pa) + ' ' + C + ' silver')
      run('qualia set entity ' + id(pa) + ' ' + V + ' 100')
      run('qualia set entity ' + id(pb) + ' ' + C + ' dusk')
      var moonlit = function (seed) {
        run('qualia set entity ' + id(calf2) + ' ' + C + ' ""')
        run('qualia set entity ' + id(calf2) + ' ' + V + ' 0')
        run('qualia breed ' + id(pa) + ' ' + id(pb) + ' ' + id(calf2) + ' seed ' + seed)
        return (run('qualia get entity ' + id(calf2) + ' ' + C) & 4) != 0
      }
      // Seeds 1 to 32, twice over: the two passes must give the same sequence (a breed that ignored its seed would
      // match only by chance: at a chance of 0.2 each seed agrees with probability 0.2^2 + 0.8^2 = 0.68, and 32 seeds
      // agree by luck about once in 230,000 runs), and both results
      // must appear (a rule that never or always mutates fails).
      var sequence = function () { var out = ''; for (var s = 1; s <= 32; s++) out += moonlit(s) ? 'M' : '.'; return out }
      var pass1 = sequence()
      var pass2 = sequence()
      check('mutation repeats', function () {
        return pass1 == pass2 ? true : 'first pass ' + pass1 + ', second ' + pass2
      }, 'the mutation rule run by /qualia breed with seeds 1 to 32 gives the same sequence twice (' + pass1 + ', M for moonlit)')
      check('mutation varies', function () {
        return pass1.indexOf('M') >= 0 && pass1.indexOf('.') >= 0 ? true : 'only one result over 32 seeds: ' + pass1
      }, 'over seeds 1 to 32 the chance gives both results')

      // ---- spawn rules ----
      server.persistentData.putDouble('h8_progress', 40)
      run('summon minecraft:endermite ' + (X + 0.5) + ' 150 ' + (Z + 20.5))
      var mite = near('net.minecraft.world.entity.monster.Endermite', 0, 20)
      if (mite != null) made.push(mite)
      check('spawn rule', function () {
        if (mite == null) return 'no endermite found'
        return Qualia.read(mite, T) == 3.2 ? true : 'toughness ' + Qualia.read(mite, T)
      }, 'an endermite summoned with no data (spawn type command) gets toughness from progress 40 through the curve: 3.2')
      server.persistentData.putDouble('h8_progress', 100)
      check('dispensed spawn', function () {
        var e = EntityType.ENDERMITE.spawn(level, new BlockPos(X + 6, 150, Z + 20), MobSpawnType.DISPENSER)
        if (e == null) return 'EntityType.spawn gave nothing'
        made.push(e)
        return Qualia.read(e, T) == 8 ? true : 'toughness ' + Qualia.read(e, T)
      }, 'an endermite spawned as a dispenser spawns one (EntityType.spawn, type dispenser) gets toughness from progress 100: 8.0')

      // ---- conversion: a villager struck by lightning becomes a witch ----
      // (Villager.thunderHit does nothing in Peaceful: the difficulty is raised for the call and always put back.)
      var peaceful = String(level.getDifficulty()) == 'PEACEFUL'
      var witch = null
      try {
        if (peaceful) run('difficulty easy')
        var vil = spawn('VILLAGER', 12, 20)
        run('qualia set entity ' + id(vil) + ' ' + V + ' 50')
        var bolt = EntityType.LIGHTNING_BOLT.create(level)
        bolt.setPos(X + 12.5, 150, Z + 20.5)
        vil.thunderHit(level, bolt)
        witch = near('net.minecraft.world.entity.monster.Witch', 12, 20)
        if (witch != null) made.push(witch)
      } catch (err) {
        t.log('the conversion threw ' + err)
      } finally {
        if (peaceful) run('difficulty peaceful')
      }
      check('conversion keeps', function () {
        if (witch == null) return 'no witch: the villager did not convert'
        return Qualia.read(witch, V) == 50 ? true : 'vigour ' + Qualia.read(witch, V)
      }, 'the witch a villager with vigour 50 becomes keeps vigour 50')
      check('conversion rule', function () {
        if (witch == null) return 'no witch'
        return Qualia.read(witch, T) == 5 ? true : 'toughness ' + Qualia.read(witch, T)
      }, 'the witch\'s conversion spawn rule ran after the copy: it read vigour and set toughness 5.0')

      // ---- a dimension change ----
      // The game's own change of dimension (Entity.changeDimension, as a portal does), which makes the entity anew in the
      // other level and hands it back: read it there directly (a selector cannot see an entity in an unloaded chunk).
      check('dimension', function () {
        var d = spawn('PIG', 18, 4)
        run('qualia set entity ' + id(d) + ' ' + V + ' 30')
        var Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
        var Transition = Java.loadClass('net.minecraft.world.level.portal.DimensionTransition')
        var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
        // a ResourceLocation, not Level.NETHER: KubeJS adds a getLevel(ResourceLocation), and a ResourceKey is ambiguous to Rhino
        var nether = server.getLevel(ResourceLocation.parse('minecraft:the_nether'))
        var moved = d.changeDimension(new Transition(nether, new Vec3(0.5, 100, 0.5), Vec3.ZERO, 0, 0, Transition.DO_NOTHING))
        if (moved == null) return 'changeDimension gave nothing'
        made.push(moved)
        var other = String(moved.getLevel().getDimension())
        return other == 'minecraft:the_nether' && Qualia.read(moved, V) == 30 ? true : 'in ' + other + ', vigour ' + Qualia.read(moved, V)
      }, 'a pig moved to the nether by the game\'s own change of dimension keeps vigour 30')

      // ---- carry: a computed entry and pick ----
      check('computed carry', function () {
        var ore = Qualia.set(Item.of('minecraft:raw_iron'), P, 70)
        var water = Fluid.of('minecraft:water', 1000)
        Qualia.set(water, P, 50)
        var ingot = Item.of('minecraft:iron_ingot')
        Qualia.carry('faetouched:h8_alembic', { ore: ore, brine: water }, ingot)
        return Qualia.read(ingot, P) == 62 ? true : 'purity ' + Qualia.read(ingot, P)
      }, 'the formula over the inputs the script names ore and brine gives 0.6 x 70 + 0.4 x 50 = 62')
      check('carry by file names', function () {
        var water = Fluid.of('minecraft:water', 1000)
        Qualia.set(water, P, 50)
        var ingot = Item.of('minecraft:iron_ingot')
        Qualia.carry('faetouched:h8_alembic', [Qualia.set(Item.of('minecraft:raw_iron'), P, 70), water], ingot)
        return Qualia.read(ingot, P) == 62 ? true : 'purity ' + Qualia.read(ingot, P)
      }, 'an unnamed list (the crafting grid\'s, a machine\'s, the made notice\'s route) is named by the rule\'s own inputs: 62 again')
      check('caller name wins', function () {
        // listed first, "extra" is the raw iron the rule's own "ore" selector would bind; the script names another "ore"
        var water = Fluid.of('minecraft:water', 1000)
        Qualia.set(water, P, 50)
        var ingot = Item.of('minecraft:iron_ingot')
        Qualia.carry('faetouched:h8_alembic', { extra: Qualia.set(Item.of('minecraft:raw_iron'), P, 70), ore: Qualia.set(Item.of('minecraft:raw_iron'), P, 10), brine: water }, ingot)
        return Qualia.read(ingot, P) == 26 ? true : 'purity ' + Qualia.read(ingot, P) + ' (62 means the file\'s binding won)'
      }, 'a name the script gives wins over the rule\'s binding: 0.6 x 10 + 0.4 x 50 = 26, not 62')
      check('pick whole', function () {
        var seen = {}
        for (var i = 0; i < 12; i++) {
          var ingot = Item.of('minecraft:iron_ingot')
          Qualia.carry('faetouched:h8_pick', [Qualia.set(Item.of('minecraft:raw_iron'), P, 30), Qualia.set(Item.of('minecraft:raw_iron'), P, 90)], ingot)
          var v = Qualia.read(ingot, P)
          if (v != 30 && v != 90) return 'a blend: ' + v
          seen[v] = true
        }
        return seen[30] && seen[90] ? true : 'only ' + Object.keys(seen).join(', ') + ' in 12 runs'
      }, 'pick_each gives one input\'s value whole (30 or 90, never 60), and both appear over 12 runs')

      // ---- the lines and the change event ----
      check('lines', function () {
        var lines = Qualia.lines(a)
        var text = []
        for (var i = 0; i < lines.size(); i++) text.push(String(lines.get(i).getString()))
        return text.indexOf('Vigour: 55%') >= 0 ? true : text.join(' | ')
      }, 'Qualia.lines on an entity gives the formatter\'s line for its vigour')
      check('change event', function () {
        if (typeof QualiaEvents === 'undefined') return 'no QualiaEvents'
        server.persistentData.putString('h8_change', '')
        run('qualia set entity ' + id(a) + ' ' + V + ' 61')
        var got = String(server.persistentData.getString('h8_change'))
        return got == '55>61:' + id(a) ? true : 'heard "' + got + '"'
      }, 'QualiaEvents.entityChanged hears the write, from 55 to 61')

      // ---- QualiaApi.breed and spawned leave the caller's context alone (0.9.0, B-114 H6) ----
      check('context untouched', function () {
        var QualiaApi = Java.loadClass('dev.acemagex.qualia.api.QualiaApi')
        var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
        var nether = server.getLevel(ResourceLocation.parse('minecraft:the_nether'))
        if (nether == null) return 'no nether level'
        var clean = function (ctx) {
          return ctx.position().isEmpty() && ctx.entity().isEmpty() && ctx.actor().isEmpty() && ctx.subjectNames().isEmpty()
        }
        // 1. After breed and after spawned, the context passed in still has no position, entity, actor or subjects.
        Qualia.clear(calf2, C)
        Qualia.clear(calf2, V)
        var breedCtx = Heddle.context(level).seed(7).build()
        var breedRan = Number(QualiaApi.breed(level, pa, pb, calf2, null, breedCtx))
        if (breedRan < 1) return 'breed ran ' + breedRan
        if (!clean(breedCtx)) return 'breed changed caller context: ' + breedCtx
        server.persistentData.putDouble('h8_progress', 40)
        var mite2 = spawn('ENDERMITE', 2, 20)
        var spawnCtx = Heddle.context(level).seed(7).build()
        var spawnRan = Number(QualiaApi.spawned(level, mite2, 'command', null, spawnCtx))
        if (spawnRan < 1 || Qualia.read(mite2, T) != 3.2) return 'spawned ran ' + spawnRan + ', toughness ' + Qualia.read(mite2, T)
        if (!clean(spawnCtx)) return 'spawned changed caller context: ' + spawnCtx
        // 2. Repeatability: two fresh contexts made from the same seed give the same draws (never reusing one context).
        var pass = function () {
          var out = ''
          var s, c
          for (s = 1; s <= 32; s++) {
            Qualia.clear(calf2, C)
            Qualia.clear(calf2, V)
            c = Heddle.context(level).seed(s).build()
            QualiaApi.breed(level, pa, pb, calf2, null, c)
            out += (Qualia.test(calf2, C, 'has', 'silver') ? 'S' : 'D') + (Qualia.test(calf2, C, 'has', 'moonlit') ? 'M' : '.') + (Qualia.read(calf2, V) == 100 ? '1' : '0')
          }
          return out
        }
        var p1 = pass(), p2 = pass()
        if (p1 != p2) return 'seeded breed differed: ' + p1 + ' vs ' + p2
        if (p1.indexOf('M') < 0 || p1.indexOf('.') < 0) return 'seeded breed did not vary over 32 seeds: ' + p1
        // 3. A context of another level is refused by both breed and spawned, with or without matching rules.
        var wrongCtx = Heddle.context(nether).seed(7).build()
        var breedErr = 'accepted', spawnErr = 'accepted', noBreedErr = 'accepted', noSpawnErr = 'accepted'
        try { QualiaApi.breed(level, pa, pb, calf2, null, wrongCtx) } catch (err) { breedErr = String(err) }
        try { QualiaApi.spawned(level, mite2, 'command', null, wrongCtx) } catch (err) { spawnErr = String(err) }
        try { QualiaApi.breed(level, a, b, a, null, wrongCtx) } catch (err) { noBreedErr = String(err) }
        try { QualiaApi.spawned(level, a, 'command', null, wrongCtx) } catch (err) { noSpawnErr = String(err) }
        if (breedErr.indexOf('IllegalArgumentException') < 0) return 'breed did not refuse other level: ' + breedErr
        if (spawnErr.indexOf('IllegalArgumentException') < 0) return 'spawned did not refuse other level: ' + spawnErr
        if (noBreedErr.indexOf('IllegalArgumentException') < 0) return 'breed (no matching rule) did not refuse other level: ' + noBreedErr
        if (noSpawnErr.indexOf('IllegalArgumentException') < 0) return 'spawned (no matching rule) did not refuse other level: ' + noSpawnErr
        return true
      }, 'QualiaApi.breed and spawned leave the caller\'s context untouched, repeat across two fresh contexts of the same seed, and refuse a context of another level')
    } finally {
      made.forEach(function (e) { try { e.discard() } catch (err) { } })
      server.persistentData.remove('h8_progress')   // so a later endermite in this world reads progress 0 (toughness 0: none stored)
    }
    t.fromRows('Qualia 0.4.0 on entities')
  }
}
