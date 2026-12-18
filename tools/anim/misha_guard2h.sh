# 米夏 雙手格擋（12-16）：待機→架刀 9 格、硬擋承受 17 格、收回待機 17 格
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="silver-haired young male fighter in a white and black military uniform with gold trim, holding one very long curved saber of constant length in his right hand, black scabbard at his hip, his long cape and hair flutter in the wind the whole time, calm cold expression, plain green background, static camera, full body, anime cel shading, clean lineart"
G(){ [ -f "out/enemy_atk/mishaP_$1/frame_08.webp" ] && { echo "SKIP $1"; return; }; env TIVOT_GEN=832x864 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_misha/mishaP_$2.png --end in_misha/mishaP_$3.png --mode idle --fps 16 --width 960 --length $4 --seed $5 --suffix _$6 --out out/enemy_atk --prompt "$7, $T"; echo "DONE $1"; }
G idle_outG idle G 9 9401 outG "He snaps the saber up level in front of his chest and slams his left palm against the back of the blade to brace it, dropping into a wide low stance, explosive speed, the cape bursts outward"
G G_hold G G 17 9402 hold "He braces the level saber with both hands, right hand gripping the hilt and left palm pressed against the back of the blade, a heavy blow lands on the blade, his arms give slightly and he is shoved back then pushes forward again, teeth clenched, the cape and hair blow hard behind him"
G G_ret G idle 17 9301 ret "He pushes the blow away, takes his left palm off the blade, swiftly lowers the saber down to his side and steps back up into his standing stance, the cape falls back"
echo ALLDONE
