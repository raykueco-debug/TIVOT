"""14 歲尼莫 後製：髮尾黃綠 → 薄荷綠；金邊偏綠 → 金；清四角雜點。原始格留在 <段>/raw，可重算。fix_n14.py <段資料夾…>"""
import glob,os,shutil,sys,cv2,numpy as np
from PIL import Image
S=lambda v,a,b:np.clip((v-a)/(b-a),0,1)
for d in sys.argv[1:]:
    d='out/enemy_atk/'+d; R=d+'/raw'
    if not os.path.isdir(R):
        os.makedirs(R); [shutil.copy(f,R) for f in glob.glob(d+'/frame_*.webp')]
    for f in glob.glob(R+'/frame_*.webp'):
        x=np.array(Image.open(f).convert('RGBA')); x[:3]=0; x[-3:]=0; x[:,:2]=0; x[:,-2:]=0
        L=cv2.cvtColor((x[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB); l,a,b=L[...,0],L[...,1],L[...,2]
        A=(x[...,3]/255).astype('float32'); dark=cv2.blur(l*A,(41,41))/(cv2.blur(A,(41,41))+1e-3)
        ratio=cv2.GaussianBlur(b,(0,0),2)/(cv2.GaussianBlur(-a,(0,0),2).clip(.5))
        gold=S(ratio,2.2,3)*S(-dark,-52,-42)*S(b,8,14)*S(l,35,50)
        if os.environ.get('GOLDX'):      # 這一段頭髮碰不到的左右外側一律當金邊
            lo,hi=map(int,os.environ['GOLDX'].split(',')); X=np.arange(l.shape[1]); gold=np.maximum(gold,((X<lo)|(X>hi))[None]*S(l,35,50)); b=np.where((X<lo)|(X>hi),np.maximum(b,22*S(l,35,50)),b)
        g=gold*S(-a,0,3); a2=a*(1-g)+3*g
        w=(1-gold)*S(-a,2,6)*S(l,35,50); c=np.minimum(np.hypot(a,b),24)*.7
        L[...,1]=a2*(1-w)-.88*c*w; L[...,2]=b*(1-w)+.47*c*w
        x[...,:3]=(cv2.cvtColor(L,cv2.COLOR_LAB2RGB).clip(0,1)*255).round(); Image.fromarray(x).save(d+'/'+os.path.basename(f),'WEBP',quality=95)
