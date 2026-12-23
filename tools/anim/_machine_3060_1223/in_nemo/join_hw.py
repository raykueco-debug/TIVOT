import os,json,glob,sys
import numpy as np
from PIL import Image
E='out/enemy_atk/';A,B=int(sys.argv[1]),int(sys.argv[2])
v=lambda i:Image.open(f'{E}nemo_hw_LR_v1/frame_{i:03d}.webp').convert('RGBA').crop((1,4,833,1108))
s1=[Image.open(f).convert('RGBA') for f in sorted(glob.glob(E+'nemo_hw_LL_LLtoI_12261/frame_*.webp') or glob.glob(E+'hw_LL_LLtoI_12261/frame_*.webp'))]
s2=[Image.open(f).convert('RGBA') for f in sorted(glob.glob(E+'hw_I_ItoR_12262/frame_*.webp'))]
def tone(fr,a,b):   # 補段的色調沿時間線性拉到兩端的原片格
    st=lambda i:(lambda x,m:[x[...,c][m].mean() for c in range(3)])(np.asarray(i,float),np.asarray(i)[...,3]>200)
    sa,sb=st(a),st(b);o=[]
    for k,f in enumerate(fr):
        t=k/(len(fr)-1);x=np.asarray(f,float).copy();s=st(f)
        for c in range(3): x[...,c]+=(sa[c]*(1-t)+sb[c]*t)-s[c]
        o.append(Image.fromarray(x.clip(0,255).astype('uint8')))
    return o
s1=tone(s1,v(50),v(0));s2=tone(s2,v(0),v(60))
F=[v(i) for i in range(50)]+[v(50)]+s1[1:-1]+[v(0)]+s2[1:-1]+[v(i) for i in range(60,A+1)]+[v(i) for i in range(B,121)]
n='nemo_hw_LR_v2';d=E+n;os.makedirs(d,exist_ok=True);N=[]
for i,f in enumerate(F): fn=f'frame_{i:03d}.webp';f.save(f'{d}/{fn}','WEBP',quality=90);N.append(fn)
json.dump({'name':n,'mode':'idle','frames':N,'fps':24,'width':832,'duration_ms':len(N)*1000/24},open(d+'/meta.json','w'),indent=1)
g=[np.asarray(f.resize((208,276)),float) for f in F];m=[round(float(np.abs(g[i+1]-g[i]).mean()),1) for i in range(len(g)-1)]
a=51;b=a+len(s1)-2;c=b+len(s2)-1;e=c+A-60+1
print(len(F),'補1',a,'~',b-1,'待機',b,'補2',b+1,'~',c-1,'右跳',c,'拼接',e-1,e);print(m[44:]);
