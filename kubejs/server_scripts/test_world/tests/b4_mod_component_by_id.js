// Spike B4, the small half left after the code reads (knowledge/archive/proposals/systems-suite-spike.md, "Tier B, cut by the three
// rules"; prototypes/suite-spike/tier-b.md): can a server script read a data component type that a mod registers, by its
// ID? KubeJS converts a string where a DataComponentType is expected (DataComponentWrapper.wrapType, a registry lookup);
// what was never run is the call itself.
// One stack: a Create package made by script (PackageItem.containing) around three raw iron marked 1, which holds Create's
// own component create:package_contents (confirmed in create-1.21.1-6.0.10.jar, AllDataComponents). The script reads it
// with stack.get('create:package_contents') and reports what comes back. The control is the stack's component text
// (getComponentString): if it doesn't name the component, the package wasn't made right and the read tells nothing.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['B4'] = {
  id: 'B4',
  title: 'A server script reads a mod\'s own data component by its ID',
  from: 'systems suite spike, tier B',
  requires: ['spike-b'],
  timeout: 20 * 20,
  expect: 1,
  run: function (t) {
    var PackageItemClass = Java.loadClass('com.simibubi.create.content.logistics.box.PackageItem')
    var ArrayListClass = Java.loadClass('java.util.ArrayList')
    var inside = new ArrayListClass()
    inside.add(t.stack('minecraft:raw_iron', 3, 1))
    var pkg = PackageItemClass.containing(inside)
    var components = String(pkg.getComponentString())
    t.data({ package: twItemId(pkg), componentText: components })
    if (components.indexOf('package_contents') < 0) { t.done('error', 'the package made by script carries no create:package_contents (' + components + '), so the read tells nothing'); return }
    var value
    try { value = pkg.get('create:package_contents') } catch (err) { t.done('fail', 'stack.get(\'create:package_contents\') threw: ' + err); return }
    if (value == null) { t.done('fail', 'stack.get(\'create:package_contents\') returned null although the stack carries the component (' + components + ')'); return }
    var text = String(value)
    var items = []
    try {
      var it = value.nonEmptyItems().iterator()
      while (it.hasNext()) items.push(t.describe(it.next()))
    } catch (err) { t.log('the value has no readable nonEmptyItems(): ' + err) }
    var cls = ''
    try { cls = String(value.getClass().getName()) } catch (err) { cls = 'unknown' }
    t.data({ valueClass: cls, valueText: text, valueItems: items })
    var shows = items.some(function (s) { return s.id == 'minecraft:raw_iron' && s.count == 3 }) || text.indexOf('raw_iron') >= 0
    if (shows) t.pass('stack.get(\'create:package_contents\') returned a ' + cls + ' showing the contents: ' + (items.length ? JSON.stringify(items) : text))
    else t.fail('stack.get(\'create:package_contents\') returned a ' + cls + ' that doesn\'t show the three raw iron: ' + text)
  }
}
