"""新待機修嘴（12-18 A.L.：嘴不要張開）：27～35 那段的嘴換成同一支片早 24 格（同一個擺動相位、閉嘴）的嘴；6、7 格眼下的紅褐線補掉。→ out/enemy_atk/misha_ni_body_I_fix（48 格）"""
import json,glob,os,shutil,cv2,numpy as np
from PIL import Image
F=sorted(glob.glob('out/enemy_atk/misha_ni_body_I/*.webp')); V=[np.asarray(Image.open(f).convert('RGBA')).astype('float32') for f in F]; O=[a.copy() for a in V]
g=lambda a:cv2.cvtColor(a[...,:3].clip(0,255).astype('uint8'),cv2.COLOR_RGB2GRAY).astype('float32')
def mk(cx,cy,rx,ry,b): m=np.zeros((960,960),'float32'); cv2.ellipse(m,(cx,cy),(rx,ry),12,0,360,1,-1); return cv2.GaussianBlur(m,(0,0),b)[...,None]
B=(636,196,690,232)   # 下半臉
M=mk(657,214,14,8,1.6); ring=(mk(657,214,20,13,.5)[...,0]>.5)&(mk(657,214,15,9,.5)[...,0]<.1)
for i in range(25,38):
    j=i-24; x0,y0,x1,y1=B; t=g(V[j])[y0+3:y1-3,x0+3:x1-3]; m=cv2.matchTemplate(g(V[i])[y0:y1,x0:x1],t,cv2.TM_CCOEFF_NORMED); _,v,_,(x,y)=cv2.minMaxLoc(m); s=cv2.warpAffine(V[j],np.float32([[1,0,x-3],[0,1,y-3]]),(960,960)); ok=ring&(s[...,:3].mean(2)>170)&(V[i][...,:3].mean(2)>170); d=(V[i][ok]-s[ok]).mean(0)
    O[i][...,:3]=V[i][...,:3]*(1-M)+(s[...,:3]+d[:3])*M; print(i,j,x-3,y-3,round(float(v),2),d[:3].round(1))
for i in [5,6,7,8,9,27,28,29,30,31,32]:   # 眼下那條紅褐細線（只動眼睛下緣以下的窄條，眼睛不碰）
    R=O[i][201:217,670:682]; r=R[...,:3]; m=((r[...,0]>r[...,1]+38)&(r.mean(2)<185)).astype('uint8'); m=cv2.dilate(m,np.ones((2,3),'uint8')); R[...,:3]=cv2.inpaint(r.clip(0,255).astype('uint8'),m,2,cv2.INPAINT_TELEA)
D='out/enemy_atk/misha_ni_body_I_fix'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D); [Image.fromarray(a.clip(0,255).round().astype('uint8')).save(f'{D}/frame_{i:03d}.webp',quality=94,method=4) for i,a in enumerate(O)]
K=[3,5,6,7,8,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38]; o=Image.new('RGB',(7*270,3*270),(70,40,80))
for n,k in enumerate(K): q=Image.fromarray(O[k].clip(0,255).astype('uint8')).crop((625,160,702,237)).resize((270,270),3); o.paste(q,(n%7*270,n//7*270),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/face.png')
