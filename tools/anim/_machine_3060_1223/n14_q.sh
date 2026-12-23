# 14 歲尼莫 全組。用法 n14_q.sh <順位> <項目>：等前一順位做完才跑
source "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/n14_lib.sh"; mkdir -p out/_n14q
if [ $1 -gt 1 ]; then until [ -f out/_n14q/$(($1-1)) ]; do sleep 3; done; fi
trap "touch out/_n14q/$1" EXIT
J(){ o=$1; shift; $PY -X utf8 in_nemo/fix_n14.py "$@"; $PY -X utf8 in_nemo/join_seg.py $o "$@"; $PY -X utf8 edge_check.py out/enemy_atk/$o; }
HOLD="Both muzzles stay pointed straight at the camera and the pose stays locked."
K="violent recoil kicks the muzzle sharply upward, wrist and elbow bending, forearm jerking up and back toward his shoulder, then he slams the pistol straight back down onto aim at the camera"
FIRE="He floats in the air in a locked pose, face still. Even flat daylight, clean empty background. Both pistols give a short sharp kick together: the muzzles tip up a little at the wrists, the forearms nudge back, then they settle level again. His wild curly hair and uniform tails flutter."
fire(){ L=$TIVOT_LX2V; unset TIVOT_LX2V; run "$@"; export TIVOT_LX2V=$L; }
SET="and he rises into his light upright guard, arms lifting the pistols. His wild shaggy curly hair stays tousled and spiky with many curled strands the whole time, bouncing with the motion. Uniform tails swing past him, then settle."
case $2 in
idle) for s in idle_up1 jump_dn1 idle_up2 jump_dn2; do rm -rf out/_old_n14/$s; mv out/enemy_atk/n14_$s out/_old_n14/; done; run idle jump 13 14101 up1 "$UP"; run jump idle 13 14101 dn1 "$DN"; run idle jump 13 14102 up2 "$UP"; run jump idle 13 14102 dn2 "$DN"; J n14_I n14_idle_up1 n14_jump_dn1 n14_idle_up2 n14_jump_dn2;;
atk) run idle atk 17 14111 in "He dips for an instant, then lunges forward and low in one explosive motion, shoulders dropping forward, head lowering, both arms thrusting the two pistols toward the camera, landing in a deep wide stance and holding aim."
 run atk atk 13 14112 f1 "Low wide stance. The big foreground pistol bucks hard: $K. His shoulder is knocked back and his torso rocks with the kick, then drives forward again. The other pistol stays aimed at the camera."
 run atk atk 13 14113 f2 "Low wide stance. The pistol in his raised rear hand bucks hard: $K. That shoulder is knocked back and his torso rocks with the kick, then drives forward again. The foreground pistol stays aimed at the camera."
 run atk idle 17 14114 out "He carries the momentum through, pushes off the front foot, swings his torso up and back, the pistols trail in a small arc as he springs back $SET"
 J n14_A n14_idle_in n14_atk_f1 n14_atk_f2 n14_atk_out;;
delay) run idle delay 17 14121 Din "He dips, then kicks off the ground and leaps sideways toward the left of the frame, body stretching out diagonally in the air, one leg extended behind, the other knee tucked, both pistols swinging to aim at the camera."
 fire delay delay 17 14122 Df "$FIRE"
 run delay idle 17 14123 Dout "He comes down, the extended leg reaches the ground first, knees bend deep to absorb the landing, he slides back toward the center $SET"
 J n14_D n14_idle_Din n14_delay_Df n14_delay_Dout;;
miss) run idle miss 17 14131 Min "He dips, then springs off the ground and leaps toward the right of the frame, both knees tucking up together, boots sweeping back, one arm thrusting a pistol straight at the camera while the other arm swings overhead and aims forward."
 fire miss miss 17 14132 Mf "$FIRE"
 run miss idle 17 14133 Mout "He comes down, legs unfolding under him, lands on both feet with knees bending deep, slides back toward the center $SET"
 J n14_M n14_idle_Min n14_miss_Mf n14_miss_Mout;;
dodge) for q in "landl L left 14141" "landr R right 14151"; do set -- $1 $2 $q
 run idle $3 25 $6 dg$4 "He dips his knees, then springs off the ground in a fast evasive leap toward the $5 of the frame, body leaning diagonally in mid air with one leg stretched out behind him, arms tucked close with the pistols lowered, then his front boot plants hard and he slides to a stop in a deep low sideways lunge, body sinking with the momentum."
 run $3 idle 17 $6 dg$4b "From the deep sideways lunge he pushes off the planted front boot, his body rises and swings back toward the center, the trailing leg steps in under him, $SET"
 J n14_dodge$4 n14_idle_dg$4 n14_$3_dg${4}b; done;;
guard) run idle guard1 17 14161 gi "He quickly steps one boot forward and stamps it down, dropping into a low braced stance, while both arms whip inward and cross in front of him, the two pistols locking into an X shield. His head drops forward, his long bangs covering his whole face."
 run guard1 guard2 25 14162 gp "Low braced stance behind the crossed pistols, head down. A heavy blow slams into the crossed pistols: his arms jolt back, his shoulders and knees absorb the shock, his long hair and uniform tails whip backward. He holds firm, then slowly lifts his head and looks over the crossed pistols with dull half-lidded eyes."
 run guard2 idle 21 14163 gb "He uncrosses his arms and sweeps the two pistols apart, pushes off his front boot, steps that foot back $SET"
 J n14_G n14_idle_gi n14_guard1_gp n14_guard2_gb;;
join) run atk guard1 17 14171 ag "In one quick low hop he switches his feet and stamps down into a low braced stance. At the same time both arms pull in and cross in front of him, the two pistols locking into an X shield, his head dropping forward, long bangs covering his whole face."
 run cross guard1 17 14172 xg "In one quick low hop he sinks into a low braced stance. Both arms pull in close and cross in front of him, the two pistols locking into an X shield, his head dropping forward, long bangs covering his whole face."
 J n14_atk_guard n14_atk_ag; J n14_cross_guard n14_cross_xg;;
cross) unset TIVOT_LX2V
 W="Wide steady stance, forearms crossed in front of his chest, hands stay at chest height, boots planted, chest breathing. Even flat daylight. Small smooth wrist motion only."
 run crossL2 crossR2 17 14181 xa "$W His left-side wrist lowers until that pistol is level, then his right-side wrist tilts that pistol up slightly."
 run crossR2 crossL2 17 14182 xb "$W His right-side wrist lowers until that pistol is level, then his left-side wrist tilts that pistol up slightly."
 J n14_X n14_crossL2_xa n14_crossR2_xb;;
atk2) L=$TIVOT_LX2V; unset TIVOT_LX2V; W="Low wide stance, boots planted, both pistols aimed at the camera at chest height, his head and face still. Even flat daylight, clean empty background."
 run atk atk 17 14212 f1b "$W The big foreground pistol gives a short sharp kick: its muzzle tips up a little at the wrist, the forearm nudges back, then it settles level again. The rear pistol stays level."
 run atk atk 17 14213 f2b "$W The pistol in his rear hand gives a short sharp kick: its muzzle tips up a little at the wrist, the forearm nudges back, then it settles level again. The foreground pistol stays level."
 export TIVOT_LX2V=$L
 run atk idle 17 14214 outb "He pushes off the front foot and springs back up into his light upright guard, pistols held level. His wild shaggy curly hair stays tousled and spiky with many curled strands the whole time, bouncing with the motion. Uniform tails swing past him, then settle."
 J n14_A2 n14_idle_in n14_atk_f1b n14_atk_f2b n14_atk_outb;;
delay2) fire delay delay 17 14122 Df2 "$FIRE"; run delay idle 17 14223 Dout2 "He comes down, the extended leg reaches the ground first, knees bend deep to absorb the landing, he slides back toward the center $SET"
 J n14_D2 n14_idle_Din n14_delay_Df2 n14_delay_Dout2;;
landD) run delay landl 17 14321 Dland "He drops out of the air toward the left of the frame: the tucked leg shoots down and its boot slams onto the ground first, the other leg stretches far out behind him, his body sinks into a deep low sideways lunge and slides to a stop. The two pistols come down with his arms and settle low in front of him. Uniform tails and long hair fly up, then fall."
 J n14_D3 n14_idle_Din n14_delay_Df2 n14_delay_Dland n14_landl_dgLb;;
landM) run miss landr 17 14331 Mland "He drops out of the air toward the right of the frame: his tucked legs unfold, one boot slams onto the ground first, the other leg stretches far out behind him, his body sinks into a deep low sideways lunge and slides to a stop. The raised arm swings down and both pistols settle low in front of him. Uniform tails and long hair fly up, then fall."
 J n14_M3 n14_idle_Min n14_miss_Mf n14_miss_Mland n14_landr_dgRb;;
esac
echo DONE $2
