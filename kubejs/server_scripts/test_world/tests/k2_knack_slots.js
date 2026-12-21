// Knack 0.1.0's component, slots and rules (B-124; suite/knack/docs/testing.md, K2). Needs the test files K1 generates
// under -Dknack.test=true; without the switch every row says skipped. The rules run through Heddle's reader, as data would.
//   grant        knack:grant on an iron shovel confers faetouched:k_flat; knack:has then says yes (Knack.carries)
//   swap         knack:swap moves the slot to the next allowed knack (Knack.allowed's order)
//   remove       knack:remove empties the slot
//   fixed        a fixed knack is left by knack:swap and by a plain knack:remove, and removed with force
//   stored       a knack in a slot the tool type lacks, and one the slot does not allow, read inactive (Knack.slots), and
//                knack:has says no for them
//   saved form   the component survives its saved form
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['K2'] = {
  id: 'K2',
  title: 'Knack 0.1.0: the component, slots and rule types',
  from: 'systems suite phase 2a, segment 2 (B-124)',
  timeout: 10 * 20,
  expect: 1,
  run: function (t) {
    if (!Platform.isLoaded('knack')) { t.done('skipped', 'Knack is not installed'); return }
    if (!Java.loadClass('java.lang.Boolean').getBoolean('knack.test')) { t.done('skipped', 'the server runs without -Dknack.test=true: no test files'); return }
    var KnackMod = Java.loadClass('dev.acemagex.knack.Knack')
    var server = Java.loadClass('net.neoforged.neoforge.server.ServerLifecycleHooks').getCurrentServer()
    var level = server.overworld()
    var HeddleApi = Java.loadClass('dev.acemagex.heddle.api.HeddleApi')
    var RuleContext = Java.loadClass('dev.acemagex.heddle.api.RuleContext')
    var Outputs = Java.loadClass('dev.acemagex.heddle.api.Outputs')
    var JsonParser = Java.loadClass('com.google.gson.JsonParser')
    var ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
    var Items = Java.loadClass('net.minecraft.world.item.Items')
    var List = Java.loadClass('java.util.List')
    var JMap = Java.loadClass('java.util.Map')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var KnackSlots = Java.loadClass('dev.acemagex.knack.api.KnackSlots')
    var Conferred = Java.loadClass('dev.acemagex.knack.api.KnackSlots$Conferred')
    var NbtOps = Java.loadClass('net.minecraft.nbt.NbtOps')
    var CompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
    var rules = HeddleApi.rules(server.registryAccess())
    function apply(stack, json) {
      var outcome = rules.outcome(JsonParser.parseString(json)).getOrThrow()
      var copy = stack.copy()
      var outputs = Outputs.ofItems(List.of(copy))
      outcome.apply(RuleContext.of(level).item(copy).build(), outputs)
      return outputs.items().get(0)
    }
    function has(stack, knack) {
      var cond = rules.condition(JsonParser.parseString('{ "type": "knack:has", "knack": "' + knack + '" }')).getOrThrow()
      return cond.test(RuleContext.of(level).item(stack).build()).passed()
    }
    function knackIn(stack) {
      var s = Knack.slots(stack)
      return s.size() > 0 && s.get(0).knack != null ? String(s.get(0).knack) : 'none'
    }
    function check(name, fn, describe) {
      var got
      try { got = fn() } catch (err) { t.row(name, 'error', 'threw ' + err); return }
      t.log(name + ': ' + got)
      t.row(name, got === true ? 'pass' : 'fail', describe + (got === true ? '' : ' (got ' + got + ')'))
    }
    var shovel = new ItemStack(Items.IRON_SHOVEL)
    var granted = shovel
    check('grant', function () {
      granted = apply(shovel, '{ "type": "knack:grant", "knack": "faetouched:k_flat" }')
      return has(granted, 'faetouched:k_flat') && Knack.carries(granted, 'faetouched:k_flat') ? true : 'slots ' + Knack.slots(granted)
    }, 'knack:grant confers faetouched:k_flat, and knack:has says yes')
    var swapped = granted
    check('swap', function () {
      swapped = apply(granted, '{ "type": "knack:swap", "slot": "active" }')
      var allowed = Knack.allowed(swapped, 'active')
      return knackIn(swapped) == String(allowed.get(1)) ? true : knackIn(swapped) + ' after a swap from ' + knackIn(granted) + '; allowed ' + allowed
    }, 'knack:swap moves the slot to the next knack the slot allows')
    check('remove', function () {
      var removed = apply(swapped, '{ "type": "knack:remove", "slot": "active" }')
      return knackIn(removed) == 'none' ? true : knackIn(removed)
    }, 'knack:remove empties the slot')
    check('fixed', function () {
      var fixed = apply(shovel, '{ "type": "knack:grant", "knack": "faetouched:k_flat", "fixed": true }')
      var afterSwap = apply(fixed, '{ "type": "knack:swap", "slot": "active" }')
      var afterRemove = apply(fixed, '{ "type": "knack:remove", "slot": "active" }')
      var forced = apply(fixed, '{ "type": "knack:remove", "slot": "active", "force": true }')
      return knackIn(afterSwap) == 'faetouched:k_flat' && knackIn(afterRemove) == 'faetouched:k_flat' && knackIn(forced) == 'none'
        ? true : 'swap ' + knackIn(afterSwap) + ', remove ' + knackIn(afterRemove) + ', forced ' + knackIn(forced)
    }, 'a fixed knack is left by a swap and by a plain remove, and removed with force')
    check('stored', function () {
      // through the stack's saved form: KubeJS replaces ItemStack.set and the patch builder's set with versions that turn
      // the value into JSON, which a KnackSlots is not; the component's ID comes from its own holder
      function withSlots(slots) {
        var tag = new CompoundTag()
        tag.putString('id', 'minecraft:iron_shovel')
        tag.putInt('count', 1)
        var components = new CompoundTag()
        components.put(String(KnackMod.KNACKS.getId()), KnackSlots.CODEC.encodeStart(NbtOps.INSTANCE, slots).getOrThrow())
        tag.put('components', components)
        return ItemStack.parseOptional(server.registryAccess(), tag)
      }
      var gone = withSlots(new KnackSlots(JMap.of('gone', new Conferred(ResourceLocation.parse('faetouched:k_flat'), false))))
      var notAllowed = withSlots(new KnackSlots(JMap.of('active', new Conferred(ResourceLocation.parse('faetouched:k_unknown'), false))))
      var goneSlots = Knack.slots(gone)
      var last = goneSlots.get(goneSlots.size() - 1)
      var bad = Knack.slots(notAllowed).get(0)
      return String(last.slot) == 'gone' && last.active === false && bad.active === false && !has(gone, 'faetouched:k_flat') && !has(notAllowed, 'faetouched:k_unknown')
        ? true : 'gone ' + goneSlots + ', not allowed ' + bad
    }, 'a knack in a slot the tool type lacks, and one the slot does not allow, read inactive; knack:has says no')
    check('saved form', function () {
      var value = KnackMod.knacks().slots(granted)
      var saved = KnackSlots.CODEC.encodeStart(NbtOps.INSTANCE, value).getOrThrow()
      var back = KnackSlots.CODEC.parse(NbtOps.INSTANCE, saved).getOrThrow()
      return back.equals(value) && !value.isEmpty() ? true : String(saved)
    }, 'the component survives its saved form')
    t.fromRows()
  }
}
