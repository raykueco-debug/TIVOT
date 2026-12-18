"""夢魘米夏 A v3（12-17）：新站姿起手衝臉 19 格＋血振（GPT 四宮格 misha_ni_chiburi4_v3，真 alpha）→ chk：misha_ni_chiburi（六張）／misha_ni_A3（接好節奏的整支）＋遊戲資源 rush_v2。"""
import json; s=open('mishaNI_chk2.py',encoding='utf-8').read(); exec(s[:s.index("P='C:")].replace("cb=seg('BL','K',9971)+seg('K','A2',9972)[1:]","cb=None"))
g=Image.open('C:/Users/Ray Ku/Desktop/TIVOT/resources/_originals/enemy/misha_ni_atk/misha_ni_chiburi4_v3.png').convert('RGBA'); q0,c0=st(np.asarray(Image.open('in_mishaNI/A2_a.png')).astype('float32'))
bl,sd=[Image.open(f'in_mishaNI/{n}_a.png') for n in ('BL','A2')]; pan=[]
for n in range(4):
    p=g.crop((n%2*512,n//2*767,n%2*512+512,n//2*767+768)); a=np.asarray(p).copy(); f=a[...,3].max(1)>120; fy=np.where((a[...,:3].max(2)<140)&(a[...,3]>200))[0].max(); p=p.resize((441,661),Image.LANCZOS)
    t=Image.new('RGBA',(W,H)); t.paste(p,(209,round(725-fy*.861))); pan.append(fix(np.asarray(t).astype('float32'),q0,c0)); print(n,'foot',fy)
u=[bl]+pan+[sd]; tm=[5,4,2,5,4,1]
def w_(nm,fr):
    D='out/enemy_atk/'+nm; shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
    for i,x in enumerate(fr): x.save(f'{D}/frame_{i:03d}.webp',quality=94,method=2)
w_('misha_ni_chiburi',u); w_('misha_ni_A3',cut+[u[i] for i,n in enumerate(tm) for _ in range(n)])
o=Image.new('RGB',(6*400,431),(70,40,80))
for j,x in enumerate(u): y=x.resize((400,431),Image.LANCZOS); o.paste(y,(j*400,0),y)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/cb4.png')
G='C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/anim/man_misha_ni_rush_v2/'; s=1.148*H/1536; x0=-.074*W+(1.148*W-1024*s)*.436; y0=(-.074-.0317)*H
shutil.rmtree(G,ignore_errors=True); os.makedirs(G); rc=[]; v=cut+u
for n,q in enumerate(v): bb=q.getchannel('A').point(lambda z:255*(z>4)).getbbox(); rc.append([bb[0],bb[1],bb[2]-bb[0],bb[3]-bb[1]]); q.crop(bb).save(f'{G}frame_{n:02d}.webp',quality=88,method=6)
seq=list(range(19))+[19+i for i,n in enumerate(tm) for _ in range(n)]
json.dump({'canvas':[1024,1536],'box':[round(-x0/s,1),round(-y0/s,1),round(W/s,1),round(H/s,1)],'frames':len(rc),'fps':24,'loop':False,'px':[W,H],'rects':rc,'seq':seq},open(G+'anim.json','w')); print(len(rc),len(seq),sum(os.path.getsize(G+x) for x in os.listdir(G))//1024,'KB')
