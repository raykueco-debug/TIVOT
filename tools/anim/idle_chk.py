# 待機片驗收：量頭／脖子／肩膀動了多少，出抽格圖。用法：idle_chk.py <格資料夾> <輸出png>
import sys,glob,numpy as np
from PIL import Image
I=[Image.open(f).convert('RGBA') for f in sorted(glob.glob(sys.argv[1]+'/frame_*.webp'))]
A=[np.asarray(i)[...,3].astype(float) for i in I]; ys=np.where(A[0].max(1)>60)[0]; T,B=ys[0],ys[-1]; h=B-T
for n,a,b in (('head x',0,.15),('neck x',.2,.45)):
  v=[(x[int(T+h*a):int(T+h*b)].sum(0)*np.arange(x.shape[1])).sum()/max(1,x[int(T+h*a):int(T+h*b)].sum()) for x in A]; print(n,round(max(v)-min(v),1))
t=[int(np.where((x>60).sum(1)>3)[0][0]) for x in A]; print('head top y',max(t)-min(t),t[::5])
w=[int((x[int(T+h*.5):int(T+h*.75)]>60).sum()) for x in A]; print('chest area %',round((max(w)-min(w))/w[0]*100,1),[round(q/w[0]*100,1) for q in w[::5]])
c=Image.new('RGB',(240*6,360*2),(60,60,60))
for k in range(12):
  m=I[k*len(I)//12].resize((240,360)); c.paste(m,(k%6*240,k//6*360),m)
c.save(sys.argv[2])
