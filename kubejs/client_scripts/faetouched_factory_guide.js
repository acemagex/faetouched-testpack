// Factories (issue 2; knowledge/gameplay/factories.md): the guide, as pages in the recipe viewer on the controller and the ports
// of each factory, and as the chapter "Factories" of the pack's guide book. Both are made here from the same lines, and those
// from data/faetouched/factories.json and the factory's schematic, so a factory added there has its pages by itself. What only
// it does (where goods go, what drives it) is its own line of words, info.faetouched.factories.<name>.
// PLACEHOLDERS: all words are in assets/faetouched/lang/en_us.json.
// Behind the factories' gate the blocks don't exist, and neither do the pages. Test: node tools/test-factory-guide.js

// A factory's frame as its schematic holds it: the blocks, and the open places it leaves out; null if that can't be read.
function factoryGuideFrame(name) {
  try {
    var nbt = NBTIO.read('schematics/' + name + '.nbt')
    if (nbt == null) return null
    var size = [0, 1, 2].map(function (i) { return Number(nbt.getList('size', 3).getInt(i)) })
    var palette = nbt.getList('palette', 10), blocks = nbt.getList('blocks', 10), at = {}, open = []
    for (var i = 0; i < blocks.size(); i++) {
      var block = blocks.getCompound(i), pos = block.getList('pos', 3)
      at[[0, 1, 2].map(function (n) { return Number(pos.getInt(n)) }).join(' ')] = factoryGuideState(palette.getCompound(block.getInt('state')))
    }
    for (var x = 0; x < size[0]; x++) for (var y = 0; y < size[1]; y++) for (var z = 0; z < size[2]; z++) {
      if (!at[x + ' ' + y + ' ' + z]) open.push([x, y, z])
    }
    return { at: at, open: open }
  } catch (err) {
    console.warn('Factories: the pages of ' + name + ' say nothing of its frame: ' + err)
    return null
  }
}

// A block of the schematic as commands write it: minecraft:hopper[facing=north].
function factoryGuideState(entry) {
  var given = entry.getCompound('Properties'), properties = []
  given.getAllKeys().forEach(function (key) { properties.push(key + '=' + given.getString(key)) })
  return String(entry.getString('Name')) + (properties.length ? '[' + properties.join(',') + ']' : '')
}

// What is said of one factory, in three groups of lines { key, args }. An argument is a number or the IDs of things, which
// each of the two names in its own way.
function factoryGuidePages(file, name, frame) {
  var it = file[name], own = ['faetouched:' + name]
  var say = function (key, args) { return { key: 'info.faetouched.factories.' + key, args: args || [] } }
  return [
    [say('makes', [own, [it.product], [it.raw]])]
      .concat(file.fillers.map(function (tier) {
        return say('full_set', [tier.blocks, it.raw_per_charge, [it.raw], it.yield[tier.name], [it.product]])
      }))
      .concat([frame == null ? say('fillers') : say('fillers_of', [frame.open.length])]),
    [say('build'), say('missing', [own, file.ghosts.reach])],
    [say(name), say('stops')]
  ]
}

// The factories that are in this game: fn(the data file, a factory's name, its frame).
function factoryGuideEach(fn) {
  var file = JSON.parse(String(JsonIO.readString('kubejs/data/faetouched/factories.json')))
  Object.keys(file).filter(function (name) { return file[name].yield && Item.exists('faetouched:' + name) })
    .forEach(function (name) { fn(file, name, factoryGuideFrame(name)) })
}

RecipeViewerEvents.addInformation('item', function (e) {
  var said = function (arg) {
    return Array.isArray(arg) ? arg.map(function (id) { return String(Item.of(id).getHoverName().getString()) }).join(' / ') : String(arg)
  }
  factoryGuideEach(function (file, name, frame) {
    var id = 'faetouched:' + name
    var blocks = [id, id + '_intake', id + '_outlet'].filter(function (block) { return Item.exists(block) })
    factoryGuidePages(file, name, frame).forEach(function (page) {
      e.add(blocks, page.map(function (line) { return Text.translate.apply(Text, [line.key].concat(line.args.map(said))) }))
    })
  })
})

// The book is Patchouli's. Its title is in Faetouched Fixes (patchouli_guide_book), which also lets its pages come from here: a
// book in the pack's own folder reads only files that lie there. The pages are made as the game starts, before it has read its
// words, so names stay keys that the book looks up when a page is opened. A changed number needs a restart.
ClientEvents.generateAssets('after_mods', function (e) {
  var book = 'faetouched:patchouli_books/guide/en_us/', any = null
  var said = function (arg) {
    if (!Array.isArray(arg)) return String(arg)
    var names = arg.map(function (id) { return { translate: String(Item.of(id).getDescriptionId()) } })
    return names.length == 1 ? names[0] : { text: '', extra: names.reduce(function (all, one) { return all.concat(all.length ? [{ text: ' / ' }, one] : [one]) }, []) }
  }
  var words = function (line) { return { translate: line.key, 'with': line.args.map(said) } }
  factoryGuideEach(function (file, name, frame) {
    var lines = factoryGuidePages(file, name, frame), pages = []
    var full = lines[0].filter(function (line) { return /full_set$/.test(line.key) })
    var others = [].concat.apply([], lines).filter(function (line) { return full.indexOf(line) < 0 })
    var first = others.shift()
    if (frame != null) {
      // The picture: the frame with the plainest parts in its open places, in the schematic's own places. A turning corner reaches
      // out of its frame: the words begin one line lower, and there is no heading, which it would cover. Patchouli drops what is
      // attached to a text that isn't empty, so the line break is attached too.
      var key = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', mapping = {}, places = {}, keyOf = {}
      var put = function (state, pos) {
        if (!keyOf[state]) { keyOf[state] = key.charAt(Object.keys(keyOf).length); mapping[keyOf[state]] = state; places[keyOf[state]] = [] }
        places[keyOf[state]].push(pos)
      }
      Object.keys(frame.at).forEach(function (at) { put(frame.at[at], at.split(' ').map(Number)) })
      frame.open.forEach(function (at) { put(file.fillers[0].blocks[0], at) })
      pages.push({ type: 'patchouli:multiblock', name: '', multiblock: { mapping: mapping, sparse_pattern: places }, enable_visualize: false, text: { text: '', extra: [{ text: '$(br)' }, words(first)] } })
    } else pages.push({ type: 'patchouli:text', text: words(first) })
    // A book's page is small: the full sets stand together, every other line on a page of its own.
    pages.push({ type: 'patchouli:text', text: { text: '', extra: full.reduce(function (all, line) { return all.concat(all.length ? [{ text: '$(br2)' }, words(line)] : [words(line)]) }, []) } })
    others.forEach(function (line) { pages.push({ type: 'patchouli:text', text: words(line) }) })
    any = any || 'faetouched:' + name
    e.json(book + 'entries/factories/' + name, { name: String(Item.of('faetouched:' + name).getDescriptionId()), icon: 'faetouched:' + name, category: 'faetouched:factories', pages: pages })
  })
  // Without a factory there is no chapter either, and the book has only its title page.
  if (any) e.json(book + 'categories/factories', { name: 'book.faetouched.guide.factories', description: 'book.faetouched.guide.factories.says', icon: any, sortnum: 1 })
})
