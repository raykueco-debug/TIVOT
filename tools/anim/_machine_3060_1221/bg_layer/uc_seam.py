import sys,glob,cv2,numpy as np
k=sys.argv[1];da=sys.argv[2] if len(sys.argv)>2 else None
O='../../output/bgl/';m=cv2.resize(cv2.imread(f'notes/uc_crown__{k}__base/green.png',0),(384,256))>200
def L(s): return [cv2.resize(cv2.imread(f),(384,256),interpolation=cv2.INTER_AREA)[m].astype(float) for f in sorted(glob.glob(O+s+'_*.png'))]
p=sorted(glob.glob(O+f'uc_crown_{k}_base_s*_ab_*.png'))[0].replace('\\','/').split('/')[-1].split('_ab_')[0]
P=[L(p+'_'+s) for s in('ab','bc','cd')]+[L(da or p+'_da')]
d=lambda a,b:float(np.abs(a-b).mean())
for n,x in zip(('ab','bc','cd','da'),P): print(n,len(x),[round(d(x[i],x[i+1]),1) for i in range(len(x)-1)])
print('da尾 vs ab頭');print(np.array([[d(e,s) for s in P[0][:8]] for e in P[3][-8:]]).round(1))
A=P[0]+P[1][1:]+P[2][1:]
D=np.array([[d(a,b) for b in A] for a in A])
c=sorted((D[e,s],s,e) for s in range(len(A)) for e in range(s+20,len(A)));print('純往前最佳接點',[(round(v,1),s,e) for v,s,e in c[:5]])
