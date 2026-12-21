# 12-13 Ray「我修出來了 用那張去背給wan吧」—— 竄出攻擊 B＝Ray 修的近景撲臉（Downloads/Gemini_Generated_Image_ra7q31…）
# A＝待機縮在畫面上方、B 滿版（下緣刻意出框）；兩張四角放 alpha10 標記點讓 bbox＝整張畫布，TIVOT_FIT=1 保留遠近比例
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
D=in_uglake/spider_kf/wan; LOG=out/uglake_spider_lunge.log; echo "=== $(date)" > $LOG
T="camera fixed, plain green background, anime cel shading, clean lineart"
W(){ env TIVOT_GEN=960x640 TIVOT_FIT=1 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py "$@" --mode idle --fps 16 --out out/enemy_atk/uglake_spider_lunge >> $LOG 2>&1; }
W --files $D/lunge_A.png --end $D/lunge_B.png --length 49 --seed 12141 --prompt "the bone spider coils then explosively leaps off the wall straight at the camera, growing huge as it lunges, jaws gaping wide, two front claws raised high to strike, legs flailing, $T" --suffix _AB
W --files $D/lunge_B.png --end $D/lunge_A.png --length 33 --seed 12142 --prompt "the bone spider recoils and springs back away from the camera, shrinking into the distance, settling back onto the wall in its hanging stance, $T" --suffix _BA
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 edge_check.py out/enemy_atk/uglake_spider_lunge/lunge_A_AB out/enemy_atk/uglake_spider_lunge/lunge_B_BA >> $LOG 2>&1
sed -i 's/|spider_silk)/|spider_silk|spider_lunge)/' make_player.py
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 make_player.py >> $LOG 2>&1
echo ALLDONE >> $LOG
