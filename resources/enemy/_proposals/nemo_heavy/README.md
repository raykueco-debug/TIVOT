# 重裝尼莫 攻擊關鍵格（12-23 收工狀態，換機器從這裡接）

- ✔ 步槍側閃腰射：進版（-3950，`man_nemo_heavy_rifle_v1`，D；M 借同一支）。原片 `hw_rifle_2.mp4`（73 格），A.L. 剪好的 26 格在 `tools/anim/nemo_heavy/rifle_cut/`；`rifle_noflash.py` 去掉片子自帶的火光。
  - 欠：回待機段 R（起＝剪好的最後一格 frame_25，迄＝待機 `idle_ref_frame_00.webp`），打算本機 Wan。
  - 沒驗：槍火縮小（k 2.6→1.7）後的樣子。
- ⚠ 機槍掃射（A）：**尾格 `mg_g3b.png`（去背 `mg_alpha.png`、藍底 `hw_mg_end.png`）A.L. 退了**（「尾F不行」，還沒說哪裡不行）；其他候選 `mg_g1a`／`mg_g1b`／`mg_g2b`。happy wan 沒送，剩 241 點。要重出尾格先問 A.L. 哪裡不對。
- **12-24 改版（A.L.）**：A 改成四格 ① 收步槍（同一格就舉機槍）② 架槍 ③ 掃起 ④ 掃終，參考圖是低持、斜朝鏡頭的重機槍姿勢。GPT 出的四格在 `mg2/`（kf1_v2／kf2_v2／kf3_v1／kf4_v3，正方 1254、藍底），審閱頁 `mg2/index.html`。**等 A.L. 確認才跑 Wan。** 第四格一定要拿第三格當底圖、明寫「不准鏡像」，同串改兩次都翻面。
- A.L. 的要求：機槍右手握尾端握把、左手（同時握著步槍）在下面撐著架槍，步槍豎起交叉；小身板單手撐重機槍的迫力、動感；槍口不要朝下；不要火光與彈殼（程式加）；外套是短版；槍棺尺寸照立繪（長約身高六成）。
- happy wan 做法：首尾格墊藍底 (0,70,255)、1536x2048，頭寬對齊待機；`tools/anim/nemo_heavy/heavy_hw.py` 去底，`NH_OFF=108.5,181.3 py tools/anim/deliver_nemo_heavy.py <夾> <名>` 交件。尾格一定要給，只給首格會退回一般舉槍瞄準。

## 12-25 收尾（A.L.：「A的掃射每0.5秒打掉一格」「踏步散彈一次清盤、槍火覆蓋演出窗、短暫致盲」「da讓WAN出R 不要倒放 自己剪一版接上」）— ver 3959
- **M＝`man_nemo_heavy_sg_v1`**（HappyWan `nemo_heavy_hw_sg_ISAB_2_cut_3`，21 格，轉身踏腳逐格往左位移最多 90px）。第 18 格 `gunBlast`：散彈 46 道彈跡噴出＋白光致盲 0.26 秒再淡出＋`wipe` 清盤。致盲蓋住回待機，所以 M 不接 R。
- **A＝`man_nemo_heavy_mg_v4`**＝mg_v3（38）＋Wan R（14）＝52 格；計傷改 `atkSweep:{every:500}`（script/enemies.js）：每 0.5 秒碎一格最大數字、每格扣一次 A 傷害，碎完換盤。adWipeSkip 讓 A 不先清盤。
- **D＝`man_nemo_heavy_rifle_v2`**＝rifle_v1（26）＋Wan R（15）＝41 格。
- R 的作法：`tools/anim/nemo_heavy/heavy_r.py kf <片名> tivot_wan/in_nemo/r` 把片尾與待機第 0 格放進同一生成空間（綠幕、TIVOT_FIT=1）→ `tivot_wan/nemo_r_run.sh`（33 格）→ `heavy_r.py back`（隔一抽一、1,1,2,1 停格，站定後跳到最後一格；RSTOP rifle 22／mg 20）。片尾與待機第 0 格框差 ≤3px。
- nemo_heavy 關掉繼承來的 `admCycle`／`mWipe`（A/D/M 各對各的觸發，M 清盤改由 gunBlast 做）。
- 待 A.L. 看：三支的實際手感；R 是我自己剪的。`mg_v1`／`mg_v2`／`mg_v3`／`rifle_v1` 已不用，要不要回收等 A.L.。
