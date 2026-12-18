# 樹寄生龍 D：突襲（C 版關鍵格，A.L. 12-15「用 C」），AB 撲出／BA 收回，同 treelift_runD 的畫布與設定
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="colossal ancient stone-scaled dragon overgrown with tree roots, long serpentine neck, plain green background, static camera, anime cel shading, clean lineart"
R(){ env TIVOT_GEN=640x640 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_treelift/treeliftC_$1.png --end in_treelift/treeliftC_$2.png --mode idle --fps 16 --width 960 --length $3 --seed $4 --suffix _$5 --out out/enemy_atk --prompt "$6, $T"; }
R ambush2 bite 33 8721 BC_bite "The dragon's gigantic open jaws slam shut with crushing force, the upper snout blade and the lower jaw snapping together into one sharp pointed beak, the head driving downward like a spearhead, the impact shaking the neck and branches, two curved bull horns, small pale white eyes, claws grip firmly"
R bite idle 33 8722 CA_bite "The dragon lifts its closed pointed beak, the head pulls back away from the viewer and becomes smaller, the single long neck rises and curls back upright in a heavy arc, the head settles, two curved bull horns, small pale white eyes, branches still shaking, claws grip firmly"
echo ALLDONE
