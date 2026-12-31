// The hound (issue 45): what hunts beside the Leshy (knowledge/world/creatures/hunting-together.md). Its name, model, clips, texture and
// numbers are placeholders, and its place in the lore is the author's to choose. Here is its body; what it does is its tree's
// (data/faetouched/instinct/hound.tree.json, played by Instinct). It never spawns by itself: /leshy hounds or /summon.
//
// EntityJS finds its files at its default paths under assets/faetouched/: geo/entity/hound.geo.json, animations/entity/hound.animation.json
// and textures/entity/hound.png.

var HOUND_WALKS = 0.015 // blocks a tick above which its legs move
var HOUND_RUNS = 0.2    // and above which it runs, between the paces of data/faetouched/instinct/hound.body.json
var houndSpeeds = {}    // on the player's computer, by UUID: how fast it goes, smoothed, and at which tick that was

StartupEvents.registry('entity_type', event => {
  let hound = event.create('faetouched:hound', 'entityjs:mob')
  hound.mobCategory('creature')
  hound.sized(0.8, 0.95)
  hound.noEggItem()
  hound.isPersistenceRequired(true)
  hound.clientTrackingRange(8)
  hound.canJump(false) // it walks up a whole block
  // Its head is under in one block of water, and its tree knows no swimming yet, so it breathes there: by the game's tag
  // data/minecraft/tags/entity_type/can_breathe_under_water.json, since EntityJS never reads canBreatheUnderwater of a new creature.
  hound.attributes(a => {
    a.add('minecraft:generic.movement_speed', 0.3) // its tree sets each pace
    a.add('minecraft:generic.step_height', 1.0)
    a.add('minecraft:generic.follow_range', 48.0)
    a.add('minecraft:generic.max_health', 20.0)
  })
  hound.tick(entity => { entity.setBodyYaw(entity.getYaw()) })

  // the clip its state plays, else its legs by how fast it really goes
  hound.addAnimationController('main', 2, e => {
    let mob = e.entity, id = String(mob.getStringUuid()), mind = global.leshyMind(), told = mind == null ? '' : String(mind.clip(mob))
    if (told != '') {
      e.thenPlayAndHold('animation.hound.' + told.split(' ')[2])
      return true
    }
    let seen = houndSpeeds[id], tick = Number(mob.tickCount)
    if (seen == null) {
      if (Object.keys(houndSpeeds).length > 200) houndSpeeds = {}
      seen = houndSpeeds[id] = { speed: 0, tick: tick }
    }
    if (seen.tick != tick) {
      let dx = Number(mob.getX()) - Number(mob.xo), dz = Number(mob.getZ()) - Number(mob.zo)
      seen.tick = tick
      seen.speed += (Math.min(1, Math.sqrt(dx * dx + dz * dz)) - seen.speed) * 0.4
    }
    e.thenLoop('animation.hound.' + (seen.speed < HOUND_WALKS ? 'idle' : seen.speed < HOUND_RUNS ? 'walk' : 'run'))
    return true
  })

  if (Platform.isClientEnvironment()) {
    hound.scaleModelForRender(context => { context.renderer.shadowRadius = 0.5 })
  }
})
