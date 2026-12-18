cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="silver-haired young male fighter with short hair and red eyes in a white and black military uniform with gold trim and a long black cape, cold expression with closed lips, plain solid cyan background, static camera, anime cel shading, clean lineart"
G(){ [ -f "out/enemy_atk/mishaNI_$1_$2/frame_08.webp" ] && { echo "SKIP $1_$2"; return; }; env TIVOT_BG=cyan TIVOT_GEN=832x896 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_mishaNI/mishaNI_$1.png --end in_mishaNI/mishaNI_$2.png --mode idle --fps 16 --width 832 --length $4 --seed $3 --suffix _$2 --out out/enemy_atk --prompt "$5, $T"; echo "DONE $1_$2"; }
for k in T; do cp in_mishaNI/$k.png in_mishaNI/mishaNI_$k.png; done
G A2 T 9951 13 "The golden ring above his head bursts into flowing golden ribbons of light as he leans forward and explodes into a charge at the viewer, thrusting his open left hand toward the camera, his saber swept behind him, cape, hair and golden ribbons whipping in the wind"
echo ALLDONE
