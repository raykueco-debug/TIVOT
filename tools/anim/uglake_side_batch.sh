# 地下湖 9 隻側面飛行待機（寬畫布振翅模式）
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
run(){ GEN=960x704 OUTW=960 OY=0.95 SRC=mon_uglake_$1_side bash sky2_run.sh uglake_$1 301 _idle_v1 0.62 "$2"; }
run scalewing  "side view of a winged lizard monster flying to the left, wings flapping steadily in a slow rhythm, body undulating, tail swaying, leaves and vines on its back fluttering in the wind, breathing, hovering in place"
run twinhead   "side view of a two-headed winged serpent flying to the left, wings flapping steadily, both necks swaying gently, long body and root-like tail undulating, vines and flowers fluttering in the wind, breathing, hovering in place"
run shieldscorp "side view of a gliding scorpion-lizard monster flying to the left, spiked shell wings flexing up and down, curled tail swaying, legs drifting, vines fluttering in the wind, breathing, hovering in place"
run wallroot   "side view of a winged root-scaled beast flying to the left, narrow bone wings flapping steadily, body and long tail undulating, roots and vines trailing and fluttering in the wind, breathing, hovering in place"
run spider     "a bone spider monster hovering in the air, eight long scythe legs slowly flexing and drifting, binding vines swinging, blood drops trembling, flowers swaying, body bobbing up and down, breathing"
run sewnwing   "side view of a winged insect monster flying to the left, four torn wings beating fast, legs dangling and swaying, vines and flowers fluttering, body bobbing, breathing, hovering in place"
run saccrown   "side view of an insect monster with a glowing sac on its head flying to the left, translucent wings beating fast, sac pulsing, legs dangling and swaying, vines and flowers fluttering, body bobbing, hovering in place"
run sicklearm  "side view of a winged mantis-like monster flying to the left, torn bone wings flapping steadily, scythe forelimbs swaying, vines swinging, blood drops trembling, body bobbing, breathing, hovering in place"
run swarmling  "side view of a small winged insect monster flying to the left, translucent wings beating fast, legs and vines dangling and swaying, flowers trembling, body bobbing, hovering in place"
echo ALLDONE
