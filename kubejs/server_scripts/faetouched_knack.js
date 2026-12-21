// What the Knack Swapper does (B-127). The item is registered in startup_scripts/faetouched_knack.js; the knacks and
// the pickaxe tool type it cycles through are data/faetouched/knack/. Used from the off hand it runs Knack's own
// knack:swap outcome on the main-hand stack ("next", so an empty slot takes the first and there is no empty step) and
// names the knack on the action bar. The click is not cancelled: the item's own `use` is what uses it up.
if (Platform.isLoaded('knack')) {
  ItemEvents.rightClicked('faetouched:knack_swapper', function (event) {
    var player = event.player
    if (String(event.hand) != 'OFF_HAND') {
      player.displayClientMessage(Text.translate('message.faetouched.knack_swapper.off_hand'), true)
      return
    }
    var stack = player.getMainHandItem()
    if (Knack.toolType(stack) == null) {
      player.displayClientMessage(Text.translate('message.faetouched.knack_swapper.no_tool'), true)
      return
    }
    var ctx = Heddle.context(player.level).actor(player).item(stack).build()
    var out = Heddle.apply(Heddle.outcome({ type: 'knack:swap', slot: 'active', to: 'next' }), ctx, Heddle.outputs().item(stack).build())
    var swapped = out.items().get(0)
    player.setMainHandItem(swapped)
    var slots = Knack.slots(swapped)
    for (var i = 0; i < slots.size(); i++) {
      var slot = slots.get(i)
      if (String(slot.slot) == 'active' && slot.knack != null) {
        player.displayClientMessage(Text.translate('message.faetouched.knack_swapper.now', Knack.name(slot.knack)), true)
        return
      }
    }
  })
}
