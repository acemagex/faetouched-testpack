// Factories (issue 2; knowledge/gameplay/factories.md): the guide pages in the recipe viewer, on the controller and the ports
// of each factory. They are made from data/faetouched/factories.json and the factory's schematic, so a factory added there has
// its pages by itself. What only it does (where goods go, what drives it) is its own line of words,
// info.faetouched.factories.<name>. PLACEHOLDERS: all words are in assets/faetouched/lang/en_us.json.
// Behind the factories' gate the blocks don't exist, and neither do the pages. Test: node tools/test-factory-guide.js

// The open places of a factory's frame, which its schematic leaves out; null if that can't be read.
function factoryGuidePlaces(name) {
  try {
    var nbt = NBTIO.read('schematics/' + name + '.nbt')
    if (nbt == null) return null
    var size = nbt.getList('size', 3)
    return Number(size.getInt(0)) * Number(size.getInt(1)) * Number(size.getInt(2)) - Number(nbt.getList('blocks', 10).size())
  } catch (err) {
    console.warn('Factories: the page of ' + name + ' does not say how many open places there are: ' + err)
    return null
  }
}

// The pages of one factory, each a list of { key, args }. Three short ones: the viewer sets them below each other.
function factoryGuidePages(file, name, places, nameOf) {
  var it = file[name], own = nameOf('faetouched:' + name), pages = []
  var say = function (key, args) { return { key: 'info.faetouched.factories.' + key, args: (args || []).map(String) } }
  pages.push([say('makes', [own, nameOf(it.product), nameOf(it.raw)])]
    .concat(file.fillers.map(function (tier) {
      return say('full_set', [tier.blocks.map(nameOf).join(' / '), it.raw_per_charge, nameOf(it.raw), it.yield[tier.name], nameOf(it.product)])
    }))
    .concat([places == null ? say('fillers') : say('fillers_of', [places])]))
  pages.push([say('build'), say('missing', [own, file.ghosts.reach])])
  pages.push([say(name), say('stops')])
  return pages
}

RecipeViewerEvents.addInformation('item', function (e) {
  var file = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/factories.json')))
  var nameOf = function (id) { return String(Item.of(id).getHoverName().getString()) }
  Object.keys(file).filter(function (name) { return file[name].yield }).forEach(function (name) {
    var id = 'faetouched:' + name
    if (!Item.exists(id)) return
    var blocks = [id, id + '_intake', id + '_outlet'].filter(function (block) { return Item.exists(block) })
    factoryGuidePages(file, name, factoryGuidePlaces(name), nameOf).forEach(function (page) {
      e.add(blocks, page.map(function (line) { return Text.translate.apply(Text, [line.key].concat(line.args)) }))
    })
  })
})
