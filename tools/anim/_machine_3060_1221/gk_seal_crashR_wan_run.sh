cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
K=in_gk/kling_crash
E="env TIVOT_GEN=960x544 TIVOT_FIT=1.0 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode idle --fps 16 --width 960"
$E --files $K/end_lunge_v3_2.png --end $K/kf_R_mid_green.png --length 33 --seed 13301 --prompt "skeletal bone dragon pulls its head back, closes its jaws, quick wary backstep to the right, body moves away and gets smaller, low and alert, eyes on the viewer, stone slab wings fold up, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _AB --out out/gk_seal_crashR_wan
$E --files $K/kf_R_mid_green.png --end $K/start_idle0.png --length 33 --seed 13302 --prompt "skeletal bone dragon hops back to the left into its place, body comes closer and grows to full size, wings lift open, settles into its battle stance, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _BC --out out/gk_seal_crashR_wan
echo ALLDONE
