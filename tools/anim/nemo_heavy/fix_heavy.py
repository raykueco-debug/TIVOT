"""重裝尼莫校色：髮尾黃綠→薄荷、彈頭藍幕染紫→銅色、四角雜點清掉。fix_heavy.py <段資料夾…>；輸出到 <段>_c，原檔不動。"""
import glob,os,shutil,sys,cv2,numpy as np
from PIL import Image
for d in sys.argv[1:]:
    s='out/enemy_atk/'+d; o=s+'_c'; shutil.copytree(s,o,dirs_exist_ok=True)
    for f in glob.glob(o+'/frame_*.webp'):
        x=np.array(Image.open(f).convert('RGBA')); H,W=x.shape[:2]; x[:3]=0; x[-3:]=0; x[:,:2]=0; x[:,-2:]=0
        L=cv2.cvtColor((x[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB); l,a,b=L[...,0],L[...,1].copy(),L[...,2].copy()
        Y=np.arange(H)[:,None]/H; X=np.arange(W)[None]/W
        hair=((Y<.2)&(X>.3)&(X<.68)).astype('float32')
        A=(x[...,3]/255).astype('float32'); dk=cv2.blur(l*A,(41,41))/(cv2.blur(A,(41,41))+1e-3); hair=hair*(1-np.clip((46-dk)/8,0,1))*(1-((Y>.155)&(X>.42)).astype('float32'))   # 四周是黑衣＝金邊，不碰
        # 頭髮：偏黃或偏綠的淺色 → 薄荷（膚色 a>4、金邊 b>30 且 a>0 不碰）
        w=hair*np.clip((3-a)/3,0,1)*np.clip((np.hypot(a,b)-5)/5,0,1)*np.clip((l-35)/15,0,1); c=np.minimum(np.hypot(a,b),24)*.7
        a2=a*(1-w)-.88*c*w; b2=b*(1-w)+.47*c*w
        # 彈鍊帶：紫、藍、青 → 銅（黑褲灰槍彩度低不碰；手的膚色 l>70 不碰）
        belt=((Y>.52)&(Y<.8)).astype('float32'); v=belt*np.clip((8-b)/8,0,1)*np.clip((np.hypot(a,b)-7)/6,0,1)*np.clip((75-l)/8,0,1)
        a2=a2*(1-v)+16*v; b2=b2*(1-v)+24*v; L[...,1]=a2; L[...,2]=b2
        x[...,:3]=(cv2.cvtColor(L,cv2.COLOR_LAB2RGB).clip(0,1)*255).round(); Image.fromarray(x).save(f,'WEBP',quality=95)
