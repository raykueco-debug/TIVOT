"""夢魘米夏接彈（12-18 A.L. 剪 misha_ni_catch3_cut，52 格）→ man_misha_ni_catch_v1；張掌循環＝第 8～28 格（第 8 格＝循環頭）"""
import glob; s=open('mishaNI_deliver7.py',encoding='utf-8').read(); exec(s[:s.index('import cv2')]); exec(s[s.index('def deliver'):s.index('# A v6')])
F=[f'out/enemy_atk/misha_ni_catch3/frame_{i:03d}.webp' for i in json.load(open('out/export/misha_ni_catch3_cut/export.json'))['kept_index']]; print(len(F),Image.open(F[0]).size,[W,H])
import cv2,numpy as np; from PIL import Image,ImageDraw
def glove(im,x0=535,y1=430):   # 揮手時手套忽紅忽綠 → 固定深褐
    a=np.asarray(im).astype('float32').copy(); l=a[...,:3].mean(2); X=np.arange(a.shape[1])[None]; Y=np.arange(a.shape[0])[:,None]; m=(a[...,3]>20)&(l<135)&(X>x0)&(Y<y1)&((a[...,:3].max(2)-a[...,:3].min(2))>l*.28)
    n,lb,st_,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(m.astype('uint8'),cv2.MORPH_CLOSE,np.ones((7,7)))); m=(st_[:,4]>350)[lb]&(lb>0)&(l<150); f=cv2.GaussianBlur(m.astype('float32'),(0,0),1.2)[...,None]
    a[...,:3]=a[...,:3]*(1-f)+np.stack([l*1.12,l*.96,l*.92],2)*f; return Image.fromarray(a.clip(0,255).astype('uint8'))
K=json.load(open('out/export/misha_ni_catch3_cut/export.json'))['kept_index']; os.makedirs('out/_catchfix',exist_ok=True)
for n,i in enumerate(K):
    if i in (6,7,109,110,111,112): q=f'out/_catchfix/{n:02d}.png'; glove(Image.open(F[n]).convert('RGBA'),500,470).save(q); F[n]=q
deliver(F,list(range(len(F))),'man_misha_ni_catch_v1',0,0,[W,H],False)
o=Image.new('RGB',(1600,900),(72,40,80))
for n,i in enumerate((0,1,2,3,8,28,29,33,36,37,38,39,40,41,51)): q=Image.open(F[i]).convert('RGBA').resize((200,215)); o.paste(q,(n%8*200,n//8*300),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/kf.png')
