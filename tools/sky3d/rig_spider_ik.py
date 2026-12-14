# 蜘蛛腳綁骨（12-14 A.L.：「動作太軟了…去找骨架參考」）：每隻腳兩根剛體骨（大腿 髖→膝、小腿 膝→腳尖），
# 由 drg3d.js 用 IK＋交替四足步態（L1 R2 L3 R4 ／ R1 L2 R3 L4，著地 >60%）驅動。
#   1. 身體半寬以外的頂點用三角形連通性分成一隻一隻腳（同 rig_legs.py）；太大塊（兩隻黏在一起）按方位角再切
#   2. 每隻腳：髖＝最靠中線那一圈的平均、腳尖＝離髖最遠、膝＝髖→腳尖連線上方最高（離連線最遠）那一點
#   3. 頂點分骨：比「到大腿線段」「到小腿線段」的距離；膝蓋附近 ±blend 內兩根混合（不撕）；髖附近與身體混合
#   4. 寫 <檔>_ik.json：legs＝[{hip,knee,tip,side,idx}]（idx＝前到後 0..3）、bw＝每頂點 3 bytes（骨A, 骨B, 權重B×255）base64
#      骨號：0＝身體、1+2i＝第 i 隻腳的大腿、2+2i＝小腿（i＝0..7：左 0..3 前→後、右 4..7 前→後）
# 用法：py tools/sky3d/rig_spider_ik.py <資料夾> [--file mon3d] [--hw 0.25] [--preview out.png]
import sys, json, struct, base64, argparse, numpy as np
ap=argparse.ArgumentParser(); ap.add_argument('dir'); ap.add_argument('--file',default='mon3d'); ap.add_argument('--hw',type=float,default=0.25)
ap.add_argument('--blend',type=float,default=0.05); ap.add_argument('--hipblend',type=float,default=0.06); ap.add_argument('--preview')
a=ap.parse_args()

def rd(p):
    b=open(p,'rb').read(); jl=struct.unpack('<I',b[12:16])[0]; J=json.loads(b[20:20+jl]); bn=b[20+jl+8:]
    pr=J['meshes'][0]['primitives'][0]
    def acc(i):
        A=J['accessors'][i]; V=J['bufferViews'][A['bufferView']]; o=V.get('byteOffset',0)+A.get('byteOffset',0)
        dt={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}[A['componentType']]; n={'SCALAR':1,'VEC3':3,'VEC4':4}[A['type']]
        return np.frombuffer(bn,dt,A['count']*n,o).reshape(-1,n)
    return acc(pr['attributes']['POSITION']).astype(float), acc(pr['indices']).reshape(-1,3).astype(np.int64)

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

def segdist(Q,A,B):
    d=B-A; t=np.clip(((Q-A)@d)/max(d@d,1e-9),0,1); return np.linalg.norm(Q-(A+t[:,None]*d),axis=1), t

def rig(path, log):
    P,I=rd(path); R=comps(P,I,a.hw)
    groups=[]
    for r in np.unique(R[R>=0]):
        m=R==r
        if m.sum()>=40: groups.append(m)
    # 每一側按「腳尖方位角」分：預期每側 4 隻。黏在一起的塊用腳尖方位角的 k-means 切開
    legs=[]
    for sd in (1,-1):
        G=[m for m in groups if np.sign(P[m][:,0].mean())==sd]
        if not G: continue
        allm=np.zeros(len(P),bool)
        for m in G: allm|=m
        idx=np.where(allm)[0]; Q=P[idx]
        # 方位角（從身體中心看，xz 平面）：前＝+z
        ang=np.arctan2(Q[:,2], np.abs(Q[:,0]))
        # 只拿離身體夠遠的點定群心（腳的外段比較分得開）
        far=np.hypot(Q[:,0],Q[:,2])>np.quantile(np.hypot(Q[:,0],Q[:,2]),0.5)
        cs=np.quantile(ang[far],[0.12,0.37,0.63,0.88])
        for _ in range(30):
            lab=np.argmin(np.abs(ang[far][:,None]-cs[None]),1)
            cs=np.array([ang[far][lab==k].mean() if (lab==k).any() else cs[k] for k in range(4)])
        lab=np.argmin(np.abs(ang[:,None]-cs[None]),1)
        order=np.argsort(-cs)   # 前（角度大）→後
        for rank,k in enumerate(order):
            m=np.zeros(len(P),bool); m[idx[lab==k]]=True; legs.append((sd,rank,m))
    out=[]; bone=np.zeros((len(P),3),np.float32)   # 骨A, 骨B, 權重B
    for sd,rank,m in legs:
        Q=P[m]; ax=np.abs(Q[:,0])
        hip=Q[ax<np.quantile(ax,0.06)].mean(0)
        # 主軸（xz 平面 PCA）：離軸太遠的點＝Hunyuan 殘片，不拿來定腳尖／膝
        V=(Q-hip)[:,[0,2]]; ok=np.ones(len(Q),bool)
        for _ in range(3):
            w_,u_=np.linalg.eigh(np.cov(V[ok].T)); ax2=u_[:,-1]
            if ax2@V[ok].mean(0)<0: ax2=-ax2
            off=np.abs(V@np.array([-ax2[1],ax2[0]])); ok=off<max(0.05,np.quantile(off[ok],0.85)*1.6)
        pr=V@ax2; ok&=pr>0
        cand=np.where(ok)[0]; far=cand[np.argsort(-pr[cand])[:8]]
        tip=Q[far].mean(0)
        d,t=segdist(Q,hip,tip); d=np.where(ok,d,0)
        up=(Q[:,1]-(hip[1]+t*(tip[1]-hip[1])))   # 連線上方多高
        sc=d*(up>0)*(t>0.15)*(t<0.85)
        knee=Q[np.argsort(-sc)[:12]].mean(0)
        li=(0 if sd>0 else 4)+rank; bA=1+2*li; bB=2+2*li
        d1,t1=segdist(Q,hip,knee); d2,t2=segdist(Q,knee,tip)
        # 分骨：離哪根近就跟哪根；膝蓋附近（到膝的距離 < blend）兩根平滑混合
        dk=np.linalg.norm(Q-knee,axis=1)
        prim=np.where(d1<=d2,bA,bB)
        w=np.zeros(len(Q))
        nearK=dk<a.blend
        # 混合：沿 髖→腳尖 的投影在膝那一點的兩側過渡
        dir_=(tip-hip)/np.linalg.norm(tip-hip); s=(Q-knee)@dir_
        wk=np.clip(0.5+s/(2*a.blend),0,1)
        ii=np.where(m)[0]
        A=np.where(nearK,bA,prim); B=np.where(nearK,bB,prim); W=np.where(nearK,wk,0.0)
        # 髖附近：身體(0)與大腿混合
        dh=(Q-hip)@dir_
        hz=(A==bA)&(dh<a.hipblend)
        wh=np.clip(dh/a.hipblend,0,1)
        A=np.where(hz,0,A); B=np.where(hz,bA,B); W=np.where(hz,wh,W)
        bone[ii,0]=A; bone[ii,1]=B; bone[ii,2]=W
        out.append({'i':li,'side':int(sd),'rank':int(rank),'hip':hip.round(4).tolist(),'knee':knee.round(4).tolist(),'tip':tip.round(4).tolist(),'n':int(m.sum())})
        log(f'  腳{li} 側{sd:+d} 第{rank} n={m.sum()} 髖{hip.round(2)} 膝{knee.round(2)} 尖{tip.round(2)}')
    bw=np.stack([bone[:,0],bone[:,1],np.round(bone[:,2]*255)],1).astype(np.uint8)
    js={'legs':sorted(out,key=lambda o:o['i']),'bw':base64.b64encode(bw.tobytes()).decode()}
    op=path[:-4]+'_ik.json'; open(op,'w').write(json.dumps(js)); log(f'{op}: 腳 {len(out)} 隻')
    return P,bone,out

import os
D=a.dir.rstrip('/')+'/'
res=None
for suf in ('','_lo'):
    p=D+a.file+suf+'.glb'
    if os.path.exists(p): r=rig(p,print); res=res or r
if a.preview and res:
    from PIL import Image,ImageDraw
    P,bone,legs=res; S=400; im=Image.new('RGB',(S*2,S),(30,30,40)); d=ImageDraw.Draw(im)
    pal=[(255,80,80),(255,180,60),(240,240,80),(120,230,90),(80,200,255),(120,120,255),(220,110,255),(255,120,200)]
    for c,(i,j,t) in enumerate([(0,2,'top x-z'),(0,1,'front x-y')]):
        for k in range(len(P)):
            b=int(bone[k,0] if bone[k,2]<0.5 else bone[k,1])
            col=(150,150,150) if b==0 else tuple(int(v*(1.0 if b%2 else 0.55)) for v in pal[(b-1)//2])
            x=c*S+S/2+P[k,i]*S*0.48; y=S/2-P[k,j]*S*0.48; d.point((x,y),fill=col)
        for L in legs:
            pts=[(c*S+S/2+L[q][i]*S*0.48, S/2-L[q][j]*S*0.48) for q in ('hip','knee','tip')]
            d.line(pts,fill=(255,255,255),width=2)
        d.text((c*S+6,6),t,fill=(255,255,255))
    im.save(a.preview); print('preview',a.preview)
