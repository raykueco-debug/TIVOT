# 12-04 守墓者變身：聖印失效(A) → 數不清多頭(B)（Ray：「現在把聖印失效當A 多頭當B跑個wan 變身」）
# 一個種子；生成尺寸取兩張較寬的 608x720（16 整除）；FIT 0.85 留邊
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
env TIVOT_GEN=608x720 TIVOT_FIT=0.85 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_gk/gk_seal_A.png --end in_gk/gk_many_A.png --mode idle --fps 16 --length 49 --seed 13121 --prompt "skeletal bone dragon transforming, body splitting into many dragon heads, new necks and skulls growing out, bones reshaping, chains swinging, camera completely fixed, plain green background, anime cel shading, clean lineart" --suffix _to_many --out out/gk_transform > out/gk_transform.log 2>&1
echo ALLDONE >> out/gk_transform.log
