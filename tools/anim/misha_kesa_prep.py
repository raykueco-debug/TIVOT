"""米夏 雙手袈裟斬 HappyWan 首尾幀（12-17）：正方綠底 1440；p＝站姿身高 780，腳底 1200；敵窗（1.425p×1.54p、腳在 81.1%）全在畫布裡，B 逼近放大、刀尖衝出敵窗與畫布右下角。"""
from PIL import Image, ImageDraw
O='C:/Users/Ray Ku/Desktop/TIVOT/resources/_originals/enemy/'; N,p,foot=1440,780,1200; win=(N/2-1.425*p/2,foot-.811*1.54*p,N/2+1.425*p/2,foot+.189*1.54*p)
def put(f,s,ax,ay,tx,ty,n):
    im=Image.open(f).convert('RGBA'); y=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS); o=Image.new('RGBA',(N,N)); o.paste(y,(round(tx-ax*s),round(ty-ay*s))); b=Image.new('RGBA',(N,N),(0,255,0,255)); b.alpha_composite(o); b=b.convert('RGB'); b.save(O+f'mishaHW_kesa_{n}.png'); return o,b
a=put(O+'misha_ref.webp',p/1514,512,1523,N/2,foot,'A'); b=put(O+'man_misha_kesa_B1.png',1.35,400,818,640,1330,'B')
if __name__=='__main__':
    bg=Image.open('C:/Users/Ray Ku/Desktop/TIVOT/resources/background/undercity/uc_altar_platform_glow.webp').convert('RGBA'); w,h=round(win[2]-win[0]),round(win[3]-win[1]); k=max(w/bg.width,h/bg.height); g=bg.resize((round(bg.width*k),round(bg.height*k))); x=(g.width-w)//2; g=g.crop((x,g.height-h,x+w,g.height))
    s=Image.new('RGB',(w*2+10,h))
    for i,(o,_) in enumerate((a,b)): c=g.copy(); c.alpha_composite(o.crop((round(win[0]),round(win[1]),round(win[0])+w,round(win[1])+h))); s.paste(c.convert('RGB'),(i*(w+10),0))
    s.save(O+'mishaHW_kesa_preview.png')
