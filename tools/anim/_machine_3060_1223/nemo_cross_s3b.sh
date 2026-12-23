cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
K="/c/Users/Ray Ku/Desktop/TIVOT/resources/ci/_proposals/nemo_cross"
env TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode ci --files "$K/nemocross_kf2b.png" --end "$K/nemocross_br3f_bg.png" --fps 16 --length 49 --seed 7 --out out/ci --suffix "_s3b" --prompt '暗色背景前，一位白色蓬亂短髮、髮尾淡綠、紅色眼睛、穿黑色金邊大衣與白襯衫的少年，仰角鏡頭。他仰頭大笑，接著猛然把頭壓低、收住笑成咬著牙的笑，紅色的眼睛從瀏海下往上死死盯住鏡頭；交叉的雙臂帶著兩把手槍往鏡頭伸直、在手腕處交叉，兩把槍始終完整留在畫面內；鏡頭往後拉開露出他的上身到大腿。動作有爆發與回彈的節奏。他的頭髮、大衣與襯衫全程隨動作飄動，身體一直在呼吸。動漫風格，賽璐珞上色，乾淨線稿。'
echo ALLDONE
