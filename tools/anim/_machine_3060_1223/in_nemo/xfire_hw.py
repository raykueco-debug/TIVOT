"""happywan 交錯連射 → 去青底、對到 832x1104（與收進硬接兩段同一個身材位置）。全格不裁。"""
import sys,subprocess,os,json,numpy as np
from PIL import Image
f,S=sys.argv[1:]; O='out/enemy_atk/nemo_xfire_hw'; os.makedirs(O,exist_ok=True)
w,h=map(int,subprocess.check_output(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=width,height','-of','csv=p=0',f],text=True).strip().split(',')[:2])
v=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',f,'-f','rawvideo','-pix_fmt','rgb24','-']),np.uint8).reshape(-1,h,w,3); n=len(v); print(v.shape,'bg',v[0,5,5],v[-1,5,5])
k2=840/1425; vs=w/1152; F=[]; T=[]
for i,x in enumerate(v):
  a=x.astype(float); r,g,b=a[...,0],a[...,1],a[...,2]; m=np.minimum(g,b); al=1-np.clip((m-r-25)/70,0,1); ex=np.clip(m-r-6,0,None)
  rgb=np.dstack([r,g-ex,b-ex]); pm=np.dstack([rgb*al[...,None],al*255]).clip(0,255).astype('uint8')   # 預乘再縮，邊緣不帶底色
  s=k2/.92/vs; dx=119.1-105*k2/.92; dy=139.1-76*k2/.92
  im=Image.fromarray(pm,'RGBA').resize((round(w*s),round(h*s)),Image.LANCZOS); c=np.zeros((1104,832,4),'uint8'); ci=Image.fromarray(c,'RGBA'); ci.paste(im,(round(dx),round(dy)))
  c=np.array(ci).astype(float); A=c[...,3:]/255; c[...,:3]=np.where(A>0,c[...,:3]/np.maximum(A,1e-3),0); c=Image.fromarray(c.clip(0,255).astype('uint8'),'RGBA'); p=f'frame_{i:02d}.webp'; c.save(f'{O}/{p}',quality=94,exact=True); F.append(p)
  aa=np.array(c)[...,3]; up=aa[178:300]>120; T.append((int(up[:, :330].sum()),int(up[:,500:].sum())))
json.dump({'name':'nemo_xfire_hw','mode':'idle','fps':24,'frames':F,'duration_ms':n*1000/24},open(O+'/meta.json','w'),indent=1)
print('左高/右高',[('L' if l>q else 'R')+str(max(l,q)//100) for l,q in T])
C=15; o=Image.new('RGB',(C*125,-(-n//C)*200),(70,80,90))
for i,p in enumerate(F): im=Image.open(f'{O}/{p}').crop((130,120,730,1080)); im.thumbnail((125,200)); o.paste(im,(i%C*125,i//C*200),im)
o.save(S+'/hx.jpg',quality=92); Image.open(f'{O}/{F[0]}').convert('RGB').save(O+'/sheet.jpg')
