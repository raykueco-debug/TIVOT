"""左閃後製（12-18）：殘影段去彩（對 A.L. 給的殘影圖的灰度）、紅眼拉絲由程式畫（眼睛位置逐格內插、拖尾跟著走）→ misha_ni_dashL"""
import glob,os,shutil,numpy as np,cv2; from PIL import Image
D='out/enemy_atk/misha_ni_dashL/'; S='out/_dashraw/'
if not os.path.exists(S): shutil.copytree(D,S)
F=[np.asarray(Image.open(f).convert('RGBA')).astype('float32') for f in sorted(glob.glob(S+'*.webp'))]
EY={9:(372,352),10:(388,393),11:(374,414),12:(384,436),15:(366,436),16:(338,432),18:(286,418),20:(204,398),22:(150,372),24:(106,359),25:(62,354),26:(18,352),28:(-60,350),30:(-110,350),33:(-230,350),36:(-420,350)}
k=sorted(EY); ex=lambda i:np.interp(i,k,[EY[q][0] for q in k]); ey=lambda i:np.interp(i,k,[EY[q][1] for q in k])
LN=lambda i:np.interp(i,[9,13,16,20,24,36],[0,170,260,360,430,470]); OP=lambda i:np.interp(i,[9,12,30,36],[0,1,1,.35]); out=[]
for i,a in enumerate(F):
    a=a.copy(); t=np.clip((i-19)/5,0,1)
    if t>0: l=a[...,:3].mean(2,keepdims=True); tint=np.float32([1.0,.985,1.02]); a[...,:3]=a[...,:3]*(1-.82*t)+l*tint*.82*t
    if OP(i)>0:
        Z=3; H,W=a.shape[:2]; co=np.zeros((H,W),'float32'); gl=co.copy()
        for dx,dy,s in ([(0,0,1),(-14,9,.65)] if i<22 else [(0,0,1.15)]):
            n=240; x0,y0=ex(i)+dx,ey(i)+dy; pts=[]
            for j in range(n): f=j/(n-1); pts.append((x0+LN(i)*s*f,y0-LN(i)*.055*f+3*np.sin(f*6+i*.9)*f,f))
            for x,y,f in pts:
                r=max(.35,2.5*s*(1-f)**1.15); cv2.circle(co,(int(x*16),int(y*16)),int(r*16),float((1-f)**.7),-1,cv2.LINE_AA,4) if x>-20 else 0
                if x>-20: cv2.circle(gl,(int(x),int(y)),int(r*3)+1,float((1-f)*.5),-1)
        g=cv2.GaussianBlur(gl,(0,0),5); c=cv2.GaussianBlur(co,(0,0),.8); al=(np.clip(np.maximum(c,g*.8),0,1)*OP(i))[...,None]; hot=np.clip((c-.5)*1.5,0,1)[...,None]; col=np.float32([255,24,28])*(1-hot)+np.float32([255,200,185])*hot
        oa=al+a[...,3:]/255*(1-al); a=np.dstack([np.where(oa>.004,(col*al+a[...,:3]*a[...,3:]/255*(1-al))/np.maximum(oa,.004),0),oa*255])
    out.append(Image.fromarray(a.clip(0,255).round().astype('uint8')))
out.append(Image.new('RGBA',out[0].size,(0,0,0,0)))
shutil.rmtree(D); os.makedirs(D)
for i,x in enumerate(out): x.save(f'{D}frame_{i:03d}.webp',quality=94)
o=Image.new('RGB',(1800,1292),(72,40,80))
for n,i in enumerate((9,11,13,16,18,20,22,24,26,28,32,36)): q=out[i].crop((0,250,832,850)).resize((450,324)); o.paste(q,(n%4*450,n//4*430),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/kf.png'); print(len(out))
