// Shared by Lode's tests L1 to L3 (B-166; suite/lode/docs/testing.md): reading the tin vein blocks of a square of chunks,
// grouping them face to face into veins, and judging them by Lode's cover rule written again here and by a plainer rule
// that does not copy it. Loaded before l1_ to l3_ (files load by name).
var LODE_TEST = (function () {
  var Built = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
  var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
  var BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
  var Fallable = Java.loadClass('net.minecraft.world.level.block.Fallable')
  var IceBlock = Java.loadClass('net.minecraft.world.level.block.IceBlock')
  var InfestedBlock = Java.loadClass('net.minecraft.world.level.block.InfestedBlock')
  var BlockTags = Java.loadClass('net.minecraft.tags.BlockTags')
  var Direction = Java.loadClass('net.minecraft.core.Direction')
  var TagKey = Java.loadClass('net.minecraft.tags.TagKey')
  var Registries = Java.loadClass('net.minecraft.core.registries.Registries')
  var faces = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
  function key(x, y, z) { return x + ',' + y + ',' + z }

  function lode() {
    try { return Java.loadClass('dev.acemagex.lode.api.LodeApi') } catch (err) { return null }
  }

  function blocks() {
    return {
      stone: Built.BLOCK.get(ResourceLocation.parse('faetouched:tin_vein')),
      deep: Built.BLOCK.get(ResourceLocation.parse('faetouched:deepslate_tin_vein'))
    }
  }

  // Every vein block in the n by n chunks from (x0, z0), grouped face to face into veins of one kind. A vein with a block
  // in the square's outer ring of chunks is marked ring.
  function scan(level, x0, z0, n) {
    var b = blocks(), min = level.getMinBuildHeight(), cells = {}
    for (var i = 0; i < n * n; i++) {
      var cx = x0 + i % n, cz = z0 + Math.floor(i / n)
      var sections = level.getChunk(cx, cz).getSections()
      for (var si = 0; si < sections.length; si++) {
        var section = sections[si]
        if (!section.maybeHas(function (st) { return st.getBlock() == b.stone || st.getBlock() == b.deep })) continue
        for (var x = 0; x < 16; x++) for (var y = 0; y < 16; y++) for (var z = 0; z < 16; z++) {
          var bl = section.getBlockState(x, y, z).getBlock()
          if (bl != b.stone && bl != b.deep) continue
          var wx = cx * 16 + x, wy = min + si * 16 + y, wz = cz * 16 + z
          cells[key(wx, wy, wz)] = { kind: bl == b.stone ? 'tin' : 'deepslate', x: wx, y: wy, z: wz, vein: -1 }
        }
      }
    }
    var veins = []
    for (var k in cells) {
      if (cells[k].vein >= 0) continue
      var id = veins.length, members = [], stack = [cells[k]], ring = false
      cells[k].vein = id
      while (stack.length > 0) {
        var c = stack.pop()
        members.push(c)
        var rx = Math.floor(c.x / 16) - x0, rz = Math.floor(c.z / 16) - z0
        if (rx <= 0 || rz <= 0 || rx >= n - 1 || rz >= n - 1) ring = true
        for (var f = 0; f < 6; f++) {
          var nb = cells[key(c.x + faces[f][0], c.y + faces[f][1], c.z + faces[f][2])]
          if (nb && nb.vein < 0 && nb.kind == c.kind) { nb.vein = id; stack.push(nb) }
        }
      }
      veins.push({ id: id, kind: cells[k].kind, members: members, ring: ring })
    }
    return { cells: cells, veins: veins }
  }

  // Judges the veins (all, or only those off the ring): sizes, open faces by both rules, touching.
  function judge(level, found, skipRing) {
    var pos = new BlockPos.MutableBlockPos()
    // #minecraft:enderman_holdable's blocks by ID, read once (BlockState.is with a tag can bind the wrong overload).
    var holdable = {}
    Built.BLOCK.getTagOrEmpty(BlockTags.ENDERMAN_HOLDABLE).forEach(function (h) { holdable[String(Built.BLOCK.getKey(h.value()))] = true })
    // #lode:not_cover's blocks likewise (empty in Lode and in this pack; read so the rule is whole).
    var notCover = {}
    Built.BLOCK.getTagOrEmpty(TagKey.create(Registries.BLOCK, ResourceLocation.parse('lode:not_cover'))).forEach(function (h) { notCover[String(Built.BLOCK.getKey(h.value()))] = true })
    // Lode's cover rule, written again (sketch section 4).
    function lodeCover(x, y, z) {
      if (found.cells[key(x, y, z)]) return false
      pos.set(x, y, z)
      var st = level.getBlockState(pos)
      var bl = st.getBlock()
      if (!st.getFluidState().isEmpty()) return false
      if (bl instanceof Fallable || bl instanceof IceBlock || bl instanceof InfestedBlock) return false
      if (st.ignitedByLava() || holdable[String(Built.BLOCK.getKey(bl))] || notCover[String(Built.BLOCK.getKey(bl))] || !st.blocksMotion()) return false
      if (st.isFlammable(level, pos, Direction.UP)) return false
      return st.isSolidRender(level, pos) == true
    }
    // A plainer rule, not Lode's: open if air, any fluid, or not a full solid cube to collide with and see.
    function plainOpen(x, y, z) {
      pos.set(x, y, z)
      var st = level.getBlockState(pos)
      return st.isAir() || !st.getFluidState().isEmpty() || !st.isCollisionShapeFullBlock(level, pos) || !st.isSolidRender(level, pos)
    }
    var out = { counted: [], small: [], large: [], open: [], plain: [], touching: 0, sizes: [] }
    found.veins.forEach(function (v) {
      if (skipRing && v.ring) return
      out.counted.push(v)
      out.sizes.push(v.members.length)
      if (v.members.length < 8) out.small.push(v.members.length)
      if (v.members.length > 64) out.large.push(v.members.length)
      var lodeOpen = 0, plain = 0
      v.members.forEach(function (c) {
        for (var f = 0; f < 6; f++) {
          var x = c.x + faces[f][0], y = c.y + faces[f][1], z = c.z + faces[f][2]
          var nb = found.cells[key(x, y, z)]
          if (nb && nb.vein == v.id) continue
          if (!lodeCover(x, y, z)) lodeOpen++
          if (nb || plainOpen(x, y, z)) plain++
        }
        for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) for (var dz = -1; dz <= 1; dz++) {
          var o = found.cells[key(c.x + dx, c.y + dy, c.z + dz)]
          if (o && o.vein != v.id) out.touching++
        }
      })
      var where = v.members.length + ' blocks at ' + v.members[0].x + ' ' + v.members[0].y + ' ' + v.members[0].z
      if (lodeOpen > 0) out.open.push(where + ', ' + lodeOpen + ' faces')
      if (plain > 0) out.plain.push(where + ', ' + plain + ' faces')
    })
    out.sizes.sort(function (a, b) { return a - b })
    return out
  }

  return { key: key, lode: lode, scan: scan, judge: judge }
})()
