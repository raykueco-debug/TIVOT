# 12-13 Ray「可以跑」—— 左右前肢攻擊；A＝竄出架勢（lunge_B），B＝strike_l/r（Gemini，以 Ray 修的竄出圖為底）
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
until grep -q ALLDONE out/uglake_spider_lunge.log 2>/dev/null; do sleep 20; done   # 等竄出那支跑完（GPU 一次一支）
D=in_uglake/spider_kf/wan; LOG=out/uglake_spider_strike.log; echo "=== $(date)" > $LOG
T="camera fixed, plain green background, anime cel shading, clean lineart, no light, no glow, no flash, no sparks, no energy effects"
W(){ env TIVOT_GEN=960x640 TIVOT_FIT=1 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py "$@" --mode idle --fps 16 --out out/enemy_atk/uglake_spider_strike >> $LOG 2>&1; }
W --files $D/lunge_B.png --end $D/strike_l_B.png --length 49 --seed 12151 --prompt "the bone spider winds up then slashes its left front claw down and across toward the camera in a powerful diagonal claw slash, the other claw stays raised, body jolts with the strike, $T" --suffix _ABL
W --files $D/strike_l_B.png --end $D/lunge_B.png --length 33 --seed 12152 --prompt "the bone spider pulls its left front claw back up and raises it high again, returning to its lunging stance, $T" --suffix _BA
W --files $D/lunge_B.png --end $D/strike_r_B.png --length 49 --seed 12153 --prompt "the bone spider winds up then slashes its right front claw down and across toward the camera in a powerful diagonal claw slash, the other claw stays raised, body jolts with the strike, $T" --suffix _ABR
W --files $D/strike_r_B.png --end $D/lunge_B.png --length 33 --seed 12154 --prompt "the bone spider pulls its right front claw back up and raises it high again, returning to its lunging stance, $T" --suffix _BA
O=out/enemy_atk/uglake_spider_strike
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 edge_check.py $O/lunge_B_ABL $O/strike_l_B_BA $O/lunge_B_ABR $O/strike_r_B_BA >> $LOG 2>&1
ls $O >> $LOG
grep -q "spider_strike" make_player.py || sed -i 's/|spider_lunge)/|spider_lunge|spider_strike)/' make_player.py
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 make_player.py >> $LOG 2>&1
echo ALLDONE >> $LOG
