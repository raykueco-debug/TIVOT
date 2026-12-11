# 綁腳骨擺姿勢（REARGUARD prep_char.py 的蜘蛛版，numpy 直接改 GLB 頂點，格式原封不動）
#   1. 身體半寬以外的頂點用三角形連通性分成一隻一隻腳
#   2. 挑出要擺的腳（--pick：質心 z 上限、最低 y 上限）
#   3. 每隻腳一根骨：髖＝最靠中線那一圈的平均；權重沿骨長 smoothstep（髖附近 0→外側 1，接縫不撕）
#   4. 繞髖的橫軸（x 軸）轉 --deg 度（正＝往後上翻），法線同轉；寫成新檔 <out>.glb／<out>_lo.glb，圖集複製一份
#   5. 權重寫進頂點色的 alpha（255−w×127，仍 >0.5 ⇒ 照吃貼圖）：drg3d.js 蜘蛛步態讀它，綁過骨的腳不走、不吃身體波（不再用位置猜）
# 用法：py tools/sky3d/rig_legs.py <資料夾> <新前綴> --deg <角> [--zmin 0.4|--zmax -0.2 挑前／後那對] [--ymax -0.5] [--preview out.png]
#   --src＝從哪一組讀（可接力：先翻前腳存 A，再 --src A 翻後腳存 B）
#   骨蕨懸刺者（12-11 Ray「這不是還垂著嗎」：前後兩對垂腳正面看疊在一起，兩對都要舉）：
#     rig_legs.py D mon3d_rigF --hw 0.2 --zmin 0.4 --deg -150      （前腳往前上舉）
#     rig_legs.py D mon3d_rig2 --src mon3d_rigF --hw 0.2 --zmax -0.2 --deg 150   （後腳往後上舉）
import sys, json, struct, shutil, argparse, numpy as np
ap=argparse.ArgumentParser(); ap.add_argument('dir'); ap.add_argument('out'); ap.add_argument('--deg',type=float,default=-110)
ap.add_argument('--spread',type=float,default=0); ap.add_argument('--zmax',type=float,default=9); ap.add_argument('--zmin',type=float,default=-9); ap.add_argument('--ymax',type=float,default=-0.5)
ap.add_argument('--hw',type=float,default=0.15); ap.add_argument('--blend',type=float,default=0.10); ap.add_argument('--preview'); ap.add_argument('--src',default='mon3d')
a=ap.parse_args()

def rd(p):
    b=bytearray(open(p,'rb').read()); jl=struct.unpack_from('<I',b,12)[0]; J=json.loads(b[20:20+jl]); bo=20+jl+8
    pr=J['meshes'][0]['primitives'][0]
    def acc(i,dt,nc):
        A=J['accessors'][i]; V=J['bufferViews'][A['bufferView']]; off=bo+V.get('byteOffset',0)+A.get('byteOffset',0)
        return off, np.frombuffer(bytes(b[off:off+A['count']*nc*np.dtype(dt).itemsize]),dt).reshape(-1,nc) if nc>1 else np.frombuffer(bytes(b[off:off+A['count']*np.dtype(dt).itemsize]),dt)
    po,P=acc(pr['attributes']['POSITION'],np.float32,3); no,N=acc(pr['attributes']['NORMAL'],np.float32,3)
    co,C=acc(pr['attributes']['COLOR_0'],np.uint8,4)
    it={5123:np.uint16,5125:np.uint32}[J['accessors'][pr['indices']]['componentType']]; _,I=acc(pr['indices'],it,1)
    return b,J,jl,pr,po,P.copy(),no,N.copy(),I.reshape(-1,3).astype(np.int64),co,C.copy()

def comps(P,I,hw):
    keep=np.abs(P[:,0])>hw; par=np.arange(len(P))
    def f(i):
        while par[i]!=i: par[i]=par[par[i]]; i=par[i]
        return i
    for t in I:
        for u,v in ((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):
            if keep[u] and keep[v]:
                ru,rv=f(u),f(v)
                if ru!=rv: par[ru]=rv
    root=np.array([f(i) for i in range(len(P))]); root[~keep]=-1; return root

def rig(p,outp,log):
    b,J,jl,pr,po,P,no,N,I,co,C=rd(p); R=comps(P,I,a.hw); legs=[]
    for r in np.unique(R[R>=0]):
        m=R==r
        if m.sum()<30: continue
        c=P[m].mean(0)
        if a.zmin<c[2]<a.zmax and P[m][:,1].min()<a.ymax: legs.append(m)
    log(f'{p}: 腳 {len(legs)} 隻 '+' '.join(f'n={m.sum()} 質心{P[m].mean(0).round(2)}' for m in legs))
    for m in legs:
        Q=P[m]; ax=np.abs(Q[:,0]); hip=Q[ax<np.quantile(ax,0.1)].mean(0); far=Q[np.argmax(np.linalg.norm(Q-hip,axis=1))]
        d=far-hip; L=np.linalg.norm(d); d/=L
        t=np.clip(((Q-hip)@d)/a.blend,0,1); w=t*t*(3-2*t)
        sd=np.sign(hip[0])
        def rot(v,ang,axis):   # 每點自己的角度（權重×總角）＝剛性＋根部平滑
            k=axis/np.linalg.norm(axis); c=np.cos(ang)[:,None]; s=np.sin(ang)[:,None]
            return v*c+np.cross(k,v)*s+np.outer(v@k,k)*(1-c)
        ang=np.radians(a.deg)*w
        V=rot(Q-hip,ang,np.array([1.0,0,0])); Nn=rot(N[m],ang,np.array([1.0,0,0]))
        if a.spread:   # 往外張：繞前後軸
            ang2=np.radians(a.spread)*w*sd; V=rot(V,ang2,np.array([0,0,1.0])); Nn=rot(Nn,ang2,np.array([0,0,1.0]))
        P[m]=V+hip; N[m]=Nn; C[np.where(m)[0],3]=np.minimum(C[m][:,3],255-np.round(w*127)).astype(np.uint8)
        log(f'  髖{hip.round(3)} 尖{far.round(3)}→{(rot((far-hip)[None],np.radians([a.deg]),np.array([1.0,0,0]))[0]+hip).round(3)}')
    b[po:po+P.nbytes]=P.astype(np.float32).tobytes(); b[no:no+N.nbytes]=N.astype(np.float32).tobytes(); b[co:co+C.nbytes]=C.tobytes()
    A=J['accessors'][pr['attributes']['POSITION']]
    if 'min' in A:
        A['min']=P.min(0).tolist(); A['max']=P.max(0).tolist()
        js=json.dumps(J,separators=(',',':')).encode(); js+=b' '*((-len(js))%4)
        b=b[:12]+struct.pack('<I',len(js))+b'JSON'+js+b[20+jl:]; struct.pack_into('<I',b,8,len(b))
    open(outp,'wb').write(b); return P

import os
D=a.dir.rstrip('/')+'/'
for suf in ('','_lo'):
    src=D+a.src+suf+'.glb'
    if os.path.exists(src): Pl=rig(src,D+a.out+suf+'.glb',print)
if os.path.exists(D+'mon3d_atlas.webp') and a.out!=a.src: shutil.copyfile(D+'mon3d_atlas.webp',D+a.out+'_atlas.webp')
if a.preview:
    from PIL import Image,ImageDraw
    S=300; im=Image.new('RGB',(S*3,S),(30,30,40)); d=ImageDraw.Draw(im)
    for c,(i,j,t) in enumerate([(0,2,'top x-z'),(0,1,'front x-y'),(2,1,'side z-y')]):
        for v in Pl: d.point((c*S+S/2+v[i]*S*0.45, S/2-v[j]*S*0.45),fill=(220,200,180))
        d.text((c*S+4,4),t,fill=(255,255,255))
    im.save(a.preview)
