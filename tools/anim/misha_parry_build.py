"""米夏劈落（防禦）八格：GPT 透明成品 → 對齊遊戲立繪 man_misha 的頭（大小、位置）→ 同一畫布。
B 第二格的揮刀殘影由這裡畫（GPT 一畫殘影就給假棋盤底）。 用法：py -X utf8 tools/anim/misha_parry_build.py"""
from PIL import Image, ImageFilter
import numpy as np, json, os
D='resources/enemy/_misha_battle/'; W,H=1500,1800; OX,OY=240,200      # 畫布；立繪左上角放在 (OX,OY)
def rgba(p): return Image.open(p).convert('RGBA')
def lilac(im):
    """頭髮＝上半部、畫面中段的淡紫灰像素；回 (左,上,右,下)（上＝髮頂）"""
    a=np.asarray(im).astype(int); h=a.shape[0]; r,g,b,al=[a[...,i] for i in range(4)]
    op=al>200
    cx0,cx1=int(im.width*.36),int(im.width*.66)
    ys=np.where(op[:int(h*.35),cx0:cx1].sum(1)>25)[0]; return ys
def trail(im):
    """從刀身往右上甩出的弧形殘影：外弧、內弧之間拉細絲，越舊越淡"""
    S=2; w,h=im.size; acc=np.zeros((h*S,w*S),np.float32); rng=np.random.RandomState(7)
    o=np.array([[300,800],[640,690],[930,430],[945,215]],float); i=np.array([[330,735],[560,640],[790,430],[845,255]],float)
    t=np.linspace(0,1,1600)[:,None]; B=lambda p:(1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]
    bo,bi=B(o),B(i); n=520; prof=np.convolve(rng.rand(n),np.ones(9)/9,'same')
    for k in range(n):
        u=k/(n-1); p=(bo*(1-u)+bi*u)*S; e=.25+.75*(1-u)**1.5; end=1-.35*rng.rand()*u
        al=(np.sin(np.pi*np.clip(t[:,0]/end,0,1))**.6)*(1-.55*t[:,0])*e*(.45+.9*(prof[k]-.25)); al[t[:,0]>end]=0
        x=np.clip(p[:,0].astype(int),0,w*S-1); y=np.clip(p[:,1].astype(int),0,h*S-1); np.maximum.at(acc,(y,x),np.clip(al,0,1))
    m=Image.fromarray((acc*255).astype('uint8')).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(2.2)).resize((w,h),Image.LANCZOS)
    L=Image.new('RGBA',(w,h),(238,236,246,0)); L.putalpha(m.point(lambda v:int(min(v*1.15,235)))); out=im.copy(); out.alpha_composite(L); return out
REF=rgba('resources/enemy/man_misha.webp')
# 各格的頭：髮頂 y、頭中心 x、髮寬（放大後目視量的，來源像素）
HEAD=json.load(open(D+'parry_heads.json'))
rx,ry,rw=HEAD['ref']
def place(im,h,k=None):
    s=k or rw/h[2]; q=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS); c=Image.new('RGBA',(W,H),(0,0,0,0))
    c.paste(q,(round(OX+rx-h[0]*s),round(OY+ry-h[1]*s))); return c
if __name__=='__main__':
    os.makedirs(D+'parry',exist_ok=True); place(REF,HEAD['ref']).save(D+'parry/idle.webp',quality=92)
    for n in 'AB':
        for k in range(1,5):
            f=f'{n}{k}'; im=rgba(D+f'alpha/parry_{f}.png')
            if f=='B2': im=trail(im)
            c=place(im,HEAD[f]); a=np.asarray(c)[...,3]; print(f,round(rw/HEAD[f][2],3),Image.fromarray(np.where(a>40,255,0).astype('uint8')).getbbox()); c.save(D+f'parry/{f}.webp',quality=92)
