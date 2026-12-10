"""長條收尾成環（-3424）：長條的最後 ov 寬是 GPT 重畫的「開頭 ov 寬」。
在那 ov 寬裡沿最小誤差路徑一刀切：切線左邊用尾巴的版本（寫回長條開頭），然後把尾巴那 ov 寬砍掉。
⚠ 硬切、不是交叉淡化。用法：strip_close.py <長條.png> <ov> <輸出.png>"""
import sys, numpy as np
from PIL import Image
S = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32); ov = int(sys.argv[2])
H, W = S.shape[:2]
T = S[:, W-ov:]; Hd = S[:, :ov]
# 對齊：尾巴對開頭的位移
best=None
for dy in range(-10,11):
    for dx in range(-10,11):
        t=np.roll(np.roll(T,dy,0),dx,1); e=np.abs(t[30:-30,30:-30]-Hd[30:-30,30:-30]).mean()
        if best is None or e<best[0]: best=(e,dx,dy)
e,dx,dy=best; T=np.roll(np.roll(T,dy,0),dx,1); print(f'收尾對齊 dx={dx} dy={dy} 平均差={e:.1f}')
a,b=int(ov*0.25),int(ov*0.75); E=((T-Hd)**2).sum(2)[:,a:b]; C=E.copy(); w=b-a
for y in range(1,H):
    p=C[y-1]; C[y]+=np.minimum(p,np.minimum(np.r_[np.inf,p[:-1]],np.r_[p[1:],np.inf]))
path=np.zeros(H,int); path[-1]=int(np.argmin(C[-1]))
for y in range(H-2,-1,-1):
    x=path[y+1]; lo,hi=max(0,x-1),min(w,x+2); path[y]=lo+int(np.argmin(C[y,lo:hi]))
out=S[:, :W-ov].copy()
for y in range(H):
    c=path[y]+a; out[y,:c]=T[y,:c]
seam=np.array([((T[y,path[y]+a]-Hd[y,path[y]+a])**2).sum()**0.5 for y in range(H)])
print(f'切線色差 平均={seam.mean():.1f} 最大={seam.max():.1f}  長條寬={out.shape[1]}  首尾欄差={np.abs(out[:,0]-out[:,-1]).mean():.1f}（相鄰欄差 {np.abs(out[:,100]-out[:,101]).mean():.1f}）')
Image.fromarray(out.clip(0,255).astype(np.uint8)).save(sys.argv[3])
