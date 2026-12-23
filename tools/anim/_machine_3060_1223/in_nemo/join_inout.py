"""踏進（A→B）＋退回（B→A）接成一支循環：各去掉最後一格（＝下一段的第一格），不裁其他格。"""
import glob,json,os,shutil
O='out/enemy_atk/nemo_dream_idle3_inout';os.makedirs(O,exist_ok=True)
a=sorted(glob.glob('out/enemy_atk/nemo_dream_A_in/frame_*.webp'));b=sorted(glob.glob('out/enemy_atk/nemo_dream_B_out/frame_*.webp'))
F=[]
for i,f in enumerate(a[:-1]+b[:-1]):
    n=f'frame_{i:02d}.webp';shutil.copy(f,f'{O}/{n}');F.append(n)
m=json.load(open('out/enemy_atk/nemo_dream_A_in/meta.json',encoding='utf-8'));m.update(name='nemo_dream_idle3_inout',frames=F,duration_ms=len(F)*1000/m['fps']);json.dump(m,open(O+'/meta.json','w',encoding='utf-8'),ensure_ascii=False,indent=1);print(len(F))
