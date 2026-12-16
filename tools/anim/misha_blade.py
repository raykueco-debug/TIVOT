"""米夏刀身：把立繪那把刀拉直成樣本，沿每張圖原本的弧度重鋪到正確長度（12-16 A.L.「縮框吧 刀都被縮短了」）。座標＝750×900 格線圖，像素＝×2。"""
import numpy as np, cv2
from PIL import Image
BEND=.42
def curve(p0,pm,p1,n,ext=None):
    """過三點的圓弧（像素）。ext＝總弧長（從 p0 沿同一個圓往外延伸）。回 (點, 法線朝外凸側, 弧長)"""
    a,m,b=[np.array(p,float)*2 for p in (p0,pm,p1)]
    A=np.array([m-a,b-a])*2; c=np.linalg.solve(A,np.array([m@m-a@a,b@b-a@a])); r=np.hypot(*(a-c))
    ang=lambda p:np.arctan2(p[1]-c[1],p[0]-c[0]); w=lambda x:(x+np.pi)%(2*np.pi)-np.pi
    t0=ang(a); dt=w(ang(m)-t0)+w(ang(b)-ang(m)); L=abs(dt)*r; tot=ext or L
    d=np.linspace(0,tot,n); t=t0+np.sign(dt)*d/r; nrm=np.stack([np.cos(t),np.sin(t)],1); P=c+nrm*r
    if ext and ext>L:      # 超出原長的那段弧度收掉大半，刀才不會彎成半圓
        h=.62*L; e=d>h; g=np.where(e,h+(d-h)*BEND,d); t=t0+np.sign(dt)*g/r; nrm=np.stack([np.cos(t),np.sin(t)],1)
        tan=np.stack([-np.sin(t),np.cos(t)],1)*np.sign(dt); P=a+np.concatenate([[[0,0]],np.cumsum((tan[1:]+tan[:-1])/2*np.diff(d)[:,None],0)])
    return P,nrm,L
def strip(im,p,n=820,half=24):
    P,N,L=curve(*p,n); w=np.arange(-half,half+1)
    X=(P[:,0][None]+N[:,0][None]*w[:,None]).astype('float32'); Y=(P[:,1][None]+N[:,1][None]*w[:,None]).astype('float32')
    return cv2.remap(np.asarray(im),X,Y,cv2.INTER_CUBIC),L
PTS=dict(idle=((285,482),(235,662),(149,855)),A1=((242,138),(335,82),(446,50)),A2=((445,358),(535,440),(630,500)),A3=((455,450),(540,565),(633,657)),
 A4=((380,287),(505,258),(624,207)),B1=((472,190),(560,130),(660,97)),B2=((300,427),(200,540),(105,635)),B3=((240,478),(185,590),(136,724)),B4=((372,342),(510,290),(640,198)))
LEN=797            # 刀身長：同待機立繪
WID=dict(A1=1.02,A2=1.16,A3=1.22,A4=1.1,B1=1.12,B2=1.3,B3=1.24,B4=1.14); START=dict(B2=.085)     # 寬度倍率（要蓋得住原本那把）、從哪裡開始鋪（B2 護手前有裝飾）
TIP=.30            # 樣本最後三成＝刀尖，不拉長；只拉長前面等寬的那段
PAD=400            # 輸出畫布四周各多 400（1500×1800 → 2300×2600）
OUT=dict(A1=.16,A2=.46,A3=.35,A4=.45,B1=.16,B2=.44,B3=.19,B4=.5)     # 舊刀身從哪裡（佔原長）開始離開身體：之後整條擦掉
def erase(c,k):
    P,_,L=curve(*PTS[k],400); m=np.zeros((c.height,c.width),'uint8'); q=(P[int(400*OUT[k]):]+PAD).round().astype(int)
    cv2.polylines(m,[q.reshape(-1,1,2)],False,255,44); e=P[-1]+PAD; d=P[-1]-P[-8]; d/=np.hypot(*d); cv2.line(m,tuple(e.astype(int).tolist()),tuple((e+d*14).astype(int).tolist()),255,20)
    a=np.asarray(c).copy(); a[...,3]=np.where(m>0,0,a[...,3]); return Image.fromarray(a)
def relay(S,k,M,Lm):
    im=Image.open(S+k+'.webp').convert('RGBA'); c=Image.new('RGBA',(im.width+2*PAD,im.height+2*PAD),(0,0,0,0)); c.paste(im,(PAD,PAD)); c=erase(c,k); out=np.asarray(c).astype('float32')
    _,_,L0=curve(*PTS[k],2); ext=max(LEN,L0); n=ext*3; n=int(n); P,N,_=curve(*PTS[k],n,ext); hw=22*WID[k]; w=np.arange(-hw,hw+.01,1/3)
    d=np.linspace(0,ext,n); tip=Lm*TIP; body=Lm-tip; u=np.where(d<ext-tip, d/(ext-tip)*body, body+(d-(ext-tip)))/Lm*(M.shape[1]-1)     # 沿刀身 → 樣本欄
    tex=cv2.remap(M,np.repeat(u[None],len(w),0).astype('float32'),np.repeat((w/WID[k]+24)[:,None],n,1).astype('float32'),cv2.INTER_LINEAR)
    s0=START.get(k,.02)*L0; tex[...,3]*=np.clip((d-s0)/10,0,1)[None]
    X=(P[:,0][None]+N[:,0][None]*w[:,None]+PAD); Y=(P[:,1][None]+N[:,1][None]*w[:,None]+PAD)
    H,W=out.shape[:2]; acc=np.zeros((H,W,4),'float64'); cnt=np.zeros((H,W)); x=np.floor(X).astype(int); y=np.floor(Y).astype(int); fx=X-x; fy=Y-y
    pm=tex.copy(); pm[...,:3]*=pm[...,3:]/255
    for ox,oy,wt in ((0,0,(1-fx)*(1-fy)),(1,0,fx*(1-fy)),(0,1,(1-fx)*fy),(1,1,fx*fy)):
        np.add.at(cnt,(y+oy,x+ox),wt); [np.add.at(acc[...,c],(y+oy,x+ox),wt*pm[...,c]) for c in range(4)]
    acc/=np.maximum(cnt,1e-6)[...,None]; acc[cnt<.35]=0; a=acc[...,3:]/255
    o=out.copy(); oa=out[...,3:]/255; na=a+oa*(1-a); o[...,:3]=np.where(na>0,(acc[...,:3]+out[...,:3]*oa*(1-a))/np.maximum(na,1e-6),0); o[...,3:]=na*255
    return Image.fromarray(o.clip(0,255).round().astype('uint8'))
if __name__=='__main__':
    import sys,os; S='resources/enemy/_misha_battle/parry/'; D='resources/enemy/_misha_battle/parry_long/'; os.makedirs(D,exist_ok=True)
    M,Lm=strip(Image.open(S+'A1.webp').convert('RGBA'),PTS['A1'],n=1600); M=M.astype('float32'); o=Image.new('RGB',(5*500,2*566),(60,110,90))
    ii=Image.open(S+'idle.webp').convert('RGBA'); c=Image.new('RGBA',(2300,2600)); c.paste(ii,(PAD,PAD)); c.save(D+'idle.webp',quality=94)
    for j,k in enumerate(['idle','A1','A2','A3','A4','idle','B1','B2','B3','B4']):
        im=c if k=='idle' else relay(S,k,M,Lm); im.save(D+k+'.webp',quality=94); print(k,Image.fromarray(np.where(np.asarray(im)[...,3]>40,255,0).astype('uint8')).getbbox())
        q=im.resize((500,565),Image.LANCZOS); o.paste(q,(j%5*500,j//5*566),q)
    o.save(sys.argv[1])
