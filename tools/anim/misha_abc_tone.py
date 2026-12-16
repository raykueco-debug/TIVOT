"""B、C 校色對齊 A（待機）：白布／膚／金／深藍／皮革各自的中位色往 A 靠，類別用柔性權重混合（沒有硬邊）。跑兩輪。輸入 misha_abc_prep 的輸出，原圖留 _raw。"""
from PIL import Image; import numpy as np, cv2, os, shutil
from PIL import ImageDraw
LAB=lambda p:cv2.cvtColor((p[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB)
def rd(k,raw=False): return np.asarray(Image.open(f'in_misha/mishaABC_{k}{"_raw" if raw else ""}.png').convert('RGBA'))
sg=lambda x,c,w:1/(1+np.exp(np.clip(-(x-c)/w,-50,50)))
def W(l):
    L,a,b=l[...,0],l[...,1],l[...,2]; c=np.hypot(a,b); warm=sg(b,9,2.5)
    gold=warm*sg(c,24,2.5)*sg(L,30,5); skin=warm*(1-sg(c,24,2.5))*sg(L,62,5); white=(1-warm)*sg(L,52,7); dark=(1-warm)*(1-sg(L,52,7)); navy=dark*(1-sg(b,-2.5,1.2)); lea=dark*sg(b,-2.5,1.2)
    return dict(金=gold,膚=skin,白布=white,深藍=navy,皮革=lea)
def med(l,m):
    r={}
    for n,w in W(l).items():
        s=(w>.7)&m; r[n]=np.median(l[s],0)
    return r
def main():
    A=rd('A'); ma=med(LAB(A),A[...,3]>240); print('A',{k:v.round(1).tolist() for k,v in ma.items()})
    o=Image.new('RGB',(1800,1080),(60,110,90)); D=ImageDraw.Draw(o)
    def pv(p,x,y): t=Image.fromarray(p).resize((600,540),Image.LANCZOS); o.paste(t,(x,y),t)
    pv(A,0,0); pv(A,0,540)
    for i,k in enumerate('BC'):
        f=f'in_misha/mishaABC_{k}.png'; r=f'in_misha/mishaABC_{k}_raw.png'
        if not os.path.exists(r): shutil.copy(f,r)
        p=rd(k,True).copy(); m=p[...,3]>240; l=LAB(p); print(k,'前',{n:v.round(1).tolist() for n,v in med(l,m).items()}); pv(p,600*(i+1),0)
        for _ in range(2):
            w=W(l); mm=med(l,m); hi=np.clip((92-l[...,0])/30,0,1)   # 白布／膚：亮部不壓暗（待機的白布高光一樣接近純白），只校色相
            g={n:(np.dstack([hi*.5,np.ones_like(hi),np.ones_like(hi)]) if n in('白布','膚') else 1) for n in w}
            sh=sum(w[n][...,None]*g[n]*(ma[n]-mm[n])*.6 for n in w); sh=cv2.GaussianBlur(sh.astype('float32'),(0,0),1.2); l=(l+sh).astype('float32')
        L_,a_,b_=l[...,0],l[...,1],l[...,2]
        pu=sg(a_-b_,11,1.5)*sg(L_,38,5)*(b_<2); l[...,1]=a_-(a_-5)*.55*pu*(a_>5); l[...,2]=b_-(b_+3)*.55*pu*(b_<-3)   # 頭髮／白布暗面的紫收回待機的灰紫
        ey=cv2.GaussianBlur((sg(-a_,3,1)*sg(-b_,4,1.5)).astype('float32'),(0,0),.8); l[...,1]+=ey*(1-l[...,1]); l[...,2]*=1-.15*ey; l=l.astype('float32')   # 眼睛青 → 灰藍
        q=p.copy(); q[...,:3]=(np.clip(cv2.cvtColor(l,cv2.COLOR_LAB2RGB),0,1)*255).round(); q[...,:3][q[...,3]==0]=0
        print(k,'後',{n:v.round(1).tolist() for n,v in med(LAB(q),m).items()}); Image.fromarray(q).save(f); pv(q,600*(i+1),540)
    o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f.png')
if __name__=='__main__': main()
