"""happywan 藍底片 → 去藍底，全格不裁，身材縮到與 nemo_heavy 待機同大。heavy_hw.py <mp4> <段名> <縮圖輸出>"""
import sys,subprocess,os,json,numpy as np
from PIL import Image
f,N,S=sys.argv[1:]; O='out/enemy_atk/'+N; os.makedirs(O,exist_ok=True)
w,h=map(int,subprocess.check_output(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=width,height','-of','csv=p=0',f],text=True).strip().split(',')[:2])
v=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',f,'-f','rawvideo','-pix_fmt','rgb24','-']),np.uint8).reshape(-1,h,w,3); n=len(v); print(v.shape)
ref=Image.open('out/enemy_atk/nemo_heavy_I_v2_c/frame_00.webp').getbbox(); F=[]; k=None
for i,x in enumerate(v):
  a=x.astype(float); B=np.median(np.concatenate([a[:20].reshape(-1,3),a[:, :10].reshape(-1,3),a[:,-10:].reshape(-1,3)]),0); D=B[2]-max(B[0],B[1])
  d=a[...,2]-a[...,:2].max(-1); al=1-np.clip((d-22)/(D*.9-22),0,1); al=np.where(al<.04,0,al); A=al[...,None]
  c=np.where(A>0,(a-(1-A)*B)/np.maximum(A,.05),0).clip(0,255); c[...,2]=np.minimum(c[...,2],c[...,:2].max(-1)+12)
  pm=Image.fromarray(np.dstack([c*A,al*255]).clip(0,255).astype('uint8'),'RGBA')
  if k is None: bb=pm.getchannel('A').point(lambda p:255*(p>60)).getbbox(); k=(ref[3]-ref[1])/(bb[3]-bb[1]); print('B',B,'bbox',bb,'ref',ref,'k',k)
  y=np.array(pm.resize((round(w*k),round(h*k)),1).resize((832,832),Image.LANCZOS)).astype(float); q=y[...,3:]/255; y[...,:3]=np.where(q>0,y[...,:3]/np.maximum(q,1e-3),0)  # 12-25 A.L.：chk 播 1383 會卡，一律出 832
  p=f'frame_{i:02d}.webp'; Image.fromarray(y.clip(0,255).astype('uint8'),'RGBA').save(f'{O}/{p}',quality=94,exact=True); F.append(p)
json.dump({'name':N,'mode':'idle','fps':24,'frames':F,'duration_ms':n*1000/24},open(O+'/meta.json','w'),indent=1)
C=12; idx=range(0,n,2); W0,H0=Image.open(f'{O}/{F[0]}').size; tw=230; th=round(tw*H0/W0); o=Image.new('RGB',(C*tw,-(-len(idx)//C)*th),(70,80,90))
for j,i in enumerate(idx): im=Image.open(f'{O}/{F[i]}').resize((tw,th)); o.paste(im,(j%C*tw,j//C*th),im)
o.save(S,quality=92); Image.open(f'{O}/{F[0]}').convert('RGB').save(O+'/sheet.jpg')
