"""夢魘米夏 v4（12-17）：新站姿（氣浪張開）。血振 Wan 三段 → misha_ni_chiburi_w3；衝臉 19 格（照 misha_ni_A_cut 剪法）＋血振全格 → misha_ni_A4；待機 → misha_ni_I2。全格不裁。"""
import json,sys; pre=open('mishaNI_chk.py',encoding='utf-8').read(); exec(pre[:pre.index("v=seg('A'")]); PP='C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/'
def raws(a,s): return [np.asarray(Image.open(f).convert('RGB')).astype('float32') for f in sorted(glob.glob(f'../output/tivotwan/mishaNI_{a}_{s}_*.png'))]
_k0=key
def norm(r):   # 這一格的青底偏了就拉回純青（Wan 短段會自己變暗）
    e=np.concatenate([r[:40].reshape(-1,3),r[-40:].reshape(-1,3),r[:,:30].reshape(-1,3),r[:,-30:].reshape(-1,3)]); e=e[(np.minimum(e[:,1],e[:,2])-e[:,0])>60]; b=np.median(e,0)
    if abs(b-CY).max()<14: return r
    m=np.clip((r[...,1:].min(2)-r[...,0])/max(b[1:].min()-b[0],1),0,1)[...,None]; print('底色',b.round(),end=' '); return (r+(CY-b)*m).clip(0,255)
key=lambda r:_k0(norm(r))
def blood(im,r,on=True):
    if not on: return im
    r=norm(r)   # 半透明的血混到青底會變灰：照「血色＋青底」反推透明度，顏色補回紅
    m=r[...,1:].min(2); al=np.clip(1-(m-14)/241,0,1); R=r[...,0]/np.maximum(al,.05); b=(np.abs(r[...,1]-r[...,2])<34)&(al>.1)&(R>140)&(r[...,0]<225)&(r[...,1]<235)
    near=cv2.dilate(((m-r[...,0])>150).astype('uint8'),np.ones((13,13)))>0; red=(r[...,0]>110)&(r[...,1]<r[...,0]*.42)&(r[...,2]<r[...,0]*.5); red=cv2.morphologyEx(red.astype('uint8'),cv2.MORPH_OPEN,np.ones((3,3))); seed=cv2.dilate(red,np.ones((15,15)))>0
    b&=near&seed; b&=(r[...,1]<r[...,0]*1.0+255*(1-al)+10); a=np.asarray(im).astype('float32').copy(); dark=(r.max(2)<105); b&=~dark
    for c,t in enumerate((178,14,22)): a[...,c]=np.where(b,t,a[...,c])
    a[...,3]=np.where(b,np.clip(al*255,0,255),a[...,3]); return Image.fromarray(a.clip(0,255).round().astype('uint8'))
def sheet(v,nm,w,h,n):
    o=Image.new('RGB',(n*w,-(-len(v)//n)*h),(70,40,80)); d=ImageDraw.Draw(o)
    for i,x in enumerate(v): q=x.resize((w,h),Image.LANCZOS); o.paste(q,(i%n*w,i//n*h),q); d.text((i%n*w+4,i//n*h+3),str(i+1),fill=(255,255,0))
    o.save(PP+nm+'.png')
def w_(nm,fr):
    D='out/enemy_atk/'+nm; shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
    for i,x in enumerate(fr): x.save(f'{D}/frame_{i:03d}.webp',quality=94,method=2)
if 'c' in sys.argv[1]:
    cb=[]
    for n,(a,b,s) in enumerate((('Q1','Q2',9981),('Q2','K3',9982),('K3','Q4',9983),('Q4','A3',9984))): v=[blood(x,r,n<3) for k,(x,r) in enumerate(zip(seg(a,b,s),raws(a,s)))]; cb+=v[1 if n else 0:]
    w_('misha_ni_chiburi_w3',cb); sheet(cb,'w1',270,291,8)
if 'a' in sys.argv[1]:
    A=seg('A3','T',9951); R=seg('T','F',9952)[1:]+seg('F','F2',9953)[1:]; E=json.load(open('out/export/misha_ni_A_cut/export.json')); old=A+R; cut=[old[i] for i in E['kept_index']]
    cb=[Image.open(f) for f in sorted(glob.glob('out/enemy_atk/misha_ni_chiburi_w3/*.webp'))]; w_('misha_ni_A6',cut+cb); sheet(cut,'w2',240,258,10)
if 'i' in sys.argv[1]:
    q,c=st(np.asarray(Image.open('in_mishaNI/S2_a.png')).astype('float32')); v=[fix(key(r),q,c,full=1) for r in raws('S2',9991)[:-1]]; w_('misha_ni_I2',v); sheet(v,'w3',240,280,8)
