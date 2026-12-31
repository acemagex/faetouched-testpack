// B-107 Showcase: The Veilwright's Court (prototypes/test-world/showcase.md).
// Built on demand in faetouched:testlab via /testworld showcase, far from the test plots (z = 512).
// Every interaction handler returns at once outside faetouched:testlab, so a normal world is untouched.

var SC_DIM = 'faetouched:testlab'
var SC_X = 0
var SC_Y = -60
var SC_Z = 512

var SC_P = 'faetouched:showcase_purity'
var SC_T = 'faetouched:showcase_temper'
var SC_C = 'faetouched:showcase_cut'
var SC_M = 'faetouched:showcase_marks'
var SC_V = 'faetouched:showcase_vigour'

// Key interactive coordinates, shared by builder, click handlers and module S tests.
var SC_POS = {
  s2PureTank:   [SC_X + 24, SC_Y, SC_Z + 6],
  s2TurbidTank: [SC_X + 28, SC_Y, SC_Z + 6],
  s2BlendTank:  [SC_X + 26, SC_Y, SC_Z + 5],
  s2SplashLev:  [SC_X + 25, SC_Y + 1, SC_Z + 4],
  s2PourLev:    [SC_X + 27, SC_Y + 1, SC_Z + 4],
  s2ResetBtn:   [SC_X + 26, SC_Y + 1, SC_Z + 4],
  s2AlembicPure:   [SC_X + 24, SC_Y, SC_Z + 4],
  s2AlembicTurbid: [SC_X + 28, SC_Y, SC_Z + 4],
  s2SpoutTank:  [SC_X + 31, SC_Y + 2, SC_Z + 7],
  s2MixerBasin: [SC_X + 34, SC_Y, SC_Z + 6],

  s4SundialLev: [SC_X + 49, SC_Y + 1, SC_Z + 4],
  s4FaeAnvil:   [SC_X + 44, SC_Y, SC_Z + 7],
  s4FaeTank:    [SC_X + 43, SC_Y, SC_Z + 7],
  s4IronAnvil:  [SC_X + 55, SC_Y, SC_Z + 7],
  s4IronTank:   [SC_X + 56, SC_Y, SC_Z + 7],

  s7TimeLev:    [SC_X + 73, SC_Y + 1, SC_Z - 3],
  s7WeatherLev: [SC_X + 75, SC_Y + 1, SC_Z - 3],
  s7RankLev:    [SC_X + 77, SC_Y + 1, SC_Z - 3],

  s8Pedestal:   [SC_X + 85, SC_Y, SC_Z],
  s8Bell:       [SC_X + 85, SC_Y, SC_Z - 4],
  s8ArenaSpawn: [SC_X + 90, SC_Y, SC_Z]
}

function scSamePos(pos, arr) {
  return Number(pos.getX()) == arr[0] && Number(pos.getY()) == arr[1] && Number(pos.getZ()) == arr[2]
}

function scInLab(level) {
  return level != null && String(level.getDimension()) == SC_DIM
}

function scItem(id, count, props) {
  var st = Item.of(id, count || 1)
  if (typeof Qualia !== 'undefined' && props) {
    Object.keys(props).forEach(function (k) { Qualia.set(st, k, props[k]) })
  }
  return st
}

function scFluid(id, amount, props) {
  var fs = Fluid.of(id, amount)
  if (typeof Qualia !== 'undefined' && props) {
    Object.keys(props).forEach(function (k) { Qualia.set(fs, k, props[k]) })
  }
  return fs
}

function scFillTank(level, x, y, z, fluidStack) {
  var h = level.getCapability(TwFluidCaps.BLOCK, new TwBlockPos(x, y, z), null)
  if (h == null) return 0
  var cur = h.getFluidInTank(0)
  if (!cur.isEmpty()) h.drain(cur.copy(), TwFluidAction.EXECUTE)
  return Number(h.fill(fluidStack, TwFluidAction.EXECUTE))
}

function scReadTank(level, x, y, z) {
  var FluidStackClass = Java.loadClass('net.neoforged.neoforge.fluids.FluidStack')
  var h = level.getCapability(TwFluidCaps.BLOCK, new TwBlockPos(x, y, z), null)
  if (h == null) return FluidStackClass.EMPTY
  return h.getFluidInTank(0)
}

function scPutChest(level, x, y, z, items) {
  var be = level.getBlockEntity(new TwBlockPos(x, y, z))
  if (be == null) return
  for (var i = 0; i < items.length; i++) {
    if (items[i] != null) be.setItem(i, items[i])
  }
  be.setChanged()
}

function scTell(player, msg) {
  player.tell(Text.joinSep(Text.empty(), [Text.of('[Showcase] ').gold(), Text.of(msg).white()]))
}

function scSayQualia(carrier) {
  if (typeof Qualia === 'undefined') return 'plain'
  var lines = Qualia.lines(carrier)
  if (lines.size() == 0) return 'plain'
  var out = []
  for (var i = 0; i < lines.size(); i++) out.push(String(lines.get(i).getString()))
  return out.join(', ')
}

// --- Heddle script-registered rule types ---

if (typeof HeddleEvents !== 'undefined') {
  HeddleEvents.registerTypes(function (event) {
    // True when any minecraft:iron_block stands within 4 blocks of the context's position.
    event.condition('faetouched:showcase_iron_shadow', function (ctx, settings) {
      var pos = ctx.position().orElse(null)
      if (pos == null) return false
      var lvl = ctx.level() // kubejs-lint-ignore level: Heddle RuleContext.level(), not Entity.level()
      var radius = settings && settings.radius ? Number(settings.radius) : 4
      var bx = Number(pos.getX()), by = Number(pos.getY()), bz = Number(pos.getZ())
      for (var dx = -radius; dx <= radius; dx++) {
        for (var dy = -2; dy <= 3; dy++) {
          for (var dz = -radius; dz <= radius; dz++) {
            var st = lvl.getBlockState(new TwBlockPos(bx + dx, by + dy, bz + dz))
            if (twBlockId(st) == 'minecraft:iron_block') return true
          }
        }
      }
      return false
    })

    // Hunter rank stand-in (0..100), toggled by the Station 7 lever and tests.
    event.quantity('faetouched:showcase_rank', function (ctx, settings) {
      var srv = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
      return srv == null ? 0 : Number(srv.persistentData.getDouble('showcase_rank'))
    })
  })
}

// --- Entity change event (only in faetouched:testlab) ---

if (typeof QualiaEvents !== 'undefined') {
  QualiaEvents.entityChanged(function (e) {
    var ent = e.entity
    if (ent == null || !scInLab(ent.level)) return
    var srv = ent.level.getServer()
    if (srv == null) return
    if (e.quale == SC_M && String(TwRegistries.ENTITY_TYPE.getKey(ent.getEntityType())) == 'minecraft:cow') {
      if (Qualia.test(ent, SC_M, 'has', 'moonlit')) {
        var players = srv.getPlayerList().getPlayers()
        for (var i = 0; i < players.size(); i++) {
          var p = players.get(i)
          if (scInLab(p.level)) scTell(p, 'A fae-touched calf gained the moonlit mark! Look for its glowing stripes and aura.')
        }
      }
    }
  })
}

// --- Player respawn report for the Station 8 Mortality Rite ---

PlayerEvents.respawned(function (event) {
  if (typeof Qualia === 'undefined') return
  var player = event.player
  if (!player.persistentData.getBoolean('showcase_mortality_rite')) return
  var beforeV = String(player.persistentData.getString('showcase_before_vigour'))
  var beforeM = String(player.persistentData.getString('showcase_before_marks'))
  player.persistentData.remove('showcase_mortality_rite')
  player.persistentData.remove('showcase_before_vigour')
  player.persistentData.remove('showcase_before_marks')
  event.server.scheduleInTicks(2, function () {
    var afterV = Qualia.isStored(player, SC_V) ? Qualia.written(player, SC_V) : 'none'
    var afterM = Qualia.isStored(player, SC_M) ? Qualia.written(player, SC_M) : 'none'
    scTell(player, 'Mortality Rite complete! Vigour: ' + beforeV + ' -> ' + afterV
      + ' (halved via on_death keep+then), health ' + player.getHealth() + '/' + player.getMaxHealth()
      + '; Marks: ' + beforeM + ' -> ' + afterM + ' (cleared on death).')
  })
})

// --- Drinking a Moonlit Draught (Station 2 -> Player Entity Carrier) ---

ItemEvents.foodEaten('minecraft:honey_bottle', function (event) {
  if (typeof Qualia === 'undefined') return
  var ent = event.entity
  if (ent == null || !scInLab(ent.level)) return
  var stack = event.item
  var vig = Number(Qualia.read(stack, SC_V))
  var pur = Number(Qualia.read(stack, SC_P))
  if (vig <= 0 && pur <= 0) return
  var grant = vig > 0 ? vig : Math.min(10, Math.round(pur) / 10)
  Qualia.setFromNumber(ent, SC_V, grant)
  if (Qualia.test(stack, SC_M, 'has', 'moonlit')) Qualia.add(ent, SC_M, 'moonlit')
  if (String(TwRegistries.ENTITY_TYPE.getKey(ent.getEntityType())) == 'minecraft:player') {
    scTell(ent, 'You drank a Moonlit Draught! Your person now carries: ' + scSayQualia(ent) + '.')
  }
})

// --- Shearing graded Sheep at Station 3 ---

ItemEvents.entityInteracted('minecraft:shears', function (event) {
  if (typeof Qualia === 'undefined') return
  if (String(event.hand) != 'MAIN_HAND') return
  var player = event.entity
  var target = event.target
  if (player == null || target == null || !scInLab(player.level)) return
  if (String(TwRegistries.ENTITY_TYPE.getKey(target.getEntityType())) != 'minecraft:sheep') return
  if (!Qualia.isStored(target, SC_V)) return
  var sheared = false
  try {
    if (typeof target.isSheared == 'function' && target.isSheared()) {
      scTell(player, 'This sheep has already been sheared — wait for its wool to regrow or shear another.')
      return
    }
    var vig = Number(Qualia.read(target, SC_V))
    var cut = vig >= 7.0 ? 'clean' : (vig >= 3.0 ? 'fair' : 'rough')
    var wool = Item.of('minecraft:white_wool', 2)
    Qualia.setFromNumber(wool, SC_V, vig)
    if (cut != 'rough') Qualia.set(wool, SC_C, cut)
    if (Qualia.test(target, SC_M, 'has', 'moonlit')) Qualia.add(wool, SC_M, 'moonlit')
    if (Qualia.test(target, SC_M, 'has', 'cold_iron')) Qualia.add(wool, SC_M, 'cold_iron')
    if (typeof target.setSheared == 'function') target.setSheared(true)
    player.give(wool)
    scTell(player, 'Sheared 2 graded wool (' + scSayQualia(wool) + '). Carry it to Station 6 (The Tailor\'s Loom)!')
    sheared = true
  } catch (err) {
    console.error('[showcase] shearing sheep failed: ' + err)
  }
  if (sheared) event.cancel()   // outside the try: cancel() ends the handler by throwing, and the catch would swallow it
})

// --- Loot table rolling helper (Stations 7 & 8) ---

function scRollLoot(server, level, tableId, dyingEntity, attacker, weapon) {
  var LootParamsBuilder = Java.loadClass('net.minecraft.world.level.storage.loot.LootParams$Builder')
  var LCP = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParams')
  var ParamSetBuilder = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParamSet$Builder')
  var ResourceKey = Java.loadClass('net.minecraft.resources.ResourceKey')
  var Registries = Java.loadClass('net.minecraft.core.registries.Registries')
  var pset = new ParamSetBuilder()
    .optional(LCP.ORIGIN)
    .optional(LCP.THIS_ENTITY)
    .optional(LCP.ATTACKING_ENTITY)
    .optional(LCP.LAST_DAMAGE_PLAYER)
    .optional(LCP.TOOL)
    .build()
  var lt = server.reloadableRegistries().getLootTable(ResourceKey.create(Registries.LOOT_TABLE, twRl(tableId)))
  var b = new LootParamsBuilder(level)
    .withParameter(LCP.ORIGIN, dyingEntity.position())
    .withParameter(LCP.THIS_ENTITY, dyingEntity)
  if (attacker != null) {
    b.withOptionalParameter(LCP.ATTACKING_ENTITY, attacker)
    if (String(TwRegistries.ENTITY_TYPE.getKey(attacker.getEntityType())) == 'minecraft:player') b.withOptionalParameter(LCP.LAST_DAMAGE_PLAYER, attacker)
  }
  if (weapon != null && !weapon.isEmpty()) b.withOptionalParameter(LCP.TOOL, weapon)
  return lt.getRandomItems(b.create(pset))
}

function scDropAt(level, ent, stack) {
  var ItemEntity = Java.loadClass('net.minecraft.world.entity.item.ItemEntity')
  level.addFreshEntity(new ItemEntity(level, Number(ent.getX()), Number(ent.getY()) + 0.5, Number(ent.getZ()), stack))
}

EntityEvents.death('minecraft:goat', function (event) {
  if (typeof Qualia === 'undefined') return
  var ent = event.entity
  if (ent == null || !scInLab(ent.level)) return
  if (!Qualia.isStored(ent, SC_V)) return
  try {
    var srv = ent.level.getServer()
    var attacker = event.source ? event.source.getActual() : null
    var weapon = attacker && typeof attacker.getMainHandItem == 'function' ? attacker.getMainHandItem() : TwItemStack.EMPTY
    var drops = scRollLoot(srv, ent.level, 'faetouched:showcase_quarry_loot', ent, attacker, weapon)
    var summary = []
    for (var i = 0; i < drops.size(); i++) {
      var st = drops.get(i)
      scDropAt(ent.level, ent, st)
      summary.push(twItemId(st) + ' (' + scSayQualia(st) + ')')
    }
    if (attacker != null && String(TwRegistries.ENTITY_TYPE.getKey(attacker.getEntityType())) == 'minecraft:player') {
      scTell(attacker, 'Quarry slain! Heddle loot table dropped: ' + summary.join('; ') + '.')
    }
  } catch (err) {
    console.error('[showcase] quarry loot failed: ' + err)
  }
})

EntityEvents.death('minecraft:iron_golem', function (event) {
  if (typeof Qualia === 'undefined') return
  var ent = event.entity
  if (ent == null || !scInLab(ent.level)) return
  if (!Qualia.isStored(ent, SC_V)) return
  try {
    var srv = ent.level.getServer()
    var attacker = event.source ? event.source.getActual() : null
    var weapon = attacker && typeof attacker.getMainHandItem == 'function' ? attacker.getMainHandItem() : TwItemStack.EMPTY
    var drops = scRollLoot(srv, ent.level, 'faetouched:showcase_sentinel_loot', ent, attacker, weapon)
    var summary = []
    for (var i = 0; i < drops.size(); i++) {
      var st = drops.get(i)
      scDropAt(ent.level, ent, st)
      summary.push(twItemId(st) + ' (' + scSayQualia(st) + ')')
    }
    if (attacker != null && String(TwRegistries.ENTITY_TYPE.getKey(attacker.getEntityType())) == 'minecraft:player') {
      scTell(attacker, 'The Veil Sentinel falls! Trophy dropped: ' + summary.join('; ') + '.')
    }
  } catch (err) {
    console.error('[showcase] sentinel loot failed: ' + err)
  }
})

// --- Interactive benches, levers and pedestals ---

function scBlendStep(level, player, pourMb) {
  var HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi')
  var bp = SC_POS.s2BlendTank
  var cur = scReadTank(level, bp[0], bp[1], bp[2])
  if (cur.isEmpty()) {
    scTell(player, 'Blending vat is empty — press the reset button to refill it.')
    return
  }
  var incoming = scFluid('faetouched:moonwater', pourMb, { 'faetouched:showcase_purity': 25, 'faetouched:showcase_marks': ['dusk', 'faint_ward'] })
  var before = scSayQualia(cur)
  var res = HeddleApi.mergers().mergeFluids(cur.copy(), incoming)
  if (!res.isPresent()) {
    scTell(player, 'Heddle refused to merge those fluids.')
    return
  }
  var merged = res.get()
  var capped = merged.getAmount() > 8000 ? merged.copyWithAmount(8000) : merged
  scFillTank(level, bp[0], bp[1], bp[2], capped)
  var share = Math.round((pourMb * 100) / (Number(cur.getAmount()) + pourMb))
  scTell(player, 'Poured ' + pourMb + ' mB turbid Moonwater (' + share + '% share, threshold 20%). Vat: [' + before + '] -> [' + scSayQualia(capped) + ']. Look at the tank with Jade!')
}

function scRunAlembic(level, player, tankPos, held) {
  var MadeEvent = Java.loadClass('dev.acemagex.heddle.api.MadeEvent')
  var ArrayList = Java.loadClass('java.util.ArrayList')
  if (twItemId(held) != 'faetouched:silver_ingot') {
    scTell(player, 'Hold a Silver Ingot (from Station 1 or the chest) and right-click this Alembic to distil a Moonlit Draught.')
    return
  }
  var bath = scReadTank(level, tankPos[0], tankPos[1], tankPos[2])
  if (bath.isEmpty()) {
    scTell(player, 'The Moonwater tank beside this Alembic is empty.')
    return
  }
  var oneSilver = held.copyWithCount(1)
  var bathPortion = bath.copyWithAmount(Math.min(Number(bath.getAmount()), 500))
  var elixir = Item.of('minecraft:honey_bottle', 1)
  var dross = Item.of('faetouched:lead_nugget', 1)
  var outs = Heddle.outputs().item('elixir', elixir).item('dross', dross).build()
  var ctx = Heddle.context(level)
    .actor(player)
    .itemSubject('metal', oneSilver)
    .fluidSubject('bath', bathPortion)
    .build()
  var inItems = new ArrayList(); inItems.add(oneSilver)
  var inFluids = new ArrayList(); inFluids.add(bathPortion)
  var done = MadeEvent.post(twRl('faetouched:showcase_alembic'), inItems, inFluids, outs, ctx)
  var outElixir = done.item('elixir').get()
  var outDross = done.item('dross').get()
  if (!player.isCreative()) held.shrink(1)
  player.give(outElixir)
  player.give(outDross)
  scTell(player, 'Alembic distilled two named slots! Elixir: ' + scSayQualia(outElixir) + ' | Dross: ' + scSayQualia(outDross) + '. Drink the draught or save it for the Finale!')
}

function scRunQuench(level, player, anvilPos, tankPos, held) {
  var MadeEvent = Java.loadClass('dev.acemagex.heddle.api.MadeEvent')
  var ArrayList = Java.loadClass('java.util.ArrayList')
  if (twItemId(held) != 'minecraft:iron_sword') {
    scTell(player, 'Hold your forged Iron Sword (from the crafting table beside you) and right-click this Anvil to quench it.')
    return
  }
  var tankFluid = scReadTank(level, tankPos[0], tankPos[1], tankPos[2])
  var pos = new TwBlockPos(anvilPos[0], anvilPos[1], anvilPos[2])
  var hearthPos = new TwBlockPos(anvilPos[0], anvilPos[1] - 1, anvilPos[2])
  var bladeIn = held.copyWithCount(1)
  var bladeOut = held.copyWithCount(1)
  var quenchPortion = tankFluid.isEmpty() ? Fluid.of('minecraft:water', 250) : tankFluid.copyWithAmount(Math.min(Number(tankFluid.getAmount()), 500))
  var ctx = Heddle.context(level)
    .position(pos)
    .actor(player)
    .item(bladeIn)
    .itemSubject('blade', bladeIn)
    .fluidSubject('quench', quenchPortion)
    .blockSubject('hearth', hearthPos)
    .build()
  var inItems = new ArrayList(); inItems.add(bladeIn)
  var inFluids = new ArrayList(); inFluids.add(quenchPortion)
  var outs = Heddle.outputs().item(bladeOut).build()
  var res = MadeEvent.post(twRl('faetouched:showcase_quench'), inItems, inFluids, outs, ctx)
  var forged = res.items().get(0)

  // Follow-up Heddle outcome: cold iron shadow stamps cold_iron; clean moonlit silver earns wightbane.
  var shadowCond = Heddle.condition({ type: 'faetouched:showcase_iron_shadow', reason: 'The iron shadow stills the quench!' })
  var inShadow = Heddle.test(shadowCond, ctx)
  var postOutcome = Heddle.outcome({
    type: 'if',
    condition: { type: 'faetouched:showcase_iron_shadow' },
    then: { type: 'qualia:set_quale', quale: SC_M, carrier: 'item', mode: 'add', value: 'cold_iron' },
    else: {
      type: 'if',
      condition: {
        type: 'all',
        conditions: [
          { type: 'qualia:quale_is', quale: SC_M, carrier: 'item', has: ['silvered', 'moonlit'] },
          { type: 'qualia:quale_is', quale: SC_T, carrier: 'item', at_least: 'spring' }
        ]
      },
      then: { type: 'qualia:set_quale', quale: SC_M, carrier: 'item', mode: 'add', value: 'wightbane' }
    }
  })
  var postCtx = Heddle.context(level).position(pos).actor(player).item(forged).build()
  var postOuts = Heddle.outputs().item(forged).build()
  Heddle.apply(postOutcome, postCtx, postOuts)
  var finalBlade = postOuts.items().get(0)
  player.setMainHandItem(finalBlade)
  if (inShadow) {
    scTell(player, 'Iron Shadow detected! Cold iron stilled the quench -> ' + scSayQualia(finalBlade) + '.')
  } else {
    scTell(player, 'Blade quenched in open air! Result -> ' + scSayQualia(finalBlade) + '. Flip the Sundial Lever and hover it to watch its tooltip shift day vs night!')
  }
}

function scSummonSentinel(server, level, player, held) {
  if (twItemId(held) != 'faetouched:starfall_iron_ingot') {
    scTell(player, 'Hold a Starfall Iron Ingot (from Station 7\'s quarry or the contrast chest) and right-click this Offering Pedestal.')
    return
  }
  var pur = Number(Qualia.read(held, SC_P))
  var pVig = Number(Qualia.read(player, SC_V))
  var hasMoon = Qualia.test(held, SC_M, 'has', 'moonlit')
  var score = Math.min(1.0, Math.max(0.05, (pur / 100.0) * 0.7 + (pVig / 10.0) * 0.25 + (hasMoon ? 0.1 : 0)))
  // Clear any prior Sentinel before summoning the new one.
  twCmd(server, SC_DIM, 'kill @e[tag=showcase_sentinel]')
  var sp = SC_POS.s8ArenaSpawn
  var EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
  var golem = EntityType.IRON_GOLEM.create(level)
  golem.setPos(sp[0] + 0.5, sp[1], sp[2] + 0.5)
  golem.addTag('showcase_entity')
  golem.addTag('showcase_sentinel')
  golem.setPersistenceRequired()
  level.addFreshEntity(golem)
  // Score -> Sentinel vigour via qualia:set_quale_from_score!
  var scoreOutcome = Heddle.outcome([
    { type: 'qualia:set_quale_from_score', quale: SC_V, carrier: 'entity' },
    {
      type: 'if',
      condition: { type: 'compare', left: { type: 'score' }, op: '>=', right: 0.5 },
      then: { type: 'qualia:set_quale', quale: SC_M, carrier: 'entity', value: ['moonlit', 'silvered'] },
      else: { type: 'qualia:set_quale', quale: SC_M, carrier: 'entity', value: ['cold_iron'] }
    }
  ])
  var sCtx = Heddle.context(level).entity(golem).actor(player).score(score).build()
  Heddle.apply(scoreOutcome, sCtx, Heddle.outputs().build())
  if (!player.isCreative()) held.shrink(1)
  scTell(player, (score >= 0.5 ? 'An Awakened Veil Sentinel' : 'A Stunted Iron Husk')
    + ' manifests (offering score ' + Math.round(score * 100) + '%)! Carries: ' + scSayQualia(golem)
    + '. Max health: ' + golem.getMaxHealth() + '.')
}

BlockEvents.rightClicked(function (e) {
  if (e.level.isClientSide() || String(e.hand) != 'MAIN_HAND') return
  if (!scInLab(e.level)) return
  if (typeof Qualia === 'undefined' || typeof Heddle === 'undefined') return
  var pos = e.block.pos
  var player = e.entity
  var level = e.level
  var server = level.getServer()
  var held = e.item
  var used = false   // the click worked a station: cancelled after the try, since cancel() ends the handler by throwing

  try {
    // Station 2: blending levers & reset button
    if (scSamePos(pos, SC_POS.s2SplashLev)) { scBlendStep(level, player, 200); return }
    if (scSamePos(pos, SC_POS.s2PourLev)) { scBlendStep(level, player, 1000); return }
    if (scSamePos(pos, SC_POS.s2ResetBtn)) {
      scFillTank(level, SC_POS.s2BlendTank[0], SC_POS.s2BlendTank[1], SC_POS.s2BlendTank[2],
        scFluid('faetouched:moonwater', 2000, { 'faetouched:showcase_purity': 90, 'faetouched:showcase_marks': ['moonlit', 'strong_ward'] }))
      scTell(player, 'Blending vat reset to 2,000 mB Pure Moonwater (Purity 90%, moonlit, strong_ward).')
      return
    }
    if (scSamePos(pos, SC_POS.s2AlembicPure)) { scRunAlembic(level, player, SC_POS.s2PureTank, held); used = true }
    if (scSamePos(pos, SC_POS.s2AlembicTurbid)) { scRunAlembic(level, player, SC_POS.s2TurbidTank, held); used = true }

    // Station 4: Sundial lever & Quench anvils
    if (scSamePos(pos, SC_POS.s4SundialLev) || scSamePos(pos, SC_POS.s7TimeLev)) {
      var nowTime = Number(level.getLevelData().getDayTime()) % 24000
      var toNight = nowTime < 13000 || nowTime >= 23000
      server.runCommandSilent('time set ' + (toNight ? 18000 : 6000))
      scTell(player, 'Time shifted to ' + (toNight ? 'MIDNIGHT (18000)' : 'NOON (6000)') + '. Hover your moonlit blade or dispense a quarry to see the difference!')
      return
    }
    if (scSamePos(pos, SC_POS.s4FaeAnvil)) { scRunQuench(level, player, SC_POS.s4FaeAnvil, SC_POS.s4FaeTank, held); used = true }
    if (scSamePos(pos, SC_POS.s4IronAnvil)) { scRunQuench(level, player, SC_POS.s4IronAnvil, SC_POS.s4IronTank, held); used = true }

    // Station 7: Weather & Hunter Rank levers
    if (scSamePos(pos, SC_POS.s7WeatherLev)) {
      var rain = !level.isRaining()
      server.runCommandSilent(rain ? 'weather rain 6000' : 'weather clear 6000')
      scTell(player, 'Weather set to ' + (rain ? 'RAIN' : 'CLEAR') + '.')
      return
    }
    if (scSamePos(pos, SC_POS.s7RankLev)) {
      var curRank = Number(server.persistentData.getDouble('showcase_rank'))
      var nextRank = curRank >= 50 ? 0 : 100
      server.persistentData.putDouble('showcase_rank', nextRank)
      server.runCommandSilent('scoreboard objectives add showcase_bonus dummy')
      server.runCommandSilent('scoreboard players set ' + player.getGameProfile().getName() + ' showcase_bonus ' + (nextRank >= 50 ? 20 : 0))
      scTell(player, 'Hunter Rank set to ' + nextRank + ' (scoreboard showcase_bonus ' + (nextRank >= 50 ? 20 : 0) + '). Dispense a quarry to compare!')
      return
    }

    // Station 8: Offering Pedestal & Mortality Bell
    if (scSamePos(pos, SC_POS.s8Pedestal)) { scSummonSentinel(server, level, player, held); used = true }
    if (scSamePos(pos, SC_POS.s8Bell)) {
      if (!Qualia.isStored(player, SC_V) && !Qualia.isStored(player, SC_M)) {
        scTell(player, 'You carry no showcase vigour or marks yet — drink a Station 2 Moonlit Draught first, then ring this bell to watch Vigour halve and Marks clear on respawn!')
        return
      }
      player.persistentData.putBoolean('showcase_mortality_rite', true)
      player.persistentData.putString('showcase_before_vigour', Qualia.isStored(player, SC_V) ? Qualia.written(player, SC_V) : 'none')
      player.persistentData.putString('showcase_before_marks', Qualia.isStored(player, SC_M) ? Qualia.written(player, SC_M) : 'none')
      server.runCommandSilent('kill ' + player.getGameProfile().getName())
      used = true
    }
  } catch (err) {
    console.error('[showcase] right-click handler failed: ' + err)
  }
  if (used) e.cancel()
})

// --- Courtyard Builder (/testworld showcase) ---

function scLabel(server, x, y, z, text) {
  twCmd(server, SC_DIM, 'summon minecraft:text_display ' + (x + 0.5) + ' ' + y + ' ' + (z + 0.5)
    + ' {billboard:"center",alignment:"center",Tags:["showcase_entity"],text:\'"' + text.replace(/"/g, '') + '"\'}')
}

function scSet(server, x, y, z, block) {
  twCmd(server, SC_DIM, 'setblock ' + x + ' ' + y + ' ' + z + ' ' + block + ' replace')
}

function scFill(server, x1, y1, z1, x2, y2, z2, block) {
  twCmd(server, SC_DIM, 'fill ' + x1 + ' ' + y1 + ' ' + z1 + ' ' + x2 + ' ' + y2 + ' ' + z2 + ' ' + block)
}

function scSummonAnimal(level, entityId, x, y, z, props, extraTag) {
  var et = TwRegistries.ENTITY_TYPE.get(twRl(entityId))
  var e = et.create(level)
  if (e == null) return null
  e.setPos(x + 0.5, y, z + 0.5)
  e.addTag('showcase_entity')
  if (extraTag) e.addTag(extraTag)
  if (typeof e.setPersistenceRequired == 'function') e.setPersistenceRequired()
  level.addFreshEntity(e)
  if (typeof Qualia !== 'undefined' && props) {
    Object.keys(props).forEach(function (k) { Qualia.set(e, k, props[k]) })
  }
  return e
}

function scBuildBlocks(server) {
  var X = SC_X, Y = SC_Y, Z = SC_Z
  // Clear prior entities and air volume in manageable fill slices.
  twCmd(server, SC_DIM, 'kill @e[tag=showcase_entity]')
  scFill(server, X - 2, Y, Z - 13, X + 48, Y + 8, Z + 13, 'minecraft:air')
  scFill(server, X + 49, Y, Z - 13, X + 96, Y + 8, Z + 13, 'minecraft:air')

  // Courtyard foundation & promenade
  scFill(server, X - 2, Y - 1, Z - 12, X + 48, Y - 1, Z + 12, 'minecraft:polished_deepslate')
  scFill(server, X + 49, Y - 1, Z - 12, X + 96, Y - 1, Z + 12, 'minecraft:polished_deepslate')
  scFill(server, X, Y - 1, Z - 2, X + 83, Y - 1, Z + 2, 'minecraft:stone_bricks')

  // Low border curb and lantern pillars along the promenade
  scFill(server, X - 2, Y, Z - 12, X + 48, Y, Z - 12, 'minecraft:polished_deepslate_wall')
  scFill(server, X + 49, Y, Z - 12, X + 96, Y, Z - 12, 'minecraft:polished_deepslate_wall')
  scFill(server, X - 2, Y, Z + 12, X + 48, Y, Z + 12, 'minecraft:polished_deepslate_wall')
  scFill(server, X + 49, Y, Z + 12, X + 96, Y, Z + 12, 'minecraft:polished_deepslate_wall')
  var lanterns = [4, 18, 32, 46, 60, 74]
  lanterns.forEach(function (lx) {
    scSet(server, X + lx, Y, Z - 3, 'minecraft:chiseled_stone_bricks')
    scSet(server, X + lx, Y + 1, Z - 3, 'minecraft:lantern')
    scSet(server, X + lx, Y, Z + 3, 'minecraft:chiseled_stone_bricks')
    scSet(server, X + lx, Y + 1, Z + 3, 'minecraft:lantern')
  })

  // Entrance welcome arch
  scLabel(server, X + 3, Y + 3.2, Z, 'THE VEILWRIGHT\'S COURT - Walk east through Stations 1 to 8')

  // --- Station 1: Ore Yard & Assay Bench ---
  scFill(server, X + 6, Y - 1, Z - 10, X + 16, Y - 1, Z - 3, 'minecraft:spruce_planks')
  scSet(server, X + 10, Y, Z - 5, 'minecraft:crafting_table')
  scSet(server, X + 12, Y, Z - 5, 'minecraft:stonecutter[facing=south]')
  scSet(server, X + 14, Y, Z - 5, 'minecraft:furnace[facing=south]')
  scSet(server, X + 8, Y, Z - 5, 'create:depot')
  scSet(server, X + 8, Y, Z - 7, 'create:item_vault')
  scSet(server, X + 10, Y, Z - 3, 'minecraft:chest[facing=south]')
  scLabel(server, X + 11, Y + 3.0, Z - 6, 'S1: Ore Yard - Refine 2 Galena + Coal; Stonecut pure ingot; compare plain Furnace')
  scLabel(server, X + 14, Y + 1.8, Z - 5, 'Plain Furnace (strips qualia)')

  // --- Station 2: Moonwell & Alchemical Basin ---
  scFill(server, X + 21, Y - 1, Z + 3, X + 37, Y - 1, Z + 10, 'minecraft:stone_bricks')
  scSet(server, X + 22, Y, Z + 4, 'minecraft:chest[facing=north]')
  scSet(server, X + 24, Y, Z + 6, 'create:fluid_tank')
  scSet(server, X + 28, Y, Z + 6, 'create:fluid_tank')
  scSet(server, X + 26, Y, Z + 5, 'create:fluid_tank')
  scSet(server, X + 25, Y, Z + 4, 'minecraft:chiseled_stone_bricks')
  scSet(server, X + 25, Y + 1, Z + 4, 'minecraft:lever[face=floor,facing=north]')
  scSet(server, X + 26, Y, Z + 4, 'minecraft:chiseled_stone_bricks')
  scSet(server, X + 26, Y + 1, Z + 4, 'minecraft:stone_button[face=floor,facing=north]')
  scSet(server, X + 27, Y, Z + 4, 'minecraft:chiseled_stone_bricks')
  scSet(server, X + 27, Y + 1, Z + 4, 'minecraft:lever[face=floor,facing=north]')
  scSet(server, X + 24, Y, Z + 4, 'minecraft:cauldron')
  scSet(server, X + 28, Y, Z + 4, 'minecraft:cauldron')
  // Create Spout + Depot fed by Pure Moonwater tank (motor faces north into z-axis cogwheel)
  scSet(server, X + 31, Y + 2, Z + 7, 'create:fluid_tank')
  scSet(server, X + 31, Y + 2, Z + 6, 'create:mechanical_pump[facing=north]')
  scSet(server, X + 32, Y + 2, Z + 6, 'create:cogwheel[axis=z]')
  scSet(server, X + 32, Y + 2, Z + 7, 'create:creative_motor[facing=north]{ScrollValue:64}')
  scSet(server, X + 31, Y + 2, Z + 5, 'create:spout')
  scSet(server, X + 31, Y, Z + 5, 'create:depot')
  // Create Mechanical Mixer + Basin
  scSet(server, X + 34, Y, Z + 6, 'create:basin')
  scSet(server, X + 34, Y + 2, Z + 6, 'create:mechanical_mixer')
  scSet(server, X + 35, Y + 2, Z + 6, 'create:cogwheel[axis=y]')
  scSet(server, X + 35, Y + 1, Z + 6, 'create:creative_motor[facing=up]{ScrollValue:64}')
  scLabel(server, X + 28, Y + 3.4, Z + 6, 'S2: Moonwell - Blend levers (9% vs 33% share), click Alembic with Silver, or use Spout & Mixer')
  scLabel(server, X + 24, Y + 1.8, Z + 4, 'Pure Alembic')
  scLabel(server, X + 28, Y + 1.8, Z + 4, 'Turbid Alembic')
  scLabel(server, X + 25, Y + 2.1, Z + 4, 'Splash 200mB')
  scLabel(server, X + 27, Y + 2.1, Z + 4, 'Pour 1000mB')

  // --- Station 3: Fae-Touched Paddock ---
  scFill(server, X + 36, Y - 1, Z - 11, X + 55, Y - 1, Z - 3, 'minecraft:grass_block')
  // Outer fence perimeter
  scFill(server, X + 36, Y, Z - 11, X + 55, Y, Z - 11, 'minecraft:oak_fence')
  scFill(server, X + 36, Y, Z - 4, X + 55, Y, Z - 4, 'minecraft:oak_fence')
  scFill(server, X + 36, Y, Z - 11, X + 36, Y, Z - 4, 'minecraft:oak_fence')
  scFill(server, X + 45, Y, Z - 11, X + 45, Y, Z - 4, 'minecraft:oak_fence')
  scFill(server, X + 51, Y, Z - 11, X + 51, Y, Z - 4, 'minecraft:oak_fence')
  scFill(server, X + 55, Y, Z - 11, X + 55, Y, Z - 4, 'minecraft:oak_fence')
  scSet(server, X + 40, Y, Z - 4, 'minecraft:oak_fence_gate[facing=south]')
  scSet(server, X + 48, Y, Z - 4, 'minecraft:oak_fence_gate[facing=south]')
  // Viewing wall in front of the silver cow to show client glow through stone
  scFill(server, X + 37, Y, Z - 4, X + 39, Y + 2, Z - 4, 'minecraft:stone_bricks')
  scSet(server, X + 45, Y, Z - 3, 'minecraft:chest[facing=south]')
  scLabel(server, X + 45, Y + 3.2, Z - 7, 'S3: Fae Paddock - Breed Silver + Dusk Cows (Wheat); Shear Moonlit Ram for graded Wool')
  scLabel(server, X + 38, Y + 2.9, Z - 4, 'Glow seen through wall')

  // --- Station 4: Quench Forge & Iron Shadow ---
  scFill(server, X + 41, Y - 1, Z + 3, X + 58, Y - 1, Z + 10, 'minecraft:stone_bricks')
  scSet(server, X + 46, Y, Z + 4, 'minecraft:chest[facing=north]')
  scSet(server, X + 48, Y, Z + 4, 'minecraft:crafting_table')
  scSet(server, X + 49, Y, Z + 4, 'minecraft:chiseled_stone_bricks')
  scSet(server, X + 49, Y + 1, Z + 4, 'minecraft:lever[face=floor,facing=north]')
  // Fae-Lit Anvil over amethyst hearth + Moonwater tank
  scSet(server, X + 44, Y - 1, Z + 7, 'minecraft:amethyst_block')
  scSet(server, X + 44, Y, Z + 7, 'minecraft:anvil[facing=north]')
  scSet(server, X + 43, Y, Z + 7, 'create:fluid_tank')
  // Iron-Shadowed Anvil framed by iron blocks + plain water tank
  scSet(server, X + 55, Y, Z + 7, 'minecraft:anvil[facing=north]')
  scSet(server, X + 56, Y, Z + 7, 'create:fluid_tank')
  scFill(server, X + 54, Y, Z + 9, X + 56, Y + 2, Z + 9, 'minecraft:iron_block')
  scLabel(server, X + 49, Y + 3.2, Z + 5, 'S4: Quench Forge - Craft Sword (2 Silver + Stick), then right-click either Anvil')
  scLabel(server, X + 44, Y + 1.9, Z + 7, 'Fae-Lit Anvil (Moonwater + Amethyst)')
  scLabel(server, X + 55, Y + 1.9, Z + 7, 'Iron-Shadowed Anvil (Cold Iron blocks)')
  scLabel(server, X + 49, Y + 2.1, Z + 4, 'Sundial Lever (Day/Night)')

  // --- Station 5: Sigil Bench & Warding Lectern ---
  scFill(server, X + 58, Y - 1, Z - 9, X + 66, Y - 1, Z - 3, 'minecraft:spruce_planks')
  scSet(server, X + 62, Y, Z - 7, 'minecraft:lectern[facing=south]')
  scSet(server, X + 61, Y, Z - 5, 'minecraft:crafting_table')
  scSet(server, X + 63, Y, Z - 5, 'minecraft:smithing_table')
  scSet(server, X + 62, Y, Z - 3, 'minecraft:chest[facing=south]')
  scLabel(server, X + 62, Y + 3.0, Z - 6, 'S5: Sigil Bench - Seal twins, upgrade Wards, Fae Lottery, Smith Talisman, Bind Ward onto Blade')

  // --- Station 6: Tailor's Loom & Armour Lining ---
  scFill(server, X + 60, Y - 1, Z + 3, X + 68, Y - 1, Z + 9, 'minecraft:spruce_planks')
  scSet(server, X + 64, Y, Z + 7, 'minecraft:loom[facing=north]')
  scSet(server, X + 64, Y, Z + 5, 'minecraft:crafting_table')
  scSet(server, X + 64, Y, Z + 3, 'minecraft:chest[facing=north]')
  scLabel(server, X + 64, Y + 3.0, Z + 6, 'S6: Tailor Loom - Weave 3 Wool + String (2/3 keeps moonlit), line Helmet & Chestplate, wear them!')

  // --- Station 7: Hunt & Trial Grounds ---
  scFill(server, X + 70, Y - 1, Z - 11, X + 80, Y - 1, Z - 3, 'minecraft:stone_bricks')
  // Walls around ring
  scFill(server, X + 70, Y, Z - 11, X + 80, Y + 2, Z - 11, 'minecraft:stone_bricks')
  scFill(server, X + 70, Y, Z - 11, X + 70, Y + 2, Z - 4, 'minecraft:stone_bricks')
  scFill(server, X + 80, Y, Z - 11, X + 80, Y + 2, Z - 4, 'minecraft:stone_bricks')
  // Bright Pad (left)
  scFill(server, X + 71, Y - 1, Z - 9, X + 73, Y - 1, Z - 7, 'minecraft:glowstone')
  scSet(server, X + 72, Y + 1, Z - 10, 'minecraft:dispenser[facing=south]')
  scSet(server, X + 72, Y + 1, Z - 9, 'minecraft:stone_button[face=wall,facing=south]')
  // Darkened Pad (right, obsidian canopy)
  scFill(server, X + 76, Y + 3, Z - 11, X + 80, Y + 3, Z - 6, 'minecraft:obsidian')
  scFill(server, X + 76, Y, Z - 11, X + 80, Y + 2, Z - 11, 'minecraft:obsidian')
  scFill(server, X + 80, Y, Z - 11, X + 80, Y + 2, Z - 6, 'minecraft:obsidian')
  scSet(server, X + 78, Y + 1, Z - 10, 'minecraft:dispenser[facing=south]')
  scSet(server, X + 78, Y + 1, Z - 9, 'minecraft:stone_button[face=wall,facing=south]')
  // Control levers
  scSet(server, X + 71, Y, Z - 3, 'minecraft:chest[facing=south]')
  scSet(server, X + 73, Y, Z - 3, 'minecraft:chiseled_stone_bricks')
  scSet(server, X + 73, Y + 1, Z - 3, 'minecraft:lever[face=floor,facing=south]')
  scSet(server, X + 75, Y, Z - 3, 'minecraft:chiseled_stone_bricks')
  scSet(server, X + 75, Y + 1, Z - 3, 'minecraft:lever[face=floor,facing=south]')
  scSet(server, X + 77, Y, Z - 3, 'minecraft:chiseled_stone_bricks')
  scSet(server, X + 77, Y + 1, Z - 3, 'minecraft:lever[face=floor,facing=south]')
  scLabel(server, X + 75, Y + 4.3, Z - 7, 'S7: Trial Grounds - Flip levers, press Bright/Dark Dispensers, slay Quarry with your Blade!')
  scLabel(server, X + 73, Y + 2.1, Z - 3, 'Day/Night')
  scLabel(server, X + 75, Y + 2.1, Z - 3, 'Clear/Rain')
  scLabel(server, X + 77, Y + 2.1, Z - 3, 'Rank 0/100')

  // --- Station 8: The Veil-Gate Finale ---
  // Stone arch at X + 83
  scFill(server, X + 83, Y, Z - 4, X + 83, Y + 4, Z - 4, 'minecraft:polished_deepslate')
  scFill(server, X + 83, Y, Z + 4, X + 83, Y + 4, Z + 4, 'minecraft:polished_deepslate')
  scFill(server, X + 83, Y + 4, Z - 4, X + 83, Y + 4, Z + 4, 'minecraft:polished_deepslate')
  scSet(server, X + 83, Y + 5, Z, 'minecraft:lantern')
  // Arena perimeter
  scFill(server, X + 84, Y, Z - 9, X + 95, Y + 2, Z - 9, 'minecraft:stone_bricks')
  scFill(server, X + 84, Y, Z + 9, X + 95, Y + 2, Z + 9, 'minecraft:stone_bricks')
  scFill(server, X + 95, Y, Z - 9, X + 95, Y + 2, Z + 9, 'minecraft:stone_bricks')
  scSet(server, X + 85, Y, Z, 'minecraft:lodestone')
  scSet(server, X + 84, Y, Z + 2, 'minecraft:chest[facing=west]')
  scSet(server, X + 85, Y, Z - 4, 'minecraft:bell[attachment=floor,facing=west]')
  scLabel(server, X + 85, Y + 2.0, Z, 'Offering Pedestal - Click with Starfall Iron')
  scLabel(server, X + 85, Y + 2.0, Z - 4, 'Mortality Bell (Test on_death)')
  scLabel(server, X + 90, Y + 3.8, Z, 'S8: VEIL-GATE FINALE - Drink Draught, wear Armour, wield Blade, offer Starfall Iron!')
}

function scPopulate(server, level) {
  var X = SC_X, Y = SC_Y, Z = SC_Z
  // Station 1 chest & depot
  scPutChest(level, X + 10, Y, Z - 3, [
    scItem('faetouched:raw_galena', 16, { 'faetouched:showcase_purity': 92, 'faetouched:showcase_cut': 'clean', 'faetouched:showcase_marks': ['silvered'] }),
    scItem('faetouched:raw_galena', 16, { 'faetouched:showcase_purity': 62, 'faetouched:showcase_cut': 'fair' }),
    scItem('faetouched:raw_galena', 16, { 'faetouched:showcase_purity': 22 }),
    scItem('faetouched:raw_galena', 16, null),
    scItem('minecraft:coal', 32, null)
  ])
  var dep = level.getCapability(TwItemCaps.BLOCK, new TwBlockPos(X + 8, Y, Z - 5), null)
  if (dep != null) dep.insertItem(0, scItem('faetouched:raw_galena', 1, { 'faetouched:showcase_purity': 92, 'faetouched:showcase_cut': 'clean', 'faetouched:showcase_marks': ['silvered'] }), false)

  // Station 2 tanks & chest
  var pureMoon = scFluid('faetouched:moonwater', 4000, { 'faetouched:showcase_purity': 90, 'faetouched:showcase_marks': ['moonlit', 'strong_ward'] })
  var turbidMoon = scFluid('faetouched:moonwater', 4000, { 'faetouched:showcase_purity': 25, 'faetouched:showcase_marks': ['dusk', 'faint_ward'] })
  scFillTank(level, SC_POS.s2PureTank[0], SC_POS.s2PureTank[1], SC_POS.s2PureTank[2], pureMoon.copy())
  scFillTank(level, SC_POS.s2TurbidTank[0], SC_POS.s2TurbidTank[1], SC_POS.s2TurbidTank[2], turbidMoon.copy())
  scFillTank(level, SC_POS.s2BlendTank[0], SC_POS.s2BlendTank[1], SC_POS.s2BlendTank[2], pureMoon.copyWithAmount(2000))
  scFillTank(level, SC_POS.s2SpoutTank[0], SC_POS.s2SpoutTank[1], SC_POS.s2SpoutTank[2], pureMoon.copy())
  scFillTank(level, SC_POS.s2MixerBasin[0], SC_POS.s2MixerBasin[1], SC_POS.s2MixerBasin[2], pureMoon.copyWithAmount(1000))
  scPutChest(level, X + 22, Y, Z + 4, [
    scItem('minecraft:glass_bottle', 16, null),
    scItem('minecraft:amethyst_shard', 16, null),
    scItem('faetouched:silver_ingot', 8, { 'faetouched:showcase_purity': 88, 'faetouched:showcase_cut': 'clean', 'faetouched:showcase_marks': ['silvered'] }),
    scItem('faetouched:silver_ingot', 8, { 'faetouched:showcase_purity': 18 })
  ])

  // Station 3 animals & chest
  scSummonAnimal(level, 'minecraft:cow', X + 38, Y, Z - 7, { 'faetouched:showcase_marks': ['silvered'], 'faetouched:showcase_vigour': 8.5 })
  scSummonAnimal(level, 'minecraft:cow', X + 41, Y, Z - 7, { 'faetouched:showcase_marks': ['dusk'], 'faetouched:showcase_vigour': 8.5 })
  scSummonAnimal(level, 'minecraft:cow', X + 43, Y, Z - 9, { 'faetouched:showcase_marks': ['cold_iron'], 'faetouched:showcase_vigour': 1.5 })
  scSummonAnimal(level, 'minecraft:sheep', X + 47, Y, Z - 7, { 'faetouched:showcase_marks': ['moonlit'], 'faetouched:showcase_vigour': 9.0 })
  scSummonAnimal(level, 'minecraft:sheep', X + 49, Y, Z - 9, { 'faetouched:showcase_marks': ['cold_iron'], 'faetouched:showcase_vigour': 1.5 })
  if (Platform.isLoaded('twilightforest')) {
    scSummonAnimal(level, 'twilightforest:deer', X + 53, Y, Z - 7, { 'faetouched:showcase_marks': ['silvered', 'moonlit'], 'faetouched:showcase_vigour': 8.5 })
  }
  scPutChest(level, X + 45, Y, Z - 3, [
    scItem('minecraft:wheat', 32, null),
    scItem('minecraft:shears', 2, null),
    scItem('minecraft:milk_bucket', 1, null)
  ])

  // Station 4 tanks & chest
  scFillTank(level, SC_POS.s4FaeTank[0], SC_POS.s4FaeTank[1], SC_POS.s4FaeTank[2], pureMoon.copy())
  scFillTank(level, SC_POS.s4IronTank[0], SC_POS.s4IronTank[1], SC_POS.s4IronTank[2], Fluid.of('minecraft:water', 4000))
  scPutChest(level, X + 46, Y, Z + 4, [
    scItem('minecraft:stick', 16, null),
    scItem('faetouched:silver_ingot', 8, { 'faetouched:showcase_purity': 88, 'faetouched:showcase_cut': 'clean', 'faetouched:showcase_marks': ['silvered'] }),
    scItem('faetouched:silver_ingot', 8, { 'faetouched:showcase_purity': 20 })
  ])

  // Station 5 chest
  scPutChest(level, X + 62, Y, Z - 3, [
    scItem('minecraft:lapis_lazuli', 32, null),
    scItem('minecraft:amethyst_shard', 16, null),
    scItem('minecraft:flint', 16, null),
    scItem('minecraft:netherite_upgrade_smithing_template', 4, null),
    scItem('faetouched:silver_ingot', 8, { 'faetouched:showcase_purity': 88, 'faetouched:showcase_marks': ['silvered'] }),
    scItem('faetouched:silver_ingot', 8, { 'faetouched:showcase_purity': 30 }),
    scItem('faetouched:silver_ingot', 8, null),
    scItem('faetouched:silver_sheet', 4, { 'faetouched:showcase_purity': 88, 'faetouched:showcase_cut': 'clean' }),
    scItem('faetouched:sidhe_silver_ingot', 4, { 'faetouched:showcase_purity': 88, 'faetouched:showcase_marks': ['moonlit', 'faint_ward'] }),
    scItem('faetouched:sidhe_silver_ingot', 4, { 'faetouched:showcase_purity': 88, 'faetouched:showcase_marks': ['silvered'] }),
    scItem('minecraft:amethyst_shard', 4, { 'faetouched:showcase_marks': ['silvered'] }),
    scItem('minecraft:amethyst_shard', 4, { 'faetouched:showcase_marks': ['dusk'] }),
    scItem('minecraft:prismarine_shard', 1, { 'faetouched:showcase_purity': 88, 'faetouched:showcase_marks': ['silvered'] })
  ])

  // Station 6 chest
  scPutChest(level, X + 64, Y, Z + 3, [
    scItem('minecraft:iron_helmet', 2, null),
    scItem('minecraft:iron_chestplate', 2, null),
    scItem('minecraft:string', 16, null),
    scItem('minecraft:white_wool', 12, { 'faetouched:showcase_vigour': 9.0, 'faetouched:showcase_cut': 'clean', 'faetouched:showcase_marks': ['moonlit'] }),
    scItem('minecraft:white_wool', 12, { 'faetouched:showcase_vigour': 1.5 }),
    scItem('minecraft:white_wool', 12, null)
  ])

  // Station 7 dispensers & chest
  scPutChest(level, X + 72, Y + 1, Z - 10, [scItem('minecraft:goat_spawn_egg', 16, null)])
  scPutChest(level, X + 78, Y + 1, Z - 10, [scItem('minecraft:goat_spawn_egg', 16, null)])
  scPutChest(level, X + 71, Y, Z - 3, [
    scItem('minecraft:goat_spawn_egg', 8, null),
    scItem('minecraft:iron_sword', 1, null)
  ])

  // Station 8 contrast chest
  scPutChest(level, X + 84, Y, Z + 2, [
    scItem('faetouched:starfall_iron_ingot', 4, { 'faetouched:showcase_purity': 90, 'faetouched:showcase_marks': ['moonlit'] }),
    scItem('faetouched:starfall_iron_ingot', 4, null)
  ])
}

function scForceload(server, add) {
  var verb = add ? 'forceload add ' : 'forceload remove '
  for (var cx = SC_X - 16; cx <= SC_X + 112; cx += 16) {
    twCmd(server, SC_DIM, verb + cx + ' ' + (SC_Z - 16))
    twCmd(server, SC_DIM, verb + cx + ' ' + SC_Z)
    twCmd(server, SC_DIM, verb + cx + ' ' + (SC_Z + 16))
  }
}

// Entry point called by /testworld showcase in runner.js
function twShowcaseBuild(ctx) {
  var server = ctx.source.getServer()
  if (!twActive(server)) {
    ctx.source.sendFailure(Text.of('Not a test world.'))
    return 0
  }
  if (typeof Qualia === 'undefined' || typeof Heddle === 'undefined') {
    ctx.source.sendFailure(Text.of('Qualia and Heddle must be installed to build the showcase.'))
    return 0
  }
  var lab = twLevel(server, SC_DIM)
  if (lab == null) {
    ctx.source.sendFailure(Text.of('The test dimension faetouched:testlab is missing.'))
    return 0
  }
  var player = null
  try { player = ctx.source.getPlayerOrException() } catch (err) { player = null }

  server.persistentData.putDouble('showcase_rank', 0)
  scForceload(server, true)
  ctx.source.sendSystemMessage(twLine([Text.of('Building The Veilwright\'s Court...').white()]))

  server.scheduleInTicks(10, function () {
    try {
      scBuildBlocks(server)
      server.scheduleInTicks(6, function () {
        try {
          scPopulate(server, lab)
          if (player != null) {
            twTeleport(server, player.getGameProfile().getName(), {
              dim: SC_DIM, x: SC_X + 1.5, y: SC_Y, z: SC_Z + 0.5, look: ' -90 5'
            })
            var gateOpen = typeof SHOWCASE_GATE_ON !== 'undefined' && SHOWCASE_GATE_ON
            scTell(player, 'Welcome to The Veilwright\'s Court! Walk east from Station 1 (Ore Yard) to Station 8 (Veil-Gate Finale).')
            if (!gateOpen) {
              scTell(player, 'Note: minecraft/local/suite-test.json is closed, so crafting/Create recipes are not loaded yet. Create that file (e.g. {"on":true}) before launch and run /emiacc reload --force to try the crafting stations and EMI marks!')
            } else {
              scTell(player, 'Test gate is OPEN: all showcase crafting, stonecutting, smithing, Create and EMI recipes are active.')
            }
          }
        } catch (err2) {
          twLog('showcase populate failed: ' + err2)
        } finally {
          server.scheduleInTicks(10, function () { scForceload(server, false) })
        }
      })
    } catch (err) {
      twLog('showcase build failed: ' + err)
      scForceload(server, false)
    }
  })
  return 1
}
