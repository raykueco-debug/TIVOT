cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="silver-haired young male fighter with short hair and red eyes in a white and black military uniform with gold trim and a long black cape, cold expression with closed lips, plain solid cyan background, static camera, anime cel shading, clean lineart"
G(){ [ -f "out/enemy_atk/mishaNI_$1_$2/frame_08.webp" ] && { echo "SKIP $1_$2"; return; }; env TIVOT_BG=cyan TIVOT_GEN=832x896 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_mishaNI/mishaNI_$1.png --end in_mishaNI/mishaNI_$2.png --mode idle --fps 16 --width 832 --length $4 --seed $3 --suffix _$2 --out out/enemy_atk --prompt "$5, $T"; echo "DONE $1_$2"; }
C="both boots stay planted on the same spot, the same single edged military saber keeps its exact shape and length, his long cape with white lining billows to the left, hair and gold cords stream in the wind, bright even cyan background"
G V4 V0 9823 25 "The red droplets scatter away and fall out of view, then he slowly and smoothly lowers the clean saber back to his side and settles into his calm standing pose, $C"
echo ALLDONE
