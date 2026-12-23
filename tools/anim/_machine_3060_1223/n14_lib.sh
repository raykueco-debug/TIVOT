cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=blue TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=${LX:-motionfix} PYTHONIOENCODING=utf-8
WHO="anime 14-year-old boy knight with long messy silver-white hair fading to mint green tips, black high-collared knight uniform with thin gold trim, a black M1911 pistol in each hand, blank expressionless face, closed flat mouth, dull half-lidded red eyes on the camera."
END="His long hair and uniform tails lag behind the movement and flutter. plain solid blue background, static camera, anime cel shading, clean lineart"
run(){ $PY -X utf8 tivot_wan.py --files in_nemo/n14_$1.png --end in_nemo/n14_$2.png --mode idle --fps 16 --width 832 --length $3 --seed $4 --suffix _$5 --out out/enemy_atk --prompt "$WHO $6 $END" 2>&1 | grep -i "✔\|碰邊\|error"; }
UP="He springs straight up off both feet at the same time in a tiny quick boxer hop, both boots barely clearing the floor together, toes pointing down."
DN="He drops from the air and lands lightly on both feet at the same time, knees bending to absorb the landing, body sinking like a spring."
