# 尼莫 夢境戰 A（雙手左右交替開火）：L7 待機蹲低 → KA（nemo_atk_v8）撲進 17 格 → 左右交替後座 33 格 → 收回 L7 17 格。槍火由程式疊，不畫進去。
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
WHO="anime silver-haired young gunslinger with mint green hair tips in a black military coat with gold trim, a pistol in each hand, faint calm smile, red eyes locked on the camera."
END="His hair and long coat tails lag behind the movement and flutter. plain solid cyan background, static camera, anime cel shading, clean lineart"
run(){ $PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_$1.png --end in_nemo/nemo_dream_$2.png --mode idle --fps 16 --width 832 --length $3 --seed $4 --suffix _$5_$4 --out out/enemy_atk --prompt "$WHO $6 $END"; }
run L7 KA 17 12231 Ain "He dips for an instant, then lunges forward and low in one explosive motion, shoulders dropping forward, head lowering, both arms thrusting the two pistols toward the camera, landing in a deep wide stance and holding aim. Coat tails snap open behind him."
run KA KA 33 12231 Afire "He stays low in the wide stance and shoots the two pistols in turn, left, right, left, right. Each shot kicks one pistol sharply up and back, the wrist and shoulder recoil, then the arm snaps straight again while the other pistol kicks. His shoulders rock from side to side with the rhythm."
run KA L7 17 12231 Aout "He carries the momentum through, pushes off the front foot, swings his torso up and back, the pistols trail in a small arc as he springs back into his light upright guard. Coat tails swing forward past him, then settle."
$PY -X utf8 in_nemo/join_seg.py nemo_dream_A_v1 nemo_dream_L7_Ain_12231 nemo_dream_KA_Afire_12231 nemo_dream_KA_Aout_12231
$PY -X utf8 edge_check.py out/enemy_atk/nemo_dream_A_v1
echo ALLDONE
