"""夢魘米夏 v3 交件（12-17）：立繪＝misha_ni_stand_v2（氣浪張開）；待機＝misha_ni_I2_cut；A＝misha_ni_A4 全格。片框照新立繪的取景（k／pos／shiftY）換算。"""
import json,os,glob,shutil; from PIL import Image
W,H=832,896; S=581.3/(1172-520); X=437-519*S; Y=725.2-1172*S; k=S*1536/H; p=(X-(1-k)/2*W)/(k*W-1024*S); sh=Y/H-(1-k)/2; print('fit',round(k,4),round(p*100,2),round(sh,4))
G='C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/'; pass
import cv2,numpy as np
# 血振 → 待機站位（12-17 A.L.「血振沒有切齊原站位」）：前靴底、後靴跟、雙眼中點三點仿射
MT=cv2.getAffineTransform(np.float32([[402.5,725.5],[525,698.7],[472.2,185.6]]),np.float32([[395,728],[520.5,702.5],[480,185]])); print('胯下檢查 應 493.7,405 ：',(MT@np.array([497,407.5,1])).round(1))
def align(f,o):
    a=np.asarray(Image.open(f).convert('RGBA')).astype('float32'); a=np.dstack([a[...,:3]*a[...,3:]/255,a[...,3]]); b=cv2.warpAffine(a,MT,(W,H),flags=cv2.INTER_CUBIC).clip(0,255); al=b[...,3:]; b[...,:3]=np.where(al>0,b[...,:3]*255/np.maximum(al,1),0); Image.fromarray(b.clip(0,255).round().astype('uint8')).save(o); return o
def deliver(fr,seq,nm,ox,oy,px,loop):
    O=G+'anim/'+nm+'/'; shutil.rmtree(O,ignore_errors=True); os.makedirs(O); rc=[]
    for n,f in enumerate(fr): q=Image.open(f).convert('RGBA'); bb=q.getchannel('A').point(lambda v:255*(v>4)).getbbox(); rc.append([bb[0],bb[1],bb[2]-bb[0],bb[3]-bb[1]]); q.crop(bb).save(f'{O}frame_{n:02d}.webp',quality=86,method=4)
    json.dump({'canvas':[1024,1536],'box':[round((ox-X)/S,1),round((oy-Y)/S,1),round(px[0]/S,1),round(px[1]/S,1)],'frames':len(rc),'fps':24,'loop':loop,'px':px,'rects':rc,'seq':seq},open(O+'anim.json','w')); print(nm,len(rc),len(seq),sum(os.path.getsize(O+x) for x in os.listdir(O))//1024,'KB')
# A v6（12-17 A.L.「a完回i的時後會跳一下 修掉」）：收刀段＝Wan 從待機第 0 格倒生的 misha_ni_ret；逐格鎖兩腳、柔光與色調一路補到跟待機一樣
I0=np.float32([[1,0,0],[0,1,0]]); C=sorted(glob.glob('out/enemy_atk/misha_ni_chiburi_w3/*.webp')); A=sorted(glob.glob('out/enemy_atk/misha_ni_A6/*.webp'))[:19]; Rt=sorted(glob.glob('out/enemy_atk/misha_ni_ret/*.webp')); os.makedirs('out/_tmp_cb',exist_ok=True)
CUT=[(0,7),(4,1),(7,1),(10,1),(12,1),(14,1),(16,1),(18,2),(19,1),(20,1),(25,1),(28,1),(31,1),(34,1)]; RT=[3,7,11,15,19,22,25,28,30,31]
L=lambda f:np.asarray(Image.open(f).convert('RGBA')).astype('float32'); J=L('in_mishaNI/J0_a.png'); g=lambda a:cv2.GaussianBlur(a[...,:3].mean(2)*a[...,3]/255,(0,0),.8)
BX=((352,640,440,728),(366,520,452,592),(492,556,566,630)); P=14; G0=g(J); TT=[G0[b[1]:b[3],b[0]:b[2]] for b in BX]
def off(a):
    r=[]
    for t,(x0,y0,x1,y1) in zip(TT,BX): m=cv2.matchTemplate(g(a)[y0-P:y1+P,x0-P:x1+P],t,cv2.TM_CCOEFF_NORMED); _,v,_,(x,y)=cv2.minMaxLoc(m); r.append((x-P,y-P,v))
    w=np.array([max(x[2],0)**8 for x in r]); return (np.array([x[:2] for x in r])*w[:,None]).sum(0)/w.sum(), max(x[2] for x in r)
tone=lambda a:a[a[...,3]>200][:,:3].mean(0); semi=(J[...,3]>20)&(J[...,3]<160); GC=J[semi][:,:3].mean(0); tj=tone(J); MJ=J[...,3].mean(); tail=[]
O=[off(L(Rt[i])) for i in RT]; ok=[n for n,o in enumerate(O) if o[1]>.67]   # 對不準的格子用前後內插
for n,i in enumerate(RT):
    a=L(Rt[i]); v=O[n][1]; d=np.array([np.interp(n,ok,[O[m][0][c] for m in ok]) for c in (0,1)]); t=(n+1)/len(RT); pre=np.dstack([a[...,:3]*a[...,3:]/255,a[...,3]]); b=cv2.warpAffine(pre,np.float32([[1,0,-d[0]],[0,1,-d[1]]]),(W,H),flags=cv2.INTER_CUBIC).clip(0,255); al=b[...,3:]; rgb=np.where(al>0,b[...,:3]*255/np.maximum(al,1),0); al=al[...,0]/255
    rgb=(rgb*(1+(tj/tone(np.dstack([rgb,al*255]))-1)*t)).clip(0,255)
    gold=((rgb[...,0]>rgb[...,2]+35)&(rgb[...,0]>150)&(al>.5)).astype('float32'); gl=cv2.GaussianBlur(gold,(0,0),7)
    lo,hi=0,2.5   # 柔光強度：最後一格的總透明度要等於待機那一格
    for _ in range(14): k=(lo+hi)/2; m=(1-(1-al)*(1-np.clip(gl*k,0,.75))).mean()*255; lo,hi=(k,hi) if m<MJ else (lo,k)
    ga=np.clip(gl*k*t,0,.75)*(1-al); oa=al+ga; rgb=np.where(oa[...,None]>.004,(rgb*al[...,None]+GC*ga[...,None])/np.maximum(oa[...,None],.004),0); f=f'out/_tmp_cb/r{i:03d}.png'
    Image.fromarray(np.dstack([rgb,oa*255]).clip(0,255).round().astype('uint8')).save(f); tail.append(f); print(i,d.round(1),round(float(v),2),'k',round(k,2))
fr=[align(C[i],f'out/_tmp_cb/{i:03d}.png') for i,_ in CUT]
deliver(A+fr+tail,list(range(19))+[19+n for n,(i,h) in enumerate(CUT) for _ in range(h)]+[19+len(CUT)+n for n in range(len(tail))],'man_misha_ni_rush_v6',0,0,[W,H],False)
