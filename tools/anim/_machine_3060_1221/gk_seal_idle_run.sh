# 12-04 守墓者・聖印失效 gk_seal 新呼吸待機（Ray：「舊板太糙 要有呼吸感」「小心出框」）
# 單張 A 首尾鎖（--loop），一個種子；FIT 0.85 留邊
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
env TIVOT_GEN=480x720 TIVOT_FIT=0.85 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_gk/gk_seal_A.png --mode idle --loop --fps 16 --length 49 --seed 13101 --prompt "skeletal bone dragon crouching, slow deep breathing, ribcage rising and falling, head gently bobbing, hanging stone tablets and chains slowly swaying, tail tip curling, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _idle --out out/gk_seal > out/gk_seal.log 2>&1
echo ALLDONE >> out/gk_seal.log
