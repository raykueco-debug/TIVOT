"""接彈定片：揮下段換 H2→H4（空手），末格用 KF 原圖 → misha_ni_catch3"""
exec(open('mishaNI_v6.py',encoding='utf-8').read().split("if 'c' in")[0])
g=sorted(glob.glob('out/enemy_atk/misha_ni_catch2/*.webp')); c=[Image.open(f).convert('RGBA') for f in g]; chop=seg('H2','H4',9845)[1:]; kf=Image.open('in_mishaNI/mishaNI_H3_a.png' if os.path.exists('in_mishaNI/mishaNI_H3_a.png') else 'in_mishaNI/H3_a.png').convert('RGBA'); print(kf.size,c[0].size)
def clean(im):   # 左手那塊殘影的青綠 → 灰白
    a=np.asarray(im).astype('float32').copy(); l=a[...,:3].mean(2); X=np.arange(a.shape[1])[None]; m=(np.minimum(a[...,1],a[...,2])-a[...,0]>4)&(l>40)&(X>505); m=cv2.dilate(m.astype('uint8'),np.ones((5,5))); f=cv2.GaussianBlur(m.astype('float32'),(0,0),1.5)[...,None]
    a[...,:3]=a[...,:3]*(1-f)+np.stack([l*1.02,l,l*.99],2)*f; return Image.fromarray(a.clip(0,255).astype('uint8'))
def glove(im,x0=535,y1=430):   # 揮手時手套忽紅忽綠 → 固定深褐
    a=np.asarray(im).astype('float32').copy(); l=a[...,:3].mean(2); X=np.arange(a.shape[1])[None]; Y=np.arange(a.shape[0])[:,None]; m=(a[...,3]>20)&(l<135)&(X>x0)&(Y<y1)&((a[...,:3].max(2)-a[...,:3].min(2))>l*.28)
    n,lb,st_,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(m.astype('uint8'),cv2.MORPH_CLOSE,np.ones((7,7)))); m=(st_[:,4]>350)[lb]&(lb>0)&(l<150); f=cv2.GaussianBlur(m.astype('float32'),(0,0),1.2)[...,None]
    a[...,:3]=a[...,:3]*(1-f)+np.stack([l*1.12,l*.96,l*.92],2)*f; return Image.fromarray(a.clip(0,255).astype('uint8'))
chop=[glove(x,455,200) if i<3 else glove(x) for i,x in enumerate(chop)]
v=c[:97]+chop[:10]+[clean(chop[10]),kf]+[clean(x) for x in c[122:125]]+c[125:]; print(len(v)); w_('misha_ni_catch3',v)
o=Image.new('RGB',(2000,1000),(72,40,80))
for n,i in enumerate(range(98,110) if 0 else (97,98,99,104,105,106,107,109)): q=v[i].crop((300,90,832,580)).resize((500,460)); o.paste(q,(n%4*500,n//4*500),q); ImageDraw.Draw(o).text((n%4*500+5,n//4*500+5),str(i+1),fill=(255,255,0))
o.save(PP+'kf.png')
