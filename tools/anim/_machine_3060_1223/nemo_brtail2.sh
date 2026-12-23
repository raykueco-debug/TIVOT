S=${1:-41}
env TIVOT_GEN=832x1104 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode ci --files in_nemo/nemo_brtail_s.png --end in_nemo/nemo_brtail_s.png --fps 24 --length 33 --width 834 --seed $S --out out/ci --suffix _w$S --prompt '微風從側面輕輕吹過。銀白色短髮的少年，蓬鬆凌亂、髮絲彎曲捲翹的髮型全程維持開頭那張圖的形狀與輪廓，瀏海一直垂在額前，頭頂幾撮彎曲的長髮絲輕輕左右搖晃，髮尾微微擺動。黑色金邊大衣的下擺與衣襬大幅翻飛，像波浪一樣起伏。雙臂交叉穩穩舉著兩把手槍對準鏡頭，咬著牙笑，紅色眼睛盯著鏡頭，姿勢與槍口全程保持原位，胸口隨呼吸起伏。背景全程是一片平整均勻的深黑色，光線與色調全程一致。鏡頭固定。動漫風格，賽璐珞上色，乾淨線稿。'
python -X utf8 in_nemo/br_tail.py nemo_brtail_s_w$S nemocross_brtail_v$S
