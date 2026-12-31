// Moon moths: how a frame is lined for them, where they come by themselves, and what they lay (knowledge/gameplay/textiles-moon-silk.md).
// The creature: startup_scripts/faetouched_moon_moth.js. What it does: data/faetouched/instinct/moon_moth.tree.json. Every number:
// data/faetouched/moon_moth.json. What becomes of the eggs: data/faetouched/handandhearth/process/raising_moon_silkworms.json.
//   - by night each player has one try every so often to have one more come, up to the most that may be about them. It asks for no
//     land that is not loaded, and none comes while the game rule doMobSpawning is off
//   - one that begins to lay is handed over by the startup script. Its eggs go onto the frame beneath it as a hopper's would

var MoonMoths = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/moon_moth.json')))
var MOON_MOTH = 'faetouched:moon_moth'
var MOON_FRAME = 'faetouched:leaf_lined_frame'
var MoonPos = Java.loadClass('net.minecraft.core.BlockPos')
var MoonSides = Java.loadClass('net.minecraft.core.Direction')
var MoonBox = Java.loadClass('net.minecraft.world.phys.AABB')
var MoonMob = Java.loadClass('net.minecraft.world.entity.Mob')
var MoonRules = Java.loadClass('net.minecraft.world.level.GameRules')
var MoonHeights = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
var MoonItemCaps = Java.loadClass('net.neoforged.neoforge.capabilities.Capabilities$ItemHandler')
var MoonItems = Java.loadClass('net.neoforged.neoforge.items.ItemHandlerHelper')

// With nobody to leave out three forms of it fit, which Rhino refuses, so this one is named.
var MOON_SOUND = 'playSound(net.minecraft.world.entity.player.Player,net.minecraft.core.BlockPos,net.minecraft.sounds.SoundEvent,net.minecraft.sounds.SoundSource,float,float)'

function moonItemsOf(level, pos) { return level.getCapability(MoonItemCaps.BLOCK, pos, MoonSides.UP) }

// ---- a click with the leaves on a bamboo frame lines it, its front to whoever clicked, and the leaf used is its first
BlockEvents.rightClicked('faetouched:bamboo_frame', function (event) {
  var leaf = event.item, player = event.player
  if (!leaf.hasTag('faetouched:moon_moth_leaves') || !Item.exists(MOON_FRAME) || event.level.isClientSide()) return
  event.block.set(MOON_FRAME, { facing: String(player.getHorizontalFacing().getOpposite()) })
  var frame = moonItemsOf(event.level, event.block.getPos())
  if (frame != null) MoonItems.insertItemStacked(frame, leaf.copyWithCount(1), false)
  if (!player.isCreative()) leaf.shrink(1)
  event.level[MOON_SOUND](null, event.block.getPos(), 'minecraft:block.azalea_leaves.place', 'blocks', 1, 1)
  event.cancel() // last: it ends the handler
})

// ---- the eggs
// The lined frame under a moth: at most 36 blocks, and only as it begins to lay.
function moonFrameUnder(level, mob) {
  var at = mob.blockPosition()
  for (var down = 0; down <= 3; down++) {
    for (var x = -1; x <= 1; x++) {
      for (var z = -1; z <= 1; z++) {
        var pos = at.offset(x, -down, z)
        if (String(level.getBlock(pos).id) == MOON_FRAME) return pos
      }
    }
  }
  return null
}

// Lays so many eggs, as far as there is room; how many lie there now.
function moonMothLays(level, mob, count) {
  var pos = moonFrameUnder(level, mob), frame = pos == null ? null : moonItemsOf(level, pos)
  if (frame == null) return 0
  var eggs = Item.of('faetouched:moon_moth_egg', count)
  if (typeof Qualia !== 'undefined') Qualia.set(eggs, 'faetouched:textile_grade', MoonMoths.moon[Number(level.getMoonPhase())])
  var laid = count - Number(MoonItems.insertItemStacked(frame, eggs, false).getCount())
  if (laid > 0) level[MOON_SOUND](null, pos, 'minecraft:entity.turtle.lay_egg', 'neutral', 0.5, 1.4)
  return laid
}

// ---- their coming
function moonMothsRound(level, x, z, reach) {
  var list = level.getEntitiesOfClass(MoonMob, new MoonBox(x - reach, -512, z - reach, x + reach, 1024, z + reach)), found = 0
  for (var i = 0; i < list.size(); i++) if (String(list.get(i).getType()) == MOON_MOTH && list.get(i).isAlive()) found++ // kubejs-lint-ignore getType: KubeJS's own, the ID string
  return found
}

// One try to have one more come about this place; the moth, or null.
function moonMothComes(level, px, pz) {
  if (moonMothsRound(level, px, pz, MoonMoths.farthest + 32) >= MoonMoths.most) return null
  var turn = Math.random() * Math.PI * 2, far = MoonMoths.nearest + Math.random() * (MoonMoths.farthest - MoonMoths.nearest)
  var x = Math.floor(px + Math.cos(turn) * far), z = Math.floor(pz + Math.sin(turn) * far)
  if (level.getChunkSource().getChunkNow(x >> 4, z >> 4) == null) return null
  var y = Number(level.getHeight(MoonHeights.MOTION_BLOCKING_NO_LEAVES, x, z))
  if (!level.getBiome(new MoonPos(x, y, z)).tags().anyMatch(function (key) { return String(key.location()) == 'faetouched:moon_moth_woods' })) return null
  var mob = level.createEntity(MOON_MOTH)
  mob.setPosition(x + 0.5, y + 1.5, z + 0.5)
  if (!level.noCollision(mob, mob.getBoundingBox())) return null
  mob.persistentData.putBoolean('moon_moth_came', true)
  return level.addFreshEntity(mob) ? mob : null
}

function moonMothTick(server) {
  var laying = global.moonMothsLaying
  if (laying != null && !laying.isEmpty()) {
    var now = laying.toArray()
    laying.clear()
    for (var n = 0; n < now.length; n++) {
      if (now[n].isAlive()) moonMothLays(now[n].level, now[n], MoonMoths.eggs[0] + Math.floor(Math.random() * (MoonMoths.eggs[1] - MoonMoths.eggs[0] + 1)))
    }
  }
  var tick = Number(server.getTickCount()), players = server.getPlayerList().getPlayers()
  for (var i = 0; i < players.size(); i++) {
    if ((tick + i * 7) % MoonMoths.every != 0) continue // not all players in one tick
    var player = players.get(i), level = player.serverLevel()
    if (level.isDay() || player.isSpectator() || !server.getGameRules().getBoolean(MoonRules.RULE_DOMOBSPAWNING)) continue
    moonMothComes(level, Number(player.getX()), Number(player.getZ()))
  }
}

ServerEvents.tick(function (event) {
  if (!MoonMoths.appears || global.moonMothTicks == null || global.leshyMind() == null) return
  // a fault would come again every tick: say it once, and let none come until the next /reload
  try { moonMothTick(event.server) } catch (err) {
    MoonMoths.appears = false
    console.error('Moon moths come and lay no more until /reload: ' + err)
  }
})

// another world, in the same game
ServerEvents.loaded(function (event) { if (global.moonMothsLaying != null) global.moonMothsLaying.clear() })
