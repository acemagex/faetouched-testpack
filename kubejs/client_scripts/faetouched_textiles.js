// PLACEHOLDERS: what the recipe viewer says of the parts of the textile craft that are no recipes (knowledge/gameplay/textiles.md).
// The words are in assets/faetouched/lang/en_us.json.
RecipeViewerEvents.addInformation('item', function (e) {
  // Asked here and not above: client scripts load before any mod's item is registered.
  if (Item.exists('faetouched:thistle_seeds')) {
    e.add('faetouched:thistle_seeds', [Text.translate('info.faetouched.textiles.thistle_seeds'), Text.translate('info.faetouched.textiles.thistle_wind')])
  }
  if (Item.exists('faetouched:byssus')) e.add('faetouched:byssus', [Text.translate('info.faetouched.textiles.byssus'), Text.translate('info.faetouched.textiles.clam_care')])
  ;['bamboo_frame', 'leaf_lined_frame', 'moon_moth_egg', 'moon_cocoon', 'rotting_wrack'].forEach(function (name) {
    if (Item.exists('faetouched:' + name)) e.add('faetouched:' + name, [Text.translate('info.faetouched.textiles.' + name)])
  })
})
RecipeViewerEvents.addInformation('fluid', function (e) {
  if (Fluid.exists('faetouched:thistledown')) e.add('faetouched:thistledown', [Text.translate('info.faetouched.textiles.thistledown')])
})
