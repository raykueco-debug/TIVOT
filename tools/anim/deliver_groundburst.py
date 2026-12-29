"""（另出碎石 12 塊 groundburst_rocks.webp 256px×4 欄、塵火雲 6 團 groundburst_clouds.webp 512px×3 欄：rocks_sheet.png／clouds_sheet.png，各置中縮進格子）
地面爆炸衝擊波連圖（12-29 暴走安雅 D；GPT 畫的 8 格，原圖 _proposals/anya_rampage/groundburst_sheet.png）→ resources/enemy/fx/groundburst_violet.webp
每格 512×300、爆心都對到 (256,170)，橫排 8 格；播放在 modules/groundburst.js。"""
from PIL import Image, ImageEnhance
im = Image.open('resources/enemy/_proposals/anya_rampage/groundburst_sheet.png').convert('RGBA')
C = [(266,226),(764,226),(261,608),(765,618),(258,992),(764,992),(255,1375),(764,1360)]   # 每格爆心（＝地面橢圓的中心）
o = Image.new('RGBA', (512*8, 300))
for n, (x, y) in enumerate(C):
    x0 = 512 if n % 2 else 0; c = Image.new('RGBA', (512, 300)); c.paste(im.crop((x0, y-170, x0+512, y+130)), (256-(x-x0), 0)); o.paste(c, (512*n, 0))
o.save('resources/enemy/fx/groundburst_violet.webp', quality=92, method=6)

import numpy as np
def sheet(src, cols, rows, cell, out):
    m = Image.open('resources/enemy/_proposals/anya_rampage/'+src).convert('RGBA'); w, h = m.width//cols, m.height//rows; o = Image.new('RGBA', (cell*cols, cell*rows))
    for n in range(cols*rows):
        c, r = n % cols, n//cols; t = m.crop((c*w, r*h, (c+1)*w, (r+1)*h)); b = t.split()[3].point(lambda v: 255 if v > 12 else 0).getbbox(); t = t.crop(b)
        t.thumbnail((cell-6, cell-6), Image.LANCZOS) if max(t.size) > cell-6 else None
        k = (cell-6)/max(t.size); t = t.resize((max(1, round(t.width*k)), max(1, round(t.height*k))), Image.LANCZOS) if cell == 512 else t
        o.paste(t, (c*cell+(cell-t.width)//2, r*cell+(cell-t.height)//2))
        print(src, n, b)
    if cell == 256:   # 碎石提亮，暗背景上才分得出來
        A = o.getchannel('A'); o = ImageEnhance.Brightness(o.convert('RGB')).enhance(1.55); o.putalpha(A)
    o.save('resources/enemy/fx/'+out, quality=90, method=6)
sheet('rocks_sheet.png', 4, 3, 256, 'groundburst_rocks.webp')
sheet('clouds_sheet.png', 3, 2, 512, 'groundburst_clouds.webp')
Image.open('resources/enemy/_proposals/anya_rampage/dome.png').convert('RGBA').resize((1024, 683), Image.LANCZOS).save('resources/enemy/fx/groundburst_dome.webp', quality=90, method=6)   # 圓頂：位置數字寫在 groundburst.js 的 DOME
