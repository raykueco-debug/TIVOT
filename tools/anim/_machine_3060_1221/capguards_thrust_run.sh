# 12-20 A.L.「可以，跑 Wan」：旅店 1 號上前刺，三段（蓄力→刺出→收回）
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
export PYTHONIOENCODING=utf-8; PY="../.venv/Scripts/python.exe -X utf8"; n=$1; I=in_capguards/atk; O=out/enemy_atk/capguards; LOG=out/capguards_thrust_$n.log; echo "=== $(date)" > $LOG
E="constant even colors, camera fixed, plain green background, anime cel shading, clean lineart"
seg(){ # 尾綴 起 迄 長度 種子 提示
  env TIVOT_GEN=832x832 TIVOT_FIT=1 $PY tivot_wan.py --files $I/${n}_T$2.png --end $I/${n}_T$3.png --mode idle --fps 24 --length $4 --width 832 --seed $5 --prompt "$6, $E" --out $O --suffix $1 >> $LOG 2>&1 || { echo "FAIL $1" >> $LOG; return; }
  $PY edge_check.py $O/${n}_T$2$1 >> $LOG 2>&1; echo "DONE $1 $(date +%T)" >> $LOG; }
seg _thrust1 1A 2mid 25 12401 "the armored swordsman steps forward, sinks low and pulls his sword arm far back beside his shoulder, coiling his whole body, other hand reaching forward, coat swinging"
seg _thrust2 2mid 3end 17 12402 "the armored swordsman explodes forward in a deep lunge and stabs his sword straight at the viewer, arm shooting out to full length, very fast powerful thrust, motion blur on the sword arm, coat blown back"
seg _thrust3 3end 1A 33 12403 "the armored swordsman follows through, pulls his sword back, pushes off the front foot and steps backward into his ready stance, slim straight sword lowered in front, coat settling"
$PY make_player.py >> $LOG 2>&1; echo ALLDONE >> $LOG; cat $LOG
