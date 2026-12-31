# /function faetouched:try/textiles: the textiles' stations and machines in front of you, and what to work on them (the author's test list).
# Stand on open, even ground. It turns you south and replaces no block that is there. From left to right: a hackler behind a
# scutcher that lacks one brick, a motor beside each, then the retting vat, the scutching board, the hackle and the wheel, and a fine sheep.
gamemode survival @s
tp @s ~ ~ ~ 0 20
setblock ~2 ~ ~3 faetouched:retting_vat[facing=north] keep
setblock ~ ~ ~3 faetouched:scutching_board[facing=north] keep
setblock ~-2 ~ ~3 faetouched:hackle[facing=north] keep
setblock ~-4 ~ ~3 faetouched:spinning_wheel[facing=north] keep
setblock ~7 ~ ~3 minecraft:bricks keep
setblock ~5 ~ ~4 minecraft:bricks keep
setblock ~7 ~ ~4 minecraft:bricks keep
setblock ~6 ~ ~4 create:andesite_casing keep
setblock ~5 ~1 ~4 create:andesite_casing keep
setblock ~6 ~1 ~4 create:andesite_casing keep
setblock ~7 ~1 ~4 create:andesite_casing keep
setblock ~5 ~1 ~3 create:shaft[axis=x] keep
setblock ~7 ~1 ~3 create:shaft[axis=x] keep
setblock ~6 ~1 ~3 faetouched:textile_drum[facing=north] keep
setblock ~6 ~ ~3 faetouched:scutcher[facing=north] keep
setblock ~8 ~1 ~3 create:creative_motor[facing=west]{ScrollValue:64} keep
setblock ~5 ~ ~5 minecraft:bricks keep
setblock ~7 ~ ~5 minecraft:bricks keep
setblock ~5 ~ ~6 minecraft:bricks keep
setblock ~7 ~ ~6 minecraft:bricks keep
setblock ~6 ~ ~6 create:andesite_casing keep
setblock ~5 ~1 ~6 create:andesite_casing keep
setblock ~6 ~1 ~6 create:andesite_casing keep
setblock ~7 ~1 ~6 create:andesite_casing keep
setblock ~5 ~1 ~5 create:shaft[axis=x] keep
setblock ~7 ~1 ~5 create:shaft[axis=x] keep
setblock ~6 ~1 ~5 faetouched:textile_drum[facing=north] keep
setblock ~6 ~ ~5 faetouched:hackler[facing=north] keep
setblock ~8 ~1 ~5 create:creative_motor[facing=west]{ScrollValue:64} keep
give @s supplementaries:flax 4
give @s minecraft:water_bucket
give @s faetouched:retted_flax[qualia:values={format:1,values:{"faetouched:textile_grade":3}}] 8
give @s minecraft:bricks
give @s minecraft:shears
summon minecraft:sheep ~-7 ~ ~3 {Color:0b,Tags:["faetouched_try"]}
qualia set entity @e[type=minecraft:sheep,tag=faetouched_try,distance=..12,sort=nearest,limit=1] faetouched:textile_grade fine
