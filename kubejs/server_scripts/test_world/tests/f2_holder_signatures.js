// Faetouched Fixes, mixin_signature_repair (B-233; knowledge/playbooks/faetouched-fixes.md): can a script read a
// NeoForge holder field of one of the pack's own mods?
// Sparkweave 0.510.0's mixin on DeferredHolder makes Mixin 0.8.7 rewrite the class's generic signature as <R> alone,
// with Supplier<T> still naming T. Rhino reflects on a holder's class when a script first touches one: on Java 25
// DeferredHolder's interfaces throw TypeNotPresentException ("Type T not present"), and on every Java DeferredItem and
// DeferredBlock throw MalformedParameterizedTypeException (two type arguments for a class that now declares one).
// Rhino asks about the class declaring each getter, here DeferredHolder for all three, so without the fix the rows
// fail on Java 25 and pass on Java 21 (B-233's four runs). Neither error is one a script's catch can see (Rhino runs only finally blocks for them), so each row reads its holder
// inside try/finally and returns from the finally, which drops the error and leaves a visible fail.
//   holder   Cantrip's CantripItems.STAFF, a DeferredHolder: its value is registered under the id it reports
//   item     Lode's Lode.DOWSING_ROD, a DeferredItem: lode:dowsing_rod, and its value is an item under that id
//   block    Trellis's TrellisRegistry.SOIL, a DeferredBlock: trellis:soil, and its value is a block under that id
// Each row says skipped when its mod is not installed. Runs by naming it (--test-world F2); module F is off. Under 1 s.

var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['F2'] = {
  id: 'F2',
  title: 'Faetouched Fixes: a script reads NeoForge holder fields of the pack\'s own mods',
  from: 'Faetouched Fixes, mixin_signature_repair (B-233)',
  timeout: 20 * 30,
  expect: 1,
  run: function (t) {
    var Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')

    // One row: fn returns { ok, note } or throws. A Java error raised inside Rhino's own reflection passes any catch
    // and ends the script after running finally blocks; the return in the finally drops it, so the row still says fail.
    function guarded(row, mod, fn) {
      if (!Platform.isLoaded(mod)) { t.row(row, 'skipped', mod + ' is not installed'); return }
      var out = null, caught = null, reached = false
      try {
        out = fn()
        reached = true
      } catch (err) {
        caught = String(err)
        reached = true
      } finally {
        if (!reached) {
          t.row(row, 'fail', 'reading the holder ended the script with a Java error no catch can see (Rhino reflecting on the holder\'s class)')
          return
        }
      }
      if (caught != null) { t.row(row, 'fail', 'error: ' + caught); return }
      t.row(row, out.ok ? 'pass' : 'fail', out.note)
    }

    guarded('holder', 'cantrip', function () {
      var Items = Java.loadClass('dev.acemagex.cantrip.staff.CantripItems')
      var holder = Items.STAFF
      var id = String(holder.getId())
      var value = holder.get()
      var key = value == null ? null : Registries.DATA_COMPONENT_TYPE.getKey(value)
      var ok = value != null && key != null && String(key) == id
      return { ok: ok, note: 'CantripItems.STAFF: id ' + id + ', its value registered as ' + key }
    })

    guarded('item', 'lode', function () {
      var Lode = Java.loadClass('dev.acemagex.lode.Lode')
      var holder = Lode.DOWSING_ROD
      var id = String(holder.getId())
      var value = holder.get()
      var key = value == null ? null : String(Registries.ITEM.getKey(value))
      var ok = id == 'lode:dowsing_rod' && key == id
      return { ok: ok, note: 'Lode.DOWSING_ROD: id ' + id + ', its item registered as ' + key }
    })

    guarded('block', 'trellis', function () {
      var Trellis = Java.loadClass('dev.acemagex.trellis.core.world.TrellisRegistry')
      var holder = Trellis.SOIL
      var id = String(holder.getId())
      var value = holder.get()
      var key = value == null ? null : String(Registries.BLOCK.getKey(value))
      var ok = id == 'trellis:soil' && key == id
      return { ok: ok, note: 'TrellisRegistry.SOIL: id ' + id + ', its block registered as ' + key }
    })

    t.fromRows('scripts reading NeoForge holder fields')
  }
}
