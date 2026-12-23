cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
K="/c/Users/Ray Ku/Desktop/TIVOT/resources/ci/_proposals/nemo_cross"
P=../.venv/Scripts/python.exe
D='暗色背景前，一位銀白色蓬亂短髮、只有髮尾帶一點淡綠、紅色眼睛、穿黑色金邊大衣與白襯衫的少年，仰角鏡頭。頭髮全程保持銀白色。'
T='他的頭髮、大衣與襯衫全程隨動作飄動，身體一直在呼吸。動漫風格，賽璐珞上色，乾淨線稿。'
run(){ env TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 $P -X utf8 tivot_wan.py --mode ci --files "$K/$1" --end "$K/$2" --fps 16 --length $3 --seed 7 --out out/ci --suffix "_$4" --prompt "$D$5$T"; }
run nemocross_bow0e.png nemocross_bow3.png 33 s1b '他斜側著身、頭深深低垂露出頭頂，像斷線的人偶；接著頭慢慢抬起一點、轉向正面，仍低著頭，濃密的瀏海全程垂下蓋住雙眼，只看得到鼻尖與嘴角，嘴角慢慢彎起一抹笑。鏡頭固定。'
run nemocross_bow3.png nemocross_kf2b.png 49 s2b '他低著頭垂軟不動，接著猛然把頭往後上方甩起、仰頭張嘴大笑，銀白色的頭髮整片往上飛揚；同時雙臂帶著兩把手槍從下方大幅甩上來，前臂交叉，槍口對準鏡頭。動作有蓄力、爆發、回彈的節奏。'
echo ALLDONE
