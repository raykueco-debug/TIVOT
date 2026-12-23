# 12-20：其他 9 個劍士的刺，等槍兵跑完才開始；每人跑完自動接片＋照 A.L. 的格號剪
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
until grep -qa ALLDONE out/capguards_fire.log; do sleep 10; done
for n in hotel2 hotel3 uptown1 uptown2 square1 square2 square3 downtown1 downtown2; do
  bash capguards_thrust_run.sh $n >/dev/null 2>&1
  grep -a "FAIL\|碰邊\|第 .* 格" out/capguards_thrust_$n.log; ../.venv/Scripts/python.exe -X utf8 capguards_thrust_cut.py $n 2>&1 | tail -1
done
../.venv/Scripts/python.exe -X utf8 make_player.py | tail -1; echo ALLDONE
