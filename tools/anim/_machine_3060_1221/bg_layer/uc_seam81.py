"""81 格往前段找循環：先校正色偏，再找首尾最像（畫面＋動向）的一段；印光流擺幅。用法：uc_seam81.py <格> <Wan前綴>"""
import sys,glob,cv2,numpy as np
k,pre=sys.argv[1:3];W,H=576,384
M=cv2.resize(cv2.imread(f'notes/uc_crown__{k}__base/green.png',0),(W,H))>200
I=[cv2.resize(cv2.imread(f),(W,H),interpolation=cv2.INTER_AREA).astype(np.float32) for f in sorted(glob.glob(f'../../output/bgl/{pre}_*.png'))]
r=I[0][M];X=[(x-x[M].mean(0))*(r.std(0)/x[M].std(0))+r.mean(0) for x in I];q=np.array([x[M] for x in X]);n=len(q)
d=lambda a,b:float(np.abs(a-b).mean());st=[d(q[i],q[i+1]) for i in range(n-1)]
print(n,'步中位',round(float(np.median(st)),2),'色偏',[(I[i][M].mean(0)-r.mean(0)).round(0).tolist() for i in range(0,n,20)])
g=[cv2.cvtColor(x.clip(0,255).astype(np.uint8),cv2.COLOR_BGR2GRAY) for x in X]
for i in range(8,n,8):
    f=np.linalg.norm(cv2.calcOpticalFlowFarneback(g[4],g[i],None,.5,3,15,3,5,1.2,0),axis=2)[M]*1536/W;print(i,'位移px',f.mean().round(1),'p95',np.percentile(f,95).round(1),end='｜')
c=sorted((d(q[e],q[s])+.5*abs(d(q[e],q[s])-d(q[e-1],q[s])) ,round(d(q[e],q[s]),2),s,e) for s in range(3,n-24) for e in range(s+24,n))
print('\n最佳接點（差,起,迄）',[x[1:] for x in c[:6]])
