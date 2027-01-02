# /function faetouched:try/grades: what good metal and clear wood are worth, side by side (the author's test list).
# Stand on open, even ground. It turns you south. It replaces no block that is there.
# Two swords and two pickaxes, a poor and a fine one each, from the kit faetouched:haft_graded; the edges of both pickaxes are worn
# to 150 of the 160 at which they are dull. Left stick: a usual rough bow of plain wood. Right stick: the same bow out of clear wood,
# its limbs 30% closer to even, as data/nock/stint/sequence/rough_bow.json makes them.
gamemode survival @s
time set noon
tp @s ~ ~ ~ 0 20
fill ~4 ~ ~2 ~5 ~3 ~5 minecraft:stone keep
setblock ~2 ~ ~3 nock:tillering_stick[facing=north,half=lower]{held:{id:"nock:rough_bow",count:1,components:{"nock:bow":{limbs:[1.41d,1.44d,1.02d,1.1d,2.12d,1.09d,1.14d,2.34d]}}}} keep
setblock ~2 ~1 ~3 nock:tillering_stick[facing=north,half=upper] keep
setblock ~-2 ~ ~3 nock:tillering_stick[facing=north,half=lower]{held:{id:"nock:rough_bow",count:1,components:{"nock:bow":{limbs:[1.424d,1.445d,1.151d,1.207d,1.921d,1.2d,1.235d,2.075d]}}}} keep
setblock ~-2 ~1 ~3 nock:tillering_stick[facing=north,half=upper] keep
give @s faetouched:haft_sword[haftandhelm:made_of=[{"place":"blade","item":{"id":"faetouched:haft_sword_blade","count":1,"components":{"qualia:values":{"format":1,"values":{"anneal:forging":10}}}}},{"place":"hilt","item":{"id":"faetouched:haft_sword_hilt","count":1}}]]
give @s faetouched:haft_sword[haftandhelm:made_of=[{"place":"blade","item":{"id":"faetouched:haft_sword_blade","count":1,"components":{"qualia:values":{"format":1,"values":{"anneal:temper":2,"anneal:forging":95}}}}},{"place":"hilt","item":{"id":"faetouched:haft_sword_hilt","count":1}}]]
give @s faetouched:haft_pickaxe[haftandhelm:made_of=[{"place":"head","item":{"id":"faetouched:haft_pickaxe_head","count":1,"components":{"qualia:values":{"format":1,"values":{"anneal:forging":10}}}}},{"place":"haft","item":{"id":"faetouched:haft_handle","count":1}},{"place":"joint","item":{"id":"faetouched:haft_wedge","count":1}}],haftandhelm:wear={edge:{wear:150}}]
give @s faetouched:haft_pickaxe[haftandhelm:made_of=[{"place":"head","item":{"id":"faetouched:haft_pickaxe_head","count":1,"components":{"qualia:values":{"format":1,"values":{"anneal:temper":5,"anneal:forging":95}}}}},{"place":"haft","item":{"id":"faetouched:haft_handle","count":1}},{"place":"joint","item":{"id":"faetouched:haft_wedge","count":1}}],haftandhelm:wear={edge:{wear:150}}]
give @s nock:drawknife
give @s nock:bow_stave[qualia:values={format:1,values:{"pollard:soundness":3}}]
