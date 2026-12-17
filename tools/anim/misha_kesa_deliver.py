"""米夏 A 雙手袈裟斬交件（12-17）：A.L. 剪的 misha_kesa_full_cut → resources/enemy/anim/man_misha_kesa_v1。站姿色階對齊原立繪（整支同一組增益）。"""
import json,os,glob,shutil; from PIL import Image; import numpy as np
E=json.load(open('out/export/misha_kesa_full_cut/export.json',encoding='utf-8')); assert not any(E['xf'])
S=sorted(glob.glob('out/enemy_atk/misha_kesa_full/*.webp')); T='C:/Users/Ray Ku/Desktop/TIVOT/resources/'; O=T+'enemy/anim/man_misha_kesa_v1/'
N=960; K=780/1514*N/1440; X0,Y0=512-N/2/K,1523-1200*N/1440/K
r=Image.open(T+'_originals/enemy/misha_ref.webp').convert('RGBA'); r=r.resize((round(1024*K),round(1536*K)),Image.LANCZOS); st=lambda im:(lambda a:(a[a[...,3]>200][:,:3].astype(float)))(np.array(im)); a,b=st(r),st(Image.open(S[0]).convert('RGBA')); G=a.mean(0)/b.mean(0); print('立繪',a.mean(0).round(1),a.std(0).round(1),'片',b.mean(0).round(1),b.std(0).round(1),'增益',G.round(3))
shutil.rmtree(O,ignore_errors=True); os.makedirs(O); rc=[]
for n,k in enumerate(E['kept_index']):
    q=np.array(Image.open(S[k]).convert('RGBA')).astype('float32'); q[...,:3]=np.clip(q[...,:3]*G,0,255); q=Image.fromarray(q.round().astype('uint8')); bb=q.getchannel('A').point(lambda v:255*(v>4)).getbbox(); rc.append([bb[0],bb[1],bb[2]-bb[0],bb[3]-bb[1]]); q.crop(bb).save(f'{O}frame_{n:02d}.webp',quality=88,method=6)
json.dump({'canvas':[1024,1536],'box':[round(X0,1),round(Y0,1),round(N/K,1),round(N/K,1)],'frames':len(rc),'fps':24,'loop':False,'px':[N,N],'rects':rc,'seq':[n for n,h in enumerate(E['holds']) for _ in range(h)]},open(O+'anim.json','w'))
pos=lambda k:sum(E['holds'][:E['kept_index'].index(k)]); print('拍',sum(E['holds']),'23→',pos(23),'88→',pos(88),'46-49→',[pos(k) for k in (46,47,48,49)],'KB',sum(os.path.getsize(O+x) for x in os.listdir(O))//1024)
o=Image.new('RGB',(2400,600),(20,20,60))
for i,k in enumerate((46,47,48,49)): q=Image.open(S[k]).convert('RGBA').resize((600,600)); o.paste(q,(i*600,0),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/hit.png')
