# 樹寄生龍平台戰（A 造型）：出場三段＋吼叫＋收回＋待機 loop（640x640 同一畫布）
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="colossal ancient stone-scaled dragon overgrown with tree roots, long serpentine neck, plain green background, static camera, anime cel shading, clean lineart"
R(){ want=" $ONLY "; [ -n "$ONLY" ] && [[ "$want" != *" $5 "* ]] && return; env TIVOT_GEN=640x640 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_treelift/treeliftC_$1.png ${2:+--end in_treelift/treeliftC_$2.png} --mode idle --fps 16 --width 960 --length $3 --seed $4 --suffix _$5 --out out/enemy_atk --prompt "$6, $T"; }
R idle "" 49 8406 idleloop "The dragon breathes slowly with its jaws closed, its long neck sways like a heavy serpent, its head tilts and drifts, roots and branches tremble with each breath, claws grip firmly"
R idle roar 33 8404 AB_roar "The dragon draws its head back, then whips it forward and tears its jaws wide open in a thunderous roar, neck scales and branches shaking violently, claws grip firmly"
R roar idle 33 8405 BA_roar "The roaring dragon shudders, its jaws snap shut, its neck recoils past its resting place and settles heavily, branches still shaking, claws grip firmly"
R climb2 idle 33 8403 c3 "The dragon pushes up from its claws, its closed-jaw head swings upward as its long neck uncoils and towers, stern white eyes staring at the viewer, branches shaking, claws grip firmly"
R climb1 climb2 49 8302 c2 "A second huge claw rises from below on the right and slams down, the body jolts under the impact, the dragon lowers its head and stares forward, branches shaking"
R empty climb1 49 8301 c1 "A huge clawed foreleg reaches up from below on the left and slams down, then the dragon hauls itself upward, its horned head and long neck rising from the bottom of the picture, branches shaking"
echo ALLDONE
