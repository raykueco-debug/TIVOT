"""米夏 袈裟斬（HappyWan 訂閱版、無浮水印）：斬 AB 73 格 ＋ 收刀 BA 73 格（丟掉重複的接點格）→ 去綠 → chk misha_kesa_full"""
import subprocess,sys,glob,os,shutil
for k in ('AB','BA'): subprocess.run([sys.executable,'-X','utf8','kling_degreen.py',f'in_misha/misha_kesa_{k}_clean.mp4',f'enemy_atk/misha_kesa_{k}'],check=True)
g=lambda k: sorted(glob.glob(f'out/enemy_atk/misha_kesa_{k}/frame_*.webp'))
F=g('AB')+g('BA')[1:]; D='out/enemy_atk/misha_kesa_full'; os.makedirs(D,exist_ok=True)
for i,f in enumerate(F): shutil.copyfile(f,f'{D}/frame_{i:03d}.webp')
print(len(g('AB')),len(g('BA')),len(F))
