# 12-11 Ray：「骨蕨懸刺者再做一個 idle2 停下 呼吸」—— 正面原圖首尾鎖（--loop），一個種子；3:2 橫式 960x640（16 整除）
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
env TIVOT_GEN=960x640 TIVOT_FIT=0.80 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_uglake/mon_uglake_spider_front.png --mode idle --loop --fps 16 --length 49 --seed 12111 --prompt "bone spider monster clinging still to cave wall, legs planted, slow deep breathing, body gently rising and falling, red flowers softly swaying, thin vines slightly trembling, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _breath --out out/enemy_atk/uglake_spider_idle2 > out/uglake_spider_idle2.log 2>&1
echo ALLDONE >> out/uglake_spider_idle2.log
