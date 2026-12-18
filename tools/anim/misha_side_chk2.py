"""米夏側閃 v2 → chk：第二段是往外移 460 的畫布，兩段拼到同一張 1804×832 的大畫布，再裁成中心 1344（敵窗半寬約 529，超出的就是閃出去）。全格不裁。"""
import sys; from PIL import Image; import numpy as np, cv2, glob, os, shutil
import misha_abc_tone as T
def key(n):
    a=np.asarray(Image.open(f'in_misha/mishaSD_{n}.png').convert('RGB')); m=(a[...,1].astype(int)-np.maximum(a[...,0],a[...,2]))<10; return T.med(T.LAB(a),m)
S='C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/'
for d in (sys.argv[1:] or 'LR'):
    s=-1 if d=='L' else 1; D=f'out/enemy_atk/misha_side_{d}2'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D); out=[]; A,B=key('A'),key(d+'B')
    for seg,x in enumerate((f'mishaSD_A_A{d}',f'mishaSD_{d}B2_{d}C2')):
        F=sorted(glob.glob(f'out/enemy_atk/{x}/frame_*.webp')); print(x,len(F))
        for i,f in enumerate(F):
            if seg and not i: continue
            p=np.asarray(Image.open(f).convert('RGBA')).copy(); l=T.LAB(p); m=p[...,3]>240; t=1 if seg else i/(len(F)-1)
            if m.sum()>8000:
                for _ in range(2):
                    w=T.W(l); mm=T.med(l,m); sh=sum(w[n][...,None]*np.clip(A[n]*(1-t)+B[n]*t-mm[n],-9,9)*.7 for n in w if np.isfinite(mm[n]).all()); l=(l+cv2.GaussianBlur(sh.astype('float32'),(0,0),1)).astype('float32')
            gr=np.clip((-l[...,1]-2)/5,0,1)*np.clip((l[...,2]+1)/4,0,1); l[...,1]+=gr*(1-l[...,1])*.85; l[...,2]*=1-.4*gr
            p[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); p[...,:3][p[...,3]==0]=0
            c=Image.new('RGBA',(1344+920,832)); c.paste(Image.fromarray(p),(460+(s*460 if seg else 0),0)); c.save(f'{D}/wide_{len(out):03d}.webp',quality=93); q=c.crop((460+143,0,460+143+1058,832)); q.save(f'{D}/frame_{len(out):03d}.webp',quality=93,method=4); out.append(c)
    os.makedirs(D+'_wide',exist_ok=True)
    for w in glob.glob(D+'/wide_*'): os.replace(w,D+'_wide/'+os.path.basename(w).replace('wide','frame'))
    o=Image.new('RGB',(5*452,6*166),(60,110,90))
    for j,im in enumerate(out[:30]): q=im.resize((452,166),Image.LANCZOS); o.paste(q,(j%5*452,j//5*166),q)
    o.save(S+f's{d}.png'); print(d,len(out))
