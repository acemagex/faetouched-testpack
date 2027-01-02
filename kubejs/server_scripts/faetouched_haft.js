// `/haftandhelm kit graded`: a sword and a pickaxe each of a poor, a middling and two fine pieces of metal (a hard one and a
// tough one), from the loot table faetouched:haft_graded. What a grade does is in data/faetouched/haftandhelm/trait/.
// `/haftandhelm kit cloth`: a doublet lined with the finest blue moon silk, linings of other cloths and dyes to change it for, and
// a bench and a stick to do it with, from the loot table faetouched:haft_cloth.
// `/haftandhelm kit armour`: a sound doublet with a plate, one with mail that is nearly due for every symptom, a cap, and what they
// are put together from and mended with, from the loot table faetouched:haft_armour.
// `/haftandhelm kit pieces`: what the tools are put together from, on a mending bench, from the loot table faetouched:haft_pieces.
// `/haftandhelm kit`: Haft and Helm's test tools and all that mends them, from the loot table faetouched:haft_kit. The last
// pickaxe is nearly due for every symptom: its edge is dull after two blocks of stone, its head loose after three, its haft cracked
// after four, its finish grimy after five. Once the head is loose, each block has 1 chance in 25 to send it off. The items are
// startup_scripts/faetouched_haft.js.
var HaftKitCommands = Java.loadClass('net.minecraft.commands.Commands')

ServerEvents.commandRegistry(function (event) {
  if (!Item.exists('faetouched:haft_pickaxe')) return
  function gives(table) {
    return function (ctx) {
      var player = ctx.source.getPlayerOrException()
      ctx.source.server.runCommandSilent('loot give ' + player.username + ' loot ' + table)
      return 1
    }
  }
  event.register(HaftKitCommands.literal('haftandhelm').then(HaftKitCommands.literal('kit')
    .requires(function (src) { return src.hasPermission(2) })
    .executes(gives('faetouched:haft_kit'))
    .then(HaftKitCommands.literal('pieces').executes(gives('faetouched:haft_pieces')))
    .then(HaftKitCommands.literal('armour').executes(gives('faetouched:haft_armour')))
    .then(HaftKitCommands.literal('graded').executes(gives('faetouched:haft_graded')))
    .then(HaftKitCommands.literal('cloth').executes(gives('faetouched:haft_cloth')))))
})
