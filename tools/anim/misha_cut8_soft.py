"""米夏 劈落 8 格版「軟收」剪法（12-17 A.L.「你剪剪看 我剪得有點硬」）：揮刀快、揮到底停一拍、收刀補齊、站定再停一拍。在 TIVOT 根目錄跑。
交件 resources/enemy/anim/man_misha_cut8s_<向>_v1/（每格一張＋anim.json 的 seq＝第幾拍播第幾格），同時攤平一份進 chk：enemy_atk/misha_cut8s_<向>。"""
import json, os, shutil
from PIL import Image
T='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/enemy_atk/'; X0,Y0,X1,Y1=-560,-420,1600,1640
BEATS=dict(dl=('dl',[10,11,12,13,13,14,16,17,17]), ur=('ur',[10,11,12,13,14,15,16,17,17]), dr=('dr_v2',[10,11,12,13,13,14,15,16,17,17]), ul=('ul_v2',[10,11,12,13,14,15,16,17,17]))   # 來源全格的格號，一項＝一拍（1/24 秒）
for k,(n,bt) in BEATS.items():
    ix=sorted(set(bt)); O=f'resources/enemy/anim/man_misha_cut8s_{k}_v1/'; C=f'{T}misha_cut8s_{k}/'; os.makedirs(O,exist_ok=True); os.makedirs(C,exist_ok=True); rects=[]
    for i,f in enumerate(ix):
        m=Image.open(f'{T}misha_cut8_{n}/frame_{f:03d}.webp').convert('RGBA'); b=m.getchannel('A').point(lambda t:255*(t>4)).getbbox(); rects.append([b[0],b[1],b[2]-b[0],b[3]-b[1]]); m.crop(b).save(f'{O}frame_{i:02d}.webp',quality=92,method=6)
    json.dump({'canvas':[1024,1536],'box':[X0,Y0,X1-X0,Y1-Y0],'frames':len(ix),'fps':24,'loop':False,'px':list(m.size),'rects':rects,'seq':[ix.index(f) for f in bt]},open(O+'anim.json','w'))
    for i,f in enumerate(bt): shutil.copyfile(f'{T}misha_cut8_{n}/frame_{f:03d}.webp',f'{C}frame_{i:03d}.webp')
    print(k,len(ix),'格',len(bt),'拍',round(len(bt)/24*1000),'ms')
