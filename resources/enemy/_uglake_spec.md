# 地下湖空戰怪 — 交件單（美術 → 程式）

> 2026-12-10 Ray：「骨蕨懸刺者（正向）以外 I 全過全交」

設計：某座地下湖的空戰怪，寄生／共生植物系（菟絲般的纏繞莖、吸器、傷口花），全空戰。
三向設定圖與提案在 `resources/enemy/_proposals/`（底線資料夾，遊戲不讀）。

## ✅ 已交：側面飛行圖＋側面飛行待機（8 隻）

- 側面圖：`resources/enemy/mon_uglake_<名>_side.webp`，1536×1024 橫式、真 alpha（GPT 直出／GPT 重製）、頭朝左。
- 待機：`resources/enemy/anim/mon_uglake_<名>_side_idle_v1/`（`frame_NN.webp`＋`anim.json`）
  Wan 寬畫布振翅模式（960×704、FIT 0.62、OY 0.95），**空戰剪法**：48 格全留、24fps、loop；
  交件已加 FITCANVAS（整組等比縮回立繪畫布，縮放倍率見下表，進遊戲再調裁切）。

| 鍵 `<名>` | 中文名 | FITCANVAS | 備註 |
|---|---|---|---|
| scalewing | 鱗刃風蜥 | ×0.64 | 生成時第 21–29 格尾端碰右緣（交件畫布已縮回） |
| twinhead | 根角雙首蛇翼 | ×0.72 | |
| shieldscorp | 棘殼滑空蠍蜥 | ×0.65 | 生成時第 22–24 格碰右緣 |
| wallroot | 攀壁根鱗獸 | ×0.93 | 以背上骨翼飛行 |
| sewnwing | 縫翅刃蟲 | ×0.79 | |
| saccrown | 囊冠飛魘 | ×0.92 | |
| sicklearm | 鐮臂掠飛者 | ×0.66 | |
| swarmling | 群飛蟲（單隻） | ×0.93 | Ray：複數敵出一隻就好 |

### 2026-12-10 改色（Ray：「顏色不要全偏紅」「綠色再深一點、低彩度」）

除了囊冠飛魘（saccrown）保持原色，其餘 7 隻的側面圖與待機都換成改色版（同檔名覆蓋，舊紅色版在 `_recycle/`）。
改法：`tools/anim/recolor_hue.py`（只換紅色系、骨白與線稿不動，48 格同一套參數）。

| 鍵 | 主色 |
|---|---|
| scalewing | 深青苔綠 | 
| twinhead | 藍紫 |
| shieldscorp | 鏽褐 |
| wallroot | 暗綠 |
| sewnwing | 淡紫 |
| sicklearm | 橘黃 |
| swarmling | 琥珀 |
| saccrown | 原色（紅） |

## ✅ 已交：骨蕨懸刺者（爬牆待機，原色）

- 圖：`resources/enemy/mon_uglake_spider_front.webp`（正面、GPT 重繪真 alpha）
- 待機：`resources/enemy/anim/mon_uglake_spider_front_crawl_idle_v1/`（貼在洞壁上原地爬，48 格 24fps，FITCANVAS ×0.89）
- 程式端：ASSETS 指向 `mon_uglake_spider_front`，`ENEMY_IDLE` 加 `mon_uglake_spider_front` 一列（資料夾名是 `_crawl_idle_v1`，不是 `_side_idle_v1`）。

## ⚠ 未交
- 類節肢 v2 其餘三隻、類兩棲四宮格：未決。

## ⚠ 程式端要接的（美術不碰 code）

1. `config.js` 為這 8 隻建敵人卡（數值、kind、stage 由 Ray／程式端定），ASSETS 指向 `mon_uglake_<名>_side`。
2. `config.ENEMY_IDLE` 加 `mon_uglake_<名>_side` 一列（照檔名查 `anim/…_side_idle_v1`）。
3. 逐隻量取景（fit）—— 翼展寬，多數 FITCANVAS 縮了三成以上。
