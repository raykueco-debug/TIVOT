"""米夏左右側閃 A→B→C 關鍵格（12-16）：A 待機、B 側閃（GPT 綠底兩格）、C 往同方向衝出畫面只剩披風尾巴。1344×832 綠底。"""
from PIL import Image; import numpy as np, cv2
import misha_abc_tone as T
R='C:/Users/Ray Ku/Desktop/TIVOT/resources/'; W,H=1344,832; GR=(0,255,0)
g=np.asarray(Image.open(R+'_originals/enemy/man_misha_side2_green.png').convert('RGB')).astype(int); bgc=np.median(g[:40,:40].reshape(-1,3),0); print('底色',bgc,g.shape)
f=g.astype('float32'); ex=f[...,1]-np.maximum(f[...,0],f[...,2]); al=1-np.clip(ex/(bgc[1]-max(bgc[0],bgc[2])),0,1); al=np.where(al<.03,0,np.where(al>.97,1,al))
c=np.where(al[...,None]>0,(f-(1-al[...,None])*bgc)/np.maximum(al[...,None],.05),0).clip(0,255)   # 去綠（只拿來排版；Wan 看的仍是綠底）
B=Image.fromarray(np.dstack([c,al*255]).round().astype('uint8')); A=Image.open(R+'enemy/man_misha.webp').convert('RGBA')
def hair(im):
    a=np.asarray(im); l=T.LAB(a); m=(a[...,3]>200)&(l[...,0]>60)&(abs(l[...,1])<8)&(abs(l[...,2])<12); y=np.where(m.any(1))[0][0]; k=m[y:y+int(a.shape[0]*.12)]; w=[np.ptp(np.where(r)[0]) if r.any() else 0 for r in k]; return y,max(w)
print('A 頭',hair(A)); L=B.crop((0,0,887,887)); Rr=B.crop((887,0,1774,887)); print('B 頭',hair(L.crop((300,0,500,887))),hair(Rr.crop((500,0,700,887))))
sA=.50; S=float(__import__('os').environ.get('SB','0.80'))
def tone(im):
    a=np.asarray(im).copy(); l=T.LAB(a); m=a[...,3]>240; ma=T.med(T.LAB(np.asarray(A)),np.asarray(A)[...,3]>240)
    for _ in range(2):
        w=T.W(l); mm=T.med(l,m); hi=np.clip((92-l[...,0])/30,0,1)
        l=(l+cv2.GaussianBlur(sum(w[n][...,None]*(np.dstack([hi*.5,np.ones_like(hi),np.ones_like(hi)]) if n in('白布','膚') else 1)*(ma[n]-mm[n])*.6 for n in w).astype('float32'),(0,0),1.2)).astype('float32')
    a[...,:3]=(np.clip(cv2.cvtColor(l,cv2.COLOR_LAB2RGB),0,1)*255).round(); return Image.fromarray(a)
def put(im,s,ax,ay,tx,ty):
    y=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS); o=Image.new('RGBA',(W*3,H)); o.paste(y,(round(W+tx-ax*s),round(ty-ay*s))); return o
def out(o,n,blur=0):
    b=Image.new('RGBA',o.size,GR+(255,)); b.alpha_composite(o); b=b.crop((W,0,2*W,H)).convert('RGB')
    if blur: b=Image.fromarray(cv2.blur(np.asarray(b),(blur,1)))
    b.save(f'in_misha/mishaSD_{n}.png'); return b
GY=770; v=[]
a=out(put(A,sA,512,1523,W/2,GY),'A'); v.append(a)
for k,im,foot,body,d in (('L',tone(L),678,430,-1),('R',tone(Rr),672,1490-887,1)):
    v.append(out(put(im,S,body,foot,W/2+d*170,GY),f'{k}B')); v.append(out(put(im,S,body,foot,W/2+d*(W/2+(200 if k=='L' else 300)),GY),f'{k}C',61))
o=Image.new('RGB',(5*440,272))
for i,x in enumerate(v): o.paste(x.resize((440,272)),(i*440,0))
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f.png')
# v2（12-16）：第二段換到往外移的畫布（畫布中心移 d*460），C＝同一個側閃姿勢整個人還在生成畫布裡、但已在敵窗外（敵窗半寬約 529）→ Wan 只做滑行，不會演成轉身跑
for k,im,foot,body,d in (('L',tone(L),678,430,-1),('R',tone(Rr),672,1490-887,1)):
    out(put(im,S,body,foot,W/2+d*170-d*460,GY),f'{k}B2'); out(put(im,S,body,foot,W/2+d*(W/2-230),GY),f'{k}C2',25)
