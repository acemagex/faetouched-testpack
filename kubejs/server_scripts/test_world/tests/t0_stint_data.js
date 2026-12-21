// Stint 0.1.0's test files (B-142; suite/stint/docs/testing.md, module T). Generated as pack data under faetouched:
// through KubeJS's data generation ONLY when the server runs with -Dstint.test=true, the switch that also registers
// Stint's test step type stint:test_open and live mechanic stint:test_mechanic. In the author's ordinary game no file is
// generated, so nothing loads and nothing is logged. Each target file finds its own vanilla block, so a touch never
// meets two files; every block here needs no tool, so a no-tool harvest drops something (api-sketch-0.1.md, 12).
//   faetouched:t_clay      clay blobs, numbers drawn (richness) and shown, the plain sequence (T2, U1)
//   faetouched:t_hay       hay blobs, a sequence with inputs: two sticks back on completion, one flint never (T3)
//   faetouched:t_pumpkin   pumpkin blobs, the yield with a Qualia outcome (T8)
//   faetouched:t_target    target-block blobs, a time-gated step of 300 ticks, long enough for T4 to unload its chunk first (T4, U1)
//   faetouched:t_sponge    a staked zone of up to 4 x 1 x 4, a live session of 40 ticks (T3; since Stint 0.9.0 one is played on a zone only)
//   faetouched:t_bedrock   bedrock blobs, unbreakable, the builder's floor (T2's guard rows)
//   faetouched:t_zone      a staked zone, up to 8 x 2 x 8, watched one layer above (T7)
//   faetouched:t_cow       a cow, the entity kind (T6)
//   faetouched:t_no_floor, faetouched:t_ore_fails   refused at load (T1): no floor; fail_stint on ore
var STINT_TEST = Platform.isLoaded('stint') && Java.loadClass('java.lang.Boolean').getBoolean('stint.test')

if (STINT_TEST) {
  ServerEvents.generateData('after_mods', function (event) {
    var richness = { type: 'random', min: 0, max: 100, whole: true }
    function blob(block) { return { kind: 'heddle:block_blob', blocks: block, max_size: 16 } }
    function target(name, floor, extra, sequence) {
      var json = { format: 1, floor: floor, sequence: 'faetouched:' + sequence }
      Object.keys(extra).forEach(function (k) { json[k] = extra[k] })
      event.json('faetouched:stint/target/' + name, json)
    }
    target('t_clay', 'none', Object.assign(blob('minecraft:clay'), { numbers: { richness: richness }, shown: ['richness'] }), 't_plain')
    target('t_hay', 'none', blob('minecraft:hay_block'), 't_inputs')
    target('t_pumpkin', 'none', Object.assign(blob('minecraft:pumpkin'), { numbers: { richness: richness } }), 't_yield')
    target('t_target', 'none', blob('minecraft:target'), 't_timed')
    target('t_sponge', 'none', { kind: 'heddle:zone', max_size: [4, 1, 4] }, 't_live')
    target('t_bedrock', 'ore', Object.assign(blob('minecraft:bedrock'), { unbreakable: true }), 't_plain')
    target('t_zone', 'none', { kind: 'heddle:zone', max_size: [8, 2, 8], watch: { above: 1 } }, 't_zone')
    target('t_cow', 'none', { kind: 'heddle:entity', entities: 'minecraft:cow' }, 't_plain')
    // refused at load (T1): a target file with no floor, and fail_stint on ore
    event.json('faetouched:stint/target/t_no_floor', Object.assign({ format: 1, sequence: 'faetouched:t_plain' }, blob('minecraft:mud_bricks')))
    target('t_ore_fails', 'ore', blob('minecraft:mud'), 't_fails')

    function sequence(name, json) { json.format = 1; event.json('faetouched:stint/sequence/' + name, json) }
    sequence('t_plain', { steps: [{ id: 'mark', type: 'stint:mark' }, { id: 'open', type: 'stint:test_open' }] })
    sequence('t_inputs', { steps: [
      { id: 'mark', type: 'stint:mark' },
      { id: 'take', type: 'stint:test_open', input: { item: 'minecraft:stick', count: 2, returns: 'on_complete' } },
      { id: 'finish', type: 'stint:test_open', on_fail: 'fail_stint', input: { item: 'minecraft:flint', count: 1, returns: 'never' } }] })
    sequence('t_yield', { steps: [{ id: 'mark', type: 'stint:mark' }, { id: 'open', type: 'stint:test_open' }],
      yield: [{ run: { type: 'qualia:set_quale_from_number', quale: 'faetouched:h3_purity', carrier: 'item', number: { type: 'target_number', name: 'richness' } } }] })
    sequence('t_timed', { steps: [{ id: 'mark', type: 'stint:mark' }, { id: 'wait', type: 'stint:test_open', length: 300 }, { id: 'last', type: 'stint:test_open' }] })
    sequence('t_live', { harvest: false, steps: [{ id: 'mark', type: 'stint:mark' },
      { id: 'session', type: 'stint:live_session', length: 40, on_fail: 'fail_stint', settings: { mechanic: 'stint:test_mechanic' } }] })
    sequence('t_zone', { harvest: false, steps: [{ id: 'open', type: 'stint:test_open' }] })
    sequence('t_fails', { steps: [{ id: 'mark', type: 'stint:mark' }, { id: 'open', type: 'stint:test_open', on_fail: 'fail_stint' }] })
  })
}
