#!/bin/bash
# 深淵樹海六格（A.L. 12-20「新樹海背景跑wan動畫 照戶外標準跑 不差分」）：拆層＋ABCD 真循環，只有葉／灌木／霧（與綠光）取 Wan。參數 --recomp＝只重合成
cd "$(dirname "$0")"; export PYTHONIOENCODING=utf-8 SEP_NOSKY=1 SEP_SUFFIX=_H
PY=../../.venv/Scripts/python.exe
T='整個畫面持續自然地往前變化，不要倒退回放。樹幹、石頭、地面靜止，鏡頭固定。動漫風格，賽璐珞上色。'
L='動漫風格的紅葉森林背景。微風持續吹拂，樹冠的紅葉沙沙搖曳，灌木輕輕擺動，遠處薄霧緩緩流動'
for k in rootarch road clearing altarbare; do SEP_PROMPT="$L。$T" $PY -X utf8 sep_run.py uc_crown__${k}__base "$@"; done
SEP_PROMPT="$L；石碑上的綠色刻紋微微明滅。$T" $PY -X utf8 sep_run.py uc_crown__lift__base "$@"
SEP_PROMPT="$L；祭壇上的綠色光焰緩緩升騰，刻紋微微明滅。$T" $PY -X utf8 sep_run.py uc_crown__altarlit__base "$@"
echo UC_CROWN_DONE
