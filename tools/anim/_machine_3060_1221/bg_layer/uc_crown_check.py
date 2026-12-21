"""六格自檢：接縫、動量、靜區位移、樣張。用法：uc_crown_check.py <格> <輸出png>"""
import sys,cv2,numpy as np
k,o=sys.argv[1:3];c=cv2.VideoCapture(f'out/uc_crown_{k}_base_sepfg/loop.mp4');F=[]
while 1:
    r,f=c.read()
    if not r:break
    F.append(f)
n=len(F);m=cv2.imread(f'notes/uc_crown__{k}__base/green.png',0)
d=[np.abs(F[i].astype(int)-F[(i+1)%n]).mean(2)[m>200].mean() for i in range(n)]
print(k,'格數',n,'每步中位',round(float(np.median(d)),2),'最大',[(int(i),round(float(d[i]),2)) for i in np.argsort(d)[-4:]],'接縫',round(float(d[-1]),2))
print('離首格差',[round(float(np.abs(F[i].astype(int)-F[0]).mean(2)[m>200].mean()),1) for i in range(0,n,6)],'靜區',round(float(max(np.abs(f.astype(int)-F[0]).mean(2)[m<3].mean() for f in F[::6])),2))
t=[cv2.resize(F[int(n*q)],(768,512)) for q in(0,.25,.5,.75)]
s=np.max([np.abs(f.astype(int)-F[0]).mean(2) for f in F[::4]],0);h=cv2.applyColorMap(np.clip(s*4,0,255).astype(np.uint8),cv2.COLORMAP_JET)
cv2.imwrite(o,np.vstack([np.hstack(t[:2]),np.hstack(t[2:]),np.hstack([cv2.resize(h,(768,512)),cv2.resize(F[n//2][0:512,0:768],(768,512))])]))
