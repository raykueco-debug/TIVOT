#!/bin/bash
# 羽蛇 roll-in 第二輪（11-19）：純提示詞做不出側滾 ⇒ 用 45° 側身圖當終點 A→B，再 B→A 收回
export TIVOT_GEN=960x704 TIVOT_FIT=0.55 TIVOT_OY=0.40 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
PY=../.venv/Scripts/python.exe
TAIL="鏡頭完全固定不動，背景始終是純綠色，整條身體與翅膀始終完整留在畫面內。不要發光、不要火花。動漫風格，賽璐珞上色。"
$PY -X utf8 tivot_wan.py --mode portrait --files in_np/serpent_pA.png --end in_np/serpent_p45.png --length 33 --fps 16 --out out/monsters --suffix _rollAB \
  --prompt "這條有羽翼的藍白羽蛇像戰機一樣繞著前進方向滾轉側身到約45度，露出背側，同時機頭微微壓低往斜下方滑降，雙翅張開定住當滑翔翼，長尾與尾羽飄動。$TAIL"
$PY -X utf8 tivot_wan.py --mode portrait --files in_np/serpent_p45.png --end in_np/serpent_pA.png --length 33 --fps 16 --out out/monsters --suffix _rollBA \
  --prompt "這條有羽翼的藍白羽蛇保持側身滑翔一小段，雙翅張開不拍，然後慢慢滾轉拉平，回到原本水平飛行的姿態，拍一下翅膀，長尾與尾羽飄動。$TAIL"
