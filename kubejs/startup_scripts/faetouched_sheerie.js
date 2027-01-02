// The Sheerie: a small light over the bog by night, that now and then leads a traveller (knowledge/world/creatures/sheerie.md). Its
// model, clips, colours and sounds are placeholders, and the author's to make. Here is its body; what it does is its tree's
// (data/faetouched/instinct/sheerie.tree.json, played by Instinct 0.34.0 or later). Where it comes by
// itself: server_scripts/faetouched_sheerie_appears.js.
//
// What one sees of it is an effect of Photon's that Heddle plays on it: assets/faetouched/heddle_effects/sheerie.spellfx, made for
// changing in Gobo, the spell editor. The effect's gem is the orb's colour and its wood the core's. How brightly it shines is its state's
// (Instinct's glow): at 0 there is no orb. The model under assets/faetouched/ is empty, and its clips only keep the time.

var SHEERIE_COLOURS = { gold: 0xFFC45A, green: 0x86F28C, blue: 0x6DBEFF, violet: 0xB98CFF }
var SHEERIE_NAMES = Object.keys(SHEERIE_COLOURS)
var SHEERIE_ORB = 'faetouched:sheerie/linger'
var SHEERIE_SEEN = 64 // blocks from the player within which it has its orb
var SHEERIE_SOUNDS = { bob: 'minecraft:block.amethyst_block.chime', wink: 'minecraft:block.candle.extinguish' } // by the clip
var SheerieFile = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/sheerie.json')))
var sheerieHeard = {} // on the player's computer, by UUID: the number of the clip whose sound was played last
var sheerieOrbs = {} // on the player's computer, by UUID: the effect that plays on it, and how brightly it was begun
var sheerieJars = {} // on the player's computer, by block: the effect in a jar that stands there, and when the jar was last heard of
var SHEERIE_JAR = { glow: 12, scale: 0.6, up: 0.35 } // how brightly it shines in a jar, how large it is, and how high over the bottom
var SheerieFx = null // the client's classes, loaded with the first orb: a server does not have them
var SheerieRenderType = null // the client's too

// Its colour hangs on its ID, so every player sees the same one and nothing is saved.
global.sheerieColour = mob => {
  let id = String(mob.getStringUuid()), sum = 0
  for (let i = 0; i < id.length; i++) sum = (sum * 31 + id.charCodeAt(i)) % 9973
  return SHEERIE_NAMES[sum % SHEERIE_NAMES.length]
}

// How brightly it shines, 0 to 15. Without Instinct, or with one from before 0.34.0, it just shines.
global.sheerieGlow = mob => {
  let mind = global.leshyMind()
  if (mind == null) return 7
  try { return Number(mind.glow(mob)) } catch (err) { return 7 }
}

// A colour moved towards white, and darkened: light that is added to the picture is dimmer the darker its colour.
global.sheerieShade = (colour, white, by) => {
  let out = 0xFF, part = 0
  for (let shift = 16; shift >= 0; shift -= 8) {
    part = (colour >> shift) & 0xFF
    out = (out << 8) | Math.round((part + (255 - part) * white) * by)
  }
  return out
}

global.sheerieFx = () => {
  if (SheerieFx == null) {
    SheerieFx = {
      client: Java.loadClass('dev.acemagex.heddle.api.client.HeddleClientApi'),
      call: Java.loadClass('dev.acemagex.heddle.api.EffectCall'),
      target: Java.loadClass('dev.acemagex.heddle.api.TargetIdentity'),
      run: Java.loadClass('dev.acemagex.heddle.api.EffectRun'),
      point: Java.loadClass('dev.acemagex.heddle.api.Anchor$EntityPoint'),
      place: Java.loadClass('dev.acemagex.heddle.api.Anchor$Point'),
      vec: Java.loadClass('net.minecraft.world.phys.Vec3'),
      key: Java.loadClass('net.minecraft.resources.ResourceKey'),
      worlds: Java.loadClass('net.minecraft.core.registries.Registries').DIMENSION,
      game: Java.loadClass('net.minecraft.client.Minecraft'),
      orb: ID.mc(SHEERIE_ORB)
    }
  }
  return SheerieFx
}

// Plays the orb there. EffectCall is made whole: its at has two forms, and a script can't choose between them.
global.sheeriePlays = (entity, target, at, glow, scale) => {
  let fx = global.sheerieFx(), colour = SHEERIE_COLOURS[global.sheerieColour(entity)], by = Math.pow(glow / 15, 0.8)
  let call = new fx.call(fx.orb, target, at, global.sheerieShade(colour, 0, by), scale, global.sheerieShade(colour, 0.7, by))
  return fx.client.effects().start(fx.run.timed(call, fx.run.MAX_TICKS))
}

// Begins its orb, ends it, or begins it anew where its brightness has changed: the old sprites fade while the new ones come.
global.sheerieOrb = entity => {
  let id = String(entity.getStringUuid()), had = sheerieOrbs[id], glow = global.sheerieGlow(entity), fx = global.sheerieFx()
  let me = fx.game.getInstance().player
  if (me == null || Number(me.distanceToEntity(entity)) > SHEERIE_SEEN) glow = 0
  if (had != null && had.glow == glow && had.plays.live()) return
  if (had != null) {
    had.plays.stop()
    delete sheerieOrbs[id]
  }
  if (glow <= 0) return
  // those that left without a last tick here
  Object.keys(sheerieOrbs).forEach(k => { if (!sheerieOrbs[k].plays.live()) delete sheerieOrbs[k] })
  let at = new fx.point(entity.getUuid(), -1, new fx.vec(0, 0.25, 0), new fx.vec(0, 1, 0))
  sheerieOrbs[id] = { glow: glow, plays: global.sheeriePlays(entity, fx.target.ofEntity(fx.call.ENTITY_KIND, entity.getUuid()), at, glow, 0.9 + 0.3 * glow / 15) }
}

// One in a jar is no creature of the world: the jar only keeps its picture, and has it step while the jar stands somewhere. Its orb is
// therefore played at the place, not on it. One in a jar that is held does not even step, and shows the small model instead.
global.sheerieInJar = entity => !entity.isAddedToLevel()

global.sheerieJarStep = entity => {
  if (!entity.level.isClientSide() || !global.sheerieInJar(entity)) return
  let fx = global.sheerieFx(), x = Math.floor(entity.getX()), y = Math.floor(entity.getY()), z = Math.floor(entity.getZ())
  let key = x + ' ' + y + ' ' + z, had = sheerieJars[key], now = Number(entity.level.getTime()), id = String(entity.getStringUuid())
  if (had != null && had.id == id && had.plays.live()) {
    had.heard = now
    return
  }
  if (had != null) had.plays.stop()
  let me = fx.game.getInstance().player
  delete sheerieJars[key]
  if (me == null || Number(me.distanceToEntity(entity)) > SHEERIE_SEEN) return
  let at = new fx.place(fx.key.create(fx.worlds, entity.level.getDimension()), new fx.vec(x + 0.5, y + SHEERIE_JAR.up, z + 0.5))
  sheerieJars[key] = { id: id, heard: now, plays: global.sheeriePlays(entity, fx.target.point(at), at, SHEERIE_JAR.glow, SHEERIE_JAR.scale) }
}

// Ends the orb of each jar that was taken up, broken or left behind: its creature steps no more. Called by client_scripts/faetouched_sheerie_jar.js.
global.sheerieJarsSeen = level => {
  let now = level == null ? -1 : Number(level.getTime())
  Object.keys(sheerieJars).forEach(key => {
    if (now >= 0 && Math.abs(now - sheerieJars[key].heard) <= 5) return
    sheerieJars[key].plays.stop()
    delete sheerieJars[key]
  })
}

// On the server: the sound of one that leads, and the leaving of one that only drifted by. One with a name stays.
global.sheerieServerTick = entity => {
  let tick = Number(entity.tickCount), leads = SheerieFile.leads, drifting = SheerieFile.drifting, mind = global.leshyMind()
  if (mind != null && tick % leads.every == 0 && String(mind.state(entity)).indexOf('lead') == 0) entity.playSound(leads.sound, leads.volume, leads.pitch)
  if (tick == 1) entity.persistentData.putBoolean('sheerie_lives', true)
  if (mind != null && entity.persistentData.contains('sheerie_carried')) {
    mind.tell(entity, 'belongs', false)
    entity.persistentData.remove('sheerie_carried')
  }
  if (tick % 100 != 0 || entity.hasCustomName() || !entity.persistentData.contains('sheerie_drifts')) return
  if (entity.level.isDay() || entity.level.getNearestPlayer(entity, drifting.leave_at) == null) entity.discard()
}

// One that was caught in a jar and let out belongs to no building any more, and stays by day: it lives where it was let out. It is known
// by this: it was in the world before, and does not come from the disk now. Instinct gives it its new home by the same sign (0.39.0).
global.sheerieJoins = event => {
  let entity = event.getEntity() // kubejs-lint-ignore getEntity: the event's own
  if (event.loadedFromDisk() || String(entity.getType()) != 'faetouched:sheerie' || entity.level.isClientSide()) return // kubejs-lint-ignore getType: KubeJS's own, the ID string
  let data = entity.persistentData
  if (!data.contains('sheerie_lives')) return
  data.remove('sheerie_of')
  data.remove('sheerie_drifts')
  data.putBoolean('sheerie_carried', true)
}

// One that does not shine can't be caught: nobody sees it. Both clicks of a jar come this way, before Supplementaries hears of them.
global.sheerieUncaught = (event, player, target) => {
  if (String(target.getType()) != 'faetouched:sheerie' || String(player.getMainHandItem().getId()) != 'supplementaries:jar') return // kubejs-lint-ignore getType: KubeJS's own, the ID string
  if (global.sheerieGlow(target) <= 0) event.setCanceled(true)
}

// A jar with a Sheerie lights the ground round whoever holds it, like a torch (the author, 2027-01-01). LambDynamicLights asks this for each jar in
// a hand, on the player's computer. A file of its own can't say it: each jar keeps its creature's ID, so no two are equal.
global.sheerieIsHeld = (stack, content) => {
  let held = stack.get(content), kept = held == null ? null : held.getDataUnsafe()
  // a fish is kept as its bucket, which has no such data
  return kept != null && typeof kept.getTag == 'function' && String(kept.getTag().getString('id')) == 'faetouched:sheerie'
}
global.sheerieLantern = () => {
  let Predicate = Java.loadClass('net.minecraft.advancements.critereon.ItemPredicate$Builder')
  let Part = Java.loadClass('net.minecraft.advancements.critereon.ItemSubPredicate'), Parts = Java.loadClass('net.minecraft.advancements.critereon.ItemSubPredicates')
  let Source = Java.loadClass('dev.lambdaurora.lambdynlights.api.item.ItemLightSource'), Luminance = Java.loadClass('dev.lambdaurora.lambdynlights.api.item.ItemLuminance')
  let Register = Java.loadClass('dev.lambdaurora.lambdynlights.api.item.ItemLightSourceManager$OnRegister')
  let content = Java.loadClass('net.mehvahdjukaar.supplementaries.reg.ModComponents').MOB_HOLDER_CONTENT.get()
  // Java.cast, since both methods take a generic type, which Java forgets: nothing else tells Rhino what the function is to become
  let isHeld = Java.cast(Part, stack => global.sheerieIsHeld(stack, content))
  let match = Predicate.item().of([Item.of('supplementaries:jar').getItem()]).withSubPredicate(Parts.CUSTOM_DATA, isHeld).build()
  let event = Java.loadClass('dev.lambdaurora.lambdynlights.LambDynLights').get().itemLightSourceManager().onRegisterEvent()
  // asked again at each joined world and each reload of the resources, so this is done once
  event.register(event.defaultPhaseId(), Java.cast(Register, context => context.register(new Source(match, Luminance.of(SHEERIE_JAR.glow)))))
}

// Only now, on one thread and with every mod loaded. At the top of a startup script the text 'highest' has KubeJS go through
// all classes that register things, while other threads still load them: they can wait for each other for ever, and the game never starts
// (a test client on 2026-12-30, with FramedBlocks; minecraft/kubejs/AGENTS.md).
StartupEvents.postInit(() => {
  NativeEvents.onEvent('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent', event => global.sheerieJoins(event))
  NativeEvents.onEvent('highest', 'net.neoforged.neoforge.event.entity.player.AttackEntityEvent', event => global.sheerieUncaught(event, event.getEntity(), event.getTarget())) // kubejs-lint-ignore getEntity: the event's own
  NativeEvents.onEvent('highest', 'net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$EntityInteract', event => global.sheerieUncaught(event, event.getEntity(), event.getTarget())) // kubejs-lint-ignore getEntity: the event's own
  if (Platform.isClientEnvironment() && Platform.isLoaded('lambdynlights')) {
    // without it a jar in the hand is dark, as before, and nothing else changes
    try { global.sheerieLantern() } catch (err) { console.warn('A Sheerie in a held jar gives no light: ' + err) }
  }
})

StartupEvents.registry('entity_type', event => {
  let sheerie = event.create('faetouched:sheerie', 'entityjs:mob')
  sheerie.mobCategory('ambient')
  sheerie.sized(0.5, 0.5)
  sheerie.noEggItem()
  sheerie.isPersistenceRequired(true)
  sheerie.isPushable(false)
  sheerie.clientTrackingRange(8)
  sheerie.setHurtSound(context => 'minecraft:block.amethyst_block.hit')
  sheerie.setDeathSound('minecraft:block.candle.extinguish')
  sheerie.attributes(a => {
    a.add('minecraft:generic.movement_speed', 0.3) // its tree sets each pace
    a.add('minecraft:generic.follow_range', 32.0)
    a.add('minecraft:generic.max_health', 6.0)
  })

  // On the server see above; the rest is on the player's computer. A light on the ground goes by what kind of creature it is and by flags that every creature has, so
  // while it shines it carries the one for sprinting, which means nothing for a light that floats:
  // assets/faetouched/dynamiclights/entity/sheerie.json, read by LambDynamicLights.
  sheerie.tick(entity => {
    if (!entity.level.isClientSide()) {
      global.sheerieServerTick(entity)
      return
    }
    let shines = global.sheerieGlow(entity) > 0
    if (entity.isSprinting() != shines) entity.setSprinting(shines)
    // while it is dark it counts as invisible, so that JourneyMap does not mark it
    if (entity.isInvisible() == shines) entity.setInvisible(!shines)
    global.sheerieOrb(entity)
    let mind = global.leshyMind(), told = mind == null ? '' : String(mind.clip(entity))
    if (told == '') return
    let words = told.split(' '), id = String(entity.getStringUuid())
    if (sheerieHeard[id] == words[0]) return
    if (Object.keys(sheerieHeard).length > 200) sheerieHeard = {}
    sheerieHeard[id] = words[0]
    // one that comes into sight in the middle of a clip does not begin it anew
    if (Number(words[1]) < 5 && SHEERIE_SOUNDS[words[2]] != null) entity.level.playLocalSound(entity.getX(), entity.getY(), entity.getZ(), SHEERIE_SOUNDS[words[2]], 'neutral', 0.6, 1.0, false)
  })

  sheerie.aiStep(entity => global.sheerieJarStep(entity))

  // the clip its state plays; else it hovers, or is folded away to nothing while it is dark
  sheerie.addAnimationController('main', 2, e => {
    let mind = global.leshyMind(), told = mind == null ? '' : String(mind.clip(e.entity))
    if (told != '') e.thenPlayAndHold('animation.sheerie.' + told.split(' ')[2])
    else e.thenLoop('animation.sheerie.' + (global.sheerieGlow(e.entity) > 0 || global.sheerieInJar(e.entity) ? 'idle' : 'dark'))
    return true
  })
  // the model has nothing to paint but in a jar that is held; one that stands steps, so its ticks are counted, and it has the orb
  sheerie.modelResource(entity => 'faetouched:geo/entity/' + (global.sheerieInJar(entity) && Number(entity.tickCount) == 0 ? 'sheerie_jar' : 'sheerie') + '.geo.json')
  sheerie.textureResource(entity => 'faetouched:textures/entity/sheerie_' + global.sheerieColour(entity) + '.png')
  if (Platform.isClientEnvironment()) {
    // drawn as light: full-bright, blended by its own alpha
    sheerie.renderType(entity => {
      if (SheerieRenderType == null) SheerieRenderType = Java.loadClass('net.minecraft.client.renderer.RenderType')
      return SheerieRenderType.entityTranslucentEmissive('faetouched:textures/entity/sheerie_' + global.sheerieColour(entity) + '.png')
    })
  }
})
