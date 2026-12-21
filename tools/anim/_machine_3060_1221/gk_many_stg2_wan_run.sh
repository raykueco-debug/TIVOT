cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
H=in_gk/hailuo; S=in_gk/stg
E="env TIVOT_GEN=960x544 TIVOT_FIT=1.0 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode idle --fps 16 --width 960"
$E --files $H/gk_many_A_green.png --end $S/gk_many_stgB_green.png --length 25 --seed 14311 --prompt "skeletal multi-headed bone dragon, knocked off balance, small stagger forward, body tips slightly toward the camera, skull heads jolt forward and dip, wings held folded and still in place, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _AB --out out/gk_many_stg_wan2
$E --files $S/gk_many_stgB_green.png --end $H/gk_many_A_green.png --length 33 --seed 14312 --prompt "skeletal multi-headed bone dragon, regains balance, pulls back upright into its battle stance, skull heads lift and sway, wings held folded and still in place, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _BA --out out/gk_many_stg_wan2
echo ALLDONE
