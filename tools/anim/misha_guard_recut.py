"""米夏劈落再剪（12-16 A.L.：man_misha_guard_*_v1_cut 六支）→ man_misha_guard_<n>_v2/：照 kept_index 直接複製 v1 的格（不重壓），並印出劈中格的新編號。"""
import json, os, shutil
E='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/export/'; A='resources/enemy/anim/man_misha_guard_'
HIT=dict(A2s=1,B2w=3,A3=0,A3s=3,B1=0,A2f=3)   # v1 的劈中格
for n,h in HIT.items():
    e=json.load(open(f'{E}man_misha_guard_{n}_v1_cut/export.json')); k=e['kept_index']; assert set(e['holds'])=={1} and not any(e['xf'])
    s,d=f'{A}{n}_v1/',f'{A}{n}_v2/'; os.makedirs(d,exist_ok=True); j=json.load(open(s+'anim.json'))
    for i,q in enumerate(k): shutil.copy(f'{s}frame_{q:02d}.webp',f'{d}frame_{i:02d}.webp')
    j['frames']=len(k); j['fps']=e['fps']; json.dump(j,open(d+'anim.json','w')); print(n,len(k),'格，劈中格',h,'→',k.index(h))
