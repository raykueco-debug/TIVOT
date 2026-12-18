# 米夏 左右閃逼近＋刺擊（12-16）：每閃 9 格，刺 13 格。1120x1008
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="silver-haired young male fighter with short hair in a white and black military uniform with gold trim, holding one very long curved saber of constant length in his right hand, chest and face toward the viewer the whole time, sharp eyes on the viewer, long cape streaming behind him, plain green background, static camera, full body, anime cel shading, clean lineart"
G(){ [ -f "out/enemy_atk/mishaZG_$1v2/frame_04.webp" ] && { echo "SKIP $1"; return; }; env TIVOT_GEN=1120x1008 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_misha/mishaZG_$2.png --end in_misha/mishaZG_$3.png --mode idle --fps 16 --width 1120 --length $5 --seed $4 --suffix _$3v2 --out out/enemy_atk --prompt "$6, $T"; echo "DONE $1"; }
for s in ${@:-1 2 3}; do case $s in
1) G A_Z1 A Z1 9721 13 "He drops low and bursts into a lightning fast flash step toward the left side of the screen, strong horizontal motion blur";;
2) G Z1_Z2 Z1 Z2 9702 9 "He flash steps at extreme speed from the left side across to the right side of the screen while closing in on the viewer, staying crouched low, growing larger, strong horizontal motion blur";;
3) G Z2_Z3 Z2 Z3 9703 9 "He flash steps at extreme speed from the right side back to the left side of the screen while closing in on the viewer, staying crouched low, growing larger, strong horizontal motion blur";;
4) G Z3_S Z3 S 9724 17 "He pulls the saber back, then lunges explosively straight at the viewer and thrusts the long saber directly into the camera, the blade tip rushing toward the lens, strong perspective";;
esac; done; echo ALLDONE
