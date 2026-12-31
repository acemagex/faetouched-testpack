// Dramatic Doors has short and tall doors for six woods that Oh The Biomes We've Gone no longer has, so their recipes
// fail to load and nobody can make them (the author, 2026-12-30: hide them). This only hides them from the recipe
// viewer: the items still exist and can be given. Take a wood out again if the biome mod brings it back.

RecipeViewerEvents.removeEntries('item', e => e.remove([
  'dramaticdoors:short_bwg_bulbis_door',
  'dramaticdoors:short_bwg_embur_door',
  'dramaticdoors:short_bwg_ether_door',
  'dramaticdoors:short_bwg_imparius_door',
  'dramaticdoors:short_bwg_nightshade_door',
  'dramaticdoors:short_bwg_sythian_door',
  'dramaticdoors:tall_bwg_bulbis_door',
  'dramaticdoors:tall_bwg_embur_door',
  'dramaticdoors:tall_bwg_ether_door',
  'dramaticdoors:tall_bwg_imparius_door',
  'dramaticdoors:tall_bwg_nightshade_door',
  'dramaticdoors:tall_bwg_sythian_door'
]))
