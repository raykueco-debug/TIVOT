"""海螺八刀連續片 → 每刀一支「待機出刀」：起手用片頭真格（待機→提刀），接到各刀刀位相同的那一格。_rev＝倒放（劈完→待機）。"""
from PIL import Image
import numpy as np, os, shutil, sys
S='out/enemy_atk/misha_parry_hailuo8_v1/frame_%03d.webp'
r=lambda a,b:list(range(a,b+1)); UP=r(22,31)
C={'1_A2':(r(22,47),[]),'2_A1':(UP,r(222,236)),'3_B2wide':(r(22,30),r(90,101)),'4_B4':(r(22,25),r(102,119)),'5_A3':(UP,r(126,146)),
   '6_B2':(r(22,29),r(150,164)),'7_B1':(r(22,26),r(165,187)),'8_B3':(UP,r(190,214)),'9_A4':(UP,r(237,249))}
def pos(i):
    a=np.asarray(Image.open(S%i).convert('RGBA')).astype(int); v=a[...,3]>200; mx=a[...,:3].max(2); mn=a[...,:3].min(2)
    h=v&(mn>165)&(mx-mn<40); h[:190]=0; h[255:]=0; h[:,:300]=0; h[:,470:]=0   # 銀髮
    b=v&(mx<90); b[:600]=0                                                     # 靴
    f=lambda m:[c.mean() for c in np.nonzero(m)]; return np.array(f(h)+f(b)+[np.nonzero(b)[0].max()])
if __name__=='__main__':
    for n,(a,b) in C.items():
        if b:
            p,q=pos(a[-1]),pos(b[0]); print(n,a[-1],'→',b[0],'頭差',(q-p)[:2].round(1),'靴差',(q-p)[2:].round(1))
        for suf,seq in (('',a+b),('_rev',(a+b)[::-1])):
            D=f'out/enemy_atk/misha_cut_{n}{suf}'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
            for k,i in enumerate(seq): shutil.copy(S%i,f'{D}/frame_{k:02d}.webp')
