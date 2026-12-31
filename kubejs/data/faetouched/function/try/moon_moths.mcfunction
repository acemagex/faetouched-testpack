# /function faetouched:try/moon_moths: two bare frames, flowers and two moon moths under a full moon (the author's test list).
# Stand on open, even ground. It turns you south and makes it night. It replaces no block that is there.
gamemode survival @s
time set 18000
tp @s ~ ~ ~ 0 25
setblock ~ ~ ~4 faetouched:bamboo_frame keep
setblock ~2 ~ ~4 faetouched:bamboo_frame keep
setblock ~3 ~-1 ~6 minecraft:grass_block
setblock ~3 ~ ~6 minecraft:lily_of_the_valley keep
setblock ~-3 ~-1 ~6 minecraft:grass_block
setblock ~-3 ~ ~6 minecraft:lily_of_the_valley keep
summon faetouched:moon_moth ~2 ~2 ~8
summon faetouched:moon_moth ~-2 ~2 ~8
give @s regions_unexplored:silver_birch_leaves 32
give @s faetouched:moon_moth_egg 8
