# 給程式 session：敵人「攻擊／延時」動畫（動畫 session 2026-11-05 起）

> 動畫 session 不碰程式（憲法鐵律 11），要接的寫在這裡。接完請在 HANDOFF 註記。
> 來源：Ray 的 `敵人一覽_非空戰_動畫編排.xlsx`（待機 loop／攻擊動畫／延時點錯動畫三欄）。

## ⚠ 11-22 待程式接：伊甸古墓 9 隻攻擊（敵人線 3060）

Ray：「交件 並將交件的頭尾去掉倒放成 r」。每一支＝**Ray 剪的 A→B ＋ R：原片全格倒放、去頭尾、抽半（倒放類）**——⚠ 11-22 Ray 定用 **`_atk_v3`**（v1＝剪片倒放、v2＝全格不抽，留作紀錄，不要接），首尾相接成一支，24fps、loop:false，從中立起手回到中立。
攻擊、延時、點錯先共用這一支（`ENEMY_ATK`／`ENEMY_DELAY`／`ENEMY_MISS` 都指它）。鑰匙＝立繪檔名，立繪不換（`resources/enemy/mon_<名>.webp`）。

| 怪 | 鑰匙 | 資料夾 | 格／秒 | 打到 | R 從第幾格起 |
|---|---|---|---|---|---|
| 拱門守衛（拱門陰影鑽出怪物、巨爪撲鏡頭；11-22 晚改 v4） | `mon_arch_warden` | `mon_arch_warden_atk_v4/` | 25／1.04 | 5 | 6 |
| 燭台魔（斜劈爪擊） | `mon_candelabra_fiend` | `mon_candelabra_fiend_atk_v3/` | 24／1.00 | 4 | 5 |
| 墓穴蜈蚣（大顎下擊） | `mon_crypt_centipede` | `mon_crypt_centipede_atk_v3/` | 30／1.25 | 9 | 10 |
| 裹屍寡婦（雙爪前抓） | `mon_shroud_widow` | `mon_shroud_widow_atk_v3/` | 22／0.92 | 4 | 5 |
| 碑背爬行者（骷髏顎撲咬） | `mon_slab_creeper` | `mon_slab_creeper_atk_v3/` | 28／1.17 | 3 | 4 |
| 墓熊（撲擊） | `mon_tomb_bear` | `mon_tomb_bear_atk_v3/` | 30／1.25 | 5 | 6 |
| 骷髏塚（傾倒骨手抓） | `mon_skull_cairn` | `mon_skull_cairn_atk_v3/` | 20／0.83 | 5 | 6 |
| ⚠ 雙頭骨犬（雙頭撲咬） | `mon_twin_skull_hound` | `mon_twin_skull_hound_atk_v3/` | 30／1.25 | **6** | 6 |
| 聖匣之手（往前倒、爪觸地）（11-22 晚補） | `mon_reliquary_hand` | `mon_reliquary_hand_atk_v1/` | 41／1.71 | 16 | 17 |
| 墓香爐（強透視甩香爐砸鏡頭）（11-22 晚補） | `mon_grave_censer` | `mon_grave_censer_atk_v1/` | 15／0.63 | 4 | 5 |
| 鎖鏈吊屍（11-23 補，Ray 的剪格紀錄） | `mon_chain_hanged` | `mon_chain_hanged_atk_v1/` | 44／1.83 | 19 | 20 |
| 地穴獵犬（11-23 補，Ray 的剪格紀錄） | `mon_crypt_hound` | `mon_crypt_hound_atk_v1/` | 48／2.00 | 23 | 24 |
| 石棺爬行者（11-23，R 倒放留 1/3） | `mon_sarcoph_crawler` | `mon_sarcoph_crawler_atk_v1/` | 23／0.96 | 6 | 7 |
| 跪拜懺悔者（11-23，R 倒放留 1/3） | `mon_kneeling_penitent` | `mon_kneeling_penitent_atk_v1/` | 29／1.21 | 12 | 13 |
| 蒼白唱詩者（11-23，R 倒放留 1/3；特規 choirChant） | `mon_choir_pale` | `mon_choir_pale_atk_v1/` | 36／1.50 | 19 | 22 |
| 鐵處女（11-23，R 倒放留 1/3；特規 bloodVeil） | `mon_iron_maiden` | `mon_iron_maiden_atk_v1/` | 25／1.04 | 8 | 9 |
| 唱詩管風琴（11-23，強透視 B；R 倒放留 1/3；near 1.45 以腳底為軸 nearOrigin 50% 98%） | `mon_choir_organ` | `mon_choir_organ_atk_v1/` | （見 anim.json） | 6 | 7 |
| 蒼白牡鹿（11-23，頭頂撞 B 第二版；R 倒放留 1/3） | `mon_pallid_stag` | `mon_pallid_stag_atk_v1/` | （見 anim.json） | 4 | 5 |
| 鑄鐘者（11-23，頭頂撞 B 第二版；R 倒放留 1/3） | `mon_bellfounder` | `mon_bellfounder_atk_v1/` | （見 anim.json） | 7 | 8 |
- ✅ 11-23（ver -2939）Ray：「A 交件 R 抽 2/3 幀倒放」→ 這四支的 R＝原片倒放、去頭尾、**只留 1/3**。
- ✅ 蒼白唱詩者 `fx choirChant`：打到那一格從嘴放音波，盤面**數字**很快淡出、慢慢淡回（3.6 秒，只動數字）。Ray：「音波攻擊 數字淡出後慢慢淡入」。
- ✅ 鐵處女 `fx bloodVeil`（-2940 改用 GPT 16 格血跡：血濺＋流痕；-2941 往下流時拉長變形）：血濺蓋在敵窗（攻擊圈之上），慢慢往下滑、血滴拉長，**換盤才解除**。Ray：「程式血濺敵窗遮住攻擊圈 慢慢滑下 清盤解除」。
- ✅ 拱門守衛待機換 `mon_arch_warden_idle_v3/`（Ray 剪的 tomb_mon_arch_warden_idle_cut，33 格 24fps；舊 v2 出框）。

- ✅ 已接（敵人副理 ver -2909～-2914）：ADM 三表都指 `_atk_v3`；雙頭骨犬受擊＝咬擊（卡上 hitFx 三格都 bite）、`near:1.45, nearIn:120, nearHold:220, nearOut:120, nearSteps:2`（Ray：「位移少幀」；-2915「看不出來」→ 加大、停久一點）；石板匍匐者同一組撲近（-2916）。
- 打到＝A→B 最後一格（撲到最近／劈到底），**雙頭骨犬例外**：Ray「r 時第一格才出咬擊判定」⇒ 打到＝第 6 格（R 的第一格）。
- 骷髏塚：Ray「r 時把周圍掉落的頭骨摳掉」—— R 段（第 6–9 格）脫離主體的碎塊已摳掉；第 5 格（打到）飛散的頭骨是攻擊演出，留著。
- ✅ 已接（ver -2925）**骷髏塚攻擊扣破防值**：Ray「攻擊會減 15% 破防值 HP 也會扣」→ ENEMY_ATK 第 5 格 `fx type:'drainBR', pct:15`（滿表的 15%，走 combat 的 setEnergy；HP 照一般攻擊扣）。
- ✅ 已接（ver -2917，敵人副理：`fx type:'bones'`、ENEMY_ATK 第 5 格 12 顆）**骷髏塚的攻擊特效（Ray 11-22：「攻擊時是散骨高速飛向 VIEWER」）**：打到那一格（第 5 格）起，程式從骷髏塚身上噴出**散骨，高速朝鏡頭飛來**（由小變大、帶旋轉、越過鏡頭消失）。
  素材＝`resources/enemy/fx/skull_cairn_bones/bone_00～16.webp`（17 個：頭骨 8、下顎、腿骨 2、肋骨 1＋1 對、脊椎、骨盆、指骨、碎頭骨；GPT 同畫風、真 alpha、無動態模糊——速度感請程式加）。整張表 `skull_cairn_bones16.webp` 只是原檔。
- 碰邊：Ray 在 animechk 剪過，照交（Ray 11-22：「出框沒關係 不是群戰怪」）。
- 拱門守衛 v4（剪片從原片第 9 格起）、墓香爐的剪片從原片第 27 格起（不是中立）；交件時用原片第 0 格（中立）當對齊基準，所以 box 與立繪對得上，但**第 0 格不是中立姿勢**，從待機切進來會跳一下，切換點請蓋在受擊特效下。
- ✅ 墓香爐受擊（ver -2931）：卡上 hitFx 三格＝`censer`＝透明衝擊（roarBlast）＋香爐煙停在攻擊圈之上約 5 秒（只擋視線、點擊穿過）；受擊音＝鈍器 em_smack（-2932）。Ray：「香爐受擊畫面用透明氣圈 然後畫面有煙霧殘留 會遮攻擊圈」。

- ✅ 已接（ver -2919）**裹屍寡婦的攻擊＝袖口射布**（Ray 11-22：「攻擊效果是從袖子射出兩束布」「裹布髒一點」）：ENEMY_ATK 第 4 格 `fx type:'shroudShot'`，左右袖口各接出一道連續的裹屍布流（像雷射：袖口端一直接著、布面往鏡頭流、約 0.5 秒後收細消失，-2921）。素材 `resources/enemy/fx/shroud_strip.webp`（GPT 髒版、平塗污漬、真 alpha）。
- ✅ 已接（ver -2922～-2924）**DA＝一般攻擊（射布）、M＝射布＋纏布**（Ray：「da 是一般攻擊 m 會附加纏布效果」）。纏布＝一條繃緊的布貫穿整個數字盤（兩端裁在盤緣、落下回彈繃緊；Ray：「頭尾貫穿數字盤 要有綁的緊繃感」），遮數字、點擊穿得過、換盤清掉、會疊。素材 `resources/enemy/fx/shroud_bind/bind_00～08.webp`（GPT 九宮格，隨機挑）。布流兩端羽化（-2922）。

### ⚠⚠ 螺旋紗 `mon_spiral_veil`：特規（Ray 11-22）

`mon_spiral_veil_atk_v1/`（14 格／0.58 秒，loop:false），**只有 A→B，沒有 BA、沒有 R**：
1. 攻擊時播這一支，**播完停在最後一格、維持這個姿態**（不回待機）。
2. **不出攻擊圈**（這一下本身不是可防禦的攻擊）。
3. 之後玩家**延時或點錯** ⇒ 牠**化成血霧自爆**：玩家**破防值歸零**、**怪死亡**、**戰鬥結束**。
4. 炸的時候做一個**破防圈碎裂**的效果。血霧與碎裂都請程式做（沒有美術素材；要圖再跟 Ray 說）。
- ⚠ 沒寫的地方（停在那個姿態之後多久沒失誤會怎樣、會不會再攻擊）Ray 還沒講，請問 Ray。

### 廢棄（要重做，Ray 11-22）

墓犬（沒有對 viewer 前撲咬下）、吊鍊屍（尺寸縮小了）、聖匣之手、墓香爐（沒有對 viewer 的攻擊性）、抬棺列（往後跳了）—— 這 5 隻目前**沒有**攻擊動畫。

## ⚠ 11-22 預告（還沒交件）：伊甸古墓詩班兩隻的攻擊要由程式加「音波」特效

- `choir_organ` 唱詩管風琴、`choir_pale` 蒼白詩班的攻擊＝**詠唱**（Ray 11-22）。關鍵格的音波環 Ray 叫拿掉（「後期用程式加」），所以動畫只有張口詠唱的身體動作。
- 程式端：攻擊段播放期間，從嘴部向外擴散的同心音波環（往鏡頭方向放大、淡出），打到那一格的時間點等交件時一起給。
- 交件（Ray 剪完）時這一段會補上動檔名與打到格。

## ⚠ 11-21 待程式接：賞金獵人 `guild_hunter`（帝都公會特殊戰）新立繪＋開槍（敵人線 3060）

Ray：中立「要已經掏槍」「槍要已經指著 viewer」；B「只要開槍就好 槍口微仰」；「F 越少越好」「不用跑 R」；剪片 `hunter_fire_A_AB_cut`「用這個當 ADM」。

| 動作 | 表 | 鑰匙（立繪檔名） | 資料夾 | 格／秒 | 打到 |
|---|---|---|---|---|---|
| 開槍（A／D／M 共用同一支） | ENEMY_ATK、ENEMY_DELAY、ENEMY_MISS 都指這一支 | `npc_guildhunter_neutral` | `npc_guildhunter_neutral_atk_v1/` | 10／0.42 | 1 |

- ⚠⚠ **換立繪**：`ASSETS.enemy_guild_hunter` 改指 **`resources/enemy/npc_guildhunter_neutral.webp`**（1024×1536，GPT 真 alpha，左輪已瞄準鏡頭，本機縮排補白）。
  `resources/si/npc/npc_guildhunter_si*.webp` 是劇情立繪，**不動**。
- 片子本身就是一個完整來回：第 0 格瞄準 → 第 1 格開槍（後座開始）→ 第 3～5 格槍口仰到最高 → 第 8～9 格回到瞄準。所以**不用接 R**，播完切回待機（靜態立繪）。
- 打到＝第 1 格（槍口剛被後座頂起那一瞬）。**槍口火光／煙／子彈請程式做**（片子裡刻意沒畫），位置在槍口（第 1 格大約在畫面左上、主體外框 x≈0～15%、y≈15～25%）。受擊特效建議用槍擊那一套（彈孔／子彈），音效用左輪槍聲。
- 碰邊：原片第 9–11 格槍口碰生成畫布上緣，Ray 剪過照交。
- ⚠ **E 倒地（11-21 補交，Ray：「E也要跑」→ 選「單膝跪地」，剪片 `hunter_down_A_AB_cut`）**：`resources/enemy/anim/npc_guildhunter_neutral_down_v1/`（9 格 24fps，loop:false，停在最後一格＝單膝跪地、槍撐地）。
  程式端目前**沒有倒地表**（ENEMY_IDLE／ATK／MISS／DELAY／DODGE／ENTER 都不是）——請新開一個（例如 `ENEMY_DOWN`，鑰匙＝立繪檔名），擊敗時播一次、**停在最後一格**接結算，不切回待機。只跑了 A→B，沒有 R。
- ✅ 待機（11-21 補交，Ray 剪的 `hunter_hunter_A_idle_cut`）：待機表加 `npc_guildhunter_neutral: 'resources/enemy/anim/npc_guildhunter_neutral_idle_v1/'`（13 格 24fps，loop:true）。數值、名字都沒動。

## ⚠ 11-20 待程式接：地下聖徒 `faceless`（夢境戰 cap_dream）新立繪＋A／M／D（敵人線 3060）

Ray 改設定（「改畫成巨型聖徒 身上有被掙脫的宗教風枷具 頭是鐵面具 鐵處女那種感覺 頸部粗狀」「聖徒一類原則上都是白膚 無五官的類人怪物」），
KF Ray：「都過」；剪片 Ray 給的 6 支 `faceless_{atk,miss,delay}_{A_AB,B_BA}_cut`。AB＋BA 同一生成空間首尾相接、**接點只留一張**，24fps、loop:false，從中立起手回到中立。

| 動作 | 表 | 鑰匙（立繪檔名） | 資料夾 | 格／秒 | 打到 |
|---|---|---|---|---|---|
| A 爪撲（右爪斜劈到底） | ENEMY_ATK | `saint_ug_giant` | `saint_ug_giant_atk_v1/` | 17／0.71 | 7 |
| M 上勾拳 | ENEMY_MISS | `saint_ug_giant` | `saint_ug_giant_miss_v1/` | 14／0.58 | 5 |
| D 直拳（朝鏡頭） | ENEMY_DELAY | `saint_ug_giant` | `saint_ug_giant_delay_v1/` | 13／0.54 | 4 |

- ⚠⚠ **換立繪**：`ASSETS.enemy_faceless` 改指 **`resources/enemy/saint_ug_giant.webp`**（1024×1536，GPT 真 alpha，本機縮排補白）。
  舊的 `saint_ug_ci.jpg` 是 CI 構圖（沒有 alpha），**亂入者 `intruderEnemy` 也指它** —— 亂入者要不要跟著換請問 Ray，這一條只換 `faceless`。
- 打到＝AB 段最後一格（爪劈到底／拳到頂／拳到鏡頭前）。受擊特效建議：A＝斜劈爪痕（左上→右下）、M／D＝拳擊，音效未定（請照現有拳擊／爪擊那一套，或等 Ray）。
- R 沒另做：BA 段就是收回（收回中立）。
- ✅ 待機（11-20 補交，Ray 剪的 `faceless_idle2_cut`：重呼吸＋雙手反覆握拳鬆開）：待機表加 `saint_ug_giant: 'resources/enemy/anim/saint_ug_giant_idle_v1/'`（28 格 24fps，loop:true）。第一版 `faceless_idle` Ray 退了（「沒有呼吸感」）。
- 碰邊：爪撲原片 AB 第 24–28、BA 第 15–20 格碰生成畫布左緣，Ray 剪過照交。
- 數值、名字（仍「地下聖徒_A」）都沒動。KF 原圖在 `resources/_originals/enemy/faceless_kf/`，Wan 入料在 `resources/enemy/_neutral_refs/faceless_kf/wan/`。

## ✅ 11-10 KF 第二輪五支（敵人線 4070S；Ray 剪過、車輪戰 8124 注入試跑中）

Ray：「可交件 colossus_A_AB_cut／saint_inspector_A_AB_cut／stag_rot_A_AB_cut／deernightmare_A_AB_cut／bear_nightmare_B_BA_cut，回檔就用同樣剪法」。
另一段（沒剪的那一半）照 Ray 那一段的取格表套用（`tools/anim/deliver_kf2.py`），同一生成空間首尾相接、接點只留一張，從中立起手回到中立。格式＝待機的程式端版（有 `px`），24fps、loop:false。

| 怪（卡） | 表 | 鑰匙（立繪檔名） | 資料夾 | 格／秒 | 打到 |
|---|---|---|---|---|---|
| 崩岩巨像 `canyon_colossus` | ENEMY_ATK（拳砸地） | `mon_canyon_colossus_dark` | `mon_canyon_colossus_dark_atk_v1/` | 36／1.50 | 21 |
| 監查者 `ruins_saint_inspector` | ENEMY_DELAY（翅膀揮動） | `mon_saint_inspector` | `mon_saint_inspector_delay_v1/` | 39／1.62 | 23 |
| 腐鹿骸 `sf_stag_rot` | ENEMY_ATK（角頂） | **`mon_stag_rot_neutral`** | `mon_stag_rot_neutral_atk_v1/` | 30／1.25 | 17 |
| 變異樹靈鹿主 `sf_deer_nightmare` | ENEMY_ATK **與** ENEMY_DELAY 都指這一支（仰天咆哮） | `mon_shinierforest_deernightmare` | `mon_shinierforest_deernightmare_atk_v1/` | 55／2.29 | 32 |
| 熊骸（夢魘）`sv_bear`（＋同圖那張卡） | ENEMY_MISS（爪擊） | `mon_bear_nightmare` | `mon_bear_nightmare_miss_v1/` | 62／2.58 | 37 |

- ⚠⚠ **腐鹿骸換立繪**：動畫是用新的中立站姿生成的 ⇒ `ASSETS.enemy_sf_stag_rot` 改指 **`resources/enemy/mon_stag_rot_neutral.webp`**（1024×1536）。舊待機 `mon_stag_rot_idle_v2` 是舊立繪的，**新立繪目前沒有待機**（鑰匙不同就不會套上去，靜態立繪＋攻擊）。
- 鹿主的程式效果（A＝櫻花飛舞、D＝攻擊頻率 +50% 10 秒）、監查者 D 銅色飛刃見 `_KF_第二輪_1109.md` §二。
- 碰邊：巨像第 17–23、27–28 格（原片）碰生成畫布左緣，監查者翅膀張開左右出框 —— Ray 看過剪過，照交。

## 規格（全部共通）

- 位置：`resources/enemy/anim/<立繪名>_atk_v<N>/`（攻擊）、`<立繪名>_delay_v<N>/`（延時・點錯）。
- 格式**與待機相同**（`frame_00.webp…` ＋ `anim.json`：`canvas`／`box`／`frames`／`fps`／`px`），差別只有：
  - **`loop:false`** —— 播一次。
  - `fps` 照 Ray 在 animechk 剪的（目前 24）。
- Ray 定的規則：**所有攻擊都從待機的中立姿勢起手、最後回到中立姿勢**（「所有攻擊都要回到原本的中立動畫」）。
  ⇒ 程式端：觸發時從待機切進這一支，播完切回待機 loop。
- ⚠ 首尾格不保證與待機第 0 格像素相同（Ray 剪掉頭尾的停頓），切換點建議蓋在既有的命中閃白／受擊特效之下。

## 已交

| 編號 | 敵人 | 用途 | 資料夾 | 格數／fps／秒 | 大小 | box |
|---|---|---|---|---|---|---|
| E007／E008 | 同上 | **攻擊 v5（現行）**（撲出同 v4；收回換成重新生成的 biteBA2_cut_2） | `mon_natalia_atk_v5/` | 48／24／2.0 秒，loop:false | 2.2 MB | `[-33,-53,1068,1572]` |
| E007／E008 | 同上 | ~~攻擊 v4~~ ⚠ **已被 v5 取代**（同 v3，撲出段多最後一格咬到底的原片 #48） | `mon_natalia_atk_v4/` | 48／24／2.0 秒，loop:false | 2.2 MB | `[-33,-42,1091,1565]` |
| E007／E008 | 同上 | ~~攻擊 v3~~ ⚠ **已被 v4 取代**（縮身蓄力 → 彈射撲向鏡頭張嘴咬 → 回彈落回中立站姿） | `mon_natalia_atk_v3/` | 47／24／1.96 秒，loop:false | 2.1 MB | `[-33,-42,1091,1565]` |
| E007／E008 | 禍魘娜塔莉 `nightmare_natalia`／逝去的守護者 `dm_lost_guardian` | **延時・點錯**（撲向鏡頭一爪劈下 → 殭屍左右晃歸位；Ray 11-05：爪＝延時、撲咬＝攻擊，攻擊另交 `mon_natalia_atk_v3/`） | `mon_natalia_delay_v1/` | 37／24／1.54 秒 | 1.9 MB | `[-33,-19,1091,1536]` |
| E007／E008 | 同上 | **待機（換新）** | `mon_natalia_idle_v3/` | 38／24／1.58 秒，loop | 1.9 MB | `[104,13,820,1502]` |
| E007／E008 | 同上 | ~~攻擊~~ ⚠ **已被 v3 取代**（縮身蓄力 → 彈射撲向鏡頭張嘴咬、雙爪抓來；只有撲出段，停在撲咬姿勢，沒有歸位段） | `mon_natalia_atk_v2/` | 16／24／0.67 秒，loop:false | 0.7 MB | `[-21,4,1041,1511]`（左右略超出畫布） |

- E007 攻擊 **v5**（現行）：撲出 `mon_natalia_neutral_biteAB2_cut_3`（17 格）＋ 收回 `mon_natalia_B_bite_src_biteBA2_cut_2`（31 格；取格表同 v3/v4 那支，但來源 biteBA2 在 17:07～17:19 重生成過，內容是新的），FIT 0.92。**咬到＝第 16 格**。接縫 16→17 差 12.2（撲出段相鄰格約 32），沒有跳。
- E007 攻擊 v4（已被 v5 取代，收回段誤用舊的 biteBA2_cut、與 v3 相同）：撲出 `mon_natalia_neutral_biteAB2_cut_3`（17 格＝v3 那 16 格＋原片 #48）＋ 收回 `mon_natalia_B_bite_src_biteBA2_cut`（31 格），同一生成空間首尾相接、FIT 0.92（同 v3）。**咬到＝第 16 格**（撲出段最後一格）。
- E007 攻擊 v3（已被 v4 取代）：撲出 `biteAB2_cut`（13 格→16）＋ 收回 `biteBA2_cut`（25 格→31）同一個生成空間首尾相接。⚠ `edge_check`：第 25–30 格（收回段開頭、雙爪張開）碰到生成畫布左右邊緣，爪尖會被切一點點。
- E007 攻擊 v2（已被 v3 取代）：Ray 剪的 `out/export/mon_natalia_neutral_biteAB2_cut`（A 中立 → B 撲咬，原片 49 格取 13 格、部分 ×2 → 16 格），`edge_check` 無碰邊。B 圖 `resources/enemy/_natalia_bite/mon_natalia_B_bite2.png`（GPT）。⚠ 結尾停在撲咬姿勢，與待機第 0 格差很多 —— 切回待機要蓋在受擊特效之下。
| E017 | 魘魔 `np_coralman` | 延時・點錯（單爪大幅斜劈） | `mon_sea_coralman_delay_v1/` | 30／24／1.25 秒 | 2.0 MB | `[-44,-46,1113,1574]`（略超出畫布四邊） |
| E017 | 同上 | **攻擊**（縮身蓄力 → 雙爪張開撲向鏡頭；只有撲出段，停在撲到最近那一格） | `mon_sea_coralman_atk_v1/` | 14／24／0.58 秒，loop:false | 0.5 MB | `[-966,-431,2954,2197]`（撲到最近時雙爪遠超出畫布，大半會被 #top 切掉） |
| E068 | 獨角虎 `mon_shinierforest_tiger` | ~~延時 v2~~ ⚠ **已被 delay_v3 取代**（程式端 ver -2519 組：Ray 剪的 hswipeAB_cut）（右前爪胸前水平橫掃 → 收爪落回低伏） | `mon_shinierforest_tiger_delay_v2/` | 32／24／1.33 秒，loop:false | 0.6 MB | `[-154,-91,1724,1112]` |
| E068 | 獨角虎 `mon_shinierforest_tiger` | ~~延時~~ ⚠ **已被 delay_v2 取代**（右前爪胸前水平橫掃 → 收爪落回低伏；四足爪擊一律橫向） | `mon_shinierforest_tiger_delay_v1/` | 23／24／0.96 秒，loop:false | 0.4 MB | `[38,-91,1455,1108]`（上下超出畫布） |
| E068 | 獨角虎 `mon_shinierforest_tiger` | ~~攻擊~~ ⚠ **已被 v2 取代**（只有撲出段） | `mon_shinierforest_tiger_atk_v1/` | 20／24／0.83 秒，loop:false | 0.3 MB | `[-7,-136,1654,1178]`（四邊略超出畫布） |
| E068 | 獨角虎 `mon_shinierforest_tiger` | ~~攻擊 v3~~ ⚠ **已被 atk_v4 取代**（程式端 ver -2519 組：Ray 指定改用 biteAB）（縮身蓄力 → 撲向鏡頭張嘴咬 → 收勢落回低伏） | `mon_shinierforest_tiger_atk_v3/` | 29／24／1.21 秒，loop:false | 0.5 MB | `[-31,-332,1677,1413]` |
| E068 | 獨角虎 `mon_shinierforest_tiger` | ~~攻擊~~ ⚠ **已被 atk_v3 取代**（縮身蓄力 → 撲向鏡頭張嘴咬 → 收勢落回低伏） | `mon_shinierforest_tiger_atk_v2/` | 41／24／1.71 秒，loop:false | 0.7 MB | `[-13,-332,1664,1413]` |
| E065 | 森林山貓 `mon_shinierforest_lynx` | **延時・點錯**（右前爪胸前水平橫掃過身體 → 收爪落回低伏） | `mon_shinierforest_lynx_delay_v1/` | 32／24／1.33 秒，loop:false | 0.7 MB | `[-249,20,1268,1352]` |
| E065 | 同上 | **攻擊**（縮身蓄力 → 撲向鏡頭雙爪抓來 → 落回低伏） | `mon_shinierforest_lynx_atk_v1/` | 29／24／1.21 秒，loop:false | 0.6 MB | `[-265,-230,1556,1887]` |
| E066 | 淺灘水蛇 `mon_shinierforest_snake` | **攻擊＝延時**（盤身 → 彈出張嘴咬向鏡頭 → 縮回盤姿；表上兩欄都是咬擊，同一支） | `mon_shinierforest_snake_atk_v1/` | 29／24／1.21 秒，loop:false | 0.7 MB | `[-85,9,1105,1526]` |
| E067 | 巨山豬 `mon_shinierforest_hog` | **攻擊＝延時**（低頭蹬地 → 撞向鏡頭 → 退回站姿；表上兩欄都是撞擊，同一支） | `mon_shinierforest_hog_atk_v1/` | 29／24／1.21 秒，loop:false | 0.4 MB | `[64,-103,1422,1197]` |
| 北泊 | 安雅光翼 `mon_np_anyawings`（新敵，卡還沒有） | **待機**（紫焰之翼流動） | `mon_np_anyawings_idle_v1/` | 48／24／2.0 秒，loop | 2.3 MB | `[105,111,1561,990]` |
| 北泊 | 同上 | **大力振翅**（高舉→全力下拍到底→回升展開） | `mon_np_anyawings_flap_v1/` | 81／24／3.4 秒，loop:false | 3.4 MB | `[62,-9,1653,1200]` |
| 北泊 | 同上 | **爆炎**（收攏→從翼根炸開紫焰→收回展翼） | `mon_np_anyawings_burst_v1/` | 81／24／3.4 秒，loop:false | 4.6 MB | `[35,12,1719,1161]` |
| 北泊 | 同上 | **攻擊 A＝振翅接爆炎**（Ray 剪） | `mon_np_anyawings_atk_v1/` | 64／24／2.67 秒，loop:false | 3.3 MB | `[47,25,1696,1166]` |
| 教學 | 訓練用聖徒（新架勢） | **待機**（低伏架勢呼吸、爪微抽、頭木靈式喀喀抽轉兩陣，不眨眼） | `saint_tr_neutral2_idle_v1/` | 48／24／2.0 秒，loop | 1.7M | `[10,193,1000,1210]` |
| 教學 | 訓練用聖徒（新架勢） | **出場**（從半空落下、屈膝深蹲著地、單手拍地、爪後拉，停在新架勢）——**新種類：開戰時播一次再接待機** | `saint_tr_neutral2_enter_v1/` | 16／24／0.67 秒，loop:false | 0.5 MB | `[-57,187,1067,1211]` |
| 教學 | 訓練用聖徒（新架勢） | **攻擊＝延時＝點錯（DMA 共用）**：前撲爪擊 → 斜後跳 → 落回架勢（IAR 完整） | `saint_tr_neutral2_atk_v1/` | 31／24／1.29 秒，loop:false | 1.0 MB | `[-57,21,1067,1458]` |
| 教學 | 訓練用聖徒 `trainee`（ASSETS `enemy_trainee`） | **待機**（身體呼吸、頭以頸為軸木靈式喀喀抽轉兩陣，不眨眼） | `saint_tr_neutral_idle_v1/` | 48／24／2.0 秒，loop | 1.9 MB | `[115,-11,772,1520]` |
| 教學 | 同上 | **攻擊＝延時＝點錯 v2（現行，DMA 共用）**：前撲爪擊＋退回待機（IAR 完整） | `saint_tr_neutral_atk_v2/` | 30／24／1.25 秒，loop:false | 0.9 MB | `[-193,-3,1260,1669]` |
| 教學 | 同上 | ~~攻擊 v1~~ ⚠ **已被 v2 取代**（只有 A 段）：前撲爪擊（從待機往鏡頭撲、右爪劈下；只有撲出段，停在劈中那一格） | `saint_tr_neutral_atk_v1/` | 10／24／0.42 秒，loop:false | 0.3 MB | `[-193,9,1214,1657]` |
| E019 | 背負祭壇者 `mon_beast_altar` | **延時・點錯 v2（現行）**（咆哮：中立起手 → 上身撲向鏡頭、胸口巨口張到最大咆哮 → 慣性前衝壓低 → 從另一側收回中立站姿） | `mon_beast_altar_delay_v2/` | 42／24／1.75 秒，loop:false | 1.8 MB | `[-19,26,787,1010]`（左右略超出畫布） |
| E019 | 同上 | ~~延時・點錯~~ ⚠ **已被 delay_v2 取代**（吼叫：一開場就在仰身張大胸口巨口咆哮 → 收口落回站姿） | `mon_beast_altar_delay_v1/` | 22／24／0.92 秒，loop:false | 0.5 MB | `[-56,21,774,995]`（左右略超出畫布） |
| E019 | 同上 | **攻擊**（低伏蓄力 → 撲撞向鏡頭、胸口黑洞大口張開雙爪抓來 → 落回四足站姿） | `mon_beast_altar_atk_v1/` | 29／24／1.21 秒，loop:false | 0.6 MB | `[-306,-68,1316,1341]`（撲到最近時四邊超出畫布） |
| E019 | 同上 | **待機** | `mon_beast_altar_idle_v1/` | 48／24／2.0 秒，loop | 3.5 MB | `[-71,58,780,960]` |

- 安雅光翼（Ray 11-05：「教堂中間大瓦礫堆，安雅被埋在下面看不到，只看得到背後一對光翼」）：
  · 立繪 `resources/enemy/mon_np_anyawings.webp`（1781×1187 橫幅 alpha，只有翅膀、沒有人；翼根在下緣中央）；**背景** `resources/background/northport/northport_church_ruin.webp`（北泊教堂室內殘垣，中央大瓦礫堆＝安雅被埋的地方，光翼要擺成從瓦礫堆中央長出來）。
  · 振翅與爆炎**都還沒經 Ray 剪**（Ray：「先接上」），各 81 格全留。**打到＝第 48 格**（兩支都是 A 段最後一格：振翅下拍到底／爆炎炸到最大）。**對應（Ray 11-06）：A＝`atk_v1`（振翅接爆炎）、D＝`flap_v1`（振翅）、M＝`burst_v1`（爆炎）**。A：瓦礫噴襲在第 8 格（下拍到底），**打到＝第 48 格**（爆炎炸到最大）；來源 `out/export/mon_np_anyawings_flapburst_joined_cut`（爆炎段已換算到振翅的生成空間）。
  · ⚠⚠ **振翅要程式加「瓦礫噴襲」效果**（Ray 指定）：下拍到底那一格（第 48 格）從瓦礫堆往鏡頭噴碎石。美術沒有做這個效果。
  · 輸出比例 0.5（解碼約 43 MB／支）：81 格全留太重，手機優先。
- 訓練用聖徒**重畫成新架勢**（Ray 11-06：「站得太筆直沒有救，腿岔開身體壓低單手撐地、爪後拉」）：新立繪 `resources/enemy/saint_tr_neutral2.webp`（1024×1536 alpha）。出場 `saint_tr_neutral2_enter_v1/` 是 Ray 指定（「這個當成出場動畫」，來源 `out/export/saint_tr2_R_hop_land_cut`），最後一格＝新架勢。
  ⚠ 新架勢攻擊已交：`saint_tr_neutral2_atk_v1/`＝A `saint_tr2_A_canvas_lunge_cut`（8 格）＋跳開 `saint_tr2_R_start_hop_cut`（7 格）＋落地 `saint_tr2_R_hop_land_cut`（16 格），**打到＝第 7 格**，最後一格＝新架勢。✅ **新架勢整組已交齊（ver 美術 11-06）**：立繪 `saint_tr_neutral2.webp`、出場 `saint_tr_neutral2_enter_v1`、待機 `saint_tr_neutral2_idle_v1`、攻擊 `saint_tr_neutral2_atk_v1`（打到第 7 格）——請一起換；舊直立姿勢那一組（`saint_tr_neutral*_v1/v2`）標成被取代。
- 訓練用聖徒攻擊 **v2**（現行）：A＝`out/export/saint_tr_neutral_lungeAB_cut`（10 格）＋ R＝`saint_tr_R_start_R_cut`（20 格，由 A 段結尾那一格＝原片第 25 格重跑 Wan 回中立，同一生成空間），**打到＝第 9 格**；第 29 格回到中立，可直接接回待機。
- 訓練用聖徒（Ray 11-05「把第一個怪 訓練用聖徒跟背景拆開 獨立出來」）：⚠⚠ **立繪要換**：`enemy_trainee` 由合成圖 `saint_tr_ci.webp`（怪＋走廊）改指 **`resources/enemy/saint_tr_neutral.webp`**（中立站姿、alpha 1024×1536，待機與爪擊都用它生成）；戰鬥背景另交 **`resources/enemy/saint_tr_bg.webp`**（1254² 空走廊，同原構圖），卡上 `bg` 請指它。`saint_tr.webp` 是原姿勢（伸手）的去背版，備用。待機頭部抽動是程式旋轉（Ray 同意）、身體是 Wan。攻擊（前撲爪擊，DMA 共用一支）＝`saint_tr_neutral_atk_v1/`：Ray 剪的 `out/export/saint_tr_neutral_lungeAB_cut`（原片 49 格取前段 10 格），**打到＝最後一格（第 9 格）**；結尾停在劈中姿勢、與待機差很多 —— R（退回待機）還沒交，先蓋在受擊特效之下切回待機。
- E068 tiger rule 重剪（Ray 指定）：攻擊 v3＝`out/export/mon_shinierforest_tiger_atk_tigerrule`（biteAB2＋biteBA2，pounce 規則，**打到第 13 格**；兩段同一生成空間 720×480／FIT 0.72／OY 0.85，不必換算）；延時 v2＝`mon_shinierforest_tiger_delay_tigerrule`（hswipeAB＋hswipeBA，hswipe 規則，**打到第 9 格**；720×480／FIT 0.78／OY 0.5）。canvas 對 `mon_shinierforest_tiger_neutral.webp`。
- E019 攻擊：tiger rule 自動剪（`out/export/mon_beast_altar_atk_tiger`＝ramAB＋ramBA），**打到＝第 13 格**，無碰邊。B 圖 `_neutral_refs/mon_beast_altar_B_ram.png`。待機：`out/monsters/mon_beast_altar_idle2` 48 格全留（Ray 未另剪；第一版 idle 左側經幡碰邊、已棄）。
- E019 延時 **v2**（11-08，Ray：「把這個當成咆哮交件」）：natali rule 重做 —— 新 B `_neutral_refs/np_kf/cm_altar_B_roar_v2.png`（GPT，加揮動模糊、對色），R＝收勢。三段 tiger rule（撲擊表）初剪直接接：撲出 `np_altar_roarAB2`（14 格）＋ 慣性 `np_altar_roarBF2`（13 張→15 格）＋ 收回 `np_altar_roarFA`（13 張→15 格），接點重複格只留一張，FIT 0.78。**咆哮到位（打到）＝第 13 格**（撲出段最後一格）。從中立起手、回到中立，不必再蓋特效切入。⚠ 第 9 格（原片 #18）右前腳尖碰生成畫布右緣、會被切一點。
- E019 延時（v1，已被 v2 取代）：Ray 剪的 `out/export/mon_beast_altar_B_roar_roarBA_cut`（**只有收回段**，原片 33 格取 19 格、部分 ×2 → 22 格）。⚠ **第 0 格就是吼叫姿勢**（胸口巨口張到最大），從待機切進來那一下會直接跳到吼的那一格 —— 要蓋在受擊特效之下。吼叫的「打到」＝第 0 格。B 圖 `_neutral_refs/mon_beast_altar_B_roar.png`。
- E017 攻擊：Ray 剪的 `out/export/mon_sea_coralman_atk_tiger_cut`（tiger rule 自動剪的 29 格只留前 14 格＝撲出段），**打到那一格＝最後一格（第 13 格）**，結尾停在撲擊姿勢、與待機第 0 格差很多 —— 切回待機要蓋在受擊特效之下（同娜塔莉 v2）。720×720 生成、FIT 0.52（撲出時雙爪張到畫布邊，AB 16–41 碰邊，Ray 看過選用）；B 圖 `_neutral_refs/mon_sea_coralman_B_pounce.png`。
- E017：Ray 剪的 `out/export/mon_sea_coralman_delay2_cut`（原片 48 格取 24 格、部分 ×2 → 30 格）。最後一格與第一格差 8.8（不完全相同，見上方 ⚠）。

- E007：Ray 定的作法（**所有爪擊照這套**）：GPT 先把原圖改成「中立站姿」(A) 與「爪已劈到底、手背朝鏡頭」(B)；Wan 跑 A→B（撲擊劈下）＋ B→A（歸位過渡），Ray 剪完兩段接成一支。
  延時 = `out/export/mon_natalia_neutral_slashAB_cut`（9 格）＋ `mon_natalia_B_slash_returnBA_cut`（28 格）。
- ⚠⚠ **娜塔莉換了立繪**：待機、延時、攻擊都是用新的中立站姿生成的，**卡上的立繪要一起換成 `resources/enemy/mon_natalia_neutral.webp`**（1024×1536，舊的 `mon_natalia.webp` 是撲擊姿勢），
  `ENEMY_IDLE.mon_natalia` 也要改指 `mon_natalia_idle_v3/`（或新增一把 `mon_natalia_neutral` 的鑰匙 —— 照 ENEMY_IDLE 以立繪檔名當鑰匙的規約，建議後者）。不換的話待機第一格會跟靜態立繪對不上。

## 程式端要做的（Ray 11-05：「進遊戲測」）

1. **播放器**：戰鬥中敵人「主動攻擊」那一刻（受擊演出之前）從待機 loop 切進 `_atk_v*`，播一次後切回待機；**延時／點錯**懲罰那一刻同理切 `_delay_v*`。格式同 `ENEMY_IDLE`（`startIdleLoop` 那一套的 canvas/box/px），只多 `loop:false`。
2. **登記**：建議 `ENEMY_ATK`／`ENEMY_DELAY` 兩張表（鑰匙＝立繪檔名，同 `ENEMY_IDLE`），沒有登記的敵人照舊只有現有演出。
3. **讀取**：照鐵律 13，只在那一場戰鬥的門載（`enterBattleAudio` 那一族的圖版），戰後釋放。
4. 驗收：開 `np_nightmare`（娜塔莉）與北方泊地的魘魔那一場，攻擊／延時各觸發一次，看切換點有沒有跳。

- E068 延時：Ray 剪的 `out/export/mon_shinierforest_tiger_B_hswipe_hswipeBA_cut`（收回段，原片 33 格取 19 格、部分 ×2 → 23 格），`edge_check` 無碰邊。⚠⚠ **立繪要換成中立站姿 `resources/enemy/mon_shinierforest_tiger_neutral.webp`**（舊的 `mon_shinierforest_tiger.webp` 是撲擊姿勢）；canvas 是這一張。B 圖 `_neutral_refs/mon_shinierforest_tiger_B_hswipe.png`。攻擊（撲咬）製作中。

- E068 攻擊：Ray 剪的 `out/export/mon_shinierforest_tiger_neutral_biteAB_cut`（撲出段，原片 49 格取 20 格）。**咬到那一格＝最後一格（第 19 格，0 起算）**。⚠ `edge_check`：第 6 格獨角尖碰到生成畫布上緣。結尾停在撲咬姿勢、沒有歸位段（同娜塔莉 v2 的情況），切回待機要蓋在受擊特效下。B 圖 `_neutral_refs/mon_shinierforest_tiger_B_bite.png`。

- E068 攻擊 **v2**（現行）：撲出 `biteAB_cut`（20 格）＋ 收勢 `biteBA2_cut`（18 格→23 格）。**咬到那一格＝第 19 格（0 起算，撲出段最後一格）**。⚠ 兩段原本不在同一個生成空間（撲出 FIT 0.78／OY 0.5、收勢 FIT 0.72／OY 0.85）：撲出段已用 B 圖的對位**整格等比縮放＋平移**換算到收勢那一個空間（不重畫、不交叉淡化），接點差異 12.9（小於撲出段相鄰格 26.9）。canvas 照收勢空間交（FIT 0.72／OY 0.85）。⚠ `edge_check`：收勢段開頭幾格獨角碰生成畫布上緣。

- E065：延時＝`hswipeAB2_cut`（10 格）＋`hswipeBA2_cut`（22 格），**打到那一格＝第 9 格**；攻擊＝`pounceAB2_cut`（14 格）＋`pounceBA2_cut`（15 格），**打到那一格＝第 13 格**（皆 0 起算＝撲出段最後一格）。兩段同一生成空間（直式、FIT 0.64）。⚠ `edge_check`：攻擊第 9–10 格雙爪碰生成畫布左右邊；延時無碰邊。⚠⚠ **立繪要換成中立站姿 `resources/enemy/mon_shinierforest_lynx_neutral.webp`**（舊的 `mon_shinierforest_lynx.webp` 是撲擊姿勢）。中立待機已生成（`out/enemy_atk/mon_shinierforest_lynx_neutral_idle`），等 Ray 剪。

- E066／E067：tiger rule 自動剪（`tivot_wan/tiger_cut.py pounce`），**打到那一格＝第 13 格**（0 起算），兩支都 29 格、無碰邊。ENEMY_ATK 與 ENEMY_DELAY 都指同一支。⚠⚠ **立繪要換成中立站姿** `mon_shinierforest_snake_neutral.webp`／`mon_shinierforest_hog_neutral.webp`（舊的在咬／在衝）。⚠ 水蛇第 16–19 格頭縮進身體；山豬收回段兩格帶一小團煙塵（Ray 看過說交）。中立待機在 animechk 等 Ray 剪。

- 索菈娜（敵人）**左閃**（11-19，Ray 剪）：兩段，**同一個 box/px**，可直接接著播不跳：
  · 閃出 `resources/enemy/anim/sorana_guard_dodgeL_out_v1/`（`np_sorana_dodgeL_test_cut` 6 格：站姿→過渡模糊格→左閃姿勢）
  · 歸位 `resources/enemy/anim/sorana_guard_dodgeL_back_v1/`（`np_sorana_dodgeL_fwdrev_cut` 7 格：左閃姿勢→倒放→站姿）
  canvas＝`resources/si/sorana_si_guard.webp`（1024×1535，Ray 指定的待機底圖），24fps，`loop:false`。
  ⚠⚠ **切換邏輯（Ray 11-19）**：玩家開槍 → 播一支閃出（左／右／下三選一）並停在閃避姿勢；
    **玩家沒有持續攻擊 → 播那一支的歸位回待機；持續攻擊 → 直接換另一個閃避動作的閃出**（不先歸位）。
  ✔ **ver -2805 已接**（`config.ENEMY_DODGE` → `enemy.enemyEvade`，測試戰 `np_test_sorana`）：右閃／下閃／格擋也已交（`sorana_guard_{dodgeR,dodgeD,parry}_{out,back}_v1`，照左閃的剪法），八段同一個 box。目前**每一槍都閃**，格擋的觸發時機待 Ray 定。原本的說明：Ray 的設計前提——**玩家開槍（點盤面）時她播閃避**（左閃／右閃／下閃三選一），**打中時改播匕首格擋**；A＝撲斬、D／M＝飛刀（飛刀由程式畫，GPT 圖已去掉刀）。
  其餘五支（右閃、下閃、格擋、撲斬、飛刀）的關鍵格與過渡模糊格已交（`resources/_originals/enemy/sorana_kf/`），待 Wan。待機（guard 呼吸）還沒跑。
  ✔✔ **ver -2831 整組定版**（Ray：「索菈娜整組定版」），已套到正式卡 `man_sorana`（測試卡 `test_sorana` 只是換名字的複本）：
  · 待機 `sorana_guard_idle_v1/`（`np_sorana_idle_wan7_cut` 22 格 24fps 循環）
  · A＝撲斬 `sorana_guard_atk_v1/`（16fps，打到那一格前撲 1.35）；刀痕 `HITFX.sorana_slash`（固定左上往右下斜）
  · D／M＝擲飛刀 `sorana_guard_throw_v1/`（第 2 格出手；程式飛刀平飛、90ms、由小變大；音效同共鬥；受擊 `HITFX.sorana_knife` 不放刀痕）
  · 閃避三種＋格擋 `ENEMY_DODGE.sorana_si_guard`（`dodgeL_v4`／`dodgeR_v3`／`dodgeD_v3`／`parry_v2`，無程式位移）；普攻與反擊有效率 30%（`parryBasic:0.7`），BR 也演閃避／格擋（只演出、照舊打穿）；格擋音＝米夏劈落 `se_bulletguard`
  · 背景 `resources/enemy/sorana_battle_bg_v3.webp`（湖上甲板，`bgLock`）＋程式水面／雲（`script/bg_fx.js` 的 `sorana_battle_bg_v3`）

- **王座徘徊者 E＝振翅飛出畫面外**（12-02，Ray：「E也要做 振翅飛出畫面外 看怎麼跟wan配合」→ 方案 Ray「照方案做」）。卡：`bl_dragon_chase`（追擊）、`bl_dragon_throne`／`throne2`（王座，兩張共用）。**動畫還在做**（KF 在 `resources/enemy/_neutral_refs/dragon_kf/e_crawl/`），交件時補檔名；程式先照這個規格準備。
  · **Wan 只演框內**，三段同一生成空間（寬幅 720×480、FIT 0.78）：① `E_AB` 中立→蹲低→雙翼上舉蹬地離地（播一次）② `E_BC` 下拍升高 ③ `E_CB` 上拍回翼舉 —— ②③ 首尾相接＝**往前播**的拍翅循環（不是倒放）。
  · **程式那一半**：播完 ① 後循環 ②③，同時整張敵人圖**往上平移飛出畫面上緣**（建議 0.6～0.8 秒、ease-in 越飛越快），可略縮小（往後飛的感覺，建議收到 0.85）；完全出框才結束。影子（`castShadow`）隨離地淡出。
  · ✅ **追擊型已交件＝`mon_dragon_v1_shackled_exit_v2`**（-3160 Ray 重剪 30 格、第一次振翅放慢；起飛第 25 格、揚塵第 17、26 格；以下 v1 的描述格號已過期）＝原 `mon_dragon_v1_shackled_exit_v1`（12-02，Ray：「dragon_chase_E_A_AB_cut 撤離(上)」）：Ray 把 ① `E_AB`（14 格）和 ② `E_BC`（6 格）剪成**一支 20 格**（24fps、`loop:false`、不停格）＝中立→蹲低→翼舉蹬地→下拍升高。程式照上面：**播完這 20 格就整張往上飛出畫面上緣**（要拍翅循環就從第 14 格起 ↔ 末格之間來回取，或先不做循環直接飛出，請程式端依觀感定）。box `[-953,-339,2944,2027]`（立繪畫布 1024×1536，翼展寬、出框是正常的）。✅ **已接（ver -3157，敵人副理接，Ray：「你來接」）**：走既有的倒地表 `ENEMY_DOWN.mon_dragon_v1_shackled`（擊敗時 `purgeEnemy` 唯一入口播），加一個 `flyOut:{from:15, ms:340, scale:0.85}`（-3159 Ray：「第二下振翅時上飛」＝第 15 格起邊播邊飛；兩次振翅第 11、16 格腳下 `groundDust` 由中心往兩側吹）（-3158 Ray：「不蓄力了 直接用那個速度飛出」：0.34 秒、起步就快；`charge`／`dip` 欄位留著給要蓄力的怪用） ⇒ 播完 20 格接著往上飛出畫面（`enemy.flyOutUp`），`purgeEnemy` 回傳總毫秒、combat 等飛完才閉棺。拍翅循環沒做（片子本身已到下拍升高，直接飛出）；影子淡出也沒做。王座型 E 還沒剪。
  · 什麼時候播：取代這兩型原本「被打退／變身」那一刻的收場（兩型都是 `kind:'multi'` 沒有淨化）—— 接在哪個事件請程式端依現有的 morph／退場流程判，不確定問 Ray。
- **王座徘徊者 左右爬行**（同日，Ray：「往左爬行往右爬行 要有一點點踉嗆」；只做追擊型）。Wan 跑**原地爬行的循環**（首尾同一格，不倒放不來回），**位移由程式水平平移**；往右＝往左那一支**水平翻轉**（Ray 照方案准；鎖鏈會換邊）。交件時補檔名與每秒位移量建議。

- **王座徘徊者追擊型 攻擊＝`mon_dragon_v1_shackled_atk_v2`**（12-02 交件，Ray：「dragon_chase_kling40_v1_cut 交件」）：Kling 4.0 首尾幀同一張 A（爪擊揮向鏡頭 → 左右後撤 → 歸位），Ray 在 animechk 剪 39 格、24fps、不停格；**一段演完含收回，不另做 R**。打到＝**兩下**（-3161 Ray：「A有2 hits」）：`strikes:[1,11]`、`hitFx:'claw'` —— 第 1 格第一爪補爪痕＋音，第 11 格第二爪扣血。畫面很寬：box `[-853,0,2731,1536]`（立繪畫布 1024×1536），出框是 Ray 准的。已登記在 `config.js` 的 `ENEMY_ATK.mon_dragon_v1_shackled`。舊的 `_atk_v1` 已退件移到 `_originals/enemy/anim_rejected/`。
- **王座徘徊者追擊型 M＝吼＝`mon_dragon_v1_shackled_miss_v1`**（12-02 ver -3162，Ray：「dragon_chase_bite_A_AB_cut m接上 效果是模糊速度線 會把當前盤面清空」「M不是咬 是吼」；用的是 19:22 那份 `_cut_2`，12 格，從 720 寬原始輸出重抽）。`ENEMY_MISS` 已登記（敵人副理接）：第 6 格嘴張到最大＝吼到；受擊＝卡上 `hitFx.wrong:'dragon_rush'`（`HITFX.dragon_rush`：迎面衝擊模糊＋放射速度線 `enemy.spawnRushLines`＋`se_enemy_roardeer`＋`wipe` 震掉整盤換下一盤）。只有 A→B，吼完直接切回待機（沒有 R）。-3163 Ray：「42~48格要loop到音效播完 不要移近」「速度線跟模糊都要有」→ `loopSeg:{from:5,to:11,ms:2520}`（剪後第 5～11 格＝原片 42～48 循環到吼完）；-3164 加 R：`miss_v2` 第 12～26 格＝原片第 27 格倒放回第 0 格（抽半 15 格，Ray：「m的r從27格倒放回i」）；-3165 `miss_v3`：Ray「吼叫不要放大敵人」選 B（每格縮掉一半的變大量、腳底對齊中立）；效果改成只糊敵窗不拉近（`#top.roarblur`，不用會 scale 的 roarBlast）＋速度線持續流 2.52 秒（掛在 #top 外層不被糊）。連帶：`singleAttackAnim(kind)` 改成有自己 M 片的怪點錯照卡上的 wrong，不再被讀成攻擊那一套。
- **王座徘徊者追擊型 踉蹌往右撤離＝`mon_dragon_v1_shackled_exitR_v1`**（12-02，Ray：「dragon_chase_kling40_exitR_cut」）：Kling 4.0 首幀 A、一跛一跛往右走出畫面；Ray 剪 45 格（原片第 34～120 格抽格）、24fps、只播一次。box `[-853,0,2731,1527]`（立繪畫布 1024×1536）。⚠ 第 0 格不是中立 A（原片第 34 格，已經轉身起步），接在待機後會有一下切換。**還沒接進遊戲**：要接在哪一場／哪個時機（四場追擊共用 `bl_dragon_chase` 一張卡，目前擊退時播的是「撤離（上）」）等 Ray 指定。往左那支還沒剪。

- **王座徘徊者追擊型 D＝甩尾＝`mon_dragon_v1_shackled_delay_v1`**（12-02 ver -3168，Ray：「dragon_chase_kling40_tail_cut D接上」）：Kling 4.0 首尾 A，Ray 剪 21 格、24fps；`ENEMY_DELAY` 已登記，第 3 格尾巴掃滿畫面＝打到；受擊＝卡上 `hitFx.delay:'dragon_tail'`（鈍擊衝擊環＋em_smack）。首尾都是 A，不另做 R。連帶：這隻有了自己的 D 片 ⇒ `singleAttackAnim` 不再成立，延時照卡上的 delay 受擊。
- **王座徘徊者追擊型 擊敗＝先原地踉蹌 `mon_dragon_v1_shackled_stagger_v1` 再接撤離**（12-02 ver -3169，Ray：「dragon_chase_stagger2_ABBA_cut 被擊敗時播這個 播完接各R」；用 20:27 的 `_cut_2`）：Wan A→B（伏低側傾、頭垂）＋B→A，Ray 剪 23 格（含停格展開 28 格），從 720 寬原始輸出重抽。已接在 `ENEMY_DOWN.mon_dragon_v1_shackled.pre`；撤離方向照龍在地圖上真的要逃的那一格（town 開打前算好 `state.enemyExitDir`）：右＝`exitR_v1`、其餘＝`exit_v2` 往上飛（往左那支重跑中）。
- **王座徘徊者追擊型 踉蹌往左撤離＝`mon_dragon_v1_shackled_exitL_v2`**（12-02 ver -3171，Ray 剪 `dragon_chase_kling40_exitL3_cut` 44 格、原片第 35～120 格）：Kling 4.0 第三版（首幀縮 0.72、鏡頭不推近，整段離上緣 ≥60px）。已接在 `ENEMY_DOWN.mon_dragon_v1_shackled.exits.L`。`exitL_v1`（未剪整支）已不用。
- **王座徘徊者追擊型 往左撤離改 Wan＝`mon_dragon_v1_shackled_walkL_v1`**（12-02 ver -3172，Ray：「踉蹌跟左右走沒接上 把左右走給WAN跑 用踉蹌的第52格跑 跑的時候也從第52格接」）：Wan 首幀＝踉蹌第 52 格、往左一跛一跛走出畫面；Ray 剪 33 格；位置以第 0 格對齊踉蹌第 52 格在立繪座標的框。`exits.L.pre`＝`stagger_to52_v1`（踉蹌只播到第 52 格，21 格）。往右待 Ray 剪 `walk52_exR`。
- 同上 ver -3173：往右＝`mon_dragon_v1_shackled_walkR_v1`（Ray 剪 walk52_exR_cut 32 格，同樣從踉蹌第 52 格接）；`pinTop:true`（頭被 Wan 上緣切平的那幾格：片子上緣若落在敵窗內就以底邊為軸放大貼齊上緣）。`closeAfter:1000`＝撤離片開播 1 秒就開始閉棺（Ray：「R播1秒後開始閉棺」，左右上三種都吃）。
- ver -3175：`critStagger:true`＝被清盤爆擊（PERFECT CRITICAL）打中而沒死時，播一次 `pre`（原地踉蹌 28 格）再回待機（Ray：「被清盤爆擊也要踉蹌」）。`enemy.playCritStagger`，combat 子彈時間打到那一刻叫。
- **王座徘徊者陸戰覺醒態（王座型）E＝振翅飛出＝`mon_dragon_v1_unsealed_wide_exit_v1`**（12-03，Ray：「dragon_throne_E_A_AB_cut 交件」）：Wan E_AB 28 格＋E_BC 6 格＝34 格（Ray 從 E_B_BC 貼過來），從 720 寬原始輸出重抽；位置對齊**新 A**（`mon_dragon_v1_unsealed_wide.webp`，1536×1024）。⚠ **還沒接進遊戲**：`enemy_bl_dragon_throne` 現在還指舊 A（`mon_dragon_v1_unsealed.webp`），等新 A 待機剪好、立繪換成新 A 時一起接（鑰匙會是 `mon_dragon_v1_unsealed_wide`，接法同追擊型的 `ENEMY_DOWN` ＋ `flyOut`）。
- **王座徘徊者陸戰覺醒態 I＝呼吸待機＝`mon_dragon_v1_unsealed_wide_idle_v1`**（12-03，Ray：「dragon_throne_breath_ABBA_cut 交件」）：GPT 吸氣 B → Wan 吸氣 A→B＋吐氣 B→A，Ray 剪 29 格（含停格 38 格）、24fps、`loop:true`，從 720 寬原始輸出重抽，對齊新 A（`mon_dragon_v1_unsealed_wide.webp`）。⚠ 還沒接：要把 `enemy_bl_dragon_throne` 換成新 A、`ENEMY_IDLE.mon_dragon_v1_unsealed_wide` 指這一支、E 一起接（等 Ray 點頭換新 A）。
- **王座徘徊者陸戰覺醒態（王座型）M＝點錯＝振翅暴風＝`mon_dragon_v1_unsealed_wide_miss_v1`**（12-03，Ray：「dragon_throne_gust_A_AB_cut 交件 M」）：Wan gust_AB（中立→雙翼往鏡頭猛拍）＋ Ray 從 gust_B_BA 貼過來的收回段＝31 格、24fps、`loop:false`，首尾都是中立；從 720 寬原始輸出重抽；位置對齊**新 A**（`mon_dragon_v1_unsealed_wide.webp`，1536×1024，第 0 格主體框對齊立繪）。⚠ 翼尖在拍到底那幾格會碰片子左右邊（單隻 boss，Ray：碰邊沒關係）。風／塵效果由程式加（B 圖審閱時說好的），打到格待 Ray 指定。⚠ **還沒接進遊戲**：同 E，等新 A 立繪換上（鑰匙 `mon_dragon_v1_unsealed_wide`）時一起登記 `ENEMY_MISS`（或該卡的 M 欄位）。
  · **M 的程式效果**（12-03 追加，Ray：「暴風 M 加入風暴與碎石朝 viewer 襲來 並隨機碎掉盤面上一半格子」）：拍翼到底那一刻起，**風暴＋碎石朝鏡頭（玩家）飛來**的特效；同時**隨機碎掉盤面上一半的格子**（碎格演出沿用既有的 `shatterCell`；碎掉的格子怎麼算——當作已點掉或要重排——請程式端照現有點錯懲罰的規則決定，不確定問 Ray）。
- **王座徘徊者陸戰覺醒態（王座型）D＝延時＝強透視下砸爪擊＝`mon_dragon_v1_unsealed_wide_delay_v1`**（12-03，Ray：「dragon_throne_claw2_A_AB_cut d 交件 搭配震動與煙塵 還有格子全清」）：Wan claw2_AB（中立→巨爪高舉、強透視往鏡頭砸下）＋ Ray 從 claw2_B_BA 貼過來的收回段＝16 格、24fps、`loop:false`；從 720 寬原始輸出重抽；位置以 **Wan 原始第 0 格（中立）** 對齊新 A（Ray 的剪法從 AB 第 6 格起，所以不能拿片子第 0 格對）。**打到＝第 8 格**（爪砸到底，主體最大）。
  · **D 的程式效果**：第 8 格**畫面震動＋煙塵**（砸地揚起），並**清掉盤面上全部格子**（格子全清）。⚠ 還沒接進遊戲：同 E／M，等新 A 立繪換上時一起登記 `ENEMY_DELAY`。
  · **M、D 兩支都有對玩家的傷害判定**（12-03，Ray：「兩個都有對玩家的傷害判定」）：D＝第 8 格（砸地那一下）扣血；M＝拍翼到底、風暴打到那一格扣血（建議第 22 格＝主體最大，Ray 未定，可在 replay 頁點格再定）。扣多少照該卡 D／M 的數值。
- **王座徘徊者陸戰覺醒態（王座型）A＝攻擊＝光束橫掃＝`mon_dragon_v1_unsealed_wide_atk_v1`**（12-03，Ray：「光束不行 要橫掃畫面 給kling」→ 剪 `dragon_throne_beam_kling40_cut` →「外06有位移 修正」→「交件 A」）：Kling 4.0（A 首格→GPT 光束 B 尾格）第 6~120 格挑 52 格＋Ray 從 Wan beam_B_BA 貼過來的收回段 9 格＝61 格、24fps、`loop:false`，首尾中立。貼進來的 Wan 段從 720 寬原始輸出重抽、縮放 1.7 倍並對齊 Kling 接縫格（修「外06」的跳位）。位置以第 0 格主體框對齊**新 A**（`mon_dragon_v1_unsealed_wide.webp`）。光束第 11 格出口、第 12~50 格橫掃，**打到格建議第 14 格（光束全開）**，待 Ray 定。⚠ 光束會掃出片子左下緣（刻意，Ray：要橫掃畫面）。⚠ Wan 收回段翅膀色比 Kling 略灰（Ray 未要求調）。⚠ **還沒接進遊戲**：同 E／M／D，等新 A 立繪換上時登記 `ENEMY_ATK.mon_dragon_v1_unsealed_wide`。
- **王座徘徊者陸戰覺醒態 A（光束橫掃 `mon_dragon_v1_unsealed_wide_atk_v1`）程式效果**（12-03，Ray：「14 跟 35 畫面要震動」「光束攻擊 傷害最高 會清空破防值」）：
  · **第 14 格、第 35 格畫面震動**（光束全開／掃到最遠那兩下）。
  · **傷害是這隻怪四種攻擊裡最高的**（高於 D 下砸爪擊、M 振翅暴風；實際數字程式端照敵人卡定）。
  · **打到時清空玩家的破防值**（`energy` 歸零）。打到格＝第 14 格（Ray 指定震動的第一格；若要兩段傷害，35 再判一次，待 Ray 定）。
- **王座徘徊者陸戰覺醒態 E（振翅飛走 `mon_dragon_v1_unsealed_wide_exit_v1`）程式效果**（12-03，Ray：「E飛走要有塵」）：起飛振翅那幾格起、**地面揚塵**（腳下往兩側噴開、往鏡頭飄），飛出畫面後漸散。

- **守墓者・聖印失效 清盤爆擊受擊＝往前撲踉蹌＝`mon_gravekeeper_seal_crit_v1`**（12-05，Ray：「gk_seal_stgAD_join_cut 被critical hit時播」）：GPT 四宮格（1 撲出→2 前撲到底→3 收回→4 站穩歸位）→ Wan 三段 1→2→3→4 首尾相接（同一生成空間、接縫去重、無淡化），Ray 剪 19 格、24fps、`loop:false`、不停格。
  · 鑰匙＝`mon_gravekeeper_seal`（立繪 `enemy_gk_seal`＝`mon_gravekeeper_seal.webp`，1024×1536）；待機＝`mon_gravekeeper_seal_idle_v2/`。
  · 位置以**最後一格**對齊立繪（第 4 格＝站穩歸位，已照 A 的高度與腳底對過）⇒ 播完切回待機不跳位；第 0 格是撲出的瞬間（非中立，被爆擊打到本來就是一下切換）。box `[-5,144,1005,1289]`，左緣出畫布 5px 是正常的。
  · **什麼時候播**：被清盤爆擊（PERFECT CRITICAL）打中而**沒死**時播一次，播完回待機。機制同王座徘徊者 ver -3175 的 `critStagger`（`combat` 子彈時間 → `enemy.playCritStagger`）——但那條路讀的是 `ENEMY_DOWN.<鑰匙>.pre`，守墓者沒有倒地片，請程式端擇一：給 `ENEMY_DOWN.mon_gravekeeper_seal` 只掛 `{ critStagger:true, pre:{ dir:'resources/enemy/anim/mon_gravekeeper_seal_crit_v1/' } }`（不改倒地流程），或讓 `playCritStagger` 也讀一個獨立的爆擊片欄位。⚠ 用到這隻的戰鬥：`dm_watchE`、`tomb_gk1`、`tomb_gk2`、`tomb_low_ni`（都是 `gk_seal`）。
  · 鐵律 13：只由這幾場戰鬥載，不進開機批次。

- **守墓者・聖印失效 擊退＝受擊→倒地＝`mon_gravekeeper_seal_down_v1`**（12-05，Ray：「聖印・受擊→倒地（舊 B，Ray 剪）」「可交」）：Wan 受擊（舊 B）→倒地 49 格，Ray 剪 18 格（kept `[0,5,6,7,10,12,13,14,20,21,27,28,34,40,41,45,47,48]`）、24fps、`loop:false`、不停格。
  · 鑰匙＝`mon_gravekeeper_seal`。位置以**最後一格**對齊倒地差分 `mon_gravekeeper_seal_down.webp`（`enemy_gk_seal_down`，ver -1701 `chase.downArt`）—— 兩者同一張圖、外框誤差 1px ⇒ **播完直接換成那張倒地靜圖不會跳**。box `[106,614,865,829]`（立繪畫布 1024×1536）。
  · **什麼時候播**：被擊退的那一刻（現在是直接切到 `downArt` 那一格）—— 先播這 18 格，播完停在 `downArt`，之後照舊。
  · ⚠ 第 0 格是受擊姿勢（非中立），而且因 Wan 首尾各自縮放，大小約是立繪比例的 77%：從待機切進來會有一下縮小。Ray 若要修，美術端可以把逐格縮放烘進片子（首格放大 1.29 倍漸變到末格 1.0），box 不變。

- **守墓者・聖印失效 待機換 `mon_gravekeeper_seal_idle_v3`**（12-05，Ray：「gk_seal_idle_kling40_cut」）：Kling 4.0 首尾同一張 A 的待機 121 格，Ray 剪 36 格（每 7 格取 2~3 格，不停格）、24fps、`loop:true`；原片碰邊 0 格，循環接縫（末格→首格）的差異比片中相鄰格還小。
  · 位置以第 0 格（＝立繪 A）對齊 `mon_gravekeeper_seal.webp`，box `[36,175,919,1181]`。
  · 接法：`ENEMY_IDLE.mon_gravekeeper_seal` 由 `mon_gravekeeper_seal_idle_v2/`（12 格 4fps）改指 `mon_gravekeeper_seal_idle_v3/`。v2 留著別刪（另外兩態還是 v2 那一套）。

- **守墓者・聖印失效 大絕（飛棺）的命中效果＝棺封一排**（12-05，Ray 原話：「攻擊命中會被棺直著擋掉一排數字，要點五次才會打碎露出下面的數字，點棺不扣D」）：✔ **ver -3200 已由敵人動畫副理自己實作**（Ray 12-05：「陸戰敵的事都歸你管」）——`modules/coffinseal.js`（卡上 `coffinSeal:{ taps:5 }`），combat 在門檻波**命中**時叫 `sealOnHit()`。
  · 12-05 Ray 追加並已做：落下用槍棺撞頂音（`se_kerberos_pop`，峰值 1 秒處對落地）＋揚塵＋重震；被遮的格子整格藏起來（不亮提示框）；點棺＝槍響＋子彈飛行音＋彈殼、重設延時；第 5 下爆碎（36 塊碎片＋碎屑＋揚塵＋重震）＋碎瓦音（`se_brickcrush`）。
- **守墓者・聖印失效 新 IAR（ver -3200 已接）**（12-05 Ray：「把現有的I A R接上」）：海螺 1344×768 生成空間，卡 `gk_seal` 的 `image` 改指新寬版立繪 `enemy_gk_seal_wide`（＝新待機第 0 格），`fit` scale 2.2／shiftY −0.5。
  · I＝`mon_gravekeeper_seal_wide_idle_v1/`（Ray 剪的 `gk_seal_idle2_hailuo_h3_cut`，26 格 loop）
  · A＋R＝`mon_gravekeeper_seal_wide_atk_v1/`（射棺 `gk_seal_ult_lidshot_hailuo_h3_cut` 18 格＋飛棺齊射 `gk_seal_lidvolley_wan_cut` 12 格（Wan 480×272 放大 2.8 倍）＋收回 `gk_seal_lidR_hailuo_h3_bk_cut` 36 格＝66 格），`hit:29`（齊射最後一格）；單 A 敵，D／M 共用。
  · ⚠ 舊直式那幾支（`idle_v3`／`crit_v1`／`down_v1`，1024×1536 空間）跟新寬版不在同一個生成空間，**沒有接**；追擊的倒地差分照舊用直式。
  · 命中 ⇒ 一具棺**直立**蓋在盤面上，擋住**一排**數字。
    ✔ 「直著擋掉一排」＝棺直放、蓋住**一整欄**（column）—— 12-05 Ray 已確認（「對，一整欄」）。
  · 那具棺要**點 5 次**才碎，碎了露出底下的數字，才能照順序點。
  · **點棺不扣 D**：點棺不算延時（D）。點棺算不算點錯（M）沒講，預設也不算。
  · **素材已交件（12-05）**：`resources/fx/gk_coffin/`，27 張 webp，全部同一個畫布 260×455、真 alpha、棺在畫布正中（各張外框位置一致，換張不會跳）。
    - 完整的棺：`gk_coffin_intact_1~3.webp`（三張幾乎一樣，挑一張或隨機都行）
    - 裂痕 6 組 × 4 階：`gk_coffin_s{組 1~6}_{階 1~4}.webp`（Ray：「每點一次會增加裂痕」「裂痕用組」）
  · **點擊對應**：棺出現＝intact；第 1~4 下＝那一組的階 1~4（一具棺開場時**隨機挑一組**，之後四下都用同一組，不要跨組混）；**第 5 下＝打碎**。
  · ⚠⚠ **打碎由程式演，美術不交碎裂格**（12-05，Ray 定案）：第 5 下把當下那張（階 4）切成十幾塊不規則碎片，飛散、旋轉、下落、淡出，加一小團灰塵粒子，同時露出底下的數字。每次碎法都不一樣，碎塊與裂痕狀態也自然接得上。
  · 貼片是直式（約 1:1.75）：蓋一整條直排時照盤面那一排的高度拉伸或縮放，由程式決定。
  · 來源九宮格（不要讀，只是存檔）：`resources/enemy/_neutral_refs/tomb_kf/coffin_fx/gk_coffin_bc1_crack1~3.png`。


### 守墓者・聖印失效 —— ver -3201（12-05，已實裝）
- A＋R 換成 `gk_seal_ult_lid_joinK_cut`（51 格）→ `mon_gravekeeper_seal_wide_atk_v2`（前 15 格 480×272 放大 ×2.8 貼頂）；`hit:3`＝射棺那一格。v1 留著未回收。
- 一射棺就蓋：命中那一刻直接由上砸下（260ms），撞頂音用 `SFX.playFrom` 從 0.74 秒起播，峰值對齊落地。
- 三欄都可蓋（拿掉「留一欄」）。
- 碎片有厚度：每片＝3D 容器疊 6 層、後層壓暗、翻轉時露斷面（`SLAB`）。

### 守墓者・聖印失效 gk_seal — ver -3202～-3210（12-05，陸戰副理自接）
- -3202～-3207：棺碎片改 canvas 3D 三角柱（`coffinseal.shards3d`）、碎片縮小減量加快、待機殘留靜圖修（`enemy.idleTok`）、
  11LAB 飛棺音 `se_gk_coffin_fly`／歸位音 `se_gk_coffin_restore`（候選在 `resources/audio/se/_cand_gk_coffin/`，暫用 #1）、
  攻擊段改 `mon_gravekeeper_seal_wide_atk_v3`（飛棺 LOOP 加長）、`audio.SFX.playFrom`。
- -3208：Ray「不要模糊 用畫面震動好了」→ HITFX `gk_coffin_fly` 改 `base:'none'`（只放飛棺音），卡上 `hitShake` 四種都 heavy。
- -3209：Ray 確認「點棺不減 D 值」＝點棺不重設延時倒數（combat `coffin.setHooks.onTap` 拿掉 `resetIntervalDeadline`）。
- -3210：Ray「畫面要劇烈快速震動到棺落下」→ 命中起 `#app.coffinquake`（60ms 一循環、±16px）連震，棺落地（DROP_MS 260）收掉接 heavy。
- -3211：Ray「要天崩地裂那種震動」→ 連震改成 ±42px、旋轉 ±2.2°、放大 1.12；落地改接 0.95 秒由大到小的大餘震（`#app.coffinquake-end`，取代一般 heavy）。
- -3212/-3213：Ray「震動要含動作射棺全程」→ ENEMY_ATK 加 `fx:[{frame:1,type:'quake',on:1},{frame:36,type:'quake',on:0}]`（新 fx 類 `quake`，enemy.clipFx → combat.coffinQuake）；
  起手第 1 格連震到棺開始歸位（36）接大餘震；卡上 `hitShake` 拿掉（命中那記 heavy 會蓋掉連震）。⚠ fx 的 frame 0 不會觸發（step 先 i++），起手要寫 1。
- -3214：Ray「點錯會有石棺由上往下墜下遮住敵窗…三秒內快速點爆…裂痕程式跑」「這是 D 觸發動作」「沒點爆＝龍撞破石棺衝撞傷害」→
  `coffinseal.veilOnHit`（卡上 `coffinVeil:{taps:12, sec:3, on:['delay','wrong']}`）：#top 內 z5（血條／HUD／紅點／角落鈕在上）、cover 鋪滿、
  每點一下畫彈孔＋隨機裂痕（粗細長短、分岔）、打爆走 shards3d、超時 hooks.crash → enemyAttack(attack,'assault')。
  素材 `resources/fx/gk_veil/gk_veil_1~9.webp` 是 **GPT 九宮格 v2 的暫切**（GPT 兩次都回白底 RGB；本機用外框多邊形摳的，只供測試，定案後要 GPT 真 alpha 重出）。
  待辦：D 動作片（仰天射棺 KF `_cand/gk_seal_D_kf_up_v2.png` → Ray 確認 → 海螺）、龍撞破石棺的演出（也是海螺）。

### 聖印失效（gk_seal）-3215～-3219（12-05，陸戰副理自接）
- -3215 數字盤棺封改用程式彈孔＋隨機裂痕（同敵窗棺的 shotOn），拿掉裂痕貼圖。
- -3216 敵窗石棺完全蓋住敵窗（HUD／血條／紅點／角落鈕在上）。
- -3217 敵窗棺打爆那一瞬間播 R 段（`mon_gravekeeper_seal_wide_r_v1`＝atk_v3 第 36~60 格，不含射棺）。
- -3218 敵窗棺四邊各多出 12%（Ray：「震動會漏邊」，#top 裁掉多的）；**只剩 D 會蓋棺**（`coffinVeil.on:['delay']`）。
  M（點錯）改成 `ENEMY_MISS` 放 R 段、第 12 格結算＋敵回血（卡上 `missHeal:0.10`）。
- -3219 M 播放中再點錯不重播：打到前＝併進同一筆（n 下回 n×10%）；打到後還在播＝當場結算＋回 10%（`enemy.missPlaying`，通用）。
  敵窗棺蓋著時攻擊圈延後（`state.coffinVeilUp`，defense.scheduleAssault 讀；蓋下那一刻清掉場上的圈）；D 倒數照走、點棺不重設。
- -3220 Ray「上棺出的時候攻擊圈就要撤了」：D 一觸發就 `coffin.veilArm`（撤圈＋state.coffinVeilUp），棺沒蓋成由 veilOnHit 早退／8 秒保險收旗。
- -3222（12-06，Ray：「為什麼是大絕？我明明設定是 A」）：數字盤棺封改成 **A（主動攻擊圈）命中就封**，不再限門檻波（半血）大絕；`combat.enemyAttack` 拿掉 `fxKind==='ult'` 條件。
- -3223/-3224（12-06，Ray：「撞破棺跟撞完後撤接上」「gk_seal_biteR_hailuo_v1_cut 交件」「倒地也接上」「CRITICAL也接上」「R落地時要震動跟煙塵」）：
  · **撞破石棺** `mon_gravekeeper_seal_wide_crash_v1`（67 格 1344×768、24fps）＝撲 `gk_seal_lunge_wan17` 17 格（960×544 ×1.41 置中裁回）＋咬 `gk_seal_bite_hailuo_v1_cut` 19 格（去紫／alpha 版；第 6、7 格嘴裡那兩格是不透明底，原樣）＋後撤 `gk_seal_biteR_hailuo_v1_cut` 31 格。卡上 `coffinVeil.crashClip`：`hit:27`（咬合＝扣血）、第 59 格落地＝`shake heavy`＋`groundDust`。combat 的 `crash` hook 播它、onHit 扣血；撞棺扣血不落數字盤棺封（`_crashHit`）。
  · **倒地／爆擊**：直式 `crit_v1`／`down_v1` 原格複製成 `mon_gravekeeper_seal_wide_crit_v1`／`_wide_down_v1`，只換 box（腳底對齊待機、身高等比 ×0.491）。`ENEMY_DOWN.mon_gravekeeper_seal_wide`（`critStagger:true`、`crit:{dir}`）；`enemy.playCritStagger` 改讀 `crit || pre`。⚠ 直式與橫式不是同一張圖，切進來會跳一下（Ray 指定照接）。
  · D 改案（12-06 Ray：「向上噴棺不好畫 讓海螺給他振翅往上衝出畫面」）：海螺首幀＝`in_gk/kling_crash/start_idle0.png`，生成中。
- -3225（12-06，Ray：「gk_seal_Dfly_hailuo_v1_cut 交件 48格開始揚塵」）：D＝振翅往上衝出畫面 `mon_gravekeeper_seal_wide_delay_v1`（Ray 剪 27 格、24fps、1344×768）。`ENEMY_DELAY.mon_gravekeeper_seal_wide`：`hit:20`（龍出畫面＝敵窗石棺砸下）、第 13 格（原片 48）起揚塵（13／16／19 三波 groundDust）。⚠ 片子停在空畫面，石棺打爆後接 R、沒打爆接撞棺片（撲擊起手），龍從那裡回到畫面。
- -3226（12-06，Ray：「破牆用這個 gk_seal_bite_hailuo_v1_cut_dp_cut」）：撞破石棺改 `mon_gravekeeper_seal_wide_crash_v2`＝Ray 剪的破牆 10 格＋後撤 31 格＝41 格；`hit:6`（咬合）、第 33 格落地重震＋揚塵。拿掉撲擊起手（D 已飛出畫面，龍直接從鏡頭前衝進來）。v1 留著沒回收。

## -3227 守墓者・聖印失效（12-06 Ray 四點）
- 「倒地大小沒對上」：`mon_gravekeeper_seal_wide_down_v1/anim.json` box 改 [382,117,621,594]（照直式版倒地寬≈待機寬×0.95 重排，原本照身高對齊縮成 2/3 寬）。
- 「前撲沒去背」：海螺原片咬下段綠幕漸變成黑底 ⇒ crash_v2 第 3~9 格不透明。用 `tools/si_matting.py` 摳那 7 格另存 `mon_gravekeeper_seal_wide_crash_v3/`（其餘格同 v2）；`gk_seal.coffinVeil.crashClip.dir` 改指 v3。v2 留著沒回收。
- 「飛上去以後1秒才掉棺」：ENEMY_DELAY hit 20→14（實測棺 0.61s 出現，原 0.84s＋墜落 0.26s）。
- 「飛要有振翅音」：ENEMY_DELAY 加 windupSe:'se_dragon_flapaway'（借王座徘徊者振翅飛走）。

## -3228～-3229 守墓者・聖印失效（12-06 Ray）
- 「上棺是不扣血的 破牆才扣 下棺只要被命中就扣血」：combat.enemyAttack —— D／M 若會落敵窗石棺（coffin.veilEnabled）⇒ dmg=0；扣血只在 crash（kind 'assault'）。實測落棺 100→100、破牆 100→83。
- 「上棺把數字盤清掉也會碎」：buildGrid 的 coffin.clearAll(keepVeil) —— 換盤不收上棺（聖徒化／惡夢化才收）；只剩點 12 下（3 秒內）打爆或時間到撞破。
- 「影子不要打到牆上 影子只能在地上」：groundShadow.castOnFrame 吃卡上 castShadow.floor（#top 高比例）⇒ 地板線以上 clip-path 裁掉；gk_seal 設 floor:0.6。飛走時影子逐格被裁到全無。

## -3230～-3231 上棺規則（12-06 Ray 連續指示，取代 -3229 的「換盤不收」）
- 「換盤要碎」：buildGrid ⇒ coffin.veilBreakNow()（照打爆演：碎片＋R 段）；聖徒化／惡夢化照舊直接收。
- 「點一數字等於點棺3次」：tap 點對 ⇒ 上棺在就 coffin.veilTapBonus(3)，不打敵（12 下 ＝ 點對 4 格）。
- 「上棺在敵人就不扣血」：enemyDamage 開頭 coffin.veilActive() ⇒ return（同 farPhase）。
- 「上棺期間BR也是打在棺上…打碎後剩下的BR打在敵身上」：dualShot 上棺在 ⇒ veilTapBonus(1)，否則照常扣敵血。
- 「回復特效的圖層不要高過上棺」：.fx-heal-col／ring／p z 9/10 → 4（上棺 5）。
- 背景切地：已轉背景副理（每張戰鬥圖交 `<背景名>_floor.webp` 地面遮罩）；到件前 gk_seal 用 castShadow.floor:0.6。

## -3232～-3234（12-06）守墓者・聖印失效：飛棺震動縮小、只限敵窗
Ray「飛棺震動幅度在手機上太大　縮一點　並只限敵窗」
- `combat.coffinQuake` 改掛 `#top`（原 `#app`）；落棺震期間 `screenShake`（全畫面受擊震）讓位。
- `style.css`：`#top.coffinquake/-end` 只跑 `--tqx/--tqy` 兩個變數（@property），子層（除 #hud、#barsBlock）用 `translate` 讀它 —— 不蓋各子層自己的 animation／transform；背景用 `::before`（inset:0、background:inherit）同框一起震。幅度 42px＋旋轉 → 最大 12px、不旋轉。

## -3235（12-06）敵影改讀地面遮罩（全敵通用）
背景副理交 312 張 `<背景基底名>_floor.webp`（commit 9a8f94b3a）。
- `enemy.applyFloorClip`：`#enemyCastClip` 有遮罩就掛 CSS mask（center/cover，與 #top 背景同框），沒有才退回 FLOOR_TOP 水平裁切。
- 遮罩路徑 `floorMaskOf(背景網址)`：同目錄、小寫、先試去時段尾巴的基底名、再試原名；查到快取、查不到記 null。
- 有遮罩時卡上 `castShadow.floor`（gk_seal 0.6）不用，留作沒遮罩的退路。
- 實測 tomb_rotunda：遮罩＝地面（祭壇、牆、柱不算），對位正確。

- -3237（12-06，Ray：「古墓敵除了守墓者之外擊倒都走淨化」「修正擊倒後背景變黑幕的問題」「守墓者破牆攻擊要有煙霧」）：
  · 古墓 19 隻（kind:'multi'）卡上加 `purgeFx:1` ⇒ 擊倒走淨化；守墓者 gk_* 四張不加（照舊 deathFx:'quake'）。結算副標仍是 multi 那一句。
  · 擊倒後背景黑：會動的戰鬥背景（影片／程式層）底下不墊靜態圖，stopAll 當場拆掉 ⇒ 淨化／閉棺那幾秒上半全黑。改成 `enemy.freezeBattleBgVideo()`（停在當下那一格），真的收掉在 `combat.killBattleFrame`／`goHome`；下一場同背景會接回來播。
  · 守墓者 crashClip（破牆）：第 1 格灰石 smokeBurst＋rubble、第 6 格（咬合）再一團 smokeBurst。
- -3238/-3239（12-06，Ray：「守墓者聖印失效狀態有兩種模式 A跟D會互換」「以上兩個開場決定」「M 也會讓模式切換。此為場中決定」）：
  · 卡上 `adSwap:1`（只有 gk_seal）。`state.adSwap`：`enemy.setEnemy` 開場擲（各半）；模式一＝A 射棺（下棺、扣血）／D 飛起掉棺（上棺、不扣血），模式二＝對調。
  · 片子：`enemy.clipFor` 在 adSwap 時 atk↔delay 對調；石棺效果：`combat.enemyAttack` 的 `ck`（assault↔delay，撞破石棺 `_crashHit` 不換）。
  · M 翻面：M 片打到結算時翻一次；A／D 正在播時點錯（被吸收、不播 M）當場翻，同一支 A／D 片裡連點錯只翻一次（`enemy.adSeq`）。實測：模式二 A＝上棺、D＝61 格射棺片＋下棺；M 連三次 true→false→true；D 播放中連點錯兩下只翻一次。

- **守墓者 聖印失效→數不清 變身＝`mon_gravekeeper_seal_to_many_v1`**（12-06，Ray：「gk_seal_to_many_1x1_kling40_cut 交件」）：Kling 4.0 正方（首＝聖印 A、尾＝數不清 A）121 格，Ray 剪 48 格（kept 42~120 取 48 張，不停格）、24fps、`loop:false`，3.7 MB。
  · 鑰匙＝`mon_gravekeeper_many`（立繪 `enemy_gk_many`＝`mon_gravekeeper_many.webp`，畫布 1314×1550）。位置以**最後一格**對齊數不清待機 `mon_gravekeeper_many_idle_v2/` 的第 0 格（縮放 1.364、腳底與中線對齊）⇒ 播完接待機不跳。box `[-66,33,1216,1316]`（左右出畫布是正常的）。
  · 中段（約第 6~26 格）是爆開的煙／骨堆，**刻意碰滿畫框**（Ray 在 chk 看過照交）—— 敵窗會裁到邊。
  · ⚠ 第 0 格是**舊直式聖印 A**，與現在線上的寬版聖印（海螺 1344×768 空間）不是同一個生成空間：從聖印切進來那一下會換構圖。要接得順，程式端可在變身開始前先淡出聖印、或直接從變身片開始演。
  · **什麼時候播**：聖印失效 → 數不清 換形態那一刻（現行是直接換卡）。播完停在待機。
  · 鐵律 13：只由用到數不清的戰鬥載。

- **守墓者・數不清 光束攻擊（A＋R）＝`mon_gravekeeper_many_beam_v1`**（12-06，Ray：「光束是複數頭一起噴…直接用a圖給海羅加PROMPT」「海螺最後一張拿去WAN跑R」；剪好的是 `gk_many_beam_hailuo_h3_cut`＋`gk_many_beamR_wan_cut`）：
  · 前 47 格＝海螺 H3（A 當首幀，所有頭一起朝鏡頭噴白光束、往上掃），後 13 格＝Wan R（從海螺最後一格收回 A，960×544 換算回海螺 1344×768 同一空間），首尾接成 60 格、24fps、`loop:false`、不停格、無淡化，5.7 MB。
  · 鑰匙＝`mon_gravekeeper_many`（畫布 1314×1550）。位置以海螺第 0 格（＝A）對齊數不清待機 `mon_gravekeeper_many_idle_v2/` 第 0 格（縮放 1.593、腳底與中線對齊）；**最後一格＝A** ⇒ 播完接待機不跳。box `[-494,64,1647,1288]`（光束橫向出畫布是正常的）。
  · ⚠ Ray 的剪法從海螺第 51 格起（已經在噴），**第 0 格不是中立**：從待機切進來是一下直接開火。
  · **打到**：建議 `hit:26`（光束掃過鏡頭、整片白閃那一格）；第 2 格起光束就朝鏡頭打。Ray 未指定，程式端可依手感改。
  · ⚠ A 或 D 還沒定（數不清的 A／D／M 分配 Ray 未講）。
  · 鐵律 13：只由用到數不清的戰鬥載。

## 12-06 數不清（gk_many）A／M ＋ 光束破上棺 —— 已接（敵人動畫副理自己接，見 memory ground-enemy-owns-code）
- A＝`mon_gravekeeper_many_beam_v1`（60 格，hit 26）：`config.ENEMY_ATK.mon_gravekeeper_many`（上面那筆「A/D 未定」作廢，定為 A）。
- M＝`mon_gravekeeper_many_m_v1`（新交件，47 格＝Ray 剪的 `gk_many_beam_hailuo_h3_cut`，不含 R，hit 26）：`config.ENEMY_MISS.mon_gravekeeper_many`。
- 破上棺：卡上 `coffinVeil:{…, crashGlow:1, crashClip:{ dir:beam_v1, hit:26 }}` ⇒ 時限沒打爆時棺不立刻碎，棺後面放 A；
  同一批裂縫由髮絲細一路變粗外滲、中心一點白光擴散（像被光束打穿）、棺越抖越兇，第 26 格才碎＋扣血（`coffinseal.veilGlowCrash`；combat 的 `hooks.crash(pre)` 在打到那一格先叫 pre）。
- ⚠ 誰落棺（`on`）暫定 D，等 Ray 定。

## 12-06 數不清 舉爪擊地（A＋D）—— 已接
- `mon_gravekeeper_many_claw_v1`（36 格＝Ray 剪的 `gk_many_claw_join_cut`，Wan 960×544，box 照光束片同一套對位換算；第 14 格爪落地＝打到）。
- Ray「上棺下棺都用這個」：`ENEMY_ATK`／`ENEMY_DELAY` 的 `mon_gravekeeper_many` 都指它 ⇒ A 命中＝下棺、D＝上棺。光束 `beam_v1` 改成只當破上棺的 crashClip（上面「A＝光束」那筆作廢）。
- 「加煙塵 震動」：第 14 格 heavy shake＋groundDust＋灰石 smokeBurst，第 16 格再一團 groundDust。
- 「下棺一次掉兩個」：卡上 `coffinSeal:{ taps:5, count:2 }`（`coffinseal.sealOnHit` 讀 count，第二具晚 0.12 秒、不同欄）。
- 「上棺HIT數增加」：`coffinVeil.taps` 12→18（數字我訂的，要多少再說）。
- 12-06「M一樣會切換」：卡上加 `adSwap:1`（同聖印失效：開場擲模式、M 結算翻面，A/D 落棺效果對調）。

- **鐮臂掠飛者（地下湖）A＝飛近雙鐮劈下→快速飛遠＝`mon_uglake_sicklearm_side_atk_v1`**（12-11，Ray：「鐮臂掠飛者才是雙鐮劈下」「都是快速動作 快速飛遠」→ 剪 `uglake_sicklearm_kling40_v1_cut`「交件」）：Kling 4.0（首幀＝側面立繪縮 0.8 置中綠幕，無尾幀）121 格，Ray 剪 32 格（原片第 16～120 格挑 30 格，第 16、17 個各停 2 格）、24fps、`loop:false`，2.3 MB。
  · 立繪＝`mon_uglake_sicklearm_side.webp`（1536×1024）；box `[-370,-128,1906,1152]`、px `[1280,720]`（整張 Kling 畫面換算回立繪畫布；原片第 0 格主體框與立繪相差 ≤6px）。
  · 第 0 格已是轉身起飛中（原片第 16 格，非中立）；**最後幾格飛遠縮成小點、末格是空畫面** —— 播完牠已離場，回待機要由程式讓牠飛回來（同「一閃」的歸位另算）。
  · **打到＝第 16 格**（雙鐮交叉劈到最大、停 2 格）。
  · 還沒接進遊戲：地下湖這幾隻的程式在 `flight/index.html`，歸空戰副理。

- **縫翅刃蟲（地下湖）A＝邊轉身邊撲近→尾針螫→往下滑出畫面＝`mon_uglake_sewnwing_side_atk_v1`**（12-11，Ray：「縫翅刃蟲是尾針螫 都是快速動作」「轉身跟接近是同一個動作」→ 剪 `uglake_sewnwing_kling40_sting_v1_cut`「交件a 從81格起向下平移出畫面」）：Kling 4.0（首幀＝側面立繪縮 0.8 置中綠幕，無尾幀），Ray 剪 35 格（原片第 16～88 格）、24fps、不停格、`loop:false`。
  · 立繪＝`mon_uglake_sewnwing_side.webp`（1536×1024）；box `[-370,-128,1906,1152]`、px `[1280,720]`（原片第 0 格主體框與立繪相差 ≤9px）。
  · **第 29 格（原片 81）起美術已烘進往下平移**：每格位移 520×(k/6)² px（k=1~6，加速往下），第 34 格整隻出片子下緣、是空畫面。程式**不必再另做平移**，播完牠已離場 —— 回待機要由程式讓牠飛回原位。
  · **打到＝第 21 格**（尾針刺到最近、整片最大那一格，第 21～23 格尾針貼鏡頭）。
  · 第 0 格已是起飛中（原片第 16 格，非中立）。
  · 還沒接進遊戲：地下湖的程式在 `flight/index.html`，歸空戰副理。

## 12-12 地下湖類蟲第二批：側飛待機 5 支（敵人副理）
- `mon_uglake_{hornbeetle,tailhawk,rootgnat,barkwasp,budlantern}_side_idle_v1/` 共 5 支，Ray 剪過，24fps，loop:true。
- 格式與既有那 8 隻 `_side_idle_v1` 相同：canvas 1536×1024，anim.json 帶 box／px。
- 程式端要接：
  - 建敵人卡；
  - ASSETS 指向 `mon_uglake_<名>_side`；
  - `ENEMY_IDLE` 加一列；
  - 逐隻量取景。
- 詳見 `_uglake_spec.md` 的「類蟲第二批的側面飛行待機」。

## 12-12 吸根蚊（地下湖）吸血 I／A／R ＋ 音效（敵人副理 → 空戰副理接）
Ray：「把I跟A分開來 I是0到20 A是到120為止 然後一直loop 118 119 120 直到清盤觸發R R是121~133 播完一秒後再從畫面外飛入 程式接上跑一次看看 並讓11lab生個別動作音效」
來源：`out/enemy_atk/uglake_rootgnat_kling40_suck_hitfall_v1`（Kling 吸血片 0～120 ＋ Ray 剪的受擊掉落 21 格）。三支同一套對位：
立繪 `mon_uglake_rootgnat_side.webp`（1536×1024）、canvas `[1536,1024]`、box `[-563,-221,2046,1246]`、px `[1280,720]`、24fps。

| 段 | 資料夾 | 格數 | 怎麼播 |
|---|---|---|---|
| I | `mon_uglake_rootgnat_suck_i_v1` | 21（原 0～20） | `loop:true` 待機 |
| A | `mon_uglake_rootgnat_suck_a_v1` | 100（原 21～120） | 從頭播一次 → **停在第 97～99 格一直循環**（`holdLoop:[97,99]`＝原 118～120）**直到清盤** |
| R | `mon_uglake_rootgnat_suck_r_v1` | 13（原 121～133） | 清盤觸發，播一次（`loop:false`）；末幾格已掉出畫面 |

- **打到＝A 第 50 格**（`hit:50`＝原 71，針刺進去、第一滴血）；之後是吸血（腹部脹紅），所以吸血段的扣血／演出由程式決定從第 51 格起算。
- **R 播完等 1 秒 → 從畫面外飛回原位 → 接回 I**（同鐮臂／縫翅的「歸位另算」，飛回的方式程式定）。
- ⚠ `holdLoop` 是新欄位（播放器目前沒有）：要嘛播放器支援，要嘛程式自己在第 99 格之後回到 97。
- ⚠ 這組取代不了既有的 `mon_uglake_rootgnat_side_idle_v1`（一般側飛待機）—— 要不要用 I 換掉它，Ray 沒講。

- **吸血（12-12 Ray：「在蚊子被擊退前會一直吸取玩家HP並轉成自己HP」）**：A 第 50 格扎到之後到清盤觸發 R 之前，持續扣玩家 HP，扣多少就給吸根蚊回多少 HP。被擊退（R）就停。吸取速率由程式訂。
- 音效 Ray 定案：**都用 #1**。

**音效（ElevenLabs，候選在 `resources/audio/se/_cand_rootgnat/`，試聽頁 `tools/rootgnat_sfx_pick.html`）**——Ray 還沒挑，先接每組 #1：

| 時機 | 檔 | 備註 |
|---|---|---|
| I 期間 | `idle_buzz_loop_1.mp3` | 2 秒、可循環 |
| A 第 0 格 | `dive_1.mp3` | 2 秒，俯衝出畫再竄上來 |
| A 第 50 格（打到） | `grab_stab_1.mp3` | 1 秒，抓住＋扎針 |
| A 第 51 格起到清盤 | `suck_loop_1.mp3` | 1.5 秒、可循環 |
| R 第 0 格 | `hit_1.mp3` | 1 秒，中彈＋尖叫 |
| R 第 3 格 | `fall_1.mp3` | 1.5 秒，掉下去 |
| 飛回開始 | `flyin_1.mp3` | 1.5 秒 |

- ⚠ 鐵律 13：只由用到吸根蚊的那一場載。

- **骨蕨懸刺者（地下湖，`mon_uglake_spider_front`）噴絲＝`mon_uglake_spider_front_silk_v1`**（12-13，Ray 剪 `uglake_spider_silk_cut`）：Wan 待機→上方腹部往鏡頭折下（腳不動、身體抖），14 格（原 AB9 第 0,6,7,13,14,20,21,27,28,34,35,41,42,48 格）、24fps、不停格、`loop:false`。
  · 立繪 `mon_uglake_spider_front.webp`（1536×1024）；box `[266,-2,1002,1023]`、px 見 anim.json（第 0 格主體框對齊立繪）。
  · **絲由程式畫**（Ray：「絲給程式生」），從最後一格腹部尖端往鏡頭噴。
  · **收回＝`mon_uglake_spider_front_silk_r_v1`**（Ray 剪 `uglake_spider_silkr_cut`，「這個是回檔」）：B9→A9 33 格剪 6 格（原 0,7,14,17,21,28）、24fps、`loop:false`；box `[266,14,1002,1006]`（沿用 silk_v1 同一個 Wan 畫面換算；收回末格與噴絲首格主體框差 ≤1px）。
  · 播法：待機 → silk_v1（播完停在最後一格、程式噴絲）→ silk_r_v1 → 回待機 `mon_uglake_spider_front_crawl_idle_v1`。

- **尼莫・夢境戰 待機 I＝`man_nemo_dream_idle_v1`**（12-21，A.L. 剪 `nemo_dream_idle8_lowhop_cut`，照剪的原樣、沒有後製）：雙持 M1911 對鏡頭的小跳律動，兩腳離地約 50px。28 格、24fps、`loop:true`＝1.17 秒，1.5 MB。
  · 立繪 `resources/enemy/man_nemo_dream.webp`（1024×1536，新檔；動畫載到之前墊著用）；box `[-29.6,49.3,1058.8,1486.6]`、px `[636,893]`，見 anim.json。box 有負數（衣襬超出立繪左緣）。
  · **還沒接程式**：夢境戰的敵人卡還沒有。A／D／M／左右閃避還在畫關鍵格，到齊再一起接。槍火由程式放（圖上不畫）。

- **尼莫・夢境戰 D＝`man_nemo_dream_delay_v1`（左閃開槍）、M＝`man_nemo_dream_miss_v3`（右閃開槍）**（12-21，A.L. 交件 `nemo_hw_L_v2_cut`／`nemo_hw_R_v2_cut`；happy wan 一支片＋本機 Wan 補回待機，左閃第 22～24 格髮色修過）：各 30 格、24fps、`loop:false`，頭尾都接待機。對位與待機同一個換算（`tools/anim/deliver_nemo_dream.py`）。
  · **-3908：動作不綁觸發、輪著出（卡上 `admCycle`），受擊不清盤（`adWipe:false`）；全遊戲命中浮字「被擊中」拿掉。**
  · **已接程式（ver -3907）**：槍火＝玩家普攻同一份（fx `type:'muzzle', gun:'player'` → `combat.muzzleAtPoint`），D 第 9 格、M 第 7 格雙槍齊射，同一格算打到；受擊＝`HITFX.nemo_dual`（左右各一個彈孔）。
  · 敵人卡 `nemo_dream`、測試戰 `test_nemo_dream`。數值照抄 `vf_nemo`、背景暫借，都未定。**A＝`man_nemo_dream_atk_v4`（雙槍左右輪射六槍，後座版）**：射擊段本機 Wan 重跑（`nemo_fire4.sh`），取格見 `out/export/nemo_dream_A_six_cut_2/export.json`：就位 7 格、每槍 4 格（開火→彈起→回落→回瞄）×6、收回 8 格＝39 格 1.63 秒；第 7 格第一槍＝打到。三支的槍火都放大（k 1.9～2.2）。
  · D／M 槍聲：開火格與 +2 格各一聲 `em_shot`（約 83ms，「兩聲極近的槍響」）。
  · **左右閃避＝`man_nemo_dream_dodgel_v1`（19 格）／`man_nemo_dream_dodger_v2`（13 格）**（12-21，A.L. 剪 `nemo_dodge_L_v1_cut`／`nemo_dodge_R_v1_cut`，24fps）：一段到底，接在 `ENEMY_DODGE`，同索菈娜那一套（被擋下的那發演閃避＋MISS，隨機左右、不重複上一邊）；`parryBasic:0.66`（閃 66%、擋 33%，A.L. 定）。測試戰改鎖血、背景＝鏡湖碎石灘。
  · **硬接＝`man_nemo_dream_guard_v2`**（34 格，12-21，A.L. 剪 `nemo_guard_v1_cut`，24fps：擋→探頭→回待機）：接在 `ENEMY_DODGE.man_nemo_dream.guard.heavy`，`hold:[7,12]`，規則同米夏雙手硬擋（一次反擊只演一次，架槍那幾格繞到那把槍打完才探頭）。副武反擊一律硬接、不閃；普攻打進去的那一發與破防也演這支。A／D／M 都清盤（卡上 `mWipe`），D 間隔 +1 秒。
  · **-3919（12-22 A.L.）**：A、M 跳起開槍那幾格人物畫得比待機大 ⇒ 逐格縮回待機大小（腳底為軸，`tools/anim/rescale_nemo_dream.py`），檔名進到 atk_v4／miss_v2。**雙射（A 片）不清盤**：片上 `duel`＝射擊段（7～30 格）一直繞，清盤後打完手上那一槍直接接硬接（卡上 `clearGuard`：玩家每次清盤都放一次硬接；打死才走第 31 格收槍）；期間不出攻擊圈、延時不另跑、普攻不會被閃掉，第二輪起每輪扣 5（未定）。D／M 照舊清盤。
  · **-3921（12-22 A.L.）**：「右跳位移不夠」→ 右閃開槍 miss_v3、純右閃 dodger_v2 往右多推（最遠離待機約 280 單位，與左邊對稱）；「硬接的大小沒接上」→ guard_v2 縮回待機大小；「連射到硬接沒接上」→ 兩邊前後腳相反，補過渡片 `man_nemo_dream_join_v2`（本機 Wan `nemo_join_atk_guard.sh`，接在 `guard.heavy.join`）。
  · **-3922（12-22 A.L.）**：「火花落在他的槍上、跟射擊同一拍，前置幀太長就刪」→ 硬擋從第 3 格起播（`from`，槍已交叉），每一發的火花隨機落在兩把槍上（`guns` 折線）；清盤那次架上時自己迸火花；過渡片剪成 5 格（原片 2～6 格，0.13 秒）。

- **聖徒尼莫・X 擊落普攻**（12-27，A.L. 剪 `sd_I_x12_cut` 7／`sd_X12c_xhold_cut` 18／`sd_X12c_xback12_cut` 6）：✔ 已接（12-27 -3987）。接成一支 `man_nemo_saint_x_v1`（31 格，腳底錨到待機、整支同一個縮放），`ENEMY_DODGE.man_nemo_saint.guard.shoot`：被擋下的普攻播 X、交叉開火循環 7～24 撐 420ms、循環格兩把槍口各噴槍火＋`em_shot`。擊落率＝卡上 parryBasic 0.66（A.L.「擊落率是66%」）；命中＝卡上 `hitBlood` 在身體邊緣濺少許血（A.L.「命中的話會在角色邊緣飛濺少許血」）。工具 `tivot_wan/nemo_saint_x_anchor.py`。
- **聖徒尼莫・換彈 D（交叉段＋定格循環）**（12-26，A.L. 剪 `sd_I_cross_sm_cut`／`sd_Bk_hold_cut`，24fps；同一個生成空間對位，canvas 1024×1536 同待機 `man_nemo_saint_idle_v1`）：
  · **交叉＝`man_nemo_saint_rlcross_v1`**：5 格、holds `[1,1,2,1]`、`loop:false`。第 3 格＝GPT smear（kime 前一格），最後一格＝kime（雙槍交叉）。
  · **定格循環＝`man_nemo_saint_rlhold_v1`**：10 格、`loop:true`（髮飄衣飄，手與槍不動），接在交叉段最後一格後面繞。**程式畫彈匣在交叉的雙手上方旋轉**（A.L.：「彈匣大概跑不出來 後製處理」）。
  · **甩回＝`man_nemo_saint_rlsnap_v1`**（12-26，A.L. 剪 `sd_Bk_fling_join_cut`）：10 格、holds `[1,1,1,2,1,1,1,1,1]`、`loop:false`，接在定格循環之後播。內容＝蓄勢（雙槍交叉擋臉）→B→smear（kept 48，×2）→甩開→歸位 I。**甩開那一下（smear 格）程式同時清盤＋清 BR 值**（上彈）；播完接回待機。
  · 整段預覽：`tivot_wan/out/enemy_atk/nemo_saint_reload_full_v1`（交叉 5＋循環 10×3＋甩回 10）。
  · ✔ 已接（12-26 -3981，敵人副理）：三段合成 `man_nemo_saint_reload_v1`（35 格，腳底逐格錨到待機第 0 格）登記 `ENEMY_DELAY.man_nemo_saint`；第 3 格起 `magSpin` 畫兩顆旋轉彈匣（`resources/enemy/fx/nemo_mag_spinb_0~3.webp`，GPT 旋轉模糊四格），第 28 格 `reloadSnap`＝清盤＋破防值歸零（M 借用時不清）。實測 test_nemo_saint 通過。
- **聖徒尼莫・甩鍊攻擊**（12-27，A.L. 剪 `nemo_saint_holster_v2_cut` 7／`nemo_saint_whip_join_v1_cut` 16，24fps）：交件 `man_nemo_saint_chain_v1`（23 格、`loop:false`，同一空間對位、腳底錨到待機 `man_nemo_saint_idle_v1` 第 0 格，canvas 1024×1536）。
  · 0～6＝收槍蹲下（蹲下的瞬間雙手往後把槍收回腰後，A.L.：「槍是收在腰後」）；7～22＝抓鍊→扭腰甩鍊→前景鍊條持續捲動。
  · ⚠ **第 6→7 格之間要程式補**：鍊條從地面沙土中被拉出來（遮罩＋揚塵，A.L.：「前置到 V5 是從地面沙土中拉出鐵鍊 這個應該用程式能解決」）。目前第 7 格鍊條是直接出現的。
  · 攻擊判定、槍棺從畫面外橫掃入（速度模糊）、滿板後本體維持 I 大小：⬜ 未接。

### 聖徒尼莫 D＝甩鍊（12-27 已接）
- `ENEMY_DELAY.man_nemo_saint` → `man_nemo_saint_chain_v2`（A.L. 剪 chain_v1_cut 16 格＋第 16～24 格重播捲動段，25 格）；舊換彈片搬到 `ENEMY_MISS`（M，不清盤／不清 BR）。
- **12-28 換成 `man_nemo_saint_chain_v4`（✔ 已接，敵人副理）**：A.L. 剪 `nemo_chain_kling_v1_cut`（Kling 4.0 三關鍵格一鏡到底）38 格，前面接 chain_v3 第 0～3 格（收槍蹲下抓鍊）＝42 格、24fps，只播前 35 格。拉起鐵鍊 → 撲到近景甩 → 拉遠甩出；鐵鍊片子裡就斜跨全景，不再用 `chainLines`。第 31 格槍棺（size 6、380ms，整個遮住人，換回待機藏在裡面，**不做 R**）、第 34 格打到＋重震；揚塵 `rate:3`（散得快，近景撲來前散掉）。下面兩條是 v2／v3 的舊紀錄。
- 第 6 格起 `chainLines`：程式畫斜跨全景的捲動鐵鍊（`fx/nemo_chain_strip.webp`）；跑 0.7 秒後第 23 格 `coffinSweep` 槍棺（`fx/nemo_coffin_sweep.webp`，size 2.4、-34°）沿鐵鍊角度掃過；第 24 格打到＋重震。
- 鍊條出土（第 2→3 格）暫用揚塵，遮罩出土未做。
