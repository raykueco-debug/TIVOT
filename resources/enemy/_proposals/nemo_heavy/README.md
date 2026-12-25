# 重裝尼莫 攻擊關鍵格（12-23 收工狀態，換機器從這裡接）

- ✔ 步槍側閃腰射：進版（-3950，`man_nemo_heavy_rifle_v1`，D；M 借同一支）。原片 `hw_rifle_2.mp4`（73 格），A.L. 剪好的 26 格在 `tools/anim/nemo_heavy/rifle_cut/`；`rifle_noflash.py` 去掉片子自帶的火光。
  - 欠：回待機段 R（起＝剪好的最後一格 frame_25，迄＝待機 `idle_ref_frame_00.webp`），打算本機 Wan。
  - 沒驗：槍火縮小（k 2.6→1.7）後的樣子。
- ⚠ 機槍掃射（A）：**尾格 `mg_g3b.png`（去背 `mg_alpha.png`、藍底 `hw_mg_end.png`）A.L. 退了**（「尾F不行」，還沒說哪裡不行）；其他候選 `mg_g1a`／`mg_g1b`／`mg_g2b`。happy wan 沒送，剩 241 點。要重出尾格先問 A.L. 哪裡不對。
- **12-24 改版（A.L.）**：A 改成四格 ① 收步槍（同一格就舉機槍）② 架槍 ③ 掃起 ④ 掃終，參考圖是低持、斜朝鏡頭的重機槍姿勢。GPT 出的四格在 `mg2/`（kf1_v2／kf2_v2／kf3_v1／kf4_v3，正方 1254、藍底），審閱頁 `mg2/index.html`。**等 A.L. 確認才跑 Wan。** 第四格一定要拿第三格當底圖、明寫「不准鏡像」，同串改兩次都翻面。
- A.L. 的要求：機槍右手握尾端握把、左手（同時握著步槍）在下面撐著架槍，步槍豎起交叉；小身板單手撐重機槍的迫力、動感；槍口不要朝下；不要火光與彈殼（程式加）；外套是短版；槍棺尺寸照立繪（長約身高六成）。
- ⛔ 12-25 起禁用藍底（A.L.：用藍底會讓槍棺變色）。happy wan 一律墊純綠 (0,255,0)。舊做法（作廢）：首尾格墊藍底 (0,70,255)、1536x2048，頭寬對齊待機；`tools/anim/nemo_heavy/heavy_hw.py` 去底，`NH_OFF=108.5,181.3 py tools/anim/deliver_nemo_heavy.py <夾> <名>` 交件。尾格一定要給，只給首格會退回一般舉槍瞄準。

## 12-25 收尾（A.L.：「A的掃射每0.5秒打掉一格」「踏步散彈一次清盤、槍火覆蓋演出窗、短暫致盲」「da讓WAN出R 不要倒放 自己剪一版接上」）— ver 3959
- **M＝`man_nemo_heavy_sg_v1`**（HappyWan `nemo_heavy_hw_sg_ISAB_2_cut_3`，21 格，轉身踏腳逐格往左位移最多 90px）。第 18 格 `gunBlast`：散彈 46 道彈跡噴出＋白光致盲 0.26 秒再淡出＋`wipe` 清盤。致盲蓋住回待機，所以 M 不接 R。
- **A＝`man_nemo_heavy_mg_v4`**＝mg_v3（38）＋Wan R（14）＝52 格；計傷改 `atkSweep:{every:500}`（script/enemies.js）：每 0.5 秒碎一格最大數字、每格扣一次 A 傷害，碎完換盤。adWipeSkip 讓 A 不先清盤。
- **D＝`man_nemo_heavy_rifle_v2`**＝rifle_v1（26）＋Wan R（15）＝41 格。
- R 的作法：`tools/anim/nemo_heavy/heavy_r.py kf <片名> tivot_wan/in_nemo/r` 把片尾與待機第 0 格放進同一生成空間（綠幕、TIVOT_FIT=1）→ `tivot_wan/nemo_r_run.sh`（33 格）→ `heavy_r.py back`（隔一抽一、1,1,2,1 停格，站定後跳到最後一格；RSTOP rifle 22／mg 20）。片尾與待機第 0 格框差 ≤3px。
- nemo_heavy 關掉繼承來的 `admCycle`／`mWipe`（A/D/M 各對各的觸發，M 清盤改由 gunBlast 做）。
- 待 A.L. 看：三支的實際手感；R 是我自己剪的。`mg_v1`／`mg_v2`／`mg_v3`／`rifle_v1` 已不用，要不要回收等 A.L.。

## 12-25 夜：槍火、閃避／格擋 KF、D 的 R 重做
- M 致盲：GPT 槍火九宮格 `gunfire/nemo_gunfire_9grid_v1.png`（對話 https://chatgpt.com/c/6b2de51c-9d6c-83ec-9db7-eab54264bea8），A.L. 挑 2、9 → `resources/enemy/fx/nemo_gunfire_{2,9}.webp`；程式加滿畫面彈孔。v3964 已推（938e74730）。
- A 掃射：掃射中 D／M 不再先清盤，打到清盤才停（v3964）。
- 新 KF（對話 https://chatgpt.com/c/6b2de5ce-df14-83ee-9813-9d4686f1547d）：`kf_dodge/nemo_kf_dodgeL_v1`、`nemo_kf_dodgeR_v2`（v1 被 GPT 鏡像、槍換手，退）、`nemo_kf_block_v2`（v1 槍棺畫成六角棺材形＋貼頂，退）。待 A.L. 確認才跑 Wan。
- D 的 R：Wan R2（種子 12531）／R3（12532）機槍都在中段消失 → 出中段 KF `kf_dodge/nemo_kf_rifleR_mid_v1.png`（對話 https://chatgpt.com/c/6b2de818-c430-83ec-90fb-3183321de193），擬分兩段 FLF：片尾→中段→待機。待 A.L. 確認。
- 12-25 晚 A.L.：「槍火各一F就好 直接消失」→ v3967 已推（01d396e1d）。「片尾→機槍放到腰間 槍畫錯」→ 中段 v2 `kf_dodge/nemo_kf_rifleR_mid_v2.png`（只傳待機定稿，對話 https://chatgpt.com/c/6b2de9a8-e67c-83ee-abb7-e9eaf72aabb0）。「左右閃可以 生GPT中間模糊帧」→ `nemo_kf_dodgeL_mid_v1`（https://chatgpt.com/c/6b2de9ac-685c-83ee-aa3f-db3c82ebc447）、`nemo_kf_dodgeR_mid_v1`（https://chatgpt.com/c/6b2de9af-1cf8-83ec-bb7f-f20bf7a237a4）。「槍棺防禦是抓著鐵鍊甩前像反手盾」→ `nemo_kf_block_v3`（https://chatgpt.com/c/6b2de9b0-2c34-83ec-b2b0-af53167edcd8）。四張待 A.L. 確認。
- A.L.「模糊帧不夠糊 要像瞬移那樣的殘影 參考索菈娜閃身」→ 同串上傳 `sorana_guard_dodgeL_v4/frame_00`（存成 `kf_dodge/ref_sorana_dodge_blur.png`）當糊法參考 → `nemo_kf_dodgeL_mid_v3`／`nemo_kf_dodgeR_mid_v3`（v2a 縮太小、v2b／R v2 殘影貼邊，退）。「槍棺盾是斜擋 不用畫出抓鐵鍊的手 像鋼彈盾格」→ `nemo_kf_block_v4`。待 A.L. 確認。
- A.L.「防禦的槍棺大一點」→ `nemo_kf_block_v6`（v5 的細長比例放大約 25%）。資源頁 `tools/enemy_review/nemo_heavy.html` 新建。
- A.L.「nemo_kf_block_v4 棺再長一點」→ 上傳 v4 只改長度 → `nemo_kf_block_v7`。A.L.「DR先跑吧」→ `nemo_r4_run.sh`（end→mid v2→idle，兩段 33 格），排在左右閃之後。
- A.L.「太細」（v7）→ 同串要 v4 寬厚＋v7 長度 → `nemo_kf_block_v8a`／`v8b`。左右閃 Wan 四段完成（碰邊 0），開 animechk。
- A.L. 選 v8b 但「槍棺彎了」→ `nemo_kf_block_v9`（拉直）。對照圖從此每格印版號。
- A.L.「送 Wan」（格擋 v9）→ `nemo_block_run.sh`：待機→格擋（25 格）＋格擋→待機（25 格），正方 832，排在 D 的 R 之後。
