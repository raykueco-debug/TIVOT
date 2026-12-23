# 青幕 mp4 → 全格去背、對齊首格色調 → out/enemy_atk/<名>（frame_000.webp…＋meta.json，給 animechk）。用法：mp4_seg.py <mp4> <名>
import os,sys,json,subprocess,numpy as np
os.environ['TIVOT_BG']='cyan'; sys.path.insert(0,os.getcwd())
import tivot_wan as T
from PIL import Image
src,n=sys.argv[1:3]
r=subprocess.run(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=width,height','-of','csv=p=0',src],capture_output=True,text=True).stdout.strip().split(',')
W,H=int(r[0]),int(r[1])
raw=subprocess.run(['ffmpeg','-v','error','-i',src,'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
a=np.frombuffer(raw,np.uint8).reshape(-1,H,W,3)
d=f'out/enemy_atk/{n}';os.makedirs(d,exist_ok=True);F=[]
for i,f in enumerate(a):
    fn=f'frame_{i:03d}.webp';T.key(f.astype(np.float32)).save(f'{d}/{fn}','WEBP',quality=90);F.append(fn)
json.dump({'name':n,'mode':'idle','frames':F,'fps':24,'width':W,'duration_ms':len(F)*1000/24},open(f'{d}/meta.json','w'),indent=1)
print(n,len(F),W,H)
