# happy wan 左右閃缺的兩段：左閃落地（原片第 50 格）→ 待機（第 0 格）；待機 → 往右起跳（第 60 格）。頭尾都用原片的真實格。
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
WHO="anime silver-haired young fighter with mint green hair tips in a black military coat with gold trim, a black M1911 pistol in each hand, faint calm smile, eyes on the camera."
END="Hair and long coat tails trail the movement. plain solid cyan background, static camera, anime cel shading, clean lineart"
run(){ $PY -X utf8 tivot_wan.py --files in_nemo/$1.png --end in_nemo/$2.png --mode idle --fps 16 --width 832 --length $3 --seed $4 --suffix _$5_$4 --out out/enemy_atk --prompt "$WHO $6 $END"; }
run hw_LL hw_I 17 12261 LLtoI "From a deep sideways lunge he pushes off the planted front boot, his body rises and swings back toward the center, the trailing leg steps in under him, the arms lift the pistols, and he settles upright into his light guard aiming at the camera. Coat tails swing past him, then settle."
run hw_I hw_R60 13 12262 ItoR "He dips his knees for an instant, then kicks off the ground and springs up toward the right of the frame, one arm swinging out and up as his coat whips behind him."
echo ALLDONE
