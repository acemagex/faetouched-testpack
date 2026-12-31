// Knack's swap item (systems suite phase 2a, segment 5, B-127; knowledge/technical/suite-bridges/suite-knack.md, "Test swapper item"): a plain
// pack item with no recipe, so the play stop can compare the three knacks. Held in the off hand and used, it moves the
// main-hand pickaxe's knack to the next one (server_scripts/faetouched_knack.js). `use` answering true makes the click
// used up on the client as well as the server (the suite's rule, suite/knack/docs/scripts.md), so Knack never takes the
// same press as an activation. Its texture is a placeholder (tools/placeholder-art.json).
if (Platform.isLoaded('knack')) {
  StartupEvents.registry('item', function (e) {
    e.create('faetouched:knack_swapper').displayName('Knack Swapper').maxStackSize(1)
      .use(function (level, player, hand) { return true })
  })
}
