// PLACEHOLDERS, all of it: how a survival player begins a staff, and recipes for what the way from a log to a cast needs (issue
// 125). The items are startup_scripts/faetouched_staff_making.js, the works data/faetouched/stint/{target,sequence}/staff/, and
// knowledge/technical/suite-bridges/cantrip-log-to-cast.md says what belongs to this and how to take it out.
//
//   1  the carving tool used on a stripped log with room above it: the log becomes a stave to carve, two blocks high, and the
//      carving begins with the same click
//   2  carved free, it is a staff; a chip out of the stave leaves a broken one
//   3  the staff used on the tracing table, which shows it from then on, and the line on it followed: a glyph
//   4  the line on the study followed: a cut learned
//   5  the workshop: the raw gem cut on the cutting block, set on the staff stand, and the staff made one's own at the attuning stone

// A player's UUID, the last word they were told: { word, beside, gone }. Out here because a var inside an if block is not seen by
// other scripts, and test C3 reads it.
var SM_SAID = {}

if (Item.exists('faetouched:cantrip_carving_tool')) {
  var SM_TOOL = 'faetouched:cantrip_carving_tool'
  var SM_PATTERN = 'faetouched:stave_1'        // the frame faetouched:f1 names it; the workshop will let a player choose
  var SM_CAUSE = 'faetouched:staff_making'
  var SM_WORDS = { NO_ROOM: 'no_room', IN_THE_WAY: 'in_the_way' }
  var SmStint = Java.loadClass('dev.acemagex.stint.api.StintApi')
  var SmDirection = Java.loadClass('net.minecraft.core.Direction')
  var SmOptional = Java.loadClass('java.util.Optional')
  var SmLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
  var SmStack = Java.loadClass('net.minecraft.world.item.ItemStack')
  var SmBlockPos = Java.loadClass('net.minecraft.core.BlockPos')
  var SmCollision = Java.loadClass('net.minecraft.world.phys.shapes.CollisionContext')
  var SmPiece = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').BLOCK.get(SmLocation.parse('stint:workpiece'))
  var SmTouched = Java.loadClass('dev.acemagex.heddle.api.Touched$Block')
  var SmVec = Java.loadClass('net.minecraft.world.phys.Vec3')
  var SM_BEGUN = {}                             // a player's UUID, the tick they last used the tool on a log
  var SM_TABLE = 'faetouched:cantrip_tracing_table'
  // Stint's own table (0.31.0) takes the staff on every side, by its own files and words. Both are there until the author has tried it:
  // true takes the recipe of the one above away, and gives this one what it was made of.
  var SM_OLD_TABLE_GOES = false
  var SM_LAID = {}                              // a tracing table's place, when the stint began whose staff is shown there
  var SM_LAID_TAG = 'faetouched_staff_making'
  // What a finished step says and sounds like, by its sequence. The study's word is Cantrip's own.
  var SM_DONE = {
    'faetouched:staff/carve': { word: 'carved', sound: 'minecraft:block.amethyst_block.chime' },
    'faetouched:staff/glyph': { word: 'traced', part: 'cantrip.glyph.faetouched.l1', sound: 'minecraft:block.enchantment_table.use' },
    'faetouched:staff/table_glyph': { sound: 'minecraft:block.enchantment_table.use' },
    'faetouched:staff/study': { sound: 'minecraft:block.enchantment_table.use' }
  }

  // Each function here is a var on purpose: KubeJS's Rhino never defines one that is declared inside an if block.

  // A word stands beside the block it is about, at the reader's right, short and never behind anything (the author's rule,
  // knowledge/gameplay/diegetic-ui/index.md). It is a text that only this player's client is told of, for four seconds, so nothing
  // of it is ever in the world. What takes it away is made before it is sent: one that could not go again is not shown. The alignment
  // is the default, but the game logs an error for a text without it.
  var smBeside = function (player, level, pos, json) {
    var game = 'net.minecraft.network.protocol.game.'
    var Display = Java.loadClass('net.minecraft.world.entity.Display$TextDisplay')
    var TEXT = Java.loadClass('net.minecraft.world.entity.EntityType').TEXT_DISPLAY
    var text = new Display(TEXT, level)
    text.load(Java.loadClass('net.minecraft.nbt.TagParser').parseTag('{text:\'' + json + '\',billboard:"center",alignment:"center",see_through:1b,line_width:110,background:'
      + (0x90000000 | 0) + ',brightness:{sky:15,block:15},transformation:{left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f],translation:[0f,0f,0f],scale:[0.4f,0.4f,0.4f]}}'))
    var id = Number(text.getId())
    // By its signature: Rhino cannot choose between the one with an IntList and this.
    var gone = new (Java.loadClass(game + 'ClientboundRemoveEntitiesPacket')['(int[])'])([id])
    var look = player.getLookAngle()
    var flat = Math.sqrt(look.x() * look.x() + look.z() * look.z()) || 1
    var y = Math.min(Math.max(Number(player.getEyeY()) - 0.4, pos.y + 0.5), pos.y + 1.4)
    var come = new (Java.loadClass(game + 'ClientboundAddEntityPacket'))(id, Java.loadClass('java.util.UUID').randomUUID(),
      pos.x + 0.5 - look.z() / flat * 1.15, y, pos.z + 0.5 + look.x() / flat * 1.15, 0, 0, TEXT, 0, SmVec.ZERO, 0)
    var what = new (Java.loadClass(game + 'ClientboundSetEntityDataPacket'))(id, text.getEntityData().getNonDefaultValues())
    player.connection.send(come)
    player.connection.send(what)
    level.getServer().scheduleInTicks(80, function () { player.connection.send(gone) })
    return gone
  }
  // The word that still stands beside a block goes at once.
  var smHush = function (player) {
    var who = String(player.getStringUuid())
    var last = SM_SAID[who]
    if (last != null && last.gone != null) player.connection.send(last.gone)
    delete SM_SAID[who]
  }
  // Over the hotbar only when it cannot stand there. The one before it goes at once.
  var smTell = function (player, level, pos, word, part) {
    var key = 'message.faetouched.staff_making.' + word
    var who = String(player.getStringUuid())
    var said = { word: word, beside: false }
    try {
      smHush(player)
      said.gone = smBeside(player, level, pos, '{"translate":"' + key + '"' + (part ? ',"with":[{"translate":"' + part + '"}]' : '') + '}')
      said.beside = true
    } catch (err) {
      if (!SM_SAID.failed) console.warn('staff making: a word could not stand beside its block, so it is over the hotbar: ' + err)
      SM_SAID.failed = true
      player.displayClientMessage(part ? Text.translate(key, Text.translate(part)) : Text.translate(key), true)
    }
    SM_SAID[who] = said
  }

  // ---- the staff in the tracing table --------------------------------------------------------------------------------------

  // The table takes the staff for as long as its line is followed, and shows it floating above itself. What is shown is asked of
  // Stint's record, so a staff left there stays in sight, and one that comes back goes from above in the same tick.
  var smLift = function (server, dimension, x, y, z) {
    delete SM_LAID[dimension + ' ' + x + ',' + y + ',' + z]
    server.runCommandSilent('execute in ' + dimension + ' run kill @e[type=minecraft:item_display,tag=' + SM_LAID_TAG + ',x=' + x + ',y=' + (y + 1) + ',z=' + z + ',dx=0,dy=0,dz=0]')
  }
  var smLay = function (player, level, pos) {
    var dimension = String(level.getDimension())
    var at = dimension + ' ' + pos.x + ',' + pos.y + ',' + pos.z
    var record = SmStint.records(level.getServer()).at(level.getDimensionKey(), pos).orElse(null)
    if (record == null || record.inputs().isEmpty() || SM_LAID[at] === String(record.begun())) return
    smLift(level.getServer(), dimension, pos.x, pos.y, pos.z)
    SM_LAID[at] = String(record.begun())
    level.getServer().runCommandSilent('execute in ' + dimension + ' run summon minecraft:item_display ' + (pos.x + 0.5) + ' ' + (pos.y + 1.7) + ' ' + (pos.z + 0.5)
      + ' {Tags:["' + SM_LAID_TAG + '"],billboard:"vertical",item_display:"fixed",item:' + record.inputs().get(0).save(level.registryAccess())
      + ',transformation:{left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f],translation:[0f,0f,0f],scale:[0.7f,0.7f,0.7f]}}')
    // An earlier refusal would stay over the hotbar while the line is followed.
    player.displayClientMessage(Text.of(''), true)
    smTell(player, level, pos, 'follow')
  }

  // A record's place, out of its key: "heddle:block|minecraft:overworld|b:1,2,3", for a stave its lower block.
  var smPlace = function (key) {
    var m = /^[^|]*\|([^|]+)\|b:(-?\d+),(-?\d+),(-?\d+)$/.exec(String(key))
    return m == null ? null : { dimension: m[1], x: Number(m[2]), y: Number(m[3]), z: Number(m[4]) }
  }
  // The first press at a station only begins, the second one draws. A study that refuses has not begun, so nobody is told to draw.
  StintEvents.begun(function (e) {
    var at = smPlace(e.target)
    if (at == null || e.player == null || String(e.record.file) != 'faetouched:staff/study') return
    smTell(e.player, e.player.level, new SmBlockPos(at.x, at.y, at.z), 'follow')
  })
  StintEvents.completed(function (e) {
    var done = SM_DONE[String(e.record.sequence)]
    var at = smPlace(e.target)
    if (done == null || at == null || e.player == null) return
    var level = e.player.level
    // Where another mod says it, "follow the line" would still stand next to that.
    if (done.word) smTell(e.player, level, new SmBlockPos(at.x, at.y, at.z), done.word, done.part)
    else smHush(e.player)
    level.getServer().runCommandSilent('execute in ' + at.dimension + ' run playsound ' + done.sound + ' player @a[x=' + at.x + ',y=' + at.y + ',z=' + at.z + ',distance=..16] ' + (at.x + 0.5) + ' ' + (at.y + 0.5) + ' ' + (at.z + 0.5))
  })
  StintEvents.ended(function (e) {
    var at = smPlace(e.target)
    if (at == null || String(e.record.file) != 'faetouched:staff/glyph') return
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    smLift(server, at.dimension, at.x, at.y, at.z)
    // A table that a piston took away is missed when its chunk is next loaded, and what is shown there loads after the blocks.
    server.scheduleInTicks(60, function () {
      if (SM_LAID[at.dimension + ' ' + at.x + ',' + at.y + ',' + at.z] == null) smLift(server, at.dimension, at.x, at.y, at.z)
    })
  })

  // ---- the stave ----------------------------------------------------------------------------------------------------------

  // Why no stave can stand here, or null: all of it asked before the log is touched. Two staves side by side are one piece to Stint,
  // too large for its work, so a second one cannot be begun beside the first.
  var smInTheWay = function (player, level, pos) {
    var top = pos.above()
    if (!level.getBlockState(top).canBeReplaced()) return 'no_room'
    var whole = SmPiece.defaultBlockState()
    if (!level.isUnobstructed(whole, pos, SmCollision.of(player)) || !level.isUnobstructed(whole, top, SmCollision.of(player))) return 'in_the_way'
    var beside = [pos.below(), top.above()]
    ;[pos, top].forEach(function (p) { beside.push(p.north(), p.south(), p.east(), p.west()) })
    return beside.some(function (p) { return level.getBlockState(p).getBlock() == SmPiece }) ? 'too_close' : null
  }

  // The log goes as the player's own break of it would, so what may not be broken stays; then the stave stands in its place, holding
  // the log. Should Stint still refuse, the log is set back.
  var smBegin = function (player, level, pos) {
    var state = level.getBlockState(pos)
    var why = smInTheWay(player, level, pos)
    if (why != null) { smTell(player, level, pos, why); return }
    var broken = Heddle.actions.breakBlock(player, [pos.x, pos.y, pos.z], SM_CAUSE, { anyTool: true, collectDrops: true })
    if (String(broken).indexOf('Broken[') != 0) { smTell(player, level, pos, 'refused'); return }
    var log = new SmStack(state.getBlock())
    var result = String(SmStint.workpieces().placeFrom(player, pos, SmDirection.UP, log, true, SmOptional.of(SmLocation.parse(SM_PATTERN))))
    if (result != 'DONE') {
      level.setBlockAndUpdate(pos, state)
      smTell(player, level, pos, SM_WORDS[result] || 'refused')
      return
    }
    // The tool is in the hand, so the carving begins here: the left button takes chips from now on.
    SmStint.stints().touch(player, new SmTouched(pos, SmDirection.UP, SmVec.atCenterOf(pos)))
    // One log is in the stave. Whatever else the block dropped (another mod's loot, a second log) is still the player's.
    var same = new SmStack(state.getBlock())
    var held = false
    broken.drops().forEach(function (stack) {
      if (!held && SmStack.isSameItem(stack, same)) {
        held = true
        stack.shrink(1)
      }
      if (!stack.isEmpty()) player.give(stack)
    })
  }

  // The game goes on to the off hand after a click the client saw no use for: what it holds is not used in the same moment.
  var smJustBegan = function (player) {
    var at = SM_BEGUN[String(player.getStringUuid())]
    return at != null && Math.abs(Number(player.level.getTime()) - at) <= 1
  }

  BlockEvents.rightClicked(function (e) {
    var player = e.entity
    if (String(e.hand) != 'MAIN_HAND') {
      if (smJustBegan(player)) e.cancel()
      return
    }
    if (String(e.block.id) == SM_TABLE) {
      // A tick later the game has handed the click on to Stint, and the staff is in the table or it is not.
      var level = e.block.level, pos = e.block.pos
      level.getServer().scheduleInTicks(2, function () { smLay(player, level, pos) })
      return
    }
    if (e.item == null || String(e.item.id) != SM_TOOL) return
    if (!e.block.hasTag('c:stripped_logs')) {
      // A log or a stem, not the wood with bark all round. Some mods' stripped logs are not in the tag, so they are no stave yet.
      var id = String(e.block.id)
      if (e.block.hasTag('minecraft:logs') && /(log|stem)$/.test(id)) smTell(player, e.block.level, e.block.pos, id.indexOf('stripped') < 0 ? 'strip_first' : 'not_this')
      return
    }
    SM_BEGUN[String(player.getStringUuid())] = Number(player.level.getTime())
    smBegin(player, e.block.level, e.block.pos)
    e.cancel()
  })
  ItemEvents.rightClicked(function (e) { if (String(e.hand) != 'MAIN_HAND' && smJustBegan(e.entity)) e.cancel() })

  ServerEvents.recipes(function (e) {
    e.shapeless(SM_TOOL, ['minecraft:iron_ingot', 'minecraft:flint', 'minecraft:stick']).id('faetouched:staff_making/carving_tool')
    if (!SM_OLD_TABLE_GOES) e.shapeless('faetouched:cantrip_tracing_table', ['minecraft:crafting_table', 'minecraft:flint', 'minecraft:amethyst_shard']).id('faetouched:staff_making/tracing_table')
    if (Item.exists('stint:tracing_table')) e.shapeless('stint:tracing_table', ['minecraft:crafting_table', 'minecraft:flint', SM_OLD_TABLE_GOES ? 'minecraft:amethyst_shard' : 'minecraft:stick']).id('faetouched:staff_making/table_of_sides')
    e.shapeless('faetouched:cantrip_study', ['minecraft:bookshelf', 'minecraft:amethyst_shard']).id('faetouched:staff_making/study')
    if (Item.exists('faetouched:cantrip_staff_stand')) e.shapeless('faetouched:cantrip_staff_stand', ['minecraft:armor_stand', 'minecraft:amethyst_shard']).id('faetouched:staff_making/staff_stand')
    if (Item.exists('faetouched:cantrip_cutting_block')) e.shapeless('faetouched:cantrip_cutting_block', ['minecraft:stonecutter', 'minecraft:amethyst_shard']).id('faetouched:staff_making/cutting_block')
    if (Item.exists('faetouched:cantrip_attuning_stone')) e.shapeless('faetouched:cantrip_attuning_stone', ['minecraft:lapis_block', 'minecraft:amethyst_shard']).id('faetouched:staff_making/attuning_stone')
    if (Item.exists('faetouched:cantrip_reading_stand')) e.shapeless('faetouched:cantrip_reading_stand', ['minecraft:lectern', 'minecraft:amethyst_shard']).id('faetouched:staff_making/reading_stand')
    e.shapeless('faetouched:cantrip_raw_j1', ['minecraft:amethyst_shard', 'minecraft:coal']).id('faetouched:staff_making/raw_gem')
    // The author's answer (102 A): a broken staff burns, and makes four sticks.
    e.shapeless('4x minecraft:stick', ['cantrip:broken_staff']).id('faetouched:staff_making/sticks_from_broken_staff')
  })
}
