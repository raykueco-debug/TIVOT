cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
H=in_gk/hailuo
E="env TIVOT_GEN=960x544 TIVOT_FIT=1.0 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode idle --fps 16 --width 960"
$E --files $H/gk_many_beam_last.png --end $H/gk_many_A_green.png --length 33 --seed 14101 --prompt "skeletal multi-headed bone dragon, white light beams fade away, all skull heads close their jaws and lower back down, body settles back and gets smaller, wings fold into its calm battle stance, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _R --out out/gk_many_beamR_wan
echo ALLDONE
