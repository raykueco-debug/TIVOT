cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
K=in_gk/kling_crash
E="env TIVOT_GEN=960x544 TIVOT_FIT=1.0 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode idle --fps 16 --width 960"
$E --files $K/lunge17_last_green.png --end $K/bite_B_green.png --length 25 --seed 13331 --prompt "skeletal bone dragon with hollow empty eye sockets, pale bone white and grey stone colors, fast forward thrust at the camera, head lunges closer and grows bigger, jaws snap shut in a powerful bite, stone slab wings stay spread, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _biteAB --out out/gk_seal_biteAB_wan
echo ALLDONE
