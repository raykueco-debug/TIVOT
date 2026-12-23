"""CI 接段＋顏色對關鍵格。ci_join.py <輸出> <段…> --kf k0,k1,…（第 i 段由 k_i 內插到 k_i+1；'-'＝不調）"""
import glob,os,sys,numpy as np
from PIL import Image
i=sys.argv.index('--kf'); S=sys.argv[2:i]; K=sys.argv[i+1].split(','); q=np.linspace(0,100,41); F=[]
def T(a): m=a.max(2)>60; return np.array([a[m][:,c].mean() for c in range(3)])   # 只對整體增益，不逐階拉（逐階會把膚色拉花）
Q=lambda k:T(np.asarray(Image.open(f'in_nemo/{k}.png').convert('RGB'),float)) if k!='-' else None
for n,s in enumerate(S):
    lim=None
    if ':' in s: s,lim=s.split(':'); lim=int(lim)
    fs=sorted(glob.glob(('out/' if s.startswith('export/') else 'out/ci/')+s+'/frame_*.webp'))[:lim]; assert fs,s
    A,B=Q(K[n]),Q(K[n+1]); N=len(fs)
    for j,f in enumerate(fs):
        if n and j==0: continue
        a=np.asarray(Image.open(f).convert('RGB').resize((834,1112),Image.LANCZOS),float)
        if A is not None and B is not None:
            t=j/(N-1)
            a*=np.clip((A*(1-t)+B*t)/T(a),.85,1.15)
        F.append(Image.fromarray(a.clip(0,255).astype('uint8')))
O='out/ci/'+sys.argv[1]; os.makedirs(O,exist_ok=True); s=Image.new('RGB',(12*158,8*211))
for i,f in enumerate(F): f.save(f'{O}/frame_{i:02d}.webp',quality=93); s.paste(f.resize((158,211)),(i%12*158,i//12*211))
s.save(O+'/sheet.jpg',quality=92); print(O,len(F))
