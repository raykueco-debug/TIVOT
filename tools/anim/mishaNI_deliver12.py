"""夢魘米夏新畫風待機 v5（12-18）：A.L. 剪 misha_ni_nI_cut、修過嘴的 _fix；法環／眼光的位置寫進 anim.json 的 `aura`（設計稿座標，niaura.js 讀）"""
import json,glob,os,shutil,cv2,numpy as np; from PIL import Image
s=open('mishaNI_deliver7.py',encoding='utf-8').read(); exec(s[:s.index('import cv2')]); exec(s[s.index('def deliver'):s.index('# A v6')])
F=sorted(glob.glob('out/enemy_atk/misha_ni_nI_fix/*.webp')); nm='man_misha_ni_idle_v5'; deliver(F,list(range(len(F))),nm,0,0,[W,H],True)
A=[np.asarray(Image.open(f).convert('RGBA')).astype('float32') for f in F]; g=lambda a:cv2.GaussianBlur(cv2.cvtColor((a[...,:3]*a[...,3:]/255).astype('uint8'),cv2.COLOR_RGB2GRAY),(0,0),.7)
# 頭（眼＋鼻）逐格位移
S4=4; x0,y0,x1,y1=400,162,443,180; T=cv2.resize(g(A[0]),None,fx=S4,fy=S4,interpolation=cv2.INTER_CUBIC)[y0*S4:y1*S4,x0*S4:x1*S4]; hd=[]
for a in A:
    G_=cv2.resize(g(a),None,fx=S4,fy=S4,interpolation=cv2.INTER_CUBIC); P=10*S4; m=cv2.matchTemplate(G_[y0*S4-P:y1*S4+P,x0*S4-P:x1*S4+P],T,cv2.TM_CCOEFF_NORMED); _,v,_,(dx,dy)=cv2.minMaxLoc(m); hd.append([(dx-P)/S4,(dy-P)/S4])
hd=np.array(hd); n=len(hd); hd=np.stack([np.convolve(np.r_[hd[-2:,k],hd[:,k],hd[:2,k]],[.1,.2,.4,.2,.1],'same')[2:2+n] for k in (0,1)],1); print('頭位移',hd.min(0).round(1),hd.max(0).round(1))
# 窗 → 舊片框（-16.6,392.5,845,845 立繪座標，960 px）
z=960/845/S; off=((X/S+0)*0); conv=lambda x,y:(((x-X)/S+16.6)/845*960, ((y-Y)/S-392.5)/845*960)
Q=1.336; OX0=137.9-110*Q; OY0=246.9-130*Q; des=lambda x,y:[round(OX0+conv(x,y)[0]*Q,1),round(OY0+conv(x,y)[1]*Q,1)]
e=[des(406.8,173.2),des(428,168.5)]; mid=[(e[0][k]+e[1][k])/2 for k in (0,1)]; at=[round(mid[0]-876,1),round(mid[1]-336.5,1)]; print('眼',e,'位移',at)
f=f'{G}anim/{nm}/anim.json'; j=json.load(open(f)); j.update(fx='niAura',head=[[round(float(a*z),2),round(float(b*z),2),0] for a,b in hd],aura={'frame':[-16.6,392.5,845,845],'at':at,'ro':-11,'eyes':e,'eyeRo':-.2}); json.dump(j,open(f,'w'))
