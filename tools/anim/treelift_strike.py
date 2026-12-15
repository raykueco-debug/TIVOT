"""樹寄生龍平台戰 D＝突襲咬下：A.L. 剪的 treeliftC_strike_all_cut → 遊戲片 tree_dragon_lift_slim_strike_v1（768×832 敵窗，對位同 treelift_film.py C）。
第 77 格（咬死）眼珠抹白（A.L. 12-15），第 65 格同一顆眼的黑線一併抹掉。地平線以下的身體照前景地板裁掉、嘴尖留著（遊戲 fx `fgOff` 在那一格收掉前景）。"""
from PIL import Image, ImageDraw
import numpy as np, cv2, json, os, sys
N={"strike":"strike_all","skyroar":"sky_all"}; NAME=sys.argv[1] if len(sys.argv)>1 else "strike"; FROM=N[NAME]   # 用法：py tools/anim/treelift_strike.py <strike|skyroar>（D 咬／M 仰天吼）
ROOT='../ComfyUI-master/tivot_wan/out/'; SRC=ROOT+f'enemy_atk/treeliftC_{FROM}/'+'frame_%03d.webp'; OUT='resources/enemy/anim/tree_dragon_lift_slim_'+{'strike':'strike_v1','skyroar':'skyroar_v2'}[NAME]+'/'
W,H,HY,S=768,832,586,0.55; K=round(1560*S); PX,PY=round((W-1254*S)/2-153*S),round(HY-945*S-220*S)
E=json.load(open(ROOT+f'export/treeliftC_{FROM}_cut/export.json',encoding='utf8'))
EYES={77:[(455,385,492,442),(620,515,665,540)],65:[(485,335,525,388),(640,460,692,492)]}   # 960 座標的眼框
BEAK={77:[(398,700),(465,700),(425,800),(409,832),(403,832)]}                                       # 伸到地平線下的嘴尖
fg=Image.open('resources/enemy/mon_tree_dragon_lift_slim_fg.webp').convert('RGBA'); b=fg.resize((round(fg.width*H/fg.height),H),Image.LANCZOS); x0=(b.width-W)//2
FG=np.asarray(b.crop((x0,0,x0+W,H)))[...,3].astype(float)/255
if NAME!='strike': EYES,BEAK={},{}
def eye(im,k):
    a=np.asarray(im).copy()
    for x0,y0,x1,y1 in EYES.get(k,[]):
        r=a[y0:y1,x0:x1]; m=(r[...,:3].min(-1)>185).astype('uint8'); n,l,st,_=cv2.connectedComponentsWithStats(m); m=np.isin(l,[i for i in range(1,n) if st[i,4]>=6]).astype('uint8')
        p=cv2.findNonZero(m)
        if p is None: print('沒找到眼白',k); continue
        z=np.zeros_like(m); cv2.fillConvexPoly(z,cv2.convexHull(p),1); q=cv2.GaussianBlur(z.astype('float32'),(0,0),.6)[...,None]
        c=np.median(r[...,:3][m>0],0); r[...,:3]=(r[...,:3]*(1-q)+c*q).round()
    return Image.fromarray(a)
def place(im):
    o=Image.new('RGBA',(W,H)); o.alpha_composite(im.resize((K,K),Image.LANCZOS).crop((max(0,-PX),max(0,-PY),K,K)),(max(0,PX),max(0,PY))); return o
idle=np.asarray(Image.open('resources/enemy/mon_tree_dragon_lift_slim.webp').convert('RGBA'))
claw=np.zeros((H,W),bool)
for l,r in [(-160,328),(863,1420)]: claw[HY:,max(0,round(39.15+l*S)):min(W,round(39.15+r*S))]=1
u=idle[...,3]*(idle[...,:3].max(-1)>40)*claw; sh=cv2.GaussianBlur(np.roll(u,(9,7),(0,1)).astype('float32'),(0,0),7)/255*0.62; sh[:HY]=0
os.makedirs(OUT,exist_ok=True); ks=[k for k,n in zip(E['kept_index'],E['holds']) for _ in range(n)]
# 仰天吼：頭抬直會超出敵窗上緣 ⇒ 只收短脖子中段（爪子那一帶與頭都不動形狀，頭整個往下移），讓嘴留在畫面裡
TOP0,ARM,HEAD=52,HY-190,150
def full(k): 
    im=eye(Image.open(SRC%k).convert('RGBA'),k).resize((K,K),Image.LANCZOS); o=Image.new('RGBA',(W,H+200)); o.alpha_composite(im.crop((-PX,0,K,K)),(0,PY+200)); return np.asarray(o)   # 上面多留 200，出界的頭也在
def topof(a): r=(a[...,3]>120).sum(1); return int(np.argmax(r>26))-200
if NAME=='skyroar':
    tops=[topof(full(k)) for k in ks]; amt=np.maximum(0,TOP0-np.array(tops,float)); amt=cv2.GaussianBlur(amt[None].astype('float32'),(0,0),1.3,borderType=cv2.BORDER_REPLICATE)[0]; print('頭頂',tops,'下移',amt.round().astype(int).tolist())
def shorten(i,k):
    a=full(k).astype('float32'); s=float(amt[i]); hb=tops[i]+HEAD; y=np.arange(H,dtype='float32')   # 輸出列 → 來源列：hb 以上整段移 s；hb～ARM 壓縮；ARM 以下不動
    src=np.where(y<=hb+s, y-s, np.where(y<ARM, hb+(y-hb-s)*(ARM-hb)/max(1,ARM-hb-s), y)).astype('float32')+200
    a[...,:3]*=a[...,3:]/255; b=cv2.remap(a,np.repeat(np.arange(W,dtype='float32')[None],H,0),np.repeat(src[:,None],W,1),cv2.INTER_CUBIC,borderValue=0); b=np.clip(b,0,255); al=b[...,3:]; b[...,:3]=np.where(al>0,b[...,:3]*255/np.maximum(al,1),0); return Image.fromarray(np.clip(b,0,255).round().astype('uint8'))
for i,k in enumerate(ks):
    f=eye(Image.open(SRC%k).convert('RGBA'),k); a=np.asarray(shorten(i,k) if NAME=='skyroar' else place(f)).copy(); keep=1-FG
    if k in BEAK:
        q=Image.new('L',(960*2,960*2)); ImageDraw.Draw(q).polygon([(x*2,y*2) for x,y in BEAK[k]],fill=255); q=q.resize((960,960),Image.LANCZOS)
        m=np.asarray(place(Image.merge('RGBA',[q]*3+[Image.new('L',(960,960),255)])))[...,0]/255.; keep=np.maximum(keep,m)
    a[...,3]=(a[...,3]*keep).round(); z=np.zeros((H,W,4),'uint8'); z[...,3]=(sh*255).round(); o=Image.fromarray(z); o.alpha_composite(Image.fromarray(a)); o.save(OUT+'frame_%02d.webp'%i,quality=84,alpha_quality=90,method=4)
json.dump(dict(frames=len(ks),fps=E['fps'],canvas=[W,H],box=[0,0,W,H],px=[W,H],loop=False),open(OUT+'anim.json','w'))
print(len(ks),'格', ('咬死＝第 %d 格'%ks.index(77)) if NAME=='strike' else ('頭朝天張滿＝第 %d 格'%ks.index(34)), sum(os.path.getsize(OUT+x) for x in os.listdir(OUT))//1024,'KB')
