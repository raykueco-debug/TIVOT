# -*- coding: utf-8 -*-
"""地下古城空戰長捲軸的本機修圖（12-16 Ray）—— 原圖讀 git 的 12-13 版，所以可以重跑。
  12 裂光側室：瀑布由程式畫在畫面正中（modules/ucsky.js 的 fallLayer）⇒ 長條上的大瀑布剪掉接起來、小瀑布補掉、天花板裁掉（Ray：「不要畫出天花版」「連洞都不用留」）
  16 層岩小廳：3D 是乾的採石場，2D 不該有水 ⇒ 裁掉下緣的水（不放大，只改長寬比）
用法：py -X utf8 tools/uc_strip_fix.py  → 再跑 tools/perf/tile_strip.py 12 16、改 config 的 aspect／tiles.w
"""
import io, os, subprocess
import cv2
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
D = 'resources/background/undercity_skybattle/'
SRC = '190e894dd'          # 修之前的最後一版
def src(n): return np.asarray(Image.open(io.BytesIO(subprocess.check_output(['git', '-C', ROOT, 'show', '%s:%suc_room_%d.webp' % (SRC, D, n)]))).convert('RGB'))
def put(a, name): Image.fromarray(a).save(os.path.join(ROOT, D, name), 'WEBP', quality=90, method=6); print(name, a.shape)

def clone(dst, sx, sy, dx, dy, w, h, mask):      # 把 (sx,sy) 那塊照 mask 無縫貼到 (dx,dy)
    p = 4; m = np.zeros((h + 2 * p, w + 2 * p), np.uint8); m[p:-p, p:-p] = mask
    s = dst[sy - p:sy + h + p, sx - p:sx + w + p].copy()
    return cv2.seamlessClone(s, dst, m, (dx + w // 2, dy + h // 2), cv2.NORMAL_CLONE)

def room12():
    a = np.roll(src(12), 600, axis=1); H, W = a.shape[:2]      # 瀑布移到 x≈780（不跨接縫）
    # ② 長條剪掉瀑布：左半留到 x=684、右半從 x=872 起（兩邊都是暗的岩縫），右半往上挪 DY 對齊水線，接縫 40 px 羽化
    L, Rr, F, DY = 688, 910, 26, -10
    r = a[:, Rr - F:]; r = np.roll(r, DY, axis=0); r[DY:] = r[DY - 1:DY] if DY < 0 else r[DY:]
    k = np.linspace(0, 1, F)[None, :, None]; k = k * k * (3 - 2 * k)
    # 右半的上移往右慢慢收回 0（不然長條另一頭接不起來）
    n = 900; out = a[:, Rr - F:].copy()
    ys = np.arange(H, dtype=np.float32)
    mx = np.tile(np.arange(n, dtype=np.float32), (H, 1)); sh = -DY * (1 - np.linspace(0, 1, n, dtype=np.float32)) ** 2
    wgt = np.clip((ys - 500) / 300, 0, 1)                         # 只有下半（水線）要對，上半不動
    my = ys[:, None] + sh[None, :] * wgt[:, None]
    out[:, :n] = cv2.remap(out[:, :n], mx, my.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    b = np.concatenate([a[:, :L - F], (a[:, L - F:L] * (1 - k) + out[:, :F] * k).astype(np.uint8), out[:, F:]], 1)
    J = L - F // 2
    # ③ 天頂殘留的洞口邊 → 貼右邊一段正常的天頂
    w, h = 420, 190; m = np.zeros((h, w), np.uint8); cv2.ellipse(m, (w // 2, 70), (w // 2 - 6, 112), 0, 0, 360, 255, -1); m[:3] = 0
    b = clone(b, J + 1010, 6, J - w // 2 + 6, 6, w, h, m)
    # 水花殘留（水線上一圈白）→ 貼左邊一段正常的岩腳（那裡水線高 11 px）
    b = clone(b, J - 470, 775, J - 150, 786, 330, 100, np.full((100, 330), 255, np.uint8))
    # 倒影殘留（水面上偏白的一塊）→ 貼旁邊的水
    b = clone(b, J + 330, 880, J - 130, 880, 260, 138, np.full((138, 260), 255, np.uint8))
    # ④ 小瀑布補掉：沿著它貼左邊 78 px 的岩壁（畫面上只准有中間那一道）
    ox = 4321 + 600 - (W - b.shape[1]) - 500; x0, y0, w, h = ox + 430, 330, 130, 560
    m = np.zeros((h, w), np.uint8)
    cv2.polylines(m, [np.array([(82, 8), (50, 60), (46, 200), (66, 218), (68, 345), (82, 362), (82, 540)], np.int32)], False, 255, 36); m[505:548, 30:118] = 255
    b = clone(b, x0 - 78, y0, x0, y0, w, h, m)
    return np.roll(b, -600, axis=1)

if __name__ == '__main__':
    b = room12()
    put(np.ascontiguousarray(b[215:]), 'uc_room_12.webp')
    c = src(16)[:866]; put(np.ascontiguousarray(c), 'uc_room_16.webp')
