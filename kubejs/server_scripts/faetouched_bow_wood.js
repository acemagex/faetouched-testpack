// A bow stave crafted from two logs is as good as the poorer of them: a log's grade comes from a tree felled by hand
// (suite/pollard/docs/felled-log.md), and Nock's own recipe hands nothing on. What a clear stave is good for is in
// data/nock/stint/sequence/rough_bow.json, and what a log splits into in data/pollard/stint/sequence/log.json.
ServerEvents.recipes(function (event) {
  if (!Item.exists('nock:bow_stave')) return
  event.remove({ id: 'nock:bow_stave' })
  event.shaped('nock:bow_stave', ['L', 'L'], { L: '#minecraft:logs' }).id('faetouched:bow_stave').modifyResult('faetouched:bow_stave')
  // a felled log splits into staves where it gave sticks before: a stave is half a log's wood, and gives the same four
  event.shapeless('4x minecraft:stick', ['nock:bow_stave']).id('faetouched:sticks_from_bow_stave')
})

// data/faetouched/qualia/carry/bow_stave.json: the lowest soundness of the two logs
ServerEvents.modifyRecipeResult('faetouched:bow_stave', function (event) {
  var out = event.item
  try {
    if (typeof Qualia !== 'undefined') out = Qualia.carry('faetouched:bow_stave', event.grid, event.item)
  } catch (err) {
    console.error('[faetouched] a bow stave could not take the grade of its logs: ' + err)
  }
  event.success(out) // outside the try: it ends the handler by throwing
})
