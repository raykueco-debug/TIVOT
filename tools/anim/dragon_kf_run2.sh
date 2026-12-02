# 王座徘徊者 第二批（Ray 12-02「照方案做」）：E 振翅飛出（A→B 49、B→C 33、C→B 33）、追擊型往左爬行循環、王座型新 A 待機
# 等第一批（dragon_kf_run.sh）寫出 ALLDONE 才開跑（GPU 共用，一次只跑一個）。
# 輸入：resources/enemy/_neutral_refs/dragon_kf/wan/（prep_wan2.py）；寬幅 720x480（16 整除）
# 輸出 out/dragon_kf2 → 複製進 out/enemy_atk，animechk 名＝dragon_<名>
D="C:/Users/User/Desktop/TIVOT/resources/enemy/_neutral_refs/dragon_kf/wan"
cd "/c/Users/User/Desktop/ComfyUI-master/tivot_wan"
until grep -q ALLDONE out/dragon_kf.log 2>/dev/null; do sleep 60; done
T="camera fixed, plain green background, anime cel shading, clean lineart"
NG="no light, no glow, no flash, no sparks, no energy effects, no dust"
LOG=out/dragon_kf2.log; echo "=== $(date) $*" >> $LOG
W(){ env TIVOT_GEN=720x480 TIVOT_FIT=${FIT:-0.78} PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py "$@" --mode idle --out out/dragon_kf2 >> $LOG 2>&1; echo "done $*" | cut -c1-140 >> $LOG; }
want(){ [ -z "$ONLY" ] && return 0; for x in $ONLY; do [ "$x" = "$1" ] && return 0; done; return 1; }
ONLY="$*"; S=12100
E(){ n=$1; S=$((S+3)); want $n || return 0
  W --files "$D/${n}_A.png" --end "$D/${n}_B.png" --fps 16 --length 49 --seed $S       --prompt "the bone dragon crouches low, then beats its wings up hard and pushes off the ground, lifting into the air, chains swinging, $NG, $T" --suffix _AB
  W --files "$D/${n}_B.png" --end "$D/${n}_C.png" --fps 16 --length 33 --seed $((S+1)) --prompt "the flying bone dragon sweeps its wings down in one powerful wingbeat and rises higher, chains trailing, $NG, $T" --suffix _BC
  W --files "$D/${n}_C.png" --end "$D/${n}_B.png" --fps 16 --length 33 --seed $((S+2)) --prompt "the flying bone dragon raises its wings up again, hovering in the air, chains trailing, $NG, $T" --suffix _CB; }
E chase_E
E throne_E
if want chase_crawlL; then
  W --files "$D/chase_crawlL.png" --loop --fps 16 --length 49 --seed 12131 --prompt "the chained bone dragon crawls forward to the left on all fours in place, a slightly hurt unsteady gait with a small stagger, chains dragging, wings half folded, $NG, $T" --suffix _loop
fi
if want throne_idle; then
  FIT=0.86 W --files "$D/throne_idle.png" --loop --fps 8 --length 49 --seed 12141 --prompt "the bone dragon stands still in its stance and breathes slowly, wings and broken chains sway gently, $T" --suffix _idle
fi
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 edge_check.py out/dragon_kf2/* >> $LOG 2>&1
for d in out/dragon_kf2/*; do [ -d "$d" ] || continue; n=dragon_$(basename "$d"); [ -d "out/enemy_atk/$n" ] || cp -r "$d" "out/enemy_atk/$n"; done
PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 make_player.py >/dev/null 2>&1
echo ALLDONE >> $LOG
