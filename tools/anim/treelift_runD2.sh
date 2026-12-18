# 樹寄生龍 M：仰天吼（AB 吼出去／BA 收回待機），同 treelift_runC 的畫布與設定
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="colossal ancient stone-scaled dragon overgrown with tree roots, long serpentine neck, plain green background, static camera, anime cel shading, clean lineart"
R(){ env TIVOT_GEN=640x640 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_treelift/treeliftC_$1.png --end in_treelift/treeliftC_$2.png --mode idle --fps 16 --width 960 --length $3 --seed $4 --suffix _$5 --out out/enemy_atk --prompt "$6, $T"; }
R idle skyroar 49 8601 AB_sky "The dragon lowers and coils its neck to gather strength, then whips its whole neck straight up and throws its head back, tearing its jaws wide open in a thunderous roar at the sky, throat trembling, branches shaking violently, claws grip firmly"

echo ALLDONE
