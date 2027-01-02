// The textile craft's machines: the scutcher, the hackler and the reeler (knowledge/gameplay/textiles.md; mbd2/machines/). Every good and
// number is data/faetouched/textile_machines.json, the tiers of the fillers are data/faetouched/factories.json's.
//
//   controller (front) -> its drum, turned by a shaft, works -> what comes out goes out behind the machine
//
// The grade is the fibre's and stays. The quality is the machine's work: the best its plainest filler allows, and never better
// than what went in where the file says "kept". Behind the machine stands whatever takes items (the next machine's controller, a
// chest), or nothing, and then it piles onto heap there. With no room behind it, the machine holds what it made and waits.
// Multiblocked2 makes the goods plain; what they carry is written as a run ends, into slots that are empty before each run.

var TEXTILE_MACHINES = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/textile_machines.json')))
var TEXTILE_FILLERS = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/factories.json'))).fillers
var TEXTILE_GRADE = 'faetouched:textile_grade'
var TEXTILE_QUALITY = 'faetouched:textile_quality'
var TEXTILE_BEST = 'textile_best' // in the controller's own data: the finest quality it makes, as a place on the scale from 1
var TEXTILE_IN_GRADE = 'textile_in_grade' // and what the stalk at work was
var TEXTILE_IN_QUALITY = 'textile_in_quality'

// Whatever is built by hand or by a dump without the machines (a bare server, an older Multiblocked2 folder) has no use for this.
function textileMachinesThere() {
  return Platform.isLoaded('mbd2') && Item.exists('faetouched:scutched_flax') && Object.keys(TEXTILE_MACHINES.machines).every(function (id) { return Item.exists(id) })
}
function textileRun(id) {
  var found = null
  Object.keys(TEXTILE_MACHINES.machines).forEach(function (machine) {
    TEXTILE_MACHINES.machines[machine].runs.forEach(function (run) { if (run.id == id) found = run })
  })
  return found
}
// The heap a good is piled on: the one of the run that gives it, else the file's; "none" lies on no heap.
var TEXTILE_HEAPS = {}
Object.keys(TEXTILE_MACHINES.machines).forEach(function (machine) {
  TEXTILE_MACHINES.machines[machine].runs.forEach(function (run) {
    run.gives.forEach(function (made) { TEXTILE_HEAPS[made.item] = run.heap || TEXTILE_MACHINES.heap })
  })
})
// A quality's or grade's place on its scale, from 1.
function textileLevel(name) { return TEXTILE_MACHINES.levels.indexOf(name) + 1 }

// What the plainest filler in its frame lets it make.
function textileBest(machine) {
  var level = machine.getLevel(), plainest = null
  machine.getMultiblockState().getCache().forEach(function (pos) {
    var id = String(level.getBlock(pos).id)
    TEXTILE_FILLERS.forEach(function (tier, place) {
      if (tier.blocks.indexOf(id) >= 0 && (plainest == null || place < plainest)) plainest = place
    })
  })
  return textileLevel(TEXTILE_MACHINES.best[TEXTILE_FILLERS[plainest == null ? 0 : plainest].name])
}

var TextileTurns = Platform.isLoaded('mbd2') ? Java.loadClass('com.lowdragmc.mbd2.integration.create.machine.CreateRotationTrait') : null
function textileRpm(machine) {
  var rpm = 0
  machine.getRecipeLogicTraits().forEach(function (trait) {
    if (trait instanceof TextileTurns) rpm = Math.max(rpm, Math.abs(Number(trait.getLastSpeed())))
  })
  return rpm
}

var TextileStacks = Platform.isLoaded('handandhearth') ? Java.loadClass('dev.acemagex.handandhearth.api.Stacks') : null
var TextileItems = Java.loadClass('net.neoforged.neoforge.items.ItemHandlerHelper')
var TextileItemCaps = Java.loadClass('net.neoforged.neoforge.capabilities.Capabilities$ItemHandler')
var TextileBlocks = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').BLOCK
var TextileRL = Java.loadClass('net.minecraft.resources.ResourceLocation')

// The place behind the machine, on the ground its controller stands on: the frame is two blocks deep.
function textileBehind(machine) {
  var back = machine.getFrontFacing().get().getOpposite()
  return { pos: machine.getPos().relative(back).relative(back), side: machine.getFrontFacing().get() }
}

// Sends out what lies ready, as much as there is room for. True once nothing is left.
function textileSend(machine) {
  var store = machine.getTraitByName('out').storage, level = machine.getLevel(), left = false
  var behind = textileBehind(machine)
  for (var i = 0; i < store.getSlots(); i++) {
    var stack = store.getStackInSlot(i)
    if (stack.isEmpty()) continue
    var rest = stack.copy(), chest = null, heap = TEXTILE_HEAPS[String(stack.id)] || TEXTILE_MACHINES.heap
    if (String(level.getBlock(behind.pos).id) != heap) chest = level.getCapability(TextileItemCaps.BLOCK, behind.pos, behind.side)
    if (chest != null) rest = TextileItems.insertItemStacked(chest, rest, false)
    else if (TextileStacks != null && heap != 'none') rest = TextileStacks.pile(level, behind.pos, TextileBlocks.get(TextileRL.parse(heap)), rest, false)
    store.setStackInSlot(i, rest)
    if (!rest.isEmpty()) left = true
  }
  return !left
}

// Whether what a run takes is there: with an older Effluvia there is no byssus, and one missing item would cost every machine its recipes.
function textileRunThere(run) { return String(run.takes).charAt(0) == '#' || Item.exists(run.takes) }

ServerEvents.tags('block', function (event) {
  TEXTILE_FILLERS.forEach(function (tier) { event.add('faetouched:textile_filler', tier.blocks) })
})
ServerEvents.tags('item', function (event) {
  if (!textileMachinesThere()) return
  Object.keys(TEXTILE_MACHINES.machines).forEach(function (id) {
    TEXTILE_MACHINES.machines[id].runs.filter(textileRunThere).forEach(function (run) { event.add(id + '_takes', run.takes) })
  })
})

ServerEvents.recipes(function (event) {
  if (!textileMachinesThere()) return
  Object.keys(TEXTILE_MACHINES.machines).forEach(function (id) {
    var machine = TEXTILE_MACHINES.machines[id]
    machine.runs.filter(textileRunThere).forEach(function (run) {
      var recipe = event.recipes.faetouched[machine.type]().id(run.id).duration(run.ticks).inputItems(run.takes)
      run.gives.forEach(function (made) { recipe.outputItems(made.count + 'x ' + made.item) })
      recipe.rotationCondition(TEXTILE_MACHINES.rpm, 256, 0, 1000000)
    })
  })
  event.shaped('faetouched:scutcher', ['PBP', 'PCP'], { P: '#minecraft:planks', B: 'faetouched:scutching_board', C: 'create:andesite_casing' }).id('faetouched:scutcher')
  event.shaped('faetouched:hackler', ['PHP', 'PCP'], { P: '#minecraft:planks', H: 'faetouched:hackle', C: 'create:andesite_casing' }).id('faetouched:hackler')
  event.shaped('faetouched:reeler', ['PWP', 'PCP'], { P: '#minecraft:planks', W: 'faetouched:spinning_wheel', C: 'create:andesite_casing' }).id('faetouched:reeler')
  event.shaped('faetouched:textile_drum', ['SSS', 'HCH', 'SSS'], { S: '#minecraft:wooden_slabs', H: 'create:shaft', C: 'create:andesite_casing' }).id('faetouched:textile_drum')
})

if (Platform.isLoaded('mbd2')) {
  Object.keys(TEXTILE_MACHINES.machines).forEach(function (id) {
    function here(event) { return event.machine.getLevel() != null && !event.machine.getLevel().isClientSide() }
    function keep(machine, values) {
      var data = machine.getCustomData().copy()
      Object.keys(values).forEach(function (name) { data.putInt(name, values[name]) })
      machine.setCustomData(data)
    }

    MBDMachineEvents.onStructureFormed(id, function (e) {
      if (!here(e.event)) return
      var best = {}
      best[TEXTILE_BEST] = textileBest(e.event.machine)
      keep(e.event.machine, best)
    })

    // Faster at a higher speed.
    MBDMachineEvents.onBeforeRecipeModify(id, function (e) {
      var run = textileRun(String(e.event.recipe.id)), rpm = textileRpm(e.event.machine)
      if (run == null || rpm <= TEXTILE_MACHINES.rpm) return
      var recipe = e.event.recipe.copy()
      recipe.duration = Math.max(TEXTILE_MACHINES.least_ticks, Math.round(run.ticks * TEXTILE_MACHINES.rpm / rpm))
      e.event.setRecipe(recipe)
    })

    // A run begins only once all that was made before it is out, and remembers what goes in.
    MBDMachineEvents.onBeforeRecipeWorking(id, function (e) {
      if (!here(e.event)) return
      var machine = e.event.machine
      if (!textileSend(machine)) { e.event.setCanceled(true); return }
      var stalk = machine.getTraitByName('stalks').storage.getStackInSlot(0), was = {}
      was[TEXTILE_IN_GRADE] = Number(Qualia.read(stalk, TEXTILE_GRADE))
      was[TEXTILE_IN_QUALITY] = Number(Qualia.read(stalk, TEXTILE_QUALITY))
      keep(machine, was)
    })

    MBDMachineEvents.onRecipeFinish(id, function (e) {
      if (!here(e.event)) return
      var machine = e.event.machine, run = textileRun(String(e.event.recipe.id)), data = machine.getCustomData()
      if (run == null) return
      var store = machine.getTraitByName('out').storage, best = Math.max(1, Number(data.getInt(TEXTILE_BEST)))
      var grade = Number(data.getInt(TEXTILE_IN_GRADE)), quality = Number(data.getInt(TEXTILE_IN_QUALITY))
      for (var i = 0; i < store.getSlots(); i++) {
        var stack = store.getStackInSlot(i).copy()
        if (stack.isEmpty()) continue
        var made = run.gives.filter(function (one) { return one.item == String(stack.id) })[0]
        if (made == null) continue
        Qualia.setFromNumber(stack, TEXTILE_GRADE, grade)
        Qualia.setFromNumber(stack, TEXTILE_QUALITY, made.quality == 'best' ? best : made.quality == 'kept' ? Math.min(best, quality) : textileLevel(made.quality))
        store.setStackInSlot(i, stack)
      }
      textileSend(machine)
    })

    // What found no room goes out as soon as there is some.
    MBDMachineEvents.onTick(id, function (e) {
      var machine = e.event.machine
      if (Number(machine.getOffsetTimer()) % 20 != 0 || !here(e.event) || !machine.isFormed()) return
      textileSend(machine)
    })

    // A click with stalks puts them in. An empty hand, sneaking, takes everything out; not sneaking, it is told how things stand.
    MBDMachineEvents.onUseWithoutItem(id, function (e) {
      if (!here(e.event)) return
      var machine = e.event.machine, player = e.event.player, held = player.getMainHandItem()
      var stalks = machine.getTraitByName('stalks').storage, out = machine.getTraitByName('out').storage
      if (!held.isEmpty()) {
        var rest = TextileItems.insertItemStacked(stalks, held.copy(), false)
        if (rest.getCount() == held.getCount()) return
        player.setItemInHand('main_hand', rest)
        e.event.setInteractionResult('success')
        return
      }
      e.event.setInteractionResult('success')
      if (player.isShiftKeyDown()) {
        ;[stalks, out].forEach(function (store) {
          for (var i = 0; i < store.getSlots(); i++) {
            var taken = store.getStackInSlot(i).copy()
            store.setStackInSlot(i, Item.of('minecraft:air'))
            if (!taken.isEmpty()) TextileItems.giveItemToPlayer(player, taken)
          }
        })
        return
      }
      player.tell(textileSays(machine))
    })
  })
}

// How a machine stands, in one line: what is wrong first. Its name goes along as a part of its own, which the player's game puts
// into words: a server has no language to do it in.
function textileSays(machine) {
  function says(what) { return Text.joinSep(Text.empty(), [Text.of('The '), machine.getBlockState().getBlock().getName(), Text.of(what)]) }
  if (!machine.isFormed()) {
    var missing = typeof factoryMissing === 'function' ? factoryMissing(machine) : null
    // the right block and still not right: only a shaft can lie the wrong way
    if (/ stands (.+)\. Needed: \1\./.test(missing || '')) missing += ' It has to run from side to side.'
    return says(' is not whole. ' + (missing || '')).yellow()
  }
  var rpm = textileRpm(machine), stalks = machine.getTraitByName('stalks').storage.getStackInSlot(0)
  var out = machine.getTraitByName('out').storage, full = false
  for (var i = 0; i < out.getSlots(); i++) if (!out.getStackInSlot(i).isEmpty()) full = true
  if (rpm == 0) return says(' stands still: nothing turns its shaft, or too much hangs on it.').yellow()
  if (rpm < TEXTILE_MACHINES.rpm) return says(' turns too slowly: ' + rpm + ' RPM, and it needs ' + TEXTILE_MACHINES.rpm + '.').yellow()
  if (full) return says(' waits: there is no room behind it for what it made.').yellow()
  var best = TEXTILE_MACHINES.levels[Math.max(1, Number(machine.getCustomData().getInt(TEXTILE_BEST))) - 1]
  var at = machine.getRecipeLogics().some(function (logic) { return logic.isWorking() })
  return says((at ? ' is at work' : stalks.isEmpty() ? ' waits for something to work' : ' is about to begin') + '. With these fillers its work is ' + best + ' at best.').green()
}
