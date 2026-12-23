# 12-13 Ray：「噴絲讓它腳不動 身體抖」—— 只重跑 A→B（49），新提示詞
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
D=in_uglake/spider_kf/wan; LOG=out/uglake_spider_silk_ab2.log; echo "=== $(date)" > $LOG
env TIVOT_GEN=960x640 TIVOT_FIT=0.78 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files $D/spider_A.png --end $D/spider_silkB.png --length 49 --seed 12133 --mode idle --fps 16 --prompt "all eight legs completely still and locked to the cave wall, legs do not move at all, only the spider's body trembles and shudders violently while the upper abdomen folds down toward the camera, red lilies quiver, camera fixed, plain green background, anime cel shading, clean lineart" --suffix _AB2 --out out/enemy_atk/uglake_spider_silk >> $LOG 2>&1
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 edge_check.py out/enemy_atk/uglake_spider_silk/spider_A_AB2 >> $LOG 2>&1
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 make_player.py >> $LOG 2>&1
echo ALLDONE >> $LOG
