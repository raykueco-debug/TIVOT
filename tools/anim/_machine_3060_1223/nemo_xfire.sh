# 尼莫 BRT 交叉連射（A.L. 12-22：不用從待機接，結尾接得上硬接）：左槍／右槍各一段，頭尾鎖同一張 KF；最後 KF → 硬接架槍 JG
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
K=in_nemo/nemo_xfire_K.png
WHO="anime silver-haired young fighter with mint green hair tips in a black military coat with gold trim, a black M1911 pistol in each hand, wide braced stance, forearms crossed in front of his chest, both pistols aimed at the camera, wide toothy grin, red eyes locked on the camera."
END="His hair and coat tails snap back with the shock and keep billowing. plain solid cyan background, static camera, anime cel shading, clean lineart"
R="violent recoil kicks the muzzle sharply upward, wrist and elbow bending, forearm jerking up and back, shoulder knocked back and torso rocking with the kick, then he slams the pistol straight back down onto aim at the camera"
run(){ $PY -X utf8 tivot_wan.py --files $K --end $1 --mode idle --fps 16 --width 832 --length $2 --seed $3 --suffix _$4_$3 --out out/enemy_atk --prompt "$WHO $5 $END"; $PY -X utf8 edge_check.py out/enemy_atk/nemo_xfire_K_$4_$3; }
run $K 13 12401 L "The pistol on the left side of the picture bucks hard: $R. The other pistol stays aimed at the camera, forearms stay crossed."
run $K 13 12402 R "The pistol on the right side of the picture bucks hard: $R. The other pistol stays aimed at the camera, forearms stay crossed."
run in_nemo/nemo_dream_JG.png 17 12403 toGuard "In one quick move he drops low into a crouched braced stance, front boot stamping forward, and pulls both crossed arms in tight, the two pistols locking into an X shield that covers his nose and mouth, chin tucked."
echo ALLDONE
