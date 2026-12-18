# 米夏 劈落（12-16 A.L.「那八張…是劈完的動作 再wan回idle」）：八張姿勢各自 → 待機，每支 17 格，全格交 Ray 剪
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="silver-haired young male fighter in a white and black military uniform with gold trim, holding one very long curved saber of constant length in his right hand, black scabbard at his hip, his long cape and hair flutter in the wind the whole time, calm cold expression, plain green background, static camera, full body, anime cel shading, clean lineart"
R(){ env TIVOT_GEN=832x864 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_misha/mishaP_$1.png --end in_misha/mishaP_idle.png --mode idle --fps 16 --width 960 --length 17 --seed $2 --suffix _ret --out out/enemy_atk --prompt "$3, $T"; echo "DONE $1"; }
R A2 9202 "The slash has just landed, his arm rebounds slightly, then he sweeps the saber smoothly down to his side and steps into a relaxed standing guard, the cape falls back"
R B2 9212 "The backhand slash has just landed, his arm rebounds slightly, then he lowers the saber smoothly to his side and steps into a relaxed standing guard, the cape falls back"
R A3 9203 "The low slash has just ended, his arm rebounds slightly, then he draws the saber smoothly back across to his side and steps into a relaxed standing guard, the cape falls back"
R B3 9213 "The low slash has just ended, his arm rebounds slightly, then he lets the saber settle at his side and steps into a relaxed standing guard, the cape falls back"
R A1 9201 "The saber held high recoils slightly from an impact, then he lowers it smoothly in an arc down to his side and steps into a relaxed standing guard, the cape falls back"
R B1 9211 "The saber held at his shoulder recoils slightly from an impact, then he lowers it smoothly in an arc across his body down to his side and steps into a relaxed standing guard, the cape falls back"
R A4 9204 "The saber held level before him recoils slightly from an impact, then he lowers it smoothly down to his side and steps into a relaxed standing guard, the cape falls back"
R B4 9214 "The saber held before him recoils slightly from an impact, then he lowers it smoothly down to his side and steps into a relaxed standing guard, the cape falls back"
echo ALLDONE
