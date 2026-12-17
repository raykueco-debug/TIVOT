"""米夏 劈落 8 格版交件（12-17 A.L. 剪的 misha_cut8_dl_cut／ur_cut_cut／dr_v2_cut／ul_v2_cut）→ resources/enemy/anim/man_misha_cut8_<向>_v1/。在 TIVOT 根目錄跑。"""
import glob, json, os, sys
from PIL import Image
E='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/export/'; X0,Y0,X1,Y1=-560,-420,1600,1640   # 同 misha_cut8.py 的畫布（立繪座標）
V={'ur':2}   # 重剪過的版號（v1＝misha_cut8_ur_cut，7 格）
ONLY=sys.argv[1:]
for k,n in (('dl','dl'),('ur','ur_cut'),('dr','dr_v2'),('ul','ul_v2')):
    if ONLY and k not in ONLY: continue
    fs=sorted(glob.glob(f'{E}misha_cut8_{n}_cut/frame_*.webp')); O=f'resources/enemy/anim/man_misha_cut8_{k}_v{V.get(k,1)}/'; os.makedirs(O,exist_ok=True); rects=[]
    for i,f in enumerate(fs):
        m=Image.open(f).convert('RGBA'); b=m.getchannel('A').point(lambda t:255*(t>4)).getbbox(); rects.append([b[0],b[1],b[2]-b[0],b[3]-b[1]]); m.crop(b).save(f'{O}frame_{i:02d}.webp',quality=92,method=6)
    json.dump({'canvas':[1024,1536],'box':[X0,Y0,X1-X0,Y1-Y0],'frames':len(fs),'fps':24,'loop':False,'px':list(m.size),'rects':rects},open(O+'anim.json','w')); print(k,len(fs),m.size,sum(os.path.getsize(x) for x in glob.glob(O+'*'))//1024,'KB')
