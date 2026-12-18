import os,sys,shutil
from PIL import Image
B='out/enemy_atk'
def frames(d): return sorted(f for f in os.listdir(f'{B}/{d}') if f.startswith('frame_'))
def build(name, segs):
    out=f'{B}/{name}'; shutil.rmtree(out,ignore_errors=True); os.makedirs(out)
    n=0
    for d,start in segs:
        if not os.path.isdir(f'{B}/{d}') or not frames(d): print('skip',d); continue
        for f in frames(d)[start:]:
            im=Image.open(f'{B}/{d}/{f}')
            if im.size!=(1280,720): im=im.convert('RGB').resize((1280,720),Image.LANCZOS)
            im.save(f'{out}/frame_{n:03d}.webp',quality=92); n+=1
    print(name,n)
base=[('gk_crypt_rush_v3',0)]
import itertools
def head(): 
    return [('__v3',0)]
# v3 只取 0..200
os.makedirs(f'{B}/_v3head',exist_ok=True)
for f in frames('gk_crypt_rush_v3')[:201]:
    shutil.copy(f'{B}/gk_crypt_rush_v3/{f}',f'{B}/_v3head/{f}')
build('gk_dash_join_kling',[('_v3head',0),('gk_dash_kling40_v1',0)])
build('gk_dash_join_wan',[('_v3head',0),('gk_dash_201_245',0),('gk_dash_245_265',1),('gk_dash_265_280',1),('gk_dash_280_290',1)])
shutil.rmtree(f'{B}/_v3head')
