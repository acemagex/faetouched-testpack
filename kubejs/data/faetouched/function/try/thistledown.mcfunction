# /function faetouched:try/thistledown: a bed of thistle before a fan that stands still (the author's test list).
# Stand on open, even ground. It turns you south and replaces no block that is there. From left to right: a motor, a clutch with
# the lever that starts the fan, the fan, then a ripe thistle, a silvered one and a growing one. In front of the air over the first two is a collector each.
gamemode survival @s
tp @s ~ ~ ~ 0 20
setblock ~2 ~ ~4 minecraft:farmland[moisture=7] keep
setblock ~1 ~ ~4 minecraft:farmland[moisture=7] keep
setblock ~ ~ ~4 minecraft:farmland[moisture=7] keep
setblock ~-1 ~ ~4 minecraft:farmland[moisture=7] keep
setblock ~-2 ~ ~4 minecraft:farmland[moisture=7] keep
setblock ~5 ~ ~4 create:andesite_casing keep
setblock ~4 ~ ~4 create:andesite_casing keep
setblock ~3 ~ ~4 create:andesite_casing keep
setblock ~2 ~1 ~4 faetouched:thistle[age=3] keep
setblock ~ ~1 ~4 faetouched:silver_thistle[age=1] keep
setblock ~-2 ~1 ~4 faetouched:thistle[age=1] keep
setblock ~2 ~2 ~3 faetouched:gas_collector keep
setblock ~2 ~2 ~5 minecraft:glass keep
setblock ~2 ~3 ~4 minecraft:glass keep
setblock ~ ~2 ~3 faetouched:gas_collector keep
setblock ~ ~2 ~5 minecraft:glass keep
setblock ~ ~3 ~4 minecraft:glass keep
setblock ~1 ~2 ~4 minecraft:glass keep
setblock ~-1 ~2 ~4 minecraft:glass keep
setblock ~3 ~2 ~4 minecraft:glass keep
setblock ~3 ~1 ~4 create:encased_fan[facing=west] keep
setblock ~4 ~1 ~4 create:clutch[axis=x,powered=true] keep
setblock ~4 ~2 ~4 minecraft:lever[face=floor,facing=north,powered=true] keep
setblock ~5 ~1 ~4 create:creative_motor[facing=west]{ScrollValue:128} keep
give @s minecraft:bone_meal 8
give @s faetouched:thistle_seeds 4
give @s create:goggles
give @s minecraft:shears
