# 12-07 Ray：墓穴突襲 守墓者從後方祭壇衝出咬下 —— KF 201→245→265→280→(咬下)，Wan 首尾幀逐段（整張不去背，ci 模式）
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
K="C:/Users/Ray Ku/Desktop/TIVOT/resources/_originals/enemy/crypt_gpt"
LOG=out/crypt_dash.log; echo "=== $(date) $*" >> $LOG
P="static camera looking down a dark stone crypt corridor lined with open sarcophagi and candles. A huge bone dragon skull with curved golden-banded horns charges out from the far altar straight down the corridor toward the camera at high speed, growing rapidly larger, stone debris and dust trailing behind it. The mummified corpses keep shambling toward the camera. Anime style, cel shading, clean lineart"
R(){ env TIVOT_GEN=960x544 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode ci --files "in_crypt/$1.png" --end "$K/$2" --length $3 --fps 24 --width 960 --seed $4 --prompt "$P" --out out/enemy_atk >> $LOG 2>&1; echo "done $1" >> $LOG; }
ONLY="$*"; want(){ [ -z "$ONLY" ] && return 0; for x in $ONLY; do [ "$x" = "$1" ] && return 0; done; return 1; }
want a && R gk_dash_201_245 crypt_f245_comp.png 45 12071
want b && R gk_dash_245_265 crypt_f265_comp.png 21 12072
want c && R gk_dash_265_280 crypt_f280_comp.png 17 12073
want d && R gk_dash_280_290 crypt_f290_bite.png 13 12074
