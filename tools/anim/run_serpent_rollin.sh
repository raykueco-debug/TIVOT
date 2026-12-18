#!/bin/bash
# 羽蛇 roll-in 側身下降＋滑翔（11-19 Ray）：寬畫布、主體縮小、首尾鎖回原圖接待機
export TIVOT_GEN=960x704 TIVOT_FIT=0.55 TIVOT_OY=0.40 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
PY=../.venv/Scripts/python.exe
TAIL="鏡頭完全固定不動，背景始終是純綠色，整條身體與翅膀始終完整留在畫面內，不碰畫面邊緣。不要發光、不要火花。動漫風格，賽璐珞上色。"
run(){ $PY -X utf8 tivot_wan.py --mode portrait --files in_np/serpent_pA.png --loop --length 49 --fps 16 --out out/monsters --suffix "_$1" --prompt "$2$TAIL"; }
run rollinA "這條有羽翼的藍白羽蛇像戰機一樣做滾轉俯衝：先整條身體往一側滾轉側身約45度，機頭壓低往斜下方俯衝一小段，接著雙翅完全張開、不拍動，平穩滑翔，最後慢慢拉平回到原本的飛行姿態。長尾與尾羽隨氣流飄動。"
run rollinB "這條有羽翼的藍白羽蛇在空中側身傾斜、沿著弧線往下滑降，像戰機脫離編隊那樣翻身下潛，雙翅大幅展開定住當滑翔翼，身體隨下滑微微擺動，滑翔一段後再拍一下翅膀回到原本的姿態。長尾拖在身後飄動。"
run rollinC "這條有羽翼的藍白羽蛇先拍翅上揚一點，然後向一側傾斜翻身、往下俯衝滑翔，雙翅張開不拍、羽毛被氣流吹得顫動，整段動作流暢優雅，最後收回到原本的姿勢。長尾與尾羽像彩帶一樣在身後飄。"
for d in out/monsters/serpent_pA_rollin*; do $PY -X utf8 edge_check.py "$d" 2>/dev/null | tail -1 | sed "s|^|$d: |"; done
