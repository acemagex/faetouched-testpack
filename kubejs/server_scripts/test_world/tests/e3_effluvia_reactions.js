// E3, every reaction of the pack on Effluvia (suite/effluvia/docs/testing.md), one row each. One after another, since a dimension
// holds one rig: `/effluvia rig rule <reaction>` builds the chamber, the test breaks its red block and waits for what the
// reaction makes or uses up. The two that need the Nether have no chamber, and get a glass cell there.
// What it cannot tell apart: Scalding Steam also cools by itself, so the row "cooling" would pass by "slow_cooling" too.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

// What must be seen: '+gas' more layers of it than before, '-gas' fewer, '=text' a block whose state holds the text,
// '!block' that block gone. Weather and ignition come last: a storm darkens the day, and ignition breaks the plot.
var E3_REACTIONS = {
  acid_mist: ['+sulfuric_acid_mist'],
  annihilation: ['-chlorine', '-hydrogen'],
  bleaching: ['-glimmermist', '-chlorine'],
  burn_off: ['+carbon_dioxide'],
  condensation: ['+condensate'],
  cooling: ['+steam'],
  dissolving: ['-chlorine'],
  fading: ['-glimmermist'],
  fertilizing: ['=minecraft:wheat', '!age=0'],
  flash_boil: ['+steam'],
  fouling: ['-rime', '-sulfur_dioxide'],
  freezing: ['=minecraft:ice'],
  frost_condensation: ['+condensate'],
  grounding: ['-zephyr'],
  hepar: ['+bog_miasma'],
  ice_formation: ['=minecraft:ice'],
  ice_melt: ['=minecraft:water'],
  moonwater_ice: ['+moonwater_condensate'],
  moonwater_rime: ['+moonwater_condensate'],
  quenching_wind: ['+steam'],
  quicksilver_ice: ['+quicksilver_condensate'],
  quicksilver_rime: ['+quicksilver_condensate'],
  recombination: ['+vermilion_condensate'],
  scorching: ['+scalding_steam'],
  slow_cooling: ['+steam'],
  smothering: ['!minecraft:fire'],
  snuffing: ['=lit=false'],
  souring: ['+bog_miasma', '-glimmermist'],
  souring_sulfur_dioxide: ['+sulfur_dioxide', '-glimmermist'],
  sublimate: ['-argent', '-chlorine'],
  sublimation: ['+steam'],
  sweetening: ['-bog_miasma', '-chlorine'],
  thaw: ['+steam'],
  ventilation: ['-methane', '-zephyr'],
  acid_scrub: ['=faetouched:sulfuric_acid', '-sulfur_dioxide'],
  afterdamp: ['+carbon_dioxide'],
  thunder_flash: ['+carbon_dioxide'],
  ignition: ['-hydrogen']
}
var E3_NETHER = { evaporation: ['condensate', 'steam'], thaw_ultrawarm: ['rime', 'steam'] }
var E3_EVERY = 2       // ticks between two looks
var E3_CEILING = 600   // ticks until what has not happened has failed
// A chance of 2% at each check; and wheat on dry soil grows at one random tick in 13, of which the gas gives about one in 46 ticks.
var E3_RARE = { sublimation: 4000, thunder_flash: 4000, fertilizing: 4000 }
var E3_BUILD = 200     // ticks a chamber may take to be built: the chunks beside the plot must tick first

TEST_WORLD_TESTS['E3'] = {
  id: 'E3',
  title: 'Effluvia: the pack\'s forty reactions',
  from: 'EFF-9',
  timeout: 20 * 540,
  expect: 180,
  run: function (t) {
    if (!Platform.isLoaded('effluvia')) { t.row('acid_mist', 'skipped', 'Effluvia is not installed'); t.fromRows(); return }
    // The rig stands three blocks east of the one who asks. Its first corner:
    var x = t.x + 3, y = t.y, z = t.z + 4
    var box = [t.x, y, t.z, t.x + 31, y + 11, t.z + 15].join(' ')
    // The cells of a chamber, inside its glass: one deep, at most three wide and four high.
    var cells = []
    for (var cx = 1; cx <= 3; cx++) for (var cy = 1; cy <= 4; cy++) cells.push([x + cx, y + cy, z + 1])

    var census = () => {
      var seen = { gas: {}, blocks: '' }
      cells.forEach(c => {
        var gas = Effluvia.gasAt(t.level, t.pos(c[0], c[1], c[2]))
        if (gas == null) { seen.blocks += String(t.state(c[0], c[1], c[2])) + ' '; return }
        var name = String(gas).split(':')[1]
        seen.gas[name] = (seen.gas[name] || 0) + Number(Effluvia.layersAt(t.level, t.pos(c[0], c[1], c[2])))
      })
      return seen
    }
    var layers = (seen, gas) => seen.gas[gas] || 0
    var met = (want, before, now) => {
      var rest = want.substring(1)
      if (want[0] == '+') return layers(now, rest) > layers(before, rest)
      if (want[0] == '-') return layers(now, rest) < layers(before, rest)
      return (now.blocks.indexOf(rest) >= 0) == (want[0] == '=')
    }
    // The block to break, or null while no chamber stands.
    var divider = () => {
      var red = cells.filter(c => { var is = t.blockId(c[0], c[1], c[2]); return is == 'minecraft:red_stained_glass' || is == 'minecraft:red_concrete' })
      return red.length == 0 ? null : red[0]
    }
    var place = { sublimation: 'minecraft:desert', thunder_flash: 'minecraft:plains' }

    var names = Object.keys(E3_REACTIONS)
    var next = n => {
      if (n >= names.length) { nether(Object.keys(E3_NETHER), 0); return }
      var name = names[n]
      var wants = E3_REACTIONS[name]
      if (place[name] !== undefined) t.cmd('fillbiome ' + box + ' ' + place[name])
      if (name == 'thunder_flash') t.cmd('weather thunder')
      var before = null
      var ticks = 0
      t.poll(E3_EVERY, () => {
        ticks += E3_EVERY
        if (before == null) {
          // A storm takes some 90 ticks to build up. Gas that came to rest before it would sleep on: only a random tick
          // wakes it for the weather, and there are none here without a player.
          if (name == 'thunder_flash' && t.level.isThundering() != true && ticks < E3_BUILD) return false
          t.cmd('execute positioned ' + t.x + ' ' + y + ' ' + z + ' run effluvia rig rule faetouched:' + name)
          var red = divider()
          if (red == null) {
            if (ticks < 2 * E3_BUILD) return false
            t.row(name, 'fail', 'no chamber was built')
          } else {
            before = census()
            ticks = 0
            t.setblock(red[0], red[1], red[2], 'minecraft:air')
            return false
          }
        } else {
          var now = census()
          var open = wants.filter(w => !met(w, before, now))
          if (open.length > 0 && ticks < (E3_RARE[name] || E3_CEILING)) return false
          if (open.length == 0) t.row(name, 'pass', wants.join(' ') + ', after ' + ticks + ' ticks')
          else t.row(name, 'fail', 'not seen: ' + open.join(' ') + '; before ' + JSON.stringify(before.gas) + ', now ' + JSON.stringify(now.gas) + ' and ' + now.blocks)
        }
        if (name == 'thunder_flash') t.cmd('weather clear')
        next(n + 1)
        return true
      })
    }

    // A cell of glass in the Nether, with the gas put in once its chunk ticks.
    var nether = (rules, n) => {
      var hell = twLevel(t.server, 'minecraft:the_nether')
      var run = c => { twCmd(t.server, 'minecraft:the_nether', c) }
      if (n >= rules.length) {
        run('forceload remove 8 8')
        t.cmd('forceload remove ' + (t.x + 16) + ' ' + t.z)
        t.fromRows()
        return
      }
      var gases = E3_NETHER[rules[n]].map(g => 'faetouched:' + g)
      var at = t.pos(8, 100, 8)
      var put = 0
      var ticks = 0
      t.poll(E3_EVERY, () => {
        ticks += E3_EVERY
        if (put == 0) {
          if (hell.getChunkSource().getChunkNow(0, 0) != null) {
            run('fill 7 99 7 9 101 9 minecraft:glass')
            run('setblock 8 100 8 minecraft:air')
            put = Number(Effluvia.add(hell, at, gases[0], 4))
          }
          if (put > 0) { ticks = 0; return false }
          if (ticks < E3_CEILING) return false
          t.row(rules[n], 'inconclusive', 'no gas went in: the Nether\'s chunk does not tick')
        } else {
          var is = String(Effluvia.gasAt(hell, at))
          if (is != gases[1] && ticks < E3_CEILING) return false
          t.row(rules[n], is == gases[1] ? 'pass' : 'fail', 'the cell holds ' + is + ', after ' + ticks + ' ticks')
        }
        nether(rules, n + 1)
        return true
      })
      if (n == 0) run('forceload add 8 8')
    }

    t.cmd('forceload add ' + (t.x + 16) + ' ' + t.z)
    t.cmd('time set day')
    t.cmd('weather clear')
    next(0)
  }
}
