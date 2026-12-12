"""地下古城空戰背景長條：每一步的輸入圖與提示詞（-3425；12-11 改：延伸 7 次＝長度約加倍、英文提示詞、不畫任何光效）。
strip_step.py init <間>            ⇒ strip<間>/p0.png、in_p1.png、印第 1 則提示詞
strip_step.py next <間> <k>        ⇒ 拿 ~/Downloads/s<間>_p<k>.png 接上、做下一張輸入、印下一則提示詞（k=1..EXT）；k=EXT+1 收尾成環、寫 uc_room_<間>.webp
⚠ 收尾只寫候選 strip<間>/uc_room_<間>.webp，不蓋線上那張（換上去前 tools/recycle.sh 舊的、先問 Ray）。
"""
import sys, os, json, shutil, subprocess
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(D)
SB = os.path.join(ROOT, 'resources/background/_undercity_skybattle')
PLAN = json.load(open(os.path.join(SB, 'strip_plan.json'), encoding='utf8'))
DL = os.path.expanduser('~/Downloads')
EXT = 7   # 往右延伸幾次（12-11 Ray：「長度還是不夠 再加一倍變化」—— 3 → 7）
NOLIGHT = ('No light effects at all: no light beams, no light shafts, no god rays, no glow, no sparkles, '
           'no lens flare, no shining highlights on water. '
           # 12-13 Ray：「GPT 要出正常色調的背景 光線跟飽和給程式調整」—— 不要暗、不要整片罩藍紫，程式會再壓暗、上色
           'Neutral, even, flat lighting at normal brightness: every surface clearly readable in its own natural colors '
           '(ochre sandstone, grey stone, green moss, blue-green water) at normal saturation. Not dark, not a night scene, '
           'no blue or purple color cast, no fog or haze darkening the distance '
           '(darkness, color grading and lighting are all added later by the game engine).')
# 12-11 Ray：「這是空戰用的 景物要遠要小 地面佔比要小」—— 構圖原則，每一則都帶（見 _spec.md「空戰長捲軸構圖原則」）
COMPOSE = ('Composition for an aerial-combat background: the camera floats in mid-air in the middle of a vast cavern, '
           'looking straight ahead (not standing on the ground). Ground or water only in the bottom 15% of the image; '
           'cave ceiling only in the top 15%; the middle 70% is open air with the far cave wall in the distance. '
           'All ruins, buildings and rock formations are far away and small (a single building no taller than 10% of the image height), '
           'so the space feels enormous. No large foreground objects, no walls close to the camera.')
TAIL = ('\nOutput 1536×1024, landscape.\n\n' + COMPOSE + '\n\n' + NOLIGHT +
        '\n\nanime style, cel shading, clean lineart, absolutely no grain, no noise, no oil-painting texture.')
def start_prompt(n):   # 第一張（p0）：從零畫，不上傳
    return (f'Generate a background image: an underground ancient city, {PLAN[n][0]}. '
            'It will be the first segment of a horizontally scrolling, seamlessly extendable background, so keep the horizon, '
            'ground line and ceiling line straight and level across the whole width.' + TAIL)
def prompt(n, k):
    scene, vars_, mid = PLAN[n]
    if k <= EXT:
        v = vars_[k-1] if k <= len(vars_) else 'sparser scenery, an ordinary quiet continuation, different from the previous segments'
        return (f'This is one segment of a horizontally scrolling background (an underground ancient city, {scene}). '
                'In the uploaded image, the leftmost third is already painted; the right two-thirds are blank white.\n\n'
                'Generate an image: paint the blank area as the same place continuing to the right.\n'
                '⚠ Do not change a single stroke of the leftmost third (position, size, color, lines exactly as they are). '
                'Continue seamlessly from its right edge: ground line / water line / horizon height, rock walls, cave ceiling, '
                'perspective and scale of everything all continue.\n'
                f'Variation in this segment: {v}.' + TAIL)
    return (f'This is one segment of a horizontally scrolling background (an underground ancient city, {scene}). '
            'In the uploaded image, the leftmost third and the rightmost third are already painted; the middle third is blank white.\n\n'
            f'Generate an image: paint the blank middle so the left and right parts join seamlessly: {mid} continue from the left and blend naturally into the right.\n'
            '⚠ Do not change a single stroke of the left third or the right third (position, size, color, lines exactly as they are).\n'
            'Paint only an ordinary continuation in the middle, nothing more eye-catching than the two sides.' + TAIL)
def blank_with(src, right=None):
    c = Image.new('RGB', (1536, 1024), (255, 255, 255)); c.paste(src.crop((src.width-512, 0, src.width, 1024)), (0, 0))
    if right is not None: c.paste(right.crop((0, 0, 512, 1024)), (1024, 0))
    return c
ENV = dict(os.environ, PYTHONUTF8='1', PYTHONIOENCODING='utf-8')
cmd, n = sys.argv[1], sys.argv[2]; W = os.path.join(SB, f'strip{n}'); os.makedirs(W, exist_ok=True)
if cmd == 'start':   # strip_step.py start <間> ⇒ p0 的提示詞（JSON 字串）
    print(json.dumps(start_prompt(n), ensure_ascii=False))
elif cmd == 'prompt':   # strip_step.py prompt <間> <k> ⇒ 印那一則提示詞（JSON 字串，貼進頁面用）
    print(json.dumps(prompt(n, int(sys.argv[3])), ensure_ascii=False))
elif cmd == 'init':
    src = os.path.join(SB, 'swamp/uc_swamp_skybattle_v3_ray.png') if n == '6' else os.path.join(SB, f'rooms/uc_room_{n}.png')
    if len(sys.argv) > 3: src = sys.argv[3]   # 指定底圖（例：去光後的版本）
    p0 = Image.open(src).convert('RGB').resize((1536, 1024), Image.LANCZOS); p0.save(os.path.join(W, 'p0.png'))
    blank_with(p0).save(os.path.join(W, 'in_p1.png')); print(prompt(n, 1))
else:
    k = int(sys.argv[3]); g = os.path.join(W, f'g{k}.png'); shutil.move(os.path.join(DL, f's{n}_p{k}.png'), g)
    prev = os.path.join(W, 'p0.png' if k == 1 else f's{k-1}.png'); out = os.path.join(W, f's{k}.png')
    subprocess.run([sys.executable, os.path.join(D, 'strip_join.py'), prev, g, '512', out], check=True, env=ENV)
    S = Image.open(out)
    if k <= EXT:
        blank_with(S, Image.open(os.path.join(W, 'p0.png')) if k == EXT else None).save(os.path.join(W, f'in_p{k+1}.png'))
        print(prompt(n, k+1))
    else:
        fin = os.path.join(W, 'strip.png')
        subprocess.run([sys.executable, os.path.join(D, 'strip_close.py'), out, '512', fin], check=True, env=ENV)
        F = Image.open(fin); F.resize((F.width//4, 256)).save(os.path.join(W, 'preview.jpg'))
        # 只出候選，不蓋線上那張：Ray 點頭後 tools/recycle.sh 舊的 uc_room_<間>.webp，再把 strip<間>/uc_room_<間>.webp 搬過去
        F.save(os.path.join(W, f'uc_room_{n}.webp'), quality=86, method=6); print('done', F.size)
