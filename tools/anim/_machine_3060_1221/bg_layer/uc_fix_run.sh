cd "$(dirname "$0")"; export PYTHONIOENCODING=utf-8
for k in ${*:-rootarch road altarbare lift altarlit}; do for s in 101 202 303; do
 ../../.venv/Scripts/python.exe -X utf8 uc_aba2.py $k $s 2>&1 | grep -vE "WARN|queued"; c=${PIPESTATUS[0]}
 [ $c = 0 ] && { echo "OK $k $s"; break; }; echo "REJECT $k $s code=$c"; [ $c -ne 3 ] && [ $c -ne 4 ] && break
done; done; echo ALL_DONE
