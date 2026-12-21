# 12-20：1 號 AB 補跑（「recoil」會引出開槍紅光、染色），換成只講動作的詞；等第一批 ALLDONE 才開始
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
until grep -q ALLDONE out/miguards.log; do sleep 3; done
LOG=out/miguards2.log; O=out/enemy_atk/miguards; echo "=== $(date)" > $LOG
env TIVOT_GEN=768x768 TIVOT_FIT=1 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_miguards/wan/miguard1_A.png --end in_miguards/wan/miguard1_B.png --length 17 --seed 12204 --mode idle --fps 16 --width 768 --out $O --suffix _AB2 --prompt "the man quickly jerks both arms up, lifting the front of the long tube, his shoulder and head jolt back, hair and coat whip, constant even colors, feet planted, camera fixed, plain green background, anime cel shading, clean lineart" >> $LOG 2>&1
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 edge_check.py $O/miguard1_A_AB2 >> $LOG 2>&1
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 make_player.py >> $LOG 2>&1
echo ALLDONE2 >> $LOG; cat out/miguards.log $LOG
