"""米夏 攻擊（左右閃刺擊）交件：misha_flash_chk2 的片段 → 斜閃＋最後刺出逐格放大（A.L. 12-17）→ TIVOT resources/enemy/anim/man_misha_stab_v1/（逐格裁邊 rects）。同時放一份到 chk（misha_stab_v1）。"""
import io, contextlib, json, os, shutil, sys
with contextlib.redirect_stdout(io.StringIO()): import misha_flash_chk2 as C
from PIL import Image; import numpy as np, cv2
W,H=1344,832; K=500/1514; O='C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/anim/man_misha_stab_v2/'; X0,X1=256,1088
DY=lambda k:max(0,(k-1)*95)   # 放大越多越往下壓（A.L. 12-17「接近位移再多一點 再往下移一點」）
def zoom(im,k,px=700,py=240):
    a=np.asarray(im).astype('float32')/255; a=a.copy(); a[...,:3]*=a[...,3:]; b=cv2.warpAffine(a,np.float32([[k,0,px*(1-k)],[0,k,py*(1-k)+DY(k)]]),(W,H),flags=cv2.INTER_CUBIC if k>1 else cv2.INTER_AREA,borderValue=(0,0,0,0)).clip(0,1); b[...,:3]=np.where(b[...,3:]>.002,b[...,:3]/np.maximum(b[...,3:],.002),0).clip(0,1); return Image.fromarray((b*255).round().astype('uint8'))
g,S1,S2,S3,S4,S5,S6=C.g,C.S1,C.S2,C.S3,C.S4,C.S5,C.S6
pre=[S1[3],S1[5],S1[7],g['M0'],S2[1],S2[5],g['M1'],g['M1b'],S3[1],S3[5],g['M2'],g['M2b'],S4[1],S4[5],g['M3']]
push=[(S5[2],.74),(S5[3],1.0),(S5[5],1.38),(S5[8],1.76)]                    # 逐格放大，最後一格＝刺中
hold=[(S6[i],1.86+.020*n) for n,i in enumerate((1,2,4,6,8,10,12,14))]       # 停住：慢慢再逼近一點，披風照飄
R1,R2,R3=C.seg('S','J'),C.seg('J','K'),C.seg('K','A')                       # R：後跳歸位（GPT 騰空／落地兩格 → Wan 三段；A.L.「再生一個後跳歸位的過度帧 wan生r」）
last=hold[-1][1]; full=pre+[zoom(*x) for x in push+hold]+[zoom(x,last+(1-last)*i/12) for i,x in enumerate(R1)]+R2[1:]+R3[1:]
E=json.load(open('out/export/misha_stab_R_cut/export.json')); assert not any(E['xf'])   # A.L. 剪的 R（misha_stab_R 第 0 格＝full 第 26 格）
back=[full[26+k] for k,h in zip(E['kept_index'],E['holds']) for _ in range(h)]
F=pre+[zoom(*x) for x in push+hold]+back; HIT=len(pre)+len(push)-1
shutil.rmtree(O,ignore_errors=True); os.makedirs(O); D='out/enemy_atk/misha_stab_v2'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D); rects=[]
for i,f in enumerate(F):
    f=f.crop((X0,0,X1,H)); b=f.getchannel('A').point(lambda v:255*(v>4)).getbbox(); rects.append([b[0],b[1],b[2]-b[0],b[3]-b[1]]); f.crop(b).save(f'{O}frame_{i:02d}.webp',quality=88,method=6); f.crop((60,26,772,796)).save(f'{D}/frame_{i:03d}.webp',quality=92)
box=[round(512+(X0-672)/K,1),round(1523+(0-650)/K,1),round((X1-X0)/K,1),round(H/K,1)]
json.dump({'canvas':[1024,1536],'box':box,'frames':len(F),'fps':24,'loop':False,'px':[X1-X0,H],'rects':rects},open(O+'anim.json','w')); mb=sum(r[2]*r[3]*4 for r in rects)/1e6
print('格',len(F),'打到',HIT,'解碼MB',round(mb,1),'檔KB',sum(os.path.getsize(O+x) for x in os.listdir(O))//1024)
bg=Image.open('C:/Users/Ray Ku/Desktop/TIVOT/resources/background/undercity/uc_altar_platform_glow.webp').convert('RGB').resize((1155,770)).crop((221,0,933,770))
t=Image.new('RGB',(2848,1540))
for n,v in enumerate(('v1','v2')):
    for m,j in enumerate((HIT-1,HIT,HIT+4,HIT+10)): q=Image.open(f'out/enemy_atk/misha_stab_{v}/frame_{j:03d}.webp').convert('RGBA'); c=bg.copy(); c.paste(q,(0,0),q); t.paste(c,(m*712,n*770))
t.resize((1424,770)).save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/stab.png')
o=Image.new('RGB',(10*178,-(-len(F)//10)*193),(70,74,88))
for j in range(len(F)): q=Image.open(f'{D}/frame_{j:03d}.webp').convert('RGBA').resize((178,192),Image.LANCZOS); o.paste(q,(j%10*178,j//10*193),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f.png')
