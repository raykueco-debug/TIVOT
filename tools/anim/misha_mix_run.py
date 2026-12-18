from misha_mix import *
from edge_check import check
from PIL import ImageDraw
def hs(a):   # 整個人不透明處的平均色（接點與待機兩端姿勢相同，可直接相減）
    m=a[...,3]>220; l=L(a); return np.array([l[...,c][m].mean() for c in range(3)])
def boot(a):   # Wan 收刀中段靴子偏紫 → 壓回深褐（只動腳那一塊的深色）
    a=a.copy(); z=(slice(900,1200),slice(500,780)); l=L(a)[z].copy(); m=(l[...,0]<55)&(a[z][...,3]>0)&(l[...,2]<3); w=cv2.GaussianBlur(m.astype('float32'),(0,0),2)*m
    w*=np.clip((np.arange(900,1200)[:,None]-900)/50,0,1); l[...,1]+=(3-l[...,1])*w; l[...,2]+=(4-l[...,2])*w
    a[z][...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); return a
ref=hs(T); print('基準',ref.round(1)); big=Image.new('RGB',(13*150,9*150),(60,110,90)); d=ImageDraw.Draw(big)
for y,(n,(h,k,s)) in enumerate(C.items()):
    H=[hl(i) for i in h]; O=[Image.fromarray(a) for a in H]; j=len(O)
    if k:
        W=[wan(k,i) for i in range(s,17)]; e=head(H[-1]); b=head(W[0]); z=head(W[-1]); d0=hs(H[-1])-hs(W[0]); d1=ref-hs(W[-1]); m=len(W)
        for i,a in enumerate(W):
            a=boot(a)
            t=i/(m-1); dx=(e[0]-b[0])*(1-t)-z[0]*t; dy=(e[1]-b[1])*(1-t)-z[1]*t
            O.append(put(sh(a,dx,dy),d0*(1-t)+d1*t))
        print(n,'接點色差(校前)',d0.round(1),d1.round(1),end=' ')
    else: O+=[Image.fromarray(hl(i)) for i in s]
    D=f'out/enemy_atk/misha_mix_{n}'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
    for i,im in enumerate(O): im.save(f'{D}/frame_{i:02d}.webp',quality=92,method=4)
    check(D); print('   接點在第',j,'格，共',len(O))
    p=[O[i] for i in np.linspace(0,j-5,5).round().astype(int)]+O[j-3:j+3]+[O[(j+len(O))//2],O[-1]]
    for x,im in enumerate(p): im=im.resize((160,160)); big.paste(im,(x*150-5,y*150-8),im)
    d.text((3,y*150+3),n,fill='yellow'); 
d.line((8*150,0,8*150,1350),fill='red'); big.save(r'C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f.png')
