# 米夏 側閃第二段 v2：保持側閃姿勢整個人滑出去
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="silver-haired young male fighter with short hair in a white and black military uniform with gold trim, holding one very long curved saber of constant length in his right hand, chest and face toward the viewer the whole time, sharp eyes on the viewer, plain green background, static camera, full body, anime cel shading, clean lineart"
G(){ [ -f "out/enemy_atk/mishaSD_$1/frame_04.webp" ] && { echo "SKIP $1"; return; }; env TIVOT_GEN=1344x832 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_misha/mishaSD_$2.png --end in_misha/mishaSD_$3.png --mode idle --fps 16 --width 1344 --length $6 --seed $4 --suffix _$5 --out out/enemy_atk --prompt "$7, $T"; echo "DONE $1"; }
G LB2_LC2 LB2 LC2 9612 LC2 13 "He keeps the same low crouched sidestep pose and slides sideways along the ground to the left at extreme speed, gliding like a flash step, strong horizontal motion blur, cape and short hair streaming to the right"
G RB2_RC2 RB2 RC2 9614 RC2 13 "He keeps the same low crouched sidestep pose and slides sideways along the ground to the right at extreme speed, gliding like a flash step, strong horizontal motion blur, cape and short hair streaming to the left"
echo ALLDONE
