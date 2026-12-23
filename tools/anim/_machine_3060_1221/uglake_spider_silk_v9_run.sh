# 12-13 Ray：「用 v9 重跑」—— 噴絲 B 換 v9（v7 底＋效果線那圈接 v8），AB 腳不動身體抖、BA 收回
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
D=in_uglake/spider_kf/wan; LOG=out/uglake_spider_silk_v9.log; echo "=== $(date)" > $LOG
T="camera fixed, plain green background, anime cel shading, clean lineart"
W(){ env TIVOT_GEN=960x640 TIVOT_FIT=0.78 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py "$@" --mode idle --fps 16 --out out/enemy_atk/uglake_spider_silk >> $LOG 2>&1; }
W --files $D/spider_A9.png --end $D/spider_silkB9.png --length 49 --seed 12134 --prompt "all eight legs completely still and locked to the cave wall, legs do not move at all, only the spider's body trembles and shudders violently while the upper abdomen folds down toward the camera, red lilies quiver, $T" --suffix _AB9
W --files $D/spider_silkB9.png --end $D/spider_A9.png --length 33 --seed 12135 --prompt "legs stay still on the wall, the spider's abdomen swings back up and settles flat against the wall, $T" --suffix _BA9
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 edge_check.py out/enemy_atk/uglake_spider_silk/spider_A9_AB9 out/enemy_atk/uglake_spider_silk/spider_silkB9_BA9 >> $LOG 2>&1
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 make_player.py >> $LOG 2>&1
echo ALLDONE >> $LOG
