# 12-07 Ray：血珠段最後一格再多 17 格，只要血珠飄動
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
LOG=out/crypt_dash.log; echo "=== $(date) bloodtail" >> $LOG
P="static frozen moment: the bone dragon skull, the mummy arm, the bandage scraps and the dark crypt hold perfectly still. Only the small round black blood droplets drift very slowly through the air in slow motion, gently floating and spreading outward. Anime style, cel shading, clean lineart"
env TIVOT_GEN=960x544 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode ci --files in_crypt/gk_blood_tail.png --length 17 --fps 24 --width 960 --seed 12077 --prompt "$P" --out out/enemy_atk >> $LOG 2>&1
echo "done bloodtail" >> $LOG
