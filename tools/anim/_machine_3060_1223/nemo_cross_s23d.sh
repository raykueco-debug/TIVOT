cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
K="/c/Users/Ray Ku/Desktop/TIVOT/resources/ci/_proposals/nemo_cross"
P=../.venv/Scripts/python.exe
D='背景全程是一片平整、均勻的深色，一位銀白色蓬亂短髮、只有髮尾帶一點淡綠、紅色眼睛、穿黑色金邊大衣與白襯衫的少年，仰角鏡頭。頭髮全程保持銀白色。'
T='他的頭髮、大衣與襯衫全程隨動作飄動，身體一直在呼吸。動漫風格，賽璐珞上色，乾淨線稿。'
run(){ env TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 $P -X utf8 tivot_wan.py --mode ci --files "$K/$1" --end "$K/$2" --fps 16 --length $3 --seed 7 --out out/ci --suffix "_$4" --prompt "$D$5$T"; }
run nemocross_bow3.png nemocross_kf2b_bg2.png 49 s2d '他低著頭垂軟不動，接著猛然把頭往後上方甩起、仰頭張嘴大笑，銀白色的頭髮整片往上飛揚；同時雙臂帶著兩把手槍從下方大幅甩上來，前臂交叉，槍口對準鏡頭。動作有蓄力、爆發、回彈的節奏。'
run nemocross_kf2b_bg2.png nemocross_br3f_bg.png 49 s3d '他仰頭大笑，接著猛然把頭壓低、收住笑成咬著牙的笑，紅色的眼睛從瀏海下往上死死盯住鏡頭；交叉的雙臂帶著兩把手槍往鏡頭伸直、在手腕處交叉，兩把槍始終完整留在畫面內；鏡頭往後拉開露出他的上身到大腿。動作有爆發與回彈的節奏。'
echo ALLDONE
