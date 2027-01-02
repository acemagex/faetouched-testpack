// Factories (issue 2): the building mode. A sneaking click on the controller of a factory that isn't whole shows that player
// every missing block as a ghost. Each goes as its block is built, and all of them fade, with a sound, when the player
// leaves the area. This half finds what is missing and tells the player's client; client_scripts/faetouched_factory_ghosts.js
// draws it with a Heddle scene. Numbers and the sound: "ghosts" in kubejs/data/faetouched/factories.json.
// Runs after faetouched_factories.js, whose names it uses.

var FACTORY_GHOSTS = {} // player UUID -> { machine, name, sent }
var FACTORY_CELLS = {} // factory name -> its cells, read once from its schematic

// Every cell of the frame, counted from the controller, facing north: where, and the state it wants (with only the
// properties that matter), or null for a slot that any filler fits. None for a machine without a schematic, like the scutcher.
function factoryCells(name) {
  if (FACTORY_CELLS[name]) return FACTORY_CELLS[name]
  var nbt = NBTIO.read('schematics/uploaded/faetouched/' + name + '.nbt')
  if (nbt == null) return []
  var size = nbt.getList('size', 3)
  var palette = nbt.getList('palette', 10), blocks = nbt.getList('blocks', 10), at = {}, home = null, cells = []
  for (var i = 0; i < blocks.size(); i++) {
    var block = blocks.getCompound(i), pos = block.getList('pos', 3), state = palette.getCompound(block.getInt('state'))
    var place = [Number(pos.getInt(0)), Number(pos.getInt(1)), Number(pos.getInt(2))]
    if (String(state.getString('Name')) == 'faetouched:' + name) home = place
    at[place.join(' ')] = state
  }
  for (var y = 0; y < size.getInt(1); y++) for (var z = 0; z < size.getInt(2); z++) for (var x = 0; x < size.getInt(0); x++) {
    if (x == home[0] && y == home[1] && z == home[2]) continue
    cells.push({ x: x - home[0], y: y - home[1], z: z - home[2], state: at[x + ' ' + y + ' ' + z] || null })
  }
  FACTORY_CELLS[name] = cells
  return cells
}

// What a state says of one property, or null. A state reads as Block{create:cogwheel}[axis=y,waterlogged=false].
function factoryProperty(state, property) {
  var found = String(state).match(new RegExp('[\\[,]' + property + '=([a-z0-9_]+)'))
  return found == null ? null : String(found[1])
}

// The cells of this factory that are empty or wrong: [{ x, y, z, state (a BlockState), taken, turned }]. In turned are the
// properties that are wrong of a block that is the right one.
function factoryGaps(machine, name) {
  var NbtUtils = Java.loadClass('net.minecraft.nbt.NbtUtils'), level = machine.getLevel(), home = machine.getPos()
  var facing = factoryProperty(level.getBlockState(home), 'facing')
  var turn = { north: 'none', east: 'clockwise_90', south: 'clockwise_180', west: 'counterclockwise_90' }[facing]
  var filler = Block.getBlock(FACTORY_FILE.fillers[0].blocks[0]).defaultBlockState(), gaps = []
  factoryCells(name).forEach(function (cell) {
    var x = facing == 'north' ? cell.x : facing == 'east' ? -cell.z : facing == 'south' ? -cell.x : cell.z
    var z = facing == 'north' ? cell.z : facing == 'east' ? cell.x : facing == 'south' ? -cell.z : -cell.x
    var pos = home.offset(x, cell.y, z), here = level.getBlockState(pos), id = String(level.getBlock(pos).id)
    var want = filler, fits = FACTORY_TIER_OF[id] != null, turned = []
    if (cell.state != null) {
      want = NbtUtils.readBlockState(level.holderLookup('minecraft:block'), cell.state).rotate(turn)
      fits = id == String(cell.state.getString('Name'))
      if (fits) cell.state.getCompound('Properties').getAllKeys().toArray().forEach(function (property) {
        if (factoryProperty(here, property) != factoryProperty(want, property)) turned.push(String(property))
      })
      if (turned.length) fits = false
    }
    if (!fits) gaps.push({ x: Number(pos.getX()), y: Number(pos.getY()), z: Number(pos.getZ()), state: want, taken: !here.isAir(), turned: turned })
  })
  return gaps
}

function factoryGhostsTell(player, machine, gaps, on) {
  var States = Java.loadClass('net.minecraft.nbt.NbtUtils'), ghosts = FACTORY_FILE.ghosts
  player.sendData('faetouched_factory_ghosts', {
    home: [machine.getPos().getX(), machine.getPos().getY(), machine.getPos().getZ()].map(Number).join(' '),
    on: on,
    looks: { alpha: ghosts.alpha, tint: ghosts.tint, tint_alpha: ghosts.tint_alpha, pulse: ghosts.pulse, pulse_ticks: ghosts.pulse_ticks, fade_ticks: ghosts.fade_ticks },
    gaps: gaps.map(function (gap) { return { at: gap.x + ' ' + gap.y + ' ' + gap.z, taken: gap.taken, state: States.writeBlockState(gap.state) } })
  })
}

function factoryGhostsStart(player, machine, name) {
  FACTORY_GHOSTS[String(player.getUuid())] = { machine: machine, name: name, sent: '' }
  factoryGhostsStep(player.getServer())
}

function factoryGhostsStep(server) {
  Object.keys(FACTORY_GHOSTS).forEach(function (uuid) {
    var mode = FACTORY_GHOSTS[uuid], machine = mode.machine, pos = machine.getPos()
    var player = server.getPlayerList().getPlayer(UUID.fromString(uuid))
    if (player == null) { delete FACTORY_GHOSTS[uuid]; return }
    var reach = FACTORY_FILE.ghosts.reach
    var near = player.getLevel() == machine.getLevel() && pos.getCenter().distanceToSqr(player.position()) <= reach * reach // kubejs-lint-ignore distanceToSqr: of a Vec3
    if (!near || machine.isInValid()) {
      delete FACTORY_GHOSTS[uuid]
      factoryGhostsTell(player, machine, [], false)
      player.playNotifySound(FACTORY_FILE.ghosts.sound, 'blocks', 0.7, 1)
      return
    }
    var gaps = factoryGaps(machine, mode.name)
    var says = gaps.map(function (gap) { return gap.x + ' ' + gap.y + ' ' + gap.z + (gap.taken ? '!' : '') }).join(',')
    if (says == mode.sent) return
    mode.sent = says
    factoryGhostsTell(player, machine, gaps, true)
    if (!gaps.length) delete FACTORY_GHOSTS[uuid] // whole
  })
}

if (FACTORIES_ON) {
  MBDMachineEvents.onUseWithoutItem(BONE_WORKS, function (e) {
    var machine = e.event.machine, player = e.event.player
    if (machine.getLevel().isClientSide() || !player.isShiftKeyDown() || machine.isFormed()) return
    factoryGhostsStart(player, machine, 'bone_works')
  })
  ServerEvents.tick(function (e) { if (e.server.getTickCount() % 5 == 0) factoryGhostsStep(e.server) })
}
