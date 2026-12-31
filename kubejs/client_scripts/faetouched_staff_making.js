// PLACEHOLDERS, all of it: what the recipe viewer says of the way from a log to a cast (issue 125), since carving, tracing and
// studying are no recipes. The words are in assets/faetouched/lang/en_us.json, the way itself in
// server_scripts/faetouched_staff_making.js. Without Cantrip and Stint the items are not there, and neither are the pages.
RecipeViewerEvents.addInformation('item', function (e) {
  // Asked here and not above: client scripts load before any mod's item is registered.
  if (!Item.exists('faetouched:cantrip_carving_tool')) return
  ;[
    ['faetouched:cantrip_carving_tool', 'carving_tool'],
    ['faetouched:cantrip_staff', 'staff'],
    ['faetouched:cantrip_tracing_table', 'tracing_table'],
    ['faetouched:cantrip_study', 'study'],
    ['faetouched:cantrip_workstation', 'workstation'],
    ['faetouched:cantrip_staff_stand', 'staff_stand'],
    ['faetouched:cantrip_cutting_block', 'cutting_block'],
    ['faetouched:cantrip_attuning_stone', 'attuning_stone'],
    ['faetouched:cantrip_reading_stand', 'reading_stand'],
    ['cantrip:broken_staff', 'broken_staff']
  ].forEach(function (page) { if (Item.exists(page[0])) e.add(page[0], [Text.translate('info.faetouched.staff_making.' + page[1])]) })
})
