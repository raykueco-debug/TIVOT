# 重裝尼莫 攻擊關鍵格（12-23 收工狀態，換機器從這裡接）

- ✔ 步槍側閃腰射：進版（-3950，`man_nemo_heavy_rifle_v1`，D；M 借同一支）。原片 `hw_rifle_2.mp4`（73 格），A.L. 剪好的 26 格在 `tools/anim/nemo_heavy/rifle_cut/`；`rifle_noflash.py` 去掉片子自帶的火光。
  - 欠：回待機段 R（起＝剪好的最後一格 frame_25，迄＝待機 `idle_ref_frame_00.webp`），打算本機 Wan。
  - 沒驗：槍火縮小（k 2.6→1.7）後的樣子。
- ⚠ 機槍掃射（A）：**尾格 `mg_g3b.png`（去背 `mg_alpha.png`、藍底 `hw_mg_end.png`）A.L. 退了**（「尾F不行」，還沒說哪裡不行）；其他候選 `mg_g1a`／`mg_g1b`／`mg_g2b`。happy wan 沒送，剩 241 點。要重出尾格先問 A.L. 哪裡不對。
- A.L. 的要求：機槍右手握尾端握把、左手（同時握著步槍）在下面撐著架槍，步槍豎起交叉；小身板單手撐重機槍的迫力、動感；槍口不要朝下；不要火光與彈殼（程式加）；外套是短版；槍棺尺寸照立繪（長約身高六成）。
- happy wan 做法：首尾格墊藍底 (0,70,255)、1536x2048，頭寬對齊待機；`tools/anim/nemo_heavy/heavy_hw.py` 去底，`NH_OFF=108.5,181.3 py tools/anim/deliver_nemo_heavy.py <夾> <名>` 交件。尾格一定要給，只給首格會退回一般舉槍瞄準。
