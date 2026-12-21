// EntityJS smoke test (B-046), goals for kubejs:smoke_flyer. In the pack since B-073 (2026-11-26); does nothing
// without Alex's Mobs, like startup_scripts/smoke_entities.js.
//
// The key check: a goal built in script with MOVE and LOOK flags must stop the wander goal while it runs.
//   telegraph (priority 1, MOVE+LOOK, script-built CustomGoal): a player within 10 blocks makes the mob
//     stop, face them, play the "telegraph" clip and set the synced value "telegraphing" for 30 ticks,
//     then fire Alex's Mobs' mosquito spit at them. Cooldown 100 ticks.
//   flee light (priority 2, borrowed): Alex's Mobs' AnimalAIFleeLight.
//   wander (priority 3, MOVE, script-built CustomGoal): flies to a random nearby point.
// A pass: "[smoke] overlap ticks so far: 0" after each telegraph and no "FLAGS FAILED". When the mob was
// wandering, "[smoke] wander interrupted" comes just before "[smoke] telegraph start" (vanilla stops the
// displaced goal before starting the new one). A wander that runs out its 60 ticks logs "wander finished".
// If the flags don't work, "[smoke] FLAGS FAILED" is logged the first time wander ticks during a telegraph.

var SmokeOn = Platform.isLoaded('alexsmobs')
var SmokeGoal = SmokeOn ? Java.loadClass('net.liopyu.entityjs.util.ai.CustomGoal') : null
var SmokeFlag = SmokeOn ? Java.loadClass('net.minecraft.world.entity.ai.goal.Goal$Flag') : null
var SmokeFleeLight = SmokeOn ? Java.loadClass('com.github.alexthe666.alexsmobs.entity.ai.AnimalAIFleeLight') : null
var SmokeSpit = SmokeOn ? Java.loadClass('com.github.alexthe666.alexsmobs.entity.EntityMosquitoSpit') : null

// Per-mob state, keyed by UUID string. Lost on reload, which is fine for a smoke test.
var smokeState = {}
function smokeOf(mob) {
  let k = String(mob.getStringUuid())
  if (!smokeState[k]) smokeState[k] = { telegraphUntil: 0, cooldownUntil: 0, wanderUntil: 0, target: null, overlap: 0, warned: false }
  return smokeState[k]
}
// KubeJS hides Entity.level() (use the level property) and renames Level.getGameTime().
function smokeNow(mob) { return Number(mob.level.getLevelData().getGameTime()) }

// Give a goal its flags by adding to the live EnumSet its getFlags() returns (Goal.flags, created empty).
// Not EnumSet.of(a, b): ambiguous to Rhino (three overloads match; in game 2026-11-23). Not
// EnumSet.noneOf(flag.getDeclaringClass()): a Class returned by a Java method arrives wrapped, and KubeJS's classOf
// reads anything but a raw Class or a Java.loadClass result as a class name (in game 2026-11-23). noneOf(SmokeFlag)
// would work; setFlags(list) and EnumSet.copyOf(list) fail ("Cannot convert ... to java.util.EnumSet").
function smokeFlags(goal, flags) {
  let set = goal.getFlags()
  flags.forEach(fl => set.add(fl))
}

function smokeNearestPlayer(mob) {
  let p = mob.level.getNearestPlayer(mob, 10)
  return (p != null && !p.isSpectator() && !p.isCreative()) ? p : null
}

// A throw in a goal callback reaches the entity tick and crashes the game ("Ticking entity";
// removeErroringEntities is false here). Log each callback's first error instead. A JS catch takes
// Rhino errors and exceptions from called Java methods, not a raw exception thrown while a KubeJS
// type wrapper converts an argument (none of these calls use one).
var smokeErrors = {}
function smokeGuard(label, fn) {
  return m => {
    try { return fn(m) } catch (err) {
      if (!smokeErrors[label]) { smokeErrors[label] = true; console.error('[smoke] ' + label + ' threw: ' + err) }
      return false
    }
  }
}
function smokeGoal(name, mob, canUse, canContinue, interruptable, start, stop, everyTick, tick) {
  return new SmokeGoal(name, mob, smokeGuard(name + ' canUse', canUse), smokeGuard(name + ' canContinueToUse', canContinue),
    interruptable, smokeGuard(name + ' start', start), smokeGuard(name + ' stop', stop), everyTick, smokeGuard(name + ' tick', tick))
}

// The whole handler is one statement under this if: without Alex's Mobs the flyer isn't registered.
if (SmokeOn) EntityJSEvents.addGoalSelectors('kubejs:smoke_flyer', e => {
  // ---- telegraph: the flagged script goal ----
  e.arbitraryGoal(1, mob => {
    let g = smokeGoal(
      'smoke_telegraph',
      mob,
      m => {
        let s = smokeOf(m)
        if (smokeNow(m) < s.cooldownUntil) return false
        s.target = smokeNearestPlayer(m)
        return s.target != null
      },
      m => smokeNow(m) < smokeOf(m).telegraphUntil,
      false, // not interruptable
      m => {
        let s = smokeOf(m)
        s.telegraphUntil = smokeNow(m) + 30
        m.getNavigation().stop()
        m.triggerAnimation('main', 'telegraph')
        m.setSyncedData('telegraphing', true)
        console.info('[smoke] telegraph start, flags=' + g.getFlags())
      },
      m => {
        let s = smokeOf(m)
        s.cooldownUntil = smokeNow(m) + 100
        s.telegraphUntil = 0
        m.setSyncedData('telegraphing', false)
        let t = s.target
        if (t != null && t.isAlive()) {
          let spit = new SmokeSpit(m.level, m, false)
          let dx = t.getX() - m.getX(), dy = t.getEyeY() - m.getEyeY(), dz = t.getZ() - m.getZ()
          spit.shoot(dx, dy, dz, 1.2, 2.0)
          m.level.addFreshEntity(spit)
          console.info('[smoke] telegraph end, spit fired at ' + t.getName().getString())
        } else {
          console.info('[smoke] telegraph end, no target')
        }
        console.info('[smoke] overlap ticks so far: ' + s.overlap)
      },
      true, // update every tick
      m => {
        let s = smokeOf(m)
        // Not setLookAt(target, 30, 30): Rhino rates a Java object as convertible to double, so it ties with
        // setLookAt(double, double, double) and throws "ambiguous". This is what the entity form does for a
        // living target, and no other overload takes five arguments.
        if (s.target != null) m.getLookControl().setLookAt(s.target.getX(), s.target.getEyeY(), s.target.getZ(), 30, 30)
        // Hold position: point the move control at where the mob already is.
        m.getMoveControl().setWantedPosition(m.getX(), m.getY(), m.getZ(), 0.0)
      }
    )
    smokeFlags(g, [SmokeFlag.MOVE, SmokeFlag.LOOK])
    return g
  })

  // ---- flee light: borrowed from Alex's Mobs, wrapped so it shows when it runs ----
  // The wrapper passes every call through to the real AnimalAIFleeLight and adds angry-villager puffs every
  // 4 ticks while it runs, so the author can see it in game. Particles go through the server's /particle
  // command (string arguments only, no overloads to tie).
  e.arbitraryGoal(2, mob => {
    let inner = new SmokeFleeLight(mob, 1.0)
    console.info('[smoke] AnimalAIFleeLight built, wrapped')
    let g = smokeGoal(
      'smoke_flee_light',
      mob,
      m => inner.canUse(),
      m => inner.canContinueToUse(),
      true,
      m => { inner.start(); console.info('[smoke] fleeing light start') },
      m => { inner.stop(); console.info('[smoke] fleeing light stop') },
      true,
      m => {
        inner.tick()
        if (smokeNow(m) % 4 == 0) {
          let cmd = 'execute in ' + m.level.getDimension() + ' run particle minecraft:angry_villager ' +
            m.getX().toFixed(2) + ' ' + (m.getY() + 0.8).toFixed(2) + ' ' + m.getZ().toFixed(2) + ' 0.3 0.3 0.3 0 2'
          m.getServer().runCommandSilent(cmd)
        }
      }
    )
    smokeFlags(g, [SmokeFlag.MOVE]) // AnimalAIFleeLight's own flag
    return g
  })

  // ---- wander: a flagged script goal at lower priority ----
  e.arbitraryGoal(3, mob => {
    let g = smokeGoal(
      'smoke_wander',
      mob,
      m => m.getRandom().nextInt(20) == 0,
      m => smokeNow(m) < smokeOf(m).wanderUntil,
      true, // interruptable: the telegraph should take over
      m => {
        let s = smokeOf(m)
        s.wanderUntil = smokeNow(m) + 60
        let r = m.getRandom()
        let y = m.getY() + r.nextInt(5) - 2
        s.wanderTo = [m.getX() + r.nextInt(17) - 8, y, m.getZ() + r.nextInt(17) - 8]
      },
      m => {
        let s = smokeOf(m)
        console.info(smokeNow(m) < s.wanderUntil ? '[smoke] wander interrupted' : '[smoke] wander finished')
        s.wanderUntil = 0
      },
      true,
      m => {
        let s = smokeOf(m)
        if (smokeNow(m) < s.telegraphUntil) {
          s.overlap++
          if (!s.warned) { s.warned = true; console.warn('[smoke] FLAGS FAILED: wander ticked during a telegraph') }
        }
        let w = s.wanderTo
        if (w) m.getMoveControl().setWantedPosition(w[0], w[1], w[2], 1.0)
      }
    )
    smokeFlags(g, [SmokeFlag.MOVE])
    return g
  })

  console.info('[smoke] goals added to kubejs:smoke_flyer')
})
