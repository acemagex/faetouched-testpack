// The textile craft's machines (knowledge/gameplay/textiles.md), the startup half: a recipe type for each, so that each has its
// own page in EMI. The machines are mbd2/machines/{scutcher,hackler,reeler,textile_drum}.json, what they do is
// server_scripts/faetouched_textile_machines.js.
if (Platform.isLoaded('mbd2')) {
  var TEXTILE_RUNS = []

  MBDRegistryEvents.recipeType(function (event) {
    var machines = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/textile_machines.json'))).machines
    Object.keys(machines).forEach(function (id) {
      var most = Math.max.apply(null, machines[id].runs.map(function (run) { return run.gives.length }))
      TEXTILE_RUNS.push({ type: event.createRecipeType('faetouched:' + machines[id].type), out: most })
    })
  })

  // A type made by a script has no page of its own: Multiblocked2 then draws one without slots, and EMI finds no way from an item
  // to it. Here are its slots, by the names Multiblocked2 fills: "@item_import_0" for what goes in, "@item_export_0" on for what
  // comes out.
  StartupEvents.postInit(function () {
    if (!Platform.isClientEnvironment()) return
    try { TEXTILE_RUNS.forEach(textilePage) }
    catch (err) { console.warn('Textiles: the machines have no pages in EMI: ' + err) } // an error would stop the game's start
  })
}

// Out here and not in the block above, so that other scripts have it too: the factories' pages are drawn the same.
// LDLib2 hides flexDirection from scripts; setFlexDirection does the same.
function textilePage(run) {
  var UIElement = Java.loadClass('com.lowdragmc.lowdraglib2.gui.ui.UIElement')
  var ItemSlot = Java.loadClass('com.lowdragmc.lowdraglib2.gui.ui.elements.ItemSlot')
  var ProgressBar = Java.loadClass('com.lowdragmc.lowdraglib2.gui.ui.elements.ProgressBar')
  var UITemplate = Java.loadClass('com.lowdragmc.lowdraglib2.gui.ui.UITemplate')
  var Styles = Java.loadClass('com.lowdragmc.lowdraglib2.gui.ui.style.StylesheetManager')
  var root = new UIElement(), bar = new ProgressBar(), look = root.getLayout()
  var slot = function (name) { var s = new ItemSlot(); s.setId(name); root.addChild(s) }
  look['width(float)'](176)
  look['height(float)'](30)
  look['gapAll(float)'](4)
  look['paddingAll(float)'](6)
  look.setFlexDirection('ROW')
  look.setAlignItems('CENTER')
  root.addClass('panel_bg')
  slot('@item_import_0')
  bar.setId('@progress_bar')
  bar.label(function (label) { label.setText('', false) }) // else it says "Label"
  bar.getLayout()['width(float)'](80)
  bar.getLayout()['height(float)'](14)
  root.addChild(bar)
  for (var i = 0; i < run.out; i++) slot('@item_export_' + i)
  run.type.setUiTemplate(UITemplate['of(com.lowdragmc.lowdraglib2.gui.ui.UIElement,net.minecraft.resources.ResourceLocation[])'](root, [Styles.MC]))
}
