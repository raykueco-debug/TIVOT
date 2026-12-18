cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="silver-haired young male fighter with short hair and red eyes in a white and black military uniform with gold trim and a long black cape, cold expression with closed lips, plain solid cyan background, static camera, anime cel shading, clean lineart"
G(){ [ -f "out/enemy_atk/mishaNI_$1_$2/frame_08.webp" ] && { echo "SKIP $1_$2"; return; }; env TIVOT_BG=cyan TIVOT_GEN=832x896 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_mishaNI/mishaNI_$1.png --end in_mishaNI/mishaNI_$2.png --mode idle --fps 16 --width 832 --length $4 --seed $3 --suffix _$2 --out out/enemy_atk --prompt "$5, $T"; echo "DONE $1_$2"; }
for k in T; do cp in_mishaNI/$k.png in_mishaNI/mishaNI_$k.png; done
C="both boots stay planted on the same spot, the same single edged military saber keeps its exact shape and length, golden flame ribbons wave and stream outward to both sides and upward all the time, his long cape billows far out behind him to the left, hair and gold cords stream in the wind, the golden ring floats steadily above his head, bright even cyan background"
G Q1 Q2 9981 13 "Chiburi: the bloodied saber points to the lower right, he coils for a moment, then whips it across to the left in one lightning fast sweep in front of his legs, strong motion blur fan on arm and blade, the red liquid stretches into an arc, $C"
G Q2 K3 9982 13 "Chiburi: the fast leftward sweep ends, the motion blur vanishes, his arm stops sharply and straight at the lower left, the red liquid flies off the blade tip in an arc of round droplets, the blade is clean and shining, $C"
G K3 Q4 9983 13 "The red droplets scatter away and fall out of view, the clean saber is slowly lowered, $C"
G Q4 A3 9984 13 "He calmly lowers the clean saber to his side and exhales, settling into his standing pose, $C"
echo ALLDONE
