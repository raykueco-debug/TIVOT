"""地面爆炸衝擊波連圖（12-29 暴走安雅 D；GPT 畫的 8 格，原圖 _proposals/anya_rampage/groundburst_sheet.png）→ resources/enemy/fx/groundburst_violet.webp
每格 512×300、爆心都對到 (256,170)，橫排 8 格；播放在 modules/groundburst.js。"""
from PIL import Image
im = Image.open('resources/enemy/_proposals/anya_rampage/groundburst_sheet.png').convert('RGBA')
C = [(266,226),(764,226),(261,608),(765,618),(258,992),(764,992),(255,1375),(764,1360)]   # 每格爆心（＝地面橢圓的中心）
o = Image.new('RGBA', (512*8, 300))
for n, (x, y) in enumerate(C):
    x0 = 512 if n % 2 else 0; c = Image.new('RGBA', (512, 300)); c.paste(im.crop((x0, y-170, x0+512, y+130)), (256-(x-x0), 0)); o.paste(c, (512*n, 0))
o.save('resources/enemy/fx/groundburst_violet.webp', quality=92, method=6)
