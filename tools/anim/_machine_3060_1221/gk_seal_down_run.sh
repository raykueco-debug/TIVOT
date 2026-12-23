# 12-04 守墓者・聖印失效 受創倒地：A＝gk_seal_A、B＝既有倒地差分 mon_gravekeeper_seal_down（Ray：「倒地帧給wan當b圖跑 受創 踉蹌 倒地」）
# 一個種子；兩張同畫布、腳底同一條線；720x720 正方（Ray：變身／倒地不准跑直的；寬怪用橫式或正方）；FIT 0.85
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
env TIVOT_GEN=720x720 TIVOT_FIT=0.85 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_gk/gk_seal_A.png --end in_gk/gk_seal_down.png --mode idle --fps 16 --length 49 --seed 13131 --prompt "skeletal bone dragon struck hard, recoiling in pain, staggering backward, legs buckling, collapsing heavily to the ground, chains and stone tablets swinging, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _down --out out/gk_seal_down > out/gk_seal_down.log 2>&1
echo ALLDONE >> out/gk_seal_down.log
