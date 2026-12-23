# 尼莫 BRT 交叉連射（A.L. 12-22：不用從待機接，結尾接得上硬接）：左槍／右槍各一段，頭尾鎖同一張 KF；最後 KF → 硬接架槍 JG
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
K=in_nemo/nemo_xfire_K.png
WHO="anime silver-haired young fighter with mint green hair tips in a black military coat with gold trim, a black M1911 pistol in each hand, wide braced stance, forearms crossed in front of his chest, both pistols aimed at the camera, wide toothy grin, red eyes locked on the camera."
END="His hair and coat tails sway and billow the whole time. Even flat daylight, clean empty plain solid cyan background, static camera, anime cel shading, clean lineart"
R="the wrist snaps back and the barrel tips up by one hand width, the forearm is pushed back toward his chest, his shoulder and torso rock back, then the hand drops straight back to its starting position"
run(){ $PY -X utf8 tivot_wan.py --files $K --end $1 --mode idle --fps 16 --width 832 --length $2 --seed $3 --suffix _$4_$3 --out out/enemy_atk --prompt "$WHO $5 $END"; $PY -X utf8 edge_check.py out/enemy_atk/nemo_xfire_K_$4_$3; }
run $K 13 12411 L2 "Only the hand on the left side of the picture moves: a quick heavy jolt, $R. The hand on the right side of the picture holds perfectly steady, forearms stay crossed and touching."
run $K 13 12412 R2 "Only the hand on the right side of the picture moves: a quick heavy jolt, $R. The hand on the left side of the picture holds perfectly steady, forearms stay crossed and touching."
echo ALLDONE
