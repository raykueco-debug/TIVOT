"""Wan 米夏每刀：待機→劈完（9 格）＋劈完→待機（17 格，去掉重複的接點格）→ out/enemy_atk/misha_wan_<k>，_rev＝倒放。校色同 misha_parry_chk。"""
import sys; sys.argv=sys.argv[:1]+['-']
import misha_parry_chk as c, numpy as np, cv2, glob, os, shutil
from PIL import Image
ref=c.stat(c.src,c.L(c.src)); o=Image.new('RGB',(13*150,8*160),(60,110,90))
for y,k in enumerate(c.NAME):
    f=sorted(glob.glob(f'out/enemy_atk/mishaP_idle_out{k}/frame_*.webp'))+sorted(glob.glob(f'out/enemy_atk/mishaP_{k}_ret/frame_*.webp'))[1:]
    F=f'out/enemy_atk/misha_wan_{k}'; R=F+'_rev'; v=[]
    for D in (F,R): shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
    for i,x in enumerate(f):
        a=np.asarray(Image.open(x).convert('RGBA')).copy(); l=c.L(a); s=c.stat(a,l); v.append(s[0]); l+=np.nan_to_num(np.clip(ref-s,-7,7))
        a[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); a[...,:3][a[...,3]==0]=0
        im=Image.fromarray(a); im.save(f'{F}/frame_{i:02d}.webp',quality=93,method=4); shutil.copy(f'{F}/frame_{i:02d}.webp',f'{R}/frame_{len(f)-1-i:02d}.webp')
        if i%2==0: im.thumbnail((170,160)); o.paste(im,(i//2*150-8,y*160),im)
    print(k,len(f),'格 明度',round(min(v),1),round(max(v),1)); c.check(F)
o.save(r'C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f.png')
