// Stint 0.2.0's vein test files (B-149; suite/stint/docs/testing.md, module V). Generated as pack data under faetouched:
// through KubeJS's data generation ONLY when the server runs with -Dstint.test=true (as module T's are), so in the
// author's ordinary game no file is generated and nothing loads. Each target file finds its own vanilla block (none of
// module T's), and every block here needs no tool, so a no-tool harvest drops it. The spike stand-in is
// minecraft:pointed_dripstone, drawn as an item prop.
//   faetouched:t_v1      moss block blobs, ore: tier 1, mark, a beat of 6 on the vein, a second beat of 1, then a test step (V1, V6)
//   faetouched:t_v2      honeycomb block blobs, ore: tier 2, mark, three spikes, the beat along their web, the drive (V2, V4, U3)
//   faetouched:t_v3      packed mud blobs, no floor: mark, two spikes, then a step that fails the stint (V3)
//   faetouched:t_v4      dried kelp blobs, ore: tier 1 on 0.3.0, mark, a memory of 4 on the vein's faces, then a test step (V7)
//   faetouched:t_v5      wet sponge blobs, ore: tier 2 on 0.3.0, spikes drawn one at a time (input count 2, at least 3), no
//                        take-back, lenient, scored by accuracy; a memory of 6 on the web's notches; the drive (V9)
var STINT_VEIN_TEST = Platform.isLoaded('stint') && Java.loadClass('java.lang.Boolean').getBoolean('stint.test')

if (STINT_VEIN_TEST) {
  ServerEvents.generateData('after_mods', function (event) {
    var richness = { type: 'random', min: 0, max: 100, whole: true }
    function target(name, block, floor, sequence) {
      event.json('faetouched:stint/target/' + name, { format: 1, kind: 'heddle:block_blob', blocks: block, max_size: 16, floor: floor,
        numbers: { richness: richness }, shown: ['richness'], sequence: 'faetouched:' + sequence })
    }
    target('t_v1', 'minecraft:moss_block', 'ore', 't_vein1')
    target('t_v2', 'minecraft:honeycomb_block', 'ore', 't_vein2')
    target('t_v3', 'minecraft:packed_mud', 'none', 't_vein3')

    function sequence(name, json) { json.format = 1; event.json('faetouched:stint/sequence/' + name, json) }
    var spikes = function (count) {
      return { id: 'spikes', type: 'stint:set_props', input: { item: 'minecraft:pointed_dripstone', count: count, returns: 'on_complete' },
        settings: { prop: { item: { id: 'minecraft:pointed_dripstone' } }, grid: 2, min_spacing: 1.5, max_gap: 12 } }
    }
    sequence('t_vein1', { steps: [
      { id: 'mark', type: 'stint:mark' },
      { id: 'strike', type: 'stint:beat', settings: { period: 10, window: 2, count: 6 } },
      // a second beat straight after the first (a system mod's data may chain them): its own run must start
      { id: 'strike2', type: 'stint:beat', settings: { period: 10, window: 2, count: 1 } },
      // a last step of the test's own, so the row reads the beat's score before the stint completes
      { id: 'finish', type: 'stint:test_open' }] })
    sequence('t_vein2', { steps: [
      { id: 'mark', type: 'stint:mark' },
      spikes(3),
      { id: 'strike', type: 'stint:beat', settings: { period: 10, window: 2, along: 'spikes', notches_per_gap: 2 } },
      { id: 'drive', type: 'stint:drive', settings: { props: 'spikes', effect: 'faetouched:t_split', stagger: 4, drive_ticks: 8 } }] })
    // 0.3.0 (B-151): the memory step on both tiers, and set_props drawing one spike at a time with accuracy
    target('t_v4', 'minecraft:dried_kelp_block', 'ore', 't_vein4')
    target('t_v5', 'minecraft:wet_sponge', 'ore', 't_vein5')
    sequence('t_vein4', { steps: [
      { id: 'mark', type: 'stint:mark' },
      { id: 'memory', type: 'stint:recall', settings: { from: 'faces', length: 4, lead_ticks: 10 } },
      { id: 'finish', type: 'stint:test_open' }] })
    sequence('t_vein5', { steps: [
      { id: 'mark', type: 'stint:mark' },
      { id: 'spikes', type: 'stint:set_props', input: { item: 'minecraft:pointed_dripstone', count: 2, returns: 'on_complete' },
        settings: { prop: { item: { id: 'minecraft:pointed_dripstone' } }, grid: 2, min_spacing: 1.5, max_gap: 12,
          draw: 'each', take_back: false, min_count: 3, placement: 'lenient', score: 'accuracy' } },
      { id: 'memory', type: 'stint:recall', settings: { from: 'notches', along: 'spikes', notches_per_gap: 2, length: 6, lead_ticks: 10, radius: 0.3 } },
      { id: 'drive', type: 'stint:drive', settings: { props: 'spikes', effect: 'faetouched:t_split', stagger: 4, drive_ticks: 8 } }] })
    sequence('t_vein3', { steps: [
      { id: 'mark', type: 'stint:mark' },
      spikes(2),
      { id: 'finish', type: 'stint:test_open', on_fail: 'fail_stint' }] })
  })
}
