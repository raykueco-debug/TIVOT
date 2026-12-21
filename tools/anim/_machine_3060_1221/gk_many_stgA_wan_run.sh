cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
H=in_gk/hailuo
E="env TIVOT_GEN=960x544 TIVOT_FIT=1.0 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode idle --fps 16 --width 960"
$E --files $H/gk_many_A_green.png --length 49 --seed 14321 --prompt "skeletal multi-headed bone dragon gets hit and loses its balance, staggers and sways, body lurches to one side, skull heads jolt and droop, then it steadies itself and returns to its battle stance, wings held folded and still in place, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _stgA --out out/gk_many_stgA_wan
echo ALLDONE
