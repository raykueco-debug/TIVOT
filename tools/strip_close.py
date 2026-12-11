"""長條收尾成環（-3424）：長條的最後 ov 寬是 GPT 重畫的「開頭 ov 寬」。
在那 ov 寬裡沿最小誤差路徑一刀切：切線左邊用尾巴的版本（寫回長條開頭），然後把尾巴那 ov 寬砍掉。
⚠ 硬切、不是交叉淡化。用法：strip_close.py <長條.png> <ov> <輸出.png>"""
import sys, numpy as np
from PIL import Image
S = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32); ov = int(sys.argv[2])
H, W = S.shape[:2]
T = S[:, W-ov:]; Hd = S[:, :ov]
# 對齊：尾巴對開頭的位移
def shift(a,dx,dy):   # 平移、出界那一側用邊緣延伸（⚠ 不用 np.roll：會把底下的水面捲到頂端／把右緣捲到左緣）
    h,w=a.shape[:2]; P=np.pad(a,((abs(dy),abs(dy)),(abs(dx),abs(dx)),(0,0)),mode='edge')
    return P[abs(dy)-dy:abs(dy)-dy+h, abs(dx)-dx:abs(dx)-dx+w]
R=32; m=R+8
def err(dx,dy): return np.abs(shift(T,dx,dy)[m:-m,m:-m]-Hd[m:-m,m:-m]).mean()
best=min((err(dx,dy),dx,dy) for dy in range(-R,R+1,2) for dx in range(-R,R+1,2))
_,bx,by=best
best=min((err(dx,dy),dx,dy) for dy in range(by-2,by+3) for dx in range(bx-2,bx+3))
e,dx,dy=best
# GPT 補中段時常把右三分之一整個平移（3 號實測 dy=25）—— 一刀切會在環接處斷開。
# 改成在尾巴前面那 ov 寬（GPT 畫的中段）裡漸進吸收位移：0 → (dx,dy)，尾巴整段吃滿 (dx,dy)。
if dx or dy:
    Rg=S[:, W-2*ov:].copy(); h,w2=Rg.shape[:2]
    u=np.arange(w2); f=np.clip(u/ov,0,1); sx=np.rint(f*dx).astype(int); sy=f*dy
    yy=np.arange(h)[:,None]; xs=np.clip(u-sx,0,w2-1)[None,:]
    ys=yy-sy[None,:]; y0=np.clip(np.floor(ys).astype(int),0,h-1); y1=np.clip(y0+1,0,h-1); t=(ys-np.floor(ys))[...,None]
    Rg=Rg[y0,xs]*(1-t)+Rg[y1,xs]*t
    S[:, W-2*ov:]=Rg
T=S[:, W-ov:]
# 12-12：尾巴（GPT 重畫的開頭）與真正的開頭色調不同 → 切線兩側亮度跳一階（5 號實測）。
# 同位移的作法：在中段那 ov 寬裡漸進套上色調修正（0 → 全），尾巴整段吃滿。
def tone_params(A, B, m=48, win=129):
    k=np.ones(win)/win
    def rowmean(a):
        mu=a[:, m:-m].mean(1); P=np.pad(mu,((win//2,win//2),(0,0)),mode='edge')
        return np.stack([np.convolve(P[:,c],k,'valid') for c in range(3)],1)
    gain=np.ones(3)   # 只對齊亮度，不動對比
    return rowmean(A), rowmean(B), gain
mA,mB,gn=tone_params(T,Hd)
Rg=S[:, W-2*ov:]; w2=Rg.shape[1]; f=np.clip(np.arange(w2)/ov,0,1)[None,:,None]
corr=(Rg-mA[:,None,:])*gn+mB[:,None,:]
S[:, W-2*ov:]=Rg*(1-f)+corr*f
T=S[:, W-ov:]
print(f'收尾色調 平均差 {np.abs(mA-mB).mean():.1f} 對比 {np.round(gn,3).tolist()} → 調整後 {np.abs(T[:,48:-48]-Hd[:,48:-48]).mean():.1f}')
print(f'收尾對齊 dx={dx} dy={dy} 平均差={e:.1f}'+('  ⚠ 卡在搜尋邊界' if max(abs(dx),abs(dy))>=R else ''))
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
# 頂端修補：GPT 偶爾在頂端畫一條藍綠色帶、接段位移又會留下「與下一列相同」的填補列（鐘乳石被拉成直條）。
# 量出壞帶最深處，整條裁掉，再「等比」放回原高（寬度跟著變，遊戲讀 aspect）—— 不變形、環照樣無縫。
def top_fix(o, lim=120):
    I=o.astype(np.int32); h=o.shape[0]
    bad=((I[:lim,:,2]-I[:lim,:,0]>15)&(I[:lim,:,1]-I[:lim,:,0]>15)) | (np.abs(I[:lim]-I[1:lim+1]).sum(2)==0)
    run=np.where((~bad).any(0), (~bad).argmax(0), lim)   # 每欄從第 0 列起連續壞了幾列（平塗色塊中間的相同列不算）
    c=int(np.percentile(run,99.5)); c=c+5 if c else 0
    if not c: print('頂端修補 不需要'); return o
    im=Image.fromarray(o[c:].clip(0,255).astype(np.uint8)); w=round(o.shape[1]*h/(h-c))
    print(f'頂端修補 裁掉 {c} 列 → {w}×{h}（aspect {w/h:.3f}）')
    return np.asarray(im.resize((w,h),Image.LANCZOS)).astype(np.float32)
out=top_fix(out)
Image.fromarray(out.clip(0,255).astype(np.uint8)).save(sys.argv[3])
