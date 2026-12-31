// What a tiny player can climb (Dwindle's block tag dwindle:rough), for the stone and brickwork of the pack's mods. Dwindle's own
// file names the game's blocks and the common tags; data/dwindle/tags/block/rough.json names the pack's cloth, and takes out logs
// without bark. A name that says polished, smooth or cut stays out: small fingers find no hold there.
ServerEvents.tags('block', e => {
  if (!Platform.isLoaded('dwindle')) return
  e.add('dwindle:rough', /^(alexscaves|betterend|betternether|biomesoplenty|biomeswevegone|create|createdeco|regions_unexplored|supplementaries|twilightforest|yungscavebiomes):(?!.*(polished|smooth|cut_|chiseled|jadestone|castle))(.*_)?(cobble[a-z]*|cobbled_[a-z]+|bricks?|[a-z]*stone|granite|andesite|diorite|basalt|argillite|chalk|mud|dirt|thatch|grass_block|moss_block)(_(cracked|slab|stairs|wall))*$/)
  // the ground that Dynamic Trees puts under a trunk
  e.add('dwindle:rough', /^(dynamictrees|dynamictreesplus|dtbop|dtbwg|dtru):rooty_.*(dirt|mud|stone|grass_block|moss_block|argillite|chalk)$/)
})
