# 12-20 A.L.「可以，跑 Wan」：樹海親衛隊三人開槍（AB 後座力 17 格、BA 收回 33 格），一人一個種子
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
D=in_miguards/wan; O=out/enemy_atk/miguards; LOG=out/miguards.log; mkdir -p $O; echo "=== $(date)" > $LOG
T="feet planted, camera fixed, plain green background, anime cel shading, clean lineart"
W(){ env TIVOT_GEN=768x768 TIVOT_FIT=1 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py "$@" --mode idle --fps 16 --width 768 --out $O >> $LOG 2>&1; }
for n in 1 2 3; do
 W --files $D/miguard${n}_A.png --end $D/miguard${n}_B.png --length 17 --seed 1220$n --prompt "sudden hard rifle recoil, the muzzle kicks upward, the shoulder jolts back, hair and coat whip, $T" --suffix _AB
done
for n in 1 2 3; do
 W --files $D/miguard${n}_B.png --end $D/miguard${n}_A.png --length 33 --seed 1221$n --prompt "the soldier lowers the rifle back into steady aim, hair and coat settle, $T" --suffix _BA
done
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 edge_check.py $O/miguard?_?_?? >> $LOG 2>&1
echo ALLDONE >> $LOG
