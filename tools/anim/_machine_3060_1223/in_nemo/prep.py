"""關鍵格進洋紅幕前：人物內部的半透明補成不透明（不然幕色會從衣服透出來），外圍 alpha<=8 的殘霧清掉。輪廓 2px 的軟邊不動。"""
import sys, numpy as np, cv2
from PIL import Image
a = np.array(Image.open(sys.argv[1]).convert('RGBA')); A = a[..., 3]
core = cv2.erode((A > 120).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
print('補實', int((core & (A < 255)).sum()), 'px，最低 alpha', int(A[core].min()))
A[core] = 255; A[A <= 8] = 0
Image.fromarray(a).save(sys.argv[2])
