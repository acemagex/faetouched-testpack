// Heddle 0.6.0 and Qualia 0.9.0, what only a client shows, for the author's eye (B-114; suite/qualia/docs/testing.md
// "H13"). Every fix in 0.6.0 and 0.9.0 is covered by plain Java tests and headless server runs, except what a client
// draws or receives: tooltips of item formulas, EMI info pages and recipe marks, a labels shape summary, a model
// override by label, and client state clearing on leaving a world. H13 places no mobs; it gives the watching player the
// items and ends asking for the author's judgment.
//   A. Tooltips of item formulas (all carrying faetouched:h13_edge at 50, main hand, generic.attack_damage add_value):
//     1  h13_plain          wooden sword    edge x 0.1                                 answers on client: +5 tooltip, +5 real
//     2  h13_loot           stone sword     edge x 0.1 + loot_number (provider 0)      server-only: no tooltip bonus, +5 real
//     3  h13_light_default  diamond sword   edge x 0.1 + light (no kind = combined)    server-only: no tooltip bonus, +5 real
//     4  h13_light_sky      netherite sword edge x 0.1 + light (kind sky)              answers on client: +5 tooltip, +5 real
//     5  h13_clock          wooden axe      if time_of_day >= 13000 then 6 else 2,     answers on client: tooltip +2 day / +6 night;
//                                           only with edge (when at_least 1)
//                                                                                      real bonus sampled when taken in hand
//     6  h13_zero           stone axe       edge x 0                                   answers on client: no tooltip bonus (plain green
//                                                                                      attack damage untouched), +0 real
//   B. /qualia effect list: reports rows 1, 4, 5, 6 as answering on a client, rows 2 and 3 as server-only.
//   C. EMI info pages and recipe marks (behind local/suite-test.json, h13_recipes.js; run /emiacc reload --force if
//      EmiAccelerator kept an older index):
//     7  h13_star   gold ingot + clay ball -> gold ingot; carry/h13_star.json uses {"item": "*"} in both from and to
//                   for faetouched:h13_finish (Gold Ingot gets the info page, "rough, polished", and kept-by line;
//                   recipe mark says "every label of any input")
//     8  h13_tag    compass + clay ball -> compass; carry/h13_tag.json uses "#minecraft:compasses" in to for
//                   faetouched:h13_edge (Compass gets the info page and kept-by line; Recovery Compass gets none)
//     9  slot       left out: no recipe in the test world names output slots in a carry rule
//   D. A labels quale (faetouched:h13_finish: rough, polished):
//     10 model by label  two gold ingots (rough: vanilla ingot; polished: vanilla gold nugget via gold_ingot.json
//                        override on faetouched:h13_finish/polished = 1); its label names show on Gold Ingot's EMI page
//   E. Leaving to the title screen and rejoining (client state clears and returns), plus /reload for the log check.
//   F. H11 look smoke re-check (/testworld watch start H11, /qualia look status).
//   G. Optional: timed Regeneration II over H11's infinite Regeneration I, then clearing faetouched:h11_life.
// What H13 cannot show: health and light against a real entity or position on a client (Qualia's item tooltip context
// passes the stack alone, with no entity and no position), and the slot selector in EMI (row 9: no recipe names slots).
// Run in single-player, in a test world, with /testworld watch start H13.
var TEST_WORLD_TESTS = typeof TEST_WORLD_TESTS == 'undefined' ? {} : TEST_WORLD_TESTS

TEST_WORLD_TESTS['H13'] = {
  id: 'H13',
  title: 'Heddle 0.6.0 and Qualia 0.9.0 by eye: item formula tooltips, EMI carry pages, labels summary and model, logout clear',
  from: 'systems suite phase 1 review (B-114), its play stop',
  timeout: 20 * 20,
  expect: 2,
  run: function (t) {
    if (typeof Qualia === 'undefined') { t.done('skipped', 'Qualia is not installed'); return }
    var E = 'faetouched:h13_edge'
    var F = 'faetouched:h13_finish'
    var rm = t.server.getRecipeManager()
    var starLoaded = rm.byKey(twRl('faetouched:h13_star')).isPresent()
    var tagLoaded = rm.byKey(twRl('faetouched:h13_tag')).isPresent()
    var gated = starLoaded && tagLoaded

    var notes = []
    var players = t.server.getPlayerList().getPlayers()
    if (players.size() == 0) notes.push('no player to give the items to (run it in single-player)')
    for (var i = 0; i < players.size(); i++) {
      var p = players.get(i)
      try {
        p.give(Qualia.set(Item.of('minecraft:wooden_sword'), E, 50))
        p.give(Qualia.set(Item.of('minecraft:stone_sword'), E, 50))
        p.give(Qualia.set(Item.of('minecraft:diamond_sword'), E, 50))
        p.give(Qualia.set(Item.of('minecraft:netherite_sword'), E, 50))
        p.give(Qualia.set(Item.of('minecraft:wooden_axe'), E, 50))
        p.give(Qualia.set(Item.of('minecraft:stone_axe'), E, 50))
        p.give(Qualia.set(Item.of('minecraft:gold_ingot'), F, 'rough'))
        p.give(Qualia.set(Item.of('minecraft:gold_ingot'), F, 'polished'))
        p.give(Item.of('minecraft:compass'))
        p.give(Item.of('minecraft:recovery_compass'))
      } catch (err) { notes.push('the player could not be given the items: ' + err) }
    }
    if (notes.length) { t.done('error', 'the setup failed, so there is nothing to judge: ' + notes.join('; ')); return }

    t.judgment('Heddle 0.6.0 and Qualia 0.9.0 by eye: hover the six tools and check /attribute on them, test the wooden axe across /time set day and night, run /qualia effect list, compare the two gold ingots, check Gold Ingot, Compass and Recovery Compass in EMI, leave to the title screen and come back (and run /reload), then glance at H11 (the steps are in the results file and in suite/qualia/docs/testing.md, H13). Does every row and step read right, and does anything look wrong?',
      {
        gate: gated
          ? 'open: faetouched:h13_star and faetouched:h13_tag are loaded (rows 7, 8 and row 10\'s EMI page are ready; run /emiacc reload --force if EMI kept an older index)'
          : 'shut: minecraft/local/suite-test.json is absent, so faetouched:h13_star and faetouched:h13_tag are not loaded (rows 1 to 6, /qualia effect list and row 10\'s model work without it; rows 7, 8 and row 10\'s EMI page need the gate file open before launch)',
        items: [
          '1 wooden sword (h13_plain, edge 50): tooltip +5 bonus, real +5 (vanilla 4 -> 9)',
          '2 stone sword (h13_loot, edge 50): NO tooltip bonus (plain green), real +5 (vanilla 5 -> 10)',
          '3 diamond sword (h13_light_default, edge 50): NO tooltip bonus (plain green), real +5 (vanilla 7 -> 12)',
          '4 netherite sword (h13_light_sky, edge 50): tooltip +5 bonus, real +5 (vanilla 8 -> 13)',
          '5 wooden axe (h13_clock, edge 50): tooltip +2 day / +6 night within a second or two of /time set; real bonus sampled when taken in hand (vanilla 7 -> 9 day / 13 night); a plain wooden axe, with no edge, keeps vanilla 7 and no gold line',
          '6 stone axe (h13_zero, edge 50): NO tooltip bonus, plain green Attack Damage untouched, real +0 (vanilla 9)',
          '7 and 10 gold ingots (h13_finish rough and polished): rough draws as vanilla gold ingot, polished draws as a gold nugget; Gold Ingot\'s EMI page lists "rough, polished" and Gold Ingot (faetouched:h13_star)',
          '8 compass and recovery compass (#minecraft:compasses): Compass\'s EMI page lists H13 edge and Compass (faetouched:h13_tag); Recovery Compass has no Qualia info page'
        ],
        steps: [
          '1. Tooltips (rows 1 to 4 and 6): hover the wooden sword (+5 bonus, gold Attack Damage line), stone sword (no bonus, plain green), diamond sword (no bonus, plain green), netherite sword (+5 bonus, gold line) and stone axe (no bonus, plain green untouched). Hovering rows 2 and 3 several times should stay quiet after one log line per file.',
          '2. Real bonuses (rows 1 to 4 and 6): hold each in your main hand and run /attribute @s minecraft:generic.attack_damage get: wooden sword 9 (+5), stone sword 10 (+5 despite no tooltip bonus), diamond sword 12 (+5 despite no tooltip bonus), netherite sword 13 (+5), stone axe 9 (+0).',
          '3. Clock formula (row 5): run /time set day, hold the wooden axe, hover it (+2 bonus) and run /attribute @s minecraft:generic.attack_damage get (9). Run /time set night: within a second or two hover the axe (tooltip now +6), run /attribute BEFORE switching slots (still 9: sampled when taken in hand), then switch hotbar slots away and back and run /attribute again (now 13).',
          '4. Effect list (B): run /qualia effect list. h13_plain, h13_light_sky, h13_clock and h13_zero must say [formula answers on client]; h13_loot and h13_light_default must say [formula is server-only (no tooltip bonus)].',
          '5. Model by label (row 10): look at the two gold ingots in your inventory and hand: rough looks like a gold ingot; polished looks like a gold nugget.',
          '6. EMI pages and marks (rows 7, 8 and 10; needs local/suite-test.json open): if a new recipe or info page is missing, run /emiacc reload --force and look again. Open Gold Ingot in EMI: its info page shows H13 finish, "rough, polished", and Gold Ingot (faetouched:h13_star); the recipe faetouched:h13_star (gold ingot + clay ball -> gold ingot) carries a diamond mark saying "Keeps / H13 finish: every label of any input". Open Compass in EMI: its info page shows H13 edge and Compass (faetouched:h13_tag), and faetouched:h13_tag carries a diamond mark. Open Recovery Compass in EMI: no Qualia info page and no faetouched:h13_tag line. (Optional: /qualia look recipe faetouched:h13_star and /qualia look recipe faetouched:h13_tag.)',
          '7. Leaving and coming back (E): leave to the title screen and open this world again. Hover the wooden sword (+5 is back), stone sword and diamond sword (still no bonus), run /qualia look status, and open Gold Ingot in EMI again (the page and mark are back). Then run /reload and hover the stone sword and diamond sword once more so the log records the second sync and one more server-only notice per file.',
          '8. H11 look check (F): run /testworld watch start H11 and glance at the plot: do the cows still look as their labels say, and does /qualia look status still report three mixins applied?',
          '9. Optional, timed potion over a quale\'s effect (G, right after step 8 gave you faetouched:h11_life 100 and infinite Regeneration I): run /effect give @s minecraft:regeneration 15 1, then immediately /qualia set entity @s faetouched:h11_life 0, and wait 15 seconds: when Regeneration II expires, the regeneration icon goes away and does not come back.'
        ],
        cannot_show: [
          'health and light against a real entity or position on a client: Qualia\'s item tooltip (Effects.java) is the only client rule evaluation today and builds RuleContext with the stack alone (no entity, no position), so health and light always read 0 on both sides; waits for the first mod that evaluates a rule on an entity or position on a client.',
          'row 9 (a slot selector in a carry rule\'s "to"): no existing carry rule or recipe in the test world names output slots, so the slot form is left out of H13.'
        ]
      })
  }
}
