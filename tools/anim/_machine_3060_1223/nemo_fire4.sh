# 尼莫 A 射擊段：加大後座（A.L. 12-21「後座不夠」）。兩把槍各一段，頭尾都鎖瞄準姿勢 KA
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
WHO="anime silver-haired young fighter with mint green hair tips in a black military coat with gold trim, a black M1911 pistol in each hand, faint calm smile, red eyes locked on the camera."
END="His hair and coat tails snap back with the shock. plain solid cyan background, static camera, anime cel shading, clean lineart"
run(){ $PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_KA.png --end in_nemo/nemo_dream_KA.png --mode idle --fps 16 --width 832 --length 13 --seed $1 --suffix _$2_$1 --out out/enemy_atk --prompt "$WHO $3 $END"; }
K="violent recoil kicks the muzzle sharply upward, wrist and elbow bending, forearm jerking up and back toward his shoulder, then he slams the pistol straight back down onto aim at the camera"
run 12234 Bfront "Low wide stance. The big foreground pistol bucks hard: $K. His shoulder is knocked back and his torso rocks with the kick, then drives forward again. The other pistol stays aimed at the camera."
run 12235 Bback "Low wide stance. The pistol in his raised rear hand bucks hard: $K. That shoulder is knocked back and his torso rocks with the kick, then drives forward again. The foreground pistol stays aimed at the camera."
echo ALLDONE
