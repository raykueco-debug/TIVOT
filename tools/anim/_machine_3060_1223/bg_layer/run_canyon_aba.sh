#!/bin/bash
# 卡耶爾山谷 ABA（Ray 11-10）：A→B＝s101 的第 0～B 格（從原圖 I2V 出來的），B→A＝這裡跑的 FLF
cd "$(dirname "$0")"
TAIL="鏡頭完全固定不動，岩石、山壁、地面、石柱、建築、骨頭與雕像都完全不動。動漫風格，賽璐珞上色。"
declare -A P
P[altar]="風漸漸停下，暗紅色布條慢慢垂回原位；天光明暗緩緩變化；天空的雲翻騰湧動並往右飄。"
P[bones]="風漸漸停下，暗紅色布條慢慢垂回原位；天空的雲翻騰湧動並往右飄。"
P[bridge]="風漸漸停下，暗紅色布條與旗幟慢慢垂回原位，燈籠的晃動慢慢停住；天空的雲與橋下的雲海翻騰湧動並往右飄。"
P[corridor]="風漸漸停下，暗紅色布條慢慢垂回原位；天空的雲翻騰湧動並往右飄。"
P[entry]="風漸漸停下，暗紅色布條慢慢垂回原位；天空的雲翻騰湧動並往右飄。"
for n in bones bridge altar corridor entry; do
  PYTHONIOENCODING=utf-8 python bg_flf.py bg_canyon_${n}_day_B.png bg_canyon_${n}_day.png bgl/canyon_${n}_day_ba 33 "${P[$n]}${TAIL}" 101
done
echo ALLDONE
