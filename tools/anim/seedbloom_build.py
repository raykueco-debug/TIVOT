"""寄生種子的花藤素材（12-15）：GPT 的 16 格表 → 演出窗開花 2 組 ×16 格、束藤 16 段。
   在 ComfyUI 的 venv 跑（要 torch＋spandrel）：../ComfyUI-master/.venv/Scripts/python.exe tools/anim/seedbloom_build.py
   來源 resources/enemy/_tree_dragon/seedbloom/：A3＝GPT 重製的真透明表、B＝GPT 給的透明 GIF、V2＝束藤表。"""
import os, numpy as np, torch
from PIL import Image
from scipy import ndimage as ni
from spandrel import ModelLoader
S='resources/enemy/_tree_dragon/seedbloom/'; OUT='resources/effects/seedbloom/'; os.makedirs(OUT,exist_ok=True)
net=ModelLoader().load_from_file('../ComfyUI-master/models/upscale_models/4x-UltraSharp.pth').eval(); dev='cuda' if torch.cuda.is_available() else 'cpu'; net.to(dev)
def up(a):   # HxWx3 0..1 → 4x
    with torch.no_grad(): return net(torch.from_numpy(a.astype('f4')).permute(2,0,1)[None].to(dev)).clamp(0,1)[0].permute(1,2,0).cpu().numpy()
def big(im,size,lo,hi,pad=0):
    a=np.array(im.convert('RGBA')).astype('f4')/255; al=np.clip((a[...,3]-lo)/(hi-lo),0,1)
    idx=ni.distance_transform_edt(al<0.85,return_distances=False,return_indices=True); rgb=a[...,:3][idx[0],idx[1]]   # 透明處填旁邊的實色，放大時邊緣不吃到底色
    p=8; R=up(np.pad(rgb,((p,p),(p,p),(0,0)),'edge'))[p*4:-p*4,p*4:-p*4]; A=up(np.pad(np.repeat(al[...,None],3,2),((p,p),(p,p),(0,0)),'edge'))[p*4:-p*4,p*4:-p*4].mean(2)
    o=np.dstack([R,A]); o[...,:3]*=o[...,3:]   # 預乘後縮，免白邊
    o=np.dstack([np.array(Image.fromarray(o[...,k]).resize(size,Image.LANCZOS)) for k in range(4)]); A=np.clip(o[...,3],0,1); A[A<0.04]=0
    return np.dstack([np.clip(o[...,:3]/np.maximum(A,1e-3)[...,None],0,1),A])
def save(o,n): Image.fromarray((o*255+0.5).astype('u1'),'RGBA').save(OUT+n,quality=84,method=6)
Z=720; sheet=Image.open(S+'seedbloom_A3.png'); gif=Image.open(S+'seedbloom_B.png'); ref=None
for k in range(16):
    c,r=k%4,k//4; x,y=round(c*313.5)+5,round(r*313.5)+5
    a=big(sheet.crop((x,y,x+304,y+304)),(Z,Z),0.12,0.85); save(a,f'bloom_a_{k:02d}.webp')
    if k==8: m=(a[...,3]>.9)&(a[...,0]<a[...,1]*1.7); ref=a[m][:,:3]
    gif.seek(k); save(big(gif.convert('RGBA').crop((3,3,308,308)),(Z,Z),0.1,0.9),f'bloom_b_{k:02d}.webp')
v=Image.open(S+'seedbloom_V2.png')
for k in range(16):
    c,r=k%2,k//2; x=15 if c==0 else 782
    o=big(v.crop((x,r*128+2,x+740,r*128+126)),(1110,186),0.1,0.85); q=o[...,:3]
    pink=(q.min(2)>0.42)&(q[...,2]>q[...,1]*0.80)&(q.max(2)>0.6); pink=ni.gaussian_filter(ni.binary_dilation(pink,iterations=2).astype('f4'),1.2)[...,None] if k in (9,14) else 0   # 粉白的小花苞染成同一種血紅
    m=o[...,3]>.9; t=np.clip((q-q[m].mean(0))/q[m].std(0)*ref.std(0)+ref.mean(0),0,1); L=q.mean(2,keepdims=True); red=np.clip(L*np.array([0.86,0.20,0.22]),0,1)
    o[...,:3]=t*(1-pink)*np.array([0.708, 0.707, 0.816])+red*pink;   # 再壓到跟 B 組花藤同一個亮度
    save(o,f'vine_{k:02d}.webp')
print(sum(os.path.getsize(OUT+f) for f in os.listdir(OUT))//1024,'KB')
