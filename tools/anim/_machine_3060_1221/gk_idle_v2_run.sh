# 12-04 守墓者三態呼吸待機 第二版（Ray：「嘴巴在那邊唸什麼 重跑」→ 加 jaw closed）
# 單張 A 首尾鎖（--loop），一個種子；FIT 0.85 留邊；生成尺寸照原圖比例、16 整除
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
T="jaw firmly closed, mouth shut and still, slow deep breathing through the ribcage, ribcage rising and falling, hanging chains and stone tablets slowly swaying, camera completely fixed, plain green background, anime cel shading, clean lineart"
R(){ env TIVOT_GEN=$1 TIVOT_FIT=0.85 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_gk/gk_$2_A.png --mode idle --loop --fps 16 --length 49 --seed $3 --prompt "$4, $T" --suffix _idle2 --out out/gk_$2 > out/gk_$2_v2.log 2>&1; }
R 480x720 seal  13111 "skeletal bone dragon crouching still"
R 608x720 many  13112 "skeletal bone dragon swarm"
R 480x720 crypt 13113 "giant skeletal dragon with open crypt chest"
echo ALLDONE
