cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
K="/c/Users/Ray Ku/Desktop/TIVOT/resources/ci/_proposals/nemo_cross"
env TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode ci --files "$K/nemocross_end128.png" --end "$K/nemocross_end128.png" --fps 16 --length 49 --seed 7 --out out/ci --suffix "_loop" --prompt '背景全程是一片平整、均勻的深色。一位銀白色蓬亂短髮、紅色眼睛、穿黑色金邊大衣與白襯衫的少年，仰角鏡頭，雙臂交叉持兩把手槍對準鏡頭，咬著牙笑著從瀏海下往上盯著鏡頭，姿勢與槍口全程保持原位。風吹著他：銀白色的頭髮一束束持續飄動，大衣下擺與衣襬持續翻飛擺動，襯衫領口微微顫動，胸口隨呼吸起伏。最後回到開始的樣子。鏡頭固定。動漫風格，賽璐珞上色，乾淨線稿。'
echo ALLDONE
