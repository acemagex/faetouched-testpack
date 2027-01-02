// Factories (issue 2): how the first one, the Bone Works, works. The page: knowledge/gameplay/factories.md; the machines:
// mbd2/machines/bone_works*.json; every number and all goods: kubejs/data/faetouched/factories.json.
//
//   intake --(raw goods -> 1 charge)--> hopper -> millstone (charge -> ground charge) -> hopper --> outlet (-> product)
//
// The controller runs the first and the last step, and only while the factory is whole. The middle one is Create's own
// millstone at work. A charge ground outside a factory is good for nothing but a factory's outlet, so there is no way
// round the building.
// A factory is of the tier of its plainest filler, so better ones help once all of them are better. The tier is found when it
// forms and kept in the controller's own data; each factory's yield by tier is in the data file.
// Goods are taken when a step begins, so what is being worked on is lost when the factory is broken, and nothing else.
//
// Not in normal play yet: the gate file minecraft/local/first-factory.json (startup_scripts/faetouched_factories.js).

var FACTORIES_ON = (function () {
  try {
    var text = String(JsonIO.readString('local/first-factory.json'))
    return text != 'null' && text.length > 0
  } catch (err) { return false }
})()
var FACTORY_FILE = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/factories.json')))
var BONE_WORKS = 'faetouched:bone_works'
var FACTORY_TIER = 'faetouched_tier' // in the controller's custom data: its tier's place in the file's list
var FACTORY_BETTER = 'faetouched_better' // and how many of its fillers are better than that

var FACTORY_TIER_OF = {} // block ID -> its tier's place in the list
FACTORY_FILE.fillers.forEach(function (tier, place) {
  tier.blocks.forEach(function (block) { FACTORY_TIER_OF[block] = place })
})

function factoryCount(machine) {
  var level = machine.getLevel(), places = []
  machine.getMultiblockState().getCache().forEach(function (pos) {
    var place = FACTORY_TIER_OF[String(level.getBlock(pos).id)]
    if (place != null) places.push(place)
  })
  var tier = places.reduce(function (a, b) { return Math.min(a, b) }, places.length ? FACTORY_FILE.fillers.length - 1 : 0)
  return { tier: tier, better: places.filter(function (place) { return place > tier }).length }
}
function factoryYield(it, tier) { return it.yield[FACTORY_FILE.fillers[tier].name] }

// How a block should be turned, by one property of its state.
var FACTORY_AXES = { x: 'west to east', y: 'up and down', z: 'north to south' }
function factoryTurn(property, value) {
  return property == 'facing' ? 'it should face ' + value : property == 'axis' ? 'its axis should run ' + FACTORY_AXES[value]
    : 'its ' + property + ' should be ' + value
}

// What keeps this factory from forming, in one line: the first wrong place, what stands there and what may, or how to turn
// it. Null once it has formed.
function factoryMissing(machine) {
  if (machine.isFormed()) return null
  var lock = machine.getPatternLock() // the same check runs by itself once a second, in another thread
  lock.lock()
  try {
    if (machine.checkPattern()) return 'Everything is in place.'
    var error = machine.getMultiblockState().error, pos = error == null ? null : error.getPos()
    if (pos == null) return 'Not checked yet.'
    var level = machine.getLevel(), fits = [], at = 'At ' + pos.getX() + ' ' + pos.getY() + ' ' + pos.getZ()
    var stands = String(level.getBlockState(pos).getBlock().getName().getString())
    var turned = factoryGaps(machine, String(level.getBlock(machine.getPos()).id).split(':')[1]).filter(function (gap) {
      return gap.turned.length > 0 && gap.x == pos.getX() && gap.y == pos.getY() && gap.z == pos.getZ()
    })[0]
    if (turned) {
      return at + ' the ' + stands + ' is turned the wrong way: '
        + turned.turned.map(function (property) { return factoryTurn(property, factoryProperty(turned.state, property)) }).join(', ') + '.'
    }
    error.getCandidates().forEach(function (stacks) {
      stacks.forEach(function (stack) {
        var name = String(stack.getHoverName().getString())
        if (fits.indexOf(name) < 0) fits.push(name)
      })
    })
    return at + ' stands ' + stands + '. Needed: ' + fits.join(' or ') + '.'
  } finally { lock.unlock() }
}

// The frame's schematic, which tools/mbd2-gen.js writes from the machine's own drawing: its size, how many of each block it
// holds and how many slots it leaves for fillers. Null if the file isn't there. A player gets it as the item that the loot
// table faetouched:factories/<name>_schematic gives, for chests, trades and quest rewards alike.
function factoryFrame(name) {
  var nbt = null
  try { nbt = NBTIO.read('schematics/uploaded/faetouched/' + name + '.nbt') } catch (err) { console.error('Factories: ' + err) }
  if (nbt == null) return null
  var size = [0, 1, 2].map(function (i) { return Number(nbt.getList('size', 3).getInt(i)) })
  var palette = nbt.getList('palette', 10), blocks = nbt.getList('blocks', 10), count = {}
  for (var i = 0; i < blocks.size(); i++) {
    var id = String(palette.getCompound(blocks.getCompound(i).getInt('state')).getString('Name'))
    count[id] = (count[id] || 0) + 1
  }
  return { size: size, blocks: count, slots: size[0] * size[1] * size[2] - Number(blocks.size()) }
}

if (FACTORIES_ON) {
  ServerEvents.tags('block', function (e) {
    FACTORY_FILE.fillers.forEach(function (tier) { e.add('faetouched:factory_filler', tier.blocks) })
  })
  ServerEvents.tags('item', function (e) {
    ['raw', 'charge', 'ground', 'product'].forEach(function (slot) { e.add(BONE_WORKS + '/' + slot, FACTORY_FILE.bone_works[slot]) })
  })

  ServerEvents.recipes(function (e) {
    var it = FACTORY_FILE.bone_works
    e.recipes.create.milling(it.ground, it.charge).processingTime(it.grind_ticks).id('faetouched:bone_works_grind')
    e.recipes.faetouched.bone_works_run().id('faetouched:bone_works_pack').duration(it.pack_ticks)
      .inputItems(it.raw_per_charge + 'x ' + it.raw).outputItems(it.charge)
    // first, so that goods leave before more come in
    e.recipes.faetouched.bone_works_run().id('faetouched:bone_works_unpack').duration(it.unpack_ticks).priority(1)
      .inputItems(it.ground).outputItems(factoryYield(it, 0) + 'x ' + it.product)
  })

  var FactoryModifier = Java.loadClass('com.lowdragmc.mbd2.api.recipe.content.ContentModifier')
  var FactoryIO = Java.loadClass('com.lowdragmc.mbd2.api.capability.recipe.IO')

  MBDMachineEvents.onStructureFormed(BONE_WORKS, function (e) {
    var machine = e.event.machine
    if (machine.getLevel().isClientSide()) return
    var count = factoryCount(machine), data = machine.getCustomData().copy()
    data.putInt(FACTORY_TIER, count.tier)
    data.putInt(FACTORY_BETTER, count.better)
    machine.setCustomData(data)
  })

  // A click on the controller says how the factory stands. A sneaking one starts the building mode
  // (faetouched_factory_ghosts.js).
  MBDMachineEvents.onUseWithoutItem(BONE_WORKS, function (e) {
    var machine = e.event.machine, player = e.event.player
    if (machine.getLevel().isClientSide() || player.isShiftKeyDown()) return
    var missing = factoryMissing(machine), it = FACTORY_FILE.bone_works, data = machine.getCustomData()
    if (missing != null) { player.tell(Text.of('The Bone Works is not whole. ' + missing).yellow()); return }
    var tier = Number(data.getInt(FACTORY_TIER)), better = Number(data.getInt(FACTORY_BETTER))
    player.tell(Text.of('The Bone Works stands, with ' + FACTORY_FILE.fillers[tier].name + ' parts: ' + it.raw_per_charge + ' bones give '
      + factoryYield(it, tier) + ' bone meal.' + (better > 0 ? ' ' + better + ' of its parts are better, which helps once all are.' : '')).green())
  })

  // The ports by hand: a click with goods puts them in, one with an empty hand takes out what lies there.
  var FactoryItems = Java.loadClass('net.neoforged.neoforge.items.ItemHandlerHelper')
  var factoryPort = function (event, into, from) {
    var machine = event.machine, player = event.player
    if (machine.getLevel().isClientSide() || player.isShiftKeyDown()) return
    var held = player.getMainHandItem(), moved = false
    if (held.isEmpty()) {
      from.forEach(function (name) {
        var store = machine.getTraitByName(name).storage
        for (var i = 0; i < store.getSlots(); i++) {
          var out = store.extractItem(i, 64, false)
          if (out.isEmpty()) continue
          FactoryItems.giveItemToPlayer(player, out)
          moved = true
        }
      })
    } else {
      into.forEach(function (name) {
        var before = held.getCount()
        held = FactoryItems.insertItemStacked(machine.getTraitByName(name).storage, held.copy(), false)
        if (held.getCount() != before) moved = true
      })
      if (moved) player.setItemInHand('main_hand', held)
    }
    if (moved) event.setInteractionResult('success')
  }
  MBDMachineEvents.onUseWithoutItem(BONE_WORKS + '_intake', function (e) { factoryPort(e.event, ['raw', 'charge'], ['raw']) })
  MBDMachineEvents.onUseWithoutItem(BONE_WORKS + '_outlet', function (e) { factoryPort(e.event, [], ['product']) })

  // The pack's guide book (client_scripts/faetouched_factory_guide.js), or null: Faetouched Fixes brings it, and may be older or
  // have it switched off.
  var factoryGuideBook = function () {
    if (!Platform.isLoaded('patchouli')) return null
    var books = Java.loadClass('vazkii.patchouli.common.book.BookRegistry').INSTANCE.books, found = null
    books.forEach(function (id, book) { if (String(id) == 'faetouched:guide') found = book.getBookItem() })
    return found
  }

  // /faetouched_factory kit: everything for one Bone Works.
  ServerEvents.commandRegistry(function (e) {
    var Commands = e.commands
    e.register(Commands.literal('faetouched_factory').requires(function (s) { return s.hasPermission(2) })
      .then(Commands.literal('kit').executes(function (ctx) {
        var player = ctx.source.getPlayerOrException(), frame = factoryFrame('bone_works')
        if (frame == null) { ctx.source.sendFailure(Text.of('The schematic is missing: run node tools/mbd2-gen.js and restart')); return 0 }
        ctx.source.getServer().runCommandSilent('loot give ' + player.getUuid() + ' loot faetouched:factories/bone_works_schematic')
        Object.keys(frame.blocks).forEach(function (id) { player.give(Item.of(id, frame.blocks[id])) })
        FACTORY_FILE.fillers.forEach(function (tier) { player.give(Item.of(tier.blocks[0], frame.slots)) })
        player.give(Item.of(FACTORY_FILE.bone_works.raw, 64))
        player.give(Item.of('create:creative_motor'))
        player.give(Item.of('create:cogwheel'))
        var book = factoryGuideBook()
        if (book != null) player.give(book)
        ctx.source.sendSystemMessage(Text.of('A schematic of the Bone Works, all its blocks, ' + frame.slots + ' parts of each tier for the open places, 64 bones, and a motor with a cogwheel for the back' + (book == null ? '.' : ', and the guide book.')))
        return 1
      })))
  })

  MBDMachineEvents.onBeforeRecipeModify(BONE_WORKS, function (e) {
    var recipe = e.event.recipe
    if (String(recipe.id) != 'faetouched:bone_works_unpack') return
    var it = FACTORY_FILE.bone_works
    var bonus = factoryYield(it, Number(e.event.machine.getCustomData().getInt(FACTORY_TIER))) - factoryYield(it, 0)
    if (bonus != 0) e.event.setRecipe(recipe.copy(FactoryModifier.addition(bonus), false, FactoryIO.OUT))
  })
}
