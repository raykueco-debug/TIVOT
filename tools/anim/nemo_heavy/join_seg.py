"""把幾段 Wan 首尾相接（段間重複的接點格只留一次）。join_seg.py <輸出名> <段資料夾…>"""
import glob,json,os,shutil,sys
R='out/enemy_atk/';O=R+sys.argv[1];S=sys.argv[2:];os.makedirs(O,exist_ok=True);F=[]
for k,d in enumerate(S):
    fs=sorted(glob.glob(R+d+'/frame_*.webp'));print(d,len(fs));assert fs,d
    for f in (fs if k==len(S)-1 else fs[:-1]):
        n=f'frame_{len(F):02d}.webp';shutil.copy(f,f'{O}/{n}');F.append(n)
m=json.load(open(R+S[0]+'/meta.json',encoding='utf-8'));m.update(name=sys.argv[1],frames=F,duration_ms=len(F)*1000/16)
json.dump(m,open(O+'/meta.json','w',encoding='utf-8'),ensure_ascii=False,indent=1);shutil.copy(R+S[0]+'/sheet.jpg',O)
