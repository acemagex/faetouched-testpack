// /vein: one command for a tin vein to test, the author's ask (B-171, 2026-12-13: "one run singular command that
// spawns a vein directly above me, with no gap between the bottom block of the vein and the player").
//   /vein [tin|deepslate] [size]
// A vein of a natural shape, grown face to face from the block directly above the head of whoever runs it (for a
// player, the block holding the top of its box rounded up, so one standing on a slab, a path or snow is never inside
// it; from a command block or the console, which have no entity, the position's block + 2; `execute positioned` keeps the player, so the player's rule): that block is always the vein's lowest,
// every other block at its level or above, and whatever stands in those blocks is replaced. Size 20 by default (a mid-sized
// vein: Lode's tin veins are 8 to 48 blocks, most near 28), 1 to 64 (the target files' max_size: a bigger vein is refused "too large" when marked); cells
// past the build height are left out, and the message says how many. Face-connected, so Stint's blob fill finds it
// whole. Operators only (permission 2). The blocks: startup_scripts/faetouched_veins.js.
var TinVeinCommands = Java.loadClass('net.minecraft.commands.Commands')
var TinVeinInt = Java.loadClass('com.mojang.brigadier.arguments.IntegerArgumentType')
var TinVeinText = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
var TinVeinBlockPos = Java.loadClass('net.minecraft.core.BlockPos')
var TinVeinRandom = Java.loadClass('java.util.Random')
var TinVeinRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
var TinVeinResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')

var TIN_VEIN_BLOCKS = { tin: 'faetouched:tin_vein', deepslate: 'faetouched:deepslate_tin_vein' }
var TIN_VEIN_DEFAULT_SIZE = 20
var TIN_VEIN_MAX_SIZE = 64

// The vein's shape as offsets from its lowest block (0, 0, 0): grown one face at a time from a random member, never below
// y 0, and weighted towards members near the middle so it comes out round rather than as a line. Pure: the test world's
// rows and a plain script can call it with a seeded random.
function tinVeinShape(size, random) {
  var steps = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
  var cells = [[0, 0, 0]]
  var seen = { '0,0,0': true }
  var tries = 0
  while (cells.length < size && tries < size * 200) {
    tries++
    // two picks, the one nearer the start kept: a gentle pull to the middle
    var a = cells[random.nextInt(cells.length)]
    var b = cells[random.nextInt(cells.length)]
    var from = (Math.abs(a[0]) + Math.abs(a[1]) + Math.abs(a[2])) <= (Math.abs(b[0]) + Math.abs(b[1]) + Math.abs(b[2])) ? a : b
    var d = steps[random.nextInt(steps.length)]
    var c = [from[0] + d[0], from[1] + d[1], from[2] + d[2]]
    if (c[1] < 0) continue
    var key = c[0] + ',' + c[1] + ',' + c[2]
    if (seen[key]) continue
    seen[key] = true
    cells.push(c)
  }
  return cells
}

// Places a vein of `kind` with `size` blocks whose lowest block is `base`; answers the number placed (a cell past the
// build height is left out, so a vein started near the top is smaller, and says so).
function tinVeinPlace(level, base, kind, size, random) {
  var block = TinVeinRegistries.BLOCK.get(TinVeinResourceLocation.parse(TIN_VEIN_BLOCKS[kind])).defaultBlockState()
  var cells = tinVeinShape(size, random)
  var placed = 0
  for (var i = 0; i < cells.length; i++) {
    var at = base.offset(cells[i][0], cells[i][1], cells[i][2])
    if (!level.isInWorldBounds(at)) continue
    level.setBlockAndUpdate(at, block)
    placed++
  }
  return placed
}

// The vein's lowest block: the block directly above the head. For an entity (a player), the block holding the top of
// its box rounded up, so a player standing on a slab, a path or snow is never inside the vein; for a position with no
// entity (a command block, the console), the position's block + 2, as a player of full height standing there; `execute positioned` keeps its player.
function tinVeinBase(source) {
  var v = source.getPosition()
  var who = source.getEntity() // kubejs-lint-ignore getEntity: a CommandSourceStack, not a DamageSource
  if (who != null) return TinVeinBlockPos.containing(v.x(), Math.ceil(v.y() + who.getBbHeight()), v.z())
  return TinVeinBlockPos.containing(v.x(), v.y(), v.z()).above(2)
}

ServerEvents.commandRegistry(function (event) {
  var run = function (ctx, kind, size) {
    if (size < 1 || size > TIN_VEIN_MAX_SIZE) { ctx.source.sendFailure(Text.of('A vein holds 1 to ' + TIN_VEIN_MAX_SIZE + ' blocks, not ' + size)); return 0 }
    var base = tinVeinBase(ctx.source)
    var level = ctx.source.getLevel()
    if (!level.isInWorldBounds(base)) { ctx.source.sendFailure(Text.of('No room above you for a vein')); return 0 }
    var placed = tinVeinPlace(level, base, kind, size, new TinVeinRandom())
    ctx.source.sendSystemMessage(Text.of('Placed a ' + (kind == 'deepslate' ? 'deepslate ' : '') + 'tin vein of ' + placed + ' blocks'
      + (placed < size ? ' (' + (size - placed) + ' past the build height left out)' : '') + ', its lowest at ' + base.toShortString() + ', directly above you'))
    return placed
  }
  var kinds = function (node) {
    return node
      .executes(function (ctx) { return run(ctx, 'tin', TIN_VEIN_DEFAULT_SIZE) })
      .then(TinVeinCommands.argument('size', TinVeinInt.integer(1, TIN_VEIN_MAX_SIZE))
        .executes(function (ctx) { return run(ctx, 'tin', TinVeinInt.getInteger(ctx, 'size')) }))
      .then(TinVeinCommands.literal('tin')
        .executes(function (ctx) { return run(ctx, 'tin', TIN_VEIN_DEFAULT_SIZE) })
        .then(TinVeinCommands.argument('size', TinVeinInt.integer(1, TIN_VEIN_MAX_SIZE))
          .executes(function (ctx) { return run(ctx, 'tin', TinVeinInt.getInteger(ctx, 'size')) })))
      .then(TinVeinCommands.literal('deepslate')
        .executes(function (ctx) { return run(ctx, 'deepslate', TIN_VEIN_DEFAULT_SIZE) })
        .then(TinVeinCommands.argument('size', TinVeinInt.integer(1, TIN_VEIN_MAX_SIZE))
          .executes(function (ctx) { return run(ctx, 'deepslate', TinVeinInt.getInteger(ctx, 'size')) })))
  }
  event.register(kinds(TinVeinCommands.literal('vein').requires(function (src) { return src.hasPermission(2) })))
  // B-206: the old name, kept for one release; it says the new name and places nothing
  var gone = function (ctx) { ctx.source.sendFailure(Text.of('/tinvein is now /vein (the old name is going away in the next release)')); return 0 }
  event.register(TinVeinCommands.literal('tinvein').requires(function (src) { return src.hasPermission(2) })
    .executes(gone)
    .then(TinVeinCommands.argument('rest', TinVeinText.greedyString()).executes(gone)))
})
