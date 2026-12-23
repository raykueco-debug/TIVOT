# 尼莫 夢境戰 左右純閃避（不開火）：待機 L7 → 落地關鍵格（尾幀，A.L. 定案）＋落地 → 待機
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
WHO="anime silver-haired young fighter with mint green hair tips in a black military coat with gold trim, a black M1911 pistol in each hand, faint calm smile, eyes on the camera."
END="Hair and long coat tails stream behind the movement. plain solid cyan background, static camera, anime cel shading, clean lineart"
run(){ $PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_$1.png --end in_nemo/nemo_dream_$2.png --mode idle --fps 16 --width 832 --length $3 --seed $4 --suffix _$5_$4 --out out/enemy_atk --prompt "$WHO $6 $END"; }
run L7 KLL 25 12271 dodgeL "He dips his knees, then springs off the ground in a fast evasive leap toward the left of the frame, body leaning diagonally in mid air with one leg stretched out behind him, arms tucked close with the pistols lowered, then his front boot plants hard and he slides to a stop in a deep low sideways lunge, body sinking with the momentum."
run KLL L7 17 12271 dodgeLback "From the deep sideways lunge he pushes off the planted front boot, his body rises and swings back toward the center, the trailing leg steps in under him, the arms lift the pistols, and he settles upright into his light guard. Coat tails swing past him, then settle."
run L7 KLR 25 12281 dodgeR "He dips his knees, then springs off the ground in a fast evasive leap toward the right of the frame, body leaning diagonally in mid air with one leg stretched out behind him, arms tucked close with the pistols lowered, then his front boot plants hard and he slides to a stop in a deep low sideways lunge, body sinking with the momentum."
run KLR L7 17 12281 dodgeRback "From the deep sideways lunge he pushes off the planted front boot, his body rises and swings back toward the center, the trailing leg steps in under him, the arms lift the pistols, and he settles upright into his light guard. Coat tails swing past him, then settle."
$PY -X utf8 in_nemo/join_seg.py nemo_dodge_L_v1 nemo_dream_L7_dodgeL_12271 nemo_dream_KLL_dodgeLback_12271
$PY -X utf8 in_nemo/join_seg.py nemo_dodge_R_v1 nemo_dream_L7_dodgeR_12281 nemo_dream_KLR_dodgeRback_12281
for n in L R; do $PY -X utf8 edge_check.py out/enemy_atk/nemo_dodge_${n}_v1; done
echo ALLDONE
