# 12-20 A.L.「可以，槍兵跑 Wan」：6 槍兵開槍（AB 槍口微抬 17 格、BA 回瞄準 33 格），一人一個種子；已有的跳過
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
export PYTHONIOENCODING=utf-8; PY="../.venv/Scripts/python.exe -X utf8"; I=in_capguards/atk; O=out/enemy_atk/capguards; LOG=out/capguards_fire.log; echo "=== $(date)" >> $LOG
E="constant even colors, calm still face, lips closed, feet planted, camera fixed, plain green background, anime cel shading, clean lineart"
seg(){ # 人 起 迄 尾綴 長度 種子 提示
  [ -f $O/$1_F$2$4/meta.json ] && return
  env TIVOT_GEN=832x832 TIVOT_FIT=1 $PY tivot_wan.py --files $I/$1_F$2.png --end $I/$1_F$3.png --mode idle --fps 24 --length $5 --width 832 --seed $6 --prompt "$7, $E" --out $O --suffix $4 >> $LOG 2>&1 || { echo "FAIL $1 $4" >> $LOG; return; }
  $PY edge_check.py $O/$1_F$2$4 >> $LOG 2>&1; echo "DONE $1 $4 $(date +%T)" >> $LOG; }
k=0
for n in uptown3 uptown4 square4 square5 downtown3 downtown4; do k=$((k+1))
  seg $n A B _fireAB 17 1250$k "the armored soldier quickly jerks both hands up, lifting the front of the short tube slightly, his shoulders jolt back, coat hem whips"
  seg $n B A _fireBA 33 1251$k "the armored soldier lowers both hands back into steady aim, shoulders relax forward, coat hem settles"
done
$PY make_player.py >> $LOG 2>&1; echo ALLDONE >> $LOG; grep -a "FAIL\|碰邊\|DONE" $LOG
