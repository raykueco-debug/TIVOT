# 12-03 覺醒態（王座型）三種攻擊：A→B 49 格／B→A 33 格，一招一種子
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
W=C:/Users/User/Desktop/TIVOT/resources/enemy/_neutral_refs/dragon_kf/wan
IDLE="idle motion keeps going, wings and chains keep swaying, body keeps breathing, springy wind-up, explosive strike, camera fixed, plain green background, anime cel shading, clean lineart"
BACK="the bone dragon recoils and settles back into its upright stance, idle motion keeps going, wings and chains keep swaying, camera fixed, plain green background, anime cel shading, clean lineart"
run(){ # name fit length seed suffix start end prompt
  env TIVOT_GEN=720x480 TIVOT_FIT=$2 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files "$W/$6" --end "$W/$7" --mode idle --fps 16 --length $3 --seed $4 --suffix "$5" --prompt "$8" --out out/dragon_kf
}
run gust 0.78 49 12101 _AB throne_gust_A.png throne_gust_B.png "the bone dragon rears up and beats both huge wings forward at the camera in one mighty flap, powerful gust, $IDLE"
run gust 0.78 33 12102 _BA throne_gust_B.png throne_gust_A.png "$BACK, wings fold back to rest"
run claw2 0.74 49 12103 _AB throne_claw2_A.png throne_claw2_B.png "the bone dragon raises one huge claw high overhead and smashes it straight down toward the camera, strong perspective, claw grows huge in the foreground, $IDLE"
run claw2 0.74 33 12104 _BA throne_claw2_B.png throne_claw2_A.png "$BACK, the claw lifts and pulls back"
run beam 0.78 49 12105 _AB throne_beam_A.png throne_beam_B.png "the bone dragon opens its jaws and fires a white pale yellow light beam, the beam sweeps across toward the lower left, $IDLE"
run beam 0.78 33 12106 _BA throne_beam_B.png throne_beam_A.png "the beam fades out, the bone dragon closes its jaws and settles back into its upright stance, idle motion keeps going, wings and chains keep swaying, camera fixed, plain green background, anime cel shading, clean lineart"
echo ALLDONE
