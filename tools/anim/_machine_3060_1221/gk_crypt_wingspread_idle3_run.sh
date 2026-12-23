# 12-06 守墓者祭壇型態 展翅待機 v3（Ray：v2「不行 且翅膀要拍慢一點」）
# FIT 0.60 再留邊；length 65 拉長一個循環；提示詞改成一次緩慢小幅拍翅
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
env TIVOT_GEN=720x480 TIVOT_FIT=0.60 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_gk/gk_crypt_wingspread_3a.png --mode idle --loop --fps 16 --length 65 --seed 13201 --prompt "giant skeletal dragon with open crypt chest, wings spread wide, one very slow gentle wing beat, wings softly rising a little and lowering, calm heavy breathing, front claw poised forward, jaw firmly closed, hanging chains and censers slowly swaying, candle flames flickering inside the chest, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _wsidle3 --out out/enemy_atk/gk_crypt_wingspread_idle3 > out/gk_crypt_wsidle3.log 2>&1
echo ALLDONE >> out/gk_crypt_wsidle3.log
