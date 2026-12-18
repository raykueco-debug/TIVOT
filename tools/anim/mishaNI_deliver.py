"""夢魘米夏 A 衝臉交件（12-17）：A.L. 剪的 misha_ni_A_cut → resources/enemy/anim/man_misha_ni_rush_v1。片框＝遊戲敵窗（照 ws_misha_ni 的取景反推回 1024×1536 畫布）。"""
import json,os,glob,shutil; from PIL import Image
E=json.load(open('out/export/misha_ni_A_cut/export.json',encoding='utf-8')); assert not any(E['xf'])
S=sorted(glob.glob('out/enemy_atk/misha_ni_A/*.webp')); O='C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/anim/man_misha_ni_rush_v1/'
W,H=832,896; k=1.148; s=k*H/1536; x0=(1-k)/2*W+(k*W-1024*s)*.436; y0=((1-k)/2-.0317)*H
shutil.rmtree(O,ignore_errors=True); os.makedirs(O); rc=[]
for n,i in enumerate(E['kept_index']):
    q=Image.open(S[i]).convert('RGBA'); bb=q.getchannel('A').point(lambda v:255*(v>4)).getbbox(); rc.append([bb[0],bb[1],bb[2]-bb[0],bb[3]-bb[1]]); q.crop(bb).save(f'{O}frame_{n:02d}.webp',quality=88,method=6)
json.dump({'canvas':[1024,1536],'box':[round(-x0/s,1),round(-y0/s,1),round(W/s,1),round(H/s,1)],'frames':len(rc),'fps':24,'loop':False,'px':[W,H],'rects':rc,'seq':[n for n,h in enumerate(E['holds']) for _ in range(h)]},open(O+'anim.json','w'))
print(len(rc),sum(E['holds']),rc[:3],sum(os.path.getsize(O+x) for x in os.listdir(O))//1024,'KB')
