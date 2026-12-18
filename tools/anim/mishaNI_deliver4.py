"""夢魘米夏 v3 交件（12-17）：立繪＝misha_ni_stand_v2（氣浪張開）；待機＝misha_ni_I2_cut；A＝misha_ni_A4 全格。片框照新立繪的取景（k／pos／shiftY）換算。"""
import json,os,glob,shutil; from PIL import Image
W,H=832,896; S=581.3/(1172-520); X=437-519*S; Y=725.2-1172*S; k=S*1536/H; p=(X-(1-k)/2*W)/(k*W-1024*S); sh=Y/H-(1-k)/2; print('fit',round(k,4),round(p*100,2),round(sh,4))
G='C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/'; Image.open('C:/Users/Ray Ku/Desktop/TIVOT/resources/_originals/enemy/misha_ni_atk/misha_ni_stand_v2.png').convert('RGBA').save(G+'man_misha_ni_aura.webp',quality=92,method=6)
def deliver(fr,seq,nm,ox,oy,px,loop):
    O=G+'anim/'+nm+'/'; shutil.rmtree(O,ignore_errors=True); os.makedirs(O); rc=[]
    for n,f in enumerate(fr): q=Image.open(f).convert('RGBA'); bb=q.getchannel('A').point(lambda v:255*(v>4)).getbbox(); rc.append([bb[0],bb[1],bb[2]-bb[0],bb[3]-bb[1]]); q.crop(bb).save(f'{O}frame_{n:02d}.webp',quality=86,method=4)
    json.dump({'canvas':[1024,1536],'box':[round((ox-X)/S,1),round((oy-Y)/S,1),round(px[0]/S,1),round(px[1]/S,1)],'frames':len(rc),'fps':24,'loop':loop,'px':px,'rects':rc,'seq':seq},open(O+'anim.json','w')); print(nm,len(rc),len(seq),sum(os.path.getsize(O+x) for x in os.listdir(O))//1024,'KB')
E=json.load(open('out/export/misha_ni_I2_cut/export.json',encoding='utf-8')); I=sorted(glob.glob('out/enemy_atk/misha_ni_I2_foot/*.webp'))
deliver([I[i] for i in E['kept_index']],[n for n,h in enumerate(E['holds']) for _ in range(h)],'man_misha_ni_idle_v3',-64,-224,[960,1120],True)
import sys
if len(sys.argv)<2: sys.exit()
A=sorted(glob.glob('out/enemy_atk/misha_ni_A4/*.webp')); deliver(A,list(range(len(A))),'man_misha_ni_rush_v3',0,0,[W,H],False)
