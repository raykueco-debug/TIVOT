# 12-04 守墓者・聖印失效 受擊→倒地 兩段（Ray：「倒地要有受擊的那一幀 讓gpt跑然後接上」；受擊幀 gk_seal_hit_gpt1 Ray 點頭「這張可以，跑 Wan」）
# 受擊幀已對齊 A 的色彩平均/標準差（憲法 natali rule 第 10 條）；720x720 正方；各一個種子
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
E="env TIVOT_GEN=720x720 TIVOT_FIT=0.85 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode idle --fps 16"
$E --files in_gk/gk_seal_A.png --end in_gk/gk_seal_hit.png --length 33 --seed 13141 --prompt "skeletal bone dragon struck by a heavy blow, violent recoil, head snapping back, jaw opening in pain, wings flung outward, chains and stone tablets jolting, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _hit --out out/gk_seal_hitdown > out/gk_seal_hitdown.log 2>&1
$E --files in_gk/gk_seal_hit.png --end in_gk/gk_seal_down.png --length 49 --seed 13142 --prompt "wounded skeletal bone dragon staggering, legs buckling, swaying, collapsing heavily to the ground, chains and stone tablets swinging and settling, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _down --out out/gk_seal_hitdown >> out/gk_seal_hitdown.log 2>&1
echo ALLDONE >> out/gk_seal_hitdown.log
