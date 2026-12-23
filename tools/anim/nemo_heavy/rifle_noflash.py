"""側閃腰射剪好版：第 18 格的火光換回第 17 格的槍管、第 19 格兩粒火星拿掉（槍火由程式加）。原檔不動，輸出 _nf。"""
import glob,os,shutil,cv2,numpy as np
from PIL import Image
s='out/export/nemo_heavy_rifle_hw2_cut'; o=s+'_nf'; shutil.copytree(s,o,dirs_exist_ok=True)
L=lambda i:np.array(Image.open(f'{s}/frame_{i:02d}.webp').convert('RGBA')).astype(float)
a,b=L(17),L(18); H,W=a.shape[:2]; X,Y=np.meshgrid(np.arange(W),np.arange(H))
m=np.clip((X-690)/30,0,1)*((Y>420)&(Y<800))
P=lambda x:np.dstack([x[...,:3]*x[...,3:]/255,x[...,3]])
c=P(b)*(1-m[...,None])+P(a)*m[...,None]; q=c[...,3:]/255; c[...,:3]=np.where(q>0,c[...,:3]/np.maximum(q,1e-3),0)
Image.fromarray(c.clip(0,255).round().astype('uint8')).save(o+'/frame_18.webp',quality=95)
d=L(19); n,l,st,_=cv2.connectedComponentsWithStats((d[...,3]>130).astype('uint8')); k=1+st[1:,4].argmax(); d[cv2.dilate((l==k).astype('uint8'),np.ones((5,5)))==0]=0
w=((X>800)&(Y>545)&(d[...,0]>120)&(d[...,0]>d[...,2]+25)).astype('uint8'); d[(cv2.dilate(w,np.ones((9,9)))>0)&(X>808)]=0; Image.fromarray(d.astype('uint8')).save(o+'/frame_19.webp',quality=95)
t=Image.new('RGB',(2070,920),(70,80,90))
for j,i in enumerate((18,19,25)):
  im=Image.open(f'{o}/frame_{i:02d}.webp'); im.thumbnail((690,920)); t.paste(im,(j*690,0),im)
t.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/s.jpg')
