// Factories (issue 2): draws the building mode's ghosts, the missing blocks as see-through props in full light under one
// tint. A Heddle scene holds 64, so there are two of them. What is missing comes from
// server_scripts/faetouched_factory_ghosts.js, the looks from the "ghosts" part of data/faetouched/factories.json; the
// scenes' IDs are registered in startup_scripts/faetouched_factories.js. All ghosts brighten and dim together, by the world's
// clock. A ghost goes when its block is built. When the mode ends, those left shrink and fade over fade_ticks, from where the
// pulse stands. The tint needs Heddle 0.33.0; with an older one the player is told so, and nothing is drawn.

var FACTORY_SCENES = ['kubejs:factory_ghosts', 'kubejs:factory_ghosts_more']
var FACTORY_LOOKS = ['alpha', 'tint_alpha', 'pulse', 'pulse_ticks', 'fade_ticks']
var FACTORY_SHOWN = {} // the controller's place -> { scenes, handles, looks, gaps, home, dimension, left, from, start }

// The gaps from the given one on, as many as a scene holds; the lowest come first.
function factoryGhostScene(shown, first) {
  var props = []
  for (var i = first; i < Math.min(first + 64, shown.gaps.size()); i++) {
    var gap = shown.gaps.getCompound(i), at = String(gap.getString('at')).split(' ').map(Number)
    var full = gap.getBoolean('taken') ? 1.03 : 0.97 // round a wrong block, or just inside an empty place
    var line = {
      key: 'g' + i, model: { block: gap.getCompound('state') },
      at: { type: 'point', dimension: shown.dimension, pos: at.map(function (n) { return n + 0.5 }) },
      pose: { scale: shown.left == null ? full : 0.05, pivot: [0.5, 0.5, 0.5] }
    }
    if (shown.left != null) line.move = { from: { scale: full, pivot: [0.5, 0.5, 0.5] }, start: shown.start, length: shown.looks.fade_ticks }
    props.push(line)
  }
  var Scene = Java.loadClass('dev.acemagex.heddle.api.Scene'), NbtOps = Java.loadClass('net.minecraft.nbt.NbtOps')
  // one block as a zone: a block's own ID is stored as a packed long, more than a script's number holds exactly
  var target = { kind: FACTORY_SCENES[0], dimension: shown.dimension, id: { type: 'zone', corner: shown.home.split(' ').map(Number), size: [1, 1, 1] } }
  return Scene.CODEC.parse(NbtOps.INSTANCE, NBT.toTag({ format: 1, target: target, props: props })).getOrThrow()
}

function factoryGhostsBuild(shown) {
  shown.scenes = FACTORY_SCENES.map(function (id, n) { return factoryGhostScene(shown, 64 * n) })
  shown.handles = []
}

// How strong the ghosts are at this moment, 0 to 1.
function factoryGhostsLevel(shown, time) {
  if (shown.left != null) return shown.from * shown.left / shown.looks.fade_ticks
  return 1 - shown.looks.pulse * (0.5 + 0.5 * Math.cos(2 * Math.PI * (time % shown.looks.pulse_ticks) / shown.looks.pulse_ticks))
}

function factoryGhostsDraw(shown, level) {
  var Look = Java.loadClass('dev.acemagex.heddle.api.client.SceneLook')
  var service = Java.loadClass('dev.acemagex.heddle.api.client.HeddleClientApi').scenes()
  // among the blocks, in full light; the colour's top byte is its strength
  var argb = Math.round(shown.looks.tint_alpha * 255) << 24 | parseInt(shown.looks.tint.slice(1), 16)
  var look = new Look(false, true).withTint(argb).withAlpha(Math.max(0, Math.min(1, level * shown.looks.alpha)))
  shown.scenes.forEach(function (scene, n) {
    var handle = shown.handles[n]
    if (handle && handle.shown()) handle.look(look)
    else shown.handles[n] = service.put(FACTORY_SCENES[n], scene, look) // new, or gone with the level the player left
  })
}

function factoryGhostsEnd(shown) {
  var service = Java.loadClass('dev.acemagex.heddle.api.client.HeddleClientApi').scenes()
  shown.scenes.forEach(function (scene, n) { service.remove(FACTORY_SCENES[n], scene.target()) })
  delete FACTORY_SHOWN[shown.home]
}

NetworkEvents.dataReceived('faetouched_factory_ghosts', function (e) {
  var home = String(e.data.getString('home')), shown = FACTORY_SHOWN[home], level = e.player.getLevel()
  var time = Number(level.getLevelData().getGameTime())
  if (e.data.getBoolean('on')) {
    if (!Java.loadClass('dev.acemagex.heddle.api.client.SceneLook').USUAL.withTint) {
      e.player.setStatusMessage('The building mode needs Heddle 0.33.0 or newer')
      return
    }
    var from = e.data.getCompound('looks'), looks = { tint: String(from.getString('tint')) }, gaps = e.data.getList('gaps', 10)
    if (!gaps.size()) { // whole
      if (shown) factoryGhostsEnd(shown)
      return
    }
    FACTORY_LOOKS.forEach(function (name) { looks[name] = Number(from.getDouble(name)) })
    shown = FACTORY_SHOWN[home] = { home: home, gaps: gaps, looks: looks, left: null, dimension: String(level.getDimension()) }
    factoryGhostsBuild(shown)
    factoryGhostsDraw(shown, factoryGhostsLevel(shown, time))
  } else if (shown && shown.left == null) {
    shown.from = factoryGhostsLevel(shown, time)
    shown.left = shown.looks.fade_ticks
    shown.start = time
    factoryGhostsBuild(shown)
  }
})

ClientEvents.tick(function (e) {
  Object.keys(FACTORY_SHOWN).forEach(function (home) {
    var shown = FACTORY_SHOWN[home]
    if (shown.left != null && --shown.left <= 0) factoryGhostsEnd(shown)
    else factoryGhostsDraw(shown, factoryGhostsLevel(shown, Number(e.player.getLevel().getLevelData().getGameTime())))
  })
})
ClientEvents.loggedOut(function () { FACTORY_SHOWN = {} })
