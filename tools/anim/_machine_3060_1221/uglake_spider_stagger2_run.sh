# 12-14 Ray：踉蹌 KF v2（以架勢 KF 為底，Gemini）「可以跑」—— A＝竄出架勢 lunge_B → B＝stagger2_B；接著踉蹌→往下掉出畫面（無尾幀）
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
D=in_uglake/spider_kf/wan; LOG=out/uglake_spider_stagger2.log; echo "=== $(date)" > $LOG
T="camera fixed, plain green background, anime cel shading, clean lineart, no light, no glow, no flash, no sparks, no energy effects"
W(){ env TIVOT_GEN=960x640 TIVOT_FIT=1 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py "$@" --mode idle --fps 16 --out out/enemy_atk/uglake_spider_stagger >> $LOG 2>&1; }
W --files $D/lunge_B.png --end $D/stagger2_B.png --length 49 --seed 12163 --prompt "the bone spider is struck hard and staggers backward, body knocked back and tilting to one side, head snapping aside, front claws flung wide out of control, legs slipping off the wall, mouth gaping, $T" --suffix _ST2
W --files $D/stagger2_B.png --length 33 --seed 12164 --prompt "the stunned bone spider loses its grip and tumbles, falling straight down out of the bottom of the frame, legs flailing, until the frame is empty, $T" --suffix _FALL2
O=out/enemy_atk/uglake_spider_stagger
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 edge_check.py $O/lunge_B_ST2 $O/stagger2_B_FALL2 >> $LOG 2>&1
grep -q "spider_stagger" make_player.py || sed -i 's/|spider_strike)/|spider_strike|spider_stagger)/' make_player.py
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 make_player.py >> $LOG 2>&1
echo ALLDONE >> $LOG
