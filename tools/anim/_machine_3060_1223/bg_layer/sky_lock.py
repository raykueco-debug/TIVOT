"""背景線：每一格的「天空鎖原圖」遮罩 notes/<key>/sky_lock.png（Ray 11-11：雲絕不准給 Wan 跑 —— Wan 的 D→A 一定把雲拉回去＝倒車）。
天空＝refined/sky_alpha（有標雲的格）∪ 自動判斷（原圖上：從畫面上緣連進來、紋理平、不太暗的那一大片＝天空與雲）。
往外長 6px 包住雲邊；ABCD 合成時當保護區，天空一律原圖（之後再換程式雲）。
用法：python sky_lock.py  → 另出 sky_lock_sheet.jpg 給自己逐格檢查"""
import glob, json, os
import numpy as np, cv2
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); BG = r'C:/Users/Ray Ku/Desktop/TIVOT/resources/background'
sheet = []
for nj in sorted(glob.glob(os.path.join(HERE, 'notes', '*', 'notes.json'))):
    d = os.path.dirname(nj); key = os.path.basename(d); j = json.load(open(nj, encoding='utf8'))
    p = os.path.join(BG, j['file'])
    if not os.path.exists(p): print('no still', key); continue
    im = np.array(Image.open(p).convert('RGB')); H, W = im.shape[:2]
    s = cv2.resize(im, (384, 256), interpolation=cv2.INTER_AREA).astype(np.float32)
    g = cv2.GaussianBlur(s, (0, 0), 1.2); gr = np.abs(cv2.Sobel(g.mean(2), cv2.CV_32F, 1, 0)) + np.abs(cv2.Sobel(g.mean(2), cv2.CV_32F, 0, 1))
    gr = cv2.GaussianBlur(gr, (0, 0), 2.5)
    v = s.max(2) / 255; sat = (s.max(2) - s.min(2)) / np.maximum(s.max(2), 1)
    cand = (gr < 14) & (v > 0.42) & ((s[..., 2] >= s[..., 0] - 6) | (sat < 0.18))
    cand[int(256 * 0.72):] = False
    n, lab = cv2.connectedComponents(cand.astype(np.uint8))
    top = set(np.unique(lab[0][cand[0]])) - {0}
    auto = np.isin(lab, list(top)) & cand
    auto = np.array([c for c in [auto]][0]); big = auto.sum() > 256 * 384 * 0.03
    m = auto.astype(np.uint8) if big else np.zeros_like(auto, np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    m = cv2.resize(m * 255, (W, H), interpolation=cv2.INTER_LINEAR) > 127
    sa = os.path.join(d, 'refined', 'sky_alpha.webp')
    if os.path.exists(sa): m |= np.array(Image.open(sa).convert('RGBA').resize((W, H)))[..., 3] > 60
    m = cv2.dilate(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
    Image.fromarray(m * 255).save(os.path.join(d, 'sky_lock.png'))
    t = cv2.resize(im, (256, 171)); mm = cv2.resize(m, (256, 171)) > 0
    t[mm] = (t[mm] * 0.4 + np.array([255, 0, 255]) * 0.6).astype(np.uint8)
    cv2.putText(t, key[:34], (2, 12), cv2.FONT_HERSHEY_SIMPLEX, 0.35, (255, 255, 0), 1)
    sheet.append(t)
cols = 12; rows = (len(sheet) + cols - 1) // cols
S = np.zeros((rows * 171, cols * 256, 3), np.uint8)
for i, t in enumerate(sheet): S[(i // cols) * 171:(i // cols + 1) * 171, (i % cols) * 256:(i % cols + 1) * 256] = t
Image.fromarray(S).save(os.path.join(HERE, 'sky_lock_sheet.jpg'), quality=85); print('nodes', len(sheet))
