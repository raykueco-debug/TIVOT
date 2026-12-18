"""血振 w3 收尾：關鍵格換回 GPT 原 alpha、殘影去青、雙腳錨（前靴／前筒／後筒，Q 段對 Q1、最後一段逐步對到 A3）。"""
import glob,cv2,numpy as np; from PIL import Image
D='out/enemy_atk/misha_ni_chiburi_w3/'; F=sorted(glob.glob(D+'*.webp')); X=[np.asarray(Image.open(f).convert('RGBA')).astype('float32').copy() for f in F]; L=lambda n:np.asarray(Image.open(f'in_mishaNI/{n}_a.png').convert('RGBA')).astype('float32')
K={0:L('Q1'),12:L('Q2'),24:L('Q3'),36:L('Q4'),48:L('A3')}
for i in K: X[i]=K[i].copy()
for i in range(8,24):
    if i==12: continue
    a=X[i]; ex=np.clip(np.minimum(a[...,1],a[...,2])-a[...,0]-3,0,None); a[...,1]-=ex; a[...,2]-=ex; a[...,3]*=1-np.clip(ex/170,0,.8)
g=lambda a:cv2.GaussianBlur(a[...,:3].mean(2)*a[...,3]/255,(0,0),.8); BX=((352,640,440,728),(366,520,452,592),(492,556,566,630)); P=14
def find(im,t,b):
    x0,y0,x1,y1=b; r=cv2.matchTemplate(im[y0-P:y1+P,x0-P:x1+P],t,cv2.TM_CCOEFF_NORMED); _,v,_,(x,y)=cv2.minMaxLoc(r); s=lambda a,b_,c:(a-c)/(2*(a-2*b_+c)+1e-9)
    return (x+(s(r[y,x-1],r[y,x],r[y,x+1]) if 0<x<2*P else 0)-P, y+(s(r[y-1,x],r[y,x],r[y+1,x]) if 0<y<2*P else 0)-P, v)
R1=g(K[0]); T1=[R1[b[1]:b[3],b[0]:b[2]] for b in BX]
def off(a):
    p=[find(g(a),t,b) for t,b in zip(T1,BX)]; q=[x for x in p if x[2]>.6 and max(abs(x[0]),abs(x[1]))<12] or [max(p,key=lambda x:x[2])]; w=np.array([x[2]**8 for x in q]); return (np.array([x[:2] for x in q])*w[:,None]).sum(0)/w.sum(), max(x[2] for x in p)
O=[off(a) for a in X]; print([(round(float(o[0][0]),1),round(float(o[0][1]),1),round(float(o[1]),2)) for o in O]); e=O[48][0]
ok=[i for i in range(40) if O[i][1]>.73]+[48]; V=np.array([O[i][0]-e*np.clip((i-36)/12,0,1) if i<48 else np.zeros(2) for i in ok]); DD=np.stack([np.interp(range(49),ok,V[:,c]) for c in (0,1)],1); print('最大修正',abs(DD).max(0).round(1))
for i,a in enumerate(X):
    d=DD[i]; a=a.copy(); a[...,:3]*=a[...,3:]/255; o=cv2.warpAffine(a,np.float32([[1,0,-d[0]],[0,1,-d[1]]]),(a.shape[1],a.shape[0]),flags=cv2.INTER_CUBIC).clip(0,255); al=o[...,3:]; o[...,:3]=np.where(al>0,o[...,:3]*255/np.maximum(al,1),0)
    Image.fromarray(o.clip(0,255).round().astype('uint8')).save(F[i],quality=94,method=2); X[i]=o
o=Image.new('RGB',(4*540,2*582),(70,40,80))
for j,i in enumerate((5,9,11,12,13,16,22,30)): q=Image.open(F[i]).resize((540,582),Image.LANCZOS); o.paste(q,(j%4*540,j//4*582),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/cbf.png')
