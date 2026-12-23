#!/bin/bash
cd "$(dirname "$0")"
export PYTHONIOENCODING=utf-8
python deliver_sep.py "11-12 審閱頁核可（Ray 留白＝可交）：有天空的格子（程式雲合成進影片，交整段）" $(cat dl_sky.txt)
python deliver_sep.py "11-12 審閱頁核可（Ray 留白＝可交）：室內格子（只交一圈）" --onecycle $(cat dl_ind.txt)
echo DONE
