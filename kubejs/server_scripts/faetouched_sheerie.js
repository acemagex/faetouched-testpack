// The Sheerie's command. The creature: startup_scripts/faetouched_sheerie.js; what it does: data/faetouched/instinct/sheerie.tree.json.
//   /sheerie spawn        one eight blocks in front of you, two up. Its home and the middle of its bog are where it is put
//   /sheerie kind|sly     the nearest one within 64 blocks takes notice of the next traveller, and means well, or does not. It still
//                         needs both a find and deep mud 16 to 48 blocks off, and night
//   /sheerie auto         it does as it likes again: takes notice on some nights only, and picks by chance
//   /sheerie jar          the nearest one that shines is caught in the empty glass jar in your hand, from where you stand
//   /sheerie info         its state, its colour, how brightly it shines
//   /sheerie remove       every one within 64 blocks
// Operators only (permission 2). Those that come by themselves: faetouched_sheerie_appears.js.

ServerEvents.commandRegistry(function (event) {
  var Commands = Java.loadClass('net.minecraft.commands.Commands')
  var say = function (ctx, text) { ctx.source.sendSystemMessage(Text.of(text)); return 1 }
  var fail = function (ctx, text) { ctx.source.sendFailure(Text.of(text)); return 0 }
  var all = function (ctx) { return leshyNear(ctx.source.getLevel(), ctx.source.getPosition(), 'faetouched:sheerie') }
  // Runs a step on the nearest one, or says what is missing.
  var nearest = function (step) {
    return function (ctx) {
      var mob = all(ctx)[0]
      if (mob == null) return fail(ctx, 'No Sheerie within 64 blocks')
      if (global.leshyMind() == null) return fail(ctx, 'It only hovers without the mod Instinct')
      return step(ctx, mob)
    }
  }
  var tell = function (kind, sly, text) {
    return nearest(function (ctx, mob) {
      global.leshyMind().tell(mob, 'kind', kind)
      global.leshyMind().tell(mob, 'sly', sly)
      return say(ctx, text)
    })
  }
  var spawn = function (ctx) {
    var level = ctx.source.getLevel(), at = ctx.source.getPosition()
    var yaw = Number(ctx.source.getRotation().y), turn = yaw * Math.PI / 180
    var mob = level.createEntity('faetouched:sheerie')
    mob.setPosition(Number(at.x()) - Math.sin(turn) * 8, Number(at.y()) + 2, Number(at.z()) + Math.cos(turn) * 8)
    mob.setYaw(yaw + 180)
    // two arguments: with one, KubeJS takes the creature for a box
    if (!level.noCollision(mob, mob.getBoundingBox())) return fail(ctx, 'No room for a Sheerie eight blocks ahead and two up')
    if (!level.addFreshEntity(mob)) return fail(ctx, 'The Sheerie could not be added here')
    return say(ctx, 'A ' + global.sheerieColour(mob) + ' Sheerie, eight blocks ahead. By day and near lamps it is not to be seen')
  }
  event.register(Commands.literal('sheerie').requires(function (src) { return src.hasPermission(2) })
    .then(Commands.literal('spawn').executes(spawn))
    .then(Commands.literal('kind').executes(tell(true, false, 'It will lead the next traveller kindly')))
    .then(Commands.literal('sly').executes(tell(false, true, 'It will lead the next traveller into the mud')))
    .then(Commands.literal('auto').executes(tell(false, false, 'It does as it likes again')))
    .then(Commands.literal('jar').executes(nearest(function (ctx, mob) {
      var me = ctx.source.getPlayer(), jar = me == null ? null : me.getMainHandItem()
      if (jar == null || String(jar.getId()) != 'supplementaries:jar') return fail(ctx, 'Hold an empty glass jar in your main hand')
      if (global.sheerieGlow(mob) <= 0) return fail(ctx, 'The nearest one does not shine, so it can not be caught')
      jar.getItem().doInteract(jar, me, mob, 'main_hand')
      return mob.isAlive() ? fail(ctx, 'The jar did not take it') : say(ctx, 'Caught a ' + global.sheerieColour(mob) + ' Sheerie')
    })))
    .then(Commands.literal('info').executes(nearest(function (ctx, mob) {
      var off = Math.sqrt(Number(mob.position().distanceToSqr(ctx.source.getPosition()))) // kubejs-lint-ignore distanceToSqr: a place, not an entity
      return say(ctx, 'A ' + global.sheerieColour(mob) + ' Sheerie, ' + off.toFixed(1) + ' blocks off. Its state is '
        + global.leshyMind().state(mob) + ', it shines at ' + global.sheerieGlow(mob) + ' of 15')
    })))
    .then(Commands.literal('remove').executes(function (ctx) {
      var had = all(ctx)
      had.forEach(function (mob) { mob.discard() })
      say(ctx, 'Removed ' + had.length)
      return had.length
    })))
})
