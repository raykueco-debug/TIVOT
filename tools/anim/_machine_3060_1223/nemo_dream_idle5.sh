# 尼莫 夢境戰 I 第五跑：垂直律動。彈起 H ⇄ 蹲低 L，四小段各 13 格、頭尾鎖姿勢、腳釘在原地 ⇒ idle5_vert
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
WHO="silver-haired young man in a black military coat with gold trim, head tilted, fixed sly smirk, red eyes locked on the camera, both arms held out in a fixed guard, both boots planted on the floor in a wide staggered stance."
END="His hair and long coat tails lag behind the movement and flutter. plain solid cyan background, static camera, anime cel shading, clean lineart"
run(){ $PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_$1.png --end in_nemo/nemo_dream_$2.png --mode idle --fps 16 --width 832 --length 13 --seed $3 --suffix _to$2_$3 --out out/enemy_atk --prompt "$WHO $4 $END"; }
DN="Both knees bend together and his whole body sinks straight down, loading like a spring."
UP="Both knees straighten together and his whole body springs straight up with a light elastic bounce."
run H L 12215 "$DN"; run L H 12215 "$UP"; run H L 12216 "$DN"; run L H 12216 "$UP"
$PY -X utf8 - <<'P'
import glob,json,os,shutil
R='out/enemy_atk/';O=R+'nemo_dream_idle5_vert';os.makedirs(O,exist_ok=True);F=[]
for d in ('H_toL_12215','L_toH_12215','H_toL_12216','L_toH_12216'):
    fs=sorted(glob.glob(R+f'nemo_dream_{d}/frame_*.webp'));assert len(fs)==13,(d,len(fs))
    for f in fs[:-1]:
        n=f'frame_{len(F):02d}.webp';shutil.copy(f,f'{O}/{n}');F.append(n)
m=json.load(open(R+'nemo_dream_H_toL_12215/meta.json',encoding='utf-8'));m.update(name='nemo_dream_idle5_vert',frames=F,duration_ms=len(F)*1000/16)
json.dump(m,open(O+'/meta.json','w',encoding='utf-8'),ensure_ascii=False,indent=1);shutil.copy(R+'nemo_dream_H_toL_12215/sheet.jpg',O)
P
$PY -X utf8 edge_check.py out/enemy_atk/nemo_dream_idle5_vert
echo ALLDONE
