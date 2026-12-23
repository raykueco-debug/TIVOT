#!/bin/bash
# Ray 11-12：東區／北區／廣場／西區 用 GPT 去煙版（火保留、煙拿掉）當底圖，煙交給程式；等 np_fix 跑完再跑
cd "$(dirname "$0")"
while ! grep -q DONE np_fix.log 2>/dev/null; do sleep 60; done
export SEP_NOWAIT=1 PYTHONIOENCODING=utf-8 SEP_TRIM=0.4 WAR_SUFFIX=_ns
python war_run.py northport_east_bf
WAR_SEED=202 python war_run.py northport_north_bf
WAR_SEED=202 python war_run.py northport_square_bf
python war_run.py northport_west_bf
echo DONE
