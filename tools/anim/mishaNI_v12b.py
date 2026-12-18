pre=open('mishaNI_v6.py',encoding='utf-8').read(); exec(pre[:pre.index("if 'c' in")])
D='out/enemy_atk/misha_ni_nA/'; A=[Image.open(f).convert('RGBA') for f in sorted(glob.glob(D+'*.webp'))]; L_=lambda im:np.asarray(im).astype('float32')
P=list(range(0,101,4)); op=lambda a:a[a[...,3]>200][:,:3]
def match(a,p,q):   # 逐色階對到前後兩格中間
    s,t=np.percentile(op(a),P,axis=0),(np.percentile(op(p),P,axis=0)+np.percentile(op(q),P,axis=0))/2; o=a.copy()
    for c in range(3): o[...,c]=np.interp(a[...,c],np.maximum.accumulate(s[:,c]+np.arange(len(P))*1e-3),t[:,c])
    return o
for k,(p,q) in {19:(18,20),15:(14,17),14:(13,17)}.items(): A[k]=Image.fromarray(match(L_(A[k]),L_(A[p]),L_(A[q])).clip(0,255).astype('uint8')); A[k].save(D+f'frame_{k:03d}.webp',quality=94)
sheet(A[13:21],'nAf',300,323,8)
