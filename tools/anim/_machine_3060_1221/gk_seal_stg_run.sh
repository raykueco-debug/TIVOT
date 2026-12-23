E="env TIVOT_GEN=720x720 TIVOT_FIT=0.85 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode idle --fps 16 --length 17"
T="camera completely fixed, plain green background, anime cel shading, clean lineart"
$E --files in_gk/gk_seal_stg1.png --end in_gk/gk_seal_stg2.png --seed 13172 --prompt "skeletal bone dragon stumbling forward, front claw stomping toward camera, neck and skull dropping, wings spreading for balance, $T" --suffix _s2 --out out/gk_seal_stgAD
$E --files in_gk/gk_seal_stg2.png --end in_gk/gk_seal_stg3.png --seed 13173 --prompt "skeletal bone dragon bracing, claw planted, skull lifting, wings pulling in, $T" --suffix _s3 --out out/gk_seal_stgAD
$E --files in_gk/gk_seal_stg3.png --end in_gk/gk_seal_stg4.png --seed 13174 --prompt "skeletal bone dragon regaining balance, settling upright, chains and tablets swinging, $T" --suffix _s4 --out out/gk_seal_stgAD
