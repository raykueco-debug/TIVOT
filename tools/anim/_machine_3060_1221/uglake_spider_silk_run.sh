# 12-13 Ray：「wan 看看吧」—— 骨蕨懸刺者噴絲：I → silk_b(v7) → I，natali rule，一個種子
# 輸入 in_uglake/spider_kf/wan/（mon_dekey 去白底 → kf_colormatch 對色 → kf_align_bbox 對齊 A）
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
D=in_uglake/spider_kf/wan
T="bone spider clinging to cave wall, legs stay gripping the wall, red lilies and vines softly sway, camera fixed, plain green background, anime cel shading, clean lineart"
LOG=out/uglake_spider_silk.log; echo "=== $(date)" > $LOG
W(){ env TIVOT_GEN=960x640 TIVOT_FIT=0.78 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py "$@" --mode idle --fps 16 --out out/enemy_atk/uglake_spider_silk >> $LOG 2>&1; }
W --files $D/spider_A.png --end $D/spider_silkB.png --length 49 --seed 12131 --prompt "the spider's upper abdomen swiftly folds down and forward off the wall, aiming its spinnerets straight at the camera, tense recoil, $T" --suffix _AB
W --files $D/spider_silkB.png --end $D/spider_A.png --length 33 --seed 12132 --prompt "the spider's abdomen swings back up and settles flat against the wall, $T" --suffix _BA
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 edge_check.py out/enemy_atk/uglake_spider_silk/* >> $LOG 2>&1
echo ALLDONE >> $LOG
