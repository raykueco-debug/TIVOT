# 尼莫 夢境戰 A／D／M 第二跑：①關鍵格顏色對齊 L7 ②開槍拆 13 格短段、槍口一直朝鏡頭（第一跑整段 33 格寫 left/right，Wan 把雙手往兩側張開、槍變左輪）。
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
WHO="anime silver-haired young fighter with mint green hair tips in a black military coat with gold trim, a black M1911 pistol in each hand, faint calm smile, red eyes locked on the camera."
END="His hair and long coat tails flutter. plain solid cyan background, static camera, anime cel shading, clean lineart"
run(){ $PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_$1.png --end in_nemo/nemo_dream_$2.png --mode idle --fps 16 --width 832 --length $3 --seed $4 --suffix _$5_$4 --out out/enemy_atk --prompt "$WHO $6 $END"; }
HOLD="Both muzzles stay pointed straight at the camera and the pose stays locked."
run KA KA 13 12232 Af1 "$HOLD The big pistol in the foreground jolts upward a little with one sharp recoil and drops back on aim, the wrist flexing, his front shoulder rocking back and returning."
run KA KA 13 12233 Af2 "$HOLD The smaller pistol at the back jolts upward a little with one sharp recoil and drops back on aim, the wrist flexing, his rear shoulder rocking back and returning."
run L7 KA 17 12232 Ain "He dips for an instant, then lunges forward and low in one explosive motion, shoulders dropping forward, head lowering, both arms thrusting the two pistols toward the camera, landing in a deep wide stance and holding aim. Coat tails snap open behind him."
run KA L7 17 12232 Aout "He carries the momentum through, pushes off the front foot, swings his torso up and back, the pistols trail in a small arc as he springs back into his light upright guard. Coat tails swing forward past him, then settle."
$PY -X utf8 in_nemo/join_seg.py nemo_dream_A_v2 nemo_dream_L7_Ain_12232 nemo_dream_KA_Af1_12232 nemo_dream_KA_Af2_12233 nemo_dream_KA_Aout_12232
$PY -X utf8 edge_check.py out/enemy_atk/nemo_dream_A_v2; echo ADONE
FIRE="$HOLD He floats in the air. Both pistols jolt upward a little together with one sharp recoil and drop back on aim, wrists flexing, shoulders rocking back and returning."
run KD KD 13 12242 Dfire "$FIRE"
run L7 KD 17 12242 Din "He dips, then kicks off the ground and leaps sideways toward the left of the frame, body stretching out diagonally in the air, one leg extended behind, the other knee tucked, arms crossing one above the other as both pistols swing to aim at the camera."
run KD L7 17 12242 Dout "He comes down, the extended leg reaches the ground first, knees bend deep to absorb the landing, he slides back toward the center and rises into his light upright guard, arms uncrossing. Coat tails swing past him, then settle."
$PY -X utf8 in_nemo/join_seg.py nemo_dream_D_v2 nemo_dream_L7_Din_12242 nemo_dream_KD_Dfire_12242 nemo_dream_KD_Dout_12242
run KM KM 13 12252 Mfire "$FIRE"
run L7 KM 17 12252 Min "He dips, then springs off the ground and leaps toward the right of the frame, both knees tucking up together, boots sweeping back, one arm thrusting a pistol straight at the camera while the other arm swings overhead and aims forward."
run KM L7 17 12252 Mout "He comes down, legs unfolding under him, lands on both feet with knees bending deep, slides back toward the center and rises into his light upright guard, the raised arm lowering. Coat tails swing past him, then settle."
$PY -X utf8 in_nemo/join_seg.py nemo_dream_M_v2 nemo_dream_L7_Min_12252 nemo_dream_KM_Mfire_12252 nemo_dream_KM_Mout_12252
for n in D M; do $PY -X utf8 edge_check.py out/enemy_atk/nemo_dream_${n}_v2; done
echo ALLDONE
