# 尼莫 夢境戰 I 第八跑（同第七跑的高度，改 13 格：9 格尾段會變色）：蹲低 L ⇄ 躍起 J（兩腳離地，A.L. 點頭的關鍵格 jump_v1），四小段各 13 格、頭尾鎖姿勢、腳釘在原地 ⇒ idle8_lowhop
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
WHO="silver-haired young man in a black military coat with gold trim, head tilted, fixed sly smirk, red eyes locked on the camera, both arms held out in a fixed guard."
END="His hair and long coat tails lag behind the movement and flutter. plain solid cyan background, static camera, anime cel shading, clean lineart"
run(){ $PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_$1.png --end in_nemo/nemo_dream_$2.png --mode idle --fps 16 --width 832 --length 13 --seed $3 --suffix _to$2_$3 --out out/enemy_atk --prompt "$WHO $4 $END"; }
DN="He drops from the air and lands lightly on both feet at the same time, knees bending deep to absorb the landing, body sinking like a spring. Coat tails and hair float up, then settle down."
UP="He springs straight up off both feet at the same time in a tiny quick boxer hop, both boots barely clearing the floor together, toes pointing down. Coat tails and hair whip upward."
run L7 J7 12221 "$UP"; run J7 L7 12221 "$DN"; run L7 J7 12222 "$UP"; run J7 L7 12222 "$DN"
$PY -X utf8 - <<'P'
import glob,json,os,shutil
R='out/enemy_atk/';O=R+'nemo_dream_idle8_lowhop';os.makedirs(O,exist_ok=True);F=[]
for d in ('L7_toJ7_12221','J7_toL7_12221','L7_toJ7_12222','J7_toL7_12222'):
    fs=sorted(glob.glob(R+f'nemo_dream_{d}/frame_*.webp'));assert len(fs)==13,(d,len(fs))
    for f in fs[:-1]:
        n=f'frame_{len(F):02d}.webp';shutil.copy(f,f'{O}/{n}');F.append(n)
m=json.load(open(R+'nemo_dream_L7_toJ7_12221/meta.json',encoding='utf-8'));m.update(name='nemo_dream_idle8_lowhop',frames=F,duration_ms=len(F)*1000/16)
json.dump(m,open(O+'/meta.json','w',encoding='utf-8'),ensure_ascii=False,indent=1);shutil.copy(R+'nemo_dream_L7_toJ7_12221/sheet.jpg',O)
P
$PY -X utf8 edge_check.py out/enemy_atk/nemo_dream_idle8_lowhop
echo ALLDONE
