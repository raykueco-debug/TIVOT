# 尼莫 夢境戰 I 第二跑（青幕：洋紅幕會把綠色畫進邊緣）（拳擊步法、有律動感）。⚠ 關鍵格要 A.L. 點頭才跑。用法：bash nemo_dream_idle.sh
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
KF="/c/Users/Ray Ku/Desktop/TIVOT/resources/enemy/_proposals/nemo_dream/nemo_idle_kf_v8.png"
PY=../.venv/Scripts/python.exe
mkdir -p in_nemo; $PY -X utf8 in_nemo/prep.py "$KF" in_nemo/nemo_dream_K0.png
env TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=0.82 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 $PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_K0.png --loop --mode idle --fps 16 --width 832 --length 49 --seed 12210 --suffix _idle2 --out out/enemy_atk --prompt "silver-haired young male gunfighter in a black military coat with gold trim, both pistols aimed at the camera, one arm stretched forward and the other gun held close behind it, head tilted, heavy-lidded red eyes locked on the camera from under his bangs, crooked unhinged smirk. He bounces on the balls of his feet with light rhythmic boxer footwork: quick small steps in place, front foot and back foot tapping the ground in turn, knees flexing like springs, his whole body bobbing up and down in a steady lively beat, shoulders rolling loosely with the rhythm, chest breathing. His fluffy hair bounces and sways with every hop, the long coat tails swing and billow in flowing waves following each step. Agile, loose, springy motion. plain solid cyan background, static camera, anime cel shading, clean lineart"
$PY -X utf8 edge_check.py out/enemy_atk/nemo_dream_K0_idle2
echo ALLDONE
