cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
H=in_gk/hailuo; S=in_gk/stg
E="env TIVOT_GEN=960x544 TIVOT_FIT=1.0 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode idle --fps 16 --width 960"
$E --files $H/gk_many_A_green.png --end $S/gk_many_altarB_green.png --length 49 --seed 14401 --prompt "skeletal multi-headed bone dragon transforms, swirling dark smoke and bone dust engulf the body, skull heads crumble and merge into one, ribcage cracks open revealing a candlelit gothic altar inside, golden light rays burst from the chest, bone shards scatter, wings reshape, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _AB --out out/gk_many_altar_wan
$E --files $H/gk_many_A_green.png --end $S/gk_many_downB_green.png --length 33 --seed 14501 --prompt "skeletal multi-headed bone dragon is defeated, staggers, legs give way, collapses heavily onto the ground, wings slump down, skull heads drop limp, dust bursts on impact, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _AB --out out/gk_many_down_wan
echo ALLDONE
