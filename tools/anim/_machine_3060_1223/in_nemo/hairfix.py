# 左閃 cut 第 22～24 格髮色：只壓頭髮裡偏紅／偏橘的 a、b 到第 20 格銀髮的色相，明度與綠髮尾不動
from PIL import Image,ImageDraw,ImageFilter
import numpy as np,cv2
D='out/export/nemo_hw_L_v2_cut/';B='in_nemo/_L_hairbak/'
lab=lambda a:cv2.cvtColor((np.asarray(a)[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB)
r=lab(Image.open(D+'frame_20.webp').convert('RGBA').crop((145,490,245,560))).reshape(-1,3);r=r[r[:,0]>55];ta,tb=np.median(r[:,1]),np.median(r[:,2]);print('銀髮 ab',ta,tb)
F={22:((111,333),[(183,238),(200,228),(225,235),(240,200),(262,215),(300,185),(325,165),(335,200),(350,180),(365,215),(360,260),(330,310),(260,325),(225,300),(200,275)],295),
   23:((124,273),[(190,235),(215,225),(235,245),(255,205),(290,185),(318,200),(335,185),(345,215),(330,260),(320,300),(270,325),(215,300)],292),
   24:((142,217),[(190,215),(205,200),(230,225),(250,180),(300,165),(320,180),(335,165),(355,195),(335,245),(300,300),(240,295),(205,265)],288)}
o=Image.new('RGB',(1500,1000),(80,80,90))
for k,(i,((x,y),face,lim)) in enumerate(F.items()):
    im=Image.open(f'{B}frame_{i:02d}.webp').convert('RGBA');A=np.asarray(im).copy()
    M=Image.new('L',im.size,0);d=ImageDraw.Draw(M);s=240/500
    d.rectangle((x,y-12,x+240,y+lim*s),fill=255);d.polygon([(x+a*s,y+b*s) for a,b in face],fill=0)
    d.rectangle((x+390*s,y+230*s,x+240,y+240),fill=0)
    m=np.asarray(M.filter(ImageFilter.GaussianBlur(2.5)),float)/255*0.92
    L=lab(im);N=L.copy()
    for c,t in((1,ta),(2,tb)): N[...,c]=np.where(L[...,c]>t,t+(L[...,c]-t)*.12,L[...,c])
    L=L+(N-L)*m[...,None].astype('float32')
    A[...,:3]=(cv2.cvtColor(L.astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255).round();n=Image.fromarray(A);n.save(f'{D}frame_{i:02d}.webp','WEBP',quality=95)
    for r_,q in enumerate((im,n)):
        t=q.crop((x,y,x+240,y+240)).resize((500,500),3);o.paste(t,(k*500,r_*500),t)
o.save(r'C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/x.png')
