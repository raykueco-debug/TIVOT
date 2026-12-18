# 樹寄生龍 D：突襲（C 版關鍵格，A.L. 12-15「用 C」），AB 撲出／BA 收回，同 treelift_runD 的畫布與設定
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="colossal ancient stone-scaled dragon overgrown with tree roots, long serpentine neck, plain green background, static camera, anime cel shading, clean lineart"
R(){ env TIVOT_GEN=640x640 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_treelift/treeliftC_$1.png --end in_treelift/treeliftC_$2.png --mode idle --fps 16 --width 960 --length $3 --seed $4 --suffix _$5 --out out/enemy_atk --prompt "$6, $T"; }
R down1 down2 33 8741 BC_down2 "The dead limp dragon sinks straight down by its own weight, the coiled neck and the whole body lower and vanish below the edge, the head slides backward with it and tips back to face the sky, its mouth a hollow pitch-black cavern rimmed with small teeth, blank pale white eyes, exactly two curved bull horns, grey stone scales on the throat, the two claws drag along the ground and hook onto the edge"
echo ALLDONE
