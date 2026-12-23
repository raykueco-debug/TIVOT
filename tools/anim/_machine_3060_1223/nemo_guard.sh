# 尼莫 夢境戰 硬接（A.L. 12-21：先擋 → 擋完探頭 → 回 i）：待機 L7 → KG1 遮臉硬接 → KG2 探頭 → L7
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
WHO="anime silver-haired young fighter with mint green hair tips in a black military coat with gold trim, a black M1911 pistol in each hand, red eyes on the camera."
END="plain solid cyan background, static camera, anime cel shading, clean lineart"
run(){ $PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_$1.png --end in_nemo/nemo_dream_$2.png --mode idle --fps 16 --width 832 --length $3 --seed $4 --suffix _$5_$4 --out out/enemy_atk --prompt "$WHO $6 $END"; }
run L7 KG1 17 12291 guardIn "He quickly steps his left-of-frame boot forward and stamps it down, dropping into a low braced stance, while both arms whip inward and cross in front of him, the two pistols locking into an X shield that covers his nose and mouth. His chin tucks and his coat flares out behind him."
run KG1 KG2 25 12292 guardPeek "Low braced stance behind the crossed pistols. A heavy blow slams into the crossed pistols: his arms jolt back toward his face, his shoulders and knees absorb the shock, his hair and coat tails whip backward. He holds firm, then lowers the crossed pistols a little and lifts his head to peek over them, revealing his whole face with a faint calm smile."
run KG2 L7 21 12293 guardBack "He uncrosses his arms and sweeps the two pistols apart, pushes off his front boot, steps that foot back while the other boot steps forward, and rises smoothly into a relaxed light guard with both pistols raised toward the camera, head tilting back with a faint smile. Coat tails swing past him, then settle."
$PY -X utf8 in_nemo/join_seg.py nemo_guard_v1 nemo_dream_L7_guardIn_12291 nemo_dream_KG1_guardPeek_12292 nemo_dream_KG2_guardBack_12293
$PY -X utf8 edge_check.py out/enemy_atk/nemo_guard_v1
echo ALLDONE
