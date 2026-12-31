# HANDOFF — 截至 `ver 2026.12.23-3951`（底稿是 12-07 的九部盤點，之後逐項補寫）

> ⚠⚠ **交接規則（Ray 10-04 定）**：開工讀這一份 → 逐項清點「完成／未完成」給 Ray 確認 → 生成新的一份、回收舊的（`tools/recycle.sh`）。**只留一份現況，不往下疊。**
> 上一份（11-27，-3083）已回收到 `_recycle/HANDOFF.md.20261207-175640`，git 歷史也有。
> ⚠ 這一份是九位副理 12-07 **只讀盤點**的彙整（每一項都回頭對過程式與素材），**還沒跟 Ray 逐條清點**。新機開工第一件事：跟 Ray 逐條清點，做完的劃掉。
> 各副理的完整清單在共用筆記夾（換機帶不走，重點已抄進本檔）：`story_status_1207.md`、`map_inventory_1207.md`、`perf_status_1207.md`、`enemy_status_1207.md`、`bg_status_1207.md`；空戰／3D／動畫／行銷的回報在各自 session 裡。

---


## BRT 相殺對射（ver -3929，2026-12-22 A.L.）

- BRT＝bullet rain tsubazeri：玩家放 BR → 對手跟著放 BR（CI）→ 對射到 BR 結束，雙方不扣血；BR 點超過 0.5 秒被對手奪走、扣玩家血；全部點完沒被奪 ⇒ 最後一發爆擊。
- 做成卡片欄位：敵人卡 `brt:{ cutin, voice }`，數字在 `config.tuning.brt`。目前只有 `nemo_dream`；**尼莫二番戰、璐娜戰、貝琳妲戰都要用**（對射動作借該隻 A 片的 `duel` 段）。
- 尼莫 BR CI＝`resources/ci/video/cutin_nemo_brt_v2.mp4`（834×1112、24fps、44 格＝1.833 秒，A.L. 剪 nemocross_hw_oneshot_cut_2：原 21 格換成新版收尾＋髮飄衣飄）。
- 同版：尼莫 A 連射打四發就收（`duel.maxShots`，-3934 由 16 改）；BRT 對射改用專用片 `ENEMY_ATK.man_nemo_dream.brt`（交叉雙槍左右輪射 xfire_v1，收尾 xjoin_v1 接硬接）；連射中被暴擊／BRT 收尾會雙槍硬接；彈孔換 GPT 九格圖（B 細裂紋版，A.L. 挑；`ef_bullethole.webp`，翻轉共 36 種，全遊戲共用）。
- ⚠ 暫定值等 A.L.：奪取一發扣 5、收尾爆擊＝整窗傷害 ×1.5、BRT 同時只出 1 個點。子彈互擊音＝11Labs 版（A.L. 挑的 A1～A4，`se_brt_clash1～4`）。

## 一、現況與分工

- 主線 `main`：本機＝origin/main。**12-07 之前的 11-27～12-07 這 129 筆是 Ray 在 Mac（`appledeiMac.local`）推的**，都沒寫回交接；12-07 這台 Windows 拉齊後才補這一份。**開工先 `git pull`，推之前再 pull 一次**。
- 12-07 這台補的兩筆：`3616192e7` 工具同步（`tools/animechk` 4 支回寫）、本檔。
- **分工（Ray 11-21 定）**：主 session ＝**專案 PM，不寫程式**；各部副理處理各部的程式（含接線）。12-07 重新部署（舊的 11-27 那批 session 已叫不動，全部新開，沒有舊脈絡）：

  | 副理 | 管什麼 |
  |---|---|
  | 劇情程式（tivot-story） | 劇情播放、讀取頁、城鎮段落、BGM、任務提示、好感、整備頁、戰鬥核心、離線下載 |
  | 敵人（tivot-enemy） | 地面怪立繪／KF／Wan／交件＋ENEMY_* 接線 |
  | 背景（tivot-bg） | 背景圖、時段差分、背景動畫、bg_fx 程式層、地面遮罩 |
  | 地圖（tivot-map） | 飛行頁地圖、地底、城鎮拓樸（鐵律 14：`map_edits.json` 不碰） |
  | 空戰動畫（tivot-aerial） | 空戰敵（空賊船、蜈蚣、羽蛇、王座空戰…）從動畫到程式全包（鐵律 11 例外） |
  | 空戰 3D 怪（tivot-sky3d） | `flight/drg3d.js`、Hunyuan 3D 模型、`sky3d_tune.json` |
  | 動畫（tivot-anim） | CI、插畫動畫、宣傳片 |
  | 效能（tivot-perf） | 資源預算、過門釋放（鐵律 13）、手機發熱與 fps |
  | 行銷（tivot-mkt） | 試玩版發布計畫、itch 頁、巴哈／Penana 貼文 |

- 版號 `py -X utf8 tools/bust.py --bump`；lint `py -X utf8 tools/script_lint.py`（12-07 12-28 現況 195 個錯誤，全部是素材路徑有大寫，如 `charm_C0x`，非新問題）。
- 測試伺服器：遊戲 `tivot-claude` **8202**、animechk **8130**。**8200 是 Ray 的，不碰**。
- ⚠ 內建瀏覽器窗格隱藏時遊戲跑不動（rAF 停）。驗收前先 `tabs_context`；臨時替代：`window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),16)`。
- ⚠ **挑戰模式已撤**（-3131～-3133，憲法檔頭有標註）：首頁挑戰／教學、出擊整備頁、連戰、亂入、監察官、蕾妮／馬季諾都拿掉了。文件裡寫到這些的段落視為歷史。

### 12-21 九位副理重新報到時指出的過期處（各部自己報的，主 session 沒有逐條查證；該部下次動工時順手改掉原文）
- 行銷：第二節「itch 草稿未公開、網址勿外流」已過期，網頁版與 itch 都公開了；X 原定 12-11 起跑沒有發，要重排。巴哈 8/17 那篇（snA=478）：A.L. 12-24 定案 Pages 保留自用、只改文章（詳見行銷節）。
- 空戰動畫：「戰鬥敵船跟飛行 3D 款對不上」-2950 就做完了。
- 空戰 3D：地下湖怪的戰鬥卡、數值、出現腔室已經有了；沒有卡、哪裡都不出的只剩鱗刃風蜥、根角雙首蛇翼、棘殼滑空蠍蜥、攀壁根鱗獸 4 隻，等 A.L. 定去處。
- 地圖：13 間長捲軸都已上線（第三節還寫等驗收）；2／4／8／14 號的調整值在檔案裡，是不是定案要問 A.L.。
- 效能：第 6 項 `modules/smokefx.js` 從 -3829 起已在用。
- 動畫：處決 CI 的影片已對應 v2，剩 `script/town.js` 那張底圖路徑是舊的。
- 劇情：深淵樹海祭壇與升降梯平台戰已換正式背景。等 A.L.：米夏「如未於東泊遭遇米夏」兩行稿都寫「未」，哪句給遇過的。
- 分工待定：敵人 14 項裡的空之主／空之王／飛行聖徒歸敵人部還是空戰動畫。

## 二、目標與試玩版

- 試玩範圍＝主線到**索菈娜戰打贏**為止，已切版（-3074～-3131）：首頁「先行體驗版」、管理人入口全擋、固定中文、降落只開北泊（其他地點蕾娜擋回，-3115；追髮飾降落鎖延到古城入口，-3194）。
- ⚠ 手機自用的 GitHub 網頁版（12-29）：整包 15.9 GB，-3994 之後部署一直失敗，手機停在舊版。改由 `_config.yml` 濾掉底線開頭的工作資料夾與 tools/anim、tools/promo、PV 等，上線剩約 2.8 GB；`.nojekyll` 已收掉，不准再放。遊戲要讀的底線檔列進 `include`，`py -X utf8 tools/pages_check.py` 會驗（lint 也會叫）。一次部署約 10～20 分鐘，中途再推會取消前一次：連續改版時最後要留時間讓它跑完。
- 上架現況：網頁試玩在 Cloudflare Pages（tivot-demo，**網址勿外流**）；APK 在 itch 草稿（未公開）；打包 `release/capacitor/build_apk.ps1`、上傳 `release/itch_push.ps1`（在 Ray 終端機跑）。統計上報＋密碼統計頁（-3091）；APK 版本自檢 `apk_update.js`。

---

## 三、資產與待辦盤點（✔ 不欠 ／ ⚠ 欠；沒列到的＝還沒盤過，不是不欠）

### 劇情程式（tivot-story）

- **12-22 新BR 與三流派（A.L. 討論定案，-3923／-3937／-3938）**：
  · 新BR **只在首頁「對戰」勾「新BR」的場次**（`config.tuning.brNew`）：黃 8／橘 4／紅 0、普攻 0.5、完美清盤 4、清盤爆擊 +12；BR 固定 16 發、弱點 0.6 秒 ×3。⚠ 手感等 A.L. 試，點頭才換進正式戰鬥（BR 教學要一起改）。
  · 三流派定位（A.L.）：反擊派最強、風險最高；BR 派（索菈娜）慢、風險最低、靠連續 BR 壓制；普攻派配諾薇兒走穩。雙槍手徽章很強是刻意的（二輪、索菈娜路線的獎勵），不要削。
  · 三圈都吃副武器制止力（**正式戰鬥已生效**）：黃＝推 D 變少（`config.blockPushSecOf`，30% 時 0.6 秒、改滿 0.39 秒）、橘＝退紅圈的一半、紅＝全額退。六把槍現在都是 30%。
  · ⚠ 待 A.L.：每把副武器的制止力分配（最後做副武器時，改 `script/weapons.js` 的 `suppress`）；**疾行星的制止力 +10% 是暫定值**（還會再修；模擬上它一顆就讓一般玩家的 D 幾乎不觸發）。
- **12-15（A.L. 十三項）**：
  · 飛行：對白中 ←／→（A／D）切上一句／下一句；船撞岩壁＝`shipImpact`（搖晃＋撞擊音＋碎片＋半秒阻滯）；拍上新欄位 `dust`、`shake:'big'`、`se` 可陣列帶 `delay`。
  · 地下都市的怪**先在鄰接腔室待命**（`ucStand*`），玩家進到那一間才變成 `enemy` 開始追；不再進去才生。
  · 樹寄生龍改 3D（`drawUcDragon` 借 `drawEnemy3D`），2D 三組回收；戰前對白搬進戰鬥（`battles.uc_treedragon.talk`）。
  · `sky3d_tune.json` 的 `size`：蜘蛛、樹寄生龍以外**全部 ×1/3**（含大地圖天空怪、蜈蚣、空賊船）—— 動到空戰 3D 副理的檔。
  · 畫質：開機後 6 秒不評、戰前那一檔帶回來；洞裡低檔不再縮視距（打完變暗變窄的其中一個來源）。
  · 戰鬥：擊敗後空戰背景照捲到關門（`skyHold`，以前 2.6 秒後拆成靜態圖）；反擊圈從敵人身上出（`enemyRingPoint`）；換伙伴全開放、每切一次延時 +50%（`partnerSwap.open/delayPush`）。
  · 劇情拍新欄位：`tremor`（跨句微震）、`bgRise`（`modules/bgrise.js`，平台往上升，只有 `uc_altar_platform_glow` 有拆層圖）。
  · ⚠ 主線從戰鬥接回來時，背景是從那一幕**第 0 句**接起 —— 中途換過背景的，戰後第一拍要自己重寫 `bg`。
- **12-15：飛行對白一律等降落／升空完才開口**（`flight/index.html` 的 `arrivalDone`，由 `bootUI.done` 插）；以前讀取頁收掉到過場起跑之間有 260ms 空檔，對白搶進去就把降落卡在半空。
- **12-15：對話編輯面板三邊共用**：`modules/lineedit.js`（六頁 UI＋調整頁）＋`css/lineedit.css`＋`modules/bubblefx.js`。劇情 `story.js` 的 `lineEd`、戰鬥 `tutorial.js` 的 `tutEd`、飛行 `flEd` 各給一個 adapter。改 UI 只改 lineedit.js。
  存檔：飛行／戰鬥整拍走 devserver 的 **`/__wline`**（舊的 devserver 沒有這個端點，要重開）。戰鬥、飛行對白因此也吃 `bubbleFx`；飛行沒有眨眼／這一拍眼睛／站位三項。
- **12-19（ver -3870）**：升降梯→樹海改白光轉場（拍上 `fadeOut`＋`fadeTone:'white'`），隆隆＋鎖鍊走 `amb:'se_lift_loop'`（`tools/make_lift_se.py` 合成），停止音＝閉棺音；打完寄生龍回來的舞台由 `story.restoreStageAt` 接回。
  · 編輯器差分下拉 ↑↓ 即時預覽、Enter 採用、Esc 還原（`lineedit.bindFaceSelect`，劇情／戰鬥／飛行／兩個工作室共用）；「儲存」連同預覽中的差分一起寫。工作室沒有「這一拍」，「儲存」記的是左右選角（localStorage `tivot_tune_pick_v1`）。
  · `devserver.py` 的寫檔名單加了 `script/uc_story.js`：**舊的 devserver 要重開**才存得進這一段。⚠ 沒測：手機、戰鬥對白面板的「儲存」鈕、真打完寄生龍再接回的整段。
  · -3871：樹寄生龍 A（噴種）不清盤（`enemy.js` 的 `BOARD_FX.seedHit`）——-3861 清盤換新盤會讓藤蔓一長出來就枯。測試戰 `test_treelift` 整輪驗過。
**✔ 不欠**（11-27 之後推上，程式都在；手機驗收另列）
- 挑戰回收三批（-3131～-3133）；試玩切版與降落鎖（-3092～-3115、-3194）。
- 離線下載一整串（-3101～-3108、-3112、逐檔驗快取 -3141、CDN 舊檔卡死 -3176、更新期間吃舊程式 -3183）。
- 反擊延時改罰／平／獎：黃 +0.3 秒、橘不動、紅 ×1（-3198，取代 -3123）。
- 探索地圖：只有踩安全點才結算、有標記的個別怪才結算（-3190／-3191）；驅魔香（-3192，回城卷 -3193 撤）。
- 睡醒一律出翌日卡（-3185）；失誤／讚聲語音洗牌輪播（-3186／-3187）。
- 戰前預載（-3083，`docs/PRELOAD_PLAN_BATTLE.md`）；鐵律 13 過門殺舞台＋lint 守門（-3088／-3089）。
- 其他：降落北泊音樂叫醒（-3121）、北泊城鎮戰不可出航（-3125）、出夢過讀取頁（-3145）、處決動畫回來（-3146）、東泊驛站死鎖（-3150）、回填道具＋三種酒（-3195）。
- 舊帳：`script/enemies.js` 檔頭「延時計時歸零」已寫成退一半（-2618），可劃掉。
- 12-07～12-09：羅伯特正名阿爾伯特（含 speaker id `ALBERT`、立繪檔名 `albert_si_*`，-3339）。
- 「深淵樹海」改名定案（-3366～-3371）：**地圖上的名字一律「羅賽爾廢城」**（飛行名牌、探索地圖名、49 格地點名、章節說明）；**只有劇情台詞用「深淵樹海」**，Ray 逐句確認過 8 句（表在 commit 56e9a4d92 訊息）。蕾娜抵達石城那句維持「羅賽爾廢城……封印的記憶之都……」。多語副理已通知同步日文。
- 地圖編輯器「⌖ 移城」現在抓得到四個物件（-3367～-3373）：羅賽爾廢城（藍圈，修了矩形地基半徑 NaN，古墓／木雅克／貝利薩爾一起修好）、**深淵樹海**（綠圈＝`UC_CROWN_SITE` 坑＋3D 樹）、**地下古城入口**（橘圈＋方向箭＝`UC_GATE`，方向 dx/dy 不變）、**地下古城出口**（紫圈黑心＝無底風穴 `UC_SHAFT`）。後三者放下後要**重整**才在新點挖；8202 實測新點挖得出來、舊點地形還原。

- **12-14 地下古城 → 深淵樹海接上（ver -3598，A.L. 的稿，取代羅賽爾廢城那一套）**：飛行頁 `UC_STORY`（上升氣流→雙子島→感知開入口→地底河→蟲戰→樹寄生龍前後）＋主線 scene `uc_altar`（`script/uc_story.js`：平台→升降梯戰→深淵樹海→米夏→刺穿→起飛）＋「船頭向東」插 `undercity_done`。廢城降落已關（`openFlag:'dunmor_open'`，沒人插）。Stage 16 章節改成從聖索菲亞起飛。
  - **12-15 改（ver -3688，A.L.）**：上升氣流＝飛到樹海正上空按「降落」才演（`UC_CROWN_PLACE`）；怕蟲那段搬進戰鬥（`battles.uc_bug_fight.talk`）；洞裡飛行敵一律正面出現、每間有戰鬥背景的腔室進去就放一隻（不再被 `SCRIPTED_ENCOUNTERS` 擋）；Stage 17 章節改從深淵樹海升空。✔ 不欠。大地圖隨機怪已放開（-3689，A.L.「要，放開」）：沒寫 `stages` 的劇本遭遇要等自己的 `flag` 立了才擋。
  · ⚠ 佔位：祭壇平台背景＝`dunmor_altar`、~~深淵樹海＝`forest_glade_day`~~（✔ 12-16 換成 `uc_crown_altar`，護衛戰／米夏戰同一張）、升降梯平台戰＝借樹寄生龍的卡（背景下移的演出沒做）、蟲戰敵人＝吸根蚊、入口「出現」只有開降落鈕（地形一直都在）、立繪差分 A.L. 之後改。西文翻譯未補。

**⚠ 欠**
- 預載餘項：九場慢網前後對照未量；群戰／連戰下一隻沒起點；城鎮戰格起點太短。

### 敵人（tivot-enemy）
**★ 停點（2026-12-31 關機前，程式 -4082）**
- **覺醒米夏＝單翼米夏**（同一隻，12-31 改名，鑰匙 `misha_onewing`）：立繪、待機（法環＋兩眼紅光）、A 掐脖吸血、D／M 輪播兩支斬擊、打掉吸血必爆、吸血中延時／點錯 3 倍、聖徒化／夢魘化／共鬥／BR 中止吸血、擊敗跪地喘氣，都已接上；效能優化完成（-4082）。⚠ 等 A.L.：數值、曲子、其他音效都還是暫借；手機沒測。過程檔 `_proposals/misha_onewing/work/`（GPT KF、Wan 輸入、提示詞腳本、拆格、剪好的 cut、HappyWan 原片、吸血音原檔、法環調整頁）。
- **覺醒安雅＝暴走安雅**（鑰匙 `anya_rampage`）：A.L. 12-29 說完成。⚠ 等 A.L.：數值／背景／曲子暫借夢魘安雅；`anya_rampage_wingR_v1`（M 的回待機段）要不要接；清單第 14 項能不能劃掉；手機沒測。過程檔 `_proposals/anya_rampage/work/`。
- **聖徒尼莫**（`nemo_saint`）：待機、A＝BR 交叉開火、D 甩鍊（chain_v5）、M 換彈都已接上。⚠ 等 A.L.：金眼 CI v4 影片檔還沒收到（暫用夢境版）；`fx/nemo_mag_spin_0~3.webp` 要不要回收；手機沒測。12-28 的短段與 Kling 拆格在 `_proposals/nemo_saint/work_1228/`。
- **下一步**：璐娜莉亞／SI（A.L. 指定先做），再來空之主四隻、空之王四隻、巨大聖徒、飛行聖徒、辛恩、貝琳妲、巨大禍魘；每隻開工前先問 A.L. 要做到哪。
- 沒有在跑或排隊的 Wan。守墓者群抬頭（`many_headup`）的過程檔在 `_proposals/gk_many_headup_1229/`。
**★ 接下來要做（A.L. 2026-12-21 交辦，照他列的順序；做完一項就把那一行改成 ✔）**
1. ⚠ 尼莫 夢境戰 —— **進行中（12-22 停在 -3946）**，卡 `nemo_dream`（`script/enemies.js`）、測試戰 `test_nemo_dream`
   - ✔ 已交件且接上：待機（拳擊墊步，A.L. 剪 28 格 24fps）、A 雙槍對射、D 左閃開槍、M 右閃開槍、左右閃避、雙槍硬接（清盤也放一次）、槍火／槍聲／彈孔；背景換鏡湖碎石灘戰鬥版（四宮格 1 號石板路，左上接縫已修）。閃 66%／擋 33%、A／D／M 都清盤、D +1 秒，都是 A.L. 定的。
   - ✔ 交叉雙槍 BR 影片（12-22）：A.L. 剪的 44 格版已接（`cutin_nemo_brt_v2.mp4`，-3940），BRT 相殺對射用它開場；12-21 那六張關鍵格已換掉回收，過程檔在 `resources/ci/_proposals/nemo_cross/`。
   - ⚠ 未做：背景只有日景，黃昏／夜晚要不要做未定；碎石灘的水和天從來沒做過動態，要動得另做；正式的鏡湖戰要不要一起換這張背景未定；手機沒測。
   - 關鍵格各版在 `resources/enemy/_proposals/nemo_dream/`（定稿待機是 v8）；背景候選在 `resources/background/_cand_lake_battle/`。
   - `resources/si/nemo_si_dualstand.webp`（雙槍站姿立繪）已收，還沒登記進 `script/speakers.js`；量好的值：`top:9, bot:1525, fx:0.442`。
   - ⚠ 14 歲尼莫（見習騎士，長髮、死魚眼、沒有笑容）：立繪已入庫 `resources/si/nemo14_si_front.webp`、`script/speakers.js` 的 `nemo14`／`NEMO14`（身高 152 暫估）；戰鬥 KF 10 張＋BR 影片 KF 3 張在 `resources/enemy/_proposals/nemo14/`（`index.html`），已跑完並進版（見後）。 **-3940 進版（A.L. 12-22「先進版，劇情還沒寫，之後會用到」）**：敵人卡 `nemo14`、測試戰 `test_nemo14`；已接 待機 idle_v1／A atk_v1（**只開兩槍**，A.L. -3941）／BR 影片 `cutin_nemo14_brt`／左右閃避／硬接／BRT 對射用交叉連射 xfire_v1／左閃射 delay_v2／右閃射 miss_v1（-3944）。數值暫借 nemo_dream、沒有語音。轉硬接的過渡 join_v1（3 格）／xjoin_v1（2 格）已接（-3945），動作到齊；欠語音與自己的數值。交件工具 `tools/anim/deliver_nemo14.py`。
   - ✔ 成年尼莫背槍棺立繪入庫（12-23，A.L. 選 GPT 版）：`resources/si/nemo_si_coffin.webp`，角色表差分名 `coffin`，還沒有腳本在用。備選（白底、槍棺加大、槍重畫、鍊子接好）＝`resources/si/_proposals_nemo_coffin/gem4.png`。以前的立繪／動畫／BR 影片的槍要不要回頭改成 M1911，等他說。
   - ✔ 成年尼莫重裝版立繪入庫（12-23）：右手 MG08 重機槍（彈鍊接槍棺）、左手 Kar98k，`resources/si/nemo_si_coffinheavy.webp`，差分名 `coffinheavy`，還沒有腳本在用。待機進版（12-23，A.L. 剪 nemo_heavy_I_v2_c_cut，17 格）：立繪 `man_nemo_heavy`、敵人卡 `nemo_heavy`、測試戰 `test_nemo_heavy`；交件用 `tools/anim/deliver_nemo_heavy.py`。✔ D 進版（12-23，A.L. 剪 nemo_heavy_rifle_hw2_cut，26 格）：側閃腰射 `man_nemo_heavy_rifle_v1`，M 借同一支，第 18 格開火；片子自帶的火光已去掉、由程式補。⚠ 欠：D 的回待機 R（現在直接切回待機）、A（重機槍掃射：12-23 尾格 `mg_g3b.png` A.L. 退了，還沒說哪裡不行，happy wan 沒送），接手先讀 `resources/enemy/_proposals/nemo_heavy/README.md`；腳本與剪好的 26 格在 `tools/anim/nemo_heavy/`。
   - ⚠ **聖徒尼莫 `man_nemo_saint`（12-28 停在 -3994，commit 見 git log「聖徒尼莫」）**：測試戰 `test_nemo_saint`
     - ✔ -3998 起程式吃的是瘦身版 `<片名>_slim/`（畫面拍數相同）；重剪從沒有 `_slim` 的原片開始，做法見「效能」節。
     - ✔ **D 甩鍊已換新片（-3997，12-28 A.L.）**：`man_nemo_saint_chain_v5`（39 格）＝收槍蹲下 7 格＋Kling 甩鍊；槍棺 6 倍大、380ms 蓋滿敵窗，換回待機藏在後面（不做 R）；棺擊中＝`se_crush_deepmetal`。手機實機未測；中間關鍵格退稿 28 張已回收（12-29 A.L.，本機 `_recycle/`）。以下寫到 D＝chain_v2／v3 的是舊的
     - ✔ 已接：待機、X 擊落普攻（66%、命中邊緣濺血、舉槍第 3 格）、玩家開火他交叉開火、M＝換彈（reload_v1＋彈匣旋轉＋星爆火花，M 不清盤不清 BR）、D＝甩鍊（`man_nemo_saint_chain_v3`＝A.L. 剪 chain_v1_cut_2＋重播捲動段；程式鐵鍊 `chainLines` 第 12 格斜跨全景跑 0.7 秒 → 第 29 格槍棺 `coffinSweep` size 2.4 掃過 → 第 30 格打到）。設定：聖徒尼莫＝短風衣（就是現稿那件）、槍收在腰後。
     - ⚠ 甩鍊重跑中（A.L. 12-28「重跑一次WAN 從拾起到甩出 要有動漫的力量感 本體大小不變 全畫面不會裁切」）：全畫幅 KF 已核可＝`_proposals/nemo_saint/chain_kf/nemo_chaingrab_full_v1.png` → `nemo_chainswing_full_v3.png`（後手鍊照 A.L. 畫板路徑）；Wan 原片 `_proposals/nemo_saint/swing_full_v1_raw/`（768² 25 格，chk `enemy_atk/nemo_saint_swing_full_v1`）。自評問題：粗大鍊第 24 格才突然出現、第 18～20 格鍊子軟得像繩子。**等 A.L.：要不要在約第 16 格加中間 KF 重跑，或直接剪這支。** 全畫幅畫布＝正方形，片框在遊戲裡要蓋住整個敵窗（量法：敵窗 410×444 時片框 235×347 @ (77,37)）。
     - ✔ A＝BR（12-28 A.L.「就是交叉開火16發」）：攻擊圈沒擋掉 → CI → 交叉開火循環，每 0.5 秒左右輪流一發、從最大號打掉一格、每發扣 1，最多 16 發；盤空或打滿收槍，期間玩家普攻打得進去。欄位＝卡上 `atkCutin`／`atkSweep{every,max,dmg}`、動作片 `sweepGuns`。A／D／M 改成綁觸發不輪播（`admCycle:0`）。電腦版驗過，手機沒測。
     - ✔ 換彈（M）不出白彈孔；反擊不交叉開火（A.L. 12-28 定，維持現狀）。
     - ⚠ 金眼 CI v4：A.L. 12-28 定「整支換」，**但影片沒有推上來**（repo 與這台的 tivot_wan 都沒有）。現在 `atkCutin.cutin` 暫用夢境版 `cutin_nemo_brt`；檔案到了存成 `resources/ci/video/cutin_nemo_saint_brt_v1.mp4`，登記 `cutin_nemo_saint_brt`（ASSETS 底圖、cutinDur 1833、cutinAnim）後換掉那一個字。
     - ⚠ 未定：`fx/nemo_mag_spin_0~3.webp`（舊版彈匣）要不要回收、鍊條出土遮罩未做（暫用揚塵）。
     - 資源頁（12-28）：甩鍊 `tools/enemy_review/rp_nemo_chain.html`、甲板戰 `rp_deck.html`（`rp_1228.py` 產生；repo 根目錄開 8135、chk 開 8130）。
     - 過程檔：`_proposals/nemo_saint/chain_kf/`（KF 各版、畫板路徑圖、Wan 用 A/B 圖）；`ref_dmc_dante_v1.jpg` 是外部版權參考圖，**不入庫**（只在本機）。
   - ⚠ 重裝尼莫過程檔 `_proposals/nemo_heavy/{sg,mg2,kf_dodge,gunfire}/`、`anim/man_nemo_heavy_mg_v1~v2/`、樹龍 `_tree_dragon/lift_entry/` 12-28 依 A.L.「全進度推上 包括未完成的」一併推上（未定稿）。
2. ✔ 尼莫 鏡湖戰（A.L. 確認做完）
3. ✔ 尼莫 最終戰（A.L. 確認做完）
4. ⚠ 空之主 四隻
5. ⚠ 空之王 四隻
6. ⚠ 覺醒米夏（12-31 改名，原「單翼米夏」；鑰匙檔名照舊 misha_onewing）—— **立繪＋待機＋A＋D ✔（12-30 -4052）**：卡 `misha_onewing`、測試戰 `test_misha_onewing`。A＝`misha_onewing_atk_v1`（衝到鏡頭前紫光橫斬，第 10 拍打到）；D＝`misha_onewing_delay_v1`（旋身、舉刀，一點往七點的紫色劍光由程式畫（`enemy.riseSlash` 改色），第 20 拍打到）；都是 HappyWan 片、A.L. 剪，交件 `tools/anim/deliver_misha_onewing_hw.py`、去背 `tools/anim/onewing_degreen.py`。卡上拿掉 bigWipe（不然 D 出不來）。**欠 M（現在是米夏注視一閃）／擊敗**；數值、曲子、音效暫借 **分法（-4073，A.L.「a吸血 另外兩個dm輪播」）：A＝掐脖吸血、D／M＝旋身紫光劈下與衝臉橫斬輪播（卡上 `admCycle:['delay','miss']`，`missStare` 拿掉）；下面寫「A 前段橫斬」的是舊的。** **-4075：不劈落（`parryBasic:0`）；動作片播到一半窗大小改變會照片子自己的框重擺（`enemy.clipRefit`，全敵人通用），紫燄／赤眼跟著重生。** **-4076：掐脖循環音 ✔ `se_onewing_drain`（ElevenLabs，A.L. 挑 2 號：撲出就放、`suck.se.range` 只循環後段；候選 `se/_cand_onewing/`）。** **-4080：喘氣循環改用 A.L. 剪的 `misha_onewing_kneel_v2`（30 格 43 拍）；法環照 A.L. 提交值（`aura` 的 `at/ro/tl/haloSplit`，調整頁＝ComfyUI `tivot_wan/out/onewing_halo_demo`）；清盤打掉吸血必出清盤爆擊（`suck.crit`）；掐住時延時／點錯 3 倍（`suck.adMul`）；聖徒化／夢魘化／共鬥／BR 立刻鬆手（`suck.abort`）；待機兩眼紅光跟著頭（`tools/anim/onewing_idle_eyes.py`）。** **-4068：A 改成「橫斬 → 撲上來單手掐脖」**：`misha_onewing_choke_v1`（9 拍剪片＋48 拍髮飄循環，`tools/anim/deliver_misha_onewing_choke.py`），橫斬變前導（`lead.ownHit`＝扣血落在斬到那一格）；卡上 `suck{perSec:5,open:1,flame:1}`＝每秒扣你 5 回他 5（A.L. 定）、碎紫燄＋火花跟目光同角度往畫面右上衝、24 幀；卡上 `suck.eyes`＝兩眼常亮、紅色光帶往畫面右上拖（參考獵魔鋼彈，滿幀跑）（`modules/risingflame.js`）、清盤放手、期間不劈落、每發在彈著點噴血（`enemy.openHold`）。退回片 ✔（`misha_onewing_choke_r_v1`，A.L. 剪；`suck.rClip`＝吃自己的框、`pan` 鏡頭跟頭、`headshot` 額頭槍火＋血花慢動作，命中後那幾格補中間格放慢）。法環 ✔（-4069，待機 anim.json 的 `fx:'niAura'`＋`aura`，沒有氣浪）。擊敗 ✔（-4072，`ENEMY_DOWN.man_misha_onewing`：A.L. 剪的跪地 26 格 → `loopDir` 跪著喘氣循環到閉棺，翅膀不加閃爍；掐住時被打死＝先播退回片再接跪地）。
7. ✔ 覺醒安雅（原名暴走安雅，12-30 A.L. 改名；鑰匙、檔名仍是 `anya_rampage`）—— **完成（2026-12-29 A.L.「安雅完成」，-4044）**，卡 `anya_rampage`、測試戰 `test_anya_rampage`
   - ✔ 立繪 `resources/si/anya_si_rampage.webp`（夢魘安雅＋`anya_si_desperate` 的姿勢，A.L. 點頭）；✔ 待機 `anya_rampage_idle_v1`（A.L. 剪 `anya_rampage_I_v2_cut`，46 張 56 拍，24fps）；原稿 `_proposals/anya_rampage/`。
   - ✔ A（12-29，-4043）：`anya_rampage_atk_v2`（A.L. 剪 `anya_rampage_flapatk_hw_v2_cut_2`，21 格 0.88 秒；`tools/anim/deliver_anya_A.py`）：兩翼往鏡頭猛力扇一下，第 9 格起程式炎彈齊射（`modules/flamebarrage.js`，320 顆、從兩翼放射狀迎面噴、收在演出窗裡），第 17 格打到。原本的守墓者「數不清」幻影光束已從 A 拿掉；**幻影程式（`enemy.js` 的 `phantom`）與素材（`many_beam_front_v1`、`many_headup_v1`）A.L. 要留著、之後用**，不要回收。
   - ✔ M（12-29）：HappyWan 抱頭＋炎翼打鏡頭，A.L. 剪 `anya_rampage_wing_hw_v1_cut` → `anya_rampage_miss_v1`（55 張 67 拍）；炎翼撐滿那幾格上下有切邊，A.L.「不用放大」。⚠ 回待機段 R 用本機 Wan 補（`anya_rampage_wingR_v1`），等 A.L. 剪。
   - ✔ 射擊只打雙翼（12-29）：`config.ENEMY_AIM`（暴走安雅＋夢魘安雅），普攻／BR 準心／反擊／共鬥飛刀都問 `enemy.aimSpot`；中彈處燒穿一個洞再補回來（`enemy.wingHole`）。換待機要重跑 `tools/anim/wing_aim.py`。
   - ✔ D（12-29，-4038，碎石加快）：`anya_rampage_D_v2`（A.L. 剪 `anya_rampage_D_R_v1_cut_2`，55 格含 R，`tools/anim/deliver_anya_D.py`）：振翅→張滿狂燃→第 14 格核爆式半球爆發 0.85 秒（`modules/groundburst.js`，收在演出窗裡；素材 `fx/groundburst_*.webp`，`tools/anim/deliver_groundburst.py`）→第 18 格打到→張滿狂燃動畫多一圈（地面爆炸只有一次）→收翼回待機（共 73 格 3.04 秒）。來源鏈：HappyWan 原片 → `smooth_anya_flap.py`（RIFE 補順）→ `deliver_anya_blaze.py`（狂燃）→ `grade_anya_DR.py`（R 校色）。
   - ✔ 法環（12-30，-4048，A.L.「加法環」）：夢魘米夏那圈金色符文，`niaura.js` 畫，位置與粗細在 `anya_rampage_idle_v1/anim.json` 的 `aura`（重交待機要把這一格帶過去）；A／D／M 期間也在。
   - ✔ 盤面一律由大點到小（12-29，-4044，A.L.）：敵人卡 `boardDesc:1`；內部順序照舊，只有顯示的數字反過來（`combat.buildGrid`）。其他怪要用就在卡上寫同一格。
   - ✔ 擊敗（12-29，-4037）：`anya_rampage_down_v1`＝M 第 0～13 格抱頭、停最後一格（`ENEMY_DOWN`）。
   - ⚠ 欠：數值、大小、背景、曲子都暫借夢魘安雅測試戰；手機沒測。
8. ⚠ 巨大聖徒
9. ⚠ 飛行聖徒
10. ⚠ 璐娜莉亞／SI —— **進行中（12-31 停在待機立繪）**。設定已定：`resources/enemy/_proposals/lunaria/設定/`（定裝、右手黑鐵爪義肢、7 號槍）。待機立繪最新是 `_proposals/lunaria/lunaria_待機立繪_16號.png`：左手垂槍、右手鐵爪打直舉槍指鏡頭、歪頭壞笑；**等 A.L. 說定不定稿**。定稿後：垂下那把的槍柄調成黑鐵 → 縮小留空 → 本機 Wan 跑待機 → animechk 給 A.L. 剪。要再改圖就照這次的附圖：`ref_smirk_face.png`（臉與表情，裁自 `luna_si_seat_smirk`）＋定裝＋槍設，開全新對話；單獨畫槍會被 ChatGPT 審查擋。⚠ 還沒問：A／D／M 各做什麼、SI 版長相與武器。還沒有敵人卡與動畫；BRT 相殺對射要用
11. ⚠ 辛恩
12. ⚠ 貝琳妲
13. ⚠ 巨大禍魘
14. 惡夢安雅 —— 12-30 A.L.「惡夢安雅改為覺醒安雅」：先當成與第 7 項同一隻，等他確認能不能劃掉
- 清單只有名字：每一項要做到哪（立繪／待機／ADM／劈落硬接／戰鬥卡）A.L. 還沒說，開工該項時先問，不要自己推。
- 磁碟上看到的現有件（只是事實，不代表那一項已完成）：尼莫＝戰鬥卡 `vf_nemo`（薇拉馮德夜襲）等在 `script/enemies.js`、立繪 `man_nemo.webp`，沒有動畫資料夾；空之主＝孤舟島劇情已有四場（`flight/index.html` 的 `LI_HUNT_*`、旗 `li_lord1`…）；巨型聖徒＝`mon_saint_giant`、`saint_ug_giant`（地下聖徒，有待機與 A），清單上的「巨大聖徒」是不是這隻要問；安雅＝`mon_np_anyawings`（光翼，有待機與 A），與「暴走安雅」「惡夢安雅」的關係要問；貝琳妲＝只找到遭遇 cut-in `belinda_ci_boss.jpg`。其餘幾項這次沒找到現成的敵人素材（只用名字搜，沒有逐一盤）。

**✔ 已交件且接上**
- 王座徘徊者追擊型：A／M 吼（含 R）／D 甩尾／擊敗踉蹌／往上左右撤離／critStagger（-3175，⚠ commit 標「尚未實測通過」）。
- 王座徘徊者陸戰覺醒態：I／E 振翅飛出／M 振翅暴風碎半盤／D 下砸格子全清／A 光束橫掃清破防值。
- **守墓者：結案（2026-12-15 A.L.）** —— 聖印失效（寬版）、數不清、墓穴突襲、變身出場片、石棺系統、效能全部照現在遊戲裡的樣子定版；石棺點數與落棺時機照現值。**不要再列待辦、不要重盤。** 沒引用的舊件留在原處，沒有回收。
- **帝都追擊戰 教廷衛士 16 人（12-20，旅店 3／上街區 4／廣場 5／老城區 4）**：素材 `resources/enemy/anim/cap_<場><n>_{idle,fire,thrust,parry,block}_v1/`。
  · ✔ 待機 16 支（A.L. 剪的 `capguards_cut` 27 格，全系列同格號）；✔ 槍兵 6 人槍口上揚（10 格，格號照米夏親衛隊金髮那支）＋程式槍火；✔ 劍士 10 人踏前刺（A.L. 剪的 `capguards_cut_2` 29 格，第 14 格打到）。
  · ✔ 劍士 10 人各一個劈落＋一個硬擋（照米夏那套，GPT 四格圖組成）：群戰版播放在 `enemy.groupGuard`，被打到的那一位擋。**槍兵沒有劈落／硬擋是刻意的**（A.L. 只給拿劍的）。
  · ✔ D／M 沒有另外做是刻意的：群戰遞補，同一支攻擊片代演。
  · ✔ 刺擊收劍段：旅店 3、上街區 1、老城區 1 用出劍段**倒放**（Wan 兩次都把劍身畫散／脹大，改用倒放蓋掉），其餘 7 人是 A.L. 那一版剪法原樣。**A.L. 還沒看過**；要換看 `in_capguards/thrust_final.json`＋`thrust_rev.py`。四場在 -3905 實測過（待機／開槍／刺／劈落／硬擋）。
  · 劈落／硬擋的圖 A.L. 睡前交代不用問、直接接，**A.L. 還沒看過**；要改先看 `ComfyUI-master/tivot_wan/in_capguards/`（交件 `deliver.py`、重組 `guard_cut.py`）。
- 敵影讀地面遮罩（-3236）；古墓 19 隻擊倒走淨化（-3237）；擊倒後背景不黑。
- **夢魘米夏點錯＝注視威壓（12-18 -3826～-3834，A.L.「可以」定版）**：卡上 `missStare`（`ws_misha_ni`）；不扣血、破防值歸零（`combat.js` 點錯那一行）。
  · 演出 `enemy.missStare`＋`style.css .fx-misha-stare`：臉一出現最亮、之後只張不縮（1.04→1.45）一路淡出；外圈 8 層殘影（`STARE_ZB`）＝放射狀速度模糊，每層乘一張每次重擲的不規則條紋（`stareSpokes`）。
  · 時間只有 `STARE_MS`＝840ms 一個數字（CSS 讀 `--stare-ms`；峰值＝`mishaStare` 的 8%＝`STARE_PEAK`）；心跳 `se_flight_heartbeat` 從 (450−峰值)ms 起播對上峰值（`SFX.playCue` 第 4 參數 offset）。
  · 破防歸零紅字 `combat.breakZeroFloat`＋`.breakzero`：壓在演出窗左下角破防值（`#energyClasp` 現量位置）上，彈出→停→上飄淡出。
- **夢魘米夏劈落 cutL／cutR（12-18 -3826）**：獨立的夢魘米夏戰（`ws_misha_ni`）本來就有播；一般米夏戰 NI 換立繪後沒預載 NI 那套劈落／接彈 ⇒ 播不出來，`swapPortrait` 補 `preloadDodge`，兩種都驗過。
  · ✔ `ws_misha_ni` 戰鬥卡加 `bg:'uc_crown_altar_misha'`（-3835，A.L.「夢魘米夏戰加背景」）：對戰模式不再黑底；卡上 bg 優先於城鎮那一格，劇情那一場也吃這張。

**⚠ 欠／等 Ray**
- 交件了沒接：`mon_spiral_veil_atk_v1`（等螺旋紗特規）；`mon_beast_altar_delay_v1/_v2`（接或回收）。
- **待剪片**：`resources/enemy/_tocut/` 6 支（穹頂蝙蝠 A_AB、納骨輪 A_AB／B_BA、山豬／水蛇／腐鹿骸中立待機）—— 這台 `tivot_wan/out/enemy_atk/` 沒有，要先從 `_tocut` 複製過去才能開 animechk。
- 4070S 那台的 Wan（裂肉獸／鹿骸／熊骸夢魘／聖骨獸 A+D、枷獸 blur、覆骨者／撕心者 A+M、鹿主 deernightmare2）沒看到推回來的跡象。
- 待審 KF：狼骸群、鴉群、監查者 A（重畫 B）、木雅克 6 隻、森林遺蹟聖物 10 隻。
- 副理待做：抬棺列重出 B；螺旋帷幕特規程式；熊骸 husk 重去背後 IADM 全重出；深喉蟾／石蝰 KF。
- **地下湖空戰怪 9 隻（2026-12-10~11，規格 `resources/enemy/_uglake_spec.md`）**
  - ✔ 不欠：8 支側飛待機＋骨蕨懸刺者爬牆待機（Ray 剪過的 `_cut`，24fps loop，`resources/enemy/anim/mon_uglake_*`）；7 隻改深色低彩、囊冠飛魘／骨蕨懸刺者原色。
  - ✔ 不欠：3D 模型 9 隻 `flight/enemy/flm_uglake_<k>/`（Hunyuan3D 四視圖、對色、簡化 4~5 色）。
  - ⚠ 程式端要接：`drg3d.js` 每隻一列 DEF ＋ 拍翅參數；背翅的攀壁根鱗獸／縫翅刃蟲／群飛蟲與無翅的骨蕨懸刺者要另一種拍法（見 spec 3D 節）。戰鬥卡數值、`stage`、出現機率也還沒有。
  - ⚠ 等 Ray：根角雙首蛇翼 3D 換不換種子（`_proposals/_3d/twinhead_3d_s2/s3.png`）；囊冠飛魘／骨蕨懸刺者 3D 紅色變飽和要不要壓。
  - 地下古城腔室×怪×場景提案已定（`resources/map/_undercity_flight_rooms_spec.md`）；地形三件地圖副理 -3408 已做，場景提案（根網、花色、發光囊、根接斷柱）等 Ray 排優先。
  - 中間檔全在 `resources/enemy/_proposals/`（`_3d`／`_recolor`（48 格未剪改色全格）／`_side_anim`／`_side_drafts`）；審閱頁 `tools/enemy_review/uglake.html`（serve.py 8150）。

### 背景（tivot-bg）
**✔ 不欠**
- 312 張戰鬥背景地面遮罩（9a8f94b3a）：`<基底名>_floor.webp`，形狀真相在 `_floor_polys.jsonl`，`tools/floor_masks.py --check` 驗缺件。
- 敵影讀遮罩（-3236），沒有遮罩才退回 FLOOR_TOP。
- 會動的背景不貼原底圖（-3144）＋影片沒停修好（-3138）；影片 4 秒沒開播退回靜態（-3148／-3151）；程式雲天空預烘（-3139）。
- 試玩包補 `_dd`（9c0a37555，下次打包才帶上）。
- 12-16 深淵樹海祭壇 `undercity/uc_crown_altar`（白天單張、A.L. 定稿）＋地面遮罩，劇情與護衛戰／米夏戰都接好（-3741）；點亮版 `uc_crown_altar_lit` 已出、已接。
- 12-21 深淵樹海六張（`uc_crown_{lift,rootarch,road,clearing,altar_bare,altar_lit}`）Wan 循環動畫已接（-3906）；葉子擺幅偏小（微風），A.L. 若要加大要重跑。
- 雲水煙程式樣本（北泊 6 格＋野外 24 格）：已在 repo（-2955／-2970），程式表在 `script/bg_fx.js`。

**⚠ 欠／等 Ray**
- ✔ `tomb_lowaltar_off` 地面遮罩：4573ba7a5 已補（守墓者固定在這張打），313 張全齊；⚠ 還沒在遊戲裡實開驗過。
- FLOOR_TOP 表仍空；有遮罩後只剩退路 → 建議不再逐張拉，地面分頁留作備援或拿掉，等 Ray 定。
- 背景回收清單（5 格新底圖疊舊圖＋3 個沒人用的舊層）：**清單不在 repo，在 Mac 上的舊 session**，要重盤。
- ws_2_0 天空遮罩要 GPT 重出；ws_0_0／0_1 換不換即時版；守城戰 (2,3) 市政廳街2段欠 1 張背景（借 ws_2_1_dusk）。
- 北泊東區新底圖（northport_east 四時段）仍畫火。
- ✔ `_layers_gpt/_src`（81 張）＋`out/cloud`（77 張 `__cut.png`）GPT 摳天空工作檔：12-11 換機前照 1056b36dd 慣例入庫（-2996 那一輪的中間檔，266 MB）。
- 背景資料夾裡另有未追蹤、**不是背景線的**：`_undercity_skybattle/`、`_uc_props/`（地下古城，3D 線）、`deck/_anim_rapidsail/`（甲板動畫），由各自的副理收。

### 地圖（tivot-map）
**✔ 不欠**（程式都在，沒手機實測）
- 試玩降落蕾娜擋回（-3115）、追髮飾降落鎖（-3194，`HUNT_UNTIL` 與 `town.js` 的 `Q_HAIRPIN.until` 同值互指）、目標旗跨重載（-3120）、newRun 清目標旗（-3140）、點地圖設目標教學（-3143）、小地圖陣亡不歸零（-3086）、東泊驛站（-3150）、北泊城鎮戰不可出航（-3125）、守城戰圖沒有出航口。
- `flight/map_edits.json`：3814e80b1 之後沒有任何 commit 碰它（最後一次 10-19）。

**⚠ 欠／等 Ray**
- 聖王廳地宮 G3／G4 拓樸；西部大溶谷／地下古城入口的開放章節、大溶谷終點去向；草稿拓樸 `map_fallen_draft.py`／`map_undercity_draft.py` 搬不搬進 `town.js`；守城戰小地圖紅點畫法、六隊打完接米夏段沒實測；小地圖聖索菲亞／sofiaout／薇拉馮德未開工。
- 手機實測：上面全部＋地面瀑布、大溶谷來回、入口遺跡（-2907）。

#### 地下古城（飛行地圖，地圖副理 2026-12-11，ver -3422～-3431）
**✔ 不欠**（程式都在，桌機驗過，**手機 fps 沒量**）
- 擺設物＝「程式粗模型＋GPT 平光可平鋪貼圖」（Ray：「包在粗模型上」；-3425 的立牌版轉向不自然已撤）。實作 `flight/index.html` 的 `ucPropGeom`／`glDrawUcProps`，貼圖圖集 `flight/models/ucprops/tex.webp`（2×2：柱／方石／岩塊／夯土，由 `tools/uc_props_tex.py` 從 `resources/background/_uc_props/ucprops_tex_v*.png` 組），著色器加苔與舊化、平塗三階。
  · 11 斷柱迴廊：腔室 105×78、洞頂 1700，四列等間距（440）柱、約一成斷柱、柱腳貼地頂到洞頂（Ray 認可）。
  · 16 層岩小廳：採石場 —— 兩列石板垛、正中一根圓柱、靠牆一排石塊堆。
  · 5 崩落廳／14 落石坡的落石、4 層岩高廳的土屋：**從高度圖拿掉**，建置匯出 `boulders`／`houses` 擺放表（亂數照抽、其他東西位置不變，已比對）；落石＝多面岩塊、土屋＝夯土方塊＋門洞。
  · **全部是實體障礙物**（Ray：「船不可穿模」）：`UC_PROP_SOLIDS` → `caveSolidAt`，實測全速撞柱停在柱外。
- 空戰背景依腔室換（-3423，`state.ucRoom`）；2 石柱廳是四張接成的長條（-3424，Ray 認可「照著做下去」）；6 沼澤的牆改綠一階（-3422）。

**⚠ 欠／等 Ray**
- **12-16 -3751 崩落廳 3D 照 2D（Ray）**：柱子改成沿牆一圈 28 個柱位、站 23 根（倒柱缺口 2 位在西口、岩坡缺口 3 位在東口），倒柱／石板／湖上岩塊照 2D 的位置擺（`flight/build_undercity.py` 的 `F_SLOT/F_ROCKS/F_DRUMS/F_SLABS`，飛行頁 `ucPropGeom`）；地形石堆拿掉；湖 12-12 就有，這次調成 2D 的青綠（`GL_LAKE_FS` 的 `uTeal`）。✔ 不欠。
- **12-16 -3743 地下古城空戰背景**：5 崩落廳、7 斷橋深谷整條換新（512 高、四宮格接圖，`tools/uc_strip_grid.py`，Ray：「可以 用四宮格出接圖」），17 懸崖廊插進單薄峭壁一段；12 裂光側室水面不捲（`uc_water_12.webp` 墊底、長條的水挖透明，`tools/uc_water_still.py`），瀑布亮度獨立（編輯頁多一條，預設 0.75）；-3744 起底圖改成有弧度的捲動（`modules/ucsky.js` 的 `curveLayer`，config 那一間的 `curve`，Ray：「改成有弧度」，瀑布與水不動）。原始 PNG 只在本機 `_undercity_skybattle/redo_1216/`。✔ 不欠；Ray 的逐間調整值已進 `script/uc_sky_tune.js`。
- **12-16 -3740 地下古城 14 條修改（Ray）**：
  · ✔ 不欠：1 入口豎井不遇敵（進來就收掉追兵、沒有戰鬥背景）｜3 天光裂隙 3D 改成湖邊九階岩台＋草＋淡色拱門｜9 迴廊盡頭 3D 封口（腔室頂到地圖底邊露出天空）｜13 星孔廳光點改 GL 點精靈（`glDrawUcDots`）｜9、11 石柱三層分速捲動｜8 底部黑霧｜12 瀑布全程式畫、釘在畫面正中、底圖不留天花板與洞（`modules/ucsky.js` 的 fallLayer）｜16 底圖裁掉水（3D 是乾的採石場）
  · 編輯頁 `tools/uc_sky_edit.html`（要用 devserver 開，存進 `script/uc_sky_tune.js`，遊戲與編輯頁同一份畫法）；改底圖跑 `tools/uc_strip_fix.py` → `tools/perf/tile_strip.py`
  · ⚠ 等 Ray：2 石柱廳、4 層岩高廳、8 風穴、14 落石坡 在編輯頁調完按提交
  · ⚠ 欠圖、等 Ray 點頭才生：5 崩落廳、7 斷橋深谷（中景要有斷橋）、17 懸崖廊（其中一段畫單薄峭壁），都以 `_undercity_skybattle/3d/room<n>.jpg` 當底
- **13 間腔室長捲軸**（12-12 夜跑，地圖副理）：
  · ✔ **構圖原則改定**（12-11 Ray：「景物要遠要小 地面佔比要小」）→ `_undercity_skybattle/_spec.md`「空戰長捲軸構圖原則」；提示詞常數 `tools/strip_step.py` 的 `COMPOSE`。
  · ✔ **3／4／5 依新原則重畫完**（p0 從零畫＋7 段延伸＋收環）：候選 `strip{3,4,5}/uc_room_{n}.webp`（9513／9362／9418×1024），總覽頁 `tools/strip_review.html`（靜態＋試捲，一頁）。**⚠ 線上 `undercity_skybattle/uc_room_3/4/5.webp` 沒換、config 沒加 aspect —— 等 Ray 驗收點頭**才 recycle 舊的、搬候選、加 aspect。
  · ⚠ 已知瑕疵（GPT 重畫左三分之一時沒保持原畫，接合工具救不了）：5 號水岸線在第 4 段與收環處各錯一階；4 號開頭有一條很淡的直向亮度邊。要修就重跑那一段（會連帶後面幾段）。
  · 工具改動：`strip_join.py` 位移搜尋 ±24→±40、新增逐列亮度對齊（不動對比——對比係數會一段段疊乘）；`strip_close.py` 收環處漸進吸收亮度差。舊硬切版留在 `strip{n}/_hardcut/`、近景舊版在 `_v1_near/`（未入版控）。
  · ✔ **2、6～9、11～14、16、17 已照同法重畫＋拆四層**（12-12，Ray「可以，開跑」；10、15 號不存在）：候選 `strip<n>/uc_room_<n>.webp`、分層 `strip<n>/layers/`（本機、不入版控），總覽頁 `tools/strip_review.html` 的分層試捲有 14 間可選。逐間尺寸／收環差／瑕疵表在 `_undercity_skybattle/_spec.md`「12-12 第二批」。
  · ⚠ 待 Ray 看：16 號後半漂成空岩層（要修從第 4 段重跑）、17 號收環山脊錯一階、2 號收環段偏空、8 號收環段沒地面。
  · ⚠ 欠（等 Ray 驗收點頭）：線上 `uc_room_*.webp` 換成候選、config 加 aspect、程式端接分層捲軸（四層的速度比 `strip_review.html` 的 `PL.k` 只是試捲用）。7 斷橋深谷：Ray「斷橋只有斷一截」。
- 15 號黑尖影：待處理（PM 交辦項目，未開工）。
- 特殊地形 15 處提案：等 Ray 決定（PM 交辦項目）。
- 手機 fps 沒量（11 的柱子變多、4 的土屋 75 戶都是新幾何）。
- 小瑕疵：方石貼圖上下接縫沒接齊（大面積會露）；5 有一顆落石在牆腳被岩壁吞掉看不到；2 石柱廳的岩柱、層岩高廳的層岩仍是地形，沒改。

### 空戰動畫（tivot-aerial）
**✔ 不欠**
- 王座徘徊者空戰覺醒態（-3188）：遠影 D、光點攻擊、覺醒入場、撞船／分光球音；擊墜片、遠影飛離兩支輪播、遠方龍吟（-3194）；血 20% 以下推近、BOSS 必出 overkill、遠景期間 BR 上鎖（-3197）；效能 -3189。
- 羽蛇：甲板混亂一定演（-3097）、登場不刷怪（-3099）、擊敗劃過吼＋重震直接交棒（-3105）、打贏後飛行不再出現（-3084）。
- 墜船風聲重試（-3119）；`AIR_SWEEP_MS` 只有一處定義（620，-3137）；空賊船 n1～n10（n7 拔除）v6airship 待機全接。

**⚠ 欠／等 Ray**
- 空賊船 n1～n10 各開卡還是同卡隨機外觀（數值、名字未定）；戰鬥畫面敵船仍是本船 2D 圖、跟飛行抽到的 3D 款對不上。
- 空賊船攻擊動畫（現為程式側舷齊射）、信號彈光柱：未交辦。空賊船浪花改程式雲浪（11-21 交代，未落地）。
- 甲板空賊兵（`TO_CODE_skypirate.md`）幾條程式修正未逐條核對。
- 兩支沒被引用的王座動檔（`ascendant_wide_delay_v1`、`_flyoff_v1`）與 `_v3enh`／`_v4air` 的 `_fade` 待機版：要不要回收。
- 天空怪數值、羽蛇攻擊音暫填。手機實測：王座空戰整套、羽蛇交棒、iPhone 墜船風聲、瓦爾士遭遇。

### 空戰 3D 怪（tivot-sky3d）
**✔ 不欠**：`flight/drg3d.js` 自 11-25（-3017）之後沒動過。21 種空中怪預設 3D（`?drg3d=0` 關回 2D）；戰鬥船款對上飛行 3D 款（-2950）；黑船固定船身（-3017）；調整面板存檔。12-10 地下湖空戰怪 9 隻 3D 模型已交件（09194d69f，`flight/enemy/flm_uglake_*/mon3d*`，工具 `tools/sky3d/match4／dropbits／flatcells.py`；鐮臂兩張 Hunyuan 2.1 試跑預覽 `tools/sky3d/hy21_*_preview.png` 12-11 入庫）。
**⚠ 欠／等 Ray**：手機 fps 沒量；打贏回飛行換機後沒測（副理可在前景分頁驗，等 Ray 說一聲）；`sky3d_tune.json` 只調了骨鰩、肋鯨、王座、空賊的大小／開戰距離／接近方式／追擊距離，其餘欄位與十幾種怪都是預設；天之裂隙膜邊要不要重跑 Hunyuan（這台有沒有權重未查）。
**✔ 不欠（12-11 -3432，Ray 指派空戰 3D）**：地下湖 9 隻接進 `drg3d.js` DEF（`uglake_<名>`，切點照模型逐欄量；背翅 wallroot／sewnwing／swarmling 鉸鏈切在背上翼根、張合式；棘殼滑空蠍蜥小幅滑翔；骨蕨懸刺者不拍只留身體波），`flight/index.html` 加 `ENEMY_KINDS.uglake_*`（`rarity:'S'` 不進隨機池，2D 退路借側面圖）。驗：`flight/index.html?drg3dhold&drg3dkind=uglake_<名>`（或 `=all` 翻頁）。
**⚠ 欠／等 Ray**：地下湖 9 隻的戰鬥卡 `flight_uglake_*`、數值、stage、稀有度、出現在哪幾格都沒有 —— 定了才把 rarity 換掉、建卡；大小／開戰距離等 `sky3d_tune.json` 還沒調（骨蕨懸刺者看起來偏大）。

### 動畫（tivot-anim）
**⚠ 甲板戰（安雅 vs 索菈娜，12-28 停在這裡，未交件）**：素材全在 `resources/ci/_anya_wings/deck_kf/`；KF 頁 `tools/anim/anya_deck/kf.html`、文字版 `kf_text.md`；影片原檔、chk 拆格、首尾格在 `deck_kf/anim_1228/`（`video/`、`chk/`、`input/`）。換機要看 chk：把 `chk/*` 複製到 `tivot_wan/out/ci/` 再跑 `make_player.py`。
- ⭐ **12-29 現行版＝`deck_kf/anim_1228/video/deck_onetake_v13_cut.mp4`**（237 格 9.9 秒，A.L. 剪、「先這版吧」；還沒交件）。來源組成與退過的作法見 `deck_kf/anim_1228/STATUS.md`。下面幾行是 v5 時的紀錄。
- #1～#6 同一鏡到底，目前全長版＝`chk/kling45_k01-k06_onetake_v5`（321 格）：0–72 seg1、73–144 seg2、145–176 安雅轉眼（Wan）、177–248 穿瞳孔、249–296 擊飛（Kling）、297–320 舊的滑地落地（要換掉）。
- **等 A.L. ①滾摔落地（#6 尾）兩案**：甲＝自己剪 `chk/k06_fall_roll_v1`（0～9 格是 Wan tumble2，A.L. 已說可用；10 格起是不鎖尾格的 HappyWan）。毛病：11～19 格往鏡頭滑、變大，23～27 格像撐手，約 21 格起胸帶變黑，約 60 格後幾乎不動；可試拿掉 10～26 格（沒試過順不順）。乙＝HappyWan 重跑一支（18 點，首格 `input/hw2_first_t2f009.png`，不鎖尾格，提示詞寫一開始就往遠處翻＋白胸帶）。要求：不能受身、往遠處飛、不往上飛。
- **等 A.L. ②擊飛剪點**：擊飛那段前面由他在 chk 剪，後面接落地；定了再組全長 v6（＝v5 的 0～296 格＋新落地）。
- **等 A.L. ③** v5 的安雅轉眼（145～176 格）過不過。
- 失敗、不要再走：Wan 滾摔 1／3（腳著地、受身）、Kling 4.5 滾摔（`video/kling45_tumble_v1.mp4`）、HappyWan 鎖尾格兩支（`hw_tumble_v1`、`hw_roll_v1_lastframe`）。
- 規則：KF 每次改都要 A.L. 確認才跑；付費片一次一支、送前報點數。12-28 餘額：HappyWan 560 點、Kling 約 2.3k（頁面只顯示概數）。
- 還沒做：#7、#10、#11 的影片（#11 船艙左右跟 #1～#6 相反，A.L. 說先不動）；`kf_text.md`／`kf.html` 的 #6 等落地定案再改。
**✔ 守墓者（12-08 做完；2026-12-15 A.L. 結案，不必再測）**：上棺清盤當下就碎＋踉蹌、不扣血（-3346）；上棺換寫實石板五張 `gk_veil_r1~5`（-3347，去背前 PNG 在 `resources/fx/gk_veil/_cand/`）；上棺落地／點棺／打碎不揚塵；聖印失效龍破棺拿掉兩團 smokeBurst（R 落地揚塵照留）；管理人「爆擊」鈕收掉；coffinseal 發光裂紋例外（-3341，效能副理實測 0 例外）。
**✔ 不欠**：處決動畫回來（-3146，-3133 誤刪的 `{display:block}`）；withText 插圖同步（-3147）；cut-in 預載好不設底圖（-3128）；MB 不放讚聲（-3107）；處決 CI 影片與戰鬥底圖都是 v2；`offline_list.json` 列的影片逐一查過都在。
**⚠ 欠／等 Ray**
- 尼莫彈幕支援 v2（`ci_nemo_barrage_v2.webm`＋`_hevc.mov`）**沒接**，`config.js` 尼莫主動技仍 `cutin:null`；HEVC 沒在 iPhone 測。
- 尼莫 Bullet Rain v2（`cutin_dual_nemo_v2.mp4`）沒接，觸發點等 Ray（是否與 `vo_nemo_bulletrain` 同播）。
- 處決 CI 換圖只做一半：劇情那一拍（`script/town.js` 約 10740 行）還是舊的 `ci_torsten_execute.png`。
- 上面三項的程式誰接，等 Ray 派。
- CI 機戰式近→遠未開工（賽西莉三支、索菈娜 ×5、安雅 ×5、托爾斯坦 BR）。
- 6 支插畫動畫已 commit 未接（`32_mishamarch_dawn_v1`、`grifonback_v1`、`canyon_army_v1`、`torsten_sit_v3`、`torsten_sit_gunclose_v1`、`deck_long_v1`），等 Ray 指定放哪一幕；`deck_long` 換不換 6.58 秒版。
- `resources/_HANDOFF_ANIM.md` 停在 10-19，要整份重寫。
- 等 Ray 決定：`torcam_cut_bite`／`torsten_dualsit_flip_s7` 交不交、米夏 NI 重做、`004_renna_intro` silent7、熊骸 husk 三選一。

### 效能（tivot-perf）
**✔ 不欠**（都只有桌機數字）：守墓者三態（-3340 動畫格瘦身＋逐格裁邊、`tools/perf/slim_clip.py`；-3357 換態全清 `formPurge`；-3359／-3361 龍破棺降載）；河口瀑布只畫附近前方（-3381，GPU 0.2→0.02 ms）；低階機動畫格 0.6 倍（-3127，`modules/device.js`）＋網址 `?lowspec=1/0/auto`（-3130）；會動的不載底圖（-3128／-3129／-3135）；高階機發熱 A/B/C（-3139）；過門殺舞台＋lint（-3088／-3089）；揚塵單一 canvas（-3152）；王座徘徊者 -3189（陸戰 336→226 MB、空戰峰值 510→231 MB）；開機批次 圖 10 張 1.16 MB／音效 4 支 0.08 MB。
**✔ 不欠（12-16 -3739，地下古城瘦身第一批，Ray「還有背景也要瘦」；桌機 8202 驗過，手機沒量）**：13 間空戰長捲軸切 8 段、只掛畫面附近 2～3 段（`tools/perf/tile_strip.py`；以前整條 37 MB，而且卡上那張也是整條，兩條一起解碼），**換了 `uc_room_N.webp` 要重跑那支、config 的 `tiles.w` 跟著改**；樹寄生龍出場片 0.7 倍（266→130 MB，原檔在 `_originals`）；囊冠飛魘幼體閉棺會放掉；沒人引用的舊動檔／蜘蛛舊 3D／低模不進下載清單（`tools/offline_list.py` 的 DEAD_*，檔案沒刪）。
**✔ 不欠（12-16 -3749，地下古城瘦身第二批，Ray 比對後「品質 88」「換上」；桌機驗過，手機沒量）**：樹寄生龍五支＋吸根蚊 3／骨蕨懸刺者 3／囊冠・縫翅・鐮臂・螢光蟲后各 1 支，0.7 倍＋逐格裁邊（蟲后只裁不縮），原檔在 `_originals`，**重剪從那份開始**。做法：`tools/perf/slim_compare.py` 出候選 → `tools/enemy_review/slim_cmp.html` 給 Ray 比 → `slim_apply.py` 換上。裁過邊的格，凡是要知道「圖畫在哪」一律問 `groundShadow.pictureRect`（影子、子彈落點）；待機裁邊走 `enemy.idlePad`，**空戰編隊（群飛蟲）的待機不要裁**（只抄圖不抄 padding）。片框放大中的那幾格不裁（`slim_compare` 名字後接 `:a-b`）。
**✔ 不欠（12-18 -3827，米夏戰負載評估，A.L.「四項都做」；桌機驗過，手機沒量）**：NI 換立繪（`swapPortrait`）時放掉一般態動檔，峰值推算約 330→170 MB（手機非低階機；低階機約 120→60）；米夏／夢魘米夏換掉的 42 支舊片進 `tools/offline_list.py` 的 DEAD_CLIPS（-78 MB 下載，檔案沒刪）。`man_misha_delay_v1`／`chop2h_v1` 只在註解裡、沒載。
**✔ 不欠（12-18 -3828）**：米夏大片 0.7 倍烘進檔案（袈裟斬、刺擊、夢魘六支，A.L.「換上」），原檔在 `_originals`（本機、gitignore）。⚠ 等 A.L. 手機打米夏戰到 NI，看插入動畫／劈落有沒有頓。
**✔ 不欠（12-18 -3829，A.L.「三件都做」「查所有固定演出的煙霧都改成畫布」；桌機驗過，手機沒量）**：enemy.js 七種 DOM 煙（groundDust／topSmoke／smokeBurst／dustRush／毒氣團／火燒黑煙／香爐煙）全改走 `modules/smokefx.js` 畫布（模糊照「DOM 固定 px÷團寬」換成比例烘進貼圖），樹寄生龍擊敗同時 DOM 煙團 118→0；`tools/perf/dust_compare.html` 加樹寄生龍擊敗／落爪對照。出場片逐格裁邊（`tools/perf/crop_only.py`，解碼 137→113 MB，PSNR ≥37.7）；有 `entryFilm` 的怪動作片等片子播完才載（`lateLoad`，主動攻擊押到動作片到齊、最多 3 秒），開場峰值推算 304→約 170 MB。樹寄生龍二番戰 `entryFilm.reload`＝片子一開播跑一次 RELOADING、`hold.wipe`＝大吼震掉盤面換新盤（A.L. 直接下的演出指示）。
**✔ 不欠（12-29 -3998，尼莫戰鬥全系列，A.L.「尼莫戰鬥全系列給效能副理優化」；桌機窗格前景驗過，手機沒量）**：`nemo`／`vf_nemo`／`nemo_dream`／`nemo14`／`nemo_heavy`／`nemo_saint`＋米夏戰（尼莫當搭檔）。拍數、停格、時序、判定、數值都沒動。
- 動檔 22 支換成 `<原片>_slim/`（停格併檔＋逐格裁邊；聖徒四支與 `heavy_idle` 另把「載入時縮 0.7」搬進檔案 ⇒ 載入不再卡）。⚠ **重剪一律從沒有 `_slim` 的原片開始**，剪完跑 `py -X utf8 tools/perf/slim_seq.py [--scale 0.7] <動檔資料夾>`，config 再指新的 `_slim`。動畫格（模擬 dpr 3）：聖徒 422→246 MB、夢境 373→255、14 歲 363→277、重裝 276→243；聖徒開場動檔到齊 4.9→1.5 秒、載入段 41→60 fps。
- 音效：背景音樂混進音效那一批時不再解碼（全部戰鬥都少 26 MB）；**全部敵人都只載自己的動作音**（-3999，Ray 12-29；`main.battleScan` 從戰鬥卡推出會出場的立繪，隨機編組推不出來的 12 場照舊整張表收；console `battleAudioDebug('<場次>')` 看那一場收了哪幾支。程式直接點名、不在卡上的新音要補進 `battleAudioSet`，不然第一聲會遲到）。戰鬥中解碼後音效 99→約 48 MB。換彈／擋子彈／子彈飛過／主角破防語音補進預載（後三種以前第一聲會遲到）。
- 閉棺會放掉片上特效貼圖（以前留 6～8 張）；裁過邊的格，攻擊圈落點改問 `groundShadow.pictureRect`；惡夢光環 `niaura` 不再逐點配陣列。
- 量法：`tools/perf/battle_bench.js`（遊戲頁 console 跑，檔頭有用法）。沒人引用的尼莫舊片 38 支（約 62 MB，含 `_slim` 的原片）只是不進下載清單，檔案沒刪。
- ⚠ 待查：每一場 BR 起手有一格約 100 ms（全部敵人共用的插入影片，主執行緒不忙），這次沒動。
**✔ 不欠（12-31 -4082，覺醒米夏 `misha_onewing`；桌機驗過，⚠ 手機沒量、fps 沒量到）**：掐住吸血那段程式耗時 123→34 ms/秒。紫燄 `risingflame.js` 換取樣寫法（取整數＋位元遮罩、燒不起來的像素早退），畫面逐像素相同；`niaura.js` 在播別的片時淡完就整層收掉（夢魘米夏、聖徒尼莫、暴走安雅一起驗過）。動檔本來就縮過裁過，沒動；`kneel_v2` 補上瘦身標記。量法 `tools/perf/choke_bench.js`。

**✔ 不欠（12-30 -4046，在用的敵人動檔全部瘦身＋標記，A.L.「敵動畫格未優化的全部跑一次優化」「裁剪透明邊也要全做 之後還會加入新的敵人 所以做好的要標記」；桌機窗格前景驗過，手機沒量）**：358 個資料夾換成 `<原片>_slim/`，加上以前就瘦過的，遊戲在用的動檔全部有標記。
- **標記**＝`anim.json` 的 `slim`（1＝12-30 以前瘦過，2＝去重＋逐格裁邊）。⚠⚠ **新敵人交件後**：`py -X utf8 tools/perf/slim_seq.py --nogrow --big 600000 <動檔資料夾>…` → 登記表改指 `<片>_slim/` → `py -X utf8 tools/perf/slim_check.py` 看還有沒有漏；lint 每次也會提醒沒標的。**重剪從沒有 `_slim` 的原片開始**（原片留在 repo，不進下載包，`offline_list._dead` 看到有 `_slim` 就自動排除）。
- 拍數、框、停格全同；留白不到 5% 的格原檔照搬；要裁的品質 88 起；超過 60 萬像素的把「載入時縮 0.7」搬進檔案。解碼合計 9.2→6.1 GB（−34%，全部片加總，不是同時佔用）；檔案只省 14 MB —— 原檔本來就壓得很緊，再省就要掉畫質。
- 裁過邊的格現在每條路都認：單隻、群戰、編隊、遠影、蜈蚣上衝、龍撲近、分離怪、幼體、趴窗小蜂（`framePad`／`padFit`）。**新寫任何「拿動檔格來畫」的地方都要一起補 padding，不能只抄 src。**
- 沒人用的舊片（62 支上下）照 A.L.「之後可能會用到 最後再排除」：還留在下載包裡，⚠ 欠他最後點頭才排。
- 驗收：`tools/perf/battle_sweep.js` 的 `soloSweep(soloKeys())`／`sweep(groupKeys())`。
- 順帶：飛行頁的版號表不再列戰鬥動檔（`tools/asset_bust.py`），飛行頁少約 180 KB。

**✔ 不欠（12-29 -4000，卡耶爾谷＋空賊 8 隊，A.L.「卡耶爾谷跟空賊隊照尼莫那套瘦身」；桌機窗格前景驗過，手機沒量）**：動檔 117 支換成 `<原片>_slim/`（空賊在 `man_skypirate_N_<動作>_v3_slim/pirate_N/`），拍數、框、停格全同。省不到兩成的格位元組照搬不重壓；要裁的品質 92 起；超過 60 萬像素的那 9 支把「載入時縮 0.7」搬進檔案。解碼推算（dpr 3）：骨骸編組 388→255、混編 5 352→219、入口 285→196、橋 277→199、空賊 3 隊 340→139、5 隊 337→180 MB。`mon_canyon_colossus_dark_idle_v1`／`ribcage_dark_idle_v1` 沒得省、照用原片（不欠）。**重剪一律從沒有 `_slim` 的原片開始。**
- 群戰現在吃得到逐格裁邊：換格一律走 `enemy.putFrame`、擺框走 `placeOnLayer`，不要直接寫 `ov.src`（裁過的格會撐滿整個框）。`anim.json` 的 `cap:0`＝這支原本沒寫 px、一直用全尺寸，不要套 0.7。
- 順手修：待機片晚到而怪正在出手時，攻擊格會被塞進待機的框、整隻壓扁（慢網才碰得到，原本就有）。現在等牠打完再接。
- 沒走閉棺就回主選單（暫停→回主選單）以前整套動檔留到下一場，現在回首頁全黑那一刻就放。補預載：聖徒化三種結局語音、切槍聲、途中換上的卡（morph）自己的音。
- 掃場驗收：`tools/perf/battle_sweep.js`（檔頭有用法）—— 位置、漏音、錯誤一次抓。12-29 掃 102 隻／組：位置全對，漏的三支已補；`@bg` 隨機編組與 boss 特殊階段沒有逐段演完。
- 12-30（-4003／-4004，A.L. 直接下的）：樹寄生龍平台戰拿掉藤蔓綁數字盤（花蔓照舊，換新盤就枯）；BR 會心圈改成所有敵人都出（`tuning.brWeak`，教學不出；尼莫對射中點到＝那一發記帳 ×3）。新 BR 測試規則的其他部分（發數、破防值）沒動，仍只在對戰勾選時吃。
**⚠ 等 A.L.**：手機打樹寄生龍平台戰到擊敗，看還卡不卡。
**⚠ 等 Ray**：手機更新後打一場地下古城空戰，截左上 HUD 那一行（真機 fps／發熱）。

**⚠ 欠／等 Ray 排序**
1. **手機實測數字**：上面全部只有桌機數字，鐵律 12 不算數。要 Realme RMX1851（低階基準）＋iPhone 跑一輪 HUD fps／發熱。
2. 九場慢網前後對照（限速代理 `slowproxy.py` 在舊機，要重寫）。
3. 精確試玩素材清單（APK 802 MB 仍是兩類整包暫解）。
4. 全遊戲資源稽核（11-23 清單 `perf_audit_1123.md` 在舊機筆記夾，這台沒有）。
5. （已做，見上 -4000）卡耶爾谷動畫瘦身。
6. 王座陸戰 M 煙塵 `modules/smokefx.js` 畫布版已寫、importmap 有登記但沒人 import，等 Ray 看 `tools/perf/dust_compare.html`。
7. 空中怪 3D、守城戰即時版的手機 fps／發熱。
8. **飛行 ×1 卡頓（12-09 Ray 回報「fps 變得爆低」，桌機）還沒重現**。單開飛行頁逐幀量（更新＋繪製＋等 GPU）：-3384 與 -3374 同航線、同點都沒變差（600 幀中位 13.4 vs 19.1 ms），國名／國界／地形／瀑布／鐵路隧道都排除。
   · 量不到真 fps 的原因：效能副理的窗格不在前景，rAF 被限速。要繼續：**Ray 截飛行畫面左上 HUD 那一行**（fps、gpu／cpu、w、q、座標），或讓效能副理 session 開在視窗裡（窗格前景）照「主頁→試飛→地表」量。
   · 懷疑方向：主頁 `#flightFrame` iframe 那條路（外層同時在跑的東西），或畫面節奏不穩（慢速平移才看得出頓，×4 看不出來）。

### 行銷（tivot-mkt）
**總計畫：`docs/PROMO_PLAN.md`**（12-16 重寫，巴哈列入；只管 TIVOT，VR 遊戲不管）。
**✔ 不欠**：網頁體驗版與 itch 都已公開（v3148，itch 的 AI 聲明已填）；巴哈獨立遊戲板兩篇（snA=478／703）＋小屋三篇已發；`apk_latest.json` 線上有；閱讀快照在 `docs/eos_*`。
**⚠ 欠／等 Ray**
- ✔ 巴哈 8/17 那篇（snA=478）：A.L. 12-24 定案 GitHub Pages 保留自用（不關、repo 不改私有，之後不再列為選項），只改文章。github.io 那行（含手打的 `<s>` 字樣）已刪、文章已送出；12-26 抓頁面驗過：本文 href 已無 github.io，只剩 snA=703 連結與圖片／標籤。
- itch 安裝說明的檔名還寫 v3119；itch 有玩家留言要英文版。
- 巴哈每週五在 snA=703 更新（提案，等 Ray 點頭）；Penana 公告發了沒待確認。
- 實機截圖、錄影、GIF、角色卡等素材。

**仿實戰 Boss 戰影片（12-30～12-31，A.L. 交辦：真人手速、每場不同伙伴與副武器、中等玩家會被打到、不排尼莫）**
- 做到哪：五場排定。第一版五支 A.L. 退了（「太慢 而且節奏無趣跟死人在玩的一樣」），自動玩家重做節奏後只重錄了紫黑之爪一支樣片，全長 42 秒。
- 樣片：`tools/promo/out/boss_play_claws_v2.mp4`（LFS）。
- ⚠ 等 Ray：看樣片的節奏行不行（沒定案；聲音我們只量過音量、沒實聽）。
- 下一步：點頭後用 v2 節奏重錄另四場 —— `hp_altar` 祭壇者×安雅×龍息、`hp_deer` 鹿主×索菈娜×遊隼、`hp_throne` 王座徘徊者×賽西莉×鐵拳、`hp_tomb` 墓主×索菈娜×嗜心者（後三場在體驗版外、有劇透）。
- 錄法：先在 8124 開 dev server，`PROMO_SEED=<n> PROMO_DUMP=<human_play.DUMP> py -X utf8 tools/promo/record.py <場景> <資料夾>`，資料夾放 `bgm.json`（`{"src":"resources/audio/bgm/…"}`），再跑 `tools/promo/human_mix.py <資料夾> <輸出.mp4>`。`PROMO_NOSHOT=1` 只試打。同一種子每次結果會不同，錄完要看 `dump.json` 確認打贏、有挨打、`gone:0`。換機要先跑 `tools/promo/cifr.py` 產 `_cifr`（未入版控）。
- ⚠ 錄影器是背景瀏覽器（牴觸憲法 §6-6），A.L. 只准用在這批影片，錄完就關；記憶體不足時會崩潰，一次只錄一場。

**X（Twitter）每日開發日誌（12-07～12-11 新交辦，計畫全文 `docs/TWITTER_DEVLOG_PLAN.md`）**
- ✔ 定案：開新的日文帳號，顯示名稱 `AL Works`（作者帳號，EOS 小說／插圖／TIVOT 都在此）；每天 **JST 21:00**、週末照發、**12-11 開始**；每篇三圖一影片、只寫日文、不用流行語、每句附中文給 Ray 校；對外不寫「日本語版／日本語化」；PV 日文版由 Ray 自剪，剪好在第 3～4 天發並置頂；體驗版連結等日文 UI 上線才放；璐娜、芙蕾雅可以出現；劇透每天審稿時逐篇定；閒聊只聊創作相關、一週 2～3 篇、第一週不發；第一輪題材＝三篇巴哈文章拆成 13 天「開発記録」回顧（「時間是資源」已拿掉）。
- ⚠ **欠：X 還沒起跑、第 1 篇草稿還沒寫**（原定 12-11 已過，起跑日待 Ray 重排），日文句型庫 `_marketing/phrases_ja.md` 也還沒寫。
- ⚠ 等 Ray：帳號註冊與 @ 名稱（候選 `@ALWorks_jp`／`@alworks_dev`）、4 支實機影片原檔（遭遇戰／陸戰／BOSS×2，YouTube 上那幾支）、AI 揭露方式、自己發還是代貼、能否每週錄手機實機、日文 PV。
- 每天流程：台灣 12:00 前交草稿到 `_marketing/devlog/日期/` → Ray 19:00 前審 → 21:00 發。

### 上架前必做（跨部）
- ✔ 賽西莉失誤語音 5 支：11-25 已換成付費期重生版（ver -3031），不欠。
- ⚠ 還沒換的免費期語音（無商用授權，清單 `docs/VO_LICENSE_AUDIT.md` 第〇節）：索菈娜 10 支（另 4 支 Ray 說應是自己配的）、尼莫 6 支、瑪麗亞 `dishdone`。
- 挑戰素材第三批回收：等 Ray 點頭（清單 `challenge_removed_list_v3133.md` 在 Mac 的筆記夾）。

---

## 四、換機要另外複製（git 帶不走）

| 東西 | 路徑 | 備註 |
|---|---|---|
| Wan 工具 | `ComfyUI-master\tivot_wan\*.py／.sh／.html` | **不在版控**；倉庫副本在 `tools/anim/`。12-07 這台已從倉庫補進 44 支、合併 animechk，原檔備份在 `tivot_wan/_bak_20261207/`；其他機器拉了之後要自己把 `tools/anim/` 的 4 支（player.html、make_player.py、serve_player.py、tivot_wan.py）複製進自己的 tivot_wan |
| Wan 素材、拆格、待剪片、chk 片庫 | `tivot_wan\out\` | Mac 上 11-27 之後的 out 沒過來；待剪片另有 `resources/enemy/_tocut/` |
| Wan 輸入 | `tivot_wan\in_bg`、`in_pirate`、`in_np`、`in_prop`、`in_clean` | |
| Hunyuan 3D | `ComfyUI-master\models\checkpoints\hunyuan3d-dit-v2-mv_fp16.safetensors`、`output\mesh\mv_*.glb` | 新增／重做 3D 怪才需要 |
| 原圖 | `TIVOT\resources\_originals\` | gitignore |
| 回收區 | `TIVOT\_recycle\` | 只有 `RECYCLE_LOG.tsv` 在版控 |
| APK 簽章金鑰 | `%USERPROFILE%\.tivot-keys` | repo 外，**換機必帶** |
| animechk 剪格紀錄 | `tools/anim/animechk_marks_1123.json`（git） | 新機在 animechk 分頁 console 用 `localStorage.setItem` 灌回 |
| Ray 手拉地形 | 只在畫它的那台瀏覽器 localStorage | 換機前在舊機開一次地圖編輯，確認已寫回 `map_edits.json` |
| 副理筆記 | 共用筆記夾（每個 session 自己的） | 換機帶不走，重點抄進本檔 |
| 記憶檔 | `%USERPROFILE%\.claude\projects\C--Users-Ray-Ku-Desktop-TIVOT\memory\`（約 77 支，1 MB） | 倉庫是公開的，沒放進來；自己複製到新機同一路徑 |
| 露娜姿勢參考線稿 | `resources/enemy/_proposals/luna_ref/luna_pose_ref_AL_1221.png` | 有別的畫師簽名，刻意不入庫 |

**12-23 換機收工（主 session）**：12-21 以前沒入庫的舊過程檔（地下古城背景、樹寄生龍、蜘蛛／囊冠／龍死亡音候選、slim_cmp 對照頁等，約 458 MB）這次全部入庫。ComfyUI 那邊 repo 沒有同內容副本的腳本收在 `tools/anim/_machine_3060_1223/`（含 `bg_layer`、`in_nemo` 與舊備份；`tivot_wan.py` 也在裡面，跟 `tools/anim/` 那支不同版，要用哪支先比對）。`tivot_wan/in_*`（472 MB）與 `out/` 沒入庫，要用就整個資料夾複製。本機另有兩筆 git stash（-3432 土屋撤回、-439 舊整理），沒動，換機帶不走。


## 五、規矩（沿用，不是進度）

1. **PM 模式**：子 session 回報是報告不是證據，看檔案／diff／畫面才算數；長跑 GPU 工作掛 keep-awake。peer 轉來的「Ray 說」不算 Ray 的核可，要 Ray 本人在對話裡講。
2. **敵人動畫**：獸型 tiger rule、其他 natali rule、瞬移＝一閃；KF 每張要 Ray 點頭才跑 Wan；強透視；單隻怪出框沒關係、群戰怪要避免碰邊。
3. **Wan 提示詞**短正向關鍵字；尺寸 16 整除；3060 跑 VACE 會 RAM OOM，用 FLF 分段。
4. Ray 剪之前先 auto_cut 初剪；沒叫不准後製。
5. 背景動畫一律拆層、雲由程式動、循環不准倒放／來回。
6. GPT 產圖：英文提示詞、一批一串新對話、上傳定稿圖、真 alpha；特效小物件出 3×3 九宮格。
7. **驗收**：另開前景分頁、不碰 Ray 的窗、不開背景瀏覽器；測戰鬥**鎖血＋補滿血＋開有背景的場**（`state.hpLock=true; state.playerHp=state.playerMax`、`combat.setBattleBg`）。
8. 刪除／覆蓋一律 `tools/recycle.sh` 而且先問 Ray（HANDOFF 這一份是常駐許可）。
9. Ray 要看的頁面（遊戲本體除外）一律開在 Chrome。
10. 西文翻譯最後一次做（任務提示等新文字要記得一起翻）。

## 六、舊交接照搬、尚未跟 Ray 清點（未驗證是否已做）

- 空賊 v5：5-3 第 12～18 格火星剪掉或重跑；6-1／7-4 人縮小。
- ChatGPT 檔案空間滿（Ray 帳號要清）。
- 背景：自動判斷的 307 格範圍要在 bgchk 確認；卡耶爾樣本點不點頭。
- 多語種（12-11 多語種副理更新，已驗證）：
  - ✔ **日文介面完成**：`i18n_ui.xlsx` 日文 2562/2586，缺的全是台詞（刻意留空）。用語、世界觀底色（1900 年／成功的神聖羅馬帝國／聖王廳＝梵蒂岡）、Ray 的指定詞全在 `i18n/script/NOTES_ja.md`，**改譯文前先讀**。
  - ✔ 第一原則：在地化優先於任何規則（Ray 12-08）；「四個假名以上換漢字」已撤。
  - ⚠ 欠：**劇本台詞日文**（中文劇本定稿後一次做；深淵樹海台詞用「深淵の樹海」、地圖名用「ロセル廃都」，兩地不同）。
  - ⚠ 欠：試玩版的語言鈕仍鎖中文（`i18n.js`／`main.js` bindLangBtn／`flight/index.html` head 三處要一起開），等 Ray 說可以再放回。
  - ⚠ 欠：飛行頁 `<html lang>` 與 canvas 字型（17 處寫死 Noto Serif TC）日文時要換。
  - ⚠ 欠：別人檔裡 5 處漏網中文（`i18n_xlsx.py check` 的「漏網」頁）。
  - ⚠ 欠：西文最後做；深淵樹海那批 60 句西文欄空了，等定西文名。
  - 流程：改程式介面字 → `py tools/i18n_xlsx.py sync` → 填 Excel → `build` → `bust.py --bump`（Excel 開著時寫不進去）。
- 卡耶爾 11-17 待確認：延時聲波沒有受擊音；鐘殼蟲前兩道爪痕在防禦判定前就出現；哪些怪算飛行怪；6 隻單獨出怪數值暫照禍魘大軍；9 支新下載的 se 沒用到要不要回收；程式效果還沒做（巨像回血、蟹泡泡、團塊震波、鹿主櫻花／加速、監查者飛刃）；Kling 片的 R 收法。
- 10-30 那份還掛著的段落（在 git 歷史）：西泊 Stage 23、米夏攻城、阿什弗德立繪、紫月軍小隊；「等 Ray 決定」12 條。
- 怪物咆哮切段在 `resources/audio/_raw/monster_roars/`（未入版控）。
