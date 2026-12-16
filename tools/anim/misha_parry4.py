"""米夏 劈落四組（12-17 A.L.：「腳不要動 動手就好 每一個都讓gpt出四宮格 做四組 不同角度方向 有上挑下劈 分左右」）：
GPT 四宮格（綠底）→ 去綠、校色 → 每格以雙腳＋頭對齊待機立繪 → chk（misha_parry4_*）＋ TIVOT resources/enemy/anim/man_misha_parry_<n>_v1/。"""
import io, contextlib, json, os, shutil
with contextlib.redirect_stdout(io.StringIO()): import misha_flash_prep as F
from PIL import Image; import numpy as np, cv2
T='C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/'; KO=.36; X0,Y0,X1,Y1=-560,-420,1600,1640   # 立繪座標的畫布
REF=Image.open(T+'man_misha.webp').convert('RGBA')
def lum(im): a=np.asarray(im).astype('float32'); return ((a[...,:3].mean(-1)*a[...,3]/255)+80*(1-a[...,3]/255)).astype('uint8')
rl=lum(REF); H={}; seq=[0,1,2,2,3]   # 蓄力→揮（模糊）→到底停一格→收
SETS=dict(DR='1b',DL='2',UR='3',UL='4')
for n,f in SETS.items():
    g=F.key(f'man_misha_parry4_{f}_green.png'); c=[g.crop((x,y,x+627,y+627)) for y in (0,627) for x in (0,627)]; out=[]
    for im in c: out.append((F.Z.P.tone(im),None))
    def meas(a,x0,x1):   # 頭頂、鞋底、鞋中心
        b=a[...,3]>128; t=np.where(b[:,x0:x1].sum(1)>=3)[0]; ys=np.where(b.any(1))[0]; f=ys.max(); r=np.where(b[f-round(len(a)*.02):f-2].any(0))[0]; return t.min(),f,(r.min()+r.max())/2
    ra=meas(np.asarray(REF)[:1530,450:],0,150); ra=(ra[0],ra[1],ra[2]+450); cx=round(np.median([meas(np.asarray(im),280,345)[2] for im,_ in out])); q=[meas(np.asarray(out[k][0]),285,340) for k in (1,3)]; h,f,fx=[float(np.mean(v)) for v in zip(*q)]
    fr=[]; s=(ra[1]-ra[0])/(f-h); tx=ra[2]-fx*s; ty=ra[1]-f*s; print(n,round(s,3),ra,[tuple(map(float,v)) for v in q])
    for im,b in out:
        a=np.asarray(im).astype('float32')/255; a=a.copy(); a[...,:3]*=a[...,3:]; kx=s*KO; m=np.float32([[kx,0,(tx-X0)*KO],[0,kx,(ty-Y0)*KO]]); q=cv2.warpAffine(a,m,(round((X1-X0)*KO),round((Y1-Y0)*KO)),flags=cv2.INTER_CUBIC,borderValue=(0,0,0,0)).clip(0,1); q[...,:3]=np.where(q[...,3:]>.004,q[...,:3]/np.maximum(q[...,3:],.004),0).clip(0,1); fr.append(Image.fromarray((q*255).round().astype('uint8')))
    H[n]=(fr,s,tx,ty); W,Hh=fr[0].size
    O=T+f'anim/man_misha_parry_{n.lower()}_v1/'; shutil.rmtree(O,ignore_errors=True); os.makedirs(O); D=f'out/enemy_atk/misha_parry4_{n}'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D); rects=[]
    for i,k in enumerate(seq):
        b=fr[k].getchannel('A').point(lambda v:255*(v>4)).getbbox(); rects.append([b[0],b[1],b[2]-b[0],b[3]-b[1]]); fr[k].crop(b).save(f'{O}frame_{i:02d}.webp',quality=90,method=6)
    json.dump({'canvas':[1024,1536],'box':[X0,Y0,X1-X0,Y1-Y0],'frames':len(seq),'fps':24,'loop':False,'px':[W,Hh],'rects':rects},open(O+'anim.json','w'))
    idle=Image.new('RGBA',(W,Hh)); r=REF.resize((round(1024*KO),round(1536*KO)),Image.LANCZOS); idle.alpha_composite(r,(round(-X0*KO),round(-Y0*KO)))
    for i,q in enumerate([idle]*4+[fr[k] for k in seq]+[idle]*4): q.save(f'{D}/frame_{i:03d}.webp',quality=92)
o=Image.new('RGB',(5*330,4*315),(70,74,88))
for j,n in enumerate(H):
    for i,q in enumerate([idle]+H[n][0]): z=q.resize((330,315),Image.LANCZOS); o.paste(z,(i*330,j*315),z)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/p4all.png')
tip=dict(DR=[(92,30),(180,400),(543,514)],DL=[(514,48),(400,420),(46,512)],UR=[(62,547),(380,420),(560,30)],UL=[(543,514),(180,400),(52,29)])
for n,(fr,s,tx,ty) in H.items(): print(n,[round(v) for p in tip[n] for v in (p[0]*s+tx,p[1]*s+ty)])
