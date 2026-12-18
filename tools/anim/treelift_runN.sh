# 樹寄生龍 D：突襲（C 版關鍵格，A.L. 12-15「用 C」），AB 撲出／BA 收回，同 treelift_runD 的畫布與設定
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="two separate stone-scaled beast claws at the far left and far right, wide empty plain green background between them, static camera, anime cel shading, clean lineart"
R(){ env TIVOT_GEN=640x640 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_treelift/treeliftC_$1.png --end in_treelift/treeliftC_$2.png --mode idle --fps 16 --width 960 --length $3 --seed $4 --suffix _$5 --out out/enemy_atk --prompt "$6, $T"; }
R down3 down4 9 8781 DE_slip "Two clawed forefeet hooked on a ledge strain and tremble, the talons scrape backward over the ledge and the knuckles sink behind it, backs of the claws facing the viewer, same hooked shape"
R down4 empty 9 8782 EF_gone "The bony knuckle tops sink straight down behind the ledge and disappear, then only plain green background remains"
echo ALLDONE
