"""夢魘米夏左右劈落（12-18）：照一般米夏 cut8s 的軟收剪法，第 3 格＝劈到底（用 KF 原圖）→ man_misha_ni_cutL_v1／cutR_v1"""
import glob; s=open('mishaNI_deliver7.py',encoding='utf-8').read(); exec(s[:s.index('import cv2')]); exec(s[s.index('def deliver'):s.index('# A v6')])
import cv2,numpy as np; from PIL import Image,ImageDraw
C={'L':('W1',[7,11,12,12,13,15,18,21,24,27]),'R':('W2',[7,10,12,12,16,17,19,20,23,27])}; o=Image.new('RGB',(2000,900),(72,40,80))
def clean(p,side,i):
    a=np.asarray(Image.open(p).convert('RGBA')).astype('float32').copy(); l=a[...,:3].mean(2); Y,X=np.mgrid[:a.shape[0],:a.shape[1]]
    if i>12:   # 收刀時留在半空的刀光碎屑
        n,lb,st,_=cv2.connectedComponentsWithStats((a[...,3]>8).astype('uint8')); big=1+st[1:,4].argmax(); a[...,3]=np.where((lb==big)|(lb==0),a[...,3],0)
        if side=='R' and i<15: a[...,3]=np.where((X>700)&(Y<190)&(l>170),0,a[...,3])
    m=(a[...,0]>a[...,1]*1.5)&(l<125)&(a[...,3]>30)&(Y>130)&(Y<430)&((X<330) if side=='L' else (X>480)); f=cv2.GaussianBlur(m.astype('float32'),(0,0),1.2)[...,None]; a[...,:3]=a[...,:3]*(1-f)+np.stack([l*1.14,l*.97,l*.9],2)*f
    return Image.fromarray(a.clip(0,255).astype('uint8'))
for r,(side,(kf,K)) in enumerate(C.items()):
    D=f'out/_cut{side}'; os.makedirs(D,exist_ok=True); F=[]; seq=[]
    for k in K:
        q=f'{D}/{k:02d}.png'
        if q not in F: (Image.open(f'in_mishaNI/{kf}_a.png') if k==12 else clean(f'out/enemy_atk/misha_ni_cut{side}/frame_{k:03d}.webp',side,k)).save(q); F.append(q)
        seq.append(F.index(q))
    deliver(F,seq,f'man_misha_ni_cut{side}_v1',0,0,[W,H],False)
    for n,q in enumerate(F): z=Image.open(q).convert('RGBA').resize((210,226)); o.paste(z,(n*220,r*440),z)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/kf.png')
