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
# A v4：衝臉 19 格（misha_ni_A6 前段）＋血振 A.L. 剪的 misha_ni_chiburi_w3_cut
E=json.load(open('out/export/misha_ni_chiburi_w3_cut/export.json',encoding='utf-8')); assert not any(E['xf'])
A=sorted(glob.glob('out/enemy_atk/misha_ni_A6/*.webp'))[:19]; C=sorted(glob.glob('out/enemy_atk/misha_ni_chiburi_w3/*.webp'))
# 血振第一格在刃光全白底下多停 7 拍，白光退掉才開始甩（A.L. 剪的 7 拍不動）
os.makedirs('out/_tmp_cb',exist_ok=True); deliver(A+[align(C[i],f'out/_tmp_cb/{i:03d}.png') for i in E['kept_index']],list(range(19))+[19]*7+[19+n for n,h in enumerate(E['holds']) for _ in range(h)],'man_misha_ni_rush_v4',0,0,[W,H],False)
