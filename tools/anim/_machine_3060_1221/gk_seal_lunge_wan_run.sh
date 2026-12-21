cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
K=in_gk/kling_crash
E="env TIVOT_GEN=960x544 TIVOT_FIT=1.0 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode idle --fps 16 --width 960"
$E --files $K/start_idle0.png --end $K/end_lunge_v3_2.png --length 17 --seed 13311 --prompt "skeletal bone dragon, sudden violent lunge at the camera, head first, fast powerful dash, skull rushes at the viewer, jaws open, wings swept back, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _lunge17 --out out/gk_seal_crashR_wan
echo ALLDONE
