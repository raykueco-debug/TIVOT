# 12-20 A.L.「adm都是開槍 然後跑idle」：親衛隊三人待機（站姿 A 起訖同一張 --loop，49 格），一人一個種子；裁切同開槍那批
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
D=in_miguards/wan; O=out/enemy_atk/miguards; LOG=out/miguards_idle.log; echo "=== $(date)" > $LOG
export PYTHONIOENCODING=utf-8; PY="../.venv/Scripts/python.exe -X utf8"
T="holding steady aim at the viewer, slow deep breathing, chest and shoulders gently rise and fall"
E="feet planted, constant even colors, camera fixed, plain green background, anime cel shading, clean lineart"
W(){ env TIVOT_GEN=768x768 TIVOT_FIT=1 $PY tivot_wan.py --files $D/miguard$1_A.png --mode idle --loop --fps 16 --length 49 --width 768 --seed 1222$1 --prompt "$2, $T, $3, $E" --out $O --suffix _idle >> $LOG 2>&1 || echo "FAIL $1" >> $LOG; }
W 1 "the kneeling soldier" "short hair and coat hem sway softly in the breeze"
W 2 "the woman soldier" "long ponytail and coat hem sway softly in the breeze"
W 3 "the silver haired soldier" "hair and coat hem sway softly in the breeze"
$PY edge_check.py $O/miguard1_A_idle $O/miguard2_A_idle $O/miguard3_A_idle >> $LOG 2>&1
$PY make_player.py >> $LOG 2>&1
echo ALLDONE >> $LOG; cat $LOG
