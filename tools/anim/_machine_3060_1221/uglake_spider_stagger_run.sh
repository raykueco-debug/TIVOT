# 12-13 Ray「踉蹌 要用架勢 KF跑」—— A＝竄出架勢 lunge_B → B＝stagger_B（Gemini 踉蹌 v1）；接著踉蹌→往下掉出畫面（無尾幀）
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
until grep -q ALLDONE out/uglake_spider_strike.log 2>/dev/null; do sleep 20; done
D=in_uglake/spider_kf/wan; LOG=out/uglake_spider_stagger.log; echo "=== $(date)" > $LOG
T="camera fixed, plain green background, anime cel shading, clean lineart, no light, no glow, no flash, no sparks, no energy effects"
W(){ env TIVOT_GEN=960x640 TIVOT_FIT=1 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py "$@" --mode idle --fps 16 --out out/enemy_atk/uglake_spider_stagger >> $LOG 2>&1; }
W --files $D/lunge_B.png --end $D/stagger_B.png --length 49 --seed 12161 --prompt "the bone spider is struck hard and staggers backward away from the camera, head snapping back, body jolting and twisting, front claws flung wide in shock, legs scrabbling, $T" --suffix _ST
W --files $D/stagger_B.png --length 33 --seed 12162 --prompt "the stunned bone spider loses its grip and tumbles, flipping and falling straight down out of the bottom of the frame, legs flailing, until the frame is empty, $T" --suffix _FALL
O=out/enemy_atk/uglake_spider_stagger
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 edge_check.py $O/lunge_B_ST $O/stagger_B_FALL >> $LOG 2>&1
grep -q "spider_stagger" make_player.py || sed -i 's/|spider_strike)/|spider_strike|spider_stagger)/' make_player.py
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 make_player.py >> $LOG 2>&1
echo ALLDONE >> $LOG
