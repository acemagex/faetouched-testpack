# /function faetouched:try/workshop: the staff workshop's blocks, two ready staves and raw gems, in any world (the author's test list).
# The staves are made in the hand by Cantrip's own commands, so it has to be empty.
execute if items entity @s weapon.mainhand * run return run tellraw @s {"text":"Empty your main hand, then run it again.","color":"gold"}
gamemode survival @s
# The other staff, nobody's yet. It drops at your feet whole, which leaves the hand free for yours.
item replace entity @s weapon.mainhand with faetouched:cantrip_staff
cantrip set frame faetouched:f2
cantrip set wood faetouched:w2
cantrip set enchantment faetouched:n1
cantrip set gem 1 faetouched:s1
cantrip set glyph 1 faetouched:l5
cantrip set gem 2 faetouched:s2
cantrip set glyph 2 faetouched:l3
cantrip set gem 3 faetouched:s3
cantrip set glyph 3 faetouched:l1
cantrip set gem 4 faetouched:s5
cantrip set glyph 4 faetouched:l1
summon minecraft:item ~ ~0.2 ~ {Tags:["faetouched_try"],Item:{id:"faetouched:cantrip_staff",count:1}}
data modify entity @e[type=minecraft:item,tag=faetouched_try,distance=..2,sort=nearest,limit=1] Item set from entity @s SelectedItem
tag @e[type=minecraft:item,tag=faetouched_try,distance=..2] remove faetouched_try
# Yours, with one face empty for a gem that is cut and sent.
item replace entity @s weapon.mainhand with faetouched:cantrip_staff
cantrip set frame faetouched:f1
cantrip set wood faetouched:w1
cantrip set enchantment faetouched:n1
cantrip set glyph 1 faetouched:l1
cantrip set gem 2 faetouched:s2
cantrip set glyph 2 faetouched:l4
cantrip set gem 3 faetouched:s3
cantrip set glyph 3 faetouched:l2
cantrip set gem 4 faetouched:s4
cantrip set glyph 4 faetouched:l6
cantrip attune
cantrip charges full
cantrip learn all
cantrip forget faetouched:s6
give @s faetouched:cantrip_staff_stand 2
give @s faetouched:cantrip_cutting_block
give @s faetouched:cantrip_attuning_stone
give @s faetouched:cantrip_reading_stand
give @s faetouched:cantrip_raw_j1 8
give @s faetouched:cantrip_raw_j2 8
give @s faetouched:cantrip_raw_j3 8
give @s faetouched:cantrip_spellbook
give @s faetouched:cantrip_r1
