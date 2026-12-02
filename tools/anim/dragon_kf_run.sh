# 王座徘徊者 地面兩型（追擊 shackled／王座 unsealed_wide）攻擊 KF → Wan（Ray 12-02「可以跑」）
# natali rule A→B 49 ＋ B→A 33，一個種子；3060 FLF；寬幅 720x480（16 整除），FIT 0.78。
# 輸入：resources/enemy/_neutral_refs/dragon_kf/wan/（prep_wan.py：B 對色到 A、A/B 同外框）
# 輸出 out/dragon_kf → 複製進 out/enemy_atk，animechk 名＝dragon_<名>_AB／_BA
# 用法：bash tools/anim/dragon_kf_run.sh [只跑這些名字...]
D="C:/Users/User/Desktop/TIVOT/resources/enemy/_neutral_refs/dragon_kf/wan"
cd "/c/Users/User/Desktop/ComfyUI-master/tivot_wan"
T="idle motion keeps going, wings and chains keep swaying, camera fixed, plain green background, anime cel shading, clean lineart"
NG="no light, no glow, no flash, no sparks, no energy effects"
LOG=out/dragon_kf.log; echo "=== $(date) $*" >> $LOG
W(){ env TIVOT_GEN=720x480 TIVOT_FIT=0.78 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py "$@" --mode idle --fps 16 --out out/dragon_kf >> $LOG 2>&1; echo "done $*" | cut -c1-140 >> $LOG; }
want(){ [ -z "$ONLY" ] && return 0; for x in $ONLY; do [ "$x" = "$1" ] && return 0; done; return 1; }
ONLY="$*"; S=12020
R(){ n=$1; S=$((S+2)); want $n || return 0
  W --files "$D/${n}_A.png" --end "$D/${n}_B.png" --length 49 --seed $S --prompt "$2, $T" --suffix _AB
  W --files "$D/${n}_B.png" --end "$D/${n}_A.png" --length 33 --seed $((S+1)) --prompt "$3, $T" --suffix _BA; }
R chase_claw   "the chained bone dragon lunges forward and slashes one huge claw diagonally down at the camera, chains swinging, $NG" "the chained bone dragon pulls its claw back and settles into its stance"
R chase_bite   "the chained bone dragon thrusts its head forward and bites at the camera, jaws snapping toward the viewer, chains swinging" "the chained bone dragon pulls its head back and settles into its stance"
R throne_claw  "the bone dragon leans forward and slashes one huge claw diagonally down at the camera, wings spread, $NG" "the bone dragon pulls its claw back and stands upright in its stance"
R throne_blunt "the bone dragon raises both forearms overhead and slams them down together at the camera, $NG" "the bone dragon lifts its arms back up and stands upright in its stance"
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 edge_check.py out/dragon_kf/* >> $LOG 2>&1
for d in out/dragon_kf/*_AB out/dragon_kf/*_BA; do n=dragon_$(basename "$d"); [ -d "out/enemy_atk/$n" ] || cp -r "$d" "out/enemy_atk/$n"; done
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 make_player.py >/dev/null 2>&1
echo ALLDONE >> $LOG
