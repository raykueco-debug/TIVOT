"""左閃關鍵格（12-18）：A.L. 給的 al_dash／al_smear（真透明）→ 刀身沿刀軸拉長＋微彎、紅眼＋拉絲 → 832×896 青底。E0＝新站姿 S0c、E1＝閃、E2＝殘影、E3＝只剩尾巴（出畫面）"""
import cv2,numpy as np; from PIL import Image
R='C:/Users/Ray Ku/Desktop/TIVOT/resources/_originals/enemy/misha_ni_atk/'; W,H=832,896; PAD=(760,200,60,560)   # 左上右下
def load(n):
    a=np.asarray(Image.open(R+n+'.png').convert('RGBA')).astype('float32'); a[...,:3]*=a[...,3:]/255; return cv2.copyMakeBorder(a,PAD[1],PAD[3],PAD[0],PAD[2],cv2.BORDER_CONSTANT,value=(0,0,0,0))
def blade(a,base,tip,k,wid,bend):
    """base→tip 這段沿軸拉長 k 倍，末端往下彎 bend px；其餘像素不動"""
    b=np.float32(base)+[PAD[0],PAD[1]]; t=np.float32(tip)+[PAD[0],PAD[1]]; L=np.linalg.norm(t-b); d=(t-b)/L; n=np.float32([-d[1],d[0]]); n=n if n[1]>0 else -n
    yy,xx=np.mgrid[0:a.shape[0],0:a.shape[1]].astype('float32'); u=(xx-b[0])*d[0]+(yy-b[1])*d[1]; v=(xx-b[0])*n[0]+(yy-b[1])*n[1]; LL=L*k
    q=np.clip(u/LL,0,1.05); us=u/k; vs=v-bend*q*q; mx=b[0]+us*d[0]+vs*n[0]; my=b[1]+us*d[1]+vs*n[1]; s=cv2.remap(a,mx.astype('float32'),my.astype('float32'),cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT).clip(0,255)
    src=(u>=0)&(np.abs(v)<wid); dst=(u>=0)&(np.abs(vs)<wid)&(us<L+6); o=a.copy(); o[src]=0; o[dst]=s[dst]; return o
def streak(a,eyes,ln,w,dy):
    ov=np.zeros(a.shape[:2],'float32'); co=ov.copy()
    for (x,y),s in eyes:
        x+=PAD[0]; y+=PAD[1]
        for i in range(160):
            f=i/159; p=(int(x+ln*s*f),int(y+dy*f+6*np.sin(f*5)*f)); r=max(.6,w*s*(1-f)**1.1); cv2.circle(ov,p,int(round(r*2.2))+1,float((1-f)**.8*.4),-1); cv2.circle(co,p,max(1,int(round(r*.8))),float((1-f)**.5),-1)
    g=cv2.GaussianBlur(ov,(0,0),w*1.1); c=cv2.GaussianBlur(co,(0,0),w*.28); al=np.clip(np.maximum(g,c),0,1)[...,None]; hot=np.clip(c-.55,0,1)[...,None]*1.6
    col=np.float32([255,22,26])*(1-hot)+np.float32([255,205,190])*hot; o=a.copy(); o[...,:3]=o[...,:3]*(1-al)+col*al; o[...,3:]=o[...,3:]*(1-al)+255*al; return o
def put(a,s,ox,oy,nm,op=1):
    M=np.float32([[s,0,ox-PAD[0]*s],[0,s,oy-PAD[1]*s]]); a=cv2.GaussianBlur(a,(0,0),.42/s) if s<.9 else a; c=cv2.warpAffine(a,M,(W,H),flags=cv2.INTER_LINEAR).clip(0,255)*op
    o=c[...,:3]+np.float32([0,255,255])*(1-c[...,3:]/255); Image.fromarray(o.clip(0,255).round().astype('uint8')).save(f'in_mishaNI/mishaNI_{nm}.png'); al=c[...,3:]; Image.fromarray(np.dstack([np.where(al>0,c[...,:3]*255/np.maximum(al,1),0),al]).clip(0,255).round().astype('uint8')).save(f'in_mishaNI/{nm}_a.png')
if 0: D=streak(blade(load('al_dash'),(246,546),(10,705),2.7,30,34),(((345,398),.7),((405,373),1)),620,4.2,-46)
if 0: M_=streak(blade(load('al_smear'),(232,520),(17,726),2.3,62,30),(((187,270),1.2),),900,6.5,-14)
D0=blade(load('al_dash'),(246,546),(10,705),2.7,30,34); M0=blade(load('al_smear'),(232,520),(17,726),2.3,62,30)   # 紅眼拉絲改由程式最後加（畫進關鍵格會把 Wan 整張染紅）
put(D0,.385,225,300,'E1'); put(M0,.46,20,235,'E2'); put(M0,.5,-560,225,'E3',.6)
