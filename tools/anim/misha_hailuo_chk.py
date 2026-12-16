"""海螺綠底片 → animechk：去綠（kling_degreen）、擦掉右下浮水印、另存倒放。 用法：misha_hailuo_chk.py <mp4> <名>"""
import subprocess,sys,glob,os,shutil; from PIL import Image
mp4,n=sys.argv[1:3]; subprocess.run([sys.executable,'-X','utf8','kling_degreen.py',mp4,f'enemy_atk/{n}'],check=True)
D=f'out/enemy_atk/{n}'; F=sorted(glob.glob(D+'/frame_*.webp'))
for f in F:
    im=Image.open(f).convert('RGBA'); w,h=im.size; im.paste((0,0,0,0),(round(w*.585),round(h*.915),w,h)); im.save(f,quality=92)
R=D+'_rev'; shutil.rmtree(R,ignore_errors=True); os.makedirs(R)
for i,f in enumerate(reversed(F)): shutil.copy(f,R+'/'+os.path.basename(F[i]))
