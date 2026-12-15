"""樹寄生龍平台戰：從場景關鍵格把龍大致摳出來（暖色遮罩＋手描輪廓），給 GPT 補被遮的地方並出真 alpha。
A.L. 12-15「把龍先大致摳出來再給gpt生alpha」——不准拿重繪過的圖再重繪，樹枝會越畫越粗。
用法：py tools/anim/treelift_roughcut.py <輸出資料夾>"""
from PIL import Image, ImageDraw
import numpy as np, sys
from scipy import ndimage as nd
D = 'resources/enemy/_tree_dragon/lift_roar/'
LOWL = [(0,905),(60,925),(95,935),(118,985),(134,1030),(142,1034),(153,1010),(164,960),(168,912),(240,912),(259,950),(256,985),(250,1006),(262,1004),(281,975),(293,930),(296,908),(340,908),(362,927),(380,927),(400,935)]
EDGE = [(420,945),(500,945),(600,955),(700,970),(800,992),(866,1015)]
LOWR = [(876,1022),(893,1022),(918,1006),(950,1015),(978,1030),(970,1075),(963,1108),(968,1116),(992,1090),(1020,1062),(1050,1048),(1092,1078),(1100,1110),(1082,1180),(1085,1194),(1112,1180),(1146,1130),(1168,1100),(1180,1150),(1163,1235),(1163,1253),(1200,1232),(1236,1172),(1238,1130),(1216,1080),(1222,1050),(1253,1000)]
UPL = [(0,690),(45,665),(60,610),(128,560)]
FULL = LOWL + EDGE + LOWR
P = {
 'climb1': ('treeliftA_climb1_scene', LOWL + EDGE[:4] + [(850,960),(842,885),(1010,745),(1130,715),(1130,400),(1000,330),(880,200),(500,200),(250,300),(240,560),(128,620)] + [(45,665),(0,690)]),
 'climb2': ('treeliftA_climb2_scene', FULL + [(1253,760),(1190,560),(1090,425),(1020,200),(500,170),(250,200),(115,390)] + UPL[::-1]),
 'idle':   ('treeliftA_idle_scene', FULL + [(1253,830),(1200,790),(1140,765),(1125,700),(1050,690),(1050,460),(1150,440),(1253,330),(1253,190),(1180,180),(1140,0),(560,0),(270,55),(225,255),(130,300)] + UPL[::-1]),
 'roar':   ('treelift_scene_A', FULL + [(1253,830),(1200,790),(1140,765),(1125,700),(1030,690),(1050,460),(1150,440),(1253,330),(1253,160),(1180,150),(1140,0),(560,0),(270,55),(225,255),(130,300)] + UPL[::-1]),
}
MOUTH = [(985,150),(1060,200),(1040,330),(910,640),(800,660),(800,400),(880,230)]
out = sys.argv[1]
for n, (f, poly) in P.items():
    a = np.asarray(Image.open(D + f + '.png').convert('RGB')).astype(int)
    z = Image.new('L', (1254, 1254)); ImageDraw.Draw(z).polygon(poly, fill=1); z = np.asarray(z) > 0
    m = nd.binary_closing(((a[..., 0] - a[..., 2]) > 2) & z, iterations=2)
    if n == 'roar':
        q = Image.new('L', (1254, 1254)); ImageDraw.Draw(q).polygon(MOUTH, fill=1); q = np.asarray(q) > 0
        m |= nd.binary_fill_holes(nd.binary_closing(m & q, iterations=3)) & q
    h, k = nd.label(~m); s = np.bincount(h.ravel()); m |= (s < 900)[h]          # 描線、陰影的小洞補回來
    h, k = nd.label(m); s = np.bincount(h.ravel()); s[0] = 0; m &= (s > 1500)[h]  # 散落的雜點拿掉
    teal = nd.binary_opening((a[..., 2] - a[..., 0] > 9) & (a[..., 1] - a[..., 0] > 4), iterations=1)   # 樹枝縫裡的水色背景一律挖掉
    h, k = nd.label(teal); s = np.bincount(h.ravel()); s[0] = 0; teal = (s > 25)[h]
    if n == 'roar': teal &= ~q
    m &= ~teal
    al = (nd.gaussian_filter((m & z).astype(float), 0.7) * 255).round()
    Image.fromarray(np.dstack([a, al]).astype('uint8')).save(f'{out}/rough_{n}.png')
