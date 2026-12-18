# 樹寄生龍 D：突襲（C 版關鍵格，A.L. 12-15「用 C」），AB 撲出／BA 收回，同 treelift_runD 的畫布與設定
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="colossal ancient stone-scaled dragon overgrown with tree roots, long serpentine neck, plain green background, static camera, anime cel shading, clean lineart"
R(){ env TIVOT_GEN=640x640 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_treelift/treeliftC_$1.png --end in_treelift/treeliftC_$2.png --mode idle --fps 16 --width 960 --length $3 --seed $4 --suffix _$5 --out out/enemy_atk --prompt "$6, $T"; }
R idle down1 49 8731 AB_down "The dragon is fatally struck: its head jerks upward, the long neck goes limp and buckles, the whole heavy body collapses forward and crashes down onto the ground, the head slams down sideways with its mouth falling open, the neck folds into a heavy coil behind it, roots and branches snap and shake, the two claws slide and spread, then it lies still"
R down1 down2 49 8732 BC_down "The collapsed dragon slides backward and is dragged down by its own weight, the coiled neck sinks away and disappears below, the head is pulled back and tilts up with its mouth wide open toward the sky, the two claws scrape along the ground and grip the edge at the last moment, straining, branches trembling"
echo ALLDONE
