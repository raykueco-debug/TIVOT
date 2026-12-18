"""R＋血振：A.L. 的 misha_ni_nRfull_cut 為基準，補過渡格＋修色 → misha_ni_nR_trim"""
exec(open('mishaNI_v6.py',encoding='utf-8').read().split("if 'c' in")[0])
S=[(12,1),(13,1),(14,1),(17,1),(20,1),(21,2),(27,1),(28,1),(31,1),(32,1),(34,1),(35,1),(37,1),(41,1),(42,1),(45,1),(48,1),(49,1),(52,1),(55,1),(56,1),(59,1),(62,1),(63,1),(67,1),(71,1)]
def one(i):
    a=np.asarray(Image.open(f'out/enemy_atk/misha_ni_nRfull/frame_{i:03d}.webp').convert('RGBA')).astype('float32').copy(); h,w=a.shape[:2]; Y=np.arange(h)[:,None]; X=np.arange(w)[None]; l=a[...,:3].mean(2)
    if 12<=i<=19:   # 靴子偏紅 → 拉回深褐
        m=(Y>480)&(a[...,0]>a[...,1]*1.3)&(a[...,1]<120)&(a[...,0]<190); f=cv2.GaussianBlur(m.astype('float32'),(0,0),1.5)[...,None]; a[...,:3]=a[...,:3]*(1-f)+np.stack([l*1.14,l*.97,l*.89],2)*f
    if 31<=i<=41:   # 甩刀殘影的青邊 → 去色
        m=(np.minimum(a[...,1],a[...,2])-a[...,0]>6)&(l>95)&(X<440)&(Y<480); f=cv2.GaussianBlur(m.astype('float32'),(0,0),1.5)[...,None]; a[...,:3]=a[...,:3]*(1-f)+l[...,None]*f
    return Image.fromarray(a.clip(0,255).astype('uint8'))
v=[one(i) for i,_ in S]; w_('misha_ni_nR_trim',v); sheet(v,'kf',270,291,7); json.dump([h for _,h in S],open('out/nR_trim_holds.json','w'))
