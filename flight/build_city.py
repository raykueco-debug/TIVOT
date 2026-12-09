# -*- coding: utf-8 -*-
"""把等角視的城市插畫，做成 3D 飛行畫面可以貼地使用的素材。

產出兩樣（以薇拉馮德港為例）：
  velafonte_plan.webp  正俯視色圖（色調對齊、外緣羽化、依海岸線裁過）
  velafonte_h.webp     高度圖（灰階；0＝地面，255＝index.html 的 planH 世界單位）

▍反投影
等角視是把地面平面縱向壓縮 k 倍（仰角 θ 時 k=sinθ），縱向拉伸 1/k 就還原。
UNSQUASH 是量出來的：城的輪廓在 ×1.60 時最接近正圓（×1.40 仍偏扁、
×1.85 已偏長）。
⚠ 建築立面會往上抹開 —— 等角視看得到牆、俯視看不到，這是必然代價。
  遊戲裡這座城最大約 400px 寬，抹開幾像素看不出來。

▍為什麼海岸線要烘進 alpha
先前是 runtime 逐格判斷「格心落在海上就不畫」。格子大小隨距離變，鏡頭一動
哪些格被剔除就整塊整塊地跳 —— 海岸線因此會鋸齒抖動。改成在這裡逐像素取樣
大陸高度圖、把海的部分 alpha 清零：靜態、精確、runtime 零成本。

⚠ 下面 JOBS 裡的 mx/my/planW/planRot 必須與 index.html 的 SETTLEMENTS 一致。
  改了一邊就要改另一邊，否則海岸線會對不上。

用法：  py flight/build_city.py
"""
import io
import os
import json
import sys
import numpy as np
try:
    import cv2   # 只有「街廓量體」(extract_blocks) 用到；沒裝時仍可跑 nomass 的 JOB
except Exception:
    cv2 = None
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
CITY = os.path.join(HERE, 'city')
HEIGHTMAP = os.path.join(HERE, 'silvermoon_heightmap.png')

UNSQUASH = 1.60      # 縱向拉伸倍率（見上方）
# 輸出長邊。768 在遊戲裡「太利」——地形是 234×334 上採樣的低頻內容，城若保有
# 768 的細節密度，即使像素大小一樣，讀起來仍比地形精細得多。440 讓兩者的細節
# 密度接近，又還沒糊掉街廓。
MAXDIM = 440
QUALITY = 88

# ── 色調對齊 ──────────────────────────────────────────────────────────
# 插畫比遊戲裡的地形亮得多、也飽和得多，直接貼上去像一張貼紙。
# 這兩個數字是對著地形實測值調的：近景地表 RGB≈(64,71,54)、S≈0.24、V≈0.28，
# 而地形本身還會再吃 GRADE_SAT=0.68 的去飽和。
# ⚠ 烘進素材而不是在 runtime 做：ctx.filter 在部分 Safari 版本沒有，
#   而且每幀做去飽和是白費的——這是固定的色調對齊，不隨光線變。
SAT = 0.70           # 飽和度倍率
VAL = 0.86           # 明度倍率
# ⚠ 必須與 index.html 的同名常數一致：地形每像素會再過這一道去飽和，所以
#   「地圖上的顏色」與「畫面上的顏色」差了這個係數。逐類別對齊要用後者。
GRADE_SAT = 0.68
# 外緣羽化：插畫是硬邊，貼在地形上就是一塊界線分明的補丁——那正是「割裂感」
# 的來源。把最外圈的 alpha 漸淡，讓郊區的農地與綠地融進地形。
# ⚠ 羽化要**沿著插畫自己的輪廓**往內，不能用「以圖心為原點的橢圓距離場」。
#   舊版就是後者，結果把插畫裁成了正圓：實測處理後的外緣半徑變異只剩 2.1%，
#   而原插畫是 17.4%（479~850）——城看起來「幾乎正圓」就是這麼來的。
#   作法：把 alpha 二值化後高斯模糊，模糊值本身就是一個沿輪廓的柔邊，
#   再用 smoothstep 取出羽化帶。不需要 scipy 的距離變換。
FEATHER = 0.09       # 羽化帶寬（佔短邊的比例）

# ── 高度 ──────────────────────────────────────────────────────────────
H_BUILT = 0.20       # 一般屋舍（0..1，對應 index.html 的 planH 世界單位）
H_LAND = 1.00        # 地標

# 大陸的世界換算（與 index.html 同值）
MAP_SCALE = 20
CLOUD_H = 44
PEAK_SCALE = 520

# ⚠ 內陸城不做「拿插畫水域對真實海域」的搜尋（那是港都專用的定位法）：
#   它們沒有海岸線可對，mx/my 直接取聚落座標、planRot 取 0。
#   planW 依等級給：帝都級 1250、教廷級 1100、市鎮 620。
JOBS = [{
    # ver -216：換成接近正射的新平面圖。舊的 Capital_iso.png 是斜俯視 —— 立面
    # 大量可見、尖塔全部往外傾，而引擎的屋頂貼圖直接取自平面圖，等於把牆畫在屋頂上。
    # ⚠ unsquash 由輪廓長寬比推得（bbox 1.354、二階矩 1.315），取 1.35。
    #   沒能量到可靠的圓形水景當量尺（只抓到河），所以這個值是待驗的。
    'src': 'CapitalTD_iso.png',
    'unsquash': 1.35,
    'shadowCheck': 0.45,   # 中央宮殿花園一帶，量投影（只報數字）
    'dst': 'capital_plan.webp',
    'hdst': 'capital_h.webp',
    'mdst': 'capital_mass.webp', 'jdst': 'capital_mass.json',
    'mx': 1005, 'my': 600, 'planW': 1250, 'planRot': 0.0,
    'landmarks': [],
    # 地標整塊合併、不進格子切分。座標是**遊戲內地圖座標**（使用者在 3D 畫面
    # 右鍵取的）。⚠ pick3d 回報的是地形格，點在高建築屋頂上時射線會穿過去打到
    # 後方地面，所以座標偏向遠方，半徑要給得寬鬆。
    'landmarkMass': [
        {'x': 1010, 'y': 595, 'r': 3.2, 'h': 1.00, 'n': '大教堂'},
        {'x': 1004, 'y': 582, 'r': 3.2, 'h': 0.78, 'n': '皇宮'},
    ],
}, {
    # ver -214：換成**真正的正射俯視**。前兩版都還是「從有限高度往下看」，
    # 結構會往外傾、看得到立面 —— 而引擎畫的是平頂稜柱、屋頂貼圖直接取自平面圖，
    # 等於把北面聖堂的正面立面（含門洞）平鋪在屋頂上。實測四個方位的裁切：
    # 北面看得到整片牆與門洞、東西向穹頂露出鼓座、南面階梯看得到踏面。
    # 正射版把這些全部消掉，穹頂變成正圓（偵測到 12~13 座，南面 67° 缺口＝大階梯）。
    'src': 'HolyseeTD.png',
    'unsquash': 1.03,      # 正射，只補殘餘；建成區外框長寬比實測 1.027
    'nowater': True,       # 藍色圓頂不是水（實測佔本體 10.0%）
    'shadowCheck': 0.62,   # 量廣場上還有沒有投影（只報數字，不改像素）
    # 24 個量體、5 階高度，取代原本手捏的三階（圓頂 .50／尖塔 1.0／環廊 .28）。
    # ⚠ holysee_classes 與 towers 一併停用 —— 那兩個是沒有高度資料時的代理。
    'polarBlocks': 'holysee_blocks.json',
    'dst': 'holysee_plan.webp',
    'hdst': 'holysee_h.webp',
    'mdst': 'holysee_mass.webp', 'jdst': 'holysee_mass.json',
    'mx': 934, 'my': 606, 'planW': 550, 'planRot': 0.0,   # ver -213 縮至 50%
    'landmarks': [],       # 高度改由 polarBlocks 給，不再需要手填地標
}, {
    'src': 'MTown_iso.png',
    'dst': 'mtown_plan.webp',
    'hdst': 'mtown_h.webp',
    'mdst': 'mtown_mass.webp', 'jdst': 'mtown_mass.json',
    'mx': 1693, 'my': 282, 'planW': 620, 'planRot': 0.0,
    'landmarks': [],
}, {
    # 取代 MTown 成為 11 座市鎮共用的插畫（ver -208）。
    # ⚠ 這張圖本身已帶 alpha（29.1% 透明），去背分支不會觸發。
    # ⚠ unsquash 沿用預設 1.60：實測建成區外框 aspect=1.558、二階矩 sx/sy=1.684，
    #   1.60 正落在兩者之間，不必逐圖覆寫。
    'src': 'Stown_iso.png',
    'dst': 'stown_plan.webp',
    'hdst': 'stown_h.webp',
    'mdst': 'stown_mass.webp', 'jdst': 'stown_mass.json',
    # ⚠ 位置／旋轉是 place_city.py 對著地圖河道搜出來的（三個河口全接通），
    #   不是目測。必須與 index.html 的「聖索菲亞城」一致。
    'mx': 559, 'my': 562, 'planW': 800, 'planRot': 0.79,
    'landmarks': [],
    'landmarkMass': [{'x': 559, 'y': 562, 'r': 3.0, 'h': 1.00, 'n': '索菲亞大教堂'}],
}, {
    'src': 'Velafonte_iso.png',
    'dst': 'velafonte_plan.webp',
    'hdst': 'velafonte_h.webp',
    'mdst': 'velafonte_mass.webp', 'jdst': 'velafonte_mass.json',
    # ⚠ 與 index.html 的 SETTLEMENTS 一致
    'mx': 1366, 'my': 936, 'planW': 1050, 'planRot': 1.40,
    # 地標：(u, v, 半徑佔圖寬, 高度)。圖心是 (0.5,0.5)，可對著輸出的 plan 目測。
    'landmarks': [
        (0.520, 0.360, 0.055, H_LAND),   # 大教堂（中央那座哥德式尖塔）
        (0.300, 0.090, 0.070, H_LAND),   # 山坡上的莊園／城堡群
    ],
}, {
    # ── 北方泊地（ver -444，Ray 交件）────────────────────────────────
    # ⚠ 檔名自帶座標（`Northport1516,150.png`）＝ Ray 指定的落點。
    # ⚠ **圖上方朝北**（Ray 指定）→ planRot 0：這張是正俯視、碼頭畫在圖的上緣，
    #   轉任何角度都會讓碼頭離開北邊的海灣。
    # ⚠ unsquash 1.0：它已經是正俯視（不是等角視），不必反投影 ——
    #   照預設 1.60 拉伸會把整座城拉成長條。
    'src': 'Northport1516,150.png',
    'unsquash': 1.00,
    'dst': 'northport_plan.webp',
    'hdst': 'northport_h.webp',
    'mdst': 'northport_mass.webp', 'jdst': 'northport_mass.json',
    # ⚠ 必須與 index.html 的 SETTLEMENTS 一致（見檔頭）。
    'mx': 1516, 'my': 150, 'planW': 700, 'planRot': 0.0,
    'landmarks': [],
}, {
    # ── 夏爾村（ver -827，Ray 交件）─────────────────────────────────────
    # ⚠ 正俯視（unsquash 1.0，同北方泊地）。高度直接吃 Ray 的灰階圖 `hsrc`（水=黑=0、
    #   祭壇塔=最亮=最高），不從插畫顏色推。
    # ⚠ 「不要太大片」→ planW 小（村莊）；「縮小再放大像素化」→ maxdim 壓低。
    # ⚠ planRot 待 3D 對齊地形湖水（Ray：「北向貼地形現有的湖水，可旋轉調整」）——
    #   先給 0.0，之後對著飛行畫面轉。mx/my/planW/planRot **必須與 index.html 的
    #   SETTLEMENTS 一致**。
    # ⚠⚠ ver -1112：Ray 交了**新的插畫** `shinier.png`（紅瓦、石板廣場、噴泉、
    #   已去背）—— 原圖平均亮度 114/255（45%），舊的那張只有 71（28%），
    #   那正是「黑得像坨」的根。舊的兩張（Shinier_topdown_gpt／_height）留著當紀錄。
    # ⚠ 不吃 `hsrc`：那張高度圖是對著**舊構圖**畫的，新圖的房子位置全變了，
    #   套上去等於拿別人的高度。改走顏色分類（水／植被／建成區）＋局部對比
    #   的量體擷取 —— 新圖的紅瓦與淺色石板廣場對比夠，切得出街廓。
    'src': 'shinier.png',
    'unsquash': 1.00,
    # ver -1115（Ray：「太過像素了，清晰50%」）：440→660。取樣層級那邊也細一階
    # （index.html 的 CITY_LOD_K），兩邊一起才看得出來：來源不夠細的話，
    # 取樣層級再細也只是把同一批 texel 放大。
    'maxdim': 660,
    'val': 1.00, 'sat': 0.90,   # ver -1112：新圖本來就亮，不必再推（舊圖是 1.50/0.95）
    # ver -1114（Ray：「房子是平的，不能拉一點立體起來嗎？」）：沒有 hsrc 時所有
    # 建成區都是同一個 H_BUILT(0.20)＝每棟一樣高＝讀起來是平的。`towers` 打開
    # 「局部對比→高度」那一條：比鄰域亮的（屋頂受光面）拉高，樹與陰影不動，
    # 於是屋頂之間有高低差。⚠ 房子的**牆高**另外由 index.html 的 planTall 決定。
    'towers': 0.62,
    # ver -1115（Ray：「做出立體感，像聖王廳那樣」）：村子要的是**一棟房子一塊**，
    # 不是把屋頂切成碎塊 —— 聖王廳只有 24 塊，塊大、牆高、顏色淺，那才是立體感。
    # 門檻照 660px 的尺度放大（面積是 440 的 2.25 倍），再往上推到「一棟房子」。
    'blkMin': 900, 'blkSplit': 90000, 'blkCell': 70,

    'dst': 'shinier_plan.webp',
    'hdst': 'shinier_h.webp',
    'mdst': 'shinier_mass.webp', 'jdst': 'shinier_mass.json',
    'mx': 1098, 'my': 798, 'planW': 360, 'planRot': 0.0,   # ver -835：Ray 二改（湖的西北岸高地，高度 69~128）
    'landmarks': [],
}, {
    # ── 東方泊地（ver -1177；美術 session 交件 `Eastport_topdown.png`，Gemini 生）──
    # 19 世紀地中海港都：密集赤陶瓦舊城、窄巷網、碼頭邊一排倉庫、城緣的果園菜畦。
    # ⚠ 正俯視（unsquash 1.0，同北方泊地／夏爾村）——照預設 1.60 拉伸會變長條。
    #
    # ⚠⚠⚠ **`planRot` 是量出來的，不是選的**：
    #   · 插畫的**碼頭與倉庫在下緣**（`v=+1` 那一側）。
    #   · 地形實測：(2030,590) 是一個**朝東的海灣**（西/北/南三面陸、東面海），
    #     y≈590 那一列的岸線在 **x≈2019**。
    #   · 轉換式是 `wx = mx + (lx·cos − ly·sin)/S`、`wy = my + (lx·sin + ly·cos)/S`
    #     ⇒ 要讓「圖的下緣」朝 +x（東），得 `sin = −1、cos = 0` ⇒ **planRot = −π/2**。
    #   順帶：圖的上緣→西（內陸）、右緣→北、左緣→南。右上角那片果園因此落在
    #   內陸西北，而**被切掉的那兩邊（上、右）也剛好都朝內陸** —— 切口不在水岸邊。
    #
    # ⚠ `mx/my`：碼頭那一條要壓在岸線上。不透明區到 y≈96% 才收（下面那截是碼頭），
    #   ⇒ 碼頭離圖心 ≈0.92·hh = 322 世界單位 = 16.1 地圖像素
    #   ⇒ mx = 2019 − 16.1 ≈ **2003**，my = 590。
    # ⚠ `planW` 700：與北方泊地同級（都是泊地），texel 尺寸也因此一致（700/440）。
    # ⚠⚠ 色調（**ver -1178 第二版重調**，Ray：「圖太密顏色太深，讓 gem 畫一個更適合
    #   放在飛行地圖的圖」）：新圖**本來就亮很多** —— 來源 V 0.772／S 0.268，
    #   而第一版是 V 0.483／S 0.40。沿用第一版那組（0.55/0.95）會變成一塊白斑。
    #   ⚠⚠⚠ **不要直接回預設** —— 預設（0.70/0.86）是對著**北方泊地那種亮度**
    #     （來源 V 0.483）訂的，套在 V 0.772 的圖上會算出 V≈0.66，比成品目標亮六成。
    #   目標取**成品**（貼到地形上的那一張）的實測值，不是來源：
    #     北方泊地成品 V 0.401／S 0.135、帝都成品 V 0.422／S 0.235。
    #     地中海港都該比北國港埠暖、但不該比帝都豔 ⇒ 取 **V 0.41／S 0.20**。
    #   ⚠ 管線**不是純乘法**（逐類別對齊會把綠地與水拉向地形色，縮圖與 webp 也會動
    #     統計）。用第一版的實測反推係數：V_out ≈ V_src×val×0.88、S_out ≈ S_src×sat×1.17
    #     ⇒ val = 0.41/(0.772×0.88) ≈ 0.60、sat = 0.20/(0.268×1.17) ≈ 0.64。
    #   量了成品再修一次（0.60/0.64 出來是 V 0.441／S 0.177，比目標亮 7%、淡 12%）
    #     ⇒ 現行 **val 0.56／sat 0.72**。
    #   ⚠ 改圖就要重量這兩個數字 —— 它們是對**那一張**的統計解出來的，不是通用值。
    # ⚠ `towers`：這張沒有高度資訊，不開的話每一棟一樣高、讀起來是平的（-1114 的教訓）。
    # ⚠ 三個值（mx/my/planW/planRot）**必須與 index.html 的 SETTLEMENTS 一致**（見檔頭）。
    'src': 'Eastport_topdown.png',
    'unsquash': 1.00,
    # ver -1180（Ray：「太灰太糊了，不要那麼糊」）：
    #   · **太灰** → 色調放回去。-1178 為了對齊兩座基準城壓到 S 0.195／V 0.412，
    #     那是「跟北方泊地一樣灰」—— 但這是**地中海**港都，本來就該比北國港埠豔。
    #     目標改成 **S≈0.26／V≈0.47**（比帝都成品的 0.235 再暖一點）。
    #   · **太糊** → `maxdim`。來源是 1024，預設 440 等於把它縮掉一半以上；
    #     檔頭那句「440 讓細節密度接近地形」是對**等角視的舊插畫**講的，
    #     而 Ray 已經為了同一個理由把夏爾村推到 660（ver -1115）。
    #     這裡直接給 **1024＝不縮**：再高也沒有來源了，而且不縮就沒有重取樣的糊。
    'sat': 0.96, 'val': 0.64,
    'maxdim': 1024,
    # ⚠⚠ **門檻要跟著 `maxdim` 放大**（見 BLK_* 那一段的①：夏爾村踩過 259→675 塊、
    #   fps 腰斬）。440→1024 ⇒ 面積 ×5.41、長度 ×2.33：
    #   `blkMin` 20→108、`blkSplit` 900→4870、`blkCell` 30→70。
    #   不放大的話實測會切出 **1419 塊**（帝都才 344）。
    'blkMin': 108, 'blkSplit': 4870, 'blkCell': 70,
    'towers': 0.55,
    'dropGreen': True,   # ver -1179（Ray：「把東泊的綠色拿掉，純礙事」）——見上方那一段

    'dst': 'eastport_plan.webp',
    'hdst': 'eastport_h.webp',
    'mdst': 'eastport_mass.webp', 'jdst': 'eastport_mass.json',
    'mx': 2003, 'my': 590, 'planW': 700, 'planRot': -1.5708,
    'landmarks': [],
}, {
    # ══ 拉芬斯達爾城 Ravnsdal（ver -1193，美術交件 ver -1163）══════════════
    # 交件單：flight/city/_ravnsdal_plan.md　規格：resources/map/_ravnsdal_spec.md
    # 硬條件美術端都驗過了：輪廓內破洞 0px、四邊不碰框（x 32~1228 / y 18~1227）、
    # 無文字／圖例、沒畫海。⚠ 我這邊複驗過 alpha 與色調，數字對得上。
    # ver -3396：換成 GPT 第二版（Ray：「雪都讓 gpt 再出一個顏色對得上地型的底圖，並且要像帝都那樣 3D 化」）——
    #   冬季、屋頂積雪、建築畫出受光／背光面與投影（帝都那張的畫法），佈局照舊（碼頭、河、車站、教堂原位）。
    #   來源 V 0.713 / S 0.128（不透明區）。舊的平面版 Ravnsdal_topdown.png 留著。
    'src': 'Varnholm_iso.png',
    'unsquash': 1.00,          # 正俯視，不必反投影
    # ⚠⚠ **`maxdim` 給 1254＝不縮**（同東方泊地那一段的理由）：來源就是 1254，
    #   預設 440 會把它縮掉七成，那正是 Ray 退過兩次的「太灰太糊」。
    'maxdim': 1254,
    # ⚠⚠ 門檻跟著 `maxdim` 放大（見 BLK_* 那一段的①）：440→1254 ⇒
    #   面積 ×8.12、長度 ×2.85 ⇒ 20→162、900→7310、30→86。
    #   不放大就會把一棟房子切成一堆碎塊（夏爾村踩過 259→675 塊、fps 腰斬）。
    'blkMin': 162, 'blkSplit': 7310, 'blkCell': 86,
    # ⚠ 色調：**目標訂在成品**（§6.7.5 步驟 5），不是來源。
    #   來源 V 0.659 / S 0.283（美術報 0.660/0.283，我複驗一致）。
    #   基準：北方泊地成品 V 0.401/S 0.135、帝都成品 V 0.422/S 0.235 ——
    #   這是一座有紅瓦的正規城市，取兩者之間偏帝都：**目標 V≈0.41 / S≈0.20**。
    #   ⚠⚠⚠ **基準要取「Ray 簽過的那一張」，不是最舊的那幾張**（ver -1194 修）：
    #     -1193 我瞄準北方泊地(0.401/0.135)與帝都(0.422/0.235)之間 → 成品
    #     V 0.423 / S 0.196，Ray 一看就是「**太糊了，而且掉水裡了**」——
    #     與他當初退東方泊地那一版用的字（「太灰太糊」）是同一句。
    #     **東方泊地 V 0.488 / S 0.271 才是他驗收過的那一張**；北方泊地與帝都
    #     是更早的舊圖，拿它們當目標就是照著被退過的方向調。
    #   反推：val 0.62×(0.488/0.423)≈0.72、sat 0.70×(0.271/0.196)≈0.97。
    # ver -3396：第二版是雪景（來源 V 0.713），四周是雪地 —— 0.72 讓整座城在雪原上是一塊暗灰（實測成品 V 0.50）。拉亮到與周圍雪地同一級。
    'sat': 0.90, 'val': 1.00,
    'towers': 0.55,
    # ══⚠⚠⚠ `dropGreen` **要開**（ver -1194 改；-1193 我判斷錯了）══
    #   -1193 的理由是「這張的綠是城自己的農地與林帶，沒有人要求就不要動」——
    #   **那個理由只看了插畫，沒看它貼到地形上長什麼樣**。實測 A/B（同一個取景、
    #   同一個畫質檔）：東方泊地清楚可讀，拉芬斯達爾**整片化在森林裡** ——
    #   城的外環是綠的、地圖那一帶也是綠的，邊界因此消失，看起來就是一團糊。
    #   那正是 Ray 當初對東方泊地說「把綠色拿掉，**純礙事**」的同一件事。
    #   ⚠ `dropGreen` 只拿掉**從圖框外緣連得進來的**綠 —— 城**內部**的公園與
    #     行道樹不受影響，市街核心一格都不會少。
    'dropGreen': True,
    # 城**內部**剩下的綠（公園／行道樹／內側菜畦）改成積雪的地色（ver -1220，
    # Ray：「拉分斯達爾的飛行地圖上不要有綠色塊」）—— 見 dropGreen 底下那一段。
    'greenSnow': 0.9,
    'dst': 'ravnsdal_plan.webp',
    'hdst': 'ravnsdal_h.webp',
    'mdst': 'ravnsdal_mass.webp', 'jdst': 'ravnsdal_mass.json',
    # ══⚠⚠⚠ 落點與旋轉（ver -1193）══════════════════════════════════════
    # `mx/my` ＝ **Ray 指定的 (577,243)**，不是搜出來的：位置定了之後要問的是
    #   另一題 —— 「**在這一點**，哪一個 planRot 讓碼頭對著水」。
    #   （`place_city.py` 全圖搜出來的是「哪裡最像」，會誠實地把城搬到大陸另一頭；
    #    ver -1193 因此給它加了 `--near`。）
    # ⚠ 那一帶的水文（實測，地圖像素）：
    #     · 一條南北向的河在城心**東邊約 23 格**（由北方 y≈223 流下、向西南彎）
    #     · 一條東西向的大河在城心**南邊約 20 格**（y≈263，x 543~611）
    # ⚠⚠ `planRot = −π/2` 把圖轉成：
    #     **左緣（碼頭）朝南** → 碼頭外緣落在 y≈260，離南邊那條大河只有 3 格
    #       ＝ Ray 的「著水靠岸」與美術點名的「碼頭那一側朝向南方那條河」都成立
    #     **圖的下緣朝東** → 城裡那條河的出口對著東邊那條南北向的河（不是斷頭河）
    #     **圖的右緣（鐵路）朝北** → 鐵路往內陸走
    #   ⇒ 城坐在兩條河的交角裡：南岸停船、東邊接河、北邊出鐵路。
    # ⚠⚠ `planW` **800**（ver -1194 由 700 改）：700 的城在地圖上只有 35 格寬，
    #   細節擠成一團 —— 那是 Ray 說「太糊」的另一半。800 ＝ 與**聖索菲亞同級**
    #   （同樣是 12 格的正規城市），街廓密度也由 5.71 降到 4.38 塊/100世界單位²
    #   （聖索菲亞 3.23／北方泊地 3.67／東方泊地 6.94）。
    #   ⚠⚠ **順便對上碼頭**：hw = 800/2/20 = **20 格** ⇒ 碼頭外緣落在 y = 243+20
    #   = **263**，正好是南邊那條大河的中心線 —— 700 時差 2~3 格、900 會越過去。
    # ⚠ 這三個值與 index.html 的 SETTLEMENTS **必須一致**（見檔頭）。
    'mx': 577, 'my': 243, 'planW': 800, 'planRot': -1.5708,
    'landmarks': [],
}, {
    # ══⚠⚠⚠ 卡耶爾山谷（ver -1244，Ray：「山谷是這張 flight/city/Canyon_topdown.png」）══
    #   **它不是城，是地形** —— 美術交件時特別點名的三件事，接的時候全部照辦：
    #   ① 不進 `SETTLEMENTS`（進了會被 buildRoads 連一條路通到死谷）——
    #      改由 `PLACES` 那一列帶 `plan`，取樣器兩邊都吃（ver -1243 的 `cityPlates`）。
    #   ② **不要 podium**：那道谷是 -1235~-1237 手刻的（`TERRAIN_VALLEY`），
    #      整平就等於把谷填掉，平面圖會貼在一塊平地上。
    #   ③ `nomass` —— 谷底只有骸骨、斷橋、石壇，那些不是多邊形量體表達得了的東西。
    'src': 'Canyon_topdown.png',
    # ⚠⚠⚠ **正俯視 ⇒ `unsquash` 一定要給 1.00**（同北方泊地／夏爾村／拉芬斯達爾）。
    #   預設是 **1.60**（給等角視反投影用的），沒給的話這張 733 寬的谷會被壓成
    #   **458 寬** —— 谷會變成一條細線，而且與地形對不上。第一次建就踩到了。
    'unsquash': 1.00,
    'nomass': True,
    'nowater': True,          # 谷底是乾河床，沒有水面要挖
    # ⚠⚠ `maxdim` 給**原生長邊 1536，不要用預設 440**（東方泊地與拉芬斯達爾的教訓：
    #   440 會把來源縮掉七成 ⇒ Ray 退過兩次的「太灰太糊」）。`nomass` 所以
    #   blkMin/blkSplit/blkCell 用不到。
    'maxdim': 1536,
    # ══ 色調（§6.7.5 第 5 步：先反推一組、建完量成品再修一次）══
    #   來源實測 V 0.535 / S 0.123（1024×1536、alpha>8 佔 39%）。
    #   ⚠⚠ **這一張的目標不是城的基準**：它要與**谷底的棕石地**接得上 ——
    #     那是 -1237 我照 Ray「谷不要草地，用棕石地」鋪的 `rock.col [134,108,78]`
    #     （地圖底色 V≈0.52 / S≈0.36）。拿東方泊地(0.488/0.271)那組去瞄，
    #     貼上去會比它腳下的地淡一階、邊界整圈看得見。
    #   ⇒ 目標 **V≈0.50 / S≈0.30**；反推 val 0.50/(0.535×0.965)≈0.97、sat 0.30/0.123≈2.4。
    #     ⚠ sat 2.4 會把灰岩推成假的暖色 —— 先給 **1.60**（產出 S≈0.20），
    #       建完量成品再決定要不要再推。
    'sat': 2.25, 'val': 0.92,
    'dst': 'canyon_plan.webp',
    'hdst': 'canyon_h.webp',
    'mdst': 'canyon_mass.webp', 'jdst': 'canyon_mass.json',
    # ⚠ `mx/my` 是**平面圖自己的中心**（index.html 那一列的 `planX/planY`），
    #   不是地點座標 (985,858)：那一點是降落點與名牌，不能為了貼圖去搬。
    #   `planW 1200` ⇒ 1200×1800 世界單位（60×90 地圖格），蓋谷的南段，
    #   0.85 texel/世界單位（與帝都同級）。
    # ══⚠⚠⚠ 尺寸與落點（ver -1245，Ray：「成了平貼的了，不用整那麼大，
    #   比船大1倍就好, 放在降落座標」）══════════════════════════════════════
    #   -1244 是「蓋滿整條谷」（planW 1760＝88×184 格）—— 攤成那麼一大片，
    #   它就不再是一個**地點**，而是一張鋪在地形上的貼紙。
    #   ⇒ 改成**降落點上的一小塊**：
    #     · 落點回到 `PLACES` 那一列自己的 (985,858)（拿掉 planX/planY）。
    #     · 大小 ＝ **船的兩倍**。船的世界尺寸是**量出來的**（ver -1245）：
    #       量船在 2D 畫布上的非透明外框（113×165 CSS px），再乘那一點的
    #       「每 CSS 像素幾個世界單位」（2z/BW × BW/W，z 由 drawShip 寫死的
    #       螢幕 y=VIEWH*0.76 反推）⇒ **224 × 326 世界單位**。
    #       取寬的兩倍 ⇒ **planW 450**（成品 450×943 世界＝22×47 地圖格）。
    #   ⚠ 順帶解決解析度：733/450 = **1.63 texel/世界單位**（帝都 0.82）——
    #     -1244 那個 0.42 的問題自己沒了。
    'mx': 985, 'my': 858, 'planW': 450, 'planRot': 0.0,
    'landmarks': [],
}]

# ── 街廓量體（index.html 的量體層用）──────────────────────────────────
# 舊版把高度圖拿去「位移共用的網格頂點」，等於把紋理整片往上剪切，所以高度圖
# 得先糊 5px、planTall 得夾在 26。改成逐街廓拉伸的獨立稜柱之後這些限制都沒了，
# 但需要的資料不一樣：要的是**街廓的多邊形**，不是一張連續的高度場。
#
# ⚠ 怎麼從插畫分出街廓：**局部對比**，不是絕對亮度。這批插畫的街道是淺色、
#   屋頂是深色，但整張圖本身有大範圍明暗（實測 built 區亮度 p10=62 p90=143，
#   沒有雙峰），全域門檻切不出來。用「比鄰域暗」就與大範圍明暗無關。
# ⚠ 門檻取分位數而不是定值：四座城的對比強度差很多（實測 T=5.5~10.7）。
# ⚠ 亮＝街道，但**聖王廳的塔頂受光也是亮的** —— 所以亮度只拿來分街道／街廓，
#   不拿來當高度。高度另外由 hm（地標＋塔）給。
ROOF_Q = 60.0      # 建成區裡有多少比例算「街廓」（其餘是街道）
BLK_MIN = 20       # 小於這個面積的碎塊丟掉（雜訊）
BLK_SPLIT = 900    # 大於這個面積的連通區要再切（不然是一塊台地）
BLK_CELL = 30      # 切大街廓用的格距（插畫像素）
# ⚠⚠ 這三個是**插畫像素**的門檻（ver -1115 起可逐 JOB 覆寫：`blkMin`/`blkSplit`/
#   `blkCell`）。兩個理由一定要能逐城調：
#   ① 它們隨 `maxdim` 變 —— 440→660 面積就是 2.25 倍，沿用同一組門檻會把一棟房子
#      切成一堆碎塊（實測夏爾村 259→675 塊，fps 直接腰斬）。
#   ② **密集市街與村子要的粒度不同**：帝都要切到街廓，村子要的是「一棟房子一塊」
#      （聖王廳只有 24 塊，那正是它看起來立體的原因 —— 塊大、牆高、顏色淺）。
POLY_EPS = 1.5     # 多邊形簡化容差（插畫像素）
POLY_MAX = 12      # 單一街廓的頂點數上限
ATLAS_PAD = 1


def report_ground_shadow(rgb, al, frac=0.62, note=''):
    """**量**地面鋪面上的投影有多重，印出來。不修改任何像素。

    ▍分工
    底圖修正是美術端的工作，不是這支腳本的。這裡只負責把「有多少投影、
    要往哪個方向補多少」量成數字交出去 —— 專案慣例：需要素材就開口，
    別用演算法硬湊（HANDOFF G）。

    ▍為什麼量得出來
    投影不是深色材質，是同一材質乘上一個較暗的光，而且**偏藍**（只被藍天
    照亮）。實測聖王廳廣場：受光 (239,225,207)、陰影 (112,120,144)，
    B/R 從 0.87 升到 1.29。用色度而不是亮度判斷，才不會把中性的深色鋪面
    誤認成陰影 —— 亮度分位數那版就是這樣，把廣場 p95 從 234 推到 255 爆掉。

    ⚠ 只看**中央鋪面圓盤內**（半徑 frac 以內）。藍色穹頂又暗又藍，任何陰影
      偵測都會把它抓進去。
    """
    H2, W2 = al.shape[0], al.shape[1]
    op = al[:, :, 0] > 40
    ys, xs = np.where(op)
    if len(xs) < 100:
        return 0.0
    cx, cy = xs.mean(), ys.mean()
    rr = np.hypot(np.arange(W2)[None, :] - cx, np.arange(H2)[:, None] - cy)
    R0 = np.percentile(np.hypot(xs - cx, ys - cy), 99.0)
    disc = op & (rr < frac * R0) & (rr > 0.10 * R0)
    if disc.sum() < 500:
        return 0.0

    lum = (rgb * np.array([0.299, 0.587, 0.114])).sum(axis=2)
    # ⚠ 用**色度**判斷陰影，不能用亮度分位數。分位數會強制把固定比例的像素
    #   當成陰影 —— 沒有投影的圖照樣被「校正」，鋪面的深色紋路一起被抹平。
    #   實測第一版就是這樣：廣場 p95 從 234 被推到 255（爆掉）、p50 204→244。
    #   陰影的指紋是**偏藍**（只被藍天照亮），與「暗」是兩回事：
    #   實測受光 B/R=0.87、陰影 B/R=1.29。用它就不會誤傷中性的深色鋪面。
    chroma = rgb[:, :, 2] / np.maximum(rgb[:, :, 0], 1.0)
    cl = float(np.percentile(chroma[disc & (lum > np.percentile(lum[disc], 70))], 50))
    ch = float(np.percentile(chroma[disc], 98))
    if ch - cl < 0.12:
        print('  ⚑ 底圖投影量測%s：色度差只有 %.3f，判定無投影' % (note, ch - cl))
        return 0.0
    t = np.clip((chroma - cl) / (ch - cl), 0, 1)
    t = np.where(disc & (lum < np.percentile(lum[disc], 85)), t, 0)

    lit = rgb[disc & (t < 0.15)].mean(axis=0)
    shd_m = disc & (t > 0.75)
    if shd_m.sum() < 300:
        return 0.0
    shd = rgb[shd_m].mean(axis=0)
    frac_sh = float((t[disc] > 0.5).mean())
    print('  ⚑ 底圖投影量測%s：圓盤 %d px，投影佔 %.1f%%' % (note, disc.sum(), 100 * frac_sh))
    print('     受光 (%.0f,%.0f,%.0f)  投影 (%.0f,%.0f,%.0f)  B/R %.2f→%.2f'
          % (lit[0], lit[1], lit[2], shd[0], shd[1], shd[2],
             lit[2] / max(1.0, lit[0]), shd[2] / max(1.0, shd[0])))
    print('     → 美術端補平的話，投影區約需乘 %.2f / %.2f / %.2f (R/G/B)'
          % tuple(np.clip(lit / np.maximum(shd, 1.0), 1.0, 4.0)))
    return frac_sh


def polar_label(jpath, size):
    """把極座標的量體資料畫成一張**標號圖**（來源插畫解析度）。

    回傳 (標號圖 PIL 'L', [(標號, 高度), ...])。

    ▍為什麼是標號圖而不是直接轉座標
    後面的裁切／反投影／縮放是一連串 PIL 運算，自己再算一次座標變換必然對不齊
    （少算一次 thumbnail 就整圈錯位）。把量體畫成圖、讓它跟色圖走**完全同一條**
    管線，對齊就是免費的。

    ▍為什麼量體是極座標
    這座建築是放射對稱的環。實測讓視覺模型報絕對座標會錯得很離譜（前一版
    24 塊裡 9 塊落在建築外、6 對互相重疊），但報「幾點鐘方向、離中心多遠」
    很準 —— 而且環狀扇形只要角度不重疊就**不可能**相交。
    """
    from preview_blocks import polar_to_poly
    J = json.load(io.open(jpath, encoding='utf-8'))
    lv = {L['id']: L['h'] for L in J['levels']}
    P = J['polar']
    lbl = Image.new('L', size, 0)
    d = ImageDraw.Draw(lbl)
    out = []
    n = 0
    for b in J['blocks']:
        h = lv.get(b['level'], 0.0)
        if h <= 0:                      # ground 不生量體
            continue
        n += 1
        d.polygon(polar_to_poly(b, P), fill=n)
        out.append((n, h))
    print('  極座標量體：%d 個（%d 階高度，來源 %s）'
          % (len(out), len(set(h for _, h in out)), os.path.basename(jpath)))
    return lbl, out


def holysee_classes(rgb, al, built):
    """聖王廳專用的分類：圓頂／尖塔／環廊，各給一個固定高度（0..1）。

    ⚠ 為什麼不沿用一般城的「比鄰域暗＝街廓」：那條只抓得到深藍色的圓頂，
      白色尖塔因為**亮**而被歸成街道，整圈尖塔立不起來。
    ⚠ 也不能用亮度硬切：廣場也是淺色石材。但實測廣場落在中間調
      （lum 中位 ~150），尖塔是最亮的一截 —— 取最亮 20% 就切得乾淨，
      而且切出來全是小塊（114 個，最大不到 2000px），沒有一塊是廣場。
    高度是**捏的**，不是從圖上量的：圓頂 0.50、尖塔 1.00、環廊 0.28
    （乘上 index.html 的 planTall=100 就是世界單位）。
    """
    R, G, B = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    lum = (rgb * np.array([0.299, 0.587, 0.114])).sum(axis=2)
    dome = built & (B > R + 8) & (B > 60)
    T = float(np.percentile(lum[built], 80.0))
    spire = built & (~dome) & (lum > T)
    spire = cv2.morphologyEx(spire.astype(np.uint8), cv2.MORPH_OPEN,
                             np.ones((3, 3), np.uint8)).astype(bool)
    rest = built & (~dome) & (~spire)
    # 廣場＝rest 裡最大的那一塊連通區。它是地面，不生量體。
    n, lab, st, _ = cv2.connectedComponentsWithStats(rest.astype(np.uint8), 8)
    ring = rest.copy()
    if n > 1:
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        ring = rest & (lab != big)
        print('  聖王廳：廣場 %d px（不生量體）' % st[big, cv2.CC_STAT_AREA])
    print('  聖王廳分類：圓頂 %.1f%% / 尖塔 %.1f%% / 環廊 %.1f%%'
          % (100 * dome.mean(), 100 * spire.mean(), 100 * ring.mean()))
    return [(spire, 1.00), (dome, 0.50), (ring, 0.28)]


def _components(mask8):
    """連通標記 → [(ox, oy, sub_bool)]。太大的連通區用格子再切。

    ⚠ 用格子切而不是分水嶺：格子的結果是確定性的、邊界筆直（街廓本來就方），
      而分水嶺會依距離變換的雜訊給出蜿蜒的假邊界。
    """
    out = []
    n, lab, st, _ = cv2.connectedComponentsWithStats(mask8, 8)
    for i in range(1, n):
        area = int(st[i, cv2.CC_STAT_AREA])
        if area < BLK_MIN:
            continue
        x0, y0 = int(st[i, cv2.CC_STAT_LEFT]), int(st[i, cv2.CC_STAT_TOP])
        w0, h0 = int(st[i, cv2.CC_STAT_WIDTH]), int(st[i, cv2.CC_STAT_HEIGHT])
        sub = (lab[y0:y0 + h0, x0:x0 + w0] == i)
        if area <= BLK_SPLIT:
            out.append((x0, y0, sub))
            continue
        for gy in range(0, h0, BLK_CELL):
            for gx in range(0, w0, BLK_CELL):
                cut = np.zeros_like(sub)
                cut[gy:gy + BLK_CELL, gx:gx + BLK_CELL] = sub[gy:gy + BLK_CELL, gx:gx + BLK_CELL]
                if cut.sum() < BLK_MIN:
                    continue
                cn, cl, cs, _ = cv2.connectedComponentsWithStats(cut.astype(np.uint8), 8)
                for k in range(1, cn):
                    if cs[k, cv2.CC_STAT_AREA] < BLK_MIN:
                        continue
                    out.append((x0, y0, cl == k))
    return out


def _finish(parts, rgb, al, hm, fixed, note):
    """把連通區變成「多邊形 ＋ 高度 ＋ atlas 上的一格」。

    fixed 為 None 時高度取 hm 在該塊裡的 p80；否則用 fixed[i] 那個固定值。
    """
    blocks = []
    for n_i, (ox, oy, sub) in enumerate(parts):
        cnts, _ = cv2.findContours(sub.astype(np.uint8), cv2.RETR_EXTERNAL,
                                   cv2.CHAIN_APPROX_SIMPLE)
        if not cnts:
            continue
        c = max(cnts, key=cv2.contourArea)
        eps = POLY_EPS
        for _ in range(6):                       # 頂點太多就加大容差再簡化一次
            ap = cv2.approxPolyDP(c, eps, True)
            if len(ap) <= POLY_MAX:
                break
            eps *= 1.6
        if len(ap) < 3:
            continue
        ys, xs = np.where(sub)
        bx0, by0 = int(xs.min()), int(ys.min())
        bx1, by1 = int(xs.max()) + 1, int(ys.max()) + 1
        # ⚠ fixed 允許**逐項** None：地標給固定高度、其餘照舊從 hm 量。
        #   原本是整體判斷 fixed is None，混用就會把一般街廓的高度設成 None。
        fv = None if fixed is None else (fixed[n_i] if n_i < len(fixed) else None)
        if fv is None:
            hv = float(np.percentile(hm[oy:oy + sub.shape[0], ox:ox + sub.shape[1]][sub], 80))
        else:
            hv = float(fv)
        blocks.append({
            'poly': [(int(px) + ox, int(py) + oy) for [[px, py]] in ap],
            'bb': (int(bx0 + ox), int(by0 + oy), int(bx1 - bx0), int(by1 - by0)),
            'h': hv, 'mask': sub, 'mo': (ox, oy),
        })

    # ── Atlas ──────────────────────────────────────────────────────────
    # 每個街廓要有**自己的 alpha**：直接拿 bbox 去貼會把鄰塊與街道一起抬上來，
    # 那就是舊版剪切問題換個樣子。切成獨立 sprite 之後 runtime 一次 drawImage
    # 就好，不必逐塊 clip（clip 要重新光柵化路徑，幾百塊就吃掉畫格時間）。
    order = sorted(range(len(blocks)), key=lambda i: -blocks[i]['bb'][3])
    AW = 1024
    shelf_y, shelf_h, cx = 0, 0, 0
    for i in order:
        bw, bh = blocks[i]['bb'][2] + ATLAS_PAD, blocks[i]['bb'][3] + ATLAS_PAD
        if cx + bw > AW:
            cx = 0
            shelf_y += shelf_h
            shelf_h = 0
        blocks[i]['at'] = (int(cx), int(shelf_y))
        cx += bw
        shelf_h = max(shelf_h, bh)
    AH = shelf_y + shelf_h
    atlas = np.zeros((max(1, AH), AW, 4), np.uint8)
    src = np.dstack([rgb, al]).astype(np.uint8)
    for b in blocks:
        bx, by, bw, bh = b['bb']
        ax, ay = b['at']
        ox, oy = b['mo']
        mk = np.zeros(src.shape[:2], bool)
        mh, mw = b['mask'].shape
        mk[oy:oy + mh, ox:ox + mw] = b['mask']
        tile = src[by:by + bh, bx:bx + bw].copy()
        tile[:, :, 3] = tile[:, :, 3] * mk[by:by + bh, bx:bx + bw]
        atlas[ay:ay + bh, ax:ax + bw] = tile
        del b['mask'], b['mo']
    print('  街廓 %d 塊%s → atlas %dx%d' % (len(blocks), note or '', AW, AH))
    return blocks, Image.fromarray(atlas, 'RGBA')


def extract_blocks(rgb, al, built, hm, name, mode='dark', classes=None, nosplit=False,
                   lmarks=None, lm_mx=0, lm_my=0, lm_hw=1, lm_hh=1,
                   blk_min=None, blk_split=None, blk_cell=None):
    global BLK_MIN, BLK_SPLIT, BLK_CELL
    _keep = (BLK_MIN, BLK_SPLIT, BLK_CELL)
    if blk_min is not None:   BLK_MIN = blk_min
    if blk_split is not None: BLK_SPLIT = blk_split
    if blk_cell is not None:  BLK_CELL = blk_cell
    try:
        return _extract_blocks(rgb, al, built, hm, name, mode, classes, nosplit,
                               lmarks, lm_mx, lm_my, lm_hw, lm_hh)
    finally:
        BLK_MIN, BLK_SPLIT, BLK_CELL = _keep


def _extract_blocks(rgb, al, built, hm, name, mode='dark', classes=None, nosplit=False,
                    lmarks=None, lm_mx=0, lm_my=0, lm_hw=1, lm_hh=1):
    """回傳 (blocks, atlas_image)。blocks 是 dict 列表，座標都在插畫像素空間。

    classes 有給就走「逐類別固定高度」（聖王廳）；否則依 mode 從圖上分街廓。
    mode='dark' 密集市街：街道是**亮**的網、街廓是暗的塊 → 取「比鄰域暗」。

    ⚠ 試過 mode='texture'（局部標準差）想在聖王廳把白色尖塔也抓成街廓 ——
      是退步：整圈環廊連成一個 33000px 的連通區，被格子硬切成方塊，圓頂反而
      消失。真正有效的是 holysee_classes 那種**逐類別**的分法。
    """
    if classes is not None:
        parts, fixed = [], []
        for (m, hv) in classes:
            mm = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN,
                                  np.ones((3, 3), np.uint8))
            if nosplit:
                # ⚠ 極座標量體**整塊不切**。走 _components 的話大於 BLK_SPLIT(900px)
                #   的區塊會被 30px 格子硬切 —— 實測 24 個量體被切成 130 塊，
                #   那正是「城看起來細碎」的來源（整輪最早診斷出來的那件事）。
                #   這批量體是人為定義的完整結構，切了只會把它們變回碎塊。
                ys2, xs2 = np.where(mm > 0)
                if len(xs2) < BLK_MIN:
                    continue
                x0, y0 = int(xs2.min()), int(ys2.min())
                parts.append((x0, y0, mm[y0:ys2.max() + 1, x0:xs2.max() + 1] > 0))
                fixed.append(hv)
                continue
            for pc in _components(mm):
                parts.append(pc)
                fixed.append(hv)
        return _finish(parts, rgb, al, hm, fixed,
                       '（極座標量體，整塊不切）' if nosplit else '（逐類別高度）')

    lum = (rgb * np.array([0.299, 0.587, 0.114])).sum(axis=2)
    lo = np.asarray(Image.fromarray(np.clip(lum, 0, 255).astype(np.uint8))
                    .filter(ImageFilter.GaussianBlur(10.0))).astype(np.float32)
    hp = lum - lo
    T = float(np.percentile(hp[built], ROOF_Q))
    roof = cv2.morphologyEx((built & (hp <= T)).astype(np.uint8), cv2.MORPH_OPEN,
                            np.ones((3, 3), np.uint8))

    # ── 地標：整塊合併，不進格子切分 ───────────────────────────────
    # ⚠ 為什麼要特別處理：_components 對大於 BLK_SPLIT(900px) 的連通區用 30px
    #   格子硬切，宮殿與教堂因此各被切成十幾片。就算把高度加上去，得到的也是
    #   「十幾根高柱」而不是一棟建築 —— 實測帝都種子附近最近的塊只有 48~90px。
    # ⚠ 種子座標是**遊戲內地圖座標**（使用者在 3D 畫面右鍵取的），不是圖上像素。
    #   注意 pick3d 回報的是地形格：點在高建築屋頂上時射線會穿過去打到後方地面，
    #   所以座標會系統性偏向遠方，半徑要給得寬鬆一點。
    parts, fixed = [], []
    if lmarks:
        Hh2, Ww2 = roof.shape
        yy2, xx2 = np.mgrid[0:Hh2, 0:Ww2]
        for L in lmarks:
            u = (L['x'] - lm_mx) * MAP_SCALE / lm_hw
            v = (L['y'] - lm_my) * MAP_SCALE / lm_hh
            px = (u * 0.5 + 0.5) * (Ww2 - 1)
            py = (v * 0.5 + 0.5) * (Hh2 - 1)
            rp = L.get('r', 3.0) * MAP_SCALE / lm_hw * 0.5 * (Ww2 - 1)
            disc = ((xx2 - px) ** 2 + (yy2 - py) ** 2) <= rp * rp
            sel = disc & (roof > 0)
            if sel.sum() < BLK_MIN:
                print('  ⚠ 地標「%s」在 (%.0f,%.0f) 找不到屋頂像素，跳過'
                      % (L.get('n', '?'), L['x'], L['y']))
                continue
            ys2, xs2 = np.where(sel)
            bx, by = int(xs2.min()), int(ys2.min())
            parts.append((bx, by, sel[by:ys2.max() + 1, bx:xs2.max() + 1]))
            fixed.append(L['h'])
            roof[disc] = 0                     # 從一般分割裡挖掉，避免重複
            print('  地標「%s」：%d px 合併成一塊，高度 %.2f（半徑 %.1f 地圖px）'
                  % (L.get('n', '?'), sel.sum(), L['h'], L.get('r', 3.0)))

    parts += _components(roof)
    fixed += [None] * (len(parts) - len(fixed))
    if all(f is None for f in fixed):
        fixed = None
    return _finish(parts, rgb, al, hm, fixed, '（門檻 %.1f）' % T)


hmap = np.asarray(Image.open(HEIGHTMAP).convert('L')).astype(np.float32)
SEA_LEVEL = CLOUD_H / PEAK_SCALE * 255.0     # 高度圖上的海平面灰階值
print('大陸高度圖 %dx%d，海平面灰階 %.1f' % (hmap.shape[1], hmap.shape[0], SEA_LEVEL))

_only = [a.lower() for a in sys.argv[1:]]
if _only:
    JOBS = [J for J in JOBS if any(a in J['src'].lower() or a in J['dst'].lower() for a in _only)]
    print('只處理：%s' % '、'.join(J['src'] for J in JOBS))

for J in JOBS:
    im = Image.open(os.path.join(CITY, J['src'])).convert('RGBA')
    # ⚠ 有些插畫是**不透明白底**（實測 Capital / MTown 的四角是 253,253,254,255），
    #   直接進羽化流程會找不到邊緣，城就變成一塊硬邊的方形貼圖貼在地上。
    #   白底改用「離白色的距離」轉成 alpha（同 build_dock.py）——單一門檻二值化
    #   會在建物邊緣留一圈白。
    _a0 = np.asarray(im)
    if _a0[:, :, 3].min() > 250:
        # 背景色由四邊外圈的中位數估出來（不假設是純白：實測 Capital 的背景是
        # 帶灰的漸層，用「離純白的距離」去背會留下一角不透明 —— 那一角就會變成
        # 一塊蓋在地形上的淡色方塊）。
        _e = np.concatenate([_a0[:3, :, :3].reshape(-1, 3), _a0[-3:, :, :3].reshape(-1, 3),
                             _a0[:, :3, :3].reshape(-1, 3), _a0[:, -3:, :3].reshape(-1, 3)])
        _bg = np.median(_e, axis=0)
        _d = np.abs(_a0[:, :, :3].astype(np.float32) - _bg[None, None, :]).max(axis=2)
        # 容差由背景本身的離散度決定：Capital 的背景是 233~253 的漸層，
        # 固定容差 8 會讓亮的那一角仍然半透明地留下來（實測 coverage 98.9%）。
        _sp = float(np.percentile(np.abs(_e.astype(np.float32) - _bg[None, :]).max(axis=1), 92))
        _t0 = max(10.0, _sp * 1.6)
        _al = np.clip((_d - _t0) / 40.0, 0, 1) * 255.0
        im = Image.fromarray(np.dstack([_a0[:, :, :3].astype(np.float32), _al]).astype(np.uint8), 'RGBA')
        print('  %s：不透明背景 (%d,%d,%d) → 去背，保留 %.1f%%'
              % (J['src'], _bg[0], _bg[1], _bg[2], 100.0 * (_al > 40).mean()))
    # 極座標量體：在**裁切之前**畫成標號圖，之後跟色圖走同一條管線（見 polar_label）
    _lbl, _lblH = (polar_label(os.path.join(CITY, J['polarBlocks']), im.size)
                   if J.get('polarBlocks') else (None, None))

    a = np.asarray(im)[:, :, 3]
    ys, xs = np.where(a >= 128)
    _box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    im = im.crop(_box)
    if _lbl is not None:
        _lbl = _lbl.crop(_box)
    w, h = im.size
    # ⚠ UNSQUASH 是「等角視 → 俯視」的反投影。素材本身若已經是頂視圖就不能再套，
    #   套了會把圓形的廣場拉成橢圓。逐 JOB 可覆寫。
    _uq = J.get('unsquash', UNSQUASH)
    im = im.resize((w, int(round(h * _uq))), Image.LANCZOS)
    _md = J.get('maxdim', MAXDIM)   # 逐 JOB 覆寫輸出長邊（ver -827：小村莊壓低＝像素化）
    if max(im.size) > _md:
        im.thumbnail((_md, _md), Image.LANCZOS)
    if _lbl is not None:
        # ⚠ 一律 NEAREST：標號是類別不是顏色，插值會在兩塊之間生出不存在的標號。
        _lbl = _lbl.resize(im.size, Image.NEAREST)

    arr = np.asarray(im).astype(np.float32)
    rgb, al = arr[:, :, :3], arr[:, :, 3:]

    # ══⚠⚠⚠ `dropGreen`：把**城緣的綠地**從 footprint 挖掉（ver -1179，Ray：
    #   「把東泊的綠色拿掉，純礙事」）══════════════════════════════════
    # 為什麼在這裡做而不是請美術重畫：那是一次生圖額度，而這件事**程式端算得出來**
    # —— 挖掉之後那一塊就交還給地形，周圍本來就是森林，接得比畫的還自然。
    #
    # ⚠⚠⚠ **只挖「與城外相連」的那一片**，不是所有綠色。
    #   城裡本來就有小綠院子與行道樹，一起挖掉就會在輪廓之內開出破洞 ——
    #   而那正是憲法 §6.8 的硬條件（「輪廓之內必須完全不透明」），
    #   破洞在畫面上與**渲染的破圖長得一模一樣**，會害人查錯方向。
    #   作法：把「透明 ∪ 綠」當成可通行，從**四邊**做連通分量；
    #   碰得到邊界的那些分量裡的綠才挖。被房子圍起來的院子通不到外面，自然留著。
    #   （同這個管線鍵掉 Gemini 棋盤格時用的那一招。）
    # ⚠ 判綠用**原圖**（sat/val 之前）：色調對齊會把綠地推向地形色，判過再對齊
    #   才不會互相干擾。挖完那一片也就不會再進「綠地」的取樣，對齊只管院子。
    # ⚠ 門檻寫成參數：`dropGreen` 給 True 用預設，給數字＝要綠多少才算
    #   （G 比 R、B 各高多少）。太鬆會咬到偏綠的鋪面。
    if J.get('dropGreen'):
        _gt = 10 if J['dropGreen'] is True else int(J['dropGreen'])
        _R0, _G0, _B0 = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
        _green = (_G0 > _R0 + _gt) & (_G0 > _B0 + _gt)
        _clear = al[:, :, 0] <= 40
        _pass = (_green | _clear).astype(np.uint8)
        if cv2 is not None:
            _n, _lab = cv2.connectedComponentsWithAlgorithm(
                _pass, 4, cv2.CV_32S, cv2.CCL_DEFAULT) if hasattr(cv2, 'CCL_DEFAULT') \
                else cv2.connectedComponents(_pass, 4)
            _edge = set(np.unique(np.concatenate([
                _lab[0, :], _lab[-1, :], _lab[:, 0], _lab[:, -1]]))) - {0}
            _outside = np.isin(_lab, list(_edge)) if _edge else np.zeros_like(_pass, bool)
        else:
            # 沒有 cv2 的退路：整片綠都挖（會連院子一起挖掉，所以只是退路）
            _outside = _pass.astype(bool)
        _kill = _green & _outside & (~_clear)
        al[_kill] = 0
        print('  挖掉城緣綠地：%.1f%% 的像素（門檻 G−R,G−B > %d）'
              % (_kill.mean() * 100, _gt))

        # ══⚠⚠ `greenSnow`：**城內部**剩下的綠改成積雪的地色（ver -1220，Ray：
        #   「拉分斯達爾的飛行地圖上不要有綠色塊」）══════════════════════
        # `dropGreen` 只處理得了「與城外相連」的那一片 —— 被房子圍起來的公園、
        # 行道樹、內側的菜畦通不到外面，所以照樣是綠的，在雪城上特別刺眼。
        # ⚠⚠ **不可以挖掉**：輪廓之內必須完全不透明（憲法 §6.8），挖了就是破洞，
        #   而破洞在畫面上與**渲染的破圖長得一模一樣**，會害下一個人查錯方向。
        #   所以這裡是**改色**不是挖洞。
        # ⚠ 改成雪色而不是石色：這座城的城鎮背景本來就在下雪（見
        #   `resources/map/_ravnsdal_spec.md` §七），空拍卻一片雪都沒有 ——
        #   順手把兩邊拉近一步。⚠ 真正的積雪（屋頂受雪面／背陽面）仍然是美術的事。
        # ⚠ 用 `mix` 不用整片填死：留一點原本的明暗，不然那幾塊會變成無紋理的白斑。
        if J.get('greenSnow'):
            _ss = 0.85 if J['greenSnow'] is True else float(J['greenSnow'])
            _rest = _green & (~_kill) & (~_clear)
            if _rest.any():
                _sc = np.array([226.0, 233.0, 242.0])          # 偏冷的雪白
                _px = rgb[_rest].astype(np.float64)
                _lum = (_px * np.array([0.299, 0.587, 0.114])).sum(axis=1, keepdims=True)
                # 保留原本的明暗（±12%），只把**色相**換掉
                _tgt = _sc * (0.88 + 0.24 * (_lum / 255.0))
                rgb[_rest] = np.clip(_px + (_tgt - _px) * _ss, 0, 255)
                print('  城內綠地改積雪色：%.1f%% 的像素（強度 %.2f）'
                      % (_rest.mean() * 100, _ss))

    # 底圖投影量測（只印數字，不改像素 —— 修圖是美術端的工作）
    if J.get('shadowCheck'):
        report_ground_shadow(rgb, al, float(J['shadowCheck']))

    # 色調對齊（見上方 SAT/VAL）。逐 JOB 可覆寫 sat/val（ver -828：夏爾村太黑 → 提亮）。
    _sat = J.get('sat', SAT); _val = J.get('val', VAL)
    lum = (rgb * np.array([0.299, 0.587, 0.114])).sum(axis=2, keepdims=True)
    rgb = np.clip((lum + (rgb - lum) * _sat) * _val, 0, 255)

    # ── 逐類別色調對齊（ver -210）────────────────────────────────────
    # ⚠ 上面那組 SAT/VAL 是**全圖一個值**，對著「近景地表均值」調的。但綠地與
    #   屋頂要對齊的目標不同，一個全域係數不可能同時對上兩者 —— 實測聖索菲亞城
    #   的綠地是 RGB(55,66,38)、落點周圍地圖的綠地是 (76,88,57)，暗了 26%，
    #   所以城裡的公園讀起來是另一種植被，城與地形的接縫就浮出來。
    # 作法：只對綠地（與水）套一組**乘法增益**，把它們的均色推到地圖在**這座城
    #   落點附近**的同類均色。乘法而不是換色 —— 插畫自己的明暗變化要留著。
    # ⚠ 增益夾在 [0.6,1.8]：插畫若本來就接近就幾乎不動，差太多也不會過曝。
    # ⚠ 遮罩要羽化，否則公園邊緣會出現一圈硬色階。
    # ⚠⚠ ver -1114：城外那一圈**找不到同類就往外擴**（Ray：「綠色跟地形咬合得不好」）。
    #   夏爾村的 planW 只有 360 → 半徑 9 個地圖像素，那一圈大半是湖與岩地，
    #   綠地樣本不到 40 個就整個跳過對齊 —— 於是插畫的綠原封不動貼上去，
    #   與周圍的森林是兩種綠。村子越小越容易踩到（圈是照 planW 算的）。
    #   作法：由近而遠試幾圈，取**第一圈有足夠樣本的**（仍然是「附近」的顏色）。
    _rings = None
    if J.get('toneMatch', True):
        _tr = np.asarray(Image.open(os.path.join(HERE, 'silvermoon_terrain.png'))
                         .convert('RGB')).astype(np.float32)
        _yy, _xx = np.mgrid[0:_tr.shape[0], 0:_tr.shape[1]]
        _rad = J['planW'] * 0.5 / MAP_SCALE
        _d = np.sqrt((_xx - J['mx']) ** 2 + (_yy - J['my']) ** 2)
        _rings = [(k, _tr[(_d > _rad * 0.9) & (_d < _rad * k)])
                  for k in (2.0, 4.0, 8.0, 16.0)]

    def _match(mask, pick, name):
        """把 mask 內的像素乘一組增益，均色對上地圖同類的均色。"""
        if _rings is None or mask.sum() < 40:
            return
        ring = sel = None
        for k, rg in _rings:
            s2 = pick(rg[:, 0], rg[:, 1], rg[:, 2])
            if s2.sum() >= 40:
                ring, sel = rg, s2
                if k > 2.0:
                    print('  逐類別對齊 %s：城外一圈樣本不足，擴到 %.0f 倍半徑' % (name, k))
                break
        if ring is None:
            print('  逐類別對齊：地圖上找不到足夠的%s，跳過' % name)
            return
        tgt = ring[sel].mean(axis=0)
        # ⚠ 地圖 PNG 的顏色是**畫面上的顏色之前**的東西：地形每像素還會再過一道
        #   GRADE_SAT 去飽和（index.html 的內迴圈）。直接拿原始色當目標，等於替
        #   綠地把去飽和還原掉，倍率正好 1/0.68 ≈ 1.47 —— 實測畫面上城的綠比
        #   周圍森林飽和 2~3 倍就是這麼來的（沿同一列橫掃剖面量到的）。
        #   所以目標色要先過同一道去飽和。
        _tl = float((tgt * np.array([0.299, 0.587, 0.114])).sum())
        tgt = _tl + (tgt - _tl) * GRADE_SAT
        cur = rgb[mask].mean(axis=0)
        gain = np.clip(tgt / np.maximum(cur, 1.0), 0.6, 1.8)
        soft = np.asarray(Image.fromarray((mask * 255).astype(np.uint8), 'L')
                          .filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32) / 255.0
        rgb[:] = np.clip(rgb * (1 + (gain - 1) * soft[:, :, None]), 0, 255)
        print('  逐類別對齊 %s：(%.0f,%.0f,%.0f) → (%.0f,%.0f,%.0f)  增益 %.2f/%.2f/%.2f'
              % (name, cur[0], cur[1], cur[2], tgt[0], tgt[1], tgt[2], *gain))

    _R, _G, _B = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    _op = al[:, :, 0] > 40
    _mveg = (_G > _R + 6) & (_G > _B + 6) & _op
    _mwat = (_B > _R + 8) & (_B > 50) & _op & (not J.get('nowater', False))
    _match(_mveg, lambda r, g, b: (g > r + 6) & (g > b + 6), '綠地')
    _match(_mwat, lambda r, g, b: (b > r + 16) & (b > g + 4) & (b > 70) & (b < 200), '水域')

    H2, W2 = al.shape[0], al.shape[1]
    yy, xx = np.mgrid[0:H2, 0:W2].astype(np.float32)

    # 外緣羽化（見 FEATHER）：沿插畫自己的輪廓往內
    r_f = max(2.0, min(W2, H2) * FEATHER * 0.5)
    mask = Image.fromarray((al[:, :, 0] > 40).astype(np.uint8) * 255, 'L')
    soft = np.asarray(mask.filter(ImageFilter.GaussianBlur(r_f))).astype(np.float32) / 255.0
    t = np.clip((soft - 0.30) / 0.45, 0, 1)
    al = al * (t * t * (3 - 2 * t))[:, :, None]

    # 依海岸線裁切：每個像素換算到大陸座標，取樣高度圖
    hw = J['planW'] * 0.5
    hh = hw * H2 / W2
    ca, sa = np.cos(J['planRot']), np.sin(J['planRot'])
    u = (xx / (W2 - 1)) * 2 - 1
    v = (yy / (H2 - 1)) * 2 - 1
    lx, ly = u * hw, v * hh
    wx = J['mx'] + (lx * ca - ly * sa) / MAP_SCALE
    wy = J['my'] + (lx * sa + ly * ca) / MAP_SCALE
    xi = np.clip(np.round(wx).astype(np.int32), 0, hmap.shape[1] - 1)
    yi = np.clip(np.round(wy).astype(np.int32), 0, hmap.shape[0] - 1)
    land = hmap[yi, xi] > SEA_LEVEL
    # ⚠ 這裡**不再**用海岸線去裁 alpha。裁了會把城咬掉一角——插畫的城是完整的，
    #   被真實陸塊切開就沒有城市全貌可言。改成反過來：讓**地形去遷就插畫**
    #   （index.html 的整平 pass 依這張圖的水域遮罩挖海／填地），
    #   海岸線因此自動與插畫一致，一格都不用裁。
    print('  與大陸現況吻合：%.1f%%（不裁，改由地形遷就插畫）' % (land.mean() * 100))

    out = Image.fromarray(np.concatenate([rgb, al], axis=2).astype(np.uint8), 'RGBA')
    out.save(os.path.join(CITY, J['dst']), quality=QUALITY, method=6)

    # ── 低解析縮圖 *_plan_lo.webp ─────────────────────────────────────
    # index.html 的地形雕刻（挖城外水域）只把這張圖取樣到 192×192 —— 全解析度
    # 那張**唯一的客戶是 3D 那面盤子**。分出縮圖之後開場只抓縮圖，全圖延後到
    # 玩家飛進 PREFETCH_R 才載（見 index.html 的 ensureCityArt）。
    # ⚠ 一定要保長寬比：index.html 是拿 img.height/img.width 去算城的世界高度，
    #   壓成正方形會讓臨海城的水域遮罩整個位移。
    LO_W = 192
    lo = out.resize((LO_W, max(1, int(round(LO_W * out.height / out.width)))),
                    Image.LANCZOS)
    lodst = J['dst'].replace('_plan.webp', '_plan_lo.webp')
    lo.save(os.path.join(CITY, lodst), quality=QUALITY, method=6)
    print('  縮圖 %s  %dx%d' % (lodst, lo.width, lo.height))

    # ── 高度圖 ────────────────────────────────────────────────────────
    # 依顏色粗分三類：水（藍）／植被（綠）／其餘＝建成區。
    # ⚠ 用色相分類而不是亮度：這張圖的街道是淺色、屋頂是深色，照亮度分會把
    #   街道當成低地、屋頂當成高地，結果是整片鋸齒。
    R, G, B = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    # ⚠ nowater：聖王廳頂視圖的圓頂是深藍色，會整片被判成水（實測 24.1%）。
    #   那不只是高度歸零 —— index.html 還會依這張水域遮罩去挖海，
    #   等於把聖座挖成一片海。純建築群的素材要明講「這裡沒有水」。
    water = np.zeros(R.shape, bool) if J.get('nowater') else ((B > R + 10) & (B > 60))
    veg = (G > R + 6) & (G > B + 6)
    built = (~water) & (~veg) & (al[:, :, 0] > 40)
    hm = np.where(built, H_BUILT, 0.0).astype(np.float32)
    # ── 外部高度圖（ver -827，Ray 交 Shinier_topdown_height）───────────────
    # 直接吃**灰階當高度**（水＝純黑＝0、最高＝最亮），不從插畫顏色推。它與 plan
    # 同構圖，所以照 plan 的裁切框 `_box` 裁、再縮到 W2×H2 對齊。水＝黑 → 那裡不長東西。
    if J.get('hsrc'):
        _hi = (Image.open(os.path.join(CITY, J['hsrc'])).convert('L')
               .crop(_box).resize((W2, H2), Image.LANCZOS))
        _hg = np.asarray(_hi).astype(np.float32) / 255.0
        water = _hg < J.get('waterLevel', 0.06)
        veg = np.zeros(R.shape, bool)
        built = (~water) & (al[:, :, 0] > 40)
        hm = _hg

    # ── 依底圖把個別建物立體化（塔林立的城要用）──────────────────────
    # 作法：取亮度的**局部對比**（原圖減去大半徑模糊）。等角視插畫裡，越高的
    # 東西頂面越亮、旁邊的陰影越深，所以局部對比就是「這棟比鄰居高多少」的代理。
    # ⚠ 不能直接拿亮度當高度：街道是淺色、屋頂是深色（build_city 開頭那條警告），
    #   照亮度分會把街道抬成高地。局部**對比**沒有這個問題——它比的是鄰域，
    #   街道整片一樣亮，對比為零。
    # ⚠ 模糊半徑要比一棟建物大、比整個街區小，不然要嘛沒反應要嘛整片一起抬。
    _tw = J.get('towers', 0.0)
    if _tw > 0:
        _lum = (rgb * np.array([0.299, 0.587, 0.114])).sum(axis=2)
        _lo = np.asarray(Image.fromarray(np.clip(_lum, 0, 255).astype(np.uint8), 'L')
                         .filter(ImageFilter.GaussianBlur(9.0))).astype(np.float32)
        _hp = np.clip((_lum - _lo) / 26.0, 0, 1)          # 0＝與鄰居齊平，1＝明顯突出
        hm = np.maximum(hm, np.where(built, H_BUILT + _hp * (_tw - H_BUILT), 0.0))
        print('  依底圖立體化：突出面積 %.1f%%（塔頂上限 %.2f）'
              % (100.0 * ((_hp > 0.35) & built).mean(), _tw))
    for (lu, lv, rad, hv) in J['landmarks']:
        dd = np.sqrt((xx - lu * W2) ** 2 + (yy - lv * H2) ** 2) / (rad * W2)
        hm = np.maximum(hm, np.clip(1.0 - dd, 0, 1) ** 0.6 * hv)
    # 海上不長東西。⚠ 用**插畫自己的**水域而不是大陸現況：
    #   地形會被改成跟插畫一致，所以該以插畫為準。
    hm = hm * (~water)
    hb = Image.fromarray((np.clip(hm, 0, 1) * 255).astype(np.uint8), 'L')
    # ⚙ 糊得夠多很重要：高度是用來位移網格頂點的，相鄰頂點高度差太大，
    #   那一格的仿射矩陣就會被剪成長條（實測：近距離整座城拖曳）。
    hb = hb.filter(ImageFilter.GaussianBlur(5.0))
    hb.save(os.path.join(CITY, J['hdst']), quality=QUALITY, method=6)

    # ── 街廓量體 ──────────────────────────────────────────────────────
    # ⚠ 用**未糊**的 hm 取高度：上面那個 5.0 的模糊是舊版位移網格頂點時的必要
    #   妥協（相鄰頂點高差太大會把格子剪成長條）。稜柱各自獨立，不需要糊。
    # ⚠ `nomass`（ver -827）／沒裝 cv2 → 略過量體層（小村莊用不到牆體；或 cv2 未就緒時
    #   先產可視的 plan/height 素材，之後再補量體）。
    if J.get('nomass') or cv2 is None:
        print('  略過街廓量體：%s（nomass=%s，cv2=%s）'
              % (J['dst'], bool(J.get('nomass')), cv2 is not None))
    else:
        if _lbl is not None:
            _L = np.asarray(_lbl)
            _cls = [(_L == k, hv) for (k, hv) in _lblH if (_L == k).sum() >= BLK_MIN]
        else:
            _cls = holysee_classes(rgb, al, built) if J.get('classes') == 'holysee' else None
        blocks, atlas = extract_blocks(rgb, al, built, hm, J['dst'],
                                       J.get('blockmode', 'dark'), _cls,
                                       nosplit=_lbl is not None,
                                       lmarks=J.get('landmarkMass'),
                                       lm_mx=J['mx'], lm_my=J['my'],
                                       lm_hw=J['planW'] * 0.5,
                                       lm_hh=J['planW'] * 0.5 * H2 / W2,
                                       blk_min=J.get('blkMin'),
                                       blk_split=J.get('blkSplit'),
                                       blk_cell=J.get('blkCell'))
        atlas.save(os.path.join(CITY, J['mdst']), quality=QUALITY, method=6)
        json.dump({
            'w': W2, 'h': H2,
            'atlas': J['mdst'],
            'aw': atlas.width, 'ah': atlas.height,
            # poly：插畫像素座標；at：在 atlas 上的位置；bb：在插畫上的外框；h：0..1
            'b': [{'p': [c for xy in b['poly'] for c in xy],
                   'bb': list(b['bb']), 'at': list(b['at']),
                   'h': round(b['h'], 4)} for b in blocks],
        }, io.open(os.path.join(CITY, J['jdst']), 'w', encoding='utf-8'), separators=(',', ':'))

    print('%s  %dx%d  →  %s / %s  %dx%d'
          % (J['src'], w, h, J['dst'], J['hdst'], out.width, out.height))
