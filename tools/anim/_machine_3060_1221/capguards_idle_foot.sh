# 12-20 廣場 1 號（指揮官）補好腳，待機重跑（_idle2；舊的 _idle 缺腳，留著不動）
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
O=out/enemy_atk/capguards; LOG=out/capguards_idle_foot.log; export PYTHONIOENCODING=utf-8; PY="../.venv/Scripts/python.exe -X utf8"
E="feet planted, calm still face, lips closed, long coat hem sways softly in the breeze, constant even colors, camera fixed, plain green background, anime cel shading, clean lineart"
SW="the armored soldier holds his sword in ready stance, slow deep breathing, chest and shoulders gently rise and fall, sword arm hovering steadily"
env TIVOT_GEN=768x768 TIVOT_FIT=0.92 $PY tivot_wan.py --files in_capguards/wan/square1_A.png --mode idle --loop --fps 16 --length 49 --width 768 --seed 12320 --prompt "$SW, $E" --out $O --suffix _idle2 >> $LOG 2>&1 || echo FAIL >> $LOG
$PY edge_check.py $O/square1_A_idle2 >> $LOG 2>&1
$PY make_player.py >> $LOG 2>&1
echo ALLDONE >> $LOG; tail -5 $LOG
