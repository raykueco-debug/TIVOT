# 地下湖空戰怪 — 交件單（美術 → 程式）

> 2026-12-10 Ray：「骨蕨懸刺者（正向）以外 I 全過全交」

設計：某座地下湖的空戰怪，寄生／共生植物系（菟絲般的纏繞莖、吸器、傷口花），全空戰。
三向設定圖與提案在 `resources/enemy/_proposals/`（底線資料夾，遊戲不讀）。

> ⚠⚠ **12-11 Ray：鱗刃風蜥、根角雙首蛇翼、棘殼滑空蠍蜥、攀壁根鱗獸「先移出地下湖，放入空戰怪池」**。
> 素材照舊（檔名、3D 都不動）；程式端（`flight/index.html` 的 `uglake_*` 那段 rarity/池子）已轉交空戰副理，
> 地下古城腔室 D／E／F／Q 的主題怪已通知地圖副理待換。地下湖留 5 隻：縫翅刃蟲、囊冠飛魘、鐮臂掠飛者、群飛蟲、骨蕨懸刺者。
> 同時開第二批類蟲怪：四向圖 5 張在 `_proposals/_3d/4view/mon3d_uglake_<鍵>_4view_v1.png`
> （hornbeetle 根角鞘翅甲／tailhawk 長軀蜓／rootgnat 吸根蚊／barkwasp 樹皮巢蜂／budlantern 燈籠蠟蟬，名字暫定），
> 提示詞在 `_proposals/uglake_bug_prompts.md`，等 Ray 審。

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
| sewnwing | 縫翅刃蟲 | ×0.79 | A＝`anim/mon_uglake_sewnwing_side_atk_v1/`（12-11 Kling 尾針螫→往下滑出，打到第 21 格，見 TO_CODE_attack.md） |
| saccrown | 囊冠飛魘 | ×0.92 | |
| sicklearm | 鐮臂掠飛者 | ×0.66 | A＝`anim/mon_uglake_sicklearm_side_atk_v1/`（12-11 Kling 雙鐮劈下→飛遠，打到第 16 格，見 TO_CODE_attack.md） |
| swarmling | 群飛蟲（單隻） | ×0.93 | Ray：複數敵出一隻就好 |

### 2026-12-10 Ray 剪片（animechk _cut）

9 支待機都換成 Ray 剪過的版本（24fps、loop），格數：scalewing 40／twinhead 38／sicklearm 34／shieldscorp 26／wallroot 24／saccrown 22／sewnwing 21／spider 20／swarmling 17。
程式端照 `anim.json` 的 `frames` 讀，不必改別的。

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
- 待機：`resources/enemy/anim/mon_uglake_spider_front_crawl_idle_v1/`（貼在洞壁上原地爬，Ray 剪過 20 格 24fps，FITCANVAS ×0.90）
- 程式端：ASSETS 指向 `mon_uglake_spider_front`，`ENEMY_IDLE` 加 `mon_uglake_spider_front` 一列（資料夾名是 `_crawl_idle_v1`，不是 `_side_idle_v1`）。

## ✅ 已交：類蟲第二批的側面飛行待機（12-12，5 隻）

- 側面圖：`resources/enemy/mon_uglake_<名>_side.webp`（12-11 已交）。
- 待機：`resources/enemy/anim/mon_uglake_<名>_side_idle_v1/`。
  - 用 Wan 寬畫布振翅模式跑：960×704、FIT 0.62、OY 0.95。
  - **Ray 剪過**（`out/export/uglake_<名>_idle_cut`）：24fps、loop。
  - 交件做法：用 deliver_idle_lite，scale 1.0，加 FITCANVAS。

| 鍵 | 中文名（暫定） | 格數 | FITCANVAS | 備註 |
|---|---|---|---|---|
| hornbeetle | 根角鞘翅甲 | 16 | — | |
| tailhawk | 長軀蜓 | 16 | ×0.95 | |
| rootgnat | 吸根蚊 | 16 | ×0.77 | |
| barkwasp | 樹皮巢蜂 | 28 | — | |
| budlantern | 燈籠蠟蟬 | 14 | ×0.81 | |

- 程式端要接：同上面那 8 隻的三條。建敵人卡；`ENEMY_IDLE` 加 `mon_uglake_<名>_side` 一列；逐隻量取景。
- 3D：只有提案，在 `_proposals/_3d/mv/<名>/`，還沒交進 flight。
- Ray 問：程式能不能讓足部有昆蟲動作？見下一段。

## ⚠ 未交
- 類節肢 v2 其餘三隻、類兩棲四宮格：未決。

## ⚠ 程式端要接的（美術不碰 code）

1. `config.js` 為這 8 隻建敵人卡（數值、kind、stage 由 Ray／程式端定），ASSETS 指向 `mon_uglake_<名>_side`。
2. `config.ENEMY_IDLE` 加 `mon_uglake_<名>_side` 一列（照檔名查 `anim/…_side_idle_v1`）。
3. 逐隻量取景（fit）—— 翼展寬，多數 FITCANVAS 縮了三成以上。

## ✅ 3D 模型（2026-12-10 交件）

流程：GPT 四視圖（`_proposals/_3d/4view/mon3d_uglake_<鍵>_4view_v1.png`）
→ `tools/sky3d/match4.py` 色調對齊到定稿 2D（7 隻改色版、saccrown／spider 原色）→ `_4view_m.png`
→ `prep4.py uglake_<鍵>` → `run_hy.py uglake_<鍵>`（Hunyuan3D-2mv）→ `bake.py` → `dropbits.py`（減面後的碎塊）。
→ `flatcells.py`（Ray：「顏色再簡化一些」：去細線＋減色，4 色；twinhead／saccrown／spider 5 色），bake 加 `--cells _cells_flat`。
交件：`flight/enemy/flm_uglake_<鍵>/`（mon3d.glb／mon3d_lo.glb／mon3d_atlas.webp），9 隻。

| 鍵 | bake 額外參數（去 Hunyuan 背後平板） |
|---|---|
| scalewing／twinhead／sicklearm | 無 |
| shieldscorp | `--planez=0.52,0.07 --hi 19000` |
| wallroot | `--planez=-0.836,0.07 --crop="-1.1,-1.1,-1.1,-0.08,1.1,-0.76;0.08,-1.1,-1.1,1.1,1.1,-0.76;-1.1,-0.19,-1.1,1.1,1.1,-0.76"` |
| sewnwing | `--planez=-0.838,0.07 --keep 0.3` |
| swarmling | `--planez=-0.645,0.07 --crop="-1.1,-1.1,-0.68,1.1,1.1,-0.61"` |
| saccrown | `--planez=-0.839,0.07 --hi 22000` |
| spider | `--cropn="-0.04,-2,-2,0.04,2,2,0" --crop="-0.03,0.55,-0.8,0.03,0.9,0.05"` |

每支 bake 完都跑 `dropbits.py <glb>`（hi、lo 兩支）。
⚠ 程式端要接：`flight/drg3d.js` 的 DEF 每隻一列（`dir:'enemy/flm_uglake_<鍵>/', file:'mon3d'`）＋flap 參數。翅膀在背上的（wallroot、sewnwing、swarmling）與無翅的 spider 不適用側翼鉸鏈，要另議。

## 囊冠飛魘（saccrown）的 A／M 與幼蟲（12-11，Ray）
> 「囊冠飛魘 讓GPT生幼蟲 有點像水母」「M是向前噴出無數卵，然後幼蟲飛進畫面 四到五隻 飄浮 點到就會爆炸血對玩家造成傷害與畫面血跡遮擋」「A是朝玩家噴卵 以及血跡遮擋」
- 幼蟲設計：GPT 九宮格 `_proposals/_larva/saccrown_larva_grid_v1.png`（真 alpha），**待 Ray 挑**。
- **M（點錯）**：動畫＝向前噴出無數卵。程式效果：噴完後**幼蟲 4～5 隻飛進畫面、飄浮**；玩家**點到幼蟲就爆炸**（爆血）→ **對玩家造成傷害＋畫面血跡遮擋**。
- **A（攻擊）**：動畫＝朝玩家噴卵。程式效果：打到時**畫面血跡遮擋**（＋扣血）。
- 動畫做法待定（預計同鐮臂／縫翅：Kling 4.0 首幀＝側面立繪；一次一支，Ray 點名才送）。程式歸空戰副理，交件時寫進 TO_CODE_attack.md。
- 12-11 晚 Ray：「幼蟲全過 WAN跑IDLE跟爆炸 16+1F就好」「M不用KLING A跑KLING 轉頭噴 然後復歸」
  · 幼蟲 9 款全過：九宮格切成 `tivot_wan/in_uglake/uglake_larva1~9.png`。
  · Wan idle（loop，17 格）→ `out/enemy_atk/uglake_larva<N>_idle`。
  · 爆炸 → `out/enemy_atk/uglake_larva<N>_burst49`。17 格演不出爆開（試兩次都只有一圈淡環），所以改跑 49 格，由 Ray 在 chk 剪成 16+1。
  · A：Kling 4.0，首尾幀都是側面立繪（復歸），原片在 `out/enemy_atk/uglake_saccrown_kling40_spit_v1`（121 格），待 Ray 剪。
  · M：不走 Kling，做法待定。
  · 12-12 凌晨 9 隻全部跑完（待 Ray 剪）：
    - idle：每隻 16 格，碰邊 0。
    - burst49：每隻 48 格，碰邊 21～25 格（都是飛出畫面的血滴）。約第 6 格開始脹大、第 14～24 格炸開血花，之後幼蟲又長回來，所以請剪前段 16+1。
    - 囊冠飛魘 A（Kling `uglake_saccrown_kling40_spit_v1`）：中段是直接跳到正面特寫（卵噴滿畫面），不是連續轉頭，原片照給 Ray 看。
    - 以上都還沒開 chk（關機前沒開），Ray 明天開 `localhost:8130` 搜尋 `uglake_larva`／`saccrown_kling40_spit`。

## 12-13 囊冠飛魘 A 定案（Ray：「囊冠飛魘的A是從口中向前噴射出無數透明膜紅卵 然後飄入四到五隻幼體有遠有近 點了就爆炸並有血污損演出窗且對玩家造成傷害 反擊圈有效 但不會對敵造成傷害 會觸發幼體自爆 要清盤幼體才會快速飄走」）
> 取代 12-11 的 A／M 分工（舊：A＝噴卵＋血跡、M＝幼蟲）：**幼蟲改由 A 帶出來**。M 另議。
- **動畫**：從口中向前噴出無數**透明膜包著的紅卵**（Kling `uglake_saccrown_kling40_spit_v1` 待 Ray 剪；不合再重跑）。
- **幼體登場**：噴完 → **4～5 隻幼體飄進敵窗，有遠有近**（大小不一、各自飄移）。
- **點幼體**：那一隻**爆開**（幼蟲脹破九宮格）→ **血污損演出窗**（敵窗上的血跡遮擋）＋**對玩家造成傷害**。
- **反擊圈**：照常有效，但**打不到囊冠飛魘本體（不扣敵血）**；反擊會**觸發幼體自爆**（同樣爆血、污損、傷害）。
- **清盤**：剩下的幼體**快速飄走**（飛出敵窗），污損留不留 Ray 未定。
- **12-13 Ray 改：「uglake_saccrown_kling40_spit_v1_cut 這是M」「A跟D都是噴幼蟲」** ⇒ 噴卵那支 Kling（Ray 剪 24 格）＝**M 點錯**，交件 `anim/mon_uglake_saccrown_side_miss_v1/`（box 對齊側面定稿／待機）。**A 與 D 都是噴幼蟲**（上面那套幼體飄入規則），動畫待做。
- 素材：幼體待機（水母感，GPT 九宮格，未出）＋幼體脹破（GPT 九宮格 1～4 號已出、5～9 號待出）＋A 片（待剪）。程式歸敵人副理（12-12「敵人都歸你管」）。

- **12-13 幼體待機改 Kling**（Ray：「幼體待機：要有水母感給kling出 再裁」「改跑 3 秒」）：Kling 3.0、720p、3 秒、無聲（18 點），首幀＝幼體 1～4 號並排綠幕 `tivot_wan/in_kling/larva_idle_row4.png`。原片 `out/enemy_atk/uglake_larva_kling30_row4_v1`（73 格），切 4 欄 → `uglake_larva{1..4}_kling30_idle_v1`（碰邊 0），chk「地下湖待剪」，待 Ray 剪。
  · ✅ 12-13 交件（Ray：「uglake_larva1_kling30_idle_v1_cut 四個都用這種剪法交上」）：`anim/mon_uglake_larva{1..4}_idle_v1/`，25 格 loop 24fps（原片第 5,6,12,13…68,69 格，停格 1,2,1,1 循環）；1 號與 Ray 匯出逐格核對一致。
  · ✅ 12-13 幼體脹破交件（Ray：「脹破不用剪直接上」）：GPT 九宮格原樣 → `anim/mon_uglake_larva{1..4}_pop_v1/`，9 格 416×416、24fps 不循環，第 4 格（⑤）破開（anim.json `burstAt:4`）。5～9 號暫不用。

## 12-12 幼蟲退件 → 改用網格動畫（Ray：「幼體全部退件 i沒有水母感 要像水母一樣的動作」「爆炸要身體被撐破爆開 不用其他特效 讓本體像氣球一樣破掉就好」「檢討網格動畫與工具建置」）

**檢討（為什麼 Wan 做不到）**
- 待機：Wan 的 idle 模式為了循環，首尾都鎖在原圖上。幼蟲身上又沒有布、髮、翅這類「會被風吹的東西」，它只做得出輕微晃動，演不出傘「收縮→推進→放鬆」的節奏。
- 爆炸：Wan 把「explode」畫成**特效**（血花、光環、放射線），本體反而留著，炸完還長回來。Ray 要的是**本體自己破掉**，這是幾何上的事，不是特效。
- ⇒ 這兩種動作都有規律、不需要長出新東西，用**網格變形**最準：照著原圖切細格、逐格算位移，原畫線條一筆都不會被重畫。

**工具** `tools/anim/mesh_anim.py`（PIL MESH，不經 Wan，一張圖幾秒）
- `jelly`：水母待機，16 格 loop。
  - 傘快速收縮（橫縮、直伸），身體往上竄，再慢慢放鬆下沉。
  - 觸手由根到梢延遲跟隨：竄上時拖在後面，梢端隨水流擺。
- `pop`：氣球爆，16+1 格。
  - 前 11 格整隻撐脹，越撐越快，快破時表皮發顫。
  - 第 11 格破掉：本體切成不規則放射碎片往外飛、旋轉、受重力下墜、淡出。
  - 最後一格全空。不加血、光、煙等任何特效。
- 參數：`--bell` 是傘與觸手的分界；`--pad` 是留邊。

**樣本**
- 1 號：`out/enemy_atk/uglake_larva1_mesh_idle`、`uglake_larva1_mesh_pop`，放在 chk「地下湖待剪」分頁。
- Ray 點頭後才批次跑 9 隻。
- 舊的 Wan 版（`_idle`／`_burst49`）已退件，留在 out，沒刪。

**Ray 問：「程式能讓（類蟲第二批）足部有昆蟲動作嗎？」**
- 2D 待機是整張烘好的格子，腳和身體在同一張圖裡。程式只能整張移動、縮放，**動不了單獨的腳**。
- 兩條路：
  1. **美術端烘進去（建議）**：用同一支網格工具加一個「腳」模式。圈出腳的範圍，讓每隻腳繞著根部小幅擺動、交錯抽動，做成待機的第二版。不用改程式，交件格式不變。
  2. **程式端即時變形**：把腳切成獨立圖層交出去，由程式逐幀旋轉。要動 drg3d／flight 的繪製，是空戰副理的程式；3D 那邊的模型沒有骨架，也要另外綁骨。

## 12-12 幼蟲脹破改用 GPT 九宮格（Ray：「gpt出九格圖脹起爆破」→「把爆裂移到第五到第六格 然後照這個出」）
- Kling 九宮格（9 隻一支片）退件：碎皮飄進隔壁格。Wan 三版退件：脹完縮回／縮小消失，做不出「破」。
- 定版格序（每隻一張 3×3，真 alpha）：①原樣 ②③脹大 ④脹到最大 ⑤破開 ⑥破皮回縮 ⑦殘皮＋觸手 ⑧淡出 ⑨全空。
- 提詞：每隻開新 GPT 對話＋上傳 `in_uglake/uglake_larvaN.png`；原圖存 `ComfyUI-master/tivot_wan/in_kling/gpt9/`。
- 拆格：沿透明空隙切（不等分，GPT 的格不等寬），拆到 `out/enemy_atk/uglake_larvaN_gpt9_balloon_v2`（chk「地下湖待剪」）。
- 進度：1～4 號已出（碰邊 0）；**5～9 號卡在 GPT 產圖額度（12-13 00:07 重置）**，再照同一段提詞出。
- 之後（Ray：「出完以後用這個回頭出 i」）：用同一套 GPT 九宮格出幼蟲待機（水母感）。

## ✅ 已交：吸根蚊吸血攻擊 I／A／R ＋ 音效候選（12-12）
- 退件：Wan 受擊三版（v1 LoRA／motionfix／1022 LoRA，17、33 格）—— 沒有被打的感覺，33 格頭變灰碎片。改用 Kling 4.0。
- 交件 `anim/mon_uglake_rootgnat_suck_{i,a,r}_v1/`：I 21 格 loop；A 100 格、打到第 50 格、第 97～99 格循環到清盤；R 13 格（中彈→掉出畫面）。播完 1 秒程式讓牠從畫面外飛回。
- 音效 7 組 ×3～4 版：`resources/audio/se/_cand_rootgnat/`，試聽 `tools/rootgnat_sfx_pick.html`。Ray 未挑，先用 #1。（ElevenLabs，Ray 的付費帳號）
- 程式：12-12 起地下湖怪的程式也歸敵人副理（Ray：「敵人都歸你管」），已接進戰鬥（測試戰 test_rootgnat，ver -3465）。
