# 數不清 低頭（claw_v1 第 14 格）→ 抬頭（beam_v1 第 0 格）；兩張都放進光束片的生成空間（1344×768），左右各補一點成 960:544
import numpy as np, cv2, json
from PIL import Image
R=r'C:/Users/Ray Ku/Desktop/TIVOT/resources/_originals/enemy/anim/mon_gravekeeper_many_'
B=json.load(open(R+'beam_v1/anim.json'))['box']; C=json.load(open(R+'claw_v1/anim.json'))['box']
W=round(768*960/544); ox=(W-1344)//2; k=1344/B[2]
def lab(a): return cv2.cvtColor((a/255).astype(np.float32), cv2.COLOR_RGB2LAB)
b=Image.open(R+'beam_v1/frame_00.webp').convert('RGBA'); a=Image.open(R+'claw_v1/frame_14.webp').convert('RGBA').resize((round(C[2]*k),round(C[3]*k)),Image.LANCZOS)
A=np.asarray(a).astype(np.float32); Bn=np.asarray(b).astype(np.float32); la,lb=lab(A[...,:3]),lab(Bn[...,:3])
ma=A[...,3]>200; mb=(Bn[...,3]>200)&(lb[...,0]<97)
for c in range(3): la[...,c]=(la[...,c]-la[...,c][ma].mean())/la[...,c][ma].std()*lb[...,c][mb].std()+lb[...,c][mb].mean()   # 顏色先對到光束片
A[...,:3]=np.clip(cv2.cvtColor(la,cv2.COLOR_LAB2RGB),0,1)*255; a=Image.fromarray(A.astype(np.uint8))
def put(im,x,y,n):
    c=Image.new('RGBA',(W,768),(0,0,0,0)); c.paste(im,(x,y),im)
    for p in ((0,0),(W-1,767)):
        if c.getpixel(p)[3]<9: c.putpixel(p,(30,200,60,9))   # 四角極淡點：讓 tivot_wan 不裁邊、位置照原樣
    c.save(n); 
put(a,ox+round((C[0]-B[0])*k),round((C[1]-B[1])*k),'in_gk/gk_many_headup.png'); put(b,ox,0,'in_gk/gk_many_headup_end.png')
s=Image.new('RGB',(W,384),(60,70,100))
for i,n in enumerate(['in_gk/gk_many_headup.png','in_gk/gk_many_headup_end.png']):
    m=Image.open(n).resize((W//2,384)); s.paste(m,(i*W//2,0),m)
s.save('in_gk/_pair.jpg')
