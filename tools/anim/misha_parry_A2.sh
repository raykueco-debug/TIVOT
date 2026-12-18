# 米夏 劈落（12-16 A.L.「那八張…是劈完的動作 再wan回idle」）：八張姿勢各自 → 待機，每支 17 格，全格交 Ray 剪
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="silver-haired young male fighter in a white and black military uniform with gold trim, holding one long curved saber in his right hand, black scabbard at his hip, his long cape and hair flutter in the wind the whole time, calm cold expression, plain green background, static camera, full body, anime cel shading, clean lineart"
R(){ env TIVOT_GEN=720x1008 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_misha/mishaP_$1.png --end in_misha/mishaP_idle.png --mode idle --fps 16 --width 960 --length 17 --seed $2 --suffix _ret --out out/enemy_atk --prompt "$3, $T"; echo "DONE $1"; }
R A2 9202 "The slash has just landed, his arm rebounds slightly, then he sweeps the saber smoothly down to his side and steps into a relaxed standing guard, the cape falls back"
