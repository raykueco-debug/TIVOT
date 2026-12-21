# 12-06 守墓者祭壇型態 展翅待機 v4（Ray：「不用振翅 強調呼吸感」）
# 翅膀展開定住、只呼吸；FIT 0.80 留邊；49 格首尾鎖
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
env TIVOT_GEN=720x480 TIVOT_FIT=0.80 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_gk/gk_crypt_wingspread_3a.png --mode idle --loop --fps 16 --length 49 --seed 13201 --prompt "giant skeletal dragon with open crypt chest, wings spread wide and held still in place, slow deep breathing, ribcage rising and falling, whole body gently swelling and settling with each breath, head slightly lifting and lowering with the breath, jaw firmly closed, front claw planted forward, hanging chains and censers slowly swaying, candle flames flickering inside the chest, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _wsidle4 --out out/enemy_atk/gk_crypt_wingspread_idle4 > out/gk_crypt_wsidle4.log 2>&1
echo ALLDONE >> out/gk_crypt_wsidle4.log
