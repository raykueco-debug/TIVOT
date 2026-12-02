# 王座徘徊者 空戰兩形態（第一形態 flight_side／第四型態 ascendant）KF → Wan（Ray 12-02「可以，跑 Wan」）
# natali rule：A→B 49 ＋ B→A 33，一個種子；3060；寬幅 720x480（16 整除），FIT 0.78。
# 輸入：resources/enemy/_neutral_refs/dragon_sky_kf/wan/（prep_wan.py）
# GPU 共用：等敵人副理的 dragon_kf（及接著的 dragon_kf2）寫出 ALLDONE 才開跑。
# 輸出 out/dragon_air → 複製進 out/enemy_atk，animechk 名＝dragon_air_<名>_AB／_BA
D="C:/Users/User/Desktop/TIVOT/resources/enemy/_neutral_refs/dragon_sky_kf/wan"
cd "/c/Users/User/Desktop/ComfyUI-master/tivot_wan"
until grep -q ALLDONE out/dragon_kf.log 2>/dev/null; do sleep 60; done
sleep 180
if [ -f out/dragon_kf2.log ]; then until grep -q ALLDONE out/dragon_kf2.log; do sleep 60; done; fi
T="wings and chains keep swaying, camera fixed, plain green background, anime cel shading, clean lineart"
NG="no light, no glow, no flash, no sparks, no energy effects"
LOG=out/dragon_air.log; echo "=== $(date) $*" >> $LOG
W(){ env TIVOT_GEN=720x480 TIVOT_FIT=0.78 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py "$@" --mode idle --fps 16 --out out/dragon_air >> $LOG 2>&1; echo "done $*" | cut -c1-140 >> $LOG; }
want(){ [ -z "$ONLY" ] && return 0; for x in $ONLY; do [ "$x" = "$1" ] && return 0; done; return 1; }
ONLY="$*"; S=12200
R(){ n=$1; S=$((S+2)); want $n || return 0
  W --files "$D/${n}_A.png" --end "$D/${n}_B.png" --length 49 --seed $S --prompt "$2, $T" --suffix _AB
  W --files "$D/${n}_B.png" --end "$D/${n}_A.png" --length 33 --seed $((S+1)) --prompt "$3, $T" --suffix _BA; }
R sky_fold   "the bone dragon swings both huge wings forward and folds them closed in front of its body like a cocoon, gathering power, $NG" "the bone dragon suddenly bursts its wings wide open with a violent snap, chains and cloth flung outward, $NG"
R front_dive "the skeletal bird dragon turns toward the camera and dives at the viewer, long beak striking forward, talons reaching, ribbons streaming, $NG" "the skeletal bird dragon pulls back and turns into its side flying pose, wings beating, ribbons trailing"
R front_wing "the skeletal bird dragon turns and sweeps one wing horizontally forward across at the camera, $NG" "the skeletal bird dragon pulls its wing back and returns to its side flying pose, wings beating"
R sky_claw   "the bone dragon leans forward and slashes one huge claw diagonally down at the camera, wings spread, $NG" "the bone dragon pulls its claw back and hovers upright with wings spread"
R sky_bite   "the bone dragon lunges its head forward and bites at the camera, claws reaching, wings swept back, $NG" "the bone dragon pulls its head back and hovers upright with wings spread"
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 edge_check.py out/dragon_air/* >> $LOG 2>&1
for d in out/dragon_air/*_AB out/dragon_air/*_BA; do n=dragon_air_$(basename "$d"); [ -d "out/enemy_atk/$n" ] || cp -r "$d" "out/enemy_atk/$n"; done
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 make_player.py >/dev/null 2>&1
echo ALLDONE >> $LOG
