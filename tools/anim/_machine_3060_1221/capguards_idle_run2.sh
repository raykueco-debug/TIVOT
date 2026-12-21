# 12-20 A.L.「帝都追擊戰的聖王廳士兵 i 跟 A」：16 人待機（原立繪起訖同一張 --loop，49 格），一人一個種子；已有的跳過
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
D=in_capguards/wan; O=out/enemy_atk/capguards; LOG=out/capguards_idle.log; echo "=== $(date)" >> $LOG
export PYTHONIOENCODING=utf-8; PY="../.venv/Scripts/python.exe -X utf8"
E="feet planted, calm still face, lips closed, long coat hem sways softly in the breeze, constant even colors, camera fixed, plain green background, anime cel shading, clean lineart"
SW="the armored soldier holds his sword in ready stance, slow deep breathing, chest and shoulders gently rise and fall, sword arm hovering steadily"
GN="the armored soldier holds steady aim at the viewer, slow deep breathing, chest and shoulders gently rise and fall"
s=12304
for n in uptown2 uptown3 uptown4 square1 square2 square3 square4 square5 downtown1 downtown2 downtown3 downtown4 uptown1; do
  s=$((s+1)); X=_idle; [ $n = uptown1 ] && X=_idle2; [ -d $O/${n}_A$X ] && continue
  case $n in uptown3|uptown4|square4|square5|downtown3|downtown4) T=$GN;; *) T=$SW;; esac
  env TIVOT_GEN=768x768 TIVOT_FIT=0.92 $PY tivot_wan.py --files $D/${n}_A.png --mode idle --loop --fps 16 --length 49 --width 768 --seed $s --prompt "$T, $E" --out $O --suffix $X >> $LOG 2>&1 || echo "FAIL $n" >> $LOG
  $PY edge_check.py $O/${n}_A$X >> $LOG 2>&1
  echo "DONE $n $(date +%T)" >> $LOG
done
$PY make_player.py >> $LOG 2>&1
echo ALLDONE >> $LOG; tail -60 $LOG
