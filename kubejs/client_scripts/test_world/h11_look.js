// H11's client half (B-102, Qualia 0.6.0's play stop; suite/qualia/docs/testing.md, "H11"). Comes out with H11 before a
// release. It checks from the log what no eye needs to judge: that client scripts get the read-only Qualia object (L1),
// and what it reads on H11's mobs. A session reads the lines afterwards in minecraft/logs/latest.log ("[H11 client]").
// It writes nothing and draws nothing: every 40 ticks it looks at the loaded entities and logs, once per entity per launch,
// what the read-only object answers for each mob carrying an H11 value (at most 16 lines). Only in the test world's lab, where
// H11 places its mobs: in any other world it would ask about every loaded entity every two seconds and never be done.
var H11_SEEN = {}
var h11Lines = 0
var h11Ticks = 0

console.info('[H11 client] client script loaded; the read-only Qualia object is ' + (typeof Qualia === 'undefined' ? 'missing' : 'present'))

ClientEvents.tick(function (event) {
  if (typeof Qualia === 'undefined' || h11Lines >= 16) return
  if (++h11Ticks % 40 != 0) return
  var level = Client.level
  if (!level || !Client.player || String(level.getDimension()) != 'faetouched:testlab') return
  var it = level.entitiesForRendering().iterator()
  while (it.hasNext() && h11Lines < 16) {
    var e = it.next()
    var coat = Qualia.isStored(e, 'faetouched:h11_coat')
    var vigour = Qualia.isStored(e, 'faetouched:h11_vigour')
    if (!coat && !vigour) continue
    var key = String(e.getStringUuid())
    if (H11_SEEN[key]) continue
    H11_SEEN[key] = true
    h11Lines++
    console.info('[H11 client] ' + String(e.getType()) + ' ' + key.substring(0, 8)
      + ': coat "' + Qualia.written(e, 'faetouched:h11_coat') + '" (stored ' + coat + ', has silver ' + Qualia.test(e, 'faetouched:h11_coat', 'has', 'silver') + ')'
      + ', vigour ' + Qualia.read(e, 'faetouched:h11_vigour') + ' (stored ' + vigour + ', at least 95 ' + Qualia.test(e, 'faetouched:h11_vigour', 'at_least', 95) + ')')
  }
})
