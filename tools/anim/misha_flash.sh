# 米夏 左右閃刺擊 v4（12-17）：六段，1344x832；過渡幀用 GPT 圖不進 Wan
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="silver-haired young male fighter with short hair in a white and black military uniform with gold trim and a long dark navy cape, holding one very long curved saber of constant length in his right hand, plain green background, static camera, anime cel shading, clean lineart"
G(){ [ -f "out/enemy_atk/mishaFL_$1/frame_04.webp" ] && { echo "SKIP $1"; return; }; env TIVOT_GEN=1344x832 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_misha/mishaFL_$2.png --end in_misha/mishaFL_$3.png --mode idle --fps 16 --width 1344 --length $5 --seed $4 --suffix _$3 --out out/enemy_atk --prompt "$6, $T"; echo "DONE $1"; }
SL="He slides sideways at extreme speed in a very low lunge, strong horizontal motion blur streaks trail behind him, cape, hair and gold cords whip violently in the wind"
G A_M0 A M0 9801 13 "He drops low and explodes into a lightning fast dash toward the left, his whole body stretching into long horizontal speed streaks"
G L1_L1e L1 L1e 9802 9 "$SL, moving to the left"
G R2_R2e R2 R2e 9803 9 "$SL, moving to the right"
G L3_L3e L3 L3e 9804 9 "$SL, moving to the left"
G M3_S M3 S 9805 13 "The horizontal speed streaks snap together into the fighter lunging straight at the viewer, thrusting the long saber directly into the camera, explosive impact, strong perspective"
G S_S S S 9806 17 "He holds the thrust pose with the saber pointed at the camera, breathing, his cape, hair and gold cords keep streaming and waving strongly in the wind, sharp eyes on the viewer"
echo ALLDONE
