"""夢魘米夏待機 v4（純人物，法環氣浪由 modules/niaura.js 畫；12-18）：A.L. 剪 misha_ni_body_I_cut，格取修過嘴的 _fix。對位＝跟舊待機（J0）特徵點配準。anim.json 多 `head`（每拍頭的 dx,dy,角度；px 座標）與 `fx:'niAura'`。"""
import json,glob,os,shutil,cv2,numpy as np
from PIL import Image
G='C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/'; S=581.3/(1172-520); X=437-519*S; Y=725.2-1172*S
def gray(f): a=np.asarray(Image.open(f).convert('RGBA')).astype('float32'); return cv2.cvtColor((a[...,:3]*a[...,3:]/255).astype('uint8'),cv2.COLOR_RGB2GRAY)
a,b=gray('in_mishaNI/K0_a.png'),gray('in_mishaNI/J0_a.png'); d=cv2.SIFT_create(6000); ka,da=d.detectAndCompute(a,None); kb,db=d.detectAndCompute(b,None)
m=[p for p,q in cv2.BFMatcher().knnMatch(da,db,k=2) if p.distance<.75*q.distance]; P=np.float32([ka[p.queryIdx].pt for p in m]); Q=np.float32([kb[p.trainIdx].pt for p in m]); M,inl=cv2.estimateAffinePartial2D(P,Q,ransacReprojThreshold=4); inl=inl[:,0]>0
k=float(np.hypot(M[0,0],M[1,0])); print('配對',len(m),'內點',inl.sum(),'縮放',round(k,4),'轉角',round(float(np.degrees(np.arctan2(M[1,0],M[0,0]))),2))
# 不轉：固定縮放，平移取內點中位數（腳那半優先）
sel=inl&(P[:,1]>640) if (inl&(P[:,1]>640)).sum()>8 else inl; T=np.median(Q[sel]-k*P[sel],0); print('腳部點',sel.sum(),'殘差中位',np.abs(Q[sel]-k*P[sel]-T).mean(0).round(1),'頭殘差',np.median((Q-k*P-T)[inl&(P[:,1]<260)],0).round(1))
box=[round(float(T[0]-X)/S,1),round(float(T[1]-Y)/S,1),round(960*k/S,1),round(960*k/S,1)]
E=json.load(open('out/export/misha_ni_body_I_cut/export.json')); H=json.load(open('out/ni_aura_demo/head.json'))['head']; F=[f'out/enemy_atk/misha_ni_body_I_fix/frame_{i:03d}.webp' for i in E['kept_index']]
O=G+'anim/man_misha_ni_idle_v4/'; shutil.rmtree(O,ignore_errors=True); os.makedirs(O); rc=[]
for n,f in enumerate(F): q=Image.open(f).convert('RGBA'); bb=q.getchannel('A').point(lambda v:255*(v>4)).getbbox(); rc.append([bb[0],bb[1],bb[2]-bb[0],bb[3]-bb[1]]); q.crop(bb).save(f'{O}frame_{n:02d}.webp',quality=88,method=4)
hs=[h for h,c in zip([H[i] for i in E['kept_index']],E['holds']) for _ in range(c)]; seq=[n for n,c in enumerate(E['holds']) for _ in range(c)]
json.dump({'canvas':[1024,1536],'box':box,'frames':len(rc),'fps':E['fps'],'loop':True,'px':[960,960],'rects':rc,'seq':seq,'fx':'niAura','head':hs},open(O+'anim.json','w')); print(box,len(rc),sum(os.path.getsize(O+x) for x in os.listdir(O))//1024,'KB')
c=Image.new('RGBA',(1024,1536)); w=round(box[2]); q=Image.open('in_mishaNI/K0_a.png').resize((w,w),Image.LANCZOS); c.paste(q,(round(box[0]),round(box[1]))); c.save(G+'man_misha_ni_body.webp',quality=92,method=5)
o=Image.new('RGB',(1360,1020),(70,40,80)); s=Image.open(G+'man_misha_ni_aura.webp').convert('RGBA').resize((680,1020)); o.paste(s,(0,0),s); s=c.resize((680,1020)); o.paste(s,(680,0),s); o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/al.png')
