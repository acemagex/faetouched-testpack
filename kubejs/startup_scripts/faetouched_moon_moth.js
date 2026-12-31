// The moon moth, whose eggs become moon silk (knowledge/gameplay/textiles-moon-silk.md). Its model, clips and picture are placeholders, and the
// author's to make. Here is its body; what it does is its tree's (data/faetouched/instinct/moon_moth.tree.json, played by Instinct).
// Where it comes by itself, and what it lays: server_scripts/faetouched_moon_moth.js. Every number: data/faetouched/moon_moth.json.

// Those that have just begun to lay. The server script sees to them in the same tick, and empties it: a startup script can write no grade.
global.moonMothsLaying = new (Java.loadClass('java.util.ArrayList'))()

if (Platform.isLoaded('entityjs') && Platform.isLoaded('handandhearth')) {
  var MoonMothFile = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/moon_moth.json')))

  // On the server, for one moth: what its state is, now and then, and whether everybody has gone. One with a name stays.
  global.moonMothTicks = entity => {
    let tick = Number(entity.tickCount), mind = global.leshyMind()
    if (mind != null && tick % 5 == 0) {
      let lays = String(mind.state(entity)) == 'lay', data = entity.persistentData
      if (lays != data.contains('moon_moth_lays')) {
        if (lays) {
          data.putBoolean('moon_moth_lays', true)
          global.moonMothsLaying.add(entity)
        } else data.remove('moon_moth_lays')
      }
    }
    if (tick % 100 != 0 || entity.hasCustomName() || !entity.persistentData.contains('moon_moth_came')) return
    if (entity.level.getNearestPlayer(entity, MoonMothFile.leave_at) == null) entity.discard()
  }

  StartupEvents.registry('entity_type', event => {
    let moth = event.create('faetouched:moon_moth', 'entityjs:mob')
    moth.mobCategory('ambient')
    moth.sized(0.5, 0.4)
    moth.noEggItem()
    moth.isPersistenceRequired(true)
    moth.isPushable(false)
    moth.clientTrackingRange(6)
    moth.setHurtSound(context => 'minecraft:entity.bat.hurt')
    moth.setDeathSound('minecraft:entity.bat.death')
    moth.attributes(a => {
      a.add('minecraft:generic.movement_speed', 0.3) // its tree sets each pace
      a.add('minecraft:generic.follow_range', 32.0)
      a.add('minecraft:generic.max_health', 4.0)
    })
    moth.tick(entity => { if (!entity.level.isClientSide()) global.moonMothTicks(entity) })
    // the clip its state plays; else its wings beat while it moves, and hardly while it rests
    moth.addAnimationController('main', 2, e => {
      let mind = global.leshyMind(), told = mind == null ? '' : String(mind.clip(e.entity))
      if (told != '') e.thenPlayAndHold('animation.moon_moth.' + told.split(' ')[2])
      else {
        let dx = Number(e.entity.getX()) - Number(e.entity.xo), dz = Number(e.entity.getZ()) - Number(e.entity.zo)
        e.thenLoop('animation.moon_moth.' + (dx * dx + dz * dz > 0.0001 ? 'fly' : 'rest'))
      }
      return true
    })
  })
}
