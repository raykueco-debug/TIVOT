# 尼莫 夢境戰 D（左閃同時開火）／M（右閃 ver 2 同時開火）：L7 → 騰空關鍵格 17 格 → 空中雙槍同時後座 17 格 → 落地收回 L7 17 格。接在 A 後面跑。
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
until grep -q ALLDONE out/nemo_dream_A.log; do sleep 10; done
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
WHO="anime silver-haired young gunslinger with mint green hair tips in a black military coat with gold trim, a pistol in each hand, faint calm smile, red eyes locked on the camera."
END="His hair and long coat tails lag behind the movement and flutter. plain solid cyan background, static camera, anime cel shading, clean lineart"
run(){ $PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_$1.png --end in_nemo/nemo_dream_$2.png --mode idle --fps 16 --width 832 --length $3 --seed $4 --suffix _$5_$4 --out out/enemy_atk --prompt "$WHO $6 $END"; }
FIRE="He hangs in the air holding the same leaping pose and fires both pistols at the same instant, twice. Both pistols kick up and back together, wrists and shoulders recoiling, then both arms snap back to aim. Coat tails and hair whip in the wind."
run L7 KD 17 12241 Din "He dips, then kicks off the ground and leaps sideways toward the left of the frame, body stretching out diagonally in the air, one leg extended behind, the other knee tucked, arms crossing one above the other as both pistols swing to aim at the camera."
run KD KD 17 12241 Dfire "$FIRE"
run KD L7 17 12241 Dout "He comes down, the extended leg reaches the ground first, knees bend deep to absorb the landing, he slides back toward the center and rises into his light upright guard, arms uncrossing. Coat tails swing past him, then settle."
$PY -X utf8 in_nemo/join_seg.py nemo_dream_D_v1 nemo_dream_L7_Din_12241 nemo_dream_KD_Dfire_12241 nemo_dream_KD_Dout_12241
run L7 KM 17 12251 Min "He dips, then springs off the ground and leaps toward the right of the frame, both knees tucking up together, boots sweeping back, one arm thrusting a pistol straight at the camera while the other arm swings overhead and aims forward."
run KM KM 17 12251 Mfire "$FIRE"
run KM L7 17 12251 Mout "He comes down, legs unfolding under him, lands on both feet with knees bending deep, slides back toward the center and rises into his light upright guard, the raised arm lowering. Coat tails swing past him, then settle."
$PY -X utf8 in_nemo/join_seg.py nemo_dream_M_v1 nemo_dream_L7_Min_12251 nemo_dream_KM_Mfire_12251 nemo_dream_KM_Mout_12251
for n in D M; do $PY -X utf8 edge_check.py out/enemy_atk/nemo_dream_${n}_v1; done
echo ALLDONE
