# 骨蕨懸刺者（mon_uglake_spider_front）四支動畫：KF 計畫與 GPT 提示詞（12-13）

Ray 12-13 交辦：
1. 從 I 開始，屁股朝玩家噴絲，再回到 I（**蛛絲由程式畫，動畫不畫絲**）
2. 從口中噴出瘴氣（**瘴氣由程式畫，不畫**）
3. 從下方畫面外跳入畫面，左右前肢輪流攻擊（**進場由 Wan 自己演**）
4. 從攻擊狀態被打擊後踉蹌，然後**掉出畫面**

## KF 與 Wan 分段

| 動畫 | Wan 段 | 首格 → 末格 |
|---|---|---|
| 噴絲 | AB／BA | I（原圖）→ silk_b → I |
| 瘴氣 | AB／BA | I → miasma_b → I |
| 跳入＋輪攻 | 進場 | `empty`（空白）→ stance（前肢舉起的攻擊架勢） |
| | 左攻 | stance → strike_l → stance |
| | 右攻 | stance → strike_r → stance |
| 踉蹌掉出 | 2 段 | stance → stagger → `empty_end`（掉出畫面） |

KF 共 6 張：silk_b, miasma_b, stance, strike_l, strike_r, stagger。
規格：GPT 生（上傳 `in_uglake/mon_uglake_spider_front.png` 當參考），1536×1024 橫式，真 alpha，四邊留白，強透視。
**每一張都先給 Ray 看過才能跑 Wan。**

## 狀態
- silk_b：12-13 已送出，**GPT 圖像額度用完**（「請於明天凌晨 12:15 再試」），沒出圖。
- 12-13 Ray：「先用 Gemini」→ 第一輪出了 silk／miasma／stance／strike_l／strike_r 五張，**Ray：「gem 全錯，對蜘蛛的理解有問題」**。
  ⚠⚠ **Ray：「首先要維持掛牆的姿態，轉屁股噴絲」** —— 這隻是**正面看、貼在洞壁上**的蜘蛛：
  頭在上、腹部往下垂、八腳抓牆。所有 KF 都要**保持掛牆姿態**（腳的位置、頭的位置、鏡頭不動），
  只讓**該動的那個部位**離開牆面朝鏡頭。第一輪錯在把腹部畫成翻過背的蠍尾／整隻轉身。
- silk_b v2（新對話、明寫上述理解）＝`in_uglake/spider_kf/silk_b_v2_gem1.jpeg`，審閱頁 `TIVOT/resources/enemy/anim/_review/spider_kf/index.html`，等 Ray 看。
- 第一輪其餘四張（miasma／stance／strike_l／strike_r）**同病作廢**，等 silk v2 過了再照同一套理解重出。

## 提示詞（每則開頭固定加上 COMMON_HEAD，結尾加上 COMMON_TAIL）

COMMON_HEAD:
Use image generation (not Python). Redraw this exact monster (same bone-spider design, same bone legs, red lilies, golden vines, blood drips, same colors and line style — do not redesign) in a NEW POSE for an attack keyframe:

COMMON_TAIL:
Do NOT draw any web, silk, smoke, gas, glow or effects — only the creature.
Landscape 3:2 canvas (1536x1024), whole creature inside the frame with at least 12% empty margin on every side, nothing cut off.
Transparent background: use the transparent-background option, background alpha 0, no white, no checkerboard.
Anime style, cel shading, clean lineart, no grain, no noise, no painterly texture.

### silk_b（噴絲）
The spider whips its rear end toward the viewer to shoot web: the long spiked abdomen swings up and curls forward over the body so the abdomen TIP and its open spinnerets point straight at the camera, the abdomen tip is the closest and largest part of the image. The head and front body are pushed back and smaller behind it. All eight bone legs stay planted wide, gripping, bracing for the shot.
Extreme foreshortening, strong perspective toward the camera, wide-angle lens, the abdomen tip huge and closest.

### miasma_b（噴瘴氣）
The spider rears its head and front body up toward the viewer and opens its toothed mouth as wide as possible to breathe out a cloud (the cloud is NOT drawn): jaws and mandibles spread wide open, mouth cavity visible, the head is the closest and largest part. The two front leg pairs lift and spread outward, the rear legs stay planted and braced.
Extreme foreshortening, strong perspective toward the camera, wide-angle lens, the open mouth huge and closest.

### stance（跳入後的攻擊架勢）
The spider has just landed facing the viewer, low and aggressive: body crouched close, the two front bone legs raised high on both sides like scythes ready to strike, tips pointing forward at the camera, the other six legs splayed wide and planted. Tense, about to attack.
Strong perspective toward the camera, wide-angle lens, the raised front legs closest.

### strike_l（左前肢攻擊）
Attack keyframe at the moment of impact: the spider's LEFT front bone leg (on the image's left side) has slashed down diagonally toward the viewer and stopped at the bottom of its swing, the curved claw tip thrust at the camera and the largest thing in the image, with motion blur streaks along the swing on that leg only. The right front leg stays raised back, the body leans into the strike, the rest of the body sharp.
Extreme foreshortening, strong perspective toward the camera, wide-angle lens, the striking claw huge and closest.

### strike_r（右前肢攻擊）
Same as strike_l but mirrored in action: the RIGHT front bone leg (on the image's right side) has slashed down diagonally toward the viewer and stopped at the bottom of its swing, claw tip thrust at the camera and the largest thing in the image, motion blur on that leg only; the left front leg stays raised back.
Extreme foreshortening, strong perspective toward the camera, wide-angle lens, the striking claw huge and closest.

### stagger（被打中踉蹌）
The spider has just been hit hard from the front and staggers: body knocked backward and tilted to one side, head snapped back, front legs flung up and outward losing their grip, several legs flailing in the air, losing balance and about to fall down. Dazed, off-balance.
Strong perspective, wide-angle lens.
- 12-13 Ray：v2「根本沒變，要折下來的感覺」；v3 折了但尖端朝下（我沒自檢就給他看，被說「給我看之前你自己先看一下」）。
  v4（同串修 v3）仍不過；**v5（新串）過自檢**＝`in_uglake/spider_kf/silk_b_v5_gem1.jpeg`：腹部從背後看成同心圓盤、比頭大、尖端在正中央正對鏡頭。
  ⚠ 有效措辭：「seen from directly behind → big ROUND DISC larger than the head / concentric rings like a target / spinneret+tip in exact center, we see only the tip head-on / nothing hangs below the body」。

## ⚠⚠⚠ 解剖方向（12-13 Ray 更正：「反了 屁股在上面」）
這隻是**頭朝下倒掛在牆上**：**上方那個帶大紅百合的尖刺冠＝腹部（屁股）**；下方那根往下尖的長錐**不是腹部**。
⇒ v1~v5 全部方向錯（都去動了下面那根）。噴絲＝**上方的腹部往前、往下折**，尖端朝鏡頭（就是 Ray 說的「折下來」）。
下方那根長錐與八隻腳維持不動。
- 12-13 v6（新串、方向更正）頂端尖刺仍朝上 → 同串修成 **v7 過自檢**（頂刺消失、百合下的吐絲孔朝鏡頭）。Ray：「wan 看看吧」。
  Wan 輸入：v7 白底 → `TIVOT/tools/mon_dekey.py` → 手清百合兩側揮動模糊弧內的殘白 → `kf_colormatch` → `kf_align_bbox`
  ＝`in_uglake/spider_kf/wan/spider_A.png`／`spider_silkB.png`；腳本 `uglake_spider_silk_run.sh`（AB 49／BA 33，seed 12131/12132）→ `out/enemy_atk/uglake_spider_silk/`。
  ⚠ GPT 額度恢復後若要正式交件，B 圖改走 GPT alpha（本機 mon_dekey 只當 Wan 中間檔）。
- 12-13 張口 KF：Ray「蜘蛛的口長在身上，生一個張大嘴的 KF 就好」→ mouth_v1 過自檢、Ray「可以」。
- 噴絲 Wan：AB（seed 12131）／BA（12132）跑完 0 碰邊。Ray 看 AB：「噴絲讓它腳不動 身體抖」→ 重跑 AB2（seed 12133，`uglake_spider_silk_ab2_run.sh`）。
- 架勢（竄出攻擊）：stance_v2 自檢不過（下排兩腳沒舉起）；同串修圖卡住、新串回「I seem to be encountering an error」→ 暫停，等 Gemini／GPT（00:15 後）再出。
- 12-13 噴絲 B 去效果線：本機 inpaint／去背兩種都失敗（糊／切斷腳），已還原。Gemini 出 v8（無線）→ 發現 v7/v8 逐像素對齊、只差那一圈
  ⇒ **v9＝v7 底＋差異圈接 v8**（`spider_kf/silk_b_v9_splice.png`；吐絲孔留 v7）。Ray「用 v9 重跑」→ `uglake_spider_silk_v9_run.sh`（AB9 seed 12134 腳不動身體抖／BA9 12135）。
  ⚠ 架勢 stance v2/v3 自檢不過（下排爪仍下垂），Gemini 常回 error。
- 12-13 23:13 **竄出攻擊 B＝Ray 自己修出來的那張**（`spider_kf/stance_ray_fix.jpeg`，近景撲臉、張大口、雙前爪高舉、下緣出框）。
  Ray「用那張去背給wan」→ `wan/lunge_A.png`（待機縮 62% 高置上）＋`lunge_B.png`（滿版），四角 alpha10 標記保比例，TIVOT_FIT=1。
  `uglake_spider_lunge_run.sh`：AB seed 12141（49）／BA 12142（33）→ out/enemy_atk/uglake_spider_lunge。⚠ B 下緣出框是刻意的（edge_check 會報下緣）。
  架勢 v4/v5（Gemini）作廢不用。
- 12-13 左右前肢攻擊 KF：Gemini 以 Ray 修的竄出圖為底各開新串 → `strike_l_v1_gem1.jpeg`／`strike_r_v1_gem1.jpeg`（無效果線）。Ray「可以跑」。
  `uglake_spider_strike_run.sh`（等 lunge 跑完才開始）：A＝lunge_B，L：ABL 12151／BA 12152；R：ABR 12153／BA 12154 → out/enemy_atk/uglake_spider_strike。
  ⚠ mon_dekey 檔名沒有 _white 時會直接覆寫原檔（strike_l.png 就是 alpha 版，白底原檔是 spider_kf/*_gem1.jpeg）。
  剩：踉蹌 stagger（從攻擊架勢被打 → 掉出畫面）。
- 12-13 交件：噴絲 `mon_uglake_spider_front_silk_v1`（Ray 剪 uglake_spider_silk_cut，14 格）＋回檔 `_silk_r_v1`（uglake_spider_silkr_cut＝_cut_2，6 格），登記 TO_CODE。
  踉蹌 KF：`stagger_v1_gem1.jpeg`（Gemini，以 Ray 竄出圖為底），待 Ray 看。竄出攻擊 Wan 完成（lunge_A_AB 碰邊 37／lunge_B_BA 15，B 近景下緣出框所致）。
- 12-13 Ray「踉蹌要用架勢KF跑」→ uglake_spider_stagger_run.sh：lunge_B→stagger_B 49（_ST 12161）＋stagger_B 無尾幀掉出畫面 33（_FALL 12162），排在 strike 後。
