// A few wild sheep have fine wool (knowledge/gameplay/textiles-built.md). How many: data/faetouched/qualia/spawn/textile_fleece.json.
// Qualia runs that file for sheep that appear by themselves. Most wild sheep are made with the land, where no rule can run, so this script
// runs it for them as they first come into the world, once each. That reaches the ones in land that is there already too.
// How a sheep came into the world is NeoForge's to keep: a lamb, or one from an egg or a command, is left alone.
var WILD_SHEEP_MADE = ['CHUNK_GENERATION', 'STRUCTURE']
var WILD_SHEEP_JUDGED = 'faetouched_fleece_judged'

function wildSheepComes(sheep) {
  var how = sheep.getSpawnType()
  if (how == null || WILD_SHEEP_MADE.indexOf(String(how)) < 0 || sheep.persistentData.getBoolean(WILD_SHEEP_JUDGED)) return false
  sheep.persistentData.putBoolean(WILD_SHEEP_JUDGED, true)
  Qualia.spawned(sheep, { type: 'natural' })
  return true
}

if (Platform.isLoaded('qualia')) {
  EntityEvents.spawned('minecraft:sheep', function (event) {
    if (!event.level.isClientSide()) wildSheepComes(event.entity)
  })
}
