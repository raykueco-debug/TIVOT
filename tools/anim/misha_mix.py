"""米夏劈斬成品試接：海螺出刀（misha_parry_hailuo8_v1）＋Wan 收刀（mishaP_<k>_ret）。
共用畫布＝parry_long 的 (15,14,2265,2264) 以 960/1800 縮 → 1200×1200；海螺 768→1200，Wan 960×997 貼在 (173,171)。
收刀段以頭的位置差做位移、線性歸零（頭尾兩端都對得上）；每格明度色偏對齊待機。24fps。"""
import numpy as np, cv2, os, shutil
from PIL import Image
r=lambda a,b:list(range(a,b+1)); UP=r(24,31)
C={'1_A2':(r(24,42),'A2',1),'2_A1':(UP+r(222,227),None,r(24,31)[::-1]),'3_B2wide':(r(24,30)+r(90,101),'B2',3),'4_B4':([24,25]+r(102,110),'B4',1),
   '5_A3':(UP+r(126,138),'A3',1),'6_B2':(r(24,29)+r(150,161),'B2',1),'7_B1':(r(24,26)+r(165,173),'B1',1),'8_B3':(UP+r(190,202),'B3',1),'9_A4':(UP+r(237,245),'A4',1)}
def hl(i): return np.asarray(Image.open(f'out/enemy_atk/misha_parry_hailuo8_v1/frame_{i:03d}.webp').convert('RGBA').resize((1200,1200),Image.LANCZOS))
def wan(k,i):
    c=Image.new('RGBA',(1200,1200)); c.paste(Image.open(f'out/enemy_atk/mishaP_{k}_ret/frame_{i:02d}.webp').convert('RGBA'),(173,171)); return np.asarray(c)
L=lambda a:cv2.cvtColor((a[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB)
T=hl(22); box=(slice(318,420),slice(580,690)); tg=cv2.cvtColor(T[...,:3],cv2.COLOR_RGB2GRAY)[box]   # 臉＋髮模板
def head(a):
    g=cv2.cvtColor(np.where(a[...,3:]>128,a[...,:3],0).astype('uint8'),cv2.COLOR_RGB2GRAY)[270:470,520:760]
    m=cv2.matchTemplate(g,tg,cv2.TM_CCOEFF_NORMED); _,v,_,p=cv2.minMaxLoc(m); return p[0]+520-580,p[1]+270-318,v
def sh(a,dx,dy): return cv2.warpAffine(a,np.float32([[1,0,dx],[0,1,dy]]),(1200,1200),flags=cv2.INTER_LINEAR)
def stat(a):
    l=L(a); z=(slice(440,620),slice(570,700)); m=a[z][...,3]>220; return np.array([np.median(l[z][...,c][m]) for c in range(3)])
def put(a,d):
    a=a.copy(); l=L(a)+np.clip(d,-6,6); a[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); a[...,:3][a[...,3]==0]=0; return Image.fromarray(a)
if __name__=='__main__':
    print('海螺待機頭',head(T)[:2],'Wan 待機頭',head(wan('A2',16)),'色',stat(T).round(1),stat(wan('A2',16)).round(1))
    for n,(h,k,s) in C.items():
        F=[hl(i) for i in h]; e=head(F[-1])
        if k: W=[wan(k,i) for i in range(s,17)]; b=head(W[0]); print(n,len(F),'+',len(W),'末格頭',e,'Wan 首格頭',b,'色差',(stat(W[0])-stat(F[-1])).round(1))
