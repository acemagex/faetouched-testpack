// Thistledown (knowledge/gameplay/textiles.md): the wind of a Create fan blows the down off every ripe thistle in it. The down rises as
// a gas, and the plant is at its first stage again. A silvered thistle's down is fine: the gas carries that through collectors, pipes and
// tanks into the silk (data/faetouched/qualia/carry/weave_thistledown_silk.json). How a thistle grows and withers is
// startup_scripts/faetouched_textiles.js's, every number data/faetouched/thistledown.json's.
var THISTLEDOWN = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/thistledown.json')))
var THISTLEDOWN_ON = Platform.isLoaded('effluvia') && Platform.isLoaded('create')
var THISTLE_SIDES = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]

// Whether a ripe plant stands there: 'ripe', 'silver' or null.
function thistleRipe(level, pos) {
  var id = fanBlock(level, pos)
  if (id == 'faetouched:silver_thistle') return 'silver'
  return id == 'faetouched:thistle' && Number(level.getBlock(pos).getProperties().get('age')) == 3 ? 'ripe' : null
}

// Sheds one plant into the first cell beside it with room for all of its down, the one above first. With no room it keeps it.
function thistleShed(level, pos) {
  var is = thistleRipe(level, pos)
  if (is == null) return false
  var Fluids = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').FLUID
  var Location = Java.loadClass('net.minecraft.resources.ResourceLocation')
  var Stack = Java.loadClass('net.neoforged.neoforge.fluids.FluidStack')
  var Doing = Java.loadClass('net.neoforged.neoforge.fluids.capability.IFluidHandler$FluidAction')
  var medium = Java.loadClass('dev.acemagex.heddle.api.HeddleApi').medium()
  var down = new Stack(Fluids.get(Location.parse(THISTLEDOWN.gas)), THISTLEDOWN.mb)
  if (is == 'silver' && typeof Qualia !== 'undefined') Qualia.set(down, 'faetouched:textile_grade', THISTLEDOWN.silver_grade)
  for (var i = 0; i < THISTLE_SIDES.length; i++) {
    var to = pos.offset(THISTLE_SIDES[i][0], THISTLE_SIDES[i][1], THISTLE_SIDES[i][2])
    if (String(Effluvia.cellAt(level, to)) == 'blocked') continue
    if (Number(medium.emit(level, to, down, Doing.SIMULATE).accepted()) < THISTLEDOWN.mb) continue
    medium.emit(level, to, down, Doing.EXECUTE)
    level.getBlock(pos).set('faetouched:thistle', { age: '0' })
    return true
  }
  return false
}

// The fans are those that carry gas (faetouched_gas_fans.js), which knows where each stands and how far it blows.
if (THISTLEDOWN_ON) {
  var thistleFault = false // said once, and then the wind blows no more: a tick's fault would fill the log
  ServerEvents.tick(function (event) {
    if (thistleFault || Number(event.server.getTickCount()) % THISTLEDOWN.every != 0) return
    try { event.server.getAllLevels().forEach(function (level) {
      fanWorld(level).list.forEach(function (fan) {
        var now = fanNow(level, fan.pos)
        if (now == null || now.rpm == 0 || now.nozzle) return
        var at = fan.pos
        for (var far = 1; far <= now.reach; far++) {
          at = at.relative(now.dir)
          thistleShed(level, at)
        }
      })
    }) } catch (err) {
      thistleFault = true
      console.error('Thistledown: the wind no longer blows it off: ' + err)
    }
  })

  ServerEvents.recipes(function (event) {
    if (!Item.exists('faetouched:thistledown_silk') || !Item.exists('faetouched:linen_thread')) return
    // The warp is linen; a spout lays the down across it, and the press beats it close.
    var half = 'faetouched:thistledown_silk_on_the_loom'
    event.recipes.create.sequenced_assembly(['faetouched:thistledown_silk'], 'faetouched:linen_thread', [
      event.recipes.create.filling(half, [half, Fluid.of(THISTLEDOWN.gas, 250)]),
      event.recipes.create.pressing(half, half)
    ]).transitionalItem(half).loops(3).id('faetouched:weave_thistledown_silk')
  })
}
