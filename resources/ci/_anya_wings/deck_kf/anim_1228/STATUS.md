# 甲板戰（安雅 vs 索菈娜）現行版 —— 2026-12-29 A.L.「先這版吧」

**`video/deck_onetake_v13_cut.mp4`**：960×960、24fps、237 格＝9.875 秒（A.L. 剪；取格表 `deck_onetake_v13_cut.export.json`）。
⚠ 還沒交進遊戲（`resources/ci/video/` 沒放、沒寫 TO_CODE），等 A.L. 說交件。

全長原料 `ci/k01-k06_onetake_v13`（364 格，只在本機 ComfyUI 的 out/ci）的組成：

| 格 | 來源 |
|---|---|
| 0～118 | `kling45_k01-k06_onetake_v5` |
| 119～203 | `video/wan_eye_v1.mp4`（本機 Wan，`tools/anim/deck_eye.sh`，SEED=451、KFS=60:119 格；站定、只眨眼轉眼珠） |
| 204～290 | v5 的 205～291 |
| 291～363 | `video/hw_blastroll_v1.mp4`（HappyWan 18 點，`hw_ref/prompt_hw10_292blast.md`；擊飛、砸甲板、滾遠一支做完） |

退過不用的：五張／四張 KF 滾摔（k06_roll5／roll4）、掛繩梯網（hw_net／hw_netfall）、單獨彈跳（hw_bounce）、
295 格接滾地（hw_295roll：人先飛遠又從近景掉下來）。
教訓：擊飛到落地要從「擊飛那一格」開始一支做完，提示詞寫明她只往遠處去、畫面上只會越來越小。
