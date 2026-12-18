# 米夏 劈落（12-16 A.L.「每一刀出完都回中立」「連續動畫…同時wan也跑」）：每刀＝中立→劈完（_out 9 格）＋劈完→中立（_ret 17 格）
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="silver-haired young male fighter in a white and black military uniform with gold trim, holding one very long curved saber of constant length in his right hand, black scabbard at his hip, his long cape and hair flutter in the wind the whole time, calm cold expression, plain green background, static camera, full body, anime cel shading, clean lineart"
G(){ [ -f "out/enemy_atk/mishaP_$1/frame_08.webp" ] && { echo "SKIP $1"; return; }; env TIVOT_GEN=832x864 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files in_misha/mishaP_$2.png --end in_misha/mishaP_$3.png --mode idle --fps 16 --width 960 --length $4 --seed $5 --suffix _$6 --out out/enemy_atk --prompt "$7, $T"; echo "DONE $1"; }
K(){ # 名 seed 出刀
  G idle_out$1 idle $1 9 $2 out$1 "$3, hips and shoulders snap with the cut, the cape whips around him, explosive speed"
  G $1_ret $1 idle 17 $(($2-100)) ret "The strike has just landed, his arm rebounds, then he swiftly lowers the saber down to his side and steps back into his standing stance, the cape falls back"; }
K A2 9302 "He whips the saber up and slashes diagonally down to the lower right"
K B2 9312 "He whips the saber across and slashes backhand down to the lower left"
K A3 9303 "He whips the saber up and slashes all the way down to the lower right"
K B1 9311 "He whips the saber up across his body to above his shoulder"
K A1 9301 "He whips the saber up in an arc high above his head"
K B3 9313 "He raises the saber and slashes straight down at his side"
K A4 9304 "He whips the saber up to hold it level across his chest"
K B4 9314 "He whips the saber up across his body pointing to the upper right"
echo ALLDONE
