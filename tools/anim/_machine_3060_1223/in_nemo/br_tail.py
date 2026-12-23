"""BR 影片最後一格 → 髮飄衣飄尾段：逐格把色調對回接點那一格，接在原片後面。用法：br_tail.py <wan資料夾> <交出名>"""
import glob,json,os,shutil,sys
import numpy as np
from PIL import Image
A=sorted(glob.glob('out/export/nemocross_hw_oneshot_cut/frame_*.webp')); W=sorted(glob.glob(f'out/ci/{sys.argv[1]}/frame_*.webp'))
ref=np.asarray(Image.open(A[-1]).convert('RGB'),float); O='out/ci/'+sys.argv[2]; os.makedirs(O,exist_ok=True); n=0
for f in A: shutil.copy(f,f'{O}/frame_{n:02d}.webp'); n+=1
q=np.linspace(0,100,41); R=[np.percentile(ref[...,c],q) for c in range(3)]
for f in W[1:]:
    a=np.asarray(Image.open(f).convert('RGB').resize((ref.shape[1],ref.shape[0]),Image.LANCZOS),float); m=a.mean()
    for c in range(3):
        p=np.percentile(a[...,c],q)+np.arange(41)*1e-3; a[...,c]=np.interp(a[...,c],p,R[c])
    Image.fromarray(a.clip(0,255).astype('uint8')).save(f'{O}/frame_{n:02d}.webp',quality=93); n+=1; print(f[-8:-5],round(m,1),round(a.mean(),1),end=' | ')
F=sorted(os.path.basename(x) for x in glob.glob(O+'/frame_*.webp')); s=Image.new('RGB',(9*210,4*280))
for i,f in enumerate(F[20::1][:36]): s.paste(Image.open(f'{O}/{f}').resize((210,280)),((i%9)*210,(i//9)*280))
s.save(O+'/sheet.jpg',quality=92); print('\n',O,len(F))
