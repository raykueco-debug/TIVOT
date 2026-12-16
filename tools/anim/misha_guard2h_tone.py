"""格擋圖 v6 → v7：分材質（金／藏青／白衣／皮革／膚／髮）把平均色與對比校到遊戲立繪 man_misha，再擺進劈落共用畫布出 Wan 輸入。"""
from PIL import Image
import numpy as np, cv2, sys
D='resources/enemy/_misha_battle/'; S=r'C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/'; W=r'C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/in_misha/'
def L(p): a=np.asarray(Image.open(p).convert('RGBA')).astype('float32'); return cv2.cvtColor(a[...,:3]/255,cv2.COLOR_RGB2LAB),a[...,3]
def masks(l,al,head,face):
    H,A,B=l[...,0],l[...,1],l[...,2]; C=np.hypot(A,B); Y,X=np.mgrid[:l.shape[0],:l.shape[1]]
    hb=(X>head[0])&(X<head[2])&(Y>head[1])&(Y<head[3]); fb=(X>face[0])&(X<face[2])&(Y>face[1])&(Y<face[3]); on=al>250
    return dict(skin=on&fb&(H>62)&(B>6)&(A>3),hair=on&hb&~(fb&(B>6))&(H>45)&(B<2),gold=on&~fb&(H>38)&(B>14)&(C>16),navy=on&~fb&(H<42)&(H>8)&(B<-3),white=on&~hb&(H>70)&(C<14),leather=on&~hb&(H<42)&(H>8)&(B>=-2)&(C<18))
r,ra=L('resources/enemy/man_misha.webp'); g,ga=L(D+'misha_guard2h_v6.png')
R=masks(r,ra,(450,0,650,190),(490,90,620,200)); G=masks(g,ga,(570,200,775,400),(610,330,740,432))
w=[];t=[]
for k in R:
    rs,gs=r[R[k]],g[G[k]]; mr,mg=rs.mean(0),gs.mean(0); q=np.clip(rs.std(0)/gs.std(0),.65,1.2); print(k,len(rs),len(gs),mg.round(1),'→',mr.round(1),q.round(2))
    m=cv2.GaussianBlur(G[k].astype('float32'),(0,0),1.6)+1e-4; w.append(m*(1.0)); t.append((g-mg)*q+mr)
w=np.stack(w); T=w.sum(0); d=sum(a[...,None]*(b-g) for a,b in zip(w,t))/np.maximum(T,.35)[...,None]
Y,X=np.mgrid[:g.shape[0],:g.shape[1]]; keep=np.ones(T.shape,'float32'); iris=(Y>352)&(Y<395)&(X>628)&(X<742)&(g[...,2]<-5); keep[cv2.dilate(iris.astype('uint8'),np.ones((3,3)))>0]=.3   # 虹膜不動
sw=(X>545)&(Y>395)&(Y<480)&(np.hypot(g[...,1],g[...,2])<16)&(g[...,0]>52)&(X>1010); keep[sw]=.3
o=np.clip(g+d*keep[...,None],[0,-127,-127],[100,127,127]).astype('float32'); rgb=(np.clip(cv2.cvtColor(o,cv2.COLOR_LAB2RGB),0,1)*255).round().astype('uint8')
im=Image.fromarray(np.dstack([rgb,ga.astype('uint8')])); im.save(D+'misha_guard2h_v7.png')
# 共用畫布（立繪座標＋(640,600)）：頭寬對齊、頭 x 對齊、前腳底對齊 1528
K=1.0; c=Image.new('RGBA',(2400,2400),(0,0,0,0)); q=im.resize((round(im.width*K),round(im.height*K)),Image.LANCZOS); c.alpha_composite(q,(round(640+552-674*K),round(600+1528-1445*K))); c.save(D+'misha_guard2h_canvas.webp',lossless=True)
z=c.crop((340,335,2140,2204)).resize((1664,1728),Image.LANCZOS); print('畫框內',z.getchannel('A').point(lambda v:255*(v>30)).getbbox())
for x in (0,1663):
    for y in (0,1727): z.putpixel((x,y),(0,255,0,255))
z.save(W+'mishaP_G.png')
a=Image.open(W+'mishaP_idle.png'); v=Image.new('RGBA',(1664,864),(60,110,90,255)); v.alpha_composite(a.resize((832,864))); v.alpha_composite(z.resize((832,864)),(832,0)); v.convert('RGB').save(S+'f.png')
g2=Image.new('RGBA',im.size,(60,110,90,255)); g2.alpha_composite(im); g2.convert('RGB').save(D+'misha_guard2h_v7_preview.jpg',quality=93)
