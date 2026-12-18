"""米夏劈落：四段首尾接（去掉重複的接點格）＋整體明度色偏對到站姿第 0 格 → out/enemy_atk/mishaP_parryA_full／parryB_full。印每格明度、碰邊。"""
from PIL import Image
import numpy as np, cv2, glob, os, sys
from edge_check import check
B='out/enemy_atk/mishaP_'; L=lambda a:cv2.cvtColor((a[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB)
A=lambda f:np.asarray(Image.open(f).convert('RGBA')); fs=lambda s:sorted(glob.glob(B+s+'/frame_*.webp'))
head=lambda a:(slice(int(a.shape[0]*.05),int(a.shape[0]*.45)),slice(int(a.shape[1]*.36),int(a.shape[1]*.64)))   # 頭與胸口：姿勢怎麼變都在，拿來量色
def stat(a): h=head(a); m=a[h][...,3]>220; l=L(a)[h]; return np.array([l[...,c][m].mean() for c in range(3)])
for n,segs in (('A',['idle_{}A1','A1_{}A2','A2_{}A3','A3_{}idle']),('B',['idle','B1','B2','B3'])):
    segs=[('idle_*P%s1','%s1_*P%s2','%s2_*P%s3','%s3_*P%s4')[k] for k in range(4)]; res=[]
    for k,s in enumerate(segs):
        d=sorted(glob.glob(B+(s%((n,)*s.count('%s')))))[0]; f=sorted(glob.glob(d+'/frame_*.webp')); print(os.path.basename(d),len(f)); res+=[A(x) for x in f[(k>0):]]
    ref=stat(res[0]); D=B+f'parry{n}_full'; os.makedirs(D,exist_ok=True); [os.remove(x) for x in glob.glob(D+'/frame_*.webp')]; v=[]
    for i,a in enumerate(res):
        a=a.copy(); st=stat(a); v.append(round(float(st[0]),1)); l=L(a); d=ref-st; l[...,0]+=np.clip(d[0],-6,6); l[...,1:]+=np.clip(d[1:],-5,5)
        a[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); Image.fromarray(a).save(D+'/frame_%03d.webp'%i,quality=92,method=4)
    print(n,len(res),'明度',v); check(D)
    o=Image.new('RGBA',(10*200,((len(res)+9)//10)*280),(60,110,90,255))
    for j,f in enumerate(sorted(glob.glob(D+'/frame_*.webp'))): o.alpha_composite(Image.open(f).convert('RGBA').resize((200,280)),(j%10*200,j//10*280))
    o.convert('RGB').save(sys.argv[1]+f'/mp_join{n}.jpg')
