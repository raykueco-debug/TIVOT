# 尼莫 交叉連射・真交錯（A.L. 12-22「不要齊射 要左右交錯射」）：左槍落下的同時右槍上揚，來回兩段成循環
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
WHO="anime silver-haired young fighter with mint green hair tips in a black military coat with gold trim, a black M1911 pistol in each hand, wide braced stance, forearms crossed in front of his chest, wide toothy grin, red eyes locked on the camera."
END="His torso rocks with each jolt, his hair and coat tails sway and billow the whole time. Even flat daylight, clean empty plain solid cyan background, static camera, anime cel shading, clean lineart"
run(){ $PY -X utf8 tivot_wan.py --files in_nemo/nemo_xfire_$1.png --end in_nemo/nemo_xfire_$2.png --mode idle --fps 16 --width 832 --length 9 --seed $3 --suffix _x_$3 --out out/enemy_atk --prompt "$WHO $4 $END"; $PY -X utf8 edge_check.py out/enemy_atk/nemo_xfire_$1_x_$3; }
run UL UR 12421 "The raised hand on the left side of the picture drops quickly down to chest height, its pistol pointing at the camera, and at the same moment the hand on the right side of the picture snaps up with a quick heavy jolt, barrel tipping upward. Forearms stay crossed."
run UR UL 12422 "The raised hand on the right side of the picture drops quickly down to chest height, its pistol pointing at the camera, and at the same moment the hand on the left side of the picture snaps up with a quick heavy jolt, barrel tipping upward. Forearms stay crossed."
