/* ============================================================================
 *  script/enemies.js — 敵人資訊標準卡（唯一資料來源，ver -794 由 config.js 抽出）
 *  ---------------------------------------------------------------------------
 *  原本住在 config.js 的 GAME_CONFIG.enemies；為了方便單獨編修怪物數值抽成獨立檔
 *  （Ray 指定）。config.js 頂部 `import { ENEMIES }` 後照舊掛成 `enemies: ENEMIES`，
 *  所有讀取端（modules/enemy.js·combat.js·inspector.js 的 `GAME_CONFIG.enemies[key]`）
 *  一律不變。
 *  ⚠ 純資料檔，不 import 任何東西（不會與 config 成環）；`image`/`sound`/`entrance`
 *    這些是字串鑰匙，執行期才由 config 的 `asset()`／ASSETS 解析。
 *  ⚠ 大地圖的**刷新規則**（稀有度/登場 stage/陸域限定）不在這裡，在
 *    flight/index.html 的 ENEMY_KINDS（兩邊註解互指）。
 * ========================================================================== */
export const ENEMIES = {
    /* ⚠⚠ 敵人卡的兩個統一欄位（ver -495，Ray 指定「敵人卡統一加上」）：
       `story`         ＝ 這一隻的場次是不是**劇情戰**（1/0）。發起端明確宣告的
                         （飛行交棒的 `scripted`）優先；沒宣告（城鎮／腳本插入戰）
                         才讀卡上這一格。判定只有一處：combat.startGame →
                         `state.storyBattle`（§6.5.2，ver -493）。
       `counterStagger`＝ **反擊硬直**（1/0，Ray：「預設為 1，0 的話就算被反擊
                         延時計時也不會歸零」）：被反擊（weaponCounter 真的開火）
                         時延時懲罰計時**退回一半**（ver -2618，Ray：「應該清1/2」；成數 tuning.counterStaggerClear）。判定在 defense 的 staggerOnCounter。
       `tapDelayClear` ＝ **普攻減延時**（0~1，ver -2834，Ray：「1 是全清，0.8 是清當前延時條的
                         80%，以此類推，預設都先用 0.8」）：每點對一格，延時計時**已經走掉的那一段**
                         退回這個成數。卡上沒寫＝ `tuning.tapDelayClear`。判定在 combat 的 `tapEaseDelay`。
       `boss`          ＝ **這一隻是不是 Boss**（1/0，ver -1024，Ray：「為敵人卡加上
                         boss=1 或 0，boss 經驗 2 倍錢 2.5 倍」）。
                         倍率在 `config.rating.bossMul`（鐵律 1），判定與相乘只有
                         `inspector` 的 `bossMul()` 一處（鐵律 7）。
                         ⚠ 連戰整段以**收段那一場**（帶 `sessionEnd` 的那隻）為準
                           —— 結算是那一場的事（§0.5：局＝一次結算）。
                         ⚠ 它與 `state.inIntruderFight`（挑戰的亂入 Boss）是兩件事：
                           那是試玩版那條線的旗，這是**卡上的性質**。
                         ⚠⚠ **ver -1024 先把 57 張全部填 0** —— 哪幾隻是 Boss
                           由 Ray 指定（改這一格，或在 enemies.xlsx 的「Boss」欄改）。
       `riseFx`       ＝ **降臨特效**（1/0，ver -1615 開的旋鈕；-1670 統一到每張卡）。
                         1 ＝這一隻一定演降臨，**不管它是什麼 `kind`**；
                         0 ＝照 `kind` 判定（`ENTRANCE_KINDS`＝禍魘／聖徒／船／空）。
                         判定只有一處：`modules/enemy.js` 的 `isRise()`。
                         ⚠⚠ 它與 `kind` **刻意分家**：`kind` 同時管降臨、淨化與結算
                           副標，而「要降臨但不要淨化」是真實需求（守墓者 `gk_*`：
                           「沒有淨化反應，那東西沒有死」那句台詞要繼續成立）。
                           反向的那一格是 `purgeFx`（分類不給淨化、但我要淨化）。
                         ⚠⚠ **ver -1670 把沒有那一行的 66 張補成 0** —— 不是為了整齊：
                           `tools/enemies_xlsx.py` 的匯入是**就地改值**，卡上沒有那一行
                           它就改不到（只會列進 skipped）⇒ 表上那一欄會是「改了沒用」。
                           每張卡都有，「降臨」欄才真的編輯得動（同 boss 的 ver -1024）。
       四格**每張卡都要寫**（統一），程式端沒寫時的預設：story 走發起端／true、
       counterStagger＝1、boss＝0、riseFx＝0。 */
    faceless: {
      name:'地下聖徒_A',        // UI 只顯示底線前的「地下聖徒」；底線後（_A）僅供作者辨識、不顯示
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      /* 聖徒系列的結算副標是「已擊殺」（ver -432，Ray 指定）。⚠ 對照表在 i18n 的
         `result.winSubBy`，這裡只標這一隻是哪一類（鐵律 1）。三種聖徒同一類。 */
      kind:'slay',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'D',
      stageScale:1,
      stack:1,
      brBonus:0.5,
      image:'enemy_faceless',   // 立繪鑰匙（見最下方 ASSETS）
      hp:440,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,// 大絕蓄力秒數；null＝沿用 tuning.chargeSeconds（逐怪可覆寫）
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      // 攻擊音（依 kind：ult＝大絕命中/不完美防禦格擋、delay＝太慢、wrong＝按錯）。鑰匙對應 ASSETS。
      /* 延時懲罰 5 秒（ver -458，Ray：「除了槍之魔女以外的敵人都先預設 5 秒」）。 */
      delayPenalty:{ seconds:5 },
      entrance:null,                   // 登場音（卡上覆寫）；無則 null
      special:[],      // 特殊行動預留（本版不實作邏輯，僅保留結構）
      // v16：每盤格數手動覆寫（index 對應第幾盤，0-based；null／缺項＝用預設規則：第三盤起 16 格）。
      //      作者日後可逐怪逐盤填數值微調難度，例：[9,9,16,16,20]。聖徒化 25 宮格不受此影響。
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      // v17.2：受擊特效三件套（delay＝延時懲罰／wrong＝按錯懲罰／ult＝大絕）。逐怪可各自設定。
      //   type 可用：'claw'（爪痕，可設 count 幾道）／'blood'（血痕）／'bite'（齒痕）／
      //             'bullet'（彈痕/玻璃碎裂）／'slash'（紅刀痕濺血）。
      /* ver -2847：換成巨型聖徒造型＋A 爪撲／M 上勾拳／D 直拳三支動作片（敵人線 -2845 交件），受擊跟著動作走
         （Ray：「拳頭受擊用 impact 效果 透明那個」＝迎面衝擊模糊、「爪擊用多道爪」）。
         舊的 delay 血痕／wrong 刀痕／assault 牙印（-762）是沒有動作片時的配法。 */
      hitFx:{
        delay:'ugsaint_punch',    // 延時＝直拳朝鏡頭 → 迎面衝擊模糊
        wrong:'ugsaint_punch',    // 點錯＝上勾拳 → 迎面衝擊模糊
        assault:'ugsaint_claw',   // 攻擊＝爪撲 → 四道斜劈爪痕
      },
    },
    // ── 教學專用敵：訓練用聖徒（僅教學戰載入，不進 lineup）──
    //    tutorial.enemyKey 指到這筆；戰鬥數值大多被教學規則覆寫
    //    （攻擊一律 tutorial.enemyAtkDamage=2、總血 tutorial.enemyHp=500），
    //    hp/attack 仍填保底值。立繪：Saint_TR_CI。
    trainee: {
      name:'訓練用聖徒',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      kind:'slay',                   // 聖徒系列＝已擊殺（ver -432）
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'E',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_trainee',    // → resources/enemy/saint_tr_neutral.webp（ver -2520）
      fit:{ pos:'50% 0%', scale:0.64, shiftY:-0.09 },   // ver -1883 敵立繪編輯面板
      bg:'../enemy/saint_tr_bg',   // 戰鬥背景（ver -2520，美術交的空走廊；檔在 resources/enemy/，走 bgUrl 的根目錄相對路徑）
      hp:100,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:10,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,         // 沿用 tuning.chargeSeconds
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      delayPenalty:{ seconds:5 },   // 5 秒（ver -458，非魔女的預設）
      entrance:null,                   // 登場音（卡上覆寫）；無則 null
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'claw',
      },
    },
    /* ══ 固定立靶（ver -396，Ray 交件 `Dart_timeattack`）══
       打靶場的**計時挑戰**用靶。⚠ 它不是「弱到打不痛人」的怪 —— 它**根本不攻擊**：
       那件事由戰鬥卡的 `timeAttack` 關掉整條攻擊路徑（見 config.battles.range_trainee），
       不是靠把 `attack` 調成 0（調成 0 的話大絕紅點、延時懲罰、蓄力槽照樣會演）。
       ⚠ `attack` 仍留一個值只是為了資料完整；沒有任何一條路會讀到它。 */
    dart_target: {
      name:'固定立靶',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      /* 結算副標的用詞（ver -432，Ray：「『靶』為已擊破」）。⚠ 對照表在 `i18n` 的
         `result.winSubBy`，這裡只標這一隻是哪一類（鐵律 1）。 */
      kind:'target',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'E',
      atype:null,
      stageScale:1,
      image:'enemy_dart_target',     // → resources/enemy/dart_timeattack.webp
      hp:300,                        // Ray 指定
      attack:0,
      atkInterval:null,
      assaultEvery:[2,4],                 // 一般攻擊的頻率（秒）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      entrance:null,                   // 登場音（卡上覆寫）；無則 null
      special:[],
      boardGrids:[9,9,9,9,9],
      hitFx:{
        /* ⚠ 沙袋靶不噴血：受擊只有**碎屑**（沿用 slash 的刀痕當彈著），
           大絕與延時的特效根本不會演到（它不攻擊）。 */
        delay:'slash',
        wrong:'slash',
        assault:'slash',
      },
    },
    /* ══ 蕃茄人11號（ver -858，Ray：杰羅的自動人型靶）══ 同固定立靶（圖用
       Ray 交件的 Dart_counter，ver -862），但**會攻擊**：戰鬥卡 timeAttack.assaultOn 放行排程
       （assaultEvery 3 秒一發），被打中＝碼表 +3 秒（combat.enemyAttack 的
       hitPenaltySec 分支）—— 不扣血，罰的是時間。 */
    sv_dart: {
      name:'蕃茄人11號',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[2,3],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'target',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'E',
      atype:'P',
      stageScale:1,
      image:'enemy_dart_counter',    // 蕃茄人11號自己的圖（ver -862，Ray 交件 Dart_counter.webp）
      hp:300,
      attack:1,                      // 不會真的扣到血（timeAttack 擋在 enemyAttack）
      atkInterval:null,
      assaultEvery:[3,3],                // Ray：「3 秒發動一次攻擊」
      assault:{ count:1, gap:0 },
      entrance:null, special:[],
      boardGrids:[9,9,9,9,9],
      hitFx:{ delay:'blunt', wrong:'blunt', assault:'blunt' },
    },
    // ── 連戰第二隻（局內序列第二敵）：巨型聖徒。完全獨立一筆，非沿用 faceless。 ──
    //    非 Boss（不填 ult/delayPenalty/wrongPenalty → 普通怪走預設：單發大絕、無半傷減時）。
    //    差異：血更厚（300）＋攻擊更密（蓄力 4×1/1.2≈3.33s）；單擊傷害同一般值。
    facelessgiant: {
      name:'巨型聖徒',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      kind:'slay',                   // 聖徒系列＝已擊殺（ver -432）
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_facelessgiant',   // 內嵌立繪鑰匙 → resources/enemy/saint_gt_ci.webp
      // 取景：主體在圖面右下（撲擊構圖），cover 裁切錨點右移下移——爪/頭/軀幹全入鏡
      fit:{ pos:'62% 78%' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:2.33,              // 大絕蓄力秒數：4×(1/1.2)≈3.33 → 攻擊更密（比第一隻高 20%）；ver -3087 Ray「所有怪的縮圈速度減1秒」→ 2.33
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      delayPenalty:{ seconds:5 },    // 5 秒（ver -458，非魔女的預設）
      entrance:null,                   // 登場音（卡上覆寫）；無則 null
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{                        // 自帶獨立三件套（巨型聖徒風味：大絕爪數加重為 4）
        delay:'blood',
        wrong:'slash',      // 按錯 → 紅刀痕濺血
        assault:'bite',       // 攻擊（一般圈）→ 牙印（ver -762，同地下聖徒）
      },
    },
    /* ══ 森住民（man_sorana，ver -744，Ray 的卡：「數值用巨型聖徒，攻擊減半，
       延時快一秒。攻擊特效，延時同貝琳妲的 dagger，其他同巨型聖徒」）══════════
       ⚠ 巨型聖徒那一張**逐欄抄**、只動三格（鐵律：卡上寫絕對值就存絕對值）：
         attack 45→22（減半，取整——同娜塔莉那一次的取法）
         delayPenalty.seconds 5→4（延時快一秒）
         hitFx.delay／sound.delay → 貝琳妲的「dagger」語彙（slash 特效＋em_dagger 音）
       ⚠ `kind:'human'`：她是人，不吃降臨／淨化那一套，結算副標「已擊敗」。
       ⚠ 立繪暫用索菈娜的 SI（見 ASSETS enemy_man_sorana）—— 等 Ray 的戰鬥圖。 */
    man_sorana: {
      name:'森住民',
      story:1, counterStagger:1, boss:0,
      castShadow:{ squash:0.3, skew:-38 },   // 投影壓扁成幾成高、往哪邊斜（度；負＝往右上倒）
      tapDelayClear:0.5,   // 普攻（點對一格）只清當前延時條的 50%（ver -2836，Ray：「把她的延時清條改成50%」「是普攻那個」）
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0.3], '萊福槍':[0,0.5] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:1, hp:40, count:2, atk:10, gap:0.4, cd:4 },   // 血 ≤40%：每 0.4 秒丟一顆、連丟 4 顆、每顆打 22、然後歇 4 秒
      /* ⚠ `atk:22` ＝她原本的一般攻擊力（ver -939 之前大絕的圈就是吃 `attack`）——
         寫出來只是把原行為明文化，不是調數值。要讓大絕更痛就改這一格。 */
      kind:'human',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sorana_guard',   // ver -2831 定版（Ray：「索菈娜整組定版」）：待機／撲斬／飛刀／三閃避／格擋都是這張 guard 立繪的動畫（config.ENEMY_IDLE／ATK／DELAY／DODGE 的 sorana_si_guard）
      entrance:'vo_sorana_pack',   // 敵立繪一出現就播（ver -818，Ray）——她是 human 不吃降臨，另掛登場音
      fit:{ mode:'contain', pos:'50% 100%', scale:0.84, shiftY:-0.05 },   // ver -2831：guard 立繪全身入框
      parryBasic:0.7,   // 普攻有效率 30%（Ray 11-19）：擋下的 70% 演閃避（MISS）、有效的演格擋；反擊同率（ver -2817）
      bg:'../enemy/sorana_battle_bg_v3', bgLock:true,   // 湖上甲板（ver -2822 GPT 重畫＋背景副理程式水面／雲）
      hp:270,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:2.33,
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      /* ══ 大絕（ver -760，Ray 的敵攻四態實驗卡：「她 hp30% 以下時會同時出現
         四個攻擊圈」）══ hp 門檻＋具名行為（defense 的 ULT_ACTS）。
         ⚠ `noStack`＝一**波**清完才有下一波（不寫的話下一次排程會在殘圈上再疊
           四顆，實測疊到 8）—— 這是我補的節奏判斷，要改掉直接拔。 */
      noStack:true,
      delayPenalty:{ seconds:4 },    // 快一秒（巨型聖徒是 5）
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'sorana_knife', wrong:'sorana_knife', assault:'sorana_slash' },   // ver -2831 定版：DM＝飛刀（不放刀痕，音效同共鬥）、A＝撲斬刀痕（跟動畫同斜角）
    },
    /* ══ 禍魘娜塔莉（ver -671，Ray 交稿）══════════════════════════════════
       「數值與模式同巨型聖徒，攻擊力減半，HP900。」
       ⚠ 所以這張卡是**巨型聖徒那一張**逐欄抄過來、只動兩格 —— 不寫成
         「基礎 × 倍率」（鐵律：卡上寫絕對值就存絕對值，§6.5.2）。
       ⚠ `kind:'harm'` ＝禍魘：吃降臨與淨化那一套演出，結算副標是「已淨化」。 */
    nightmare_natalia: {
      name:'禍魘娜塔莉',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:1, hp:40, count:2, atk:12, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'A',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_natalia',         // → resources/enemy/mon_natalia.webp?v=3
      fit:{ pos:'50% 30%' },
      hp:510,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:21,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:2.33,              // 以下全部同巨型聖徒
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      delayPenalty:{ seconds:5 },
      entrance:null,                   // 登場音（卡上覆寫）；無則 null
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{   // -2476 Ray「DM 都用爪擊，受擊特效也是」：三種一律三爪
        delay:'claw',
        wrong:'claw',
        assault:'bite',   // -2478：撲咬＝攻擊（爪擊只給延時／點錯）
      },
    },
    /* ══ 羅賽爾廢城・南壘門（ver -1839）══ 數值照 `nightmare_natalia` 整張抄，只換名字與 story:0（固定怪不是劇情戰）。
       北方泊地那一場照舊用原卡（改原卡的名字會把那一段一起改掉）。 */
    dm_lost_guardian: {
      name:'逝去的守護者',   // ver -1839 Ray：羅賽爾廢城南壘門的夢魘娜塔莉「更名為逝去的守護者」
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:1, hp:40, count:2, atk:12, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'A',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_natalia',         // → resources/enemy/mon_natalia.webp?v=3
      fit:{ pos:'50% 30%' },
      hp:510,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:21,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:2.33,              // 以下全部同巨型聖徒
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      delayPenalty:{ seconds:5 },
      entrance:null,                   // 登場音（卡上覆寫）；無則 null
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{   // -2476 Ray「DM 都用爪擊，受擊特效也是」：三種一律三爪
        delay:'claw',
        wrong:'claw',
        assault:'bite',   // -2478：撲咬＝攻擊（爪擊只給延時／點錯）
      },
    },
    // 亂入怪（無傷 45 秒內通關才會出現）— 先用同一隻怪測流程，正式再換
    intruderEnemy: {
      name:'亂入者 · ???',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      image:'enemy_faceless',
      tier:null,
      atype:null,
      stageScale:1,
      hp:400,
      attack:50,
      atkInterval:null,
      assaultEvery:[2,4],                 // 一般攻擊的頻率（秒）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      delayPenalty:{ seconds:5 },    // 5 秒（ver -458，非魔女的預設）
      entrance:null,                   // 登場音（卡上覆寫）；無則 null
      special:[],
      boardGrids:[9,9,9,9,9],   // v16：每盤格數手動覆寫（同上，聖徒化不受影響）
      hitFx:{                        // 佔位卡的預設三件套（沿用地下聖徒風味；triggerIntruder 載入真正的怪會整組覆寫）
        delay:'blood',
        wrong:'slash',
        assault:'bite',
      },
    },
    // ── 槍之魔女（Boss）v17：S 評價後遭遇的隱藏 Boss ──
    witch: {
      name:'槍之魔女',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0.3], '霰彈槍':[0,0.3], '萊福槍':[0,0.3] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:1, hp:20, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      kind:'human',                  // 槍之魔女是人類 → 已擊敗（ver -432，Ray 指定）
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'S',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_witch',      // 立繪鑰匙（附圖）
      hp:610,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:25,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,         // 大絕蓄力窗口（紅圈縮放時間）；null＝沿用 tuning.chargeSeconds
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:2, gap:1 },   // 一般主動攻擊：一次先後出 2 顆、間隔 1 秒（Boss；ver -801 由舊 ult.shots/gapMs 轉）
      entrance:null,                   // 登場音（卡上覆寫）；無則 null
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      delayPenalty:{ dmgScale:0.5, timeDelta:-1 },           // 延時懲罰：攻擊力為一般怪一半、時限減 1 秒
      // v17.2：受擊特效 —— 大絕/延時走彈痕（玻璃碎裂），按錯改紅刀痕濺血
      hitFx:{
        delay:'bullet',   // 延時 → 彈痕＋槍聲（bullet→em_shot）
        wrong:'dagger',                           // 按錯 → 紅刀痕＋匕首音（dagger）
        assault:'witch_revolver',   // 大絕 → 大彈痕＋左輪（專屬）
      },
    },
    /* ══⚠⚠⚠ 尼莫（ver -1524，Ray 的 Stage10-A 稿）══════════════════════════
       > Ray：「Man_nemo **模板照槍之魔女**，攻擊力到 50%」
       ⚠ 所以這一張是**照 `witch` 抄的**，只改四件：名字／立繪／`kind`／`attack`。
         其餘（hp、大絕、盤面、延時懲罰、受擊特效、副武器調整）一個數字都沒動 ——
         「模板照槍之魔女」就是這個意思。
       ⚠⚠ **`attack` 45 → 22**（50%，取整）。Ray 說的是「攻擊力」單數 ⇒
         **只動這一格**；`ult.atk`（20）與 `delayPenalty` 照樣沿用模板。
         ⚠ 要連大絕一起減半就改 `ult.atk`，說一聲。
       ⚠ `kind:'human'` ⇒ 結算副標是「已擊敗」（同槍之魔女／賞金獵人，§6.5.2 那張表），
         而且**不吃降臨／淨化那一套特效**（那是禍魘與聖徒系列的，§6.5.4.4）。
       ⚠ `story:1` ＝劇情戰（戰敗回捲；這一場另外寫了 `allowLose`，見 `config.battles`）。 */
    nemo: {
      /* ⚠ ver -1570（Ray：「尼莫初戰時不要顯示名字，用『？？？』，評價也是」）——
         這一場是他**初登場**，玩家還不知道他是誰（腳本那一段也是 `NEMO_X`＋剪影）。
         ⚠ 結算副標（「？？？ 已擊敗」）讀的是同一格，所以「評價也是」自動成立。
         ⚠ 這張卡**只有 `lk_nemo` 在用**；日後他再上場要顯示本名，
           就另開一張卡（不要在這裡改回去 —— 初戰那一場永遠是「？？？」）。 */
      name:'？？？',
      story:1, counterStagger:1, boss:0,
      /* 語音（ver -1920，Ray）：開戰 play／玩家受擊三句輪播／玩家戰敗 bulletrain／戰勝 win（播法見 enemy.js 的 playHitVoice）。 */
      hitVoice:['vo_nemo_slow1','vo_nemo_slow2','vo_nemo_feint'],
      loseVoice:'vo_nemo_bulletrain', winVoice:'vo_nemo_win',
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0.3], '霰彈槍':[0,0.3], '萊福槍':[0,0.3] },
      openAssault:[1,2],
      ult:{ on:1, hp:20, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_nemo',
      /* ⚠ ver -1565（Ray：「尼莫戰讓他站稍遠一點，應該是圖稍縮 上移 全身入鏡
         但不要太上面」）：`contain` ＝全身入鏡（預設的 `cover` 會把他裁掉）；
         `scale` 縮到 86% ＝站遠一點；`shiftY` −0.05 ＝往上挪五分之一格。
         ⚠ 三個都是**看畫面調的**，不是量出來的 —— 覺得還是太近／太高就動這三個數字。 */
      fit:{ mode:'contain', pos:'center bottom', scale:0.86, shiftY:-0.05 },
      hp:270,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:2, gap:1 },
      entrance:'vo_nemo_play',
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      delayPenalty:{ dmgScale:0.5, timeDelta:-1 },
      hitFx:{
        delay:'bullet',
        wrong:'dagger',
        assault:'witch_revolver',
      },
    },
    /* ══ 尼莫・薇拉馮德夜襲（ver -2269，Ray 的《薇拉馮德_夜襲_台詞差分》）══
       `nemo` 那張是初戰「？？？」專用（見那張的註解：日後再上場另開一張），這一張＝**照抄**、只改 `name`。
       ⚠ 數值暫用初戰那一組（Ray 還沒給這一場的卡）。 */
    vf_nemo: {
      name:'尼莫',
      story:1, counterStagger:1, boss:0,
      /* 語音（ver -1920，Ray）：開戰 play／玩家受擊三句輪播／玩家戰敗 bulletrain／戰勝 win（播法見 enemy.js 的 playHitVoice）。 */
      hitVoice:['vo_nemo_slow1','vo_nemo_slow2','vo_nemo_feint'],
      loseVoice:'vo_nemo_bulletrain', winVoice:'vo_nemo_win',
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0.3], '霰彈槍':[0,0.3], '萊福槍':[0,0.3] },
      openAssault:[1,2],
      ult:{ on:1, hp:20, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_nemo',
      /* ⚠ ver -1565（Ray：「尼莫戰讓他站稍遠一點，應該是圖稍縮 上移 全身入鏡
         但不要太上面」）：`contain` ＝全身入鏡（預設的 `cover` 會把他裁掉）；
         `scale` 縮到 86% ＝站遠一點；`shiftY` −0.05 ＝往上挪五分之一格。
         ⚠ 三個都是**看畫面調的**，不是量出來的 —— 覺得還是太近／太高就動這三個數字。 */
      fit:{ mode:'contain', pos:'50% 100%', scale:0.76, shiftY:-0.03 },
      hp:270,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:2, gap:1 },
      entrance:'vo_nemo_play',
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      delayPenalty:{ dmgScale:0.5, timeDelta:-1 },
      hitFx:{
        delay:'bullet',
        wrong:'dagger',
        assault:'witch_revolver',
      },
    },
    /* ══ 米夏（ver -1957，Ray 交辦）══════════════════════════════════════════
       > Ray：「用 fight 當初始立繪，攻擊頻率用 nemo，攻擊特效是延時斬、按錯斬、
       >   大招是 Misha attack 像殘影一樣脈動彈出＋斬，S rank，普攻無效，射出的子彈
       >   會被銀色刀光擋下，該特效定義為『劈落』」「劈落在畫面顯示字樣跳 guard」
       · 立繪 `enemy_misha` ＝ SI 的 `misha_si_fight` 複製過來的（man 編碼）。
       · **攻擊頻率抄尼莫**：`assaultEvery [2,4]`／`assault 2 顆隔 1 秒`／`atkInterval null`
         ——剛好就是速度型（`atype:'S'`）的頻率，所以基準工具重算也不會動到它。
       · **S rank** ＝ `tier:'S'`；hp／attack 照 `tools/enemies_baseline.py` 的公式
         （S×速度型：100×1.5⁵×0.8→610、10×1.2⁵→25）。
       · **普攻無效**＝ `parryBasic:1`（劈落，見 `enemy.setEnemy`／`combat.parryNow`）——
         打得動牠的只有反擊、雙槍破防、聖徒化追打。
       · **「大招」＝一般攻擊**（Ray 更正：「大招是普攻」）⇒ `hitFx.assault:'misha_attack'`。
         `ult`（血 ≤20% 的門檻波）沒寫自己的特效 ⇒ 退回 assault，一樣是殘影＋斬。
         ⚠ `ult` 的開關、門檻與顆數照尼莫那張抄（Ray 沒給）。
       · ⚠ 沒寫到的我自己填的：`story:1`（主線的米夏戰）、`boss:0`（填 1 會再 ×1.2）、
         `delayPenalty` 5 秒（全卡預設）、`weaponMod` 全 0。 */
    misha: {
      name:'米夏',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      bgm:'bgm_havoc',   // 米夏戰（ver -1973，Ray：「米夏戰 bgm：PerituneMaterial_Havoc_loop」）—— 掛在卡上，哪一場打米夏都吃到
      parryBasic:1,   // 劈落：普攻整發無效、改演銀色刀光＋浮字 GUARD（ver -1957）；⚠ 暴擊打穿（ver -2012）
      /* 語音（ver -1964／-1967 第二批）：一串＝輪播；全部走敵人的語音閘（播放中不疊下一句）。 */
      parryVoice:['vo_misha_guard1','vo_misha_guard2','vo_misha_guard3','vo_misha_guard4','vo_misha_guard5'],   // 普攻被劈落
      parryVoiceEvery:[7,9],   // 劈落 7~9 次才出一句（ver -2005，Ray：「米夏防禦語音太密，防 7~9 次出一次」；取代 -1966 的 50% 機率）
      assaultVoice:['vo_misha_attack','vo_misha_attack2','vo_misha_attack3','vo_misha_attack4',
                    'vo_misha_attack5','vo_misha_attack6','vo_misha_attack7'],               // 攻擊打中時
      damageVoice:['vo_misha_damage1','vo_misha_damage2','vo_misha_damage3','vo_misha_damage4'],   // 被玩家有效攻擊（真的扣到血）
      hpVoice:{ 50:'vo_misha_hp50', 20:'vo_misha_hp20' },   // 血量跌到 50%／20% 以下各講一次（必播）
      /* NI（ver -1964，Ray：「米夏 hp 被打到 1 就會發動 15 秒的 NI 開始回血，NI 狀態反擊無法
         重置延時，每次普攻可加速 0.5 秒回血，NI 結束前米夏會發動劇情殺一刀斬殺玩家，進入後面劇情」）。
         實作在 combat 的 `startLastStand` 那一段；欄位說明見那裡。
         ⚠ `killLead`（結束前幾秒出刀）與 `killMs`（揮刀到斃命）是我填的節奏，Ray 沒給。
         ⚠⚠ **這一場打不贏**：血最低停在 1，NI 結束前劇情殺 ⇒ 戰鬥卡一定要寫
           `allowLose`＋`onLose`（接後面的劇情），不然會掉進一般的 Game Over。 */
      lastStand:{ sec:15, tapSpeed:0.5, killLead:1, killMs:650, delayMul:0.5,   // delayMul：NI 期間延時 ×0.5（ver -1966）
                  ci:'ci_misha_ni', label:'NIGHTMARE INSTALL', voice:'vo_misha_ni',
                  image:'enemy_misha_ni', killFx:'misha_attack', killVoice:'vo_misha_finish',   // finish＝劇情殺那一刀（ver -1967）
                  killSe:'se_slash',   // killSe＝那一刀的斬擊音（ver -2019，Ray：「最後一擊加入 se_slash」）
                  /* NI 立繪重畫（ver -2068，美術 767036b7／0e78be41：人縮小、頭頂加光環、四周留白給動畫）——
                     換上時用自己的取景：頭頂到腳底約 350～1220（光環上緣 297）。放大 1.45 倍、不偏移 ——
                     光環頂離上緣約 5%（1.57 倍會切到光環）、腳底 92.7%（一般版 94.2%），人比一般版小約 8%。
                     待機循環＝動畫 dc7527d8 的 24 格 3 秒（縮六成的 _s60，解碼約 22 MB）。 */
                  fit:{ mode:'contain', pos:'54.12% 100%', scale:1.5284, shiftY:-0.0926 },   // 12-17 A.L.「i的尺寸位置對齊夢魘化前的尺寸」：頭頂、腳底、左右都對到一般米夏（0.66／-0.014）；改一般那組要重算這組
                  idle:'resources/enemy/anim/man_misha_ni_idle_v5/' },
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:20, count:4, atk:20, gap:0.4, cd:4 },   // 照尼莫
      kind:'human',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'S',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_misha',
      fit:{ mode:'contain', pos:'50% 100%', scale:0.66, shiftY:-0.014 },   // 12-16 A.L.「戰鬥中米夏縮到66%」（原 0.9），腳底留在原來的地面
      hp:610,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:25,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      assaultEvery:[2,4],   // 照尼莫
      assault:{ count:2, gap:1 },   // 照尼莫
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'misha_stab',   // D＝左右閃刺擊＋血珠（12-17）
        wrong:'slash',
        assault:'misha_slash',   // 一般攻擊＝踏出劈落（12-17；動作片在 config 的 ENEMY_ATK，NI 沒有片就退回殘影彈出）
      },
    },
    /* ══ 米夏的親衛隊（ver -1969，羅賽爾廢城主祭壇「護衛戰」）══ 三人一張圖、整群當一隻（同 thug_squad 的作法）。
       圖連背景（主祭壇）一起畫 ⇒ `fit:cover`。ver -1998 換成 GPT 正式版（Ray 驗收；同名覆蓋，母版 `_originals/enemy/man_misha_guards.png`，
       舊的 Gemini 代圖在 `_recycle/`）。三人：前排半蹲黑髮士官、後排金髮女兵／銀髮老兵，槍口對鏡頭。
       數值照基準工具：B 級 × 速度型（100×1.5³×0.8→270、10×1.2³→17、每 2~4 秒）；三把步槍一波三發（我填的）。 */
    misha_guards: {
      name:'親衛隊',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human',
      riseFx:0,
      hitSe:null,
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:null,
      /* 群戰分層（ver -2066，美術 aab356a5）：plate＝去人背景（主祭壇，進 #top 背景層）＋每人一層，疊回＝原圖。
         沒有掩體、每人完整全身 ⇒ 照帝都衛士戰那一套（影子每人一顆）。總血沿用原卡 270，三人平分；倒誰看子彈落點。 */
      group:{ plate:'resources/enemy/man_misha_guards_layers/plate.webp', dir:'resources/enemy/man_misha_guards_layers/', fall:'resources/enemy/anim/man_misha_guards_hit_v2_slim/', fallLead:80, fallMs:400, order:[2,3,1], hp:270 },
      fit:{ mode:'cover', pos:'center 35%' },
      hp:270,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:3, gap:0.35 },
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'bullet', wrong:'bullet', assault:'bullet_big' },
    },
    /* ══ 賞金獵人（ver -375）══ 舊街區・賞金獵人公會那一場（劇情插入戰）。
       ⚠ 這一筆是「**敵人資訊標準卡**」的第一個實例（Ray 交稿的格式，見
         `script/SCRIPT_FORMAT.md` 的「敵人卡」一節）。卡上有的欄位這裡都要有，
         沒實作的（抗性/弱點）也**照樣寫進資料**、標明未實作 —— 資料先齊，
         程式後補；不要因為還沒做就把欄位丟掉（丟掉的下場是下次補做時沒人記得。）
       ══⚠⚠ 敵攻四態（ver -760，Ray 定案的卡格式）══
         · 延時＝`delayPenalty`　· 攻擊（一般圈）＝`atkInterval`/`assaultEvery` 排程出的
           蓄力圈　· 失誤（點錯）＝`wrongPenalty`
         · **大絕**＝`ult`，**每張卡都有這一格**（ver -939，Ray：「每張敵人卡都要有 ult
           選項，先設 01 開關，為 1 再設定發動條件血量低於 %、幾個圈、每個圈 atk 多少、
           每個圈隔多久、cd 多久」）：
             `ult:{ on:0, … }` ＝**關**（欄位留著，方便直接填了就開）
             `ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 }` ＝血 ≤40% 起，
               一波 4 顆、每顆隔 0.4 秒依次出現、**每顆打 20**、整波之間 CD 4 秒。
           ⚠⚠ 開關看 `on`**不看「有沒有填 hp」**：欄位每張卡都在，用「有沒有寫」判
             等於沒有開關（填了忘了開／關了沒清欄位，兩種都會變成看起來關著其實開著）。
           ⚠ `atk` 不填（或 0）＝退回這隻的一般攻擊力；`cd` 不填＝照常規頻率。
           ⚠ 舊路：`act:'ring4'` 這種具名行為 ——
           行為名對 defense 的 ULT_ACTS 那張表（資料寫不了函式，同 GATE_ACTIONS）；
           沒到門檻照常出一般圈。第一個實驗卡＝man_sorana（hp30% 同時四圈）。
       ══⚠⚠ 副武器調整 `weaponMod`（ver -760→-796 定案，Ray：「弱點跟抗性做一起、
         迴避也做進同一欄、逗點格開、先傷害後迴避、加%不是乘」）══
         **每張卡明列三類**（重機槍／霰彈槍／萊福槍），每把＝ **[傷害, 迴避]**，預設 [0,0]：
           `weaponMod:{ 重機槍:[0,0], 霰彈槍:[0,0], 萊福槍:[0,0] }`
         · **[0] 傷害**：反擊時該副武器的傷害調整——**正=增傷、負=抗性減傷**，加法
           （0.1＝+10%、−0.2＝−20%）。加進 combat.applyEnemyMods 的 k。
         · **[1] 迴避**：該副武器的額外 miss 率(0~1)，加法（0.1＝多 10% miss）；每一發
           反擊命中 ×(1−r)（weapon.weaponCounter 唯一讀點）。
           ⚠「全 miss 也清延時／主動攻擊」本來就成立：紅點收點在 resolveThreat、
             反擊硬直在 staggerOnCounter，兩者都不看打沒打中。
         ⚠ 與 `resist`／`weak`（依**傷害來源** basic/counter/dual/saint 的減/增傷）是
           **另一件事**，不要混用。 */
    /* ══⚠⚠ 北方泊地城鎮戰的雜怪 —— **四隻隨機出，一隻一張卡**（ver -596，Ray：
       「城鎮戰由這幾隻怪隨機出，數值都一樣，但是要各別做敵人卡方便我修改」）══
       四張卡現在的數值**完全一樣**（hp 300／attack 10／攻擊模式抄訓練用聖徒／
       攻擊力抄賞金獵人），分開寫是為了**日後各改各的** ——
       ⚠ 不要為了「省重複」把它們合成一張帶陣列的卡：那樣就回不去逐隻調整了，
         而逐隻可調正是 Ray 要這個形狀的理由（不是冗余）。
       ⚠ 抽哪一隻由**戰鬥卡**決定（`battles.np_harm.enemy` 是陣列，
         `combat.startGame` 開場抽一次）—— 不在這裡抽。
       ⚠ 名字暫時都叫「禍魘」（Ray 還沒給各自的名字）。
       ⚠ `bg`＋`fit.contain` 是去背立繪的必要配套；實戰時 `bg` 會被城鎮那一格的
         背景蓋掉（ver -592），留著是為了在別處單獨叫用時不會身後一片黑。 */
    np_candletower: {
      name:'禍魘祭司',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_np_candletower',
      bg:'northport_church_ruin',   // 11-21 Ray：舊教堂（church_bf）一律換成新的殘垣那張
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:6 },
      entrance:'se_enemy_chant',                   // 登場音（卡上覆寫）；無則 null
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'candletower_claw',   // ver -2734（Ray：「角度爪痕跟爪擊音」）
      },
    },
    np_candlepenitent: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'罪之魔像',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,-0.2], '霰彈槍':[0.5,0], '萊福槍':[-0.5,-0.3] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[0.5,1.5],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'S',
      stageScale:1,
      stack:0,
      image:'enemy_np_candlepenitent',
      bg:'northport_church_ruin',   // 11-21 Ray：舊教堂（church_bf）一律換成新的殘垣那張
      fit:{ mode:'contain', pos:'center bottom' },
      hp:120,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:'se_enemy_magic',                   // 登場音（卡上覆寫）；無則 null
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'claw',
      },
    },
    np_coralman: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'魘魔',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,-0.2], '霰彈槍':[0.5,0], '萊福槍':[-0.5,-0.3] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'S',
      stageScale:1,
      stack:0,
      image:'enemy_np_coralman',
      bg:'northport_church_ruin',   // 11-21 Ray：舊教堂（church_bf）一律換成新的殘垣那張
      fit:{ mode:'contain', pos:'50% 100%', scale:0.78 },
      hp:120,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:'se_enemy_magic',                   // 登場音（卡上覆寫）；無則 null
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'claw',
      },
    },
    np_reassembled: {
      name:'心魘',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_np_reassembled',
      bg:'northport_church_ruin',   // 11-21 Ray：舊教堂（church_bf）一律換成新的殘垣那張
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:'se_enemy_chant',                   // 登場音（卡上覆寫）；無則 null
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'reassembled_wave',
        wrong:'reassembled_wave',
        assault:'reassembled_claw',
      },
    },
    /* ══ 教堂的 Boss（ver -586，Ray：「B2G01，教堂 boss 用這一隻，跟其他怪數值
       一樣就好」）══ 數值與那四隻雜怪 **完全相同**，差別只有三件事：
         · 立繪（祭壇獸）
         · `bg` 用教堂那一張 —— 打的地方就是那裡
         · `sessionEnd` 在**戰鬥卡**上（`battles.np_boss`）＝打贏它才閉棺、資源回滿
       ⚠ 名字沿用「禍魘」：Ray 還沒給它專屬的名字，不自己編。 */
    np_boss: {
      name:'背負祭壇者',
      story:1, counterStagger:1, boss:1,   // ← 北方泊地掃盪的收段場（教堂，Ray 點名）
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[-0.1,0], '霰彈槍':[-0.5,0], '萊福槍':[0,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'D',
      stageScale:1,
      stack:1,
      brBonus:0.5,
      image:'enemy_np_boss',
      bg:'northport_church_ruin', bgLock:true,   // ver -2784 Ray：背景換成跟紫黑之爪同一張（教堂殘垣）
      fit:{ mode:'contain', pos:'center bottom' },
      hp:440,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:6 },
      entrance:'se_enemy_chant',                   // 登場音（卡上覆寫）；無則 null
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'none',   // ver -2784：延時／點錯＝仰頭咆哮，效果是音波震掉整盤（動作段 fx），不疊受擊圖
        wrong:'none',
        assault:'blunt',
      },
    },
    /* ══ 瓦礫中的紫黑之爪（ver -595（-893 前用詞），Ray 交稿）══ 教堂那一場之後的真 BOSS，
       也是**聖徒化教學戰**（腳本見 script/town.js 的 northport.church）。
       ⚠⚠ **圖已重繪成 1254×1254（1:1）**（ver -617，Ray 交件；規格見
         `resources/background/_boss_claw_spec.md`）—— 所以走回**滿版 cover**。
         ⚠ -616 曾經改 `contain`：那時的圖是 1536×1024（3:2），而 `#top` 幾乎正方
           （390×420 ＝ 0.93），cover 會把左右各裁掉約四分之一，而兩隻爪子正好
           在兩側。重繪時特地把爪往內收，正方畫幅下 cover 只切掉邊緣約 7%，
           構圖完整而且沒有上下黑邊 —— 這才是這張圖原本的呈現方式。
       ⚠ `bg`＝教堂留著：不是走城鎮那條路（單獨叫用）時的保底。
       ⚠ 數值先沿用禍魘那一張（Ray 還沒給這一隻的卡）—— 劇情殺的門檻（HP 30%）
         與教學的節奏由腳本那一側管，不是靠數值。 */
    np_claws: {
      name:'紫黑之爪',
      fgCut:'resources/background/northport/northport_church_ruin_fg.webp?v=77ecab6c',   // ver -2756：磚堆前景，擋住黑翼根部
      story:1, counterStagger:1, boss:1,   // ← 紫黑之爪（真 BOSS，Ray 點名）
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'A',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_np_claws',   // → mon_np_anyawings.webp（ver -2524：瓦礫中安雅的光翼，Ray）
      bg:'northport_church_ruin', bgLock:true,   // 教堂殘垣（中央瓦礫堆＝安雅被埋處）；bgLock＝不讓城鎮那一格的背景蓋掉（ver -2524）
      delayEmpowers:2,   // 延時（爆炎）之後，下一發主動攻擊傷害 ×2，期間有蓄力光與提示（ver -2525，Ray；combat.enemyAttack／enemy.setEmpowered）
      fit:{ mode:'contain', pos:'35% 100%', scale:1.48, shiftY:-0.43 },   // 橫幅光翼：翼根在下緣中央，從瓦礫堆長出來
      hp:510,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:21,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:'se_brickcrush',                   // 登場音（卡上覆寫）；無則 null
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{   // ver -2525 Ray：砸石（M 振翅）的受擊只震畫面；A 的效果是紫白光芒（動作段 fx），不疊受擊圖
        delay:'none',
        wrong:'none',
        assault:'none',
      },
    },
    /* ══ 夏爾村村內戰（ver -802，Ray 交稿）══════════════════════════════════
       索菈娜家那一夜之後、踏出家門的圍城戰（script/town.js 的 shinier.siege）。
       全部是**獸骸／魔獸**（kind:'harm' → 降臨/淨化特效、結算副標「已淨化」）。
       ⚠ 模板＝心魘（np_reassembled）：**武器命中與弱點武器（weaponMod）一律同心魘**
         （Ray 指定「武器命中跟弱點武器同心魘」），只有 hp/attack 依「上下 20%」變動。
       ⚠ 連接格（東/廣場/西/北）共用一張怪池卡 `sv_beast`（config.battles）——
         pickBattleEnemy 每格抽不重覆的一隻（同北泊 np_harm 的作法）。
       ⚠ bg 是**保底**：城鎮戰交棒時 battleBg 會用玩家站的那一格背景蓋掉它。 */
    /* ── 連接格怪池（心魘 ±20%，weaponMod 同心魘）── */
    sv_beast_organ: {                     // 畸變野獸（器官外露，−5%）
      name:'裂肉獸',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'P',
      stageScale:1,
      stack:0,
      wisps:{ canvas:[1027,1532], rate:1.5, lenPx:120, width:10, alpha:0.9, pts:[[420,60],[505,110],[620,190],[700,250],[780,340],[380,330],[560,300],[330,520],[640,520],[300,700],[700,700]] },   // 管頂冒白煙帶（ver -2976，Ray：「裂肉獸要加程式煙…參考 GPT 去煙之前的樣子」；原立繪畫上去的煙已拿掉，改程式跑）
      image:'enemy_sv_beast_organ',
      bg:'shinier_north',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:150,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:'se_enemy_squeal2',
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'claw',
      },
    },
    sv_stag: {                            // 鹿魘（基準值）
      name:'鹿骸',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_sv_stag',
      bg:'shinier_north',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:'se_enemy_squeal',
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'claw',
      },
    },
    sv_beast_shackle: {                   // 魔獸型（鐵環枷鎖長進肉裡，+10%）
      name:'枷獸',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'S',
      stageScale:1,
      stack:0,
      image:'enemy_sv_beast_shackle',
      bg:'shinier_north',
      fit:{ mode:'contain', pos:'50% 100%', scale:0.76, shiftY:-0.1 },
      hp:120,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:'se_enemy_beastgrowl',
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'claw',
      },
    },
    /* ── 野外那格（圍城的**收尾格**，config.battles.sv_wild 的 sessionEnd）──
       Ray：「boss 放 nightmare bear，比其他怪強 20%」——weaponMod 仍同心魘，
       只有 hp/attack 是心魘 +20%（＝連接格怪池之上）。⚠ 圖目前仍是 .png（未去背轉
       webp，見 ASSETS 註）。 */
    sv_bear: {
      name:'熊骸',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },   // ＝心魘（弱點/命中不動）
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_sv_bear',
      bg:'shinier_wilds',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      /* ⚠ ver -943 補回來：-942 那一版這一格不見了（比對前後版本時抓到）——
         `enemy.setEnemy` 是 `state.ASSAULT_DAMAGE = en.attack`，沒有這一格
         就是 `undefined` → 傷害算出 NaN，而畫面上不會有錯誤訊息。
         值沿用被刪掉之前的 18；要改就改（Excel 上那一格也可以）。 */
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:6 },
      entrance:'se_enemy_beastgrowl2',
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'claw',
      },
    },
    /* ── 祭壇那格（「最硬的一般格」，數值同 np_boss；Ray 指定）──
       ⚠ weaponMod／hitFx 都**照 np_boss**（不是心魘）——「數值同 np_boss」。 */
    sv_reliquary: {
      name:'聖骨獸',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[-0.1,0], '霰彈槍':[-0.5,0], '萊福槍':[0,0] },   // ＝np_boss
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:20, gap:0.4, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'D',
      stageScale:1,
      stack:1,
      brBonus:0.5,
      image:'enemy_sv_reliquary',
      bg:'shinier_altar',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:440,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:6 },         // ＝np_boss
      entrance:'se_enemy_beastgrowl2',
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blunt',
        wrong:'blood',
        assault:'blunt',
      },
    },
    /* ══ 帝都・教廷衛士戰（ver -2043，Ray 交辦；劇情還沒推到，先建好）══════════════════
       旅店 → 上街區 → 攝政王廣場（打完結算）→ 舊街區（另一局；之後接船塢 Boss）。
       上半是美術的**分層版**（去人背景＋每個衛兵一層），一個人 100 血、每掉 100 倒一個（`group`，ver -2043）。
       ⚠ 前三場的受擊特效 Ray 沒指定，先照「拔刀的衛兵」：攻擊斬擊／按錯重擊／超時斬擊。 */
    cap_guard_inn: {
      name:'教廷衛士',
      story:1, counterStagger:1, boss:0, riseFx:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', hitSe:null,
      tier:'C', atype:'P', stageScale:1,
      image:null,   // 群體敵人沒有單張立繪：背景是 group.plate、人是 group 那幾層（ver -2043）
      group:{ plate:'resources/background/capital/fight_hotel/plate.webp?v=6192a4a9', dir:'resources/background/capital/fight_hotel/', fall:'resources/background/capital/fight_hotel_hit_v1/', fallLead:80, fallMs:400, order:[2,3,1], hpEach:100 },   // order＝疊放（後→前，美術給的）；倒誰看子彈落點（enemy.js 的 pickVictim）
      fit:{ pos:'50% 50%', scale:1.4 }, noShadow:1,   // fit＝**人那一組**的取景（縮放／位置）；背景不受影響。影子每個人各一顆（enemy.buildGroup）
      parryBasic:0.3,   // 普攻有 30% 被劈落（Ray：先說 50%、改「劈落率改 30%」；ver -2043 起 parryBasic 是機率）
      hp:220,   // ⚠ 實際血量寫在戰鬥卡的 enemyHp（Ray 指定），這一格只是等級基準
      attack:14,
      atkInterval:null,
      assaultEvery:[3,5],
      assault:{ count:1, gap:0 },
      entrance:null, special:[],
      boardGrids:[9,9,9,9,16],
      delayPenalty:{ seconds:5 },
      hitFx:{ delay:'slash', wrong:'blunt', assault:'bullet' },   // Ray：攻擊是槍彈效果（ver -2050，四場都是）
    },
    cap_guard_uptown: {
      name:'教廷衛士',
      story:1, counterStagger:1, boss:0, riseFx:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', hitSe:null,
      tier:'C', atype:'P', stageScale:1,
      image:null,   // 群體敵人沒有單張立繪：背景是 group.plate、人是 group 那幾層（ver -2043）
      group:{ plate:'resources/background/capital/fight_uptown/plate.webp?v=a8ee19ec', dir:'resources/background/capital/fight_uptown/', fall:'resources/background/capital/fight_uptown_hit_v1/', fallLead:80, fallMs:400, order:[4,3,2,1], hpEach:100 },   // order＝疊放（後→前，美術給的）；倒誰看子彈落點（enemy.js 的 pickVictim）
      fit:{ pos:'50% 50%', scale:1.06, shiftY:-0.08 }, noShadow:1,   // fit＝**人那一組**的取景（縮放／位置）；背景不受影響。影子每個人各一顆（enemy.buildGroup）
      parryBasic:0.3,   // 普攻有 30% 被劈落（Ray：先說 50%、改「劈落率改 30%」；ver -2043 起 parryBasic 是機率）
      hp:220,   // ⚠ 實際血量寫在戰鬥卡的 enemyHp（Ray 指定），這一格只是等級基準
      attack:14,
      atkInterval:null,
      assaultEvery:[3,5],
      assault:{ count:1, gap:0 },
      entrance:null, special:[],
      boardGrids:[9,9,9,9,16],
      delayPenalty:{ seconds:5 },
      hitFx:{ delay:'slash', wrong:'blunt', assault:'bullet' },   // Ray：攻擊是槍彈效果（ver -2050，四場都是）
    },
    cap_guard_square: {
      name:'教廷衛士・指揮官',
      story:1, counterStagger:1, boss:0, riseFx:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      parryBasic:0.3,   // 普攻 30% 被劈落（ver -2050，Ray：「都要有劈落」）
      kind:'human', hitSe:null,
      tier:'B', atype:'P', stageScale:1,
      image:null,   // 群體敵人沒有單張立繪：背景是 group.plate、人是 group 那幾層（ver -2043）
      group:{ plate:'resources/background/capital/fight_square/plate.webp?v=f387201a', dir:'resources/background/capital/fight_square/', fall:'resources/background/capital/fight_square_hit_v1/', fallLead:80, fallMs:400, order:[4,5,2,3,1], hpEach:100 },   // order＝疊放（後→前，美術給的）；倒誰看子彈落點（enemy.js 的 pickVictim）
      fit:{ pos:'50% 50%', scale:1.26, shiftY:-0.12 }, noShadow:1,   // fit＝**人那一組**的取景（縮放／位置）；背景不受影響。影子每個人各一顆（enemy.buildGroup）
      hp:300,   // ⚠ 實際血量寫在戰鬥卡的 enemyHp（Ray 指定），這一格只是等級基準
      attack:17,
      atkInterval:null,
      assaultEvery:[3,5],
      assault:{ count:1, gap:0 },
      entrance:null, special:[],
      boardGrids:[9,9,9,16,16],
      delayPenalty:{ seconds:5 },
      hitFx:{ delay:'slash', wrong:'blunt', assault:'bullet' },   // Ray：攻擊是槍彈效果（ver -2050，四場都是）
    },
    cap_guard_oldtown: {
      name:'教廷衛士',
      story:1, counterStagger:1, boss:0, riseFx:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      parryBasic:0.3,   // 普攻 30% 被劈落（ver -2050，Ray：「都要有劈落」）
      kind:'human', hitSe:null,
      tier:'C', atype:'P', stageScale:1,
      image:null,   // 群體敵人沒有單張立繪：背景是 group.plate、人是 group 那幾層（ver -2043）
      group:{ plate:'resources/background/capital/fight_downtown/plate.webp?v=20d61c1e', dir:'resources/background/capital/fight_downtown/', fall:'resources/background/capital/fight_downtown_hit_v1/', fallLead:80, fallMs:400, order:[3,4,2,1], hpEach:100 },   // order＝疊放（後→前，美術給的）；倒誰看子彈落點（enemy.js 的 pickVictim）
      fit:{ pos:'50% 50%', scale:1.06, shiftY:-0.11 }, noShadow:1,   // fit＝**人那一組**的取景（縮放／位置）；背景不受影響。影子每個人各一顆（enemy.buildGroup）
      hp:220,   // ⚠ 實際血量寫在戰鬥卡的 enemyHp（Ray 指定），這一格只是等級基準
      attack:14,
      atkInterval:null,
      assaultEvery:[3,5],
      assault:{ count:1, gap:0 },
      entrance:null, special:[],
      boardGrids:[9,9,9,9,16],
      delayPenalty:{ seconds:5 },
      hitFx:{ delay:'slash', wrong:'blunt', assault:'bullet' }   // Ray：攻擊槍彈型／按錯重擊／超時斬擊,
    },
    /* ══ 碼頭戰・愛里歐（ver -2117，Ray：「立繪用 mage_si_threat，模式跟數值暫用王座徘徊者終戰型態」）══
       數值與攻擊模式逐格照抄 `bl_dragon_throne`（王座徘徊者，-1449 起就是一條血的終戰）；換掉的只有
       名字／立繪／`kind`（人類）／登場龍吟（人不吼）／背景（戰鬥背景照城鎮交棒那一格，這裡只是退路）。
       ⚠ 暫用：Ray 給正式數值卡之後整張改。 */
    cap_mage: {
      name:'愛里歐',
      story:1, counterStagger:0, boss:0,   // 反擊不歸零延時（ver -2120）
      Ganymede:0,
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      entrance:null, entranceBlast:false,
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],
      assault:{ count:2, gap:0.35 },
      kind:'human',
      riseFx:0,
      hitSe:null,
      tier:'A',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_cap_mage',
      bg:'capital_dock_battle',   // ver -2123：碼頭戰專用背景（Ray）
      fit:{ mode:'contain', pos:'50% 100%', scale:0.82, shiftY:-0.01 },   // ver -2123（Ray：「人站遠點，不要那麼近」）；⚠ 沒寫 mode 會被當 cover 裁掉頭
      hp:400,   // ver -2123 Ray 改（-2120 是 200）
      attack:21,
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -2120 Ray 指定
      hitFx:{ delay:'blunt', wrong:'slash', assault:'claw' },
      /* ══ 六角護罩（ver -2120，Ray）══ 全程開防護，被打中的地方閃六角護罩、防禦率 100%；
         **只吃清盤傷害**：清盤那一刻把**那一盤擋下的傷害全額**打進去（Ray -2122：「25% 拿掉，清盤就給全傷」；combat 的 clearBoard）。
         只有**反擊**不歸零延時（counterStagger:0）；普攻照常歸零（-2122 Ray：「太難了」）。 */
      hexShield:true,
      counterImmune:true,   // ver -2131 Ray：「愛里歐對反擊完全免疫，反擊不要對他造成任何傷害累積」
      loot:[],
    },
    /* ══ 卡耶爾山谷的群體小怪（ver -2138，Ray：「卡耶爾的怪一次會出兩到三隻，美術有交件一批，數值套北泊怪」）══
       美術第二批 5 隻（`mon_canyon_<名>`，一張一隻、群體用）由程式排成群戰圖層。⚠ ver -2153（Ray：「怪群最多放五個，大型的站後，同樣的怪不要放超過兩隻，混放，名字一概顯示禍魘大軍」）：
       改成混編 `canyon_mix2..12`：每組後排一隻大型（11 種各一組；崩岩巨像 -2160 起獨立當谷底 Boss `canyon_colossus`，mix1 拿掉）＋前面 2～4 隻第二批小型，總數 ≤5、同種 ≤2（`resources/enemy/canyon_swarm/fly<n>/`，guard_1＝大型；ver -2164 骨鴉（飛行）抬到畫面偏上、不畫影子 `noShadow`；資料夾每次改名是為了避開同名覆蓋的快取）。ver -2158 起圖層全部換成美術的深色重生版（`mon_canyon_<名>_dark`＋新增的 `mon_canyon_houndbeast` 餓獸）。舊註：原本是（
       右邊那隻水平翻轉、三隻時中間那隻在前排；只是排版，沒有重畫）。數值逐格照抄 `np_candletower`（北泊禍魘，C 級 220 血），
       **整群總血 220**（`group.hp`，打掉一份倒一隻）。⚠ 暫用：Ray 給正式數值卡之後整批改。 */
    canyon_bgcomp: {   // 背景編組（ver -2639）：照現在這一格的背景取 tools/group_editor.html 存的那一組（數值同禍魘大軍，待 Ray 調）
      name:'禍魘大軍', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'@bg', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:3, damage:3 },   // -2655 Ray：「D 減半」＝延時時限 6→3 秒、「傷害小」（預設 8 → 3）
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'sonic', wrong:'slash', assault:'blunt' }, loot:[],   // delay＝聲波（-2655，Ray：「D 一定出聲波」）
    },
    canyon_mix2: {   // 石棺甲蟲（後排大型）＋鐘殼蟲・鐘殼蟲・骨鴉
      name:'禍魘大軍', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_mix2', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_mix3: {   // 骸殼蟹（後排大型）＋鎖鏈餓犬・提燈小鬼
      name:'禍魘大軍', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_mix3', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_mix4: {   // 朝聖者團塊（後排大型）＋爬行朝聖者・提燈小鬼・提燈小鬼・骨鴉
      name:'禍魘大軍', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_mix4', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_mix5: {   // 喪鐘蠕蟲（後排大型）＋鎖鏈餓犬・鎖鏈餓犬・骨鴉
      name:'禍魘大軍', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_mix5', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_mix6: {   // 聖面鷲（後排大型）＋骨鴉・骨鴉・爬行朝聖者
      name:'禍魘大軍', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_mix6', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_mix7: {   // 鐵衣苦修者（後排大型）＋鎖鏈餓犬・爬行朝聖者・提燈小鬼・鐘殼蟲
      name:'禍魘大軍', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_mix7', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_mix8: {   // 肋籠獸（後排大型）＋鐘殼蟲・鎖鏈餓犬
      name:'禍魘大軍', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_mix8', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_mix9: {   // 高蹺細影（後排大型）＋提燈小鬼・爬行朝聖者・骨鴉
      name:'禍魘大軍', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_mix9', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_mix10: {   // 香爐蠍（後排大型）＋鐘殼蟲・鎖鏈餓犬・鎖鏈餓犬・提燈小鬼
      name:'禍魘大軍', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_mix10', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_mix11: {   // 崖縫吊屍者（後排大型）＋爬行朝聖者・骨鴉
      name:'禍魘大軍', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_mix11', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_mix12: {   // 餓獸（後排大型，深色版新增的一種）＋鎖鏈餓犬・提燈小鬼・骨鴉
      name:'禍魘大軍', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_mix12', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    /* ══ 卡耶爾山谷的 Boss：崩岩巨像（ver -2160，美術轉 Ray：「從深色版選一隻當 Boss → mon_canyon_colossus_dark，谷底祭場那一場用它，它就不再放進群戰」）══
       ⚠ 數值暫抄北泊教堂 Boss（`np_boss`，B 級 440 血）—— 敵人卡與數值等 Ray；大小他在遊戲裡調（敵人編輯面板的 fit）。 */
    /* ══ 卡耶爾 會出框的 6 隻的單隻卡（ver -2631，Ray：「會跑出畫面的就單獨出怪吧」）══ 數值暫照禍魘大軍那一組（hp 220／攻 14），待 Ray 調。
       ⚠ ver -2632 群戰改成「每組只留一隻會出框的」（Ray：「每個禍魘大軍都只有一個單隻怪 搭配其他怪組成群怪」）；mix10 只剩香爐蠍一隻、仍不在遇怪池。 */
    canyon_solo_censer: {   // 香爐蠍（單隻）
      name:'香爐蠍', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:'enemy_canyon_censer', fit:{ mode:'contain', pos:'50% 100%' },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'censer_crash' }, loot:[],
    },
    canyon_solo_houndbeast: {   // 餓獸（單隻）
      name:'餓獸', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:'enemy_canyon_houndbeast', fit:{ mode:'contain', pos:'50% 100%' },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'hound_maul' }, loot:[],
    },
    canyon_solo_bellmite: {   // 鐘殼蟲（單隻）
      name:'鐘殼蟲', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:'enemy_canyon_bellmite', fit:{ mode:'contain', pos:'50% 100%' },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'bell_claw' }, loot:[],
    },
    canyon_solo_chainhound: {   // 鎖鏈餓犬（單隻）
      name:'鎖鏈餓犬', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:'enemy_canyon_chainhound', fit:{ mode:'contain', pos:'50% 100%' },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'chain_maul' }, loot:[],
    },
    canyon_solo_lanternimp: {   // 提燈小鬼（單隻）
      name:'提燈小鬼', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:'enemy_canyon_lanternimp', fit:{ mode:'contain', pos:'50% 100%' },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_solo_crawler: {   // 爬行朝聖者（單隻）
      name:'爬行朝聖者', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:'enemy_canyon_crawler', fit:{ mode:'contain', pos:'50% 100%' },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'crawler_hit' }, loot:[],
    },
    canyon_test_coffinbeetle: {   // 石棺甲蟲（單隻測試用編組，ver -2672：只給車輪戰／測試，不進野外刷怪）
      name:'石棺甲蟲', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_test_coffinbeetle', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_test_bonecrab: {   // 骸殼蟹（單隻測試用編組，ver -2672：只給車輪戰／測試，不進野外刷怪）
      name:'骸殼蟹', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_test_bonecrab', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_test_pilgrimmass: {   // 朝聖者團塊（單隻測試用編組，ver -2672：只給車輪戰／測試，不進野外刷怪）
      name:'朝聖者團塊', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_test_pilgrimmass', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_test_bellwyrm: {   // 喪鐘蠕蟲（單隻測試用編組，ver -2672：只給車輪戰／測試，不進野外刷怪）
      name:'喪鐘蠕蟲', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_test_bellwyrm', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_test_ironpenitent: {   // 鐵衣苦修者（單隻測試用編組，ver -2672：只給車輪戰／測試，不進野外刷怪）
      name:'鐵衣苦修者', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_test_ironpenitent', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_test_ribcage: {   // 肋籠獸（單隻測試用編組，ver -2672：只給車輪戰／測試，不進野外刷怪）
      name:'肋籠獸', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_test_ribcage', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_test_stilt: {   // 高蹺細影（單隻測試用編組，ver -2672：只給車輪戰／測試，不進野外刷怪）
      name:'高蹺細影', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_test_stilt', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_test_hanged: {   // 崖縫吊屍者（單隻測試用編組，ver -2672：只給車輪戰／測試，不進野外刷怪）
      name:'崖縫吊屍者', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_test_hanged', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_test_saintvulture: {   // 聖面鷲（單隻測試用編組，ver -2672：只給車輪戰／測試，不進野外刷怪）
      name:'聖面鷲', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_test_saintvulture', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_test_bonecrow: {   // 骨鴉（單隻測試用編組，ver -2672：只給車輪戰／測試，不進野外刷怪）
      name:'骨鴉', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[-0.5,0], '萊福槍':[0.5,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'C', atype:'P', stageScale:1, stack:0,
      image:null, group:{ comp:'canyon_test_bonecrow', hp:220 },
      hp:220, attack:14, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,9,16],
      hitFx:{ delay:'blood', wrong:'slash', assault:'blunt' }, loot:[],
    },
    canyon_colossus: {
      name:'崩岩巨像', story:1, counterStagger:1, boss:1, Ganymede:0,
      weaponMod:{ '重機槍':[-0.1,0], '霰彈槍':[-0.5,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[4,6], assault:{ count:1, gap:0 },
      kind:'harm', riseFx:0, hitSe:null, tier:'B', atype:'D', stageScale:1, stack:1, brBonus:0.5,
      image:'enemy_canyon_colossus', fit:{ mode:'contain', pos:'center bottom' },
      fit:{ mode:'contain', pos:'50% 100%', shiftY:-0.03 },   // ver -1883 敵立繪編輯面板
      hp:440, attack:17, atkInterval:null, delayPenalty:{ seconds:6 },
      entrance:null, special:[], boardGrids:[9,9,9,16,16],
      hitFx:{ delay:'blunt', wrong:'blood', assault:'colossus_smash' }, loot:[],
    },
    guild_hunter: {
      name:'賞金獵人',
      story:1, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      kind:'human',                      // 結算副標「已擊敗」（ver -432）
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'E',
      atype:null,
      stageScale:1,
      image:'enemy_guild_hunter',        // ＝ NPC_GuildHunter_SI_Attack（與對話立繪同一張）
      /* ⚠ `bg`＝**戰鬥背景**（ver -375 新欄位）。這一隻的立繪是**去背**的
         （對話用立繪借過來當戰鬥立繪），沒有背景的話身後是一片黑。
         ⚠ 有 `bg` 就一定要 `fit.mode:'contain'` —— 去背立繪用 cover 會被裁掉頭。 */
      bg:'captal_guild_day',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,
      /* 蓄力攻擊（大絕）：10 傷、大彈孔。⚠ 一般怪是 45 —— 這是個街頭鬧事的獵人，
         不是聖徒，數字低是刻意的。 */
      attack:10,
      atkInterval:null,                  // 沿用 tuning.chargeSeconds
      assaultEvery:[2,4],                 // 一般攻擊的頻率（秒）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      entrance:null,                   // 登場音（卡上覆寫）；無則 null
      special:[],
      /* 盤面配置 `33344, loop`：3＝九宮格、4＝16 宮格；**loop**＝打完五盤還沒死就從頭再來
         （這一隻血厚 200、傷害低，是「耐力戰」的設計）。 */
      boardGrids:[9,9,9,9,9],
      /* 延時懲罰：**5 秒**、傷害 **5**、彈孔特效。
         ⚠ `seconds`/`damage` 是**絕對值**（ver -375 新欄位），與舊的 `dmgScale`/`timeDelta`
           縮放並存 —— 卡上寫的是絕對值，就照絕對值存（鐵律 1：不要在腦內換算成倍率）。 */
      delayPenalty:{ seconds:5, damage:5 },
      wrongPenalty:{ damage:5 },         // 點錯懲罰：傷害 5、鈍器受擊特效
      hitFx:{
        delay:'hunter_shot',     // ver -2854：A／D／M 都是同一支開槍片 ⇒ 受擊一律彈孔＋左輪（舊：彈孔／鈍器／大彈孔）
        wrong:'hunter_shot',
        assault:'hunter_shot',
      },
      /* ⚠ 抗性／弱點武器：**卡上有、程式還沒實作**。資料先照卡放著。 */
      /* 掉落物（固定掉，不擲骰）：黃銅彈殼 ×6。 */
      loot:[ { id:'brass_casing', n:6 } ],
      /* 金錢：**HP 的 6~8 成隨機**（卡上的寫法）。所以血越厚的怪給越多錢 ——
         這條規則寫在資料裡，程式只負責擲骰（鐵律 1）。 */
    },
    /* ══⚠⚠ 東方泊地的賞金獵人（ver -1375，Ray 交圖：「東泊賞金獵人敵人圖 man_bounty_EP／
       東泊賞金獵人立繪 NPC_ep_SI_bounty」）══════════════════════════════════════════
       ver -1346 是**借帝都那一隻的圖**頂著（Ray 當時：「先用帝都的賞金獵人圖　敵卡也是」）
       —— 圖交了，換成他自己的。

       ⚠⚠ **為什麼另開一張卡而不是改 `guild_hunter` 的 `image`**：帝都那一場還在用
         帝都那張圖。而「顯示名一樣、但 art 不同就是兩個人」是既有的規約（§6.5.6，
         `gunsmith` / `gunsmith_np` / `gunsmith_ep` 三張 ART 就是這樣分的）——
         對話立繪那一邊已經照它分成 `HUNTER` / `HUNTER_EP`，敵卡跟著分才對得起來。

       ⚠⚠⚠ **數值整組與 `guild_hunter` 相同，改一邊要看另一邊。**
         那不是「同一個公式抄兩份」（鐵律 7 要消滅的那種），是**兩個角色碰巧一樣強**
         —— 他們本來就可以各自調。⚠ 但**這句話是會過期的**（憲法鐵律 7 的但書，
         -1362 實測漏了六百版）：真的要動任何一張的數值時，
         `grep -n "賞金獵人" script/enemies.js` 會同時列出兩張，**並排看完再改**。

       差別只有三欄：`image`（他自己的圖）／`bg`（東泊公會，不是帝都公會）／註解。 */
    bounty_ep: {
      name:'賞金獵人',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human',                      // 結算副標「已擊敗」（ver -432）
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'E',
      atype:null,
      stageScale:1,
      image:'enemy_bounty_ep',           // ＝ man_bounty_EP（ver -1375 交件；⚠ 與對話立繪是**兩張**）
      /* ⚠ 立繪是**去背**的（透明 28.6%，-1375 實測）—— 沒有 `bg` 身後會是一片黑，
         而且有 `bg` 就一定要 `fit.mode:'contain'`（cover 會把頭裁掉）。同 guild_hunter。
         ⚠ 背景用**東泊公會**那一張：這一場打在東泊，不是帝都。
           （城鎮插入戰交棒時 `state.battleBg` 會拿玩家站的那一格蓋過去，ver -592 ——
            這一欄是那條路沒供圖時的底。） */
      bg:'east_guild',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:90,   // ver -1582 基準（等級×類型；Ray 補等級後重跑）
      attack:8,   // ver -1582 基準（等級×類型；Ray 補等級後重跑）
      atkInterval:null,
      assaultEvery:[3,5],   // ver -1582 基準（等級×類型；Ray 補等級後重跑）
      assault:{ count:1, gap:0 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1582 基準（等級×類型；Ray 補等級後重跑）
      delayPenalty:{ seconds:5, damage:5 },
      wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    /* ══ 聖索菲亞的惡棍六人（`man_thug_*`，ver -1787，Ray：「六人全部走賞金獵人」）══════════
       ⚠⚠⚠ **數值整組照抄 `guild_hunter`**（同 bounty_ep 那條：兩張碰巧一樣強，不是同一個公式）。
         要動任何一張之前 `grep -n "賞金獵人" script/enemies.js` 並排看完再改。
       差別只有 `name`／`image`／`bg`。圖規格見 `resources/enemy/_thug_spec.md`（真 alpha、去背）。
       ⚠ ver -1796（Ray：「thug 系列的敵人都小一點，往上一點，但不要造成透視錯誤」）：`fit.scale:0.8`＋`shiftY:-0.04`
         ＝擺遠一點（同尼莫 -1565 那一組的作法：縮框自己，腳仍踩在地面上）。
       ⚠ `thug_squad`（一群）另外是**橫向滿版**（Ray）：`cover` 錨在 `center 25%` —— 多出來的高度從腳裁，頭留著。
       ⚠ `bg:'sofia_slum'` 是**沒供圖時的底**（城鎮插入戰會由 `state.battleBg` 蓋過去）。
       ⚠ 還沒有任何 `config.battles` 引用它們 —— 等里朋莊園那一段的稿。 */
    thug_pistol: {
      name:'里朋一家', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      image:'enemy_thug_pistol', bg:'sofia_slum', fit:{ mode:'contain', pos:'center bottom', scale:0.8, shiftY:-0.04 },
      hp:100, attack:10, atkInterval:null, assaultEvery:[2,4], assault:{ count:1, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    thug_rifle: {
      name:'里朋一家', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      image:'enemy_thug_rifle', bg:'sofia_slum', fit:{ mode:'contain', pos:'center bottom', scale:0.8, shiftY:-0.04 },
      hp:100, attack:10, atkInterval:null, assaultEvery:[2,4], assault:{ count:1, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    thug_dual: {
      name:'里朋一家', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      image:'enemy_thug_dual', bg:'sofia_slum', fit:{ mode:'contain', pos:'center bottom', scale:0.8, shiftY:-0.04 },
      hp:100, attack:10, atkInterval:null, assaultEvery:[2,4], assault:{ count:1, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    thug_shotgun: {
      name:'里朋一家', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      image:'enemy_thug_shotgun', bg:'sofia_slum', fit:{ mode:'contain', pos:'center bottom', scale:0.8, shiftY:-0.04 },
      hp:100, attack:10, atkInterval:null, assaultEvery:[2,4], assault:{ count:1, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    thug_lookout: {
      name:'里朋一家', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      image:'enemy_thug_lookout', bg:'sofia_slum', fit:{ mode:'contain', pos:'center bottom', scale:0.8, shiftY:-0.04 },
      hp:100, attack:10, atkInterval:null, assaultEvery:[2,4], assault:{ count:1, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    thug_boss: {
      name:'里朋一家', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      image:'enemy_thug_boss', bg:'sofia_slum', fit:{ mode:'contain', pos:'center bottom', scale:0.8, shiftY:-0.04 },
      hp:200, attack:10, atkInterval:null, assaultEvery:[2,4], assault:{ count:1, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    /* ══ 里朋莊園那兩場（ver -1793）══ 數值同上（Ray：「六人全部走賞金獵人」）。
       `thug_squad`＝大廳那一群（一張圖一群，整群當一隻）；`manu`＝沙龍的馬努（圖借他的 `draw` 立繪）。 */
    /* ══ 紫月軍一般步兵小隊（ver -2323，Ray 10-30：「生成紫月軍，主要以步槍為武器…一般兵是灰衣較樸素，每一波四到五人」）══
       溫斯摩爾港守城戰的敵人（7 隊；這是第 1 隊）。群戰分層照里朋一家（`resources/enemy/_purple_spec.md`）：
       掩體一層＋每人一層，疊放 cover, 3, 2, 1, 4, 5（人只剪掉被掩體擋住的部分，前面的人淡出時後面不破洞）。
       ⚠ 圖是 1254×1254 方形、四邊留白、平視中景 ⇒ `contain` 置底（不是惡棍那種直式滿版 cover）。
       ⚠ 數值整組暫抄 `thug_squad`（守城戰玩法與菁英數值 Ray 還沒定）；還沒有 `config.battles` 引用它。 */
    purple_squad_1: {
      name:'紫月軍', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,
      image:null, bg:'ws_4_4_dusk', fit:{ mode:'contain', pos:'center bottom' },
      group:{ cover:'resources/enemy/man_purple_squad_1_layers/cover.webp', dir:'resources/enemy/man_purple_squad_1_layers/', prefix:'soldier_', fall:'resources/enemy/anim/man_purple_squad_1_hit_v1_slim/', fallLead:80, fallMs:625, order:[3,2,1,4,5], hp:250, shadow:false },
      hp:250, attack:10, atkInterval:null, assaultEvery:[3,6], assault:{ count:3, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    /* ver -2324：小隊 2～7（同小隊 1 的卡，只換分層與疊放順序；order 取自 `_purple_spec.md`「群戰分層（小隊 2～7）」）。 */
    purple_squad_2: {
      name:'紫月軍', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,
      image:null, bg:'ws_4_4_dusk', fit:{ mode:'contain', pos:'center bottom' },
      group:{ cover:'resources/enemy/man_purple_squad_2_layers/cover.webp', dir:'resources/enemy/man_purple_squad_2_layers/', prefix:'soldier_', fall:'resources/enemy/anim/man_purple_squad_2_hit_v1_slim/', fallLead:80, fallMs:625, order:[4,1,3,2,5], hp:250, shadow:false },
      hp:250, attack:10, atkInterval:null, assaultEvery:[3,6], assault:{ count:3, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    purple_squad_3: {
      name:'紫月軍', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,
      image:null, bg:'ws_4_4_dusk', fit:{ mode:'contain', pos:'center bottom' },
      group:{ cover:'resources/enemy/man_purple_squad_3_layers/cover.webp', dir:'resources/enemy/man_purple_squad_3_layers/', prefix:'soldier_', fall:'resources/enemy/anim/man_purple_squad_3_hit_v1_slim/', fallLead:80, fallMs:625, order:[2,4,5,1,3], hp:250, shadow:false },
      hp:250, attack:10, atkInterval:null, assaultEvery:[3,6], assault:{ count:3, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    purple_squad_4: {
      name:'紫月軍', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,
      image:null, bg:'ws_4_4_dusk', fit:{ mode:'contain', pos:'center bottom' },
      group:{ cover:'resources/enemy/man_purple_squad_4_layers/cover.webp', dir:'resources/enemy/man_purple_squad_4_layers/', prefix:'soldier_', fall:'resources/enemy/anim/man_purple_squad_4_hit_v1_slim/', fallLead:80, fallMs:625, order:[3,2,1,5,4], hp:250, shadow:false },
      hp:250, attack:10, atkInterval:null, assaultEvery:[3,6], assault:{ count:3, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    purple_squad_5: {
      name:'紫月軍', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,
      image:null, bg:'ws_4_4_dusk', fit:{ mode:'contain', pos:'center bottom' },
      group:{ cover:'resources/enemy/man_purple_squad_5_layers/cover.webp', dir:'resources/enemy/man_purple_squad_5_layers/', prefix:'soldier_', fall:'resources/enemy/anim/man_purple_squad_5_hit_v1_slim/', fallLead:80, fallMs:625, order:[1,3,5,2,4], hp:250, shadow:false },
      hp:250, attack:10, atkInterval:null, assaultEvery:[3,6], assault:{ count:3, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    purple_squad_6: {
      name:'紫月軍', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,
      image:null, bg:'ws_4_4_dusk', fit:{ mode:'contain', pos:'center bottom' },
      group:{ cover:'resources/enemy/man_purple_squad_6_layers/cover.webp', dir:'resources/enemy/man_purple_squad_6_layers/', prefix:'soldier_', fall:'resources/enemy/anim/man_purple_squad_6_hit_v1_slim/', fallLead:80, fallMs:625, order:[1,3,4,2], hp:250, shadow:false },
      hp:250, attack:10, atkInterval:null, assaultEvery:[3,6], assault:{ count:3, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    purple_squad_7: {
      name:'紫月軍', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,
      image:null, bg:'ws_4_4_dusk', fit:{ mode:'contain', pos:'center bottom' },
      group:{ cover:'resources/enemy/man_purple_squad_7_layers/cover.webp', dir:'resources/enemy/man_purple_squad_7_layers/', prefix:'soldier_', fall:'resources/enemy/anim/man_purple_squad_7_hit_v1_slim/', fallLead:80, fallMs:625, order:[4,1,3,2,5], hp:250, shadow:false },
      hp:250, attack:10, atkInterval:null, assaultEvery:[3,6], assault:{ count:3, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    thug_squad: {
      name:'里朋一家', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      image:null, bg:'sofia_slum', fit:{ mode:'cover', pos:'center 25%' },
      /* 群戰分層（ver -2061，美術 23c88dfe）：掩體一層＋每人一層，疊回＝原圖；人都疊在掩體上（被擋處已剪掉）。
         總血沿用原卡（250）平均分給每人；每掉一份倒一個（倒誰看子彈落點）。人站在掩體後、腳被剪掉 ⇒ 不畫影子。 */
      group:{ cover:'resources/enemy/man_thug_squad_layers/cover.webp', dir:'resources/enemy/man_thug_squad_layers/', fall:'resources/enemy/anim/man_thug_squad_hit_v1_slim/', prefix:'thug_', order:[3,2,1,5,4], hp:250, shadow:false },
      hp:250, attack:10, atkInterval:null, assaultEvery:[3,6], assault:{ count:3, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    /* ══ 惡棍四場改群戰（ver -1835，Ray：「thug 系列全部改成群戰…只有馬努戰是單人」；美術 9f030e84）══
       數值與構圖照 `thug_squad`（整群當一隻、橫向滿版 cover／center 25%），只換圖。
       名字（ver -1836，Ray：「中文全部改成里朋一家，只有馬努不變」）：thug 系列全部叫「里朋一家」。
       ⚠ 原本的單人卡與單人圖留著：門衛立繪借 `man_thug_pistol`（speakers.js）。 */
    thug_squad_gate: {
      name:'里朋一家', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      image:null, bg:'sofia_slum', fit:{ mode:'cover', pos:'center 25%' },
      /* 群戰分層（ver -2061，美術 23c88dfe）：掩體一層＋每人一層，疊回＝原圖；人都疊在掩體上（被擋處已剪掉）。
         總血沿用原卡（200）平均分給每人；每掉一份倒一個（倒誰看子彈落點）。人站在掩體後、腳被剪掉 ⇒ 不畫影子。 */
      group:{ cover:'resources/enemy/man_thug_squad_gate_layers/cover.webp', dir:'resources/enemy/man_thug_squad_gate_layers/', fall:'resources/enemy/anim/man_thug_squad_gate_hit_v1_slim/', prefix:'thug_', order:[4,5,2,3,1], hp:200, shadow:false },
      hp:200, attack:10, atkInterval:null, assaultEvery:[2,4], assault:{ count:1, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    thug_squad_avenue: {
      name:'里朋一家', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      image:null, bg:'sofia_slum', fit:{ mode:'cover', pos:'center 25%' },
      /* 群戰分層（ver -2061，美術 23c88dfe）：掩體一層＋每人一層，疊回＝原圖；人都疊在掩體上（被擋處已剪掉）。
         總血沿用原卡（200）平均分給每人；每掉一份倒一個（倒誰看子彈落點）。人站在掩體後、腳被剪掉 ⇒ 不畫影子。 */
      group:{ cover:'resources/enemy/man_thug_squad_avenue_layers/cover.webp', dir:'resources/enemy/man_thug_squad_avenue_layers/', fall:'resources/enemy/anim/man_thug_squad_avenue_hit_v1_slim/', prefix:'thug_', order:[3,4,5,2,1], hp:200, shadow:false },
      hp:200, attack:10, atkInterval:null, assaultEvery:[2,4], assault:{ count:1, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    thug_squad_forecourt: {
      name:'里朋一家', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      image:null, bg:'sofia_slum', fit:{ mode:'cover', pos:'center 25%' },
      /* 群戰分層（ver -2061，美術 23c88dfe）：掩體一層＋每人一層，疊回＝原圖；人都疊在掩體上（被擋處已剪掉）。
         總血沿用原卡（200）平均分給每人；每掉一份倒一個（倒誰看子彈落點）。人站在掩體後、腳被剪掉 ⇒ 不畫影子。 */
      group:{ cover:'resources/enemy/man_thug_squad_forecourt_layers/cover.webp', dir:'resources/enemy/man_thug_squad_forecourt_layers/', fall:'resources/enemy/anim/man_thug_squad_forecourt_hit_v1_slim/', prefix:'thug_', order:[3,4,5,6,2,1], hp:200, shadow:false },
      hp:200, attack:10, atkInterval:null, assaultEvery:[2,4], assault:{ count:1, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    thug_squad_carriage: {
      name:'里朋一家', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      image:null, bg:'sofia_slum', fit:{ mode:'cover', pos:'center 25%' },
      /* 群戰分層（ver -2061，美術 23c88dfe）：掩體一層＋每人一層，疊回＝原圖；人都疊在掩體上（被擋處已剪掉）。
         總血沿用原卡（200）平均分給每人；每掉一份倒一個（倒誰看子彈落點）。人站在掩體後、腳被剪掉 ⇒ 不畫影子。 */
      group:{ cover:'resources/enemy/man_thug_squad_carriage_layers/cover.webp', dir:'resources/enemy/man_thug_squad_carriage_layers/', fall:'resources/enemy/anim/man_thug_squad_carriage_hit_v1_slim/', prefix:'thug_', order:[2,3,4,5,1], hp:200, shadow:false },
      hp:200, attack:10, atkInterval:null, assaultEvery:[2,4], assault:{ count:1, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    manu: {
      name:'馬努', story:1, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      /* ver -1838（Ray：「man_thug_dual 馬努戰換這張圖」）—— fit 照單人惡棍卡那一套。原本借他 `draw` 立繪的 `enemy_manu` 鍵留著。 */
      image:'enemy_thug_dual', bg:'sofia_slum', fit:{ mode:'contain', pos:'center bottom', scale:0.8, shiftY:-0.04 },
      hp:200, attack:10, atkInterval:null, assaultEvery:[2,4], assault:{ count:1, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:6 } ],
    },
    /* ══ 巨型蜈蚣（ver -423（-893 前用詞），Ray 的敵人卡）══════════════════════════════
       第一場**船艦戰**的怪。卡上的每一欄都照抄成絕對值（鐵律 1／§6.5.2）。 */
    centipi: {
      name:'巨型蜈蚣',
      story:1, counterStagger:1, boss:1,   // ← 蜈蚣（劇情 BOSS，Ray 點名）   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[2,0], '霰彈槍':[0.5,0], '萊福槍':[1,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:1, hp:40, count:2, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      /* ⚠ 「不疊加」＝場上同時只有一個紅點（見 defense.scheduleAssault 的 `noStack`）。 */
      /* ⚠⚠ **三張時段差分**（Ray：「上午下午用 Centipi_day，晚上用 night，
         黃昏黎明用 Centipi_dd」）。寫成 `{day,dd,night}` 三個槽，時段→槽的對應
         只有一處：`modules/enemy.js` 的 `enemyImage()`（鐵律 7）。 */
      image:'enemy_centipi_side',   // 側面飛行圖（ver -2471）；舊的三時段整張圖含背景，側面版只有怪 ⇒ 補 bg（分層天空）
      bg:'sky_cirrus_day', fit:{ mode:'contain', pos:'center center' },
      /* ⚠⚠ `kind:'aerial'`＝**飛行敵人自成一類**（ver -869，Ray：「把飛行敵人跟
         一般敵人分開就好了，不要跑 harm，擊敗一樣寫淨化」）——
         結算副標照樣「已淨化」（i18n winSubBy.aerial）、降臨/淨化特效照樣吃
         （enemy.js 的 ENTRANCE_KINDS/PURIFY_KINDS 都含 aerial）。 */
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'D',
      stageScale:1,
      stack:1,
      brBonus:0.5,
      hp:440,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      /* 蓄力攻擊（紅點那一發）：傷害 20、**3~5 秒發動一次**、不疊加。
         ⚠ `atkInterval` 給**區間**（陣列）＝每次隨機；給數字＝固定（舊卡不受影響）。 */
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      /* ⚠⚠ 「3~5 秒發動一次」是**發動頻率**不是蓄力長度 —— 所以走 `assaultEvery`
         （＝`ASSAULT_MIN`/`ASSAULT_MAX`），不是 `atkInterval`（那是紅點給你幾秒反應）。
         兩個都叫「秒」但意思完全不同，混用會讓怪要嘛不打人、要嘛打不完。 */
      atkInterval:null,
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      noStack:true,
      entrance:'se_enemy_centipi',    // 登場音（ver -790，船戰各自獨立；蜈蚣＝自己的叫聲）
      assaultSe:[],                   // 發動攻擊不吼（ver -3050，Ray：「蜈攻不要放 dragonroar」—— 沒寫會退回 dragonroar）
      special:[],
      /* 盤面配置 `33344, loop`：3＝九宮格、4＝16 宮格，打完五盤沒死就從頭再來。 */
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      /* 延時懲罰：**5 秒**（ver -458 由 4 調成非魔女的統一預設）、傷害 10、單爪特效。 */
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'centipi_claw',   // 專屬：爪痕＋蜈蚣叫聲
      },
      delayVenom:true,   // 延時＝往前噴毒、一秒後綠色毒雨由左往右射過全畫面，數字盤沾上三片黏液到清盤（ver -2533／-2535，Ray）
      venomSlimes:[0,1,2,3,4,5,6,7,8].map(i=>'resources/fx/venom/venom_'+i+'.webp'),   // 盤面潑痕：GPT 九宮格切的九張，輪用（ver -2543，Ray）
      rainSe:['se_bulletsfly1','se_bulletsfly2','se_bulletsfly3','se_bulletsfly4'],   // 毒雨擊中的子彈飛行音（同樹寄龍的鱗雨；寫在卡上戰鬥的音效預載才掃得到）
      /* ⚠⚠ **抗性／弱點／破防增傷**（ver -423 起真的生效，之前只是放著）：
         值是**加減成**，套在 `combat.enemyDamage` 那一個計算點上（鐵律 7）。
           resist.basic   普攻減傷 20%
           weak.counter   全反擊武器增傷 100%
           dualBonus      破防（雙槍窗口）增傷 20% */
      /* 反擊之後的兩件事（卡上分開寫，程式也分開讀）：
           counterBuff  反擊攻擊增益：普攻 ×2、持續 5 秒
           counterStun  反擊硬直：被反擊後 3 秒才發起下一次主動攻擊 */
      /* 掉落物：**各自擲骰**（Ray：「可能都掉，可能都不掉」）——
         `p` 是機率，沒寫＝必掉（舊卡不受影響）。 */
      loot:[ { id:'venom_fang',   n:1, p:0.10 },
             { id:'venom_claw',   n:1, p:0.33 },
             { id:'chitin_wing',  n:1, p:0.10 },
             { id:'chitin_shell', n:1, p:0.33 } ],
      /* 金錢：HP 的 120%~150%。 */
    },
    /* ══ 羽蛇（ver -500，Ray 的敵人卡）══════════════════════════════════
       飛行限定的隨機敵（[場景：飛行][區域：全陸域][稀有等級：E]—— 那三格住在
       flight/index.html 的 ENEMY_KINDS.serpent：rarity/fromStage/landOnly，
       兩邊註解互指）。**stage2 的劇情之後才會加入隨機敵人**（fromStage:2）。
       ⚠ 卡上的「劇情」（好快！／廣域破片砲）在 battles.flight_serpent 的 talk；
         「戰鬥結束」那一段（Sturm／Deck_Chaos／著水）是 stage2 劇本的戲，
         觸發點與素材（Deck_Chaos）都還沒有 —— 等 Ray 的 stage2 稿再接。 */
    serpent: {
      name:'羽蛇_A',
      story:1, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      kind:'aerial',               // 飛行敵人自成一類（ver -869，Ray）→ 副標照樣「已淨化」
      deathFx:'dive',              // 擊敗不淨化（ver -3066，Ray：「發動最後一次不扣血的劇情攻擊，由上往下然後消失在畫面，閉棺」）：A 的俯視圖由上往下劃過，劃完才閉棺
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_serpent_side',   // 側面飛行圖（ver -2471）；舊的三時段整張圖含背景，側面版只有怪 ⇒ 補 bg（分層天空）
      bg:'sky_cumulus_day', fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:3,               // 蓄力窗口 3 秒（固定；原 4，ver -3087 Ray「所有怪的縮圈速度減1秒」）
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      noStack:true,                // 不疊加：場上同時只有一個紅點
      /* 降臨著地音（ver -745，Ray：「se 不放 se_saintintall 而是放羽蛇叫聲」）——
         禍魘的著地預設是 sfx_saint，這張卡覆寫成牠自己的吼叫（enemy.js 讀）。 */
      entrance:'se_enemy_serpent',
      featherBlock:{ n:0, dir:'resources/enemy/fx/serpent_feathers/', count:16, v:2, skip:[6,12,13] },   // ver -2792（羽毛圖＝GPT 畫的 16 根，dir 底下 feather_00..15）：延時／點錯＝往後噴羽毛＋數根大羽毛封住上半畫面（擋攻擊圈、點不到），清盤或被主動攻擊打到才吹走；n＝貼幾根（0＝隨機 3～4）
      assaultSe:['se_enemy_serpent'],   // ver -2768（Ray：「要拿掉的是 dragonroar」）：發動攻擊放羽蛇自己的叫聲；劃破空氣的音效待 Ray 給檔後加進這個陣列
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      /* 蓄力攻擊「毒牙特效」＝咬痕（bite）；延時單爪、點錯鈍器（同卡）。 */
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'serpent_bite',   // 專屬：牙印＋羽蛇吼叫
      },
      /* 弱點：反擊武器 +100%、**散射武器（霰彈槍類）再 +150%**（Ray 的卡）——
         `cat:<武器類別>` 只對反擊傷害生效，判定在 combat.applyEnemyMods（唯一一處）。 */
      loot:[ { id:'venom_fang',    n:1, p:0.10 },
             { id:'azure_scale',   n:1, p:0.33 },
             { id:'azure_feather', n:1, p:0.33 } ],
      /* 金錢：HP 的 50%~70%。 */
    },
    /* ══ 空中怪 16 隻（ver -2268，Ray：「把怪接上去 進怪卡 數值先用羽蛇」）══════════════
       ⚠ **數值整組照抄羽蛇（serpent）**，是暫填 —— Ray 給卡之後逐張改。
       ⚠ 刷新規則在 flight/index.html 的 `SKY_FLIGHT_KINDS`（rarity E／fromStage 2／landOnly，同羽蛇）；
         戰鬥卡 `flight_<鍵>` 由 config.js 的 `SKY_FLIGHT_KINDS` 生成（三份互指）。
       ⚠ 與羽蛇**不同**的只有：`story:0`（隨機遭遇）、受擊不用羽蛇吼叫（`serpent_bite`→`bite`）、
         不寫 `entrance`（羽蛇的叫聲是牠自己的）、`loot` 空（掉落是那張卡的內容，等 Ray）。
       ⚠ 背景三種雲景輪流排（`sky_cumulus_day`／`sky_towers`／`sky_cirrus_day`）。⚠ 戰鬥上半的背景**不走時段候選鏈**
         （`enemy.setEnemy` 直接 `bgUrl(基底名)`）—— 寫基底名 `sky_cumulus` 會 404 成黑底，所以寫實際存在的檔名，暫時都是日景。
       ⚠ 待機動畫走 `ENEMY_IDLE`（鑰匙＝圖檔名），有登記的自動吃到。 */
    sky_twinwyvern: {
      name:'雙頭翼龍_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky_twinwyvern_side',
      bg:'sky_cumulus_day',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    /* ══ 吸根蚊（地下湖，12-12 敵人副理交件；Ray：「在蚊子被擊退前會一直吸取玩家HP並轉成自己HP」）══
       I＝suck_i（ENEMY_IDLE）、A＝suck_a（ENEMY_ATK，打到第 50 格）；之後由 `suck` 接手（enemy.js 的 suckStart）：
       A 播完在第 97～99 格循環 → **清盤**才放 R（suck_r，中彈掉出畫面）→ 等 1 秒 → 從畫面外飛回原位 → 接回 I。
       吸血：打到之後（第 51 格起）每秒吸 `perSec` 點，玩家扣多少吸根蚊就回多少，R 那一刻停（combat.lifeSteal）。
       ⚠ 數值整組照羽蛇暫填（同空中怪 16 隻）；現在只有測試戰 `test_rootgnat` 叫得出來，不進任何怪池。 */
    uglake_rootgnat: {
      name:'吸根蚊',
      story:0, counterStagger:1, boss:0,
      Ganymede:-0.2,
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 吸血是牠的招，大絕不開
      kind:'aerial',
      riseFx:0,
      hitSe:null,
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:0,   // 一次一顆圈
      image:'enemy_uglake_rootgnat_side',
      bg:'undercity_skybattle/uc_room_16',   // 16 號腔室（_uglake_spec 吸根蚊那一列）的空戰底圖
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{ delay:'claw1', wrong:'blunt', assault:'bite' },
      skyDir:-1,   // 頭朝左 ⇒ 捲動背景往右捲（12-12 Ray：「要跟怪的頭朝向相反」）
      drift:{ amp:0.5 },   // 12-12 Ray：「飛行怪都要有遠近上下左右飄移感」：遠近／上下左右漂（幅度減半＋I 框縮到蚊子約佔敵窗寬 80%，漂到最大也不出框）
      noHitFx:true,   // 12-12 Ray：「不要有受擊效果」—— 吸血那一下只扣血（＋畫面震動），不放齒痕／紅閃／受擊音／「被擊中」
      loot:[],
      suck:{ loop:[97,99], from:51, perSec:4, lockFloor:0.2,   // 鎖血測試時吸到 20% 就停住（看得到在吸，又不會一直空吸）
             r:'resources/enemy/anim/mon_uglake_rootgnat_suck_r_v1/', waitMs:1000, flyMs:1100,
             se:{ idle:'se_rootgnat_idle', dive:'se_rootgnat_dive', stab:'se_rootgnat_stab', suck:'se_rootgnat_suck',
                  hit:'se_rootgnat_hit', hitAt:0, fall:'se_rootgnat_fall', fallAt:3, flyin:'se_rootgnat_flyin' } },
    },
    /* ══ 螢光蟲后（地下湖，12-13 Ray：「蟲后轉20度那份接進戰鬥」）══
       動畫只有 I（Gemini 側飛圖 → Wan → Ray 剪 21 格 → 逆時針 20 度）；A/D/M 播 I＋程式特效（fqGlow）。數值整組照吸根蚊暫填；只有測試戰 `test_fireflyqueen` 叫得出來，不進任何怪池。 */
    uglake_fireflyqueen: {
      name:'螢光蟲后',
      fqGlow:{ tail:[0.84,0.82], flashLead:120, flashMs:1100, holdMs:900, revealMs:3200, swarm:{ n:70, from:10, tail:[0.665,0.69], spanMs:1800, dur:[170,280], tail2:1.8 } },   // 12-13 Ray：M/A＝尾部閃光致盲（數字消失→依序浮回），D＝無數光點高速襲擊；全程式（enemy.js fqBlind／fqSwarm）
      story:0, counterStagger:1, boss:0,
      Ganymede:-0.2,
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 吸血是牠的招，大絕不開
      kind:'aerial',
      riseFx:0,
      hitSe:null,
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:0,   // 一次一顆圈
      image:'enemy_uglake_fireflyqueen_side',
      ucHome:13,   // 固定在 13 星孔廳（12-14）：戰鬥背景一律黑幕＋發光蟲，不管在哪裡撞上（enemy.ucRoomOf）
      bg:'undercity_skybattle/uc_room_16',   // 16 號腔室（_uglake_spec 吸根蚊那一列）的空戰底圖
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{ delay:'claw1', wrong:'blunt', assault:'bite' },
      skyDir:-1,   // 頭朝左 ⇒ 捲動背景往右捲（12-12 Ray：「要跟怪的頭朝向相反」）
      drift:{ amp:0.5 },   // 12-12 Ray：「飛行怪都要有遠近上下左右飄移感」：遠近／上下左右漂（幅度減半＋I 框縮到蚊子約佔敵窗寬 80%，漂到最大也不出框）
      noHitFx:true,   // 12-13 Ray：「不要有震動以外的受擊效果」—— 扣血只留畫面震動（不放齒痕／紅閃／受擊音／受擊語音／「被擊中」）
      loot:[],
    },
    /* ══ 樹皮巢蜂（地下湖類蟲第二批，12-13 Ray：「現在開始做樹皮巢蜂」）══
       動畫只有 I（12-12 Ray 剪 28 格）；A/D/M 先播 I，戰法等 Ray 定。數值整組照螢光蟲后暫填；只有測試戰 `test_barkwasp` 叫得出來，不進任何怪池。 */
    uglake_barkwasp: {
      name:'樹皮巢蜂',
      story:0, counterStagger:1, boss:0,
      Ganymede:-0.2,
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 吸血是牠的招，大絕不開
      kind:'aerial',
      riseFx:0,
      hitSe:null,
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:0,   // 一次一顆圈
      image:'enemy_uglake_barkwasp_side',
      bwNest:{ from:[0.80,0.68], curlSize:0.16, curl:[0,1,2,3,4,5,6,7].map(i=>'fx_babywasp_curl_'+i), n:[3,5], size:[0.32,0.48], rot:25, ringD:0.7, ringMs:[3800,5200], exitSlide:false, dash:{ ms:260, scale:1.1 }, se:{ idle:'se_barkwasp_wing', dash:'se_barkwasp_dash', dashPeakMs:1050, swarm:'se_barkwasp_swarm' },
        dirs:[0,1,2,3,4,5,7,8].map(c=>['resources/enemy/anim/mon_uglake_babywasp_cling_c'+c+'_slim/', c===0?11:2]) },   // 12-13 Ray：D／M＝蜷縮小蜂從尾洞往後射出、各方向飛入趴窗（大一倍）；纏住期間 DMA 都走 A；A＝離開畫面→衝刺劃過；被攻擊小蜂飛走；每隻小蜂帶攻擊圈、沒點掉就觸發 A（扣卡上 attack）；點掉＝碎成頭／翅／身往右飛走；清盤全部打掉（c6 Ray 說不能用）
      bg:'undercity_skybattle/uc_room_16',   // 16 號腔室（_uglake_spec 吸根蚊那一列）的空戰底圖
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{ delay:'claw1', wrong:'blunt', assault:'bite' },
      skyDir:-1,   // 頭朝左 ⇒ 捲動背景往右捲（12-12 Ray：「要跟怪的頭朝向相反」）
      drift:{ amp:0.5 },   // 12-12 Ray：「飛行怪都要有遠近上下左右飄移感」：遠近／上下左右漂（幅度減半＋I 框縮到蚊子約佔敵窗寬 80%，漂到最大也不出框）
      noHitFx:true,   // 12-13 Ray：「不要有震動以外的受擊效果」—— 扣血只留畫面震動（不放齒痕／紅閃／受擊音／受擊語音／「被擊中」）
      loot:[],
    },
    /* ══ 骨蕨懸刺者（地下湖，正面爬牆，12-13 Ray：「先做噴絲程式 朝viewer扇型放射噴出 纏住數字盤 邏輯同裹屍布」）══
       動畫：I＝貼洞壁原地爬（20 格）；A/D/M 暫時都播噴絲片（silk_atk_v1：噴絲 14＋回檔 6）＋程式噴絲（silkShot：尾器噴、像雷射持續噴）＋綑盤（shroudBind silk：同守墓者，點 10 下才散）。
       左右爪／瘴氣／踉蹌做好再分。數值照裹屍寡婦暫填；只有測試戰 `test_spider` 叫得出來，不進任何怪池。 */
    uglake_spider: {
      name:'骨蕨懸刺者',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],
      assault:{ count:1, gap:0 },
      kind:'beast',
      riseFx:0,
      hitSe:null,
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_uglake_spider_front',
      ucHome:6,   // 固定在 6 瘴氣間（12-14）：戰鬥背景一律瘴氣間（enemy.ucRoomOf）
      drift:{ wall:{ spd:1.4, size:0.35, ceil:0.16, yMax:0.72, x:[0.15,0.85], wait:[1.5,4.5], shadow:0.8, shadowOff:0.035 } },   // 12-14 爬牆游走（Ray 在瘴氣間試看頁 spider_test.html 調的值；enemy.startWallCrawl）   // 12-13 Ray：「蜘蛛要上下左右平移」—— 在牆上爬：上下左右平移、不做遠近
      bg:'undercity_skybattle/uc_room_6',   // 6 瘴氣間（Ray：「背景是瘴氣森林的捲動地圖」—— 藤蔓石壁、牠在牆上爬）
      fit:{ mode:'contain', pos:'center center' },
      hp:340,   // ＝裹屍寡婦（暫填）
      attack:17,
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],
      hitFx:{ delay:'gas_hit', wrong:'bite', assault:'claw1' },   // 12-18 A.L.「spider ad對調」：A＝撲襲爪擊循環、D＝噴毒氣   // A＝毒氣不出爪痕（12-14）；每一爪的單爪受擊由 clawHit 指定 claw1
      loot:[],
      /* 12-14 Ray：「讓左右攻擊loop直到清盤才接踉蹌」「每一爪都要配單爪受擊與演出窗震動」
         借吸根蚊的循環機制（suck）：A＝海螺撲襲，播完在 12~38 循環；每一爪（claws 那幾格）＝單爪受擊（hitFx.assault）＋敵窗震動，
         第一爪照 A 的傷害，之後每一爪扣 clawDmg；清盤 ⇒ 接踉蹌（r，rStay：不飛走，播完回待機）。perSec:0＝不吸血。 */
      gasAssault:{ at:[0.50,0.47], col:[132,178,70], se:'se_spider_gas', roarSe:'se_spider_roar' },   // 12-14 A.L.：「蜘蛛音都先用1」
      deathSe:'se_spider_death',   // 擊敗哀號（enemy.purgeEnemy）
      deathFx:'drop',   // 12-14 A.L.：「打死直接墜落 背景不要動」—— 停在當下姿勢往下掉出敵窗、背景凍住（死亡動畫剪好後換成那一支）
      // A 毒氣（12-14 Ray）：圈縮完才噴毒起霧，霧罩著時圈點不到，清盤吼散（enemy.gasLand／gasClear）
    suck:{ on:'atk', loop:[12,38], from:12, perSec:0, claws:[12,27], clawDmg:7, shake:0.012,
             r:'resources/enemy/anim/mon_uglake_spider_front_stagger_v1_slim/', rStay:true, se:{ hit:'se_rootgnat_hit', fall:'se_spider_knock', fallAt:2 },   // 被擊落：暫用吸根蚊的被打／墜落（12-14 配音）
             rSpin:{ at:[0.41,0.66], deg:-45, ms:500, dir:[-0.7,1] }, rBack:{ ms:1100, waitMs:500, se:'se_spider_crawl' } },   // 12-14 Ray：「播放同時以左胸那朵花為圓心 逆時針轉 並向左下移出」；轉出後空一下，待機從畫面外飛回
    },
    /* ══ 囊冠飛魘（地下湖，12-13 Ray 改戰法：「ADM都是轉頭噴血 但是玩家反擊他就會從背後往後噴出卵 然後幼體進入 每一個幼體都帶攻擊圈
       點掉就爆掉不扣血 沒點掉就出轉頭噴血 噴的時候還留存的幼體每一隻都會同時爆掉 每多一隻玩家受的傷害越多 且血濺數字窗」）══
       A／D／M＝轉頭噴血那支 Kling（第 2 格起蓋滿敵窗，第 12 格打到）。
       反擊＝照常扣敵血＋從背後（larvae.spray.from，I 畫格裡的比例位置）往右噴卵，幼體從右邊飄進來，每隻帶一顆自己的圈（ringMs）。
       點圈／點幼體＝爆掉不扣血；任一顆圈縮完＝轉頭噴血；任何一口轉頭噴血（A／D／M、圈縮完）打到時，開噴前就在場的幼體全部一起爆（反擊引發的那口不炸自己放出的幼體）：扣 burstDmg×隻數、血濺數字盤（換盤才清）。
       清盤＝剩下的幼體快速飄走。受擊只留震動（noHitFx）。
       ⚠ 數值整組照吸根蚊暫填；只有測試戰 `test_saccrown` 叫得出來，不進任何怪池。 */
    uglake_saccrown: {
      name:'囊冠飛魘',
      story:0, counterStagger:1, boss:0,
      Ganymede:-0.2,
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'aerial',
      riseFx:0,
      hitSe:null,
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:0,
      image:'enemy_uglake_saccrown_side',
      bg:'undercity_skybattle/uc_room_16',   // 暫借吸根蚊那一間（囊冠飛魘還沒分腔室）
      fit:{ mode:'contain', pos:'center center' },
      hp:270,
      attack:17,
      atkInterval:3,
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{ delay:'claw1', wrong:'blunt', assault:'bite' },
      skyDir:-1,   // 頭朝左 ⇒ 捲動背景往右捲
      drift:{ amp:0.5 },   // 飛行怪遠近上下左右漂
      noHitFx:true,   // 12-13 Ray：「受擊牙印等效果拿掉只留震動」—— 扣血只留畫面震動（不放齒痕／紅閃／受擊音／受擊語音／「被擊中」）
      loot:[],
      larvae:{ from:'right', spray:{ from:[0.55,0.55], dir:'right', n:42, ms:600, se:['se_saccrown_egg1','se_saccrown_egg2','se_saccrown_egg3','se_saccrown_egg4'], seN:7 }, spawnMs:450, n:[3,5], max:5, kinds:[1,2,3,4], ringMs:[3800,5200], tapDmg:0, burstDmg:8, se:'se_saccrown_burst' },   // 12-13 Ray 改戰法（見上）：反擊⇒背後噴卵放幼體；每隻帶圈，點掉不扣血；圈縮完⇒轉頭噴血，場上幼體全爆＝burstDmg×隻數＋血濺數字盤
    },
    /* ══ 地下湖遭遇怪的暫用戰鬥卡（12-14 Ray：「其他隨機 3d飛行怪也放入」「沒跑idle的都不進這個場景」；鱗刃風蜥等 4 隻 12-11 已移出地下湖）══
       飛行頁地下古城隨機遭遇交棒進來用。只有 I（Ray 剪的側面飛行待機），A/D/M 先播 I，數值整組照吸根蚊暫填；動畫做好再補。 */
    uglake_sewnwing: {
      admSame:1,   // ADM 同一個動作（12-14 A.L.）：D／M 打到也放空戰撞擊組
      name:'縫翅刃蟲',
      story:0, counterStagger:1, boss:0, Ganymede:-0.2,
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'aerial', riseFx:0, hitSe:null, tier:'B', atype:'S', stageScale:1, stack:0,
      image:'enemy_uglake_sewnwing_side',
      bg:'undercity_skybattle/uc_room_16',
      fit:{ mode:'contain', pos:'center center' },
      hp:270, attack:17, atkInterval:3, assaultEvery:[2,4], assault:{ count:1, gap:0 }, noStack:true,
      special:[], boardGrids:[9,9,9,16,16],
      delayPenalty:{ seconds:5, damage:10 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'sting_bite', wrong:'sting_bite', assault:'sting_bite' }, assaultSe:'se_barkwasp_dash',   // 12-14 A.L.「照掠飛者那樣改」：ADM 同一支片、受擊一律齒痕（舊的齒痕／爪痕／鈍擊與受擊音拿掉）
      skyDir:-1, drift:{ amp:0.5 }, loot:[],
    },
    uglake_hornbeetle: {
      name:'根角鞘翅甲',
      story:0, counterStagger:1, boss:0, Ganymede:-0.2,
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'aerial', riseFx:0, hitSe:null, tier:'B', atype:'S', stageScale:1, stack:0,
      image:'enemy_uglake_hornbeetle_side',
      bg:null,   // 12-14 A.L.「翅甲移出地下都市」：不再用地下古城的戰鬥背景（車輪名單、飛行遭遇也一併拿掉）
      fit:{ mode:'contain', pos:'center center' },
      hp:270, attack:17, atkInterval:3, assaultEvery:[2,4], assault:{ count:1, gap:0 }, noStack:true,
      special:[], boardGrids:[9,9,9,16,16],
      delayPenalty:{ seconds:5, damage:10 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'claw1', wrong:'blunt', assault:'bite' },
      skyDir:-1, drift:{ amp:0.5 }, loot:[],
    },
    uglake_tailhawk: {
      name:'長軀蜓',
      story:0, counterStagger:1, boss:0, Ganymede:-0.2,
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'aerial', riseFx:0, hitSe:null, tier:'B', atype:'S', stageScale:1, stack:0,
      image:'enemy_uglake_tailhawk_side',
      bg:null,   // 12-14 A.L.「這個也移出」（同根角鞘翅甲）：移出地下古城——不用地下古城戰鬥背景、車輪名單與飛行遭遇一併拿掉
      fit:{ mode:'contain', pos:'center center' },
      hp:270, attack:17, atkInterval:3, assaultEvery:[2,4], assault:{ count:1, gap:0 }, noStack:true,
      special:[], boardGrids:[9,9,9,16,16],
      delayPenalty:{ seconds:5, damage:10 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'claw1', wrong:'blunt', assault:'bite' },
      skyDir:-1, drift:{ amp:0.5 }, loot:[],
    },
    uglake_budlantern: {
      name:'燈籠蠟蟬',
      story:0, counterStagger:1, boss:0, Ganymede:-0.2,
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'aerial', riseFx:0, hitSe:null, tier:'B', atype:'S', stageScale:1, stack:0,
      image:'enemy_uglake_budlantern_side',
      bg:null,   // 12-14 A.L.「這隻也移出」（同根角鞘翅甲、長軀蜓）：移出地下古城——不用地下古城戰鬥背景、車輪名單與飛行遭遇一併拿掉
      fit:{ mode:'contain', pos:'center center' },
      hp:270, attack:17, atkInterval:3, assaultEvery:[2,4], assault:{ count:1, gap:0 }, noStack:true,
      special:[], boardGrids:[9,9,9,16,16],
      delayPenalty:{ seconds:5, damage:10 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'claw1', wrong:'blunt', assault:'bite' },
      skyDir:-1, drift:{ amp:0.5 }, loot:[],
    },
    uglake_sicklearm: {
      admSame:1,   // ADM 同一個動作（12-14 A.L.）：D／M 打到也放空戰撞擊組（enemy.showHitFx）
      name:'鐮臂掠飛者',
      story:0, counterStagger:1, boss:0, Ganymede:-0.2,
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'aerial', riseFx:0, hitSe:null, tier:'B', atype:'S', stageScale:1, stack:0,
      image:'enemy_uglake_sicklearm_side',
      bg:'undercity_skybattle/uc_room_16',
      fit:{ mode:'contain', pos:'center center' },
      hp:270, attack:17, atkInterval:3, assaultEvery:[2,4], assault:{ count:1, gap:0 }, noStack:true,
      special:[], boardGrids:[9,9,9,16,16],
      delayPenalty:{ seconds:5, damage:10 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'sickle_cross', wrong:'sickle_cross', assault:'sickle_cross' }, assaultSe:'se_barkwasp_dash',   // 12-14 A.L.：ADM 同一支片、受擊一律兩道雙爪痕（舊的齒痕／爪痕／鈍擊與受擊音拿掉）；音效換昆蟲衝刺（沒寫會退回龍吼）
      skyDir:-1, drift:{ amp:0.5 }, loot:[],
    },
    uglake_swarmling: {
      admSame:1,   // ADM 同一個動作（12-14 A.L.）：D／M 打到也放空戰撞擊組（enemy.showHitFx）
      name:'群飛蟲',
      story:0, counterStagger:1, boss:0, Ganymede:-0.2,
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'aerial', riseFx:0, hitSe:null, tier:'B', atype:'S', stageScale:1, stack:0,
      image:'enemy_uglake_swarmling_side', flock:{ min:3, max:3 }, airOutMs:240, airSweepMs:300, assaultSe:'se_barkwasp_dash',   // 劃過音＝昆蟲衝刺（12-14 A.L.「昆蟲為什麼放龍的音效」：沒寫會退回龍吼 se_enemy_dragonroar）
        // 劃過 620→300ms、移出 380→240ms（12-14 A.L.「掃過畫面不夠快」）
        // 12-14 A.L.「群飛蟲一次出三隻」「三隻要朝同一個方向 攻擊是羽蛇那種快速移出 然後迅速畫過畫面」：空戰編隊（enemy.startFlock，同骨脊長帶）—— 同一張圖排三隻、同向；總血 270 平均分、打掉一份墜一隻；攻擊＝airAssault 隨機一隻快速移出畫面再劃過
      bg:'undercity_skybattle/uc_room_16',
      fit:{ mode:'contain', pos:'center center' },
      hp:270, attack:17, atkInterval:3, assaultEvery:[2,4], assault:{ count:1, gap:0 }, noStack:true,
      special:[], boardGrids:[9,9,9,16,16],
      delayPenalty:{ seconds:5, damage:10 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'swarm_dash', wrong:'swarm_dash', assault:'swarm_dash' },   // ADM 同一個攻擊（12-14 A.L.）：受擊一律同一套   // assault 原 bite（齒痕），12-14 A.L.「不要有齒痕受擊特效」
      skyDir:-1, drift:{ amp:0.5 }, loot:[],
    },
    sky_boneray: {
      name:'骨刺飛鰩_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky_boneray_side',
      bg:'sky_towers',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    sky_ribwhale: {
      name:'浮空骨鯨_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky_ribwhale_side',
      bg:'sky_cirrus_day',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    /* 樹寄生石龍（ver -2444，地下古城的空戰；數值暫填＝浮空骨鯨，Ray 給卡再改）。
       `sky:'undercity'` ＝四層視差背景（config tuning.skyBattle）；主動攻擊時演「從畫面掃出 → 極近竄過」（enemy.js 的 skyLunge）。 */
    tree_dragon: {
      name:'樹寄生石龍',
      story:0, counterStagger:1, boss:0,
      Ganymede:-0.2,
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'aerial',
      riseFx:0,
      hitSe:null,
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_tree_dragon_low',
      sky:'undercity',
      assaultSe:'se_enemy_dragonroar',
      rainSe:['se_bulletsfly1','se_bulletsfly2','se_bulletsfly3','se_bulletsfly4'],   // 鱗片雨擊中的子彈飛行音（隨機挑、變調，ver -2453）   // 主動攻擊衝出那一刻吼一聲（ver -2450）
      hitPlain:true,
      deathFx:'skyfall',          // 擊敗＝斜下墜出畫面（ver -2456）
      maxRings:2,                 // 畫面上最多同時兩顆圈（ver -2459）
      enrage:{ hp:50, chargeMul:0.5 },   // 半血以後縮圈速度加倍（ver -2459）
      keepRingsOnMiss:true,       // 點錯／延時不清攻擊圈（ver -2455）
      resetRingsOnAssault:true,   // 一發攻擊落下就重置攻擊圈（ver -2455）   // 挨主動攻擊只震畫面（ver -2446，Ray：「不用其他受擊效果」）
      fit:{ mode:'contain', pos:'center center' },
      hp:600,   // ver -2455 Ray：「龍的基本 hp 設 600」
      attack:17,
      atkInterval:3,
      assaultEvery:[3,5],
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    tree_dragon_lift: {   // 12-14 A.L.：樹寄生龍二番戰（升降梯平台戰）——攀在平台邊緣，只露上半身；12-15 換成 A 造型（細手版），出場與待機照 A.L. 剪的
      name:'樹寄生石龍',
      bigWipe:{ on:'ult', wipeSe:'se_crypt_glassbreak', se:'se_enemy_dragonroar', ms:875, shake:0.05, lead:800, every:15 },   // Boss 大招前震盤（12-18 A.L.「Boss 級的大招發招前，一律先把盤面震掉，再放招」）：on:'ult'＝血量門檻那一波就是大招，先 enemy.roarWipe 震掉盤面、lead 毫秒後出圈；every＝兩次震盤至少隔幾秒（defense.bigWipeLead）（吼聲同出場那一吼）
      story:1, counterStagger:1, boss:0,
      Ganymede:-0.2,
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'beast',
      riseFx:0,
      hitSe:null,
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_tree_dragon_lift',
      bg:'undercity/uc_lift_platform',
      assaultSe:'se_enemy_dragonroar',
      hitPlain:true,
      maxRings:2,
      enrage:{ hp:50, chargeMul:0.5 },
      keepRingsOnMiss:true,
      resetRingsOnAssault:true,
      fit:{ bg:[1536,1024] },   // 立繪／待機／出場片都是整個敵窗 768×832，從背景 uc_lift_platform（1536×1024）依高度縮放、置中切出（tools/anim/treelift_film.py）⇒ 縮放位置跟背景走（12-18 修手機寬度錯位）
      noShadow:1,   // 身體在平台後面，爪影固定烘在圖裡（每格重算的投影會抖，12-15 A.L.「影子不要抖」）
      entryFilm:{ dir:'resources/enemy/anim/tree_dragon_lift_slim_entry_v2/', hold:{ frame:88, ms:875, se:'se_enemy_dragonroar', wipe:1 }, reload:1, shake:0.05, jolts:[8,46],   // reload＝片子一開播就跑一次 RELOADING（正常秒數）；hold.wipe＝大吼那一格把盤面震掉換新盤（12-18 A.L.「龍進 idle 前先跑 reloading 照正常秒數 跑完 reloading 後龍吼把盤面震掉」）
       
        landFx:{ at:[[0.17,0.79],[0.80,0.84]], se:'se_rockimpact', dust:{ n:24, spread:0.34, size:0.5, rise:1.3, ms:1200, col:[128,118,104] } } },   // 左爪／右爪落點（敵窗比例）：煙塵＋重擊聲
      riseVines:{ horizon:721/1024, layers:[   // 12-14 A.L.：平台上升、後方樹蔓往下捲（遠層慢、近層快）
        { src:'resources/enemy/lift_vines/vine_far.webp', ar:804/1536, x:0.12, w:0.76, sec:9, bright:1, op:0.9 },
        { src:'resources/enemy/lift_vines/vine_near_a.webp', ar:804/366, x:0.12, w:0.2, sec:3.6, bright:0.55 },
        { src:'resources/enemy/lift_vines/vine_near_b.webp', ar:804/365, x:0.68, w:0.2, sec:4.2, bright:0.55 },
      ] },
      fgCut:'resources/enemy/mon_tree_dragon_lift_slim_fg.webp?v=8564a28d',   // 12-14 A.L.「身體應該在平台後 爪在平台前」：從平台背景切一段蓋住身體下緣，爪子挖空留在前面（對位照上面那組 fit 算的）
      hp:600,
      attack:17,
      atkInterval:3,
      assaultEvery:[3,5],
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{ delay:'claw1', wrong:'blunt', assault:'bite' },
      loot:[],
    },
    sky_mawbat: {
      name:'裂口巨蝠_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky_mawbat_side',
      bg:'sky_cumulus_day',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    sky_eyemoth: {
      name:'千眼巨蛾_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky_eyemoth_side',
      bg:'sky_towers',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    sky_eelswarm: {
      name:'飛鰻群_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky_eelswarm_side',
      bg:'sky_cirrus_day',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    sky_gasjelly: {
      name:'氣囊水母獸_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky_gasjelly_side',
      bg:'sky_cumulus_day',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    sky_armorcrab: {
      name:'甲殼飛鱟_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky_armorcrab_side',
      bg:'sky_towers',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    sky2_spine: {
      flock:{ min:3, max:4 },   // 一組幾隻（ver -2516，Ray）；擊落順序同群戰（enemy.startFlock）
      name:'骨脊長帶_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky2_spine_side',
      bg:'sky_cirrus_day',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    sky2_maskbanner: {
      flock:{ min:2, max:3 },   // 一組幾隻（ver -2516，Ray）；擊落順序同群戰（enemy.startFlock）
      name:'面具長幡_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky2_maskbanner_side',
      bg:'sky_cumulus_day',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    sky2_ringchain: {
      name:'懸環長鏈_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky2_ringchain_side',
      bg:'sky_towers',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    sky2_mouthpillar: {
      name:'群口之柱_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky2_mouthpillar_side',
      bg:'sky_cirrus_day',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    sky2_facecrown: {
      name:'人面花冠_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky2_facecrown_side',
      bg:'sky_cumulus_day',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    sky2_eyeveil: {
      name:'眼之幕_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky2_eyeveil_side',
      bg:'sky_towers',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    sky2_rift: {
      name:'天之裂隙_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky2_rift_side',
      bg:'sky_cirrus_day',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    sky2_maw: {
      name:'無面巨首_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // ＝羽蛇（暫填）
      weaponMod:{ '重機槍':[1,0.3], '霰彈槍':[1.5,-0.5], '萊福槍':[1,0] },   // ＝羽蛇（暫填）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // ＝羽蛇（暫填）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_sky2_maw_side',
      bg:'sky_cumulus_day',
      fit:{ mode:'contain', pos:'center center' },
      hp:270,   // ＝羽蛇（暫填）
      attack:17,   // ＝羽蛇（暫填）
      atkInterval:3,
      assaultEvery:[2,4],   // ＝羽蛇（暫填）
      assault:{ count:1, gap:0 },
      noStack:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ＝羽蛇（暫填）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      hitFx:{
        delay:'claw1',
        wrong:'blunt',
        assault:'bite',
      },
      loot:[],
    },
    /* ══ 空賊船（ver -509，Ray 的敵人卡）══════════════════════════════════
       飛行限定隨機敵（[場景：飛行][區域：**薩梅爾空域外全域**][稀有等級：E]
       [Stage:1 以後才登場]—— 刷新規則在 flight 的 ENEMY_KINDS.pirate：
       rarity/fromStage/notRegion，兩邊註解互指）。
       ⚠ 為什麼不進薩梅爾（Ray 的設定）：**會被防空砲打下來** —— 故事需求，
         不是平衡參數；別因為「帝都附近打不到空賊」就把限制拿掉。
       ⚠ 卡上「攻擊音」那一段（serpent／em_smack）是範本殘留 —— 真正的音寫在
         各受擊行的 `se:`（延時＝艦砲 120mm、點錯＝手槍二、大絕＝se_weapon_cannon），
         照那三個入表。 */
    pirate_ship: {
      name:'空賊船_A',
      story:0, counterStagger:1, boss:0,   // 劇情戰／反擊硬直（ver -495，統一欄位，見 enemies 檔頭）
      Ganymede:-0.2,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.7,0], '霰彈槍':[0.7,0], '萊福槍':[1.5,0] },   // 每把＝[傷害, 迴避]：傷害 正=增傷/負=抗性減傷；迴避＝額外 miss 率(0~1)。都加法(0.1＝+10%)，預設 [0,0]
      openAssault:[1,2],   // 登場第一發大絕的延遲（秒，隨機範圍）；預設 [1,2]。改小＝一登場就攻擊、改大＝緩一下
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },   // 大絕：on=1 才啟用（見檔頭格式說明）
      kind:'ship',                 // 船隻 → 已擊沉
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      /* 主動攻擊落下時的側舷齊射（ver -2489，Ray：「空賊船攻擊時加上砲口火光特效還有向後快速飛走的煙」）：
         ports＝9 門砲口在立繪畫布（1536×1024）上的位置；由船頭往船尾依序開火，煙往船尾（畫面右）快速拖走 */
      assaultFx:{ type:'broadside', canvas:[1536,1024], gap:55,
        ports:[[502,802],[575,802],[648,802],[722,802],[795,802],[868,802],[942,802],[1015,802],[1088,802]] },
      deathFx:'skyfall',          // 擊敗＝斜下沉沒（同樹寄生石龍；ver -2490）
      hitShake:{ assault:'heavy', block:'heavy', delay:'heavy' },   // 砲擊打中＝重震（ver -3007，Ray：「被敵船砲擊畫面要震動」）；點錯是狙擊，照一般
      damageSmoke:{ hp:0.5, rate:18, canvas:[1536,1024], pts:[[640,640],[820,600],[960,640],[1150,720],[1220,730]] },   // 半血起冒黑煙（ver -2490，煙源＝甲板與船尾引擎，目測）
      /* 勾索 → 登艦戰（ver -2545，Ray：「hp 50 以下會射出勾鎖，勾在數字盤上方…勾鎖射出後沒戰勝就進登艦戰」）：
         hp＝觸發門檻（%）、sec＝幾秒內沒擊沉就登艦、to＝登艦戰換上的那張卡（背景寫在那張卡上）。
         hookImg／slideImg＝鉤子與滑索的圖（美術在畫；沒寫＝程式畫的暫代）。 */
      grapple:{ hp:50, sec:10, to:[1,2,3,4,5,6,7,8].map(n=>'sky_pirate_'+n),   // 登艦戰隨機抽一組空賊群戰（-2575）
                hookImg:'resources/fx/grapple/hook.webp',   // -2578 修：-2575 把它寫進了上一行的註解裡，鉤爪退回程式畫的暫代
                canvas:[1536,1024], anchor:[502,802],
                shadowImg:'resources/fx/grapple/board_shadow.webp',   // 靜態退路
                /* 會動的落下人影（美術交件，-2565）：每次登艦隨機一支；補交的放同一個資料夾、加進這張表 */
                shadowAnims:['drop_00','drop_02','drop_03','drop_06','drop_07','drop_09','drop_10','drop_11','drop_13','jumpf_01','jumpf_04','jumpf_07'].map(k=>'resources/fx/skypirate_drop_anim/'+k+'/'),
                landSe:'se_land',   // 登艦落地音（ver -3018，Ray：「找資源裡有無落地音可用」）：湖上甲板的著岸那支；落地同時畫面震一下（enemy.boardingRun）
                shadowVer:'2' },   // -2574 美術原地改成純黑剪影（Ray「不要有任何白線」），12 支全用；同名覆蓋 ⇒ 版本號 +1（換一次圖改一次）   // jumpf_01／04／07 不用（-2567 Ray：護目鏡兩團灰白亮點；04、07 同一個人物同一個問題）   // 登艦時全景落下的人影：美術拆層的第一批空賊 pirate_1 壓成剪影（-2560）   // anchor＝繩頭釘在船頭第一門砲口（立繪畫布座標，同 assaultFx.ports[0]）   // 鉤子：美術交件 491ab6e0（扣在盤面上緣）
      image:'enemy_pirate_side',   // 側面飛行圖（ver -2471）；舊的三時段整張圖含背景，側面版只有怪 ⇒ 補 bg（分層天空）
      bg:'sky_towers', fit:{ mode:'contain', pos:'center center' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:3,               // 蓄力窗口 3 秒（固定；原 4，ver -3087 Ray「所有怪的縮圈速度減1秒」）
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },   // 一般主動攻擊：一波幾顆、每顆間隔秒
      noStack:true,                // 不疊加：場上同時只有一個紅點
      entrance:'se_weapon_cannon',   // 登場音（ver -790，船戰各自獨立；空賊船＝艦砲）
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      delayPenalty:{ seconds:5, damage:10 },
      wrongPenalty:{ damage:5 },
      /* 延時／點錯都是彈孔（牠是用砲跟槍招呼你的）；大絕＝**特大彈孔＋畫面閃紅**
         （`flash:'red'`，ver -509 新演出，實作在 enemy.showHitFx）。 */
      hitFx:{
        delay:'pirate_shipcannon',   // 專屬：艦砲（延時）
        wrong:'pirate_sniper',       // 專屬：狙擊（按錯）
        assault:'pirate_cannon',   // 專屬：艦砲（大絕）
      },
      /* 弱點：反擊 +100%、**單射武器（萊福槍類）再 +150%**（`cat:` 只對反擊生效，
         判定在 combat.applyEnemyMods，同羽蛇卡）。 */
      loot:[ { id:'brass_casing', n:1, p:0.33 } ],
      /* 金錢：HP 的 70%~90%。 */
    },
    /* ══ 空賊船員：登艦戰（ver -2545，空賊船 grapple.to）══════════════════════
       ⚠ **暫代卡**：立繪先借賞金獵人 EP 那張（空賊船員的立繪美術在畫）；hp／attack 暫定（Ray 沒給）。
       背景＝我方船的甲板（resources/background/deck/deck_rapidsail）。打贏＝這一局結束（等於把空賊打退）。 */
    sky_pirate_crew: {
      name:'空賊',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human',                      // 結算副標「已擊敗」
      riseFx:0,
      hitSe:null,
      tier:'E',
      atype:null,
      stageScale:1,
      image:'enemy_bounty_ep',           // ⚠ 暫代（空賊船員立繪交件後換）
      bgBand:'deck/deck_battle',   // -2576：甲板四時段（舊的 deck_rapidsail 不能當戰鬥背景）
      fit:{ mode:'contain', pos:'center bottom' },
      hp:170,                            // 暫定：空賊船剩下的那一半上下
      attack:12,                         // 暫定
      atkInterval:null,
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,16,16],
      delayPenalty:{ seconds:5, damage:5 },
      wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:2, p:0.5 } ],
    },
    /* ══ 空賊群戰 8 組（ver -2575，美術交件：resources/enemy/man_skypirate_<組>.webp＋_layers/pirate_<人>.webp，1254×1254 已對位；說明在 _skypirate_spec.md）══
       登艦戰（空賊船 grapple.to）每次隨機抽一組。沒有掩體層（Ray：只畫人），order＝疊放順序（後→前，照美術交件單）。
       ⚠ 數值全部暫定（Ray：「先接，數值暫定」）：整組 170 血、攻擊 12，同 sky_pirate_crew；倒地動畫還沒有（中彈直接淡出）。 */
    ...Object.fromEntries([[1,[1,2,3,4]],[2,[1,2,3,4]],[3,[1,2,3,4]],[4,[1,2,3]],[5,[1,2,3,4]],[6,[1,2,3]],[7,[2,1,4,3]],[8,[1,2]]].map(([n,order])=>['sky_pirate_'+n, {
      name:'空賊', story:0, counterStagger:1, boss:0, Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2], ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      kind:'human', riseFx:0, tier:'E', atype:null, stageScale:1, hitSe:null,
      image:null, bgBand:'deck/deck_battle', fit:{ mode:'contain', pos:'center bottom', scale:0.68, shiftY:-0.03 },   // 站遠一點（-2579 Ray「槍戰站那麼近幹什麼」）、腳落在血條上方的甲板上（影子才看得到）；甲板四時段（-2576 美術交件；舊的 deck_rapidsail Ray 判定不能當戰鬥背景）
      group:{ dir:'resources/enemy/man_skypirate_'+n+'_layers/', prefix:'pirate_', order, hp:170,
              /* 逐人 I／A／E（ver -2581，美術交件 TO_CODE_skypirate.md）：A／D／M 共用 atk，R＝atk 倒放；E 照紫月軍小隊。
                 ver -2620：三支都改指 `_v3/`（每人三支同一個框，換動作不會縮一下）；槍口火光已畫在攻擊格裡 ⇒ `muzzle:false` 不再程式畫，打到＝攻擊最後一格。 */
              idle:'resources/enemy/anim/man_skypirate_'+n+'_idle_v3_slim/', atk:'resources/enemy/anim/man_skypirate_'+n+'_atk_v3_slim/',
              fall:'resources/enemy/anim/man_skypirate_'+n+'_hit_v3_slim/', fallLead:80, fallMs:625, muzzle:false },
      hp:170, attack:12, atkInterval:null, assaultEvery:[2,4], assault:{ count:order.length>=4?3:2, gap:0 },
      entrance:null, special:[], boardGrids:[9,9,9,9,9],   // 登艦戰一律九宮格（ver -3018，Ray：「登艦戰一律 9 宮格」；這 8 組共用這一份樣板）
      delayPenalty:{ seconds:5, damage:5 }, wrongPenalty:{ damage:5 },
      hitFx:{ delay:'bullet', wrong:'blunt', assault:'bullet_big' },
      loot:[ { id:'brass_casing', n:2, p:0.5 } ],
    }])),
    /* ══ 夏爾森林的野生怪（ver -862，Ray 交卡的 F 表）══════════════════════
       刷怪規則在 script/town.js 的 `shinier_forest.wildSpawn`（出怪率 25%/地點、
       一趟不重複、必出格），實作只有 modules/town.js 的 `wildActDue` 一支（鐵律 8）。
       · **健全猛獸**（kind:'beast' → 結算「已獵殺」，無降臨/淨化特效）：
         山貓/水蛇/山豬/虎王/鴉群/鹿主 —— hp 是 Ray 的表，⚠ **attack 是暫定**
         （Ray 沒給，照 sv 系列的 hp:attack 比例估）。
       · **骸系（禍魘，kind:'harm'）**：熊骸/鹿骸的日夜差分（日晨＝husk/rot、
         黃昏夜晚＝nightmare）—— ⚠ **hp/attack 都是暫定**（Ray 的表寫 ?）。
       · story:0 ＝ 遭遇戰（無開場白；打輸回森林入口）。
       · 掉落照 F 表：五食材＋三素材；虎王的獨角 25%，其餘必掉。
       ⚠ 名字全部**暫定**（Ray 沒給名），交件後照改。 */
    sf_lynx: {
      name:'森林山貓',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'beast',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'S',
      stageScale:1,
      stack:0,
      image:'enemy_sf_lynx',
      bg:'forest_glade_day',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:120,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:'se_enemy_beastgrowl',
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[ { id:'meat_lynx', n:1 } ],
    },
    sf_snake: {
      name:'淺灘水蛇',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'beast',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_sf_snake',
      bg:'forest_shoal_day',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:150,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'bite',
              wrong:'slash',
              assault:'bite' },
      loot:[ { id:'meat_snake', n:1 } ],
    },
    sf_hog: {
      name:'巨山豬',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'beast',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_sf_hog',
      bg:'forest_trail_day',
      fit:{ mode:'contain', pos:'center 70%' },   // 稍微移高（ver -875，Ray；幅度小於獨角虎的 55%）
      hp:150,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blunt',
              wrong:'slash',
              assault:'blunt' },
      loot:[ { id:'meat_boar', n:1 } ],
    },
    sf_tiger: {
      name:'獨角虎王',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'beast',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_sf_tiger',
      bg:'forest_cave_day',
      /* 位置放高、虎頭對畫面中心（ver -874，Ray 指定）：橫式撲擊構圖，頭在圖高
         約 45%——contain 縮完貼底會整隻沉在下緣，55% 讓頭落在敵區正中。 */
      fit:{ mode:'contain', pos:'center 55%' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:'se_enemy_beastgrowl',
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1',
              wrong:'bite',
              assault:'claw' },
      loot:[ { id:'tiger_horn', n:1, p:0.25 } ],   // 虎王的獨角 25%（Ray 表）
    },
    /* ══⚠⚠ 樹靈鹿主（未變異）**沒有敵人卡**（ver -878，Ray：「鹿主不變異是不會
       有戰鬥的」）══ 牠在遺蹟入口是**演出**（中景層 cgBack 的一張去背圖），不是
       可以打的東西 —— 打得到的只有下面那張變異版。
       -870 這裡曾有一張 `sf_deer`（hp600/atk20/purgeFx），連同 config.battles 的
       同名戰鬥卡與遺蹟入口的必出設定一起撤掉了；圖仍在 ASSETS.enemy_sf_deer（預載用）。 */
    /* ══ 鹿主變異（ver -870，Ray 的森林行稿：「鹿主變異 mon_shinierforest_deernightmare
       …蕾：『禍魘！』進入戰鬥」）══ 黃昏後抵達遺蹟入口的劇情戰。
       kind:'harm'＝變異成禍魘（降臨/淨化特效＋「已淨化」）。
       ⚠ hp/attack 暫定（照本尊 600 上調一階；Ray 沒給這一張的數值）。 */
    sf_deer_nightmare: {
      name:'變異樹靈鹿主',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0.3], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      /* ⚠⚠ **一波三顆**（ver -899，Ray：「被命中的話是 3hits」）：櫻花狂亂是**一陣風**，
         但風裡有三下 —— 三顆光圈各自判定，全沒擋到就挨三下。
         ⚠ `gap` 給 0.35 秒（不是 0）：0 會三顆同時出現、疊在一起看不出是三下；
           太長又會拆成三陣風。特效那一層**只生一層畫布**（見 enemy.spawnSakura），
           所以畫面上仍然是一陣連續的狂風。 */
      openAssault:[1,2],
      ult:{ on:1, hp:50, count:4, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0.35 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'A',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_sf_deer_nightmare',
      bg:'ruins_shinier_entrance',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:510,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:21,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      /* 主動攻擊＝**櫻花狂亂飛舞**（ver -899，Ray 指定）：牠是樹靈，用爪痕不對。
         音效（Sturm，兩秒淡出）綁在那一支演出裡，不在 HITFX 的 `se` 上。 */
      hitFx:{ delay:'blood',
              wrong:'slash',
              assault:'sakura' },
      loot:[ { id:'elf_antler', n:1 } ],
    },
    /* ══⚠⚠⚠ 守墓者・不死者之龍（ver -1525）══════════════════════════════════
       規格：`resources/enemy/_tomb_mon_spec.md` §八～九（美術 -1501 交件並交接）。
       > Ray：「數值照鹿主，hp 減半」「走王座徘徊者模式，**不跑淨化**」
       >     「四張是**同一隻**，程式上算四隻，**三隻追擊輪出，一隻留做決戰**」

       **＝ `sf_deer_nightmare` 照抄**，只改規格 §九那張表點名的幾格：
         `hp` 700→**350**／`image`／`bg`／`hitFx.assault` sakura→**bite**／`loot`→**[]**
         ／`kind` harm→**multi**／`entrance`／`entranceBlast`

       ⚠⚠⚠ **`kind:'multi'` 是這一段戲成立的關鍵**：腳本是「**沒有淨化反應**，
         那東西沒有死」。`harm` 會播降臨／淨化特效、結算副標還會印「已淨化」——
         **每打贏一次就與台詞矛盾一次**。`multi` 不在 `ENTRANCE_KINDS`／
         `PURIFY_KINDS`／`winSubBy` 任何一張表上（§6.5.4.4），正好。
       ⚠⚠⚠ **`multi` 不走降臨 ⇒ 那條路上沒有人吼、沒有人震** —— 所以
         `entrance` 與 `entranceBlast` **要自己宣告**（同 `bl_dragon_chase`，ver -1414）。
       ⚠⚠⚠ **鹿主卡上有一行 `entrance:null`** —— 照抄時若把它留在
         `entrance:'se_enemy_roardeer'` 後面，同名鍵**後者勝** ⇒ 龍吟整個沒了，
         而且卡上看起來兩行都在、沒有任何錯誤訊息（ver -1434 踩過）。
         **下面四張卡裡 `entrance` 只出現一次，這一條已經避開了。**
       ⚠ 四張**全部叫「守墓者」**（同王座徘徊者三張同名，-1118）：牠是同一隻，
         玩家不該讀成四隻。
       ⚠ `bg` 只是退路：城鎮插入戰會被 `state.battleBg`（你站的那一格）蓋過去（-592）。
       ⚠ Ray 腳本裡的 `Se_groawing` ＝ `resources/audio/se/enemy_lowroar.mp3`，
         **那支還沒進 `ASSETS`／`tuning.fileGain`** ⇒ 這一版沿用既有的
         `se_enemy_roardeer`（四張龍卡都指它）。要換那一支得先登記，不然是靜靜不播。 */
    gk_seal: {
      formPurge:1,   // 12-08 Ray「手機越跑越慢」「三態只要其中一態出了 前一態就全清掉」：這張卡上場 ⇒ 快取裡別張卡的動畫格全放（enemy.purgeOtherForms）
      name:'守墓者',
      castShadow:{ floor:0.6 },   // 12-06 Ray「影子不要打到牆上 影子只能在地上」：**退路**——背景有 `_floor.webp` 地面遮罩時改走遮罩（enemy.applyFloorClip），這一格不用；沒有遮罩才以 #top 高 60% 以上（牆）不畫
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0.3], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:50, count:4, atk:25, gap:1, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0.35 },
      coffinSeal:{ taps:5 },
      adSwap:1,   // 12-06 Ray：兩種模式 —— 一＝A 射棺／D 飛起掉棺、二＝對調；開場決定（各半），場中點錯 M 結算就翻面（enemy.setEnemy／clipFor、combat 的 ck／adSwapFlip）
      missHeal:0.10,   // 點錯一下＝敵回最大 HP 10%（12-05 Ray；M 打到那一格結算，連點錯累加）
      coffinVeil:{ taps:12, sec:3, on:['delay'], rClip:'resources/enemy/anim/mon_gravekeeper_seal_wide_r_v1/', crashClip:{ dir:'resources/enemy/anim/mon_gravekeeper_seal_wide_crash_v3/', hit:6, fx:[{frame:1,type:'rubble',n:14},{frame:33,type:'shake',level:'heavy'},{frame:33,type:'groundDust',n:10}] /* 12-08 Ray「聖印的龍破棺也要降載」：碎石 26→14、揚塵 22→10 團 */ /* 12-08 Ray「聖印失效龍破棺還是一團煙啊」：第 1／6 格的 smokeBurst 拿掉（碎石、R 落地震動揚塵照舊） */ } },   /* crashClip（12-06 Ray「守墓者破牆攻擊要有煙霧」：第 1 格破牆＝灰石煙霧＋碎石、第 6 格咬合再一團；12-06 Ray：「撞破棺跟撞完後撤接上」「R落地時要震動跟煙塵」「破牆用這個 gk_seal_bite_hailuo_v1_cut_dp_cut」）：破牆 10 格（第 6 格咬合＝扣血；D 飛出畫面後直接從鏡頭前衝進來，不接撲擊起手）＋後撤 31（第 33 格落地＝重震＋揚塵）。v1（撲 17＋咬 19＋後撤）留著 */   // 敵窗石棺（12-05 Ray）：D 命中（M 改放 R＋回血 10%，見 config ENEMY_MISS） ⇒ 石棺墜下蓋敵窗，3 秒內連點 12 下打爆；沒打爆＝龍撞破石棺（衝撞傷害＝attack）   // 棺封（12-05 Ray）：大絕命中 ⇒ 石棺蓋一整欄、點 5 下打碎、點棺不扣 D（modules/coffinseal.js）
      kind:'multi',
      /* ⚠⚠⚠ **每一次守墓者戰都要有降臨特效**（ver -1615，Ray 指定）。
         `kind:'multi'` 本來兩張表都不進（不降臨也不淨化）—— 這一格只把**降臨**
         打開，**淨化仍然不給**：「沒有淨化反應，那東西沒有死」那句台詞要繼續成立。
         實作在 `modules/enemy.js` 的 `isRise()`（同 `purgeFx` 的反向，鐵律 7）。
         ⚠ 卡上原有的 `entrance`／`entranceBlast` 照舊 —— 走降臨那一條時它們
           改在**著地那一刻**發（`LAND_AT`），不是立繪一出現就發。 */
      riseFx:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      riseStyle:'unpurge',   // 降臨＝淨化倒放（ver -1704，Ray；見 enemy.riseClass）
      /* ⚠⚠ **倒地差分**（ver -1701／-1703）：圖、放大倍數、下移、著地線（圖內比例）。
         劇本的 `cgBackDown:'gk_seal'` 與古墓追兵擊退後殘留的那一張都讀這一格（鐵律 7）。
         `shiftY` 是「**胸骨觸地**」算出來的（Ray：「墓主 down 再往下移，以胸骨觸地為準」）：
         胸骨在圖的 0.71 ⇒ 放大 2.3 倍後，下移 0.6 讓那一條落在演出區下緣附近（楣的上方）。 */
      down:{ image:'enemy_gk_seal_down', scale:2.3, shiftY:0.6, groundV:0.71 },
      deathFx:'quake',   // 沒死：不淨化，劇烈一震＋brickcrush（ver -1700，見 enemy.purgeEnemy）
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_gk_seal_wide',   // 12-05 換新 IAR（海螺 1344×768）；舊直式 enemy_gk_seal 留著（追擊／倒地差分還在用）
      bg:'tomb_rotunda',
      fit:{ mode:'contain', pos:'center bottom', scale:2.2, shiftY:-0.5 },   // 12-05 新 IAR 寬畫布（1344×768，主體約佔中間四成寬）（舊直式那組是 scale:1.65, shiftY:0.22）
      hp:270,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      /* ⚠⚠ **進戰鬥的登場音改成聖徒化那一聲**（ver -1650，Ray：「墓主現在進戰鬥會
         roar 兩次，把其中一次改成 se_saintinstall」）——
         劇情層那一拍已經有一聲深沉的獸吼（`cgBackRise` 那一拍的 `se`），
         卡上這一支再吼一次就是同一件事演兩遍。這一聲改成**聖印的鐘聲**，
         讀起來是「那東西又被聖印拉起來了」，與牠的名字（聖印失效）對得上。 */
      entrance:'sfx_saint',
      /* ⚠⚠ **戰鬥中降臨＝龍吟＋降臨音兩聲同時**（ver -1703，Ray：「戰鬥中再降臨是 deerroar
         ＋降臨音兩個音效同時，不要再有其他 se」）—— 只在**戰鬥裡跑降臨**的那幾場響
         （著地那一刻，`enemy.js` 的 landT）；推棺那一場不在戰鬥裡降臨，所以不會疊到劇情那一聲。 */
      entranceAlso:'se_enemy_roardeer',
      entranceBlast:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'gk_coffin_fly', wrong:'gk_coffin_fly', assault:'gk_coffin_fly', ult:'gk_coffin_fly' },   // 12-05 Ray「不要有受擊特效」「不要模糊 用畫面震動好了」：單 A 敵，四種都是飛棺那一支 ⇒ 只放飛棺音
      // 震動：射棺動作全程連震（ENEMY_ATK 的 fx quake，12-05）；不再另寫 hitShake —— 命中那一記 heavy 會蓋掉連震
      loot:[],
    },
    /* ⚠ 以下三張與 `gk_seal` **只差 `image`**（與決戰那一張的 `bg`）——
       刻意逐張寫完整，不用 `Object.assign` 展開：這一族的卡是**資料**，
       攤開來才看得出「哪一格被改過」（同既有 26 張怪的寫法）。 */
    gk_offset: {
      formPurge:1,   // 12-08 Ray「手機越跑越慢」「三態只要其中一態出了 前一態就全清掉」：這張卡上場 ⇒ 快取裡別張卡的動畫格全放（enemy.purgeOtherForms）
      name:'守墓者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0.3], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:50, count:4, atk:25, gap:1, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0.35 },
      kind:'multi',
      /* ⚠⚠⚠ **每一次守墓者戰都要有降臨特效**（ver -1615，Ray 指定）。
         `kind:'multi'` 本來兩張表都不進（不降臨也不淨化）—— 這一格只把**降臨**
         打開，**淨化仍然不給**：「沒有淨化反應，那東西沒有死」那句台詞要繼續成立。
         實作在 `modules/enemy.js` 的 `isRise()`（同 `purgeFx` 的反向，鐵律 7）。
         ⚠ 卡上原有的 `entrance`／`entranceBlast` 照舊 —— 走降臨那一條時它們
           改在**著地那一刻**發（`LAND_AT`），不是立繪一出現就發。 */
      riseFx:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      riseStyle:'unpurge',   // 降臨＝淨化倒放（ver -1704，Ray；見 enemy.riseClass）
      deathFx:'quake',   // 沒死：不淨化，劇烈一震＋brickcrush（ver -1700，見 enemy.purgeEnemy）
      tier:'B',
      atype:'D',
      stageScale:1,
      stack:1,
      brBonus:0.5,
      image:'enemy_gk_offset',
      bg:'tomb_rotunda',
      fit:{ mode:'contain', pos:'center bottom', scale:1.65, shiftY:0.22 },   // 巨大感：放大、超出畫面也無妨，頭留在畫面內（ver -1700／-1702）
      hp:440,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      /* ⚠⚠ **進戰鬥的登場音改成聖徒化那一聲**（ver -1650，Ray：「墓主現在進戰鬥會
         roar 兩次，把其中一次改成 se_saintinstall」）——
         劇情層那一拍已經有一聲深沉的獸吼（`cgBackRise` 那一拍的 `se`），
         卡上這一支再吼一次就是同一件事演兩遍。這一聲改成**聖印的鐘聲**，
         讀起來是「那東西又被聖印拉起來了」，與牠的名字（聖印失效）對得上。 */
      entrance:'sfx_saint',
      entranceBlast:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blood', wrong:'slash', assault:'bite' },
      loot:[],
    },
    gk_many: {
      formPurge:1,   // 12-08 Ray「手機越跑越慢」「三態只要其中一態出了 前一態就全清掉」：這張卡上場 ⇒ 快取裡別張卡的動畫格全放（enemy.purgeOtherForms）
      name:'守墓者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0.3], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:50, count:4, atk:25, gap:1, cd:4 },   // 12-08 Ray「數不清的攻擊圈固定一次出三個」⇒ 半血門檻波關掉（不然半血以下變一波四顆）
      assaultEvery:[3,4], everyFromLast:1,   // 12-08 Ray「前波最後一個跟後波第一個最少隔三秒最多四秒」：everyFromLast＝從這一波最後一顆起算（A 落下清圈重排那條路本來就沒有波在跑）
      assault:{ count:3, gap:0.35 },   // 12-08 Ray：一次三個
      kind:'multi',
      /* ⚠⚠⚠ **每一次守墓者戰都要有降臨特效**（ver -1615，Ray 指定）。
         `kind:'multi'` 本來兩張表都不進（不降臨也不淨化）—— 這一格只把**降臨**
         打開，**淨化仍然不給**：「沒有淨化反應，那東西沒有死」那句台詞要繼續成立。
         實作在 `modules/enemy.js` 的 `isRise()`（同 `purgeFx` 的反向，鐵律 7）。
         ⚠ 卡上原有的 `entrance`／`entranceBlast` 照舊 —— 走降臨那一條時它們
           改在**著地那一刻**發（`LAND_AT`），不是立繪一出現就發。 */
      riseFx:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      riseStyle:'unpurge',   // 降臨＝淨化倒放（ver -1704，Ray；見 enemy.riseClass）
      deathFx:'quake',   // 沒死：不淨化，劇烈一震＋brickcrush（ver -1700，見 enemy.purgeEnemy）
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      adSwap:1,   // 12-06 Ray「M一樣會切換」：同聖印失效 —— 開場擲一次模式，點錯 M 結算就翻面（A 下棺／D 上棺 ⇄ 對調；兩支都是舉爪擊地，換的是落哪一種棺）
      coffinSeal:{ taps:5, count:2 },   // 12-06 Ray「下棺一次掉兩個」：A（舉爪擊地）命中 ⇒ 數字盤一次落兩具棺封
      noHitFx:1,   // 12-06 Ray「把舊的受擊音跟特效拿掉」「為什麼還是有齒痕受擊特效」：所有攻擊都不放舊受擊音／齒痕等受擊圖
      coffinVeil:{ taps:18, sec:3, on:['delay'], crashGlow:1, crashFx:'none', beamSe:'se_dragon_beam', upMiss:1, adBeam:1, rClip:'resources/enemy/anim/mon_gravekeeper_many_stg_v1/', /* 12-06 Ray 剪的 gk_many_stgA_wan_cut 14 格（單 A 踉蹌）＝玩家打爆上棺時播 */ /* rClip：12-06 Ray「玩家打掉上棺是不會放攻擊動畫的 放踉蹌」⇒ 光束拿掉；踉蹌片做好前不放片（待 GPT KF → Wan） */   /* 12-06 Ray「上棺破牆只有兩種可能 玩家擊破或光束擊破」：玩家擊破＝接光束片第 53 格起的 R（不再讓叫棺的爪擊地播完） */ crashAfterGlow:1, /* Ray「從53格開始放」＝chk 原片（海螺 H3）第 53 格 ＝ beam_v1 第 2 格（剪法 kept 從 51 起） */ crashClip:{ dir:'resources/enemy/anim/mon_gravekeeper_many_altar_v1/', from:0, hit:0 }   /* 12-06 Ray「把光束破棺改成這個（gk_many_altar_hailuo_h3_cut）破棺瞬間從33格開始放 r用回放並且去掉0 1 f」：片子＝剪片原片第 33 格起正放到底（14 格）＋倒放回剪片第 2 格（29 格，不含 0、1），共 43 格；破的那一瞬開播、扣血。舊：beam_v1 from:2（光束）。 */ },   // 12-06 Ray「光束算A 用來擊破上棺　播動畫時上棺的裂縫發白光 抖動然後再碎掉」：時限內沒打爆 ⇒ 棺後面放 A（光束），裂縫透白光、越抖越兇，第 26 格碎＋扣血（coffinseal.veilGlowCrash）；12-06 Ray「上棺下棺都用這個」＝D（舉爪擊地）落上棺；「上棺HIT數增加」taps 12→18
      image:'enemy_gk_many',
      bg:'tomb_rotunda',
      fit:{ mode:'contain', pos:'center bottom', scale:1.65, shiftY:0.22 },   // 巨大感：放大、超出畫面也無妨，頭留在畫面內（ver -1700／-1702）
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      /* ⚠⚠ **進戰鬥的登場音改成聖徒化那一聲**（ver -1650，Ray：「墓主現在進戰鬥會
         roar 兩次，把其中一次改成 se_saintinstall」）——
         劇情層那一拍已經有一聲深沉的獸吼（`cgBackRise` 那一拍的 `se`），
         卡上這一支再吼一次就是同一件事演兩遍。這一聲改成**聖印的鐘聲**，
         讀起來是「那東西又被聖印拉起來了」，與牠的名字（聖印失效）對得上。 */
      entrance:'sfx_saint',
      entranceBlast:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blood', wrong:'slash', assault:'bite' },
      loot:[],
    },
    /* ⚠⚠ **決戰那一張**（最下層的石棺主室）。
       ⚠ 「哪一張當決戰」是**美術交接裡填的判斷，不是 Ray 指定的**
         （`_tomb_mon_spec.md` §九寫著「要換一張跟 Ray 確認一句就好」）。 */
    gk_crypt: {
      formPurge:1,   // 12-08 Ray「手機越跑越慢」「三態只要其中一態出了 前一態就全清掉」：這張卡上場 ⇒ 快取裡別張卡的動畫格全放（enemy.purgeOtherForms）
      name:'守墓者',
      bigWipe:{ on:'ult', wipeSe:'se_crypt_glassbreak', ms:700, shake:0.04, lead:700, every:15 },   // Boss 大招前震盤（12-18 A.L.「Boss 級的大招發招前，一律先把盤面震掉，再放招」）：on:'ult'＝血量門檻那一波就是大招，先 enemy.roarWipe 震掉盤面、lead 毫秒後出圈；every＝兩次震盤至少隔幾秒（defense.bigWipeLead）
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0.3], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:50, count:4, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0.35 },
      kind:'multi',
      /* ⚠⚠⚠ **每一次守墓者戰都要有降臨特效**（ver -1615，Ray 指定）。
         `kind:'multi'` 本來兩張表都不進（不降臨也不淨化）—— 這一格只把**降臨**
         打開，**淨化仍然不給**：「沒有淨化反應，那東西沒有死」那句台詞要繼續成立。
         實作在 `modules/enemy.js` 的 `isRise()`（同 `purgeFx` 的反向，鐵律 7）。
         ⚠ 卡上原有的 `entrance`／`entranceBlast` 照舊 —— 走降臨那一條時它們
           改在**著地那一刻**發（`LAND_AT`），不是立繪一出現就發。 */
      riseFx:1,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      noHitFx:1,   // 12-07 Ray「舊的受擊效果跟音效都拿掉」：同數不清，ADM 任何一擊都不出舊受擊音／受擊圖／紅閃（片子自己的音、手印、束帶照舊）
      riseStyle:'unpurge',   // 降臨＝淨化倒放（ver -1704，Ray；見 enemy.riseClass）
      deathFx:'quake',   // 沒死：不淨化，劇烈一震＋brickcrush（ver -1700，見 enemy.purgeEnemy）
      tier:'A',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_gk_crypt',
      /* 墓穴突襲（12-07 Ray）＝A 圈命中之後發動：Ray 剪的 gk_crypt_ribs_br_cut_3（301 格 24fps，v2）。
         boardAt＝第 57 格出 16 宮格；keyUntil＝片頭綠幕 9 格。
         v4（12-07）：limitFrame 時限到沒點完 ⇒ 剩下的格子碎掉；negFrame 轉負片；endFrame（最後一格）破碎＋結算
         （每剩一格 perCell HP＋點錯傷害＋帶走夥伴）。105/106、123/124 兩處跳格不補正（補了越補越跳，Ray 退回），改用 cover：那兩格震畫面＋塵煙灰屑從上方落下遮住（v6）；201＝龍破牆而出那一格也加一次（Ray）。實作 modules/cryptrush.js。 */
      cryptRush:{ partners:['anya','sorana'],   /* 被帶走就換下一位的名單（戰鬥卡有寫 partners 以戰鬥卡為準） */ src:'resources/enemy/anim/video/gk_crypt_rush_v6.mp4', boardAt:57/24, fps:24, keyUntil:9, zoomBlur:[6,24], cover:[106,124,201], limitFrame:251, negFrame:249, endFrame:290, perCell:10,   // 12-07 v4：Ray 剪的 gk_dash_join_kling_blood_cut（201 起換 Kling 龍從祭壇衝出咬下＋黑血）；原片 323＝時限→cut 251、負片＝249（12-07 Ray「咬下那一個結算幀就轉負片」「再往前移2幀」，原 253→251）、最後一格 290 破碎結算；每剩一格扣 10 HP（舊 v2/v3：時限＝咬下 290、hpPct 0.3）
        /* 時間軸音效（12-07 Ray）：[爆點落在第幾格, 鍵或路徑, 音檔裡的爆點秒]。吸入／石棺／crash＝ElevenLabs（付費帳號）；
           殭屍＝殘巷守夜（QuestZombie）那一批 zombie 音效；龍吼＝現成 se_enemy_dragonroar。 */
        sfx:[ [14, 'resources/audio/se/se_crypt_suck.m4a', 1.10],   // 被吸進肋骨（金光那一格；Ray 挑 suck_3）
              /* 棺門墜地（12-07 Ray「棺有那麼多個 讓棺門墜地時全播 依畫面以墜地那一f播」）：整排棺門在第 51 格一起砸地 ⇒ 八支爆點全對 51
                 （coffinland＝ElevenLabs coffinfall 從爆點前 0.3 秒剪出的版本，原檔前面是長段刮擦） */
              [51, 'resources/audio/se/se_crypt_coffin_1.m4a', 0.30],
              [51, 'resources/audio/se/se_crypt_coffin_2.m4a', 0.20],
              [51, 'resources/audio/se/se_crypt_coffin_3.m4a', 0.25],
              [51, 'resources/audio/se/se_crypt_coffin_4.m4a', 0.40],
              [51, 'resources/audio/se/se_crypt_coffinland_1.m4a', 0.30],
              [51, 'resources/audio/se/se_crypt_coffinland_2.m4a', 0.30],
              [51, 'resources/audio/se/se_crypt_coffinland_3.m4a', 0.30],
              [51, 'resources/audio/se/se_crypt_coffinland_4.m4a', 0.30],
              [68, 'resources/audio/se/se_crypt_zombie_breath_2.m4a', 0.90],   // 乾屍從棺裡爬出（Ray：「殭屍全收 看畫面播」）
              [76, 'resources/audio/se/se_crypt_zombie_breath_3.m4a', 1.30],
              [107, 'resources/audio/se/se_crypt_zombie_groan_pack3.m4a', 0.05],
              [115, 'resources/audio/se/se_crypt_zombie_breath_4.m4a', 1.30],
              [125, 'resources/audio/se/se_crypt_zombie_groan_moan.m4a', 1.45],   // 整排走過來
              [137, 'resources/audio/se/se_crypt_zombie_groan_pack7.m4a', 0.15],
              [147, 'resources/audio/se/se_crypt_zombie_breath_1.m4a', 2.65],
              [157, 'resources/audio/se/se_crypt_zombie_groan_pack4.m4a', 0.05],
              [169, 'resources/audio/se/se_crypt_zombie_groan_s2c.m4a', 0.15],
              [181, 'resources/audio/se/se_crypt_zombie_groan_pack6.m4a', 0.60],
              [193, 'resources/audio/se/se_crypt_zombie_groan_pack1.m4a', 0.45],
              [207, 'se_enemy_dragonroar', 0.40, { shake:'heavy' }],   // 龍吼：龍從後方祭壇衝出（v4 第 205 格起看得到）
              [216, 'resources/audio/se/se_crypt_zombie_groan_s2b.m4a', 1.15],   // 最前面那一隻逼近
              [228, 'resources/audio/se/se_crypt_zombie_groan_pack8.m4a', 0.30],
              [239, 'resources/audio/se/se_crypt_zombie_attack_short.m4a', 0.30],   // 撲到鏡頭前（v4 第 240 格）
              /* 每噴一次煙就一次撞擊音（12-07 Ray）：cover 的三格各一支 impact，爆點對在煙最濃那一格 */
              [106, 'resources/audio/se/se_crypt_impact_2.m4a', 0.54],
              [124, 'resources/audio/se/se_crypt_impact_1.m4a', 0.62],
              [201, 'resources/audio/se/se_crypt_impact_3.m4a', 1.52],
              [201, 'resources/audio/se/se_crypt_breakwall_3.m4a', 0.70],    // 龍破牆而出：撞破（疊在撞擊上）
              [246, 'resources/audio/se/se_crypt_jawslam_3.m4a', 0.52] ] },   // 咬下那一瞬間：巨顎閉合的震撼音（12-07 Ray「要有迫力震憾的音效 不要用 bite 這個提詞」；取代舊 se_crypt_crash）   // keyUntil＝片頭綠幕格數；v4：咬下＝第 246 格（crash）、射擊窗口＝57→251 共 194 格≈8.1 秒
      bg:'tomb_lowaltar_off',   // 12-06 Ray「這隻只會出現在祭壇那張圖」⇒ 底層祭壇（舊：tomb_crypt）；城鎮裡打時照舊吃那一格的背景
      fit:{ mode:'contain', pos:'50% 100%', scale:1.26, shiftY:-0.23 },   // 12-06 換展翅橫式新 A ⇒ 重調（舊直式 A 時是 scale:1.65, shiftY:0.22）   // 巨大感：放大、超出畫面也無妨，頭留在畫面內（ver -1700／-1702）
      hp:510,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:21,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      /* ⚠⚠ **進戰鬥的登場音改成聖徒化那一聲**（ver -1650，Ray：「墓主現在進戰鬥會
         roar 兩次，把其中一次改成 se_saintinstall」）——
         劇情層那一拍已經有一聲深沉的獸吼（`cgBackRise` 那一拍的 `se`），
         卡上這一支再吼一次就是同一件事演兩遍。這一聲改成**聖印的鐘聲**，
         讀起來是「那東西又被聖印拉起來了」，與牠的名字（聖印失效）對得上。 */
      entrance:'sfx_saint',
      entranceBlast:true,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blood', wrong:'slash', assault:'bite' },
      loot:[],
    },
    /* ── 骸系（禍魘）：日夜差分是**兩張卡**，刷怪時由 wildSpawn 依 clock.band 選
       （日/晨＝這兩張、黃昏/夜＝nightmare 那兩張）。⚠ hp/attack 全部暫定（Ray 表寫 ?）。 */
    sf_bear_husk: {
      name:'熊骸',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },   // ＝心魘（骸系照 sv）
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_sf_bear_husk',
      bg:'forest_trail_day',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'bite', wrong:'slash', assault:'claw' },
      loot:[ { id:'paw_bear', n:1 } ],
    },
    sf_bear_nightmare: {
      name:'夢魘熊骸',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_sv_bear',              // ⚠ 與 sv_bear 同一張圖（mon_bear_nightmare，鐵律 7：一張圖一個鍵）
      bg:'forest_trail_day',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blood',
              wrong:'slash',
              assault:'claw' },
      loot:[ { id:'paw_bear', n:1 } ],
    },
    sf_stag_rot: {
      name:'腐鹿骸',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_sf_stag_rot',
      bg:'forest_cliff_day',
      /* 右貼邊（ver -869，Ray：「把鹿骸（半截的那隻）右移到貼邊」）——
         這張圖是前半身構圖、右緣本來就是裁切線，貼齊畫面右緣裁切線才藏得住。 */
      fit:{ mode:'contain', pos:'right bottom' },
      hp:150,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blood',
              wrong:'slash',
              assault:'claw' },
      loot:[ { id:'antler_deer', n:1 } ],
    },
    sf_stag_nightmare: {
      name:'夢魘鹿骸',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_sv_stag',              // ⚠ 與 sv_stag 同一張圖（mon_stag_nightmare，鐵律 7）
      bg:'forest_cliff_day',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blood',
              wrong:'slash',
              assault:'claw' },
      loot:[ { id:'antler_deer', n:1 } ],
    },
    /* ══ 木雅克神殿的怪（ver -919，Ray 交表）══════════════════════════════
       刷怪規則在 `script/town.js` 的 `shinier_ruins.wildSpawn`（實作只有
       `modules/town.js` 的 `wildActDue` 一支，鐵律 8）。
       · `kind` 分兩族：`relic`／`beast` 系是**禍魘**（`harm` ⇒ 降臨與淨化特效、
         結算副標「已淨化」）、`saint_*` 是**聖徒系列**（`slay` ⇒ 同一套演出，
         但副標是「已擊殺」，§6.5.4.4 的既有分野）。
       · `story:0` ＝遭遇戰（無開場白；打輸回這張圖的入口）。
       ⚠⚠ **hp 與掉落是 Ray 的表；`attack` 與其餘戰鬥參數是暫定**（他沒給）——
         照森林那一批的 hp:attack 比例（約 25:1）估，交件後照改。
       ⚠ 神殿在地底，背景 `bg` 給那一格自己的圖；城鎮插入戰交棒時
         `state.battleBg` 會蓋過它（§6.5.4.4「戰鬥背景＝你站的那一格」），
         所以這一欄只是「不在神殿打起來時」的退路。 */
    ruins_bonemaw: {
      name:'覆骨者',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0.3], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'S',
      stageScale:1,
      stack:0,
      image:'enemy_ruins_bonemaw',
      bg:'ruins_shinier_catacomb',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:120,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'bite', wrong:'slash',
              assault:'bite' },
      loot:[ { id:'harm_bone', n:1, p:0.10 } ],
    },
    ruins_bellreacher: {
      name:'鳴鐘者',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[-0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'D',
      stageScale:1,
      stack:1,
      brBonus:0.5,
      image:'enemy_ruins_bellreacher',
      bg:'ruins_shinier_colossus',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:440,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blunt', wrong:'slash',
              assault:'blunt' },
      loot:[ { id:'bell_shard', n:1, p:0.10 } ],
    },
    ruins_halo_ring: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'王的容器',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_ruins_halo_ring',
      bg:'ruins_shinier_hollow',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:150,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blood', wrong:'slash',
              assault:'claw' },
      /* ⚠ Ray 的表**沒給掉落** —— 空著（不是忘了，是還沒定）。 */
      loot:[],
    },
    ruins_heartripper: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'撕心者',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0.3], '霰彈槍':[0.3,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'S',
      stageScale:1,
      stack:0,
      image:'enemy_ruins_heartripper',
      bg:'ruins_shinier_prison',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:120,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'slash',
              assault:'claw' },
      loot:[ { id:'harm_claw', n:1, p:0.10 } ],
    },
    ruins_bellwalker: {
      name:'喪鐘',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[-0.2,0], '霰彈槍':[-0.5,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'D',
      stageScale:1,
      stack:0,
      brBonus:0.5,
      image:'enemy_ruins_bellwalker',
      bg:'ruins_shinier_mosschamber',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:290,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blunt', wrong:'slash',
              assault:'blunt' },
      loot:[ { id:'bell_shard', n:1, p:0.10 } ],
    },
    /* ── 聖徒系列（`slay`：降臨與淨化照播，結算副標「已擊殺」）────────────── */
    ruins_saint_prison: {
      name:'鎖鍊聖徒',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'slay',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_ruins_saint_prison',
      bg:'ruins_shinier_prison',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blunt', wrong:'slash',
              assault:'claw' },
      loot:[ { id:'saint_claw', n:1 } ],          // 100%
    },
    ruins_saint_inspector: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'監查者',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'slay',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_ruins_saint_inspector',
      bg:'ruins_shinier_darkbridge',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:270,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'slash', wrong:'slash',
              assault:'slash' },
      loot:[ { id:'saint_fang', n:1 } ],          // 100%
    },
    ruins_saint_thug: {
      name:'巨型聖徒',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'slay',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'D',
      stageScale:1,
      stack:1,
      brBonus:0.5,
      image:'enemy_ruins_saint_thug',
      bg:'ruins_shinier_corridora',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:440,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blunt', wrong:'slash',
              assault:'blunt' },
      loot:[ { id:'saint_bone_big', n:1 } ],      // 100%
    },
    /* BOSS（結算怪）。⚠ **牠還沒有出場的那一拍**：深部祭壇平時不出怪（ver -918），
       Ray：「等等再補劇情給你」—— 卡與戰鬥卡都備好，接的時候是那一段 act 的一拍。 */
    ruins_temperance_spawn: {   // 節制者分離怪（ver -2970，Ray 11-24：節制者身上滴下凝結的蠟狀人形）⚠ 名字與數值暫定，等 Ray 給卡
      name:'蠟化人形',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,
      openAssault:[1,2],
      assaultEvery:[3,5],
      assault:{ count:1, gap:0.35 },
      kind:'slay',
      riseFx:0,
      hitSe:null,
      tier:'D',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_ruins_temperance_spawn',
      bg:'ruins_shinier_deepaltar',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:150,
      attack:12,
      atkInterval:null,
      delayPenalty:{ seconds:4 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9],
      hitFx:{ delay:'blunt', wrong:'slash', assault:'claw' },
    },
    ruins_temperance_spawn2: {   // 節制者分離怪二・爬行型（ver -2985，Ray 11-24：「再畫兩個不同的分離怪」）⚠ 名字與數值暫定，沿用蠟化人形
      spawnTone:'brightness(0.72)',   // 12-18 A.L.「中間那隻顏色稍深一點」→「再壓暗一點」0.85→0.72：當分離怪出場時套在牠身上的濾鏡
      name:'爬行蠟人',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,
      openAssault:[1,2],
      assaultEvery:[3,5],
      assault:{ count:1, gap:0.35 },
      kind:'slay',
      riseFx:0,
      hitSe:null,
      tier:'D',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_ruins_temperance_spawn2',
      bg:'ruins_shinier_deepaltar',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:150,
      attack:12,
      atkInterval:null,
      delayPenalty:{ seconds:4 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9],
      hitFx:{ delay:'blunt', wrong:'slash', assault:'claw' },
    },
    ruins_temperance_spawn3: {   // 節制者分離怪三・頭紗修女型（ver -2985，Ray 11-24：「再畫兩個不同的分離怪」）⚠ 名字與數值暫定，沿用蠟化人形
      name:'蠟紗修女',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,
      openAssault:[1,2],
      assaultEvery:[3,5],
      assault:{ count:1, gap:0.35 },
      kind:'slay',
      riseFx:0,
      hitSe:null,
      tier:'D',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_ruins_temperance_spawn3',
      bg:'ruins_shinier_deepaltar',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:150,
      attack:12,
      atkInterval:null,
      delayPenalty:{ seconds:4 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9],
      hitFx:{ delay:'blunt', wrong:'slash', assault:'claw' },
    },
    ruins_saint_temperance: {
      name:'節制者',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, act:'spawn', count:3, cd:12 },   // 12-18 A.L.「節制者大招不要放四圈 而是一次生出三個子機」：HP≤40% 起，大招＝一次生三隻分離怪（站位滿了就照常出一般圈）；cd 12 秒
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0.35 },   // ver -2990 Ray：「節制者的攻擊圈改成一個，每多一隻分離怪多一圈」
      kind:'slay',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'A',
      atype:'P',
      stageScale:1,
      stack:1,
      missSpawn:{ card:['ruins_temperance_spawn','ruins_temperance_spawn2','ruins_temperance_spawn3'], hp:100, max:3, slots:[{ x:-0.161, y:-0.188, size:0.876 }, { x:0.058, y:-0.422, size:0.911 }, { x:0.493, y:-0.059, size:0.936 }] },   // 點錯＝分離出蠟化人形（ver -2980，Ray：「增加一個怪在畫面上 變群戰 HP+100 100打完以後先死SPAWN怪」）
      image:'enemy_ruins_saint_temperance',
      bg:'ruins_shinier_deepaltar',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:510,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:21,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blunt', wrong:'slash',
              assault:'claw' },
      loot:[ { id:'saint_bone', n:1 } ],          // 100%
    },

    /* ══════════════════════════════════════════════════════════════════════
       王座徘徊者（ver -1343，Ray 交件指派）—— 貝利薩爾遺址那一段的龍
       ──────────────────────────────────────────────────────────────────────
       ⚠⚠⚠ **三張卡是同一隻的三個階段**，不是三隻怪（同 `_dragon_spec.md` §二）：
         · `bl_dragon_chase`  古城裡的追逐戰（打完牠就跑，一路換格子）
         · `bl_dragon_throne` 被逼進王座廳的決戰
         · `bl_dragon_sky`    衝出王座廳之後的空中戰（船艦戰）
       **名字三張都一樣**（`王座徘徊者`，ver -1118 Ray 正名）—— 玩家不該讀成三隻。

       ⚠⚠ **數值是 Ray 指定的「先用哪一張既有的卡」**（他的原話：
         「追逐戰的敵卡數值先用獨角虎／王座戰用節制者／空中戰用鹿主」）：
           追逐＝`sf_tiger`（獨角虎王）／王座＝`ruins_saint_temperance`（節制者）／
           空中＝`sf_deer_nightmare`（變異樹靈鹿主）
         **逐格照抄那三張**，不是「大概差不多」—— 日後他給真正的卡就整張換掉。
         ⚠ 所以三張的 `weaponMod`／`ult`／`assault`／`hp`／`attack`／`boardGrids`
           **刻意不一致**：那是來源卡本來的差異，不要順手「統一」掉。

       ⚠⚠ `kind:'aerial'`（飛行敵人自成一類，ver -869）—— 這一格 `_dragon_spec.md`
         §六原本留給 Ray 決定，**稿子自己回答了**：空中戰那一段安雅說
         「屍體完全淨化的話就不知道位置了！」⇒ 結算副標「已淨化」、
         降臨與淨化特效都吃得到（`ENTRANCE_KINDS`／`PURIFY_KINDS` 都含 aerial）。
         ⚠ 牠是有翅的西方龍，`beast`（已獵殺）在語意上不對。

       ⚠ `bg` 只是**退路**：城鎮插入戰交棒時 `main.js` 會用玩家站的那一格的背景蓋過去
         （`state.battleBg`，ver -592）—— 追逐戰每一格不同，正是靠那一手。
       ⚠⚠ **還沒有任何戰鬥卡指到它們**（`config.battles` 一個字都沒動）——
         那是腳本那一批的事（追逐、王座、空中三段），現在遇不到是刻意的。
       ══════════════════════════════════════════════════════════════════════ */
    /* ① 追逐戰 —— 數值＝`sf_tiger`（獨角虎王）逐格照抄。 */
    bl_dragon_chase: {
      name:'王座徘徊者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      /* ⚠⚠ **每次出現都要有龍吟＋畫面震動**（ver -1433，Ray 指定）——
         `entrance` ＝登場音那一格（ver -948 併成一格），`entranceBlast` ＝登場來一記迎面衝擊（-1443 由震動改成動態模糊）。
         ⚠ 牠是 `kind:'multi'` ⇒ **不走降臨**（ver -1414，Ray：「戰鬥中不播降臨，
           劇情出場時播」）—— 所以震動要自己宣告，那一條路上沒有人震。 */
      entrance:'se_enemy_roardeer', entranceBlast:true,
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'D',
      stageScale:1,
      stack:1,
      brBonus:0.5,
      image:'enemy_bl_dragon_chase',
      bg:'belisar_greathall_night',   // ver -2071：單張退役（天光補四時段），_night＝原單張原樣轉存
      fit:{ mode:'contain', pos:'center bottom' },
      /* ver -1420，Ray：「追擊戰的龍血量都改到 350」——**四場追擊共用這一張卡**，所以改一次四場都吃到。 */
      hp:440,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      /* ⚠⚠⚠ ver -1434：這裡原本是 `entrance:null` —— 它在**同一個物件字面量裡
         排在上面那一行 `entrance:` 的後面**，於是把龍吟整個蓋掉了（同名鍵後者勝），
         而且**沒有任何錯誤訊息**：卡上看起來兩行都在，實際上只有 null 生效。
         ⚠ 自檢：插欄位進既有的卡之前，先 grep 那張卡裡有沒有同名的那一格。 */
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      /* ══⚠⚠ **追擊戰只有爪擊跟咬擊**（ver -1351，Ray 指定）══ 沒有放光
         （那是空中戰限定），也不加別的花樣 —— 正好就是從 `sf_tiger` 照抄過來的
         這三格：延時一道爪、點錯咬一口、主動攻擊三爪。 */
      hitFx:{ delay:'dragon_tail', wrong:'dragon_rush', assault:'claw' },   // delay：ver -3168 D＝甩尾（鈍擊）   // wrong：ver -3162 Ray「M 效果是模糊速度線 會把當前盤面清空」
      loot:[],
    },
    /* ② 王座廳決戰 —— 數值＝`ruins_saint_temperance`（節制者）逐格照抄。 */
    bl_dragon_throne: {
      name:'王座徘徊者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      /* ⚠⚠ **每次出現都要有龍吟＋畫面震動**（ver -1433，Ray 指定）——
         `entrance` ＝登場音那一格（ver -948 併成一格），`entranceBlast` ＝登場來一記迎面衝擊（-1443 由震動改成動態模糊）。
         ⚠ 牠是 `kind:'multi'` ⇒ **不走降臨**（ver -1414，Ray：「戰鬥中不播降臨，
           劇情出場時播」）—— 所以震動要自己宣告，那一條路上沒有人震。 */
      entrance:'se_enemy_roardeer', entranceBlast:true,
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:2, gap:0.35 },
      kind:'multi',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'A',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_bl_dragon_throne',
      bg:'belisar_thronehall_night',   // ver -2071：單張退役（天光補四時段），_night＝原單張原樣轉存
      /* ══⚠⚠⚠ **`cover` 不是 `contain`**（ver -1433，Ray：「第二型態的左右好像被裁了，
         修好它」）══
         ⚠⚠ **根因是素材**：`mon_dragon_v1_unsealed` 那張**圖本身就裁掉了翅膀** ——
           實測左邊 18.95%、右邊 21.48% 的像素**貼著圖的邊緣**（另外三張龍都在 2% 以下，
           `_originals` 裡的原 PNG 也一樣，v2／v3 更嚴重）。補不回來的東西程式端修不了，
           **真正的修法是請美術重交一張翅膀完整的**。
         ⚠ 程式端能做的是**換一種讀法**：`contain` 會在框裡留白，於是那兩道切口
           落在畫面中間、清清楚楚是「被裁掉」；`cover` 讓牠**填滿整個框**，
           切口被推到畫面邊緣之外 —— 讀起來就成了「翅膀展出畫面」。
         ⚠ `center top` ＝切下緣（腳與尾）不切上緣：這一張的重心在頭與雙翼。
         ⚠ 這一格是**明寫的例外**，不要改成通則：去背立繪的預設仍是 `contain`
           （ver -375），其餘三張龍照舊。 */
      fit:{ mode:'contain', pos:'50% 100%', scale:1.5, shiftY:-0.24 },   // 12-03 換新 A（mon_dragon_v1_unsealed_wide，翅膀完整）⇒ 上面那段 cover 的例外已不需要，回到 contain（同追擊型）
      hp:510,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:21,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      /* ⚠⚠⚠ ver -1434：這裡原本是 `entrance:null` —— 它在**同一個物件字面量裡
         排在上面那一行 `entrance:` 的後面**，於是把龍吟整個蓋掉了（同名鍵後者勝），
         而且**沒有任何錯誤訊息**：卡上看起來兩行都在，實際上只有 null 生效。
         ⚠ 自檢：插欄位進既有的卡之前，先 grep 那張卡裡有沒有同名的那一格。 */
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'colossus_smash', wrong:'none', assault:'none' },   // 12-03 Ray：「不要有爪擊特效 拍擊用既有的石兵擊地音效」⇒ D 下砸＝崩岩巨像拳砸地（揚塵＋se_rockimpact／se_crush_deepmetal）；A 光束／M 振翅不放爪痕，只留畫面震動與動畫自帶 fx
      /* ══⚠⚠⚠ **兩條血**（ver -1433，Ray：「龍把第一條血打完進入第二型態，
         第二型態血 500，但是攻擊節奏走鹿主」）══
         `onDeath:true` ＝**血歸零那一刻**換型態（不是百分比門檻，也不是死亡結算）——
         判定在 `combat.maybeMorph`，它會把那一下從死亡流程接走。
         ⚠ `fx:'holyburst'` ＝全蓋的那一圈光（同第四型態的變身）：換圖就發生在
           光蓋滿畫面的那一刻，光散去之後站在那裡的已經是第二型態。 */
      /* ══⚠⚠⚠ **ver -1449：`morph` 拿掉了**（Ray：「王座戰第二型態不應該有兩個血條，
         一次就要結束」）══ -1433 那一版是 `morph:{onDeath:true, to:'bl_dragon_throne2'}`
         ＝血歸零那一刻接上第二條血條；Ray 現在要**一條打完就收**。
         ⚠ `bl_dragon_throne2` 那張卡因此**沒有人指到它了**（留著沒刪，見那一張的說明）。 */
      loot:[],
    },
    /* ══⚠⚠⚠ **王座徘徊者・第二型態**（ver -1433，Ray 交辦）══════════════════════
       > 「龍把第一條血打完進入第二型態，第二型態血 500，但是攻擊節奏走鹿主」

       ⚠⚠ **「節奏」照抄鹿主，「威力」留著龍自己的** —— 這是我的判讀：
         Ray 說的是**節奏**（時序），所以逐格照抄 `sf_deer_nightmare` 的
         `openAssault`／`assaultEvery`／`assault`／`ult` 的 **on/hp/count/gap/cd**；
         而 `attack`（20）與 `ult.atk`（20）沿用第一型態 —— 那是這隻怪的威力，
         換成鹿主的 22／25 等於順手把難度也改了。要連威力一起走鹿主就改這兩個數字。
       ⚠⚠ 與第一型態的差別因此只有三處：**血量 900→500**、
         **大絕改成有門檻波**（`ult.on` 0→1、`hp` 40→50、`gap` 0.4→1）、
         **一波由兩顆改成一顆**（`assault.count` 2→1）。
       ⚠ 立繪與背景**不換**（Ray 沒說要換圖）：同一隻怪的第二口氣，不是另一隻。
       ⚠ `kind:'multi'` ⇒ 沒有淨化（牠是被打退的，不是被打死的，見 enemy.js 那條）。 */
    /* ⚠⚠⚠ **ver -1449 起這一張沒有人指到它**（Ray：「王座戰第二型態不應該有兩個
       血條，一次就要結束」）—— 留著不刪是因為那組「鹿主節奏」的數值是抄過來的，
       日後要恢復兩段式只要把 `bl_dragon_throne` 的 `morph` 加回去。
       ⚠ **不要以為它還在用**：改王座戰的數值請改 `bl_dragon_throne`。 */
    bl_dragon_throne2: {
      name:'王座徘徊者',
      bigWipe:{ on:'atk', wipeSe:'se_crypt_glassbreak', ms:600, shake:0.04 },   // 12-18 A.L.「光束發動時清盤」：A（光束橫掃）一開播就震盤，新盤等光束播完（取代血量門檻那一波才震）
      /* 舊：bigWipe:{ on:'ult', wipeSe:'se_crypt_glassbreak', se:'se_enemy_dragonroar', ms:800, shake:0.045, lead:800, every:15 } */   // Boss 大招前震盤（12-18 A.L.「Boss 級的大招發招前，一律先把盤面震掉，再放招」）：on:'ult'＝血量門檻那一波就是大招，先 enemy.roarWipe 震掉盤面、lead 毫秒後出圈；every＝兩次震盤至少隔幾秒（defense.bigWipeLead）
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0.2,0], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      entrance:'se_enemy_roardeer', entranceBlast:true,
      openAssault:[1,2],
      ult:{ on:1, hp:50, count:4, atk:20, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0.35 },
      kind:'multi',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'A',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_bl_dragon_throne',
      bg:'belisar_thronehall_night',   // ver -2071：單張退役（天光補四時段），_night＝原單張原樣轉存
      fit:{ mode:'cover', pos:'center top' },   // 同第一型態：那張圖的翅膀被裁掉了（見上）
      hp:510,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:21,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'blunt', wrong:'slash', assault:'none' },   // 12-18 A.L.「光束不要有爪痕」：A＝光束，打中不放爪痕（只留震動）；ult 圈也退回 assault＝none
      loot:[],
    },
    /* ③ 空中戰 —— 數值＝`sf_deer_nightmare`（變異樹靈鹿主）逐格照抄。
       ⚠ 連 `hitFx.assault:'sakura'` 都照抄是**錯的**：櫻花狂亂是樹靈的招，
         龍用它讀不通 —— 這一格改回 `claw`（其餘數值一格未動）。
         ⚠ 那一招的**三顆一波**（`assault:{count:3}`）是鹿主卡上的東西，
           鹿主自己寫的是 `{count:1,gap:0.35}`，所以照抄就是 count:1。 */
    /* ══⚠⚠⚠ **第三型態：空中戰的第一形態**（ver -1418，Ray 交辦）══════════════
       > 「空中戰敵人有兩型態，第一形態是美術剛交的 dragonfront，
       >   敵 hp 50% 以下放光（攻擊命中的光圈…只放光不受擊），
       >   放光完換第 4 型態（原第三型態）」

       ⚠⚠⚠ **`morph` ＝這一場打到一半換一張卡**（不是連戰，也不是死亡）：
         判定與執行只有 `modules/combat.js` 的 `maybeMorph()` 一支（鐵律 8）。
         `hp:50` ＝掉到最大值的 50% 以下；`fx:'holyburst'` ＝**只放光、不扣玩家血**
         （不走 `enemyAttack`，那一支會記失誤、破無傷、震畫面）。
       ⚠⚠⚠ **`image` 指的圖還沒進庫**：美術 -1418 交的是
         `resources/_originals/enemy/mon_dragon_v1_flight_raw.png`（**白底 raw，還沒去背**）。
         去背是美術那一段（§5：不要用程式去背，髮絲／鎖鏈／緞帶一定碎）——
         圖一進 `resources/enemy/mon_dragon_front.webp` 就自動接上，
         在那之前這一格會是**空的立繪**（不會壞，但看得出來）。
       ⚠⚠ **數值是我照第 4 型態抄的，Ray 還沒給卡** —— 血量給 500（比第 4 型態的
         700 少，因為它只打到一半就換），其餘照抄。要調就動這一張。
       ⚠ `kind:'multi'` ＝中間型態：**沒有降臨也沒有淨化**（牠不是被打死的，是變身）。 */
    bl_dragon_front: {
      name:'王座徘徊者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0.3], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      /* ⚠⚠ **每次出現都要有龍吟＋畫面震動**（ver -1433，Ray 指定）——
         `entrance` ＝登場音那一格（ver -948 併成一格），`entranceBlast` ＝登場來一記迎面衝擊（-1443 由震動改成動態模糊）。
         ⚠ 牠是 `kind:'multi'` ⇒ **不走降臨**（ver -1414，Ray：「戰鬥中不播降臨，
           劇情出場時播」）—— 所以震動要自己宣告，那一條路上沒有人震。 */
      entrance:'se_enemy_roardeer', entranceBlast:true,
      /* ══⚠⚠⚠ **ver -1449：攻擊模式改走「鹿主前段」**（Ray：「空中戰始於第三型態，
         hp500 模式用鹿主前段」）══
         ⚠⚠ **「前段／後段」＝鹿主自己那張卡的兩半**，不是兩張卡：
           `sf_deer_nightmare` 寫的是 `ult:{on:1, hp:50, …}` ＝**血掉到 50% 以下**
           才開始發門檻波。所以牠的
             · **前段**（>50%）＝ 只有一般主動攻擊（`openAssault`／`assaultEvery`／`assault`）
             · **後段**（≤50%）＝ 再加上那一波四顆的門檻波
           ⇒ 第三型態照前段：**`ult:{on:0}`**（其餘節奏逐格照抄鹿主）。
         ⚠ `on:0` ＝這隻沒有門檻波（判斷看 `on` 不看有沒有寫 `hp`，見 enemy.js 的說明）
           —— 欄位留著寫 0，不要整格刪掉。 */
      openAssault:[1,2],
      ult:{ on:0, hp:50, count:4, atk:25, gap:1, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0.35 },
      kind:'multi',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'A',
      atype:'S',
      stageScale:1,
      stack:1,
      image:'enemy_bl_dragon_front_side',
      /* ⚠⚠ **空中戰的背景在天空**（ver -1430，Ray：「空中戰背景，應該在天空」）：
         `Belisar_Exterior` 是**古城外觀**（地面）—— 那一場是從**船上**打的，
         背景該是甲板高速航行那一張（`resources/background/deck/deck_rapidsail.webp`，
         羽蛇那一段用的也是它）。 */
      /* ⚠⚠⚠ **ver -1441：夜空交件了，接上**（`Sky_Towers_night` ＋無時段的
         `Sky_Towers`，交件單見 `resources/background/_skybattle_spec.md`）。
         ⚠ 寫**基底名**不寫時段：時段由既有的候選鏈（`story.bgUrl`→`bandNames`）挑，
           自己拼時段就是第二個計算點（鐵律 7）。無時段那一張是每一條退路的最後一個，
           所以白天也不會變成空背景（那正是美術一起交它的理由）。
         ⚠⚠ **兩張卡要一致**（`bl_dragon_front`／`bl_dragon_sky`）——
           morph 那一刻換卡，背景不一致會當場跳一下。
         ⚠⚠ **三個雲景的輪播還沒接**（spec §六之一）：現在只交了「雲塔」一組，
           `Sky_Cumulus`／`Sky_Cirrus` 一張都還沒有 —— 先寫進池子的話挑中它們
           就是**整片空背景，而且沒有任何錯誤訊息**（鐵律 13：漏寫要落在安全那一側）。
           12 張交齊再接，那時要一併處理「**一局之內不可以換**」（連戰換怪、morph
           換卡都算同一局）。 */
      bg:'sky_towers',
      /* ⚠ `pos` 由 `center bottom` 改成 **`center 18%`**（Ray：「第三階段的圖位置
         放高一點」）：牠是**正面展翅在飛**，貼著下緣會讀成「站在地上」。 */
      fit:{ mode:'contain', pos:'center 18%' },
      hp:400,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:21,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      /* ⚠⚠⚠ ver -1434：這裡原本是 `entrance:null` —— 它在**同一個物件字面量裡
         排在上面那一行 `entrance:` 的後面**，於是把龍吟整個蓋掉了（同名鍵後者勝），
         而且**沒有任何錯誤訊息**：卡上看起來兩行都在，實際上只有 null 生效。
         ⚠ 自檢：插欄位進既有的卡之前，先 grep 那張卡裡有沒有同名的那一格。 */
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      beamFrom:{ x:0.50, y:0.12 },
      hitFx:{ delay:'blood', wrong:'slash', assault:'none' },   // 12-03 Ray：「原本的閃光效果拿掉」＝一般態攻擊命中不再全畫面放光（holyburst）；'none'＝只留畫面震動，等 Kling 光束攻擊片接上
      /* ══⚠⚠⚠ **ver -1449：由「掉到 50%」改成「血打空那一刻」**（Ray：「空中戰 hp500
         被打空，放光動畫，但是不給與玩家損傷，光退去後第四型態，hp500」）══
         `onDeath:true` ＝血歸零那一刻換卡（`combat.maybeMorph` 把那一下從死亡流程
         接走），不是百分比門檻。⚠ `fx:'holyburst'` 是**純演出**：不走 `enemyAttack`
         ⇒ 不扣玩家血、不記失誤、不破無傷 —— 那正是 Ray 說的「不給與玩家損傷」。 */
      morph:{ onDeath:true, to:'bl_dragon_sky', fx:'holyburst' },
      loot:[],
    },
    bl_dragon_sky: {
      name:'王座徘徊者',
      story:1, counterStagger:1, boss:0,
      ovkAlways:true,   // 12-04 Ray：「讓BOSS必出ovk 這樣就可以趁ovk移到正確大小」⇒ 擊殺落在最後一格也補一盤 overkill（combat.ovkRefill），倒地前在 overkill 裡推到倒地片的框，不跳
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0.3], '霰彈槍':[0.3,0], '萊福槍':[1,0] },
      /* ⚠ 登場音（ver -1433，同族）：這一張是 `aerial` ⇒ **走降臨**。
         ⚠⚠ ver -1443：降臨那一條原本一律「著地震一下」，而 Ray 要的是
           **迎面衝擊的模糊**（龍吟的特效）—— 所以這一張也要宣告 `entranceBlast`，
           不然同一隻龍會**兩個形態兩種特效**（追擊與王座是模糊、空中戰是震動）。
           接法見 `modules/enemy.js` 的著地那一段：宣告了就**改演**模糊，不是兩個都演。 */
      entrance:'se_enemy_roardeer', entranceBlast:true,
      /* ══⚠⚠⚠ **ver -1449：攻擊模式＝鹿主「後段」**（Ray：「光退去後第四型態，
         hp500，攻擊模式用鹿主後段」）══ 後段＝鹿主血掉到 50% 以下的那一半
         ＝**門檻波開著**。這一型態是**從頭就開著**，所以門檻寫 `hp:100`
         （＝任何血量都成立），不是 50 —— 寫 50 的話前半場又變回前段了。
         ⚠ 其餘節奏逐格照抄鹿主（`openAssault`／`assaultEvery`／`assault`／count/gap/cd）。 */
      openAssault:[1,2],
      ult:{ on:0, hp:100, count:4, atk:25, gap:1, cd:4 },   // 12-03 Ray：「攻擊圈的頻率跟覺醒前一樣」⇒ 關掉門檻波（一般態也是 on:0）
      assaultEvery:[2,4],   // 12-03：同一般態（原 [3,5]）
      assault:{ count:4, gap:0.12 },   // 12-03 光點攻擊：一波四顆（四個光點各一顆圈）
      farD:{ boomSe:'se_dragon_farroar', upClip:[{ dir:'resources/enemy/anim/mon_dragon_v1_ascendant_wide_flyoff_v2_slim/', slideOut:{ dir:'right', ms:256, ease:'linear' }, pinFrame:true }, { dir:'resources/enemy/anim/mon_dragon_v1_ascendant_wide_hitfall_v1_slim/', pinFrame:true }], backClip:{ dir:'resources/enemy/anim/mon_dragon_v1_ascendant_wide_flyin_v1_slim/', pinFrame:true, settle:{ from:29 } },   // 12-04 Ray：「登場跟遠影飛回」⇒ 遠影結束飛回＝Kling 飛入片（右側畫面外飛進來→轉成懸停），取代程式飛回（backMs）；登場那一支在 config.js ENEMY_ENTER
              // 12-04 飛離畫面＝Kling 翻滾片（只用 Ray 剪的 cut 26 格、不接尾巴；播完最後一格由程式往右推出 0.256 秒（12-04 Ray：「平移出去的速度太慢」800→400ms；「不要起步慢 直接出去 因為是接動畫的」→ 等速；「平移再快20%」400→320ms；再快20% 320→256ms）（12-04 Ray：「應該是左往右」））
            y:0.34, h:0.09, enterMs:900, enterX:0.55, cruiseMs:40000, trailMs:4200, upMs:800, beamMs:900, blindMs:1000, blindFadeMs:300, escMs:900, backMs:1300 },   // 12-03 遠影 D（combat.enemyAttack／enemy.far*）：延時到＝飛上天化成遠影，再延時或點錯＝橫掃光線清盤，遠影期間完美清盤＝飛走
      orbAssault:true,   // 12-03 光點攻擊（enemy.orb*／defense）：圈由頭上光點飛出、沒點掉的光點射光束
      orbSe:['se_dragon_orbsplit_1','se_dragon_orbsplit_2','se_dragon_orbsplit_3','se_dragon_orbsplit_4'],   // 12-03 光點分出來的聲音：每顆隨機一支（enemy.orbThreat）
      kind:'aerial',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'A',
      atype:'P',
      stageScale:1,
      stack:0,   // 12-03：場上還有光點圈就不出下一波（不然四顆一波會疊滿畫面）
      image:'enemy_bl_dragon_sky',
      bg:'sky_towers',       // ver -1441：夜空交件（同第三型態，兩張必須一致）
      fit:{ mode:'contain', pos:'center 30%' },   // 12-03 換寬幅 A（1536×1024）：不貼底
      /* ⚠ ver -1449：700 → **500**（Ray：「光退去後第四型態，hp500」）。 */
      hp:510,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:21,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      /* ⚠⚠ ver -1416 我把這裡改成 8（＝蓄力窗口加倍），**-1418 還原成 null**：
         Ray 說的「攻擊光圈」是**攻擊命中的放光**（`holyburst`），不是紅點的蓄力窗口
         —— 放慢的地方在 `modules/enemy.js` 的 `HOLY_*` 與 CSS 的 `#holyBurst`。
         ⚠ 教訓：「光圈」在這個專案裡有兩個東西（威脅圈／放光），
           改之前要先確認是哪一個。 */
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      /* ⚠⚠⚠ ver -1434：這裡原本是 `entrance:null` —— 它在**同一個物件字面量裡
         排在上面那一行 `entrance:` 的後面**，於是把龍吟整個蓋掉了（同名鍵後者勝），
         而且**沒有任何錯誤訊息**：卡上看起來兩行都在，實際上只有 null 生效。
         ⚠ 自檢：插欄位進既有的卡之前，先 grep 那張卡裡有沒有同名的那一格。 */
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      /* ══⚠⚠ 放光（ver -1351，Ray：「只有空中戰會放光」）══ 所以**只有這一張卡**
         的主動攻擊是 `holyburst`；追擊與王座那兩張照舊走爪。
         ⚠ 發動點＝**頭部的光點**（Ray 指定）：神化態就是懸浮冠環正中那一點白熱光。
           值是**那一張圖**的比例（`object-fit:contain` 的留白由
           `enemy.spawnHolyBurst` 自己算掉 —— 拿元素框去乘會偏）。 */
      beamFrom:{ x:0.50, y:0.18 },   // 12-03 寬幅 A 頭部光核（量最亮點）
      hitFx:{ delay:'blood', wrong:'slash', assault:'holyburst' },
      /* ⚠⚠ 放光的冷卻（秒，ver -1667，Ray：「怎麼沒 CD 啊」「CD 沒有在 enemie.xls 嗎?」）
         —— Excel 的「受擊特效／CD秒」那一欄。牠每 3~5 秒攻擊一次，而那一發光是
         **2.9 秒的全螢幕演出**，不設冷卻會連成一片。
         ⚠ 冷卻中那一發照樣打中、照樣扣血，只是改放三爪。 */
      hitFxCd:12,
      loot:[],
    },

    /* ══⚠⚠⚠ 聖遺物系（`relic_*`）—— **10 張卡已備好，但還沒部署進遊戲**
       （ver -930，Ray：「先做吧，還不要部署到遊戲裡」）══════════════════════
       美術規格與這一族的文法在 `resources/enemy/_relic_spec.md`（人的肢體＋器物、
       沒有臉、紅繩與縫線）。10 張立繪已入庫。
       ⚠⚠ **沒有任何戰鬥卡指到它們** —— `config.battles` 那邊一個字都沒動，
         刷怪池（`wildSpawn.pool`）也沒有。所以現在玩不到，這是刻意的。
       ⚠⚠⚠ **而且它們的 ASSETS 也註解著**（ver -934，Ray：「先註解，等到開峽谷的
         時候再放」）—— 所以現在 `image` 那一格是查不到的（`asset()` 回空字串）。
         **要上場是兩邊一起改**：① `config.js` 的 ASSETS 那十行拿掉註解
         ② 這裡的怪接進某張戰鬥卡的 `enemy:[…]` 或刷怪池。
         漏一邊都是**沉默的失敗**（多載 3.87 MB 卻遇不到／遇得到卻沒有立繪）。
       ⚠⚠ **數值現在十張完全一樣**（hp 300／attack 10／攻擊模式與延時抄 `np_harm`
         那一組的基準值，`weaponMod` 一律 [0,0] 中性）—— 這是**起點不是設計**，
         等 Ray 逐張調（同 -596 那條：「數值都一樣，但是要各別做敵人卡方便我修改」）。
         ⚠ 不要為了「省重複」把它們合成一張帶陣列的卡：逐隻可調正是這個形狀的理由。
       ⚠ `name` 直接用美術規格上的中文名（鏡唱者／風箱懺者…）—— 那是 Ray 那份表上的
         字，我沒有另取。要換成 `禍魘祭司` 那種稱謂式的名字再說。
       ⚠ `bg` 是**單獨叫用時的墊背**（去背立繪的必要配套）：真的上場時會被城鎮／
         地圖那一格的背景蓋掉（ver -592）。先放神殿那一張。 */
    relic_mirrorchoir: {                       // 裂開的高鏡當頭，手從玻璃內側壓出裂紋
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'鏡唱者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 中性起點，等 Ray 逐張調
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_relic_mirrorchoir',
      bg:'ruins_shinier_mosschamber',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'blunt',
      },
    },
    relic_bellows: {                       // 軀幹是管風琴風箱，自己壓著自己呼吸
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'風箱懺者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 中性起點，等 Ray 逐張調
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_relic_bellows',
      bg:'ruins_shinier_mosschamber',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'blunt',
      },
    },
    relic_confessional: {                       // 身體是木造告解亭，一隻手從格柵裡貼著
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'告解者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 中性起點，等 Ray 逐張調
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_relic_confessional',
      bg:'ruins_shinier_mosschamber',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'blunt',
      },
    },
    relic_hourglass: {                       // 胸腔嵌著巨大沙漏，落下的是灰不是沙
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'沙漏苦修者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 中性起點，等 Ray 逐張調
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_relic_hourglass',
      bg:'ruins_shinier_mosschamber',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'blunt',
      },
    },
    relic_keyward: {                       // 頭是一團鑰匙，兩臂末端是鎖
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'鑰匙守',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 中性起點，等 Ray 逐張調
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_relic_keyward',
      bg:'ruins_shinier_mosschamber',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'blunt',
      },
    },
    relic_lectern: {                       // 骨盆長出石造讀經台，十幾隻手按住書頁
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'讀經台',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 中性起點，等 Ray 逐張調
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:null,
      atype:'P',
      stageScale:1,
      image:'enemy_relic_lectern',
      bg:'ruins_shinier_mosschamber',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:300,
      attack:10,
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'blunt',
      },
    },
    relic_censerlung: {                       // 肋骨外扳，胸腔裡擺盪著香爐
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'香爐肺',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 中性起點，等 Ray 逐張調
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_relic_censerlung',
      bg:'ruins_shinier_mosschamber',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'blunt',
      },
    },
    relic_veilhands: {                       // 一整片祭壇帷幕，後面數不清的手往前推
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'帷幕手',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 中性起點，等 Ray 逐張調
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_relic_veilhands',
      bg:'ruins_shinier_mosschamber',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'blunt',
      },
    },
    relic_wheelpsalm: {                       // 巨大的祈禱輪，輻條就是人的手臂
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'詩輪',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 中性起點，等 Ray 逐張調
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_relic_wheelpsalm',
      bg:'ruins_shinier_mosschamber',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'blunt',
      },
    },
    relic_chalice: {                       // 頭是過大的聖爵，有手從杯口內側往上抓
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'聖爵溺者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },   // 中性起點，等 Ray 逐張調
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_relic_chalice',
      bg:'ruins_shinier_mosschamber',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{
        delay:'blood',
        wrong:'slash',
        assault:'blunt',
      },
    },

    bug_mantis: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'（待命名）',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'beast',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'S',
      stageScale:1,
      stack:0,
      image:'enemy_bug_mantis',
      bg:'',   // ⚠ 待填：戰鬥背景的基底名
      fit:{ mode:'contain', pos:'center bottom' },
      hp:120,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[],   // ⚠ 待填
    },
    relic_bellascetic: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'（待命名）',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'beast',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'S',
      stageScale:1,
      stack:0,
      image:'enemy_relic_bellascetic',
      bg:'',   // ⚠ 待填：戰鬥背景的基底名
      fit:{ mode:'contain', pos:'center bottom' },
      hp:180,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[],   // ⚠ 待填
    },
    rictus_hooked: {
      name:'（待命名）',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'beast',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'D',
      stageScale:1,
      stack:0,
      brBonus:0.5,
      image:'enemy_rictus_hooked',
      bg:'',   // ⚠ 待填：戰鬥背景的基底名
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[],   // ⚠ 待填
    },

    /* ══════════════════════════════════════════════════════════════════════
       伊甸古墓の雜兵 26 隻 ＋ 王座間 2 隻（ver -1578）
       —— 美術 ver -1556 盤點的「圖入庫了但沒接」那 28 張
       （清單：`resources/enemy/_enemy_card_intake.md`）
       ──────────────────────────────────────────────────────────────────────
       ⚠⚠⚠ **這 28 張整批是「佔位卡」，一格真值都沒有。** Ray 的指示是
         「**數值全部先用王座徘徊者追擊型態**」⇒ 逐格照抄 `bl_dragon_chase`
         （那一張自己又是照抄 `sf_tiger` 的）。逐張的真值等他後續給。
       ⚠⚠ **照抄的不只有數值，連下面這幾格也是照抄的 —— 它們多半不對，
         給真值的時候要一起看**（寫出來，免得下一個人以為那是決定過的）：
         · `kind:'multi'` —— 那是**龍**那一段為了「沒有淨化反應」才選的
           （§6.5.4.4）。一般的古墓雜兵多半該是 `harm`（禍魘）＝有降臨／淨化
           ＋結算副標「已淨化」。
         · ~~`entrance`／`entranceBlast`（龍吟）~~ —— **ver -1596 拿掉了**
           （Ray：「出場的 roar 拿掉」）。要給哪一隻配登場音，逐張填 `entrance`。
         · `hp:350`／`attack:20`／`boardGrids` 全部一樣 ⇒ 26 隻現在沒有難度曲線。
         · `loot:[]` —— 一隻都還沒有掉落。
       ⚠⚠⚠ **現在一隻都遇不到，那是刻意的**（兩邊都還沒接，見 §四的但書）：
         ① `config.js` 的 `ASSETS` 那一段**註解著**（照聖遺物系十隻的作法）——
            登記進去就會進開機第二段的背景預載，這 28 張合計 **6.70 MB**，
            而現在遊戲裡一隻都遇不到，手機冷啟動白揹那 6.7 MB。
         ② **沒有任何戰鬥卡或刷怪池指到它們**（`config.battles`／`wildSpawn` 一個字沒動）。
         ⚠⚠ **要放出來時兩邊一起**：只放①＝多載 6.7 MB 但遇不到；
           只放②＝`asset()` 回空字串、怪沒有立繪，**而且畫面上不會有任何錯誤訊息**
           （-929 那隻教堂 Boss 踩過）。
       ⚠ **三層分區與中文名是美術暫譯／暫推的**（那份清單自己標明了）——
         以 Ray 的命名為準，改名時 `name` 與清單兩邊一起改。
       ⚠ `bg` 只是**退路**：城鎮插入戰交棒時會被 `state.battleBg`（玩家站的那一格）
         蓋過去（ver -592）—— 這裡逐層給一張，只為了「萬一沒被蓋到也不是空背景」。
       ⚠ **`entrance` 這一格在每一張卡裡只出現一次**（ver -1434 那個坑：
         同一個物件字面量裡同名鍵後者勝，`entrance:null` 排在後面會把音效整個吃掉、
         而且沒有任何錯誤訊息）。
       ══════════════════════════════════════════════════════════════════════ */

    /* ── 第一層・前廳與石棺廳 ── */
    arch_warden: {
      name:'拱廊守衛',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'D',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      brBonus:0.5,
      image:'enemy_arch_warden',
      bg:'tomb_nave',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    sarcoph_crawler: {
      name:'石棺爬行者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'D',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      brBonus:0.5,
      image:'enemy_sarcoph_crawler',
      bg:'tomb_nave',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    slab_creeper: {
      name:'石板匍匐者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'D',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      brBonus:0.5,
      image:'enemy_slab_creeper',
      bg:'tomb_nave',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'bite', wrong:'bite', assault:'bite' },   // ver -2927 Ray：「匍伏者用咬痕」
      loot:[],
    },
    kneeling_penitent: {
      name:'跪拜的懺悔者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'D',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      brBonus:0.5,
      image:'enemy_kneeling_penitent',
      bg:'tomb_nave',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:290,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    chain_hanged: {
      name:'鎖鏈吊屍',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'S',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      image:'enemy_chain_hanged',
      bg:'tomb_nave',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:180,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    iron_maiden: {
      name:'鐵處女',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'P',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      image:'enemy_iron_maiden',
      bg:'tomb_nave',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },

    /* ── 第二層・納骨堂與唱詩席 ── */
    ossuary_rats: {
      name:'納骨鼠群',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'S',
      stageScale:1,
      spawnAt:'tomb_reserve',   // 12-08 Ray「從怪池中移除 放在備選」：改回 'tomb' 就回到古墓遇敵池
      stack:0,
      image:'enemy_ossuary_rats',
      bg:'',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:120,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    ossuary_wheel: {
      name:'納骨輪',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'S',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      image:'enemy_ossuary_wheel',
      bg:'tomb_ossuary',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:180,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    choir_organ: {
      name:'唱詩管風琴',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'D',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      brBonus:0.5,
      image:'enemy_choir_organ',
      bg:'tomb_ossuary',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:290,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    choir_pale: {
      name:'蒼白唱詩者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      spawnAt:'tomb',
      stack:1,
      image:'enemy_choir_pale',
      bg:'tomb_ossuary',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    bellfounder: {
      name:'鑄鐘者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      spawnAt:'tomb',
      stack:1,
      image:'enemy_bellfounder',
      bg:'tomb_ossuary',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    grave_censer: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'墓香爐',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:'em_smack',   // ver -2932 Ray：「受擊音選鈍器音」（同 HITFX.blunt 的音）
      tier:'C',
      atype:'P',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      image:'enemy_grave_censer',
      bg:'tomb_ossuary',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:220,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'censer', wrong:'censer', assault:'censer' },   // ver -2931 Ray：「香爐受擊畫面用透明氣圈 然後畫面有煙霧殘留 會遮攻擊圈」
      loot:[],
    },
    candelabra_fiend: {
      name:'燭台魔',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'P',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      image:'enemy_candelabra_fiend',
      bg:'tomb_ossuary',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:150,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    reliquary_hand: {
      name:'聖匣之手',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      spawnAt:'tomb',
      stack:1,
      image:'enemy_reliquary_hand',
      bg:'tomb_ossuary',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    spiral_veil: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'螺旋帷幕',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'S',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      image:'enemy_spiral_veil',
      bg:'tomb_ossuary',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:120,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    shroud_widow: {
      name:'裹屍寡婦',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      spawnAt:'tomb',
      stack:1,
      image:'enemy_shroud_widow',
      bg:'tomb_ossuary',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },

    /* ── 第三層・深墓 ── */
    crypt_centipede: {
      name:'地穴蜈蚣',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'D',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      brBonus:0.5,
      image:'enemy_crypt_centipede',
      bg:'',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    crypt_hound: {
      name:'地穴獵犬',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'S',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      image:'enemy_crypt_hound',
      bg:'',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:120,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    twin_skull_hound: {
      name:'雙頭骷髏犬',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'C',
      atype:'S',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      image:'enemy_twin_skull_hound',
      bg:'',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:180,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:14,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'bite', wrong:'bite', assault:'bite' },   // ver -2912 Ray：「骷髏犬是咬擊特效」
      loot:[],
    },
    vault_bat: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'穹頂蝙蝠',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[2,4],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'S',
      stageScale:1,
      spawnAt:'tomb_reserve',   // 12-08 Ray「從怪池中移除 放在備選」：改回 'tomb' 就回到古墓遇敵池
      stack:0,
      image:'enemy_vault_bat',
      bg:'',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:120,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    skull_cairn: {
      name:'顱石堆',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      spawnAt:'tomb',
      stack:1,
      image:'enemy_skull_cairn',
      bg:'tomb_crypt',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'none', wrong:'none', assault:'none' },   // ver -2918 Ray：「受擊用畫面震動就好」（攻擊的散骨由 fx bones 演）
      loot:[],
    },
    pall_bearers: {
      name:'抬棺列',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[4,6],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'D',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      brBonus:0.5,
      image:'enemy_pall_bearers',
      bg:'tomb_crypt',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    tomb_bear: {
      name:'墓熊',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'P',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      image:'enemy_tomb_bear',
      bg:'',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:150,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    pallid_stag: {
      name:'蒼白牡鹿',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      purgeFx:1,   // 12-06 Ray「古墓敵除了守墓者之外擊倒都走淨化」：kind:'multi' 不給淨化，這一格明寫例外（守墓者 gk_* 不加）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'P',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      image:'enemy_pallid_stag',
      bg:'',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:150,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    gorge_toad: {
      name:'深喉蟾',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'P',
      stageScale:1,
      spawnAt:'tomb',
      stack:0,
      image:'enemy_gorge_toad',
      bg:'',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:150,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    stone_adder: {
      name:'石蝰',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:1,   // ver -1669，Ray：「古墓都用降臨」—— kind:'multi' 兩張表都不進，這一格只開降臨（淨化仍不給，同守墓者 gk_*）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'P',
      stageScale:1,
      spawnAt:'tomb_reserve',   // 12-08 Ray「從怪池中移除 放在備選」：改回 'tomb' 就回到古墓遇敵池
      stack:0,
      image:'enemy_stone_adder',
      bg:'',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:150,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },

    /* ── 貝利薩爾古堡・王座間（⚠ 這兩張還沒有人指到 —— 線上的 `bl_dragon_throne` 用的是 `mon_dragon_v1_unsealed`。要不要換成這兩張、怎麼分型態是**設計決定**，等 Ray） ── */
    dragon_throne_awakened: {
      name:'王座徘徊者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_dragon_throne_awakened',
      bg:'belisar_thronehall_night',   // ver -2071：單張退役（天光補四時段），_night＝原單張原樣轉存
      fit:{ mode:'contain', pos:'center bottom' },
      hp:150,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    dragon_throne_roar: {
      name:'王座徘徊者',
      story:1, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'multi',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'D',
      atype:'P',
      stageScale:1,
      stack:0,
      image:'enemy_dragon_throne_roar',
      bg:'belisar_thronehall_night',   // ver -2071：單張退役（天光補四時段），_night＝原單張原樣轉存
      fit:{ mode:'contain', pos:'center bottom' },
      hp:150,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:12,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,9,9],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },

    /* ══ 幻影系八張（ver -1742，Ray：「把 enemy/phamtoms 裡的怪卡建一下，都先用標準數值，
       除了貪欲者以外都是 B，貪是 C」）══
       ⚠ Ray 只給了**等級**。以下是我填的暫定值，Excel 裡改就好：
         · `atype:'P'`（力量型）—— 基準要等級＋類型兩欄都有才套（`enemies_baseline.py`）
         · `kind:'harm'`（禍魘：降臨＋淨化演出、結算「已淨化」）
         · 沒給 `bg`／`spawnAt`：還沒指定出沒在哪張圖 */
    ph_sword_angel: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'執劍天使',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_ph_sword_angel',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    ph_mercy_remnant: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'慈愛殘像',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,
      healOnFault:0.10,   // ver -1858 Ray：玩家點錯／受擊／超時受攻擊時，敵回血 10%
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_ph_mercy_remnant',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    ph_gifted: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'才能祝福之人',
      story:0, counterStagger:1, boss:0,
      Ganymede:0.20,   // ver -1858 Ray：玩家普攻 +20%
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_ph_gifted',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    ph_slaughter_witch: {
      name:'殺戮魔女',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_ph_slaughter_witch',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    ph_hairbound: {
      float:1,   // 飄浮系：微幅上下浮（ver -2506，Ray；enemy.startFloatBob）
      name:'纏髮之人',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_ph_hairbound',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    ph_coffin_bearer: {
      name:'負棺者',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_ph_coffin_bearer',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    ph_greed: {
      name:'貪欲者',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',   // ver -1834 Ray：幻影系全部 Rank B、數值用獨角虎（原 C）
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_ph_greed',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },
    ph_silent_waiter: {
      name:'靜默等待者',
      story:0, counterStagger:1, boss:0,
      Ganymede:-0.30,   // ver -1858 Ray：玩家普攻 −30%
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:1, hp:40, count:2, atk:25, gap:1, cd:4 },
      assaultEvery:[3,5],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      assault:{ count:1, gap:0 },
      kind:'harm',
      riseFx:0,   // 降臨：0＝照 kind 判定（見檔頭「統一欄位」）
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:'B',
      atype:'P',
      stageScale:1,
      stack:1,
      image:'enemy_ph_silent_waiter',
      fit:{ mode:'contain', pos:'center bottom' },
      hp:340,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      attack:17,   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      special:[],
      boardGrids:[9,9,9,16,16],   // ver -1878 基準（E＝100/10 往上連乘 × 類型）
      hitFx:{ delay:'claw1', wrong:'bite', assault:'claw' },
      loot:[],
    },

    saint_acolyte: {
      name:'（待命名）',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      kind:'slay',
      riseFx:0,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:null,
      atype:null,
      stageScale:1,
      stack:0,
      image:'enemy_saint_acolyte',
      bg:'',   // ⚠ 待填：戰鬥背景的基底名
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,
      attack:10,
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[],   // ⚠ 待填
    },
    saint_blade: {
      name:'（待命名）',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      kind:'slay',
      riseFx:0,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:null,
      atype:null,
      stageScale:1,
      stack:0,
      image:'enemy_saint_blade',
      bg:'',   // ⚠ 待填：戰鬥背景的基底名
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,
      attack:10,
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[],   // ⚠ 待填
    },
    saint_crawler: {
      name:'（待命名）',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      kind:'slay',
      riseFx:0,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:null,
      atype:null,
      stageScale:1,
      stack:0,
      image:'enemy_saint_crawler',
      bg:'',   // ⚠ 待填：戰鬥背景的基底名
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,
      attack:10,
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[],   // ⚠ 待填
    },
    saint_fist: {
      name:'（待命名）',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      kind:'slay',
      riseFx:0,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:null,
      atype:null,
      stageScale:1,
      stack:0,
      image:'enemy_saint_fist',
      bg:'',   // ⚠ 待填：戰鬥背景的基底名
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,
      attack:10,
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[],   // ⚠ 待填
    },
    saint_giant: {
      name:'（待命名）',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      kind:'slay',
      riseFx:0,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:null,
      atype:null,
      stageScale:1,
      stack:0,
      image:'enemy_saint_giant',
      bg:'',   // ⚠ 待填：戰鬥背景的基底名
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,
      attack:10,
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[],   // ⚠ 待填
    },
    saint_haloed: {
      name:'（待命名）',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      kind:'slay',
      riseFx:0,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:null,
      atype:null,
      stageScale:1,
      stack:0,
      image:'enemy_saint_haloed',
      bg:'',   // ⚠ 待填：戰鬥背景的基底名
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,
      attack:10,
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[],   // ⚠ 待填
    },
    saint_maw: {
      name:'（待命名）',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      kind:'slay',
      riseFx:0,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:null,
      atype:null,
      stageScale:1,
      stack:0,
      image:'enemy_saint_maw',
      bg:'',   // ⚠ 待填：戰鬥背景的基底名
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,
      attack:10,
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[],   // ⚠ 待填
    },
    saint_palmeye: {
      name:'（待命名）',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      kind:'slay',
      riseFx:0,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:null,
      atype:null,
      stageScale:1,
      stack:0,
      image:'enemy_saint_palmeye',
      bg:'',   // ⚠ 待填：戰鬥背景的基底名
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,
      attack:10,
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[],   // ⚠ 待填
    },
    saint_pillory: {
      name:'（待命名）',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      kind:'slay',
      riseFx:0,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:null,
      atype:null,
      stageScale:1,
      stack:0,
      image:'enemy_saint_pillory',
      bg:'',   // ⚠ 待填：戰鬥背景的基底名
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,
      attack:10,
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[],   // ⚠ 待填
    },
    saint_prayerhead: {
      name:'（待命名）',
      story:0, counterStagger:1, boss:0,
      Ganymede:0,   // 主武器（普攻）的增傷／減傷：正=增傷、負=抗性減傷（加法，同副武器那三把）
      weaponMod:{ '重機槍':[0,0], '霰彈槍':[0,0], '萊福槍':[0,0] },
      openAssault:[1,2],
      ult:{ on:0, hp:40, count:4, atk:20, gap:0.4, cd:4 },
      assaultEvery:[2,4],
      assault:{ count:1, gap:0 },
      kind:'slay',
      riseFx:0,
      hitSe:null,   // 受擊音效（ver -1881）：留白＝跟著受擊特效的 type 走
      tier:null,
      atype:null,
      stageScale:1,
      stack:0,
      image:'enemy_saint_prayerhead',
      bg:'',   // ⚠ 待填：戰鬥背景的基底名
      fit:{ mode:'contain', pos:'center bottom' },
      hp:200,
      attack:10,
      atkInterval:null,
      delayPenalty:{ seconds:5 },
      entrance:null,
      special:[],
      boardGrids:[9,9,9,9,9],
      hitFx:{ delay:'claw1',
              wrong:'slash',
              assault:'bite' },
      loot:[],   // ⚠ 待填
    },

    // 例：新怪
    // giant: { name:'巨人', image:'enemy_giant', imageBase:'giant', hp:150, attack:30, atkInterval:5, sound:{}, special:[] },
};

/* ══ 溫斯摩爾港守城戰（ver -2327，Ray 的稿）══════════════════════════════
   · `ws_guards`＝市政廳第一戰／守城戰第六場的「白衣衛隊」（謝索洛夫親衛隊）：照羅賽爾的親衛隊那張，
     但**不帶 plate**（那張是主祭壇的去人背景）⇒ 背景用市政廳那一格，人層整組置底。
   · `ws_misha`＝西泊的米夏戰：同米夏那張，NI 改成「回滿就收、不出劇情殺」（`lastStand.noKill`，
     Ray：「HP 打至 1 發動 NI，血慢慢回滿，再清空一次血條結束」）。 */
ENEMIES.ws_guards = Object.assign({}, ENEMIES.misha_guards, {
  group: Object.assign({}, ENEMIES.misha_guards.group, { plate:undefined }),
  fit: { mode:'contain', pos:'center bottom' },
});
/* `uc_guards`（12-16）＝深淵樹海祭壇前的護衛戰：同 ws_guards，不帶 plate（那張畫的是羅賽爾舊主祭壇）⇒ 背景由戰鬥卡 `dm_misha_guards` 的 `bg` 給。 */
ENEMIES.uc_guards = Object.assign({}, ENEMIES.ws_guards);
ENEMIES.ws_misha = Object.assign({}, ENEMIES.misha, {
  lastStand: Object.assign({}, ENEMIES.misha.lastStand, { noKill:true }),
});
/* `ws_misha_ni`（ver -2335，Ray 的稿：「米夏 NI 左後方紫色極光單翼噴出」→「夢魘米夏戰，伙伴為尼莫」）：
   打得贏的那一場 ⇒ 沒有 lastStand；立繪用 NI 那一張（取景照 NI）。⚠ 數值暫照一般米夏；單翼的圖還沒有。 */
ENEMIES.ws_misha_ni = Object.assign({}, ENEMIES.misha, {
  name:'米夏', lastStand:undefined,
  image: ENEMIES.misha.lastStand.image,
  fit: ENEMIES.misha.lastStand.fit,
  bigWipe:{ on:'atk', wipeSe:'se_crypt_glassbreak', ms:500, shake:0.035 },   // 大招前震盤（12-18 A.L.「衝臉斬 A 一開播就震」）：A 一開播走 enemy.roarWipe 震掉盤面，新盤等 A 播完才出；打到那一格只剩重震（config ENEMY_ATK 的 man_misha_ni_body 拿掉 wipe）
  missStare:'ci_mishastare_red',   // 點錯＝米夏注視一閃（12-18 A.L.「miss用安雅感應到米夏時的特效 眼精改成紅色 不扣血但破防值清零」）；沒有 M 動作
  idle: ENEMIES.misha.lastStand.idle,   // 待機片也要接（12-17 A.L.「夢魘米夏的i呢?」：lastStand 拿掉時一起掉了，人是靜止的）
});

/* `test_sorana`（ver -2805，敵人線測試卡）：索菈娜的閃避／格擋動畫試演。數值照森住民（man_sorana），
   立繪換成 Ray 指定的待機底圖 sorana guard（真 alpha；ENEMY_DODGE 的鑰匙就是它的檔名）。 */
ENEMIES.test_sorana = Object.assign({}, ENEMIES.man_sorana, { name:'索菈娜' });
/* 空賊船新船測試卡（ver -2859）：數值照 pirate_ship，只換立繪（config.js 尾端的 test_pirate_nN 測試戰用）。 */
for(const n of [1,2,3,4,5,6,8,9,10]) ENEMIES['test_pirate_n'+n] = Object.assign({}, ENEMIES.pirate_ship, { name:'空賊船_n'+n, image:'enemy_pirate_n'+n+'_side' });   // ver -2831 起正式卡（man_sorana）已定版，測試卡只換名字
/* ══ 瓦爾士的空賊（ver -2881，Ray 11-21：「船一開進瓦爾士就刷一台空賊船」；flight 的劇本遭遇 → 戰鬥卡 valse_pirate）══
   數值照 pirate_ship（暫填）；登艦戰的空賊群**不抽寒帶那一組**（sky_pirate_5，羊皮飛行夾克，_skypirate_spec.md）。
   ⚠ 名號／懸賞／台詞由劇情程式副理（tivot-story）定 —— 卡的 key（valse_pirate）與旗標（valse_pirate_sunk）以它定的為準。 */
/* 尼莫・夢境戰（12-21）：數值照抄薇拉馮德那張，換立繪與動作片（D＝左閃開槍、M＝右閃開槍，config 的 ENEMY_DELAY／ENEMY_MISS）。A＝雙手開火（ENEMY_ATK，暫接版）。⚠ 數值未定。 */
ENEMIES.nemo_dream = Object.assign({}, ENEMIES.vf_nemo, { image:'enemy_nemo_dream', fit:{ mode:'contain', pos:'50% 100%', scale:0.7, shiftY:-0.06 },
  parryBasic:0.66,   // 閃 66%（左右閃避、MISS）、擋 33%（12-21 A.L. 定；雙槍交叉硬接動畫做好後接 ENEMY_DODGE 的 parry）
  brt:{ cutin:'cutin_nemo_brt', voice:'vo_nemo_bulletrain' },   // 玩家放 BR 牠也跟著放：相殺對射（12-22 A.L.，規則在 config.tuning.brt）
  clearGuard:1,   // 玩家清盤 ⇒ 放一次硬接（12-22 A.L.）
  mWipe:1, admCycle:1,   // A／D／M 都清盤（12-21 A.L.「adm都清盤好了」；M 平常不清，靠 mWipe 開）；動作不綁觸發、輪著出
  delayPenalty:{ dmgScale:0.5, timeDelta:0 },   // D 間隔 +1 秒（12-21 A.L.「d+一秒 現在太快了」：九宮盤 1.2 → 2.2 秒）
  hitFx:{ delay:'nemo_dual', wrong:'nemo_dual', assault:'nemo_dual' } });
/* 14 歲尼莫（見習騎士，12-22 A.L.「先進版，劇情還沒寫，之後會用到」）：素材先入庫，只有測試戰 test_nemo14 用。
   ⚠ 數值整組暫借 nemo_dream；語音拿掉（那是成年的聲音）；A／D／M 三支都接好了（-3944）。
   大小：立繪比成年那張佔得滿，0.628＝換算後身高比 152:165。 */
ENEMIES.nemo14 = Object.assign({}, ENEMIES.nemo_dream, { image:'enemy_nemo14', fit:{ mode:'contain', pos:'50% 100%', scale:0.628, shiftY:-0.06 },
  hitVoice:null, loseVoice:null, winVoice:null, brt:{ cutin:'cutin_nemo14_brt' } });
/* 重裝尼莫（右手 MG08、左手 Kar98k、背槍棺，12-23）：素材先入庫，只有測試戰 test_nemo_heavy 用。數值暫借 nemo_dream；
   BRT 是雙手槍的片子，這張沒有，先關；硬接＝槍棺斜擋（12-25 接上）；A／D／M 剪好再接。大小照身高 165 換算。 */
ENEMIES.nemo_heavy = Object.assign({}, ENEMIES.nemo_dream, { image:'enemy_nemo_heavy', fit:{ mode:'contain', pos:'50% 100%', scale:0.709, shiftY:-0.06 }, clearGuard:1, brt:null, atkSweep:{ every:500 }, admCycle:0, mWipe:0, hitFx:Object.assign({}, ENEMIES.nemo_dream.hitFx, { delay:'nemo_rifle' }) });   // atkSweep：A 機槍掃射每 0.5 秒由大到小打掉一格、每格扣一次血（12-25 A.L.）；admCycle:0＝A／D／M 綁觸發不輪播（掃射與散彈清盤要對得上觸發）；mWipe:0＝M 不在觸發時清，改在第 18 格開火那一下清（config ENEMY_MISS 的 gunBlast）
/* 聖徒尼莫（雙 M1911、無槍棺，12-25）：A＝BR 交叉開火（12-28）、D＝甩鍊、M＝換彈，三支綁觸發不輪播（admCycle:0，掃射要對得上攻擊圈）。
   ⚠ atkCutin 暫用夢境版的 BR 影片，金眼 CI v4 到了換成 cutin_nemo_saint_brt —— 數值暫借 nemo_dream，測試戰 test_nemo_saint。 */
ENEMIES.nemo_saint = Object.assign({}, ENEMIES.nemo_dream, { image:'enemy_nemo_saint', fit:{ mode:'contain', pos:'50% 100%', scale:0.709, shiftY:-0.06 }, clearGuard:0, brt:null, admCycle:0,
  atkCutin:{ cutin:'cutin_nemo_brt', voice:'vo_nemo_bulletrain' }, atkSweep:{ every:500, max:16, dmg:1 },
  hitFx:Object.assign({}, ENEMIES.nemo_dream.hitFx, { assault:'nemo_shot', wrong:'nemo_reload' }),
  hitBlood:{ n:16, k:0.32, life:520, edge:0.2 } });   // 擊落率照 nemo_dream 的 parryBasic 0.66（12-27 A.L.「擊落率是66%」）；命中＝身體邊緣濺少許血
/* 安雅夢魘 Boss（12-25 A.L.「連卡一起開」）：素材先入庫，只有測試戰 test_anya_nightmareboss 用。數值暫借 nightmare_natalia（⚠ 暫定，等 A.L. 給）；M／擊敗還沒做。 */
ENEMIES.anya_nightmareboss = Object.assign({}, ENEMIES.nightmare_natalia, { name:'夢魘安雅', story:0, boss:1, image:'enemy_anya_nightmareboss', fit:{ mode:'contain', pos:'50% 100%', scale:1.2, shiftY:-0.05 } });
/* 覺醒安雅（原名暴走安雅，12-30 A.L. 改名、加法環；鑰匙與檔名仍是 rampage。法環＝待機 anim.json 的 `aura`，niaura.js 畫）：待機＋A（往鏡頭扇翅、無數紫炎彈）＋M（抱頭、炎翼打鏡頭）＋D（張翼狂燃、地面爆發），測試戰 test_anya_rampage。大小 A.L. 12-29 在遊戲裡調的（自己的 fit），數值照夢魘安雅那張卡（⚠ 暫定，等 A.L. 給）。 */
ENEMIES.anya_rampage = Object.assign({}, ENEMIES.anya_nightmareboss, { name:'覺醒安雅', boardDesc:1, image:'enemy_anya_rampage', fit:{ mode:'contain', pos:'50% 100%', scale:0.9, shiftY:-0.18 }, hitFx:{ ...ENEMIES.nightmare_natalia.hitFx, assault:'anya_flame', ult:'anya_flame', wrong:'anya_flame', delay:'anya_flame' } });
/* 覺醒米夏（原名單翼米夏，12-31 A.L. 改名；鑰匙與檔名照舊 misha_onewing。12-30 A.L.「單手捂臉露出赤眼」、紫炎單翼從左肩繞到胸前）：待機＋A（撲上來掐脖吸血）＋D／M（旋身紫光劈下、衝臉橫斬，兩支輪播，12-30 A.L.「a吸血 另外兩個dm輪播」），測試戰 test_misha_onewing；數值照夢魘米夏那張卡（⚠ 暫定，等 A.L. 給），但不繼承 bigWipe：A 一開播就震盤會把 5 秒的延時一直重數，D 永遠出不來。 */
ENEMIES.misha_onewing = Object.assign({}, ENEMIES.ws_misha_ni, { name:'覺醒米夏', image:'enemy_misha_onewing', idle:undefined, bigWipe:undefined, missStare:undefined, admCycle:['delay','miss'], parryBasic:0, parryVoice:undefined, parryVoiceEvery:undefined,   /* 不劈落（12-30 A.L.「單翼米夏不劈落」）：每發都中 */
  suck:{ on:'atk', loop:[9,56], from:9, perSec:5, lockFloor:0.2, open:1, flame:1, abort:1,   /* 聖徒化／夢魘化／共鬥／BR 立刻中止吸血（12-31 A.L.） */ adMul:3,   /* 掐住時延時／點錯＝3 倍傷害（12-31 A.L.） */ crit:1,   /* 清盤打掉吸血的那一擊必出清盤爆擊（12-31 A.L.「把吸血打掉的那一擊也要出爆擊特效跟傷害」） */ se:{ suck:'se_onewing_drain', early:1, range:[1.5000,3.4600] }, eyes:[[0.308,0.421],[0.541,0.3625]],
    r:'resources/enemy/anim/misha_onewing_choke_r_v1_slim/', rClip:{ pan:[[0,0],[1,0.15],[4,0.21],[30,0.21],[31,0.15],[32,0.05],[34,0],[45,0]],   // 退回片（A.L. 剪）：額頭挨一槍、頭往後仰 → 鬆手後跳回待機；鏡頭跟著頭往上
      fx:[{ frame:1, type:'headshot', at:[0.41,0.185], k:2.2, n:100, blood:1.05, slow:3, gunSlow:1.9 }, { frame:1, type:'shake', level:'heavy', se:'se_flesh' }, { frame:4, type:'headshot', at:[0.50,0.125], gun:0, n:46, blood:0.7, slow:3 }, { frame:30, se:'se_clothes', vol:0.8 }, { frame:36, se:'se_land', vol:0.6 }] } },   // 掐脖（接在橫斬後面）：第 9 拍起每秒吸 5＋紫燄持續升騰（12-30 A.L.），清盤才放手；open＝期間不防禦
  fit:{ mode:'contain', pos:'50% 100%', scale:0.94, shiftY:-0.04 } });
ENEMIES.valse_pirate = Object.assign({}, ENEMIES.pirate_ship, { name:'黑船洛爾夫', story:1,   // 名號 ver -2892（Ray 點頭的草稿）
  grapple: Object.assign({}, ENEMIES.pirate_ship.grapple, { to:[1,2,3,4,6,7,8].map(n=>'sky_pirate_'+n) }) });
/* ══ 戰鬥船款對上飛行的 3D 款（ver -2950，Ray 11-23「戰鬥船款對上 3D」）══
   飛行頁每一艘空賊船隨機挑一款 3D（flight/drg3d.js 的 `vars`，''＝本船／n1…n10），交棒時帶 `look`；
   戰鬥端 `combat.startGame`（sbKey 那一行）看到 `<卡>@<款>` 這張衍生卡存在就換用它（數值、名字、勾索全同母卡，只換立繪）。
   ⚠ 款名的唯一真相是 drg3d.js 的 `DEF.pirate.vars`；這裡只列「有側面立繪的那幾款」——多一款 3D 卻沒立繪＝照母卡（本船），不會壞。
   ⚠ 砲口／冒煙點（assaultFx／damageSmoke）沿用母卡（本船）座標，同 test_pirate_nN 的作法。 */
/* 樹寄生龍平台戰的寄生整套（12-15 A.L.「寄生整套搬進正式戰」）：A 吼叫噴種／D 突襲咬下／M 仰天吼種子雨／擊敗掉下平台 —— 直接寫進母卡，正式戰 uc_lift_dragon 與兩場測試戰同一張 */
Object.assign(ENEMIES.tree_dragon_lift, {
  seedDM:true,   // D／M 走寄生種子那一套（enemy.seedIntercept）
  rainSe:['se_bulletsfly1','se_bulletsfly2','se_bulletsfly3','se_bulletsfly4'],
  flowerSe:{ land:'se_brickcrush', grow:'se_vinegrow_5', spray:'se_spider_gas', die:'se_vinewither' }, flowerRing:[3600,4600],   // 地上妖花：音效、攻擊圈縮完的毫秒
  atkClip:{ dir:'resources/enemy/anim/tree_dragon_lift_slim_roar_v1/', hit:29, inPlace:true, fx:[   // A＝噴種：龍吼＋無數子彈掠音
    { frame:5, type:'se', se:'se_enemy_dragonroar' }, { frame:13, type:'seedShot', at:[0.70,0.30], ms:580, fly:26 }, { frame:13, type:'shake', level:'heavy' }, { frame:29, type:'seedHit', se:'se_brickcrush' } ] },
  delayClip:{ dir:'resources/enemy/anim/tree_dragon_lift_slim_strike_v1/', hit:8, inPlace:true, fx:[   // D＝突襲咬下（12-15 A.L. 剪；tools/anim/treelift_strike.py）：第 8 格咬死＝水平衝擊＋重震
    { frame:1, type:'se', se:'se_enemy_dragonroar' }, { frame:8, type:'fgOff', ms:110 }, { frame:8, type:'biteShock', at:[0.45,0.645], rot:28, ms:620 }, { frame:8, type:'shake', level:'heavy' }, { frame:8, type:'se', se:'se_enemy_bite' }, { frame:8, type:'se', se:'se_rockimpact' } ] },
  missClip:{ dir:'resources/enemy/anim/tree_dragon_lift_slim_skyroar_v2/', hit:17, inPlace:true, fx:[   // M＝仰天吼（12-15 A.L. 剪；播咬的是 D）：頭朝天張滿那一格種子從身後放射射出 → 種子雨
    { frame:11, type:'se', se:'se_enemy_dragonroar' }, { frame:16, type:'shake', level:'heavy' }, { frame:17, type:'seedRain' } ] },
  downClip:{ dir:'resources/enemy/anim/tree_dragon_lift_slim_down_v1/', inPlace:true, hang:1900, fx:[   // 擊敗（12-15 A.L. 剪；tools/anim/treelift_down.py）：砸在平台上揚塵 → 爪子刮地滑落 → 掉出畫面、龍吼越來越遠（第 1 格＝原片第 15 格、第 15 格開始滑、第 22 格只剩爪子）
    { frame:1, type:'fgOff', ms:8000 },   // 第 0 格的 fx 不會觸發（step 先 i++），最早只能掛第 1 格；到閉棺都不放回來（前景地板會蓋住爪痕）
    /* 倒下：頭砸到地板那一格（第 2 格）——頭與兩爪三處大揚塵＋落石重擊＋碎石＋重震 */
    { frame:2, type:'groundDust', at:[0.47,0.78], n:46, spread:0.6, size:0.72, rise:3.4, ms:1700, col:[152,140,120] }, { frame:2, type:'groundDust', at:[0.47,0.79], n:20, spread:0.2, size:0.6, rise:2.2, ms:1300, col:[168,155,134] }, { frame:2, type:'groundDust', at:[0.15,0.75], n:14, spread:0.22, size:0.5, rise:2.2, ms:1300, col:[152,140,120] }, { frame:2, type:'groundDust', at:[0.83,0.78], n:14, spread:0.22, size:0.5, rise:2.2, ms:1300, col:[152,140,120] },
    { frame:2, type:'se', se:'se_rockimpact', vol:1.5 }, { frame:2, type:'se', se:'se_crash_rocks', vol:1.5 }, { frame:2, type:'shake', level:'heavy' },
    /* 滑落：爪痕由近往遠刮出來、兩爪各拖一道塵 */
    { frame:15, type:'gouge', src:'resources/enemy/mon_tree_dragon_lift_gouge.webp?v=738ee990', to:586/832, ms:330 }, { frame:15, type:'se', se:'se_treedragon_slide', vol:1.4 },
    { frame:16, type:'groundDust', at:[0.17,0.78], n:12, spread:0.16, size:0.38, rise:1.2, ms:900, col:[140,128,110] }, { frame:16, type:'groundDust', at:[0.82,0.79], n:12, spread:0.16, size:0.38, rise:1.2, ms:900, col:[140,128,110] },
    { frame:20, type:'se', se:'se_treedragon_fallroar' } ] },
});
for(const base of ['pirate_ship'])   // 瓦爾士的黑船洛爾夫固定黑色船身＝本船（ver -3017，飛行遭遇寫 look:''），不給衍生卡
  for(const n of [1,2,3,4,5,6,8,9,10]) ENEMIES[base+'@n'+n] = Object.assign({}, ENEMIES[base], { image:'enemy_pirate_n'+n+'_side' });
