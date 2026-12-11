"""地下古城空戰背景長條：每一步的輸入圖與提示詞（-3425）。
strip_step.py init <間>            ⇒ strip<間>/p0.png、in_p1.png、印第 1 則提示詞
strip_step.py next <間> <k>        ⇒ 拿 ~/Downloads/s<間>_p<k>.png 接上、做下一張輸入、印下一則提示詞（k=1,2,3）；k=4 收尾成環（同 2 石柱廳：四次、5120 寬）
"""
import sys, os, json, shutil, subprocess
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(D)
SB = os.path.join(ROOT, 'resources/background/_undercity_skybattle')
PLAN = json.load(open(os.path.join(SB, 'strip_plan.json'), encoding='utf8'))
DL = os.path.expanduser('~/Downloads')
TAIL = '\n輸出 1536×1024。\n\nanime style, cel shading, clean lineart，絕不要顆粒感、不要雜訊噪點、不要油畫質感。'
def prompt(n, k):
    scene, vars_, mid = PLAN[n]
    if k < 4:
        v = vars_[k-1] if k <= len(vars_) else '景物稀疏一些，平常的延續景，跟前面幾段不一樣'
        return (f'這是一條橫向捲動背景（地底古城「{scene}」）的一段。上傳圖最左邊三分之一是已經畫好的畫面，右邊三分之二是空白。\n\n'
                f'把空白的地方畫完：同一個地方繼續往右延伸的景。\n⚠ 最左邊三分之一一筆都不要改（位置、大小、顏色、線條都照原樣），右邊從它的右緣無縫接下去：地平線／水平線高度、岩壁、洞頂、景物的透視與比例完全延續。\n'
                f'這一段的變化：{v}。' + TAIL)
    return (f'這是一條橫向捲動背景（地底古城「{scene}」）的一段。上傳圖最左邊三分之一與最右邊三分之一都是已經畫好的畫面，中間三分之一是空白。\n\n'
            f'把中間空白的地方畫完，讓左右兩段在中間無縫接起來：{mid}從左邊延續、自然過渡到右邊。\n⚠ 左邊三分之一與右邊三分之一一筆都不要改（位置、大小、顏色、線條都照原樣）。\n中間只畫普通的延續景物，不要畫得比兩側搶眼。' + TAIL)
def blank_with(src, right=None):
    c = Image.new('RGB', (1536, 1024), (255, 255, 255)); c.paste(src.crop((src.width-512, 0, src.width, 1024)), (0, 0))
    if right is not None: c.paste(right.crop((0, 0, 512, 1024)), (1024, 0))
    return c
cmd, n = sys.argv[1], sys.argv[2]; W = os.path.join(SB, f'strip{n}'); os.makedirs(W, exist_ok=True)
if cmd == 'init':
    src = os.path.join(SB, 'swamp/uc_swamp_skybattle_v3_ray.png') if n == '6' else os.path.join(SB, f'rooms/uc_room_{n}.png')
    p0 = Image.open(src).convert('RGB').resize((1536, 1024), Image.LANCZOS); p0.save(os.path.join(W, 'p0.png'))
    blank_with(p0).save(os.path.join(W, 'in_p1.png')); print(json.dumps(prompt(n, 1), ensure_ascii=False))
else:
    k = int(sys.argv[3]); g = os.path.join(W, f'g{k}.png'); shutil.move(os.path.join(DL, f's{n}_p{k}.png'), g)
    prev = os.path.join(W, 'p0.png' if k == 1 else f's{k-1}.png'); out = os.path.join(W, f's{k}.png')
    subprocess.run([sys.executable, os.path.join(D, 'strip_join.py'), prev, g, '512', out], check=True)
    S = Image.open(out)
    if k < 4:
        blank_with(S, Image.open(os.path.join(W, 'p0.png')) if k == 3 else None).save(os.path.join(W, f'in_p{k+1}.png'))
        print(json.dumps(prompt(n, k+1), ensure_ascii=False))
    else:
        fin = os.path.join(W, 'strip.png')
        subprocess.run([sys.executable, os.path.join(D, 'strip_close.py'), out, '512', fin], check=True)
        F = Image.open(fin); F.save(os.path.join(ROOT, f'resources/background/undercity_skybattle/uc_room_{n}.webp'), quality=86, method=6)
        F.resize((F.width//4, 256)).save(os.path.join(W, 'preview.jpg')); print('done', F.size)
