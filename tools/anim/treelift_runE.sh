# 樹寄生龍 D：突襲（C 版關鍵格，A.L. 12-15「用 C」），AB 撲出／BA 收回，同 treelift_runD 的畫布與設定
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="colossal ancient stone-scaled dragon overgrown with tree roots, long serpentine neck, plain green background, static camera, anime cel shading, clean lineart"
R(){ env TIVOT_GEN=640x640 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_treelift/treeliftC_$1.png --end in_treelift/treeliftC_$2.png --mode idle --fps 16 --width 960 --length $3 --seed $4 --suffix _$5 --out out/enemy_atk --prompt "$6, $T"; }
R idle ambush 49 8701 AB_amb "The dragon coils its long neck back to gather strength, branches trembling, then its neck whips around in a huge arc and the head lunges sideways straight at the viewer with explosive speed, growing enormous, jaws tearing wide open into a gigantic dark throat that fills the view, claws grip firmly"
R ambush idle 33 8702 BA_amb "The dragon's giant jaws snap shut, the head recoils away from the viewer and shrinks back, the long neck swings back in a heavy arc and curls upright, the head settles, branches still shaking, claws grip firmly"
echo ALLDONE
