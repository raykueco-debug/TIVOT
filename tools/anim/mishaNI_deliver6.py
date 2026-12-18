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
# A v5：血振由副理剪（12-17 A.L.「血振不太滿意 給副理剪看看」）。格＝misha_ni_chiburi_w3 的 0 起編號，[格, 拍]
CUT=[(0,7),(4,1),(7,1),(10,1),(12,1),(14,1),(16,1),(18,2),(19,1),(20,1),(25,1),(28,1),(31,1),(34,1),(37,1),(39,1),(42,1),(44,1),(46,1),(47,1)]
I0=np.float32([[1,0,0],[0,1,0]]); M1=MT.copy(); C=sorted(glob.glob('out/enemy_atk/misha_ni_chiburi_w3/*.webp')); A=sorted(glob.glob('out/enemy_atk/misha_ni_A6/*.webp'))[:19]; os.makedirs('out/_tmp_cb',exist_ok=True); fr=[]
for i,_ in CUT: t=min(1,max(0,(i-36)/12)); MT=(M1*(1-t)+I0*t).astype('float32'); fr.append(align(C[i],f'out/_tmp_cb/{i:03d}.png'))   # 36 之後畫面自己走回待機站位，校正跟著收掉
D='out/enemy_atk/misha_ni_chiburi_vp'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D); n=0
for f,(i,h) in zip(fr,CUT):
    for _ in range(h if i else 2): Image.open(f).save(f'{D}/frame_{n:03d}.webp',quality=94); n+=1
o=Image.new('RGB',(7*300,3*323),(70,40,80))
for j,f in enumerate(fr+['in_mishaNI/A3_a.png']): q=Image.open(f).convert('RGBA').resize((300,323),Image.LANCZOS); o.paste(q,(j%7*300,j//7*323),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/vp.png')
deliver(A+fr,list(range(19))+[19+n for n,(i,h) in enumerate(CUT) for _ in range(h)],'man_misha_ni_rush_v5',0,0,[W,H],False)
