"""樹寄生龍平台戰：把細手版（treeliftA_slim_v1，A.L. 12-15「手能不能不那麼粗」）的兩隻前肢貼回四張關鍵格 → *_alpha_v9。脖子、頭、樹枝維持各張原樣。"""
from PIL import Image, ImageDraw
import numpy as np, cv2
from scipy import ndimage as nd
D = 'resources/enemy/_tree_dragon/lift_roar/'
L = lambda f: np.asarray(Image.open(D + f + '.png').convert('RGBA')).astype(float)
S = L('treeliftA_slim_v1')
LEFT = [(0, 600), (255, 600), (300, 690), (400, 800), (415, 880), (400, 1100), (0, 1100)]
RIGHT = [(1254, 690), (960, 690), (925, 830), (890, 880), (860, 940), (800, 1060), (800, 1254), (1254, 1254)]
K = {'climb1': ('treeliftA_climb1_alpha_v6', [[(0, 600), (272, 600), (281, 700), (330, 775), (383, 800), (388, 880), (395, 1100), (0, 1100)]]),
     'climb2': ('treeliftA_climb2_alpha_v7', [[(0, 540), (160, 540), (182, 640), (238, 700), (300, 780), (385, 850), (400, 1100), (0, 1100)], [(1254, 715), (1190, 715), (1120, 790), (1010, 830), (925, 880), (860, 940), (800, 1060), (800, 1254), (1254, 1254)]]),
     'idle': ('treeliftA_idle_alpha_v8', [LEFT, RIGHT]), 'roar': ('treeliftA_roar_alpha_v8', [LEFT, RIGHT])}
def mean(a, b): m = a[b][..., 3] > 200; return np.array([a[b][..., c][m].mean() for c in range(3)])
body = (slice(800, 980), slice(480, 760))
for n, (f, polys) in K.items():
    a = L(f); z = Image.new('L', (1254, 1254)); d = ImageDraw.Draw(z)
    for p in polys: d.polygon(p, fill=255)
    e = np.pad(np.asarray(z).astype('float32') / 255, 40, mode='edge'); m = cv2.GaussianBlur(e, (0, 0), 2.2)[40:-40, 40:-40, None]
    s = S.copy()
    if n in ('idle', 'roar'): s[..., :3] = np.clip(s[..., :3] * mean(a, body) / mean(S, body), 0, 255)
    al = a[..., 3:] * (1 - m) + s[..., 3:] * m
    h, k = nd.label(al[..., 0] > 20); c = np.bincount(h.ravel()); c[0] = 9999; al[(c < 600)[h]] = 0   # 貼界切斷的零碎枝條
    rgb = (a[..., :3] * a[..., 3:] * (1 - m) + s[..., :3] * s[..., 3:] * m) / np.maximum(al, 1)
    Image.fromarray(np.concatenate([rgb, al], 2).round().clip(0, 255).astype('uint8')).save(D + f'treeliftA_{n}_alpha_v9.png')
