"""米夏劈落八支 → out/enemy_atk/misha_parry_*_fwd／_rev：正放（劈完→待機）＋倒放（待機→劈完）。每格的明度色偏用頭胸那一塊對齊第 0 格，全格不裁。"""
from PIL import Image
import numpy as np, cv2, glob, os, shutil, sys
from edge_check import check
L=lambda a:cv2.cvtColor((a[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB)
def stat(a,l): h=(slice(int(a.shape[0]*.12),int(a.shape[0]*.36)),slice(int(a.shape[1]*.38),int(a.shape[1]*.56))); m=a[h][...,3]>220; return np.array([l[h][...,c][m].mean() for c in range(3)])
NAME=dict(A1='正手舉刀',A2='正手劈中',A3='正手到底',A4='正手橫架',B1='反手舉刀',B2='反手劈中',B3='反手到底',B4='反手橫架')
src=np.asarray(Image.open('in_misha/mishaP_idle.png').convert('RGBA').resize((960,997)))
for k in (sys.argv[1:] or NAME):
    f=sorted(glob.glob(f'out/enemy_atk/mishaP_{k}_ret/frame_*.webp'))
    if len(f)<17: print(k,'還沒好'); continue
    A=[np.asarray(Image.open(x).convert('RGBA')).copy() for x in f]; ref=stat(src,L(src)); v=[]; F=f'out/enemy_atk/misha_parry_{k}_fwd'; R=f'out/enemy_atk/misha_parry_{k}_rev'
    for D in (F,R): shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
    for i,a in enumerate(A):
        l=L(a); s=stat(a,l); v.append(round(float(s[0]),1)); d=np.clip(ref-s,-7,7); l+=d; a[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round()
        a[...,:3][a[...,3]==0]=0; Image.fromarray(a).save(f'{F}/frame_{i:03d}.webp',quality=93,method=4)
    for i in range(len(A)): shutil.copy(f'{F}/frame_{len(A)-1-i:03d}.webp',f'{R}/frame_{i:03d}.webp')
    print(k,NAME[k],'明度',v); check(F)
