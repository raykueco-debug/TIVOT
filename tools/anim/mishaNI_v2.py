"""夢魘米夏 v2（12-17）：新站姿待機 misha_ni_I_cut ＋ A（衝臉 19 格＋血振 29 格全格不裁）→ chk 片與遊戲資源。血珠補回紅色；甩出去之後刀身轉乾淨。"""
import json; s=open('mishaNI_chk2.py',encoding='utf-8').read(); exec(s[:s.index("P='C:")].replace("cb=seg('BL','K',9971)+seg('K','A2',9972)[1:]","cb=None"))
def raw(a,x): return [np.asarray(Image.open(f).convert('RGB')).astype('float32') for f in sorted(glob.glob(f'../output/tivotwan/mishaNI_{a}_{x}_*.png'))]
cb=seg('BL','K',9971)+seg('K','A2',9972)[1:]; rw=raw('BL',9971)+raw('K',9972)[1:]; Y,X=np.mgrid[0:H,0:W]
out=[]
for i,(im,r) in enumerate(zip(cb,rw)):
    a=np.asarray(im).astype('float32').copy(); al=a[...,3]
    if 3<i<20:   # 血：厚的部分（人、靴）不碰；外圍細碎又不是金光的 → 補回紅；刀上的紅只壓深
        op=(al>120).astype('uint8'); thick=cv2.dilate(cv2.morphologyEx(op,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17))),np.ones((5,5)))>0
        R,Gc,B=a[...,0],a[...,1],a[...,2]; lum=a[...,:3].mean(2); gold=cv2.dilate(((B<R*.6)&(Gc>R*.6)&(lum>105)).astype('uint8'),np.ones((5,5)))>0
        sp=(al>12)&~thick&(Y>610)&~gold&(lum<200)&(Gc>R*.45)
        for c,t0 in ((0,168),(1,14),(2,20)): a[...,c]=np.where(sp,t0*(.75+.35*np.clip(lum/160,0,1)),a[...,c])
        a[...,3]=np.where(sp,np.clip(al*1.35,0,255),al)
        red=(R>Gc*2.1)&(R>130)&(Y>380)&(al>20); a[...,1]=np.where(red,a[...,1]*.4,a[...,1]); a[...,2]=np.where(red,a[...,2]*.45,a[...,2])
    if i>=14:   # 甩掉之後：刀身上的紅轉成鋼色
        red=((a[...,0]>a[...,1]*1.22)&(a[...,0]>a[...,2]*1.12)&(X<345)&(Y>560)&(al>20)&(a[...,1]<190)).astype('uint8'); n,lb,sta,_=cv2.connectedComponentsWithStats((al>20).astype('uint8'),connectivity=8); body=lb==(1+sta[1:,4].argmax())
        # 只留刀身：靠近亮鋼色的紅
        steel=((a[...,:3].min(2)>165)&(X<345)&(Y>560)).astype('uint8'); near=cv2.dilate(steel,np.ones((15,15)))>0
        m=cv2.GaussianBlur((red*(near&body)).astype('float32'),(0,0),1.3).clip(0,1)[...,None]; m=np.clip(m*1.6,0,1); g=(a[...,0:1]*.55+95).clip(0,235); a[...,:3]=a[...,:3]*(1-m)+np.dstack([g,g*.985,g*1.02])*m
    out.append(Image.fromarray(a.clip(0,255).round().astype('uint8')))
v=cut+out; P='C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/'
D='out/enemy_atk/misha_ni_A2'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
for i,x in enumerate(v): x.save(f'{D}/frame_{i:03d}.webp',quality=94,method=4)
w,h=360,388; o=Image.new('RGB',(6*w,3*h),(70,40,80))
for j,i in enumerate((4,6,8,9,10,11,12,13,14,15,16,17,18,19,21,23,25,28)): q=out[i].crop((150,420,600,905)).resize((w,h),Image.LANCZOS); o.paste(q,(j%6*w,j//6*h),q); ImageDraw.Draw(o).text((j%6*w+4,j//6*h+4),str(i+1),fill=(255,255,0))
o.save(P+'cb2.png')
import sys
if len(sys.argv)<2: sys.exit()
G='C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/'; k=1.148; s=k*H/1536; x0=(1-k)/2*W+(k*W-1024*s)*.436; y0=((1-k)/2-.0317)*H   # 敵窗 ↔ 1024×1536 畫布
def deliver(fr,seq,O,box,px,loop,fps):
    shutil.rmtree(O,ignore_errors=True); os.makedirs(O); rc=[]
    for n,q in enumerate(fr): bb=q.getchannel('A').point(lambda v:255*(v>4)).getbbox(); rc.append([bb[0],bb[1],bb[2]-bb[0],bb[3]-bb[1]]); q.crop(bb).save(f'{O}frame_{n:02d}.webp',quality=88,method=6)
    json.dump({'canvas':[1024,1536],'box':box,'frames':len(rc),'fps':fps,'loop':loop,'px':px,'rects':rc,'seq':seq},open(O+'anim.json','w')); print(O[-30:],len(rc),len(seq),sum(os.path.getsize(O+x) for x in os.listdir(O))//1024,'KB')
deliver(v,list(range(len(v))),G+'anim/man_misha_ni_rush_v2/',[round(-x0/s,1),round(-y0/s,1),round(W/s,1),round(H/s,1)],[W,H],False,24)
# 立繪：新站姿照 A2 的位置放進同一張畫布
t=0.429338847858198/s; px,py=(217-x0)/s,(93-y0)/s; im=Image.open('C:/Users/Ray Ku/Desktop/TIVOT/resources/_originals/enemy/misha_ni_atk/misha_ni_stand_v1.png').convert('RGBA')
c=Image.new('RGBA',(1024,1536)); q=im.resize((round(1024*t),round(1536*t)),Image.LANCZOS); c.paste(q,(round(px),round(py))); c.save(G+'man_misha_ni_stand.webp',quality=92,method=6); print('portrait',t,px,py,c.getbbox())
# 待機：S 畫面 704×1056、原圖縮 .60 → 換算到畫布
E=json.load(open('out/export/misha_ni_I_cut/export.json',encoding='utf-8')); S=sorted(glob.glob('out/enemy_atk/misha_ni_I/*.webp')); b0=im.getchannel('A').point(lambda v:255*(v>8)).getbbox(); ox,oy=48-b0[0]*.6,96-b0[1]*.6; r=t/.6
deliver([Image.open(S[i]).convert('RGBA') for i in E['kept_index']],[n for n,h in enumerate(E['holds']) for _ in range(h)],G+'anim/man_misha_ni_idle_v2/',[round(px-ox*r,1),round(py-oy*r,1),round(704*r,1),round(1056*r,1)],[704,1056],True,E['fps'])
