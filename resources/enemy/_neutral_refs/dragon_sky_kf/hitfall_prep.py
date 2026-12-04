# 12-04 受擊墜落：GPT 四宮格 v3 → 1920x1080 綠底 KF（對色到 spinC，natali rule 10），給 Wan ci 模式 FLF
import os, numpy as np, cv2
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(H, 'wan'); os.makedirs(OUT, exist_ok=True)
ref = np.asarray(Image.open(os.path.join(H, 'kling', 'spinC_green.png')).convert('RGB')).astype(np.float32)
rm = (ref[..., 1] - np.maximum(ref[..., 0], ref[..., 2])) < 40
rl = cv2.cvtColor(ref / 255, cv2.COLOR_RGB2LAB)
g = Image.open(os.path.join(H, 'dragon_sky_hitfall_grid_v3.png')).convert('RGBA'); pw, ph = g.width // 2, g.height // 2
for i, (x, y) in enumerate([(0, 0), (pw, 0), (0, ph), (pw, ph)], 1):
    p = np.asarray(g.crop((x, y, x + pw, y + ph)).resize((1920, 1080), Image.LANCZOS)).astype(np.float32) / 255
    a = p[..., 3:]; rgb = p[..., :3]
    m = a[..., 0] > 0.9
    if m.sum() > 500:
        l = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB)
        for c in range(3):
            l[..., c] = (l[..., c] - l[..., c][m].mean()) / (l[..., c][m].std() + 1e-6) * rl[..., c][rm].std() + rl[..., c][rm].mean()
        rgb = np.clip(cv2.cvtColor(l, cv2.COLOR_LAB2RGB), 0, 1)
    out = rgb * a + np.array([0, 1, 0], np.float32) * (1 - a)
    Image.fromarray((out * 255).round().astype(np.uint8)).save(os.path.join(OUT, f'hitfall_{i}.png'))
    print(i, 'fg px', int(m.sum()))
