# 12-14 Ray：張口 KF mouth_v1「可以跑 腳不動 身體顫動」—— A 毒氣用：①閉嘴→張口 ②張口顫動循環（噴毒氣那段）③張口→閉嘴
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
D=in_uglake/spider_kf/wan; LOG=out/uglake_spider_mouth.log; echo "=== $(date)" > $LOG
T="all eight legs completely still and locked to the cave wall, legs do not move at all, camera fixed, plain green background, anime cel shading, clean lineart, no light, no glow, no flash, no smoke, no gas, no effects"
W(){ env TIVOT_GEN=960x640 TIVOT_FIT=0.78 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py "$@" --mode idle --fps 16 --out out/enemy_atk/uglake_spider_mouth >> $LOG 2>&1; }
W --files $D/mouth_A.png --end $D/mouth_B.png --length 33 --seed 12141 --prompt "the bone spider's body trembles and shudders as its jaws slowly gape wider and wider until the mouth is fully wide open, red lilies quiver, $T" --suffix _OPEN
W --files $D/mouth_B.png --end $D/mouth_B.png --length 49 --seed 12142 --prompt "the bone spider keeps its mouth fully wide open, its whole body trembling and shuddering violently as if retching, throat convulsing, red lilies quiver, $T" --suffix _HOLD
W --files $D/mouth_B.png --end $D/mouth_A.png --length 25 --seed 12143 --prompt "the bone spider's body still trembling as its wide open jaws close shut, red lilies quiver, $T" --suffix _CLOSE
O=out/enemy_atk/uglake_spider_mouth
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 edge_check.py $O/mouth_A_OPEN $O/mouth_B_HOLD $O/mouth_B_CLOSE >> $LOG 2>&1
grep -q "spider_mouth" make_player.py || sed -i 's/|spider_hailuo)/|spider_hailuo|spider_mouth)/' make_player.py
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 make_player.py >> $LOG 2>&1
echo ALLDONE >> $LOG
