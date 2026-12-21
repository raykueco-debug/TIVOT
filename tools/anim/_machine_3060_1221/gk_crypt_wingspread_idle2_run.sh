# 12-06 守墓者祭壇型態 展翅待機（Ray：「我已經生完去背圖了 用那張跑」）
# 單張 A 首尾鎖（--loop），一個種子；v1 碰邊 23 格 → Ray「縮小重跑」FIT 0.70；3:2 橫式 720x480（16 整除）
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
env TIVOT_GEN=720x480 TIVOT_FIT=0.70 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_gk/gk_crypt_wingspread_3a.png --mode idle --loop --fps 16 --length 49 --seed 13201 --prompt "giant skeletal dragon with open crypt chest, wings spread wide, slow powerful wing breathing, wings gently rising and lowering, front claw poised forward, jaw firmly closed, ribcage rising and falling, hanging chains and censers slowly swaying, candle flames flickering inside the chest, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _wsidle2 --out out/enemy_atk/gk_crypt_wingspread_idle2 > out/gk_crypt_wsidle2.log 2>&1
echo ALLDONE >> out/gk_crypt_wsidle2.log
