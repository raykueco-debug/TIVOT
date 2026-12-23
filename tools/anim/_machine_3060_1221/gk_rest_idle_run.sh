# 12-04 守墓者 數不清 gk_many／墓室胸腔 gk_crypt 新呼吸待機（Ray：「其他可以跑」；錯格重影拿掉）
# 單張 A 首尾鎖（--loop），一個種子；FIT 0.85 留邊；生成尺寸照原圖比例、16 整除
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
T="slow deep breathing, ribcage rising and falling, head gently bobbing, hanging chains and tablets slowly swaying, camera completely fixed, plain green background, anime cel shading, clean lineart"
env TIVOT_GEN=608x720 TIVOT_FIT=0.85 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_gk/gk_many_A.png --mode idle --loop --fps 16 --length 49 --seed 13102 --prompt "skeletal bone dragon swarm, $T" --suffix _idle --out out/gk_many > out/gk_many.log 2>&1
env TIVOT_GEN=480x720 TIVOT_FIT=0.85 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_gk/gk_crypt_A.png --mode idle --loop --fps 16 --length 49 --seed 13103 --prompt "giant skeletal dragon with open crypt chest, $T" --suffix _idle --out out/gk_crypt > out/gk_crypt.log 2>&1
echo ALLDONE
