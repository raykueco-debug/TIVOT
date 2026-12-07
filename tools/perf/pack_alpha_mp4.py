"""動檔資料夾（frame_NN.webp ＋ anim.json）→ 帶透明的打包 mp4（效能副理 12-07，Ray：「長的用 mp4」）

H.264 沒有 alpha，所以一格疊成上下兩半：
  上半 ＝ 預乘過的 RGB（rgb×a；透明處是黑，壓縮滲色也不會在邊緣染出別的顏色）
  下半 ＝ alpha（灰階）
遊戲端（modules/enemy.js 的 vidClip）用 WebGL 把下半當 alpha 合回去。

· 全 I 格（-g 1）：播放器是「一格一格指定要哪一格」（from／skipTo／loopSeg／收回加速都靠跳格），
  每一格都要能直接跳過去，所以不用 P 格。
· 寫回 anim.json 的 "video" 欄；原本的格子不動（沒有 WebGL／影片載不到時照舊用格子）。
用法：python tools/perf/pack_alpha_mp4.py <動檔資料夾> [--crf 20] [--dry]
"""
import sys, os, json, glob, subprocess, tempfile, argparse
from PIL import Image
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('dirs', nargs='+')
ap.add_argument('--crf', type=int, default=20)
ap.add_argument('--dry', action='store_true', help='只出 mp4，不寫 anim.json')
a = ap.parse_args()

for d in a.dirs:
    d = d.rstrip('/\\')
    jp = os.path.join(d, 'anim.json')
    j = json.load(open(jp, encoding='utf-8'))
    fs = sorted(glob.glob(os.path.join(d, 'frame_*.webp')))
    n = j.get('frames') or len(fs)
    fs = fs[:n]
    w, h = Image.open(fs[0]).size
    W, H = w + (w & 1), h + (h & 1)
    with tempfile.TemporaryDirectory() as tmp:
        for i, f in enumerate(fs):
            im = np.asarray(Image.open(f).convert('RGBA')).astype(np.float32)
            al = im[..., 3:4] / 255.0
            out = np.zeros((H * 2, W, 3), np.uint8)
            out[:h, :w] = np.clip(im[..., :3] * al + 0.5, 0, 255).astype(np.uint8)
            out[H:H + h, :w] = im[..., 3:4].astype(np.uint8)
            Image.fromarray(out).save(os.path.join(tmp, '%04d.png' % i))
        fps = j.get('fps') or 24
        dst = os.path.join(d, 'pack.mp4')
        cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(fps), '-i', os.path.join(tmp, '%04d.png'),
               '-c:v', 'libx264', '-preset', 'slow', '-crf', str(a.crf), '-g', '1', '-pix_fmt', 'yuv420p',
               '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
               '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt709:out_color_matrix=bt709',
               '-movflags', '+faststart', '-an', dst]
        subprocess.run(cmd, check=True)
    src_mb = sum(os.path.getsize(f) for f in fs) / 1e6
    print(f'{os.path.basename(d)}: {n} 格 {w}x{h}  格子 {src_mb:.2f} MB → mp4 {os.path.getsize(dst)/1e6:.2f} MB')
    if not a.dry:
        j['video'] = 'pack.mp4'
        json.dump(j, open(jp, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
