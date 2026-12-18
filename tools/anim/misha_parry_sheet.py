import sys,glob,os; from PIL import Image
out=sys.argv[1]; N=sys.argv[2:]; o=Image.new('RGBA',(9*266,len(N)*372),(60,110,90,255))
for j,n in enumerate(N):
    f=sorted(glob.glob(f'out/enemy_atk/{n}/frame_*.webp')); print(n,len(f),Image.open(f[0]).size)
    for i in range(9): o.alpha_composite(Image.open(f[min(len(f)-1,i*2)]).convert('RGBA').resize((266,372)),(i*266,j*372))
o.convert('RGB').save(out)
