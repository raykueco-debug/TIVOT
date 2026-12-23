# 尼莫 夢境戰 I 第四跑：前後踏步，小步距、每段 17 格、貼地滑步（idle3 的 33 格＋大步距 Wan 會加戲：高抬膝、開槍）
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
$PY -X utf8 in_nemo/stance4.py
WHO="silver-haired young man in a black military coat with gold trim, head tilted, fixed sly smirk, red eyes locked on the camera, both arms held out in a fixed guard."
END="Both boots skim low along the floor, knees soft, body dipping and rising with one light springy bounce. Hair and coat tails sway with the momentum. plain solid cyan background, static camera, anime cel shading, clean lineart"
C="--mode idle --fps 16 --width 832 --seed 12214 --length 17 --out out/enemy_atk"
$PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_A4.png --end in_nemo/nemo_dream_B4.png $C --suffix _in --prompt "$WHO Boxer footwork: one small quick shuffle step forward toward the camera in the same staggered stance, front boot sliding first, back boot sliding after it. $END"
$PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_B4.png --end in_nemo/nemo_dream_A4.png $C --suffix _out --prompt "$WHO Boxer footwork: one small quick shuffle step backward away from the camera in the same staggered stance, back boot sliding first, front boot sliding after it. $END"
sed 's/idle3_inout/idle4_inout/g; s/dream_A_in/dream_A4_in/g; s/dream_B_out/dream_B4_out/g' in_nemo/join_inout.py > in_nemo/join4.py; $PY -X utf8 in_nemo/join4.py; cp out/enemy_atk/nemo_dream_A4_in/sheet.jpg out/enemy_atk/nemo_dream_idle4_inout/
$PY -X utf8 edge_check.py out/enemy_atk/nemo_dream_idle4_inout
echo ALLDONE
