# 甲板戰：安雅站定，只眨眼＋轉眼珠，最後推進眼睛（12-28）。用法：SEED=451 TAG=a [KFS=56:deck_e119.png] bash deck_eye.sh
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
export TIVOT_GEN=960x960 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
[ -n "$KFS" ] && export TIVOT_KFS="$KFS"
export TIVOT_NEG_EXTRA="，說話，張嘴，嘴巴開合，走路，走動，身體晃動，抬頭，轉頭，背景移動"
S=${SEED:-451}
../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode ci --files in_deck/eye/e119.png --end in_deck/eye/e204.png --fps 24 --length ${LEN:-85} --width 960 --seed $S --out out/ci --suffix _$TAG --prompt "夜晚的木造帆船甲板，固定鏡頭。淡紫色長髮編辮、紅色眼睛的少女筆直站定，神情冷靜。她緩緩眨一次眼，睜開後兩顆紅色眼珠平順地從左下方轉向右上方，盯住目標，再短短眨一次眼，眼神變得銳利。髮絲與紫色光流輕輕飄動。最後半秒鏡頭高速推近，直衝她的左眼，紅色虹膜亮起一圈光。動漫風格，賽璐珞上色，乾淨線稿。" 2>&1 | tail -4
