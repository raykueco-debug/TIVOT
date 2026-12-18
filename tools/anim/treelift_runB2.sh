cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
until grep -q ALLDONE out/treelift_runB.log; do sleep 5; done
T="colossal ancient stone-scaled dragon overgrown with tree roots, long serpentine neck, plain green background, static camera, anime cel shading, clean lineart"
R(){ want=" $ONLY "; [ -n "$ONLY" ] && [[ "$want" != *" $5 "* ]] && return; env TIVOT_GEN=640x640 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_treelift/treeliftB_$1.png ${2:+--end in_treelift/treeliftB_$2.png} --mode idle --fps 16 --width 960 --length $3 --seed $4 --suffix _$5 --out out/enemy_atk --prompt "$6, $T"; }
R climb1 climb2 49 8302 c2 "A second huge claw rises from below on the right and slams down, the body jolts under the impact, the dragon lowers its head and stares forward, branches shaking"
R empty climb1 49 8301 c1 "A huge clawed foreleg reaches up from below on the left and slams down, then the dragon hauls itself upward, its horned head and long neck rising from the bottom of the picture, branches shaking"
echo ALLDONE
