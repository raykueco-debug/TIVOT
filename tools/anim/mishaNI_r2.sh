cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="silver-haired young male fighter with short hair and red eyes in a white and black military uniform with gold trim and a long black cape, cold expression with closed lips, plain solid cyan background, static camera, anime cel shading, clean lineart"
G(){ :; env TIVOT_BG=cyan TIVOT_GEN=832x896 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_mishaNI/mishaNI_$1.png --end in_mishaNI/mishaNI_$2.png --mode idle --fps 16 --width 832 --length $4 --seed $3 --suffix _$2 --out out/enemy_atk --prompt "$5, $T"; echo "DONE $1_$2"; }
for k in A T F F2; do cp in_mishaNI/$k.png in_mishaNI/mishaNI_$k.png; done
G F2 A 9964 17 "He leaps straight backward away from the camera at high speed, his face and then his whole body coming into view, his cape and hair streaming forward toward the viewer, he lands on his feet and settles into a calm standing pose with the saber lowered at his side, thin golden ribbons drift around his cape"
echo ALLDONE
