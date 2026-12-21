// EntityJS smoke test (B-046), startup side. Moved from prototypes/custom-mobs/smoke-test/ into the pack
// (B-073, the author's go-ahead, 2026-11-26) as the working reference for EntityJS mobs. Neither mob spawns
// naturally: /summon or the spawn egg only. Needs Alex's Mobs; registers nothing without it (lighter test packs).
// Registers two entity types:
//   kubejs:smoke_flyer   a script mob (entityjs:mob) that flies with Alex's Mobs' FlightMoveController
//                        and DirectPathNavigator, has a tail hitbox and a triggerable "telegraph" clip.
//   kubejs:raccoon_copy  a createCustom copy of Alex's Mobs' raccoon, drawn with the raccoon's own renderer,
//                        with breeding overridden so it breeds copies, not raccoons.
// Goals are added in server_scripts/smoke_goals.js. Every step logs with the "[smoke]" prefix.

var SMOKE_AM = 'com.github.alexthe666.alexsmobs.entity'
var smokeLastSeen = {} // client side: last synced value logged per flyer

StartupEvents.registry('entity_type', event => {
  if (!Platform.isLoaded('alexsmobs')) {
    console.info('[smoke] Alex\'s Mobs not loaded: smoke test mobs not registered')
    return
  }
  // ---- The test flyer ------------------------------------------------------
  let flyer = event.create('smoke_flyer', 'entityjs:mob')
  flyer.mobCategory('creature')
  flyer.sized(0.8, 0.6)
  flyer.setSummonable(true)
  flyer.saves(true)
  flyer.isPersistenceRequired(true)
  flyer.clientTrackingRange(8)
  // Model, texture and animations come from the default paths:
  // kubejs:geo/entity/smoke_flyer.geo.json, kubejs:textures/entity/smoke_flyer.png,
  // kubejs:animations/entity/smoke_flyer.animation.json (placeholders, see the README).

  // H11's (B-102, Qualia 0.6.0's play stop, rows 9 and 15; comes out with H11 before a release): the texture by a quale,
  // read through the read-only Qualia startup scripts get. A flyer with mode colourise (row 15) is drawn with its own
  // texture colourised in #3A7BD5 by Qualia.recoloured (its texture unchanged where it cannot be made); one with coat
  // silver (row 9) with vanilla's iron block texture (stretched over the 64 x 64 UV map: plainly different, no new art);
  // any other, or no Qualia 0.6.0, its own. EntityJS 1.5.2 parses a returned string as the texture's full path
  // (BaseLivingEntityBuilder.textureResource).
  flyer.textureResource(entity => {
    let own = 'kubejs:textures/entity/smoke_flyer.png'
    if (typeof Qualia === 'undefined') return own
    if (Qualia.test(entity, 'faetouched:h11_mode', 'has', 'colourise')) return Qualia.recoloured(own, 'colourise', '#3A7BD5')
    if (Qualia.test(entity, 'faetouched:h11_coat', 'has', 'silver')) return 'minecraft:textures/block/iron_block.png'
    return own
  })

  // Borrowed movement: Alex's Mobs' flight controller and direct navigator.
  flyer.setMoveControl(entity => {
    let FlightMoveController = Java.loadClass(SMOKE_AM + '.ai.FlightMoveController')
    console.info('[smoke] flyer: FlightMoveController attached')
    return new FlightMoveController(entity, 0.7, false)
  })
  flyer.createNavigation(context => {
    let DirectPathNavigator = Java.loadClass(SMOKE_AM + '.ai.DirectPathNavigator')
    console.info('[smoke] flyer: DirectPathNavigator attached')
    return new DirectPathNavigator(context.entity, context.level)
  })
  flyer.onAddedToWorld(entity => {
    entity.setNoGravity(true)
  })

  // Tail hitbox: passes damage on to the body at half strength.
  flyer.addPartEntity('tail', 0.5, 0.4, part => {
    part.isPickable(true)
    part.onPartHurt(context => {
      const { entity, source, amount } = context
      console.info('[smoke] tail hit for ' + amount + ', passing ' + (amount * 0.5) + ' to the body')
      entity.attack(source, amount * 0.5)
    })
  })
  flyer.aiStep(entity => {
    // Keep the tail one block behind the body, along its facing.
    let yaw = entity.getYaw() * Math.PI / 180
    entity.tickPart('tail', Math.sin(yaw) * 1.0, 0.1, -Math.cos(yaw) * 1.0)
    // Client side: log when the synced value "telegraphing" changes, to show it reached this client.
    if (entity.level.isClientSide()) {
      let v = String(entity.getSyncedData('telegraphing'))
      let k = String(entity.getStringUuid())
      if (smokeLastSeen[k] !== v) {
        smokeLastSeen[k] = v
        console.info('[smoke] client sees telegraphing=' + v + ' on ' + k)
      }
    }
  })

  // Animation: idle loop, plus a "telegraph" clip a goal triggers.
  flyer.addAnimationController('main', 3, e => {
    e.addTriggerableAnimation('telegraph', 'telegraph', 'play_once')
    e.thenLoop('idle')
    return true
  })

  // ---- The raccoon copy ----------------------------------------------------
  let racc = event.createCustom('raccoon_copy', SMOKE_AM + '.EntityRaccoon', modify => {})
  racc.mobCategory('creature')
  racc.sized(0.8, 0.9)
  racc.clientTrackingRange(10)
  // A copy keeps the original's getBreedOffspring, which makes a real raccoon.
  // This override also makes EntityJS build a runtime subclass, which gets past the raccoon's
  // protected constructor.
  racc.override('getBreedOffspring(net.minecraft.server.level.ServerLevel,net.minecraft.world.entity.AgeableMob)', context => {
    let level = context.arg0
    // In scripts getType() is KubeJS's ID string; the vanilla EntityType is getEntityType().
    let baby = context.entity.getEntityType().create(level)
    console.info('[smoke] raccoon_copy bred: ' + (baby == null ? 'null' : baby.getEntityType()))
    return baby
  })
  if (Platform.isClientEnvironment()) {
    // Reuse Alex's own raccoon renderer class: the copy is a subclass of EntityRaccoon, so its casts pass.
    // Not setRendererFromType('alexsmobs:raccoon'): Alex's Mobs registers its renderers in client setup,
    // after this registry event, so EntityJS's check finds none and falls back to a GeckoLib model we don't ship.
    racc.setRendererClass('com.github.alexthe666.alexsmobs.client.render.RenderRaccoon')
  }
})

console.info('[smoke] startup script loaded' + (Platform.isLoaded('alexsmobs') ? '' : ' (Alex\'s Mobs missing: nothing will register)'))
