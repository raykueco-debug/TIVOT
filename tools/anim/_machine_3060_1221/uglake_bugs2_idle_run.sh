# 12-11 Ray：「新怪全過 做3D 跑IDLE」—— 類蟲第二批 5 隻側面振翅待機；同 12-10 那 8 隻：寬畫布 960x704、FIT 0.62、OY 0.95，首尾鎖（--loop），一個種子
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
run(){ env TIVOT_GEN=960x704 TIVOT_FIT=0.62 TIVOT_OY=0.95 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_uglake/mon_uglake_$1_side.png --mode idle --loop --fps 16 --length 49 --seed 12112 --prompt "$2, flying in place, hovering, camera completely fixed, plain green background, anime cel shading, clean lineart" --out out/enemy_atk/uglake_$1_idle > out/uglake_$1_idle.log 2>&1; }
run hornbeetle "horned beetle monster with open shell cases, rapid buzzing translucent hind wings, legs dangling, vines and flowers swaying"
run tailhawk "long dragonfly monster, four clear wings beating fast, long segmented tail gently undulating, vines swaying"
run rootgnat "thin crane-fly monster, two wings beating fast, long thin legs dangling and swaying, root proboscis twitching"
run barkwasp "wasp monster, wings buzzing fast, abdomen pulsing, legs dangling, vines swaying"
run budlantern "moth-like lantern insect monster, broad patterned wings flapping, glowing bud head pulsing, root tendrils trailing and swaying"
echo ALLDONE > out/uglake_bugs2_idle.done
