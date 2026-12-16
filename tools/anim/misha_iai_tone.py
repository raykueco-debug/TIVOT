"""海螺居合片（misha_iai_hailuo_v1）每格往待機的顏色校：白布／膚／金／深藍／皮革各自的中位色（misha_abc_tone 那套），位移跨格平滑，不閃。全格不裁。"""
from PIL import Image; import numpy as np, cv2, glob; import misha_abc_tone as T; from edge_check import check
D='out/enemy_atk/misha_iai_hailuo_v1'; F=sorted(glob.glob(D+'/frame_*.webp')); A=T.rd('A')[4:-4]; ma=T.med(T.LAB(A),A[...,3]>240)
P=[np.asarray(Image.open(f).convert('RGBA')).copy() for f in F]; N=list(ma); S=np.zeros((len(P),len(N),3))
for i,p in enumerate(P):
    l=T.LAB(p); mm=T.med(l,p[...,3]>240); S[i]=[np.clip(ma[n]-mm[n],-9,9) if np.isfinite(mm[n]).all() else 0 for n in N]
k=np.hanning(15); k/=k.sum(); S=np.stack([[np.convolve(np.pad(S[:,a,b],7,'edge'),k,'valid') for b in range(3)] for a in range(len(N))]).transpose(2,0,1)
print({n:S[:,j].mean(0).round(1).tolist() for j,n in enumerate(N)})
for i,(f,p) in enumerate(zip(F,P)):
    l=T.LAB(p); w=T.W(l); hi=np.clip((92-l[...,0])/30,0,1); sh=0
    for j,n in enumerate(N):
        d=S[i,j]*.8; g=np.dstack([hi*.5,np.ones_like(hi),np.ones_like(hi)]) if n in('白布','膚') else 1
        sh=sh+w[n][...,None]*g*d
    l=(l+cv2.GaussianBlur(sh.astype('float32'),(0,0),1)).astype('float32')
    gr=np.clip((-l[...,1]-2)/5,0,1)*np.clip((l[...,2]+1)/4,0,1); l[...,1]+=gr*(1-l[...,1])*.85; l[...,2]*=1-.4*gr
    p[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); p[...,:3][p[...,3]==0]=0; Image.fromarray(p).save(f,quality=93,method=4)
check(D); print(len(F),P[0].shape)
o=Image.new('RGB',(2000,1240),(60,110,90))
for j,i in enumerate((0,24,42,60,63,66,69,84,102,120)): q=Image.open(F[i]).resize((620,620),Image.LANCZOS).crop((110,0,510,620)); o.paste(q,(j%5*400,j//5*620),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f.png')
