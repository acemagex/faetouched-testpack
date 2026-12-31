// The gas vent: the pipe-to-world outlet, and its screen (knowledge/gameplay/gases/machines-and-gear.md).
// The block is an MBD2 kinetic machine (mbd2/machines/gas_vent.json): part of Create's shaft network through its front and
// back, with a tank (trait 'gas') and a slot that takes nothing (trait 'view'), which only gives the screen something to show.
// The gas is Effluvia's; this file puts it into the air with the script object Effluvia.
//
// Every 10 ticks it lets out layers from its tank: up for a rising gas, down for a sinking one, else at the first free side
// that is no shaft face. With no turning shaft one layer (12.5 mB a tick); turning, |RPM| / 2 mB a tick, as a Create pump.

var VENT_ID = 'faetouched:gas_vent'
var VENT_TICKS = 10
var VENT_LAYER_MB = 125
var VENT_MOST = 40 // layers at a time, reached only past 256 RPM
var VENT_SIDES = ['north', 'east', 'south', 'west']
var VENT_SCREEN_REACH = 8 // blocks from the vent's centre, as for a chest
var VENT_WRENCHES = ['create:wrench', 'extendedwrenches:extended_wrench']
var VentFluids = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').FLUID
var VentStack = Java.loadClass('net.neoforged.neoforge.fluids.FluidStack')
var VentAction = Java.loadClass('net.neoforged.neoforge.fluids.capability.IFluidHandler$FluidAction')
var VentUse = Java.loadClass('net.minecraft.world.item.context.UseOnContext')
var ventCarry = {} // the part of a layer each vent has earned; lost on /reload, harmlessly

function ventNow(level) { return Number(level.getLevelData().getGameTime()) }

// Whole layers for this turn; the part of a layer left over is carried. Layers that find no room are not saved up.
function ventLayers(key, rpm) {
  var mb = (ventCarry[key] || 0) + Math.max(VENT_LAYER_MB, rpm * 0.5 * VENT_TICKS)
  var layers = Math.min(VENT_MOST, Math.floor(mb / VENT_LAYER_MB))
  ventCarry[key] = Math.min(mb - layers * VENT_LAYER_MB, VENT_LAYER_MB - 1)
  return layers
}

function ventRelease(level, pos, front, rpm, tank) {
  var held = tank.getFluid()
  if (held.isEmpty() || held.getAmount() < VENT_LAYER_MB) return
  var fluid = held.getFluid()
  var known = Effluvia.gasOf(String(VentFluids.getKey(fluid)))
  if (known == null) return // its file was left out: the tank keeps it, and roomAt and add would throw
  var gas = String(known)
  var cells = [Effluvia.rises(gas) == true ? pos.above() : pos.below()]
  var shaft = VENT_SIDES.indexOf(front) % 2
  VENT_SIDES.forEach((side, i) => { if (shaft < 0 || i % 2 != shaft) cells.push(pos.relative(Direction[side.toUpperCase()])) })
  var left = Math.min(ventLayers(level.getDimension() + ' ' + pos.toShortString(), rpm), Math.floor(held.getAmount() / VENT_LAYER_MB))
  for (var i = 0; i < cells.length && left > 0; i++) {
    // add() fills the cells around a full one too, so a cell with room takes all that is left.
    if (Number(Effluvia.roomAt(level, cells[i], gas)) <= 0) continue
    var put = Number(Effluvia.add(level, cells[i], gas, left))
    // By a FluidStack, never a number: Rhino takes drain(int, action) for drain(FluidStack, action), and drains nothing.
    if (put > 0) tank.drain(new VentStack(fluid, put * VENT_LAYER_MB), VentAction.EXECUTE)
    left -= put
  }
}

function ventTank(be) { return be.getMetaMachine().getTraitByName('gas').storages[0] }
function ventSlot(be) { return be.getMetaMachine().getTraitByName('view').storage }

if (Platform.isLoaded('effluvia')) {
  MBDMachineEvents.onTick(VENT_ID, e => {
    var machine = e.event.machine
    if (Number(machine.getOffsetTimer()) % VENT_TICKS != 0) return
    var be = machine.getHolder()
    var front = machine.getFrontFacing().orElse(null)
    ventRelease(machine.getLevel(), machine.getPos(), front == null ? '' : String(front), Math.abs(Number(be.getSpeed())), ventTank(be))
  })
}
// MBD2's own screen never opens. Only setCanceled works here: e.cancel() throws in an MBD2 event.
MBDMachineEvents.onOpenUI(VENT_ID, e => { e.event.setCanceled(true) })

// --- The screen: the tank's reading in the title of a KubeJS inventory ---

function ventTitle(tank) {
  var held = tank.getFluid()
  if (held.isEmpty()) return 'Gas Vent: empty'
  var mb = Number(held.getAmount())
  return 'Gas Vent: ' + held.getHoverName().getString() + ', ' + mb + ' mB (' + Math.floor(mb / VENT_LAYER_MB) + ' layers)'
}

function ventOpen(player, be, pos) {
  if (player.isFake() == true) return // a deployer would take its owner's place in the list below
  var id = String(player.getStringUuid())
  var shared = global.faetouchedGasShared
  shared.put('screen ' + id, ventSlot(be))
  shared.put('screen at ' + id, player.level.getDimension() + '|' + pos.getX() + '|' + pos.getY() + '|' + pos.getZ())
  shared.put('screen since ' + id, ventNow(player.level))
  player.openInventoryGUI(ventSlot(be), Text.of(ventTitle(ventTank(be))), 1, 1)
}

function ventForget(id) { ['screen ', 'screen at ', 'screen since '].forEach(k => { global.faetouchedGasShared.remove(k + id) }) }

// A KubeJS inventory never closes itself. Every 5 ticks the screen closes for a player who is too far from its vent, or whose
// vent is gone. The chunk is asked for only if it is ready: getBlockState would wait for one that is not.
function ventScreens(server) {
  server.getPlayerList().getPlayers().forEach(player => {
    var id = String(player.getStringUuid())
    var slot = global.faetouchedGasShared.get('screen ' + id)
    if (slot == null) return
    var menu = player.getOpenInventory()
    var shown = menu == null ? null : menu.guiData
    if (shown == null || shown.inventory != slot) { ventForget(id); return }
    var at = String(global.faetouchedGasShared.get('screen at ' + id)).split('|')
    var pos = BlockPos.containing(Number(at[1]), Number(at[2]), Number(at[3]))
    var stays = String(player.level.getDimension()) == at[0] && player.distanceToSqr(pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5) <= VENT_SCREEN_REACH * VENT_SCREEN_REACH
    if (stays) {
      var chunk = player.level.getChunkSource().getChunkNow(pos.getX() >> 4, pos.getZ() >> 4)
      var be = chunk == null || String(chunk.getBlockState(pos).getId()) != VENT_ID ? null : chunk.getBlockEntity(pos)
      stays = be != null && ventSlot(be) == slot
    }
    if (!stays) { player.closeMenu(); ventForget(id) }
  })
}
ServerEvents.tick(e => { if (Number(e.server.getTickCount()) % 5 == 0) ventScreens(e.server) })
PlayerEvents.loggedOut(e => { ventForget(String(e.player.getStringUuid())) })

function ventJustOpened(player) {
  var since = global.faetouchedGasShared.get('screen since ' + player.getStringUuid())
  return since != null && ventNow(player.level) - Number(since) <= 1
}

// A wrench on a side turns the vent a quarter, as Create does it on the top: on a side Create would tip the shaft up, which a
// vent cannot do. On the top and bottom, and for a player who may not build, Create decides.
function ventWrench(e) {
  var face = String(e.facing)
  if (face == 'up' || face == 'down' || e.entity.mayBuild() != true) return false
  var state = e.block.level.getBlockState(e.block.pos)
  state.getBlock().onWrenched(state, new VentUse(e.entity, e.hand, e.hitResult.withDirection(Direction.UP)))
  return true
}

BlockEvents.rightClicked(VENT_ID, e => {
  var player = e.entity
  // The off hand acts only where the main hand did not.
  if (String(e.hand) != 'MAIN_HAND') { if (ventJustOpened(player)) e.cancel(); return }
  // Sneaking places, or lets Create pick the vent up. A blank filter looks for gas in sight by itself.
  if (player.isShiftKeyDown() == true || String(e.item.id) == 'faetouched:gas_filter') return
  if (VENT_WRENCHES.indexOf(String(e.item.id)) >= 0) { if (ventWrench(e)) e.cancel(); return }
  var be = e.block.level.getBlockEntity(e.block.pos)
  if (be == null) return
  ventOpen(player, be, e.block.pos)
  e.cancel()
})
// The same click must not also throw or pour what is in the hand.
ItemEvents.rightClicked(e => { if (ventJustOpened(e.entity)) e.cancel() })
