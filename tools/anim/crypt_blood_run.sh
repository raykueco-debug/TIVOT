# 12-07 Ray：Kling 接片 313→321 重生，咬碎乾屍手臂時濺出深黑的血，血珠在空中慢鏡頭飄，先快後慢
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
LOG=out/crypt_dash.log; echo "=== $(date) blood" >> $LOG
P="close-up of a huge bone dragon skull with curved golden-banded horns biting down on a bandaged mummy arm in a dark stone crypt. As the teeth crunch through, thick pitch-black blood bursts out from the bite in a fast violent splash, then the black blood droplets and strands hang and drift through the air in dramatic slow motion, the motion starting fast and gradually slowing down. Torn bandage scraps and bone chips float slowly. Anime style, cel shading, clean lineart"
env TIVOT_GEN=960x544 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode ci --files in_crypt/gk_blood_313.png --end in_crypt/gk_blood_321b.png --length 33 --fps 24 --width 960 --seed 12076 --prompt "$P" --out out/enemy_atk >> $LOG 2>&1
echo "done blood" >> $LOG
