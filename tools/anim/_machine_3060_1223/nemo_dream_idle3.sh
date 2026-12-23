# 尼莫 夢境戰 I 第三跑：① 拳擊前後踏步（A 退後 ⇄ B 踏前，兩段接成循環＝idle3_inout）② 垂直律動（idle3_bounce）
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
$PY -X utf8 in_nemo/stance.py
WHO="silver-haired young male gunfighter in a black military coat with gold trim, head tilted, a fixed sly smirk, red eyes locked on the camera, both pistols aimed at the camera."
END="His hair and long coat tails lag behind and whip with the momentum, then settle. Springy, elastic, rhythmic, snappy timing. plain solid cyan background, static camera, anime cel shading, clean lineart"
C="--mode idle --fps 16 --width 832 --seed 12213 --out out/enemy_atk"
$PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_A.png --end in_nemo/nemo_dream_B.png $C --length 33 --suffix _in --prompt "$WHO Boxer in-and-out footwork in a staggered stance, front foot always leading: his knees dip, the back foot pushes off, and he springs forward toward the camera in one quick light shuffle step, front boot landing first, back boot sliding up behind it, knees absorbing the landing with a small bounce. $END"
$PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_B.png --end in_nemo/nemo_dream_A.png $C --length 33 --suffix _out --prompt "$WHO Boxer in-and-out footwork in a staggered stance, front foot always leading: his knees dip, the front foot pushes off, and he springs backward away from the camera in one quick light shuffle step, back boot landing first, front boot sliding back after it, knees absorbing the landing with a small bounce. $END"
$PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_A.png --loop $C --length 49 --suffix _bounce --prompt "$WHO He holds a wide staggered boxing stance and bounces vertically in place on the balls of his feet, both boots leaving and touching the ground together at the same moment, knees bending and straightening like springs, his whole body rising and sinking straight up and down in a steady rhythmic beat. $END"
$PY -X utf8 edge_check.py out/enemy_atk/nemo_dream_A_in out/enemy_atk/nemo_dream_B_out out/enemy_atk/nemo_dream_A_bounce
echo ALLDONE
