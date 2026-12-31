// A Sheerie in the glass jar of Supplementaries, on a server (startup_scripts/faetouched_sheerie.js, data/faetouched/catchable_mobs_properties).
//   dark      one that does not shine can't be caught, with either click
//   walk      it winks out for one who walks right up to it
//   creep     another hangs still for one who comes up crouching, and shines all the while
//   caught    one that shines is: it is gone from the world, and the jar is full
//   lamp      a jar with one in it that is put down gives light
//   out       let out it is the same one, belongs to no building any more, and its mind runs
//   once      it is there once, the jar is empty, and a second try lets out no other
//   control   with a second one put down beside it, the count of "once" says two
// A stone floor at y 150 in the End, where it is always dark. About a minute. Needs -Dcantrip.standin=true for the player.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS
var TEST_WORLD_RESTORES = typeof TEST_WORLD_RESTORES == 'undefined' ? {} : TEST_WORLD_RESTORES
var TW_M15_KEY = 'tw_m15_sheerie_jar'
var TW_M15_AREA = '4992 0 5023 31'
TEST_WORLD_RESTORES[TW_M15_KEY] = ['execute in minecraft:the_end run kill @e[type=faetouched:sheerie]', 'execute in minecraft:the_end run forceload remove ' + TW_M15_AREA]

TEST_WORLD_TESTS['M15'] = {
  id: 'M15',
  title: 'A Sheerie is caught in a jar and let out again',
  from: 'Faetouched (knowledge/world/creatures/sheerie.md)',
  where: 'overworld',
  timeout: 20 * 60 * 3,
  expect: 40,
  run: function (t) {
    if (!Platform.isLoaded('entityjs') || !Platform.isLoaded('supplementaries') || global.leshyMind() == null) { t.done('skipped', 'EntityJS, Supplementaries or Instinct is not installed'); return }
    var StandIn, testRun = false
    try {
      StandIn = Java.loadClass('dev.acemagex.cantrip.test.StandIn')
      testRun = Java.loadClass('java.lang.Boolean').getBoolean('cantrip.standin')
    } catch (err) { testRun = false }
    if (!testRun) { t.done('skipped', 'no stand-in player: the server runs without Cantrip or -Dcantrip.standin=true'); return }
    var END = 'minecraft:the_end', server = t.server, level = twLevel(server, END), Mind = global.leshyMind()
    var Hand = Java.loadClass('net.minecraft.world.InteractionHand'), Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
    var Hit = Java.loadClass('net.minecraft.world.phys.BlockHitResult'), Use = Java.loadClass('net.minecraft.world.item.context.UseOnContext')
    var Direction = Java.loadClass('net.minecraft.core.Direction')
    var X = 5007, Z = 15, me = null, mob = null, id = '', over = false, data = {}

    function cmd(c) { return twCmd(server, END, c) }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return false }
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
      return got === true
    }
    function all() { return sheeriesRound(level, X, Z, 40) }
    function held() { return me.player.getMainHandItem() }
    function full(stack) { return stack.getItem().isFull(stack) === true }
    function hold(stack) { me.player.setItemInHand(Hand.MAIN_HAND, stack) }
    // A right click with what is held, on the top of the floor there.
    function use(x, z) { return String(held().useOn(new Use(level, me.player, Hand.MAIN_HAND, held(), new Hit(new Vec3(x + 0.5, 151, z + 0.5), Direction.UP, t.pos(x, 150, z), false)))) }
    function finish() {
      over = true
      if (me != null) try { me.leave() } catch (err) { t.log('leave: ' + err) }
      all().forEach(function (m) { m.discard() })
      cmd('fill ' + (X - 12) + ' 150 ' + (Z - 12) + ' ' + (X + 12) + ' 152 ' + (Z + 12) + ' minecraft:air')
      cmd('forceload remove ' + TW_M15_AREA)
      server.persistentData.remove(TW_M15_KEY)
      t.data(data)
      t.fromRows('one is caught, and let out once')
    }
    // Looks every tick until done says so or the time is up, then goes on. A fault ends the test, not the server.
    function watch(ticks, done, then) {
      var n = 0
      t.poll(1, function () {
        n++
        var there
        try { there = done(n) } catch (err) { t.row('watching', 'error', 'threw ' + err); finish(); return true }
        if (!there && n < ticks) return false
        try { then(there === true, n) } catch (err) { t.row('after watching', 'error', 'threw ' + err); finish() }
        return true
      })
    }

    server.persistentData.putBoolean(TW_M15_KEY, true)
    cmd('forceload add ' + TW_M15_AREA)
    watch(1200, function () { return level.isPositionEntityTicking(t.pos(X, 151, Z)) && level.isPositionEntityTicking(t.pos(X + 10, 151, Z)) }, function (ready) {
      if (!ready) { t.row('setup', 'error', 'the chunks did not load'); finish(); return }
      all().forEach(function (m) { m.discard() }) // what a run cut off left behind
      cmd('fill ' + (X - 12) + ' 150 ' + (Z - 12) + ' ' + (X + 12) + ' 150 ' + (Z + 12) + ' minecraft:stone')
      me = StandIn.join(level, 'm15_player', X + 10.5, 151, Z + 0.5)
      hold(twStack('supplementaries:jar', 1))
      t.poll(1, function () {
        if (over) return true
        try { me.tick() } catch (err) { t.log('a tick of the stand-in: ' + err) }
        return false
      })
      mob = level.createEntity('faetouched:sheerie')
      mob.setPosition(X + 0.5, 153, Z + 0.5)
      mob.persistentData.putString('sheerie_of', '1 2 3')
      level.addFreshEntity(mob)
      Mind.tell(mob, 'belongs', true)
      id = String(mob.getStringUuid())
      check('dark', function () {
        var glow = Number(global.sheerieGlow(mob))
        me.player.attack(mob)
        me.player.interactOn(mob, Hand.MAIN_HAND)
        return glow == 0 && all().length == 1 && !full(held()) ? true : 'it shines at ' + glow + ', ' + all().length + ' there, the jar full: ' + full(held())
      }, 'one that has not come out yet stays where it is')
      watch(600, function () { return global.sheerieGlow(mob) > 0 }, walk)
    })

    // The player beside it, as far off as is said, on the side to the east.
    function beside(off) { me.player.teleportTo(Number(mob.getX()) + off, Math.max(151, Number(mob.getY()) - 1), Number(mob.getZ())) }

    function walk(shines, n) {
      data.shines = n
      if (!shines) { check('walk', function () { return 'it never shone, its state is ' + Mind.state(mob) }, 'it comes out in the dark'); finish(); return }
      watch(30, function () { return false }, function () {
        watch(20, function () { beside(1.8); return String(Mind.state(mob)) == 'wink' }, function (there, k) {
          check('walk', function () { return there ? true : 'its state is ' + Mind.state(mob) }, 'it winks out ' + k + ' ticks after somebody walked right up to it')
          mob.discard()
          me.player.teleportTo(X + 10.5, 151, Z + 0.5)
          mob = level.createEntity('faetouched:sheerie')
          mob.setPosition(X + 0.5, 153, Z + 0.5)
          mob.persistentData.putString('sheerie_of', '1 2 3')
          level.addFreshEntity(mob)
          Mind.tell(mob, 'belongs', true)
          id = String(mob.getStringUuid())
          watch(600, function () { return global.sheerieGlow(mob) > 0 }, creep)
        })
      })
    }

    // From five blocks off to one, at the pace of one who crouches.
    function creep(shines) {
      var dark = 0, states = [], off = 5
      me.player.setShiftKeyDown(true)
      watch(30, function () { return false }, function () {
        watch(120, function () {
          off = Math.max(1, off - 0.065)
          beside(off)
          var s = String(Mind.state(mob))
          if (states[states.length - 1] != s) states.push(s)
          if (global.sheerieGlow(mob) <= 0) dark++
          return false
        }, function () {
          data.creep = { dark: dark, states: states.join(' '), crouches: me.player.isCrouching() }
          check('creep', function () {
            return shines && dark == 0 && data.creep.crouches === true && states[states.length - 1] == 'still' ? true : JSON.stringify(data.creep)
          }, 'it hangs still and shines for one who comes up crouching')
          caught(global.sheerieGlow(mob) > 0)
        })
      })
    }

    function caught(shines) {
      var good = check('caught', function () {
        if (!shines) return 'it does not shine, its state is ' + Mind.state(mob)
        me.player.attack(mob)
        return all().length == 0 && full(held()) ? true : all().length + ' there, the jar full: ' + full(held())
      }, 'one that shines is in the jar, and gone from the world')
      me.player.setShiftKeyDown(false)
      if (!good) { finish(); return }
      me.player.teleportTo(X + 10.5, 151, Z + 0.5)
      var jar = held().copy()
      me.player.setShiftKeyDown(true)
      var did = use(X + 5, Z)
      me.player.setShiftKeyDown(false)
      // the jar reads what light its creature gives in its own first tick, not when it is put down
      watch(5, function () { return false }, function () { lamp(did, jar) })
    }

    function lamp(did, jar) {
      check('lamp', function () {
        var light = Number(level.getBlockState(t.pos(X + 5, 151, Z)).getLightEmission(level, t.pos(X + 5, 151, Z)))
        return light == 12 && all().length == 0 ? true : did + ', light ' + light + ', ' + all().length + ' there'
      }, 'put down, the jar gives light')
      cmd('setblock ' + (X + 5) + ' 151 ' + Z + ' minecraft:air')
      hold(jar)
      data.used = use(X - 5, Z)
      watch(10, function () { return false }, out)
    }

    function out() {
      var there = all(), one = there[0]
      check('out', function () {
        if (one == null) return 'nobody there, the jar said ' + data.used
        var of = one.persistentData.contains('sheerie_of'), told = one.persistentData.contains('sheerie_carried'), off = Math.abs(Number(one.getX()) - (X - 4.5))
        data.out = { id: String(one.getStringUuid()) == id, of: of, told: told, off: off, state: String(Mind.state(one)) }
        return data.out.id && !of && !told && off < 4 && data.out.state != '' && data.out.state != 'null' ? true : JSON.stringify(data.out)
      }, 'let out it is the same one, belongs to no building, and its state is ' + (one == null ? '?' : Mind.state(one)))
      check('once', function () {
        var empty = !full(held()), again = empty ? use(X - 5, Z + 3) : '-'
        return there.length == 1 && all().length == 1 && empty ? true : there.length + ' there, then ' + all().length + ', the jar empty: ' + empty + ', ' + again
      }, 'it is there once, and the jar is empty')
      check('control', function () {
        var second = level.createEntity('faetouched:sheerie')
        second.setPosition(X + 0.5, 153, Z + 0.5)
        level.addFreshEntity(second)
        return all().length == 2 ? true : String(all().length)
      }, 'with another beside it the count says two')
      finish()
    }
  }
}
