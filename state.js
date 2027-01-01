/* ============================================================================
 *  state.js — 集中共享狀態（跨模組唯一狀態來源）
 *  ---------------------------------------------------------------------------
 *  依 CLAUDE.md 第 3 節建立。舊單檔約 40 個模組級全域變數散在各處，
 *  此檔全部收攏成單一 `state` 物件，並以「擁有者」制度規範寫入權：
 *
 *    擁有者 = 唯一有權「寫入」該欄位的模組；其他模組一律只讀 state.x。
 *    跨擁有者的寫入一律走本檔匯出的「具名 setter」，禁止外部直接 state.x = …。
 *
 *  ⚠ 本輪為骨架：只立契約與初值，不接任何業務邏輯。
 *    初值取自 GAME_CONFIG.tuning / 當前敵人，實際的 setEnemy／startGame
 *    等重置流程由各模組於後續步驟接上（見各具名 setter 的 TODO）。
 * ========================================================================== */

import { GAME_CONFIG } from './config.js';

const T = GAME_CONFIG.tuning;
/* ⚠⚠⚠ **開機不預設任何一隻怪**（ver -1587，Ray：「faceless 是開機就掛在 `#app` 上的
   挑戰用怪，別再掛了，把它拿掉」）—— 以前這裡拿 `GAME_CONFIG.currentEnemy`（挑戰
   第一戰的地下聖徒）去填 `enemyHp`／`enemyMax`／`ASSAULT_DAMAGE`／`currentEnemyKey`，
   於是**還沒開打就已經有一隻怪在場上**：`#app` 一露出來（讀取頁淡入那 300ms、換場、
   飛行收掉的空窗）看到的就是牠。
   ⚠ 歸零不會壞：真的開打時 `enemy.setEnemy()` 會把四個值一起寫上去；
     背景盤面查不到怪就退回 `GAME_CONFIG.boards`（`combat.boardGridFor`）。 */

/* ---------------------------------------------------------------------------
 *  集中狀態物件。分組對應 CLAUDE.md 3.1 ~ 3.8，每組標註擁有者。
 *  純讀取：任何模組 → 直接 state.x
 *  寫入   ：僅該組擁有者模組；跨擁有者的例外一律走下方具名 setter。
 * ------------------------------------------------------------------------- */
export const state = {

  /* ── 3.1 戰鬥核心（擁有者：combat） ───────────────────────────── */
  boardIndex: 0,
  N: 9,
  cols: 3,
  intervalLimit: 2.0,
  intervalDeadline: 0,
  intervalTimer: null,   // 逐格計時器 handle（§3.1 契約原漏列，補入；combat 所有）
  cells: [],
  order: [],
  expect: 1,
  combo: 0,
  enemyBrBonus: 0,      // 防禦型的 BR 增傷（ver -1584，擁有者 enemy）
  charmRevenge: false,   // 掛飾 C09 復仇手鍊：受擊後上膛、下一發普攻必爆（ver -2505，擁有者 combat）
  charmStreak: 0,
  enemyNextAtkMul: 1,    // 敵人下一發主動攻擊的倍率（卡上 delayEmpowers：延時之後 ×N，用一次歸 1；ver -2525，擁有者 combat）        // 掛飾 C12 銀色秒針：連續快速清盤的層數（ver -2505，擁有者 combat；開局歸零）
  critCombo: 0,          // 暴擊用連擊（普攻）：正確點擊 +1；受擊或清盤歸零。驅動暴擊率/加傷成長。
  // 評價系統（rating）用的整場統計（combat 擁有；startGame/startIntruderFight 歸零）：
  maxCombo: 0,           // 整場最高連擊
  hitsTaken: 0,          // 整場受擊次數（=0 → 無傷 gate 直判 S）
  /* **這一隻**敵人打到現在受了幾次擊（ver -708（-893 前用詞））。與上面那個是**兩件事**：
     那個是「整場」（評價、無傷保底），這個是「這一隻」——
     九階「方舟」的無傷擊殺要逐隻算，連戰才有意義（Ray 指定）。
     ⚠ 誰歸零：換敵那一刻（`enemy.setEnemy`，＝「換了一隻怪」的唯一時刻，鐵律 9）。 */
  enemyHitsTaken: 0,
  correctTaps: 0,        // 依序正確點擊數（命中率分子）
  wrongTaps: 0,          // 按錯格次數（命中率＝correct/(correct+wrong)）
  runOverkill: 0,        // 整場累計 overkill（state.overkill 每敵歸零，換敵時併入此）
  /* 完美清盤的盤數（ver -659，Ray：「完美清盤一次 -1 秒」）。
     ⚠ 「完美」＝那一盤 `boardClean` 撐到清盤為止（沒點錯、沒受擊）——
       與清盤獎勵聖能同一個條件，不要另外定義一次（鐵律 7）。 */
  perfectBoards: 0,
  energy: 0,
  boardStartTime: 0,
  boardClean: true,
  transitioning: false,
  boardTimes: [],
  boardsCompleted: 0,
  runStartTime: 0,
  killTime: 0,
  // 計時碼表（連戰用）：只在「盤面可點且非 overkill」時作動——盤載好/點擊＝繼續，
  //   敵死(overkill)/轉場/cut-in/結算＝暫停。totalTime = runElapsedMs + 進行中的一段。
  //   取代舊「killTime 凍結」單一計時，統一成暫停/繼續碼表（overkill 與轉場皆不計）。
  runElapsedMs: 0,       // 已累計的「實打時間」（毫秒）
  clockRunSince: 0,      // 目前這段起算時戳；0＝碼表暫停中

  /* ── 3.2 生命/敵我（擁有者：combat；playerHp 唯一例外見 applyDeathGuard） ── */
  playerHp: T.playerHp,
  /* ⚠⚠ 這只是**開機的起始值**：真正的上限由 `combat.refreshPlayerMax()` 在每次開戰時
     重算（式子在 `progress.playerMaxHp()`，料理會把它墊高，ver -953）。
     ⚠ 不要把 `T.playerHp` 當成上限去用 —— 那是出廠值，不是現在的上限。 */
  playerMax: T.playerHp,
  enemyHp: 0,
  enemyMax: 0,
  overkill: 0,
  /* ══⚠⚠ **這一場的 overkill 有沒有「完全清空殘額」**（ver -1389，Ray 的追逐規則：
     「ovk 完全清空殘額算 clean」）══ 擁有者 combat，唯一的寫入點是
     `autoClearOverkill`（那一支是 overkill 收尾的匯流點：3 秒到／BR 關窗兩條路都走它）。
     ⚠ 語意是「**玩家自己把殘磚點完了**」—— 那一支要替玩家碎掉的格子是 0 個。
     ⚠ 每一場開頭歸零（`startGame` 那排），不要跨場沿用。 */
  overkillClean: false,
  over: false,
  defeated: false,       // 戰敗鎖：一旦致死判定確定戰敗即上鎖，win() 一律讓位（見 DECISIONS.md「戰敗優先」）
  flawlessRun: true,

  /* ── 3.3 三級防禦/大絕（擁有者：defense；大寫參數由 enemy 設定敵人時寫入） ── */
  threats: [],
  threatTick: null,
  assaultTimer: null,
  CHARGE_SECONDS: T.chargeSeconds,
  ASSAULT_DAMAGE: 0,
  ASSAULT_SHOTS: 1,
  ASSAULT_GAP_MS: 0,
  ASSAULT_MIN: 4000,
  ASSAULT_MAX: 8000,
  ASSAULT_OPEN_MIN: 1000,   // 開場第一發大絕的延遲範圍（毫秒，ver -795）：逐怪卡上 openAssault:[秒,秒] 覆寫，預設 1~2 秒
  ASSAULT_OPEN_MAX: 2000,
  DELAY_PENALTY_SCALE: 1,
  DELAY_TIME_DELTA: 0,
  /* ── 絕對值版的懲罰（ver -375）─────────────────────────────────
     Ray 的「敵人資訊標準卡」寫的是**絕對值**（「延時懲罰 5 秒，攻擊力 5」），
     不是倍率。所以卡上有寫就用這三個、沒寫（null）才回去走上面那組縮放。
     ⚠ 不要在 config 裡把絕對值換算成倍率再存 —— 那等於把同一個量算兩次
       （鐵律 7），而且 tuning 的基礎值一改，所有換算過的怪就全部走鐘。
     ⚠ 擁有者同上：由 `enemy.setEnemy` 依敵人卡寫入，`combat`/`defense` 只讀。 */
  DELAY_SECONDS: null,   // 延時懲罰的時限（秒，絕對值）；null＝走盤面的 intervalLimit + DELAY_TIME_DELTA
  DELAY_DAMAGE: null,    // 延時懲罰傷害（絕對值）；null＝tuning.dmgDelay × DELAY_PENALTY_SCALE
  WRONG_DAMAGE: null,    // 按錯懲罰傷害（絕對值）；null＝tuning.dmgWrong/dmgHeavy（ver -947 起沒有倍率）

  /* ── 3.4 武器/雙槍（擁有者：weapon） ─────────────────────────── */
  /* ── 這一隻怪的「打起來的手感」（ver -423 的敵人卡；擁有者：enemy）──
     ⚠ 每次 `setEnemy` 都要重寫，沒寫的回預設 —— 連戰換敵也會走那一支。 */
  adSwap: false,           // A／D 互換模式（12-06 守墓者聖印失效，卡上 adSwap:1）：開場由 enemy.setEnemy 擲（各半），場中點錯 M 結算時 combat 翻面；true＝A 放 D 的片與效果、D 放 A 的
  coffinVeilUp: false,     // 敵窗石棺蓋著（12-05；擁有者 coffinseal；defense.scheduleAssault 讀它＝攻擊圈延後）
  enemyHealOnFault: 0,     // 玩家失誤／受擊時敵人回血的比例（ver -1858，羅賽爾「慈愛殘像」；擁有者 enemy）
  enemyGanymede: 0,        // 主武器（普攻）的增減傷（ver -949，取代 resist/weak）
  enemyParry: 0,           // 劈落機率（ver -2043：0~1；米夏＝1、帝都教廷衛士＝0.5）。原本是布林：       // 劈落：普攻（basic）整發無效、改演刀光擋彈（ver -1957，米夏；卡上 `parryBasic:1`）
  /* 這一場是不是船戰（飛行頁交棒過來的）：BR 窗口期間多吃 tuning.shipDualBonus
     （ver -947，取代逐卡的 `dualBonus`）。擁有者＝combat，由發起端宣告。 */
  shipBattle: false,
  enemyNoStack: false,      // 紅點不疊加（場上同時只有一個）
  /* 副武器調整（ver -760 抗性→ ver -796 併成一欄，Ray：「弱點跟抗性做一起、
     迴避也做進同一欄、逗點格開、先傷害後迴避」）：
       `weaponMod:{ 重機槍:[傷害,迴避], 霰彈槍:[傷害,迴避], 萊福槍:[傷害,迴避] }`
     · [0] 傷害＝反擊增傷率（正）/抗性減傷率（負），加進 combat.applyEnemyMods 的 k。
     · [1] 迴避＝額外 miss 率(0~1)，weapon.weaponCounter 每一發命中 ×(1−r)。
     都是**加法**（0.1＝+10%），預設 [0,0]。⚠ 與 `enemyGanymede`（主武器那一格，ver -949）
     的減/增傷）是兩件事，不要混用。 */
  enemyWeaponMod: null,
  /* 大絕（ver -760，Ray 的敵攻四態：延時／攻擊（一般圈）／失誤／**大絕**）：
     hp% 以下的特定行為，卡上寫在 ult 裡（`ult:{ hp:30, act:'ring4' }`）——
     行為名對 defense 的 ULT_ACTS 那張表（同 GATE_ACTIONS 的理由：資料寫不了函式）。
     沒到門檻＝照常出一般圈。 */
  enemyUltAct: null,
  /* 這一發大絕（光圈）落點的座標（ver -766，Ray：「攻擊效果要跟光圈的位置一樣」）：
     defense.releaseAssault 寫（圈的 left/top %）、enemy.spawnBite **讀完即清**（一次性）——
     不清的話劇情殺那種不經光圈的 'ult' 擊會沿用上一顆圈的舊位置。 */
  lastAssaultPos: null,
  /* 這一發是不是**血量門檻的特殊波**（ver -932，Ray 的受擊四態：延時／按錯／
     攻擊 assault／大絕 ult）。擁有者＝defense（只有它分得出那一顆圈是誰生的），
     combat 的 fxKind 只讀（鐵律 7）。⚠ 不進存檔：它只活到那一擊演完。 */
  lastAssaultUlt: false,
  enemyTapDelayClear: 0.8,  // 普攻減延時（ver -2834）：點對一格時延時退回的成數。擁有者 enemy.setEnemy（卡上 tapDelayClear，沒寫＝tuning.tapDelayClear）；combat.tapEaseDelay 讀
  enemyCounterStagger: 1,   // 反擊硬直（ver -495）：1＝被反擊時延時計時歸零、0＝不歸零。卡上沒寫＝1
  /* 「這一場」的武器音覆寫（ver -423（-893 前用詞），船艦戰）：`{武器鑰匙: 'se_key' | {key,times}}`。
     ⚠ 覆寫的是**場次**不是武器 —— 同一把槍在陸戰還是原本的聲音（擁有者：combat）。 */
  weaponSound: null,
  /* 「這一場」的機槍反擊連射間隔覆寫（ms；ver -476（-893 前用詞），Ray：「船戰的速射砲連射
     速度調降50%」＝ 90→180）。同 weaponSound：場次的屬性不是武器卡的，
     卡上寫**絕對值**（counterGapMs），null＝預設 90（擁有者：combat）。 */
  counterGapMs: null,

  equippedWeapon: GAME_CONFIG.defaultWeapon,
  grenades: T.grenades,
  dualWield: false,
  dualTimer: null,
  /* 破防窗口還可以點幾下（ver -1329）。發動當下 ＝ 盤面**還沒點掉的格數** ×
     `tuning.dualTapsPerCell`；對著敵人立繪每點一下扣 1，歸零就收窗。
     ⚠ 擁有者是 weapon（同 dualWield／dualTimer，§3.4）—— combat 只在開火那一支讀它。 */
  dualShotsLeft: 0,

  /* ── 3.5 聖徒化（擁有者：saint；saintMode 只有 saint.js 能寫） ── */
  saintMode: false,
  saintTimer: null,
  /* 變身「每場一次」分三格：si 聖徒化／ni 夢魘化／coop 共鬥，各算各的（2027-01-01 A.L.「ni si 共鬥分開計 不要一起熔斷」）。
     `saintUsedThisBattle` ＝**現在這位搭檔**的那一格（換人就自動看另一格），讀寫都走它；整場歸零寫 `installUsed={}`。 */
  installUsed: {},
  get saintUsedThisBattle(){ return !!this.installUsed[installSlot()]; },
  set saintUsedThisBattle(v){ this.installUsed[installSlot()]=!!v; },
  saintDamageDealt: 0,
  saintReactTimer: null,
  saintPrevBoard: null,
  saintPrevAssault: null,
  /* ══ 惡夢化（Nightmare Install，ver -671，Ray 交稿）══
     聖徒化的**鏡像**：一樣由 saint.js 獨佔寫入（`niMode` 只有它能寫）。
     差別全在方向 —— 聖徒化是「血往上推，推滿＝OBE」，惡夢化是
     「血往下抽，抽乾＝熔斷」。 */
  niMode: false,
  niTimer: null,
  niDamage: 0,       // 惡夢化期間造成的總傷（收尾追加 20% 用，同 saintDamageDealt）
  niCells: 0,        // 惡夢化期間清掉幾格（夢境粉碎的傷害由它換算，ver -688）
  niFrom: 0,         // 發動當下的 HP（抽血的起點）
  niTotalMs: 0,      // 這一次惡夢化總共多久（殘格數 × NI_SEC_PER_CELL）
  /* ══ 共鬥（Predator's Pack，ver -803，Ray 交稿）══ 索菈娜的變身：與聖徒化／惡夢化
     一樣由 saint.js 獨佔寫入（`coopMode` 只有它能寫，同上兩者的規矩）。
     不是盤面模式（不換 16 格、不動血條）——它是一段**無敵窗**：期間免傷（走 partner
     的 immune 窗）、敵攻擊自動完美反擊、無延時懲罰；點錯不受擊但會縮短窗口。
     ⚠ **破防計量表就是它的碼表**（ver -1005）：發動**不歸零**破防值，窗開著時
     計量表逐拍往下扣（100 點＝baseSec 秒），扣到 0 就結束；每場一次（同 saintUsedThisBattle）。 */
  coopMode: false,
  huntMode: false,   // 戰犬圍獵（尼莫的變身，ver -2336）：saint 獨佔寫入（enterHunt／exitHunt）
  coopTimer: null,   // 80ms 抽表：破防值隨時間往下扣，扣到 0 → 收窗（ver -1005）
  /* ⚠⚠ `coopUntil` 是**推出來的**（ver -1005）：共鬥剩餘時間的唯一真相是
     `energy`（剩餘秒數 ＝ 破防值 × baseSec/100），saint 每一拍重算這一格並
     發佈給 partner 的 immuneUntil。不要拿它反推時間，也不要單獨改它。 */
  coopUntil: 0,      // 無敵窗的結束時刻（ms）；與 partner 的 immuneUntil 同步
  /* ══ 獵手的直覺（被動，ver -803）══ 連續 N 輪完美清盤 → 一段破防值加速窗。 */
  svPerfectStreak: 0,    // 連續完美清盤數（斷了歸零）——獵手的戰吼
  /* 連續完美反擊數（斷了歸零）——明晰之夢的「連三次 reload 惡夢化」（ver -887）。
     ⚠ ver -891 由 partner 的模組變數搬進 state：連戰要**跨怪累積**（Ray），
       而搬運機制（combat 的 sessionCarry）只搬得動 state 上的東西。 */
  lucidStreak: 0,
  /* 連續無傷擊殺數（挨一下就歸零）——諾薇兒「連兩隻無傷 clear → reload 聖徒化」
     （ver -892）。⚠ 與兩個連段一樣要**跨怪累積**，所以住在 state（combat 的
     sessionCarry 只搬得動 state 上的東西）。 */
  flawlessKills: 0,
  /* 連續反擊開火數（安雅「赤爪星」：滿 10 回填主動技，ver -1778）。挨一整發就歸零；跨場累積（同 lucidStreak）。 */
  counterStreak: 0,
  /* 欠著的 Install 回填（ver -1775）：這一場賺到的回填**下一場**才生效。擁有者 saint（defer／apply 兩支）。 */
  installReloadPending: null,   // 欠著的回填：{ si|ni|coop:1 }，換怪才兌現
  energyBoostUntil: 0,   // 破防值累積加速（×N）的結束時刻（ms）；addEnergy 讀它
  enemyAtkSuppressUntil: 0,
  suckHold: false,   // 吸根蚊吸血中（12-12，擁有者 enemy.js 的 suckBegin／suckRelease／suckStop）

  /* ── 3.6 評價/流程（擁有者：inspector；counterFired/Damage 允許 weapon 累加） ── */
  /* ⚠⚠ **「反擊開火了」不等於「完美反擊」**（ver -721/-722，Ray：「只有紅圈叫完美
     反擊，其他不是，這樣分就不會有問題」）——-706 之後黃圈與橘圈也會開火，
     所以這一支從 `counterCount` 改名成 `counterFired`：名字要說實話，
     不然下一個人又會拿它當「完美反擊」用（已經害過三次）。 */
  counterFired: 0,
  counterDamage: 0,
  perfectCounters: 0,   // 完美反擊（紅圈）次數（ver -721；counterFired 含黃橘）
  counterSec: 0,        // 完美反擊折抵的秒數合計（武器卡的 counterSec，ver -721）
  /* 反擊點（ver -812）：最近一次反擊發生的**視窗座標**{x,y}。由解威脅的一方
     （defense.resolveThreat／combat 共鬥自動反擊）在呼叫 weaponCounter 前寫，
     weapon 在開火時讀它從反擊點噴彈殼。純渲染座標，不進存檔。 */
  counterPoint: null,
  perfectCount: 0,
  sawExecution: false,
  sawMaxBurst: false,    // 以 Maximum Burst 收尾（未擊殺那一種；ver -675）
  /* 共鬥（獵手的共鬥）這一**局**發動了幾次（ver -958，Ray：「獵手共鬥發動時評價＋5秒」）。
     ⚠ 擁有者是 inspector（同 sawExecution／sawMaxBurst 的定位），唯一寫入是
       `enterCoop()` —— 那是共鬥的唯一發動點（鐵律 9）。
     ⚠ 記**次數**不記布林：現在一局只發動得了一次（槽是局為單位），但「發動時＋5」
       這句話講的是每一次；日後放寬成可多次，這一格不必回頭改。 */
  coopUses: 0,
  /* 結算頁那顆（或那兩顆）底鈕現在是什麼意思。`modules/inspector.js` 擁有它，
     `onRematchBtn`／`onGiveupBtn` 依它分流：
       rematch          再度執槍 → 回首頁（出陣，試玩版）
       sentou-offer / sentou / intercept    Boss 那條 S 級的兩段式
       tutorial-home / tutorial-leaving     教學結算的離場（leaving 同時是防連點的擋門磚）
       script-continue  劇情插入戰打贏 → 交還劇情
       lose-continue    ver -430（-893 前用詞）：船艦戰戰敗 → 一顆「繼續」，回飛行畫面
       lose-retry       ver -430：劇情場次戰敗 → 兩顆「放棄／再戰」 */
  resultMode: 'rematch',
  lastBattleGrade: null,   // 上一場插入戰的等第（擁有者 inspector.scriptSettle；ver -2328 守城戰的凍結讀它）
  currentFavor: 0,

  /* ── 3.7 亂入/Boss + 連戰序列（擁有者：enemy） ──────────────── */
  currentEnemyKey: null,
  curEnemyHitSe: null,     // 當前怪的受擊音效覆寫（卡上 hitSe，ver -1881；null＝跟著 hitFx 的 type）
  curEnemyHitFx: null,     // 當前怪受擊特效三件套（音效綁在 type 上，見 config.HITFX，ver -800）
  /* 這一隻的**受擊特效冷卻**（秒，ver -1667，Ray：「CD 沒有在 enemie.xls 嗎?」）——
     卡上的 `hitFxCd`（Excel「受擊特效／CD秒」那一欄）。0／沒寫＝用 `config.HITFX`
     表上的保底值。目前只有放光（`holyburst`）在看它。 */
  curEnemyHitFxCd: 0,
  curEnemyEntranceSe: null, // 登場音（ver -948：landSe／entranceVo 併成一格；-949 欄名 entrance）
  deathGuardUsed: false,
  /* ⚠⚠ ver -1844（Ray：「主動技跟變身技是否熔斷是無關的」）：主動技的「用過了」**逐位搭檔各記一格**。
     `partnerActiveUsed` 永遠是**現在這一位**的那一格；換人（combat.cyclePartner）時把它存進
     `activeUsedBy[舊的]`、換上 `activeUsedBy[新的]`。以前全隊共用一格 —— 索菈娜用過主動技，
     換成諾薇兒／安雅也跟著發不出來（讀起來就像「熔斷連主動技一起鎖了」）。
     ⚠ 變身（聖徒化／夢魘化／共鬥）的槽也各算各的（`installUsed`，2027-01-01 起）。 */
  activeUsedBy: {},
  partnerActiveUsed: false,
  /* 敵人減速（ver -2606，安雅清醒夢：Ray「敵人的 D 跟 A 速度減半 10 秒」）。擁有者 partner；
     combat 於開場歸零。倍率只由 enemyTimeK() 算（鐵律 7），延時時限與攻擊排程都讀它。 */
  enemySlowUntil: 0, enemySlowMul: 1,   // 搭檔主動技「每場一次」旗標（oncePerBattle 技用；擁有者 partner，combat 於開場歸零）
  /* ══⚠⚠ 連續戰鬥的「同一場」（ver -585（-893 前用詞），Ray：「戰鬥地圖中移動期間算同一場，
     hp／聖徒化次數／主動技發動次數／破防值算同一場」）══
     城鎮戰那張地圖上的每一格是一次 `startScriptBattle`，但對玩家而言**是同一場** ——
     所以「每場一次」的資源不可以在格與格之間回滿。
     這裡存的是**現在開著的那一段**的 id（`config.battles[].session`），null＝沒有。
     ⚠ 擁有者是 `combat`（開場設、`sessionEnd` 的那一場打完清、goHome 清）；
       其餘模組只讀。`main.js` 的門也讀它決定要不要演開棺（鐵律 7：只有這一份）。 */
  battleSession: null,
  /* 這一場的戰鬥背景覆寫（ver -592（-893 前用詞），Ray：「打完敵人應該會留在原背景，
     不要自動切背景」）。城鎮插入戰＝**你站的那一格**那張圖，蓋過敵人卡的 `bg`。
     ⚠ 存的是**檔名**（含副檔名），由 `modules/town.js` 的 `currentBg()` 給。
     ⚠ 擁有者是 combat（`setBattleBg`，每次交棒明確設一次／設 null），
       `enemy.setEnemy` 只讀 —— 不要讓它殘留到下一場（那會把上一格的背景帶過去）。 */
  battleBg: null,
  /* 這一場鎖住的時段（ver -2951，Ray：「空戰背景強制跟著進入戰鬥前的時間差分」）：飛行交棒**那一刻**飛行畫面的
     `clock.band()`（Dawn/Day/Dusk/night/midnight），整場不變。擁有者 combat（startGame 每場明確設一次，沒帶＝null）；
     enemy 只讀（`enemy.battleBand()`：有鎖讀鎖、沒鎖才問時鐘）。⚠ 時段只在飛行頁算一次（鐵律 7），戰鬥端不准再算。 */
  battleBand: null,
  /* 地下古城的腔室編號（-3423，Ray：「把各腔室都生空戰背景然後接上」）：飛行交棒帶來（最後進過的那一間），每場明確設一次（沒帶＝0）；
     enemy.setSkyBattle 讀它換底圖（tuning.skyBattle.undercity.rooms）。擁有者 combat。 */
  ucRoom: 0,
  /* 連續戰鬥的 EXP／錢記帳（ver -595（-893 前用詞），Ray：「exp 跟錢都用『整場』來結算」）。
     中間幾格不彈結算頁，那幾場的收穫先記在這裡，收段的那一場（Boss）一起入帳。
     ⚠ 擁有者是 inspector（`bankSessionGain`／`clearSessionGain`），
       combat 的 `endSession()` 也會清 —— 半途離場不該把帳留到下一段。 */
  /* 失誤計數（ver -600 的新評價）：擁有者 combat（`enemyAttack` 加、`startGame` 歸零）。
     `penAssault`＝被大絕命中、`penBlock`＝擋下一半、`penDelay`＝延時懲罰；
     點錯格用既有的 `wrongTaps`。 */
  penAssault: 0, penBlock: 0, penDelay: 0,
  /* ⚠⚠ 連續戰鬥的**戰績累計**（ver -601（-893 前用詞），Ray：「戰鬥用時也是要用整場的全部戰鬥
     總和時間，不計算移動，只算戰鬥時間」）：中間幾格的用時與失誤累加在這裡，
     到收段那一場（Boss）**一起評一次**。null＝這一段還沒有累計。
     ⚠ 累的是**原始統計**不是分數：分數要在總和上算一次，
       各場先算完再平均／相加都不是同一件事。
     ⚠ `clearTime` 本來就只累計實打時間（轉場、cut-in、對話都不計），
       城裡走路更不經過戰鬥 —— 所以「不計算移動」是既有行為，不必另外扣。 */
  sessionStats: null,
  /* ══⚠⚠ **這一局裡誰打了幾場**（ver -921，Ray：「最後結算時的好感度給出場數
     最多的那一位全拿，平手的話一人一半」）══ 鑰匙＝搭檔 key、值＝場數（怪的隻數）。
     · **誰寫**：`enemy.setEnemy`（＝「換了一隻怪」的唯一時刻，§0.5 的「場」）。
     · **誰清**：`inspector.clearSessionGain()`（＝結算領完帳的那一刻，與
       `sessionStats` 同生共死）—— 這是「一局」的帳，不是「一場」的（鐵律 9）。
     ⚠ 不可以在 `combat.startGame` 那排歸零裡清：同一局裡每一場都會走那一支，
       清了就只剩最後一隻的帳（同 sessionStats 的理由）。 */
  partnerFights: null,
  /* ══ 這一局裡誰發動過 Install（ver -2177，Ray：「諾有用聖徒化額外 +1、安沒用夢魘化額外 +1、索有共鬥額外 +1」）══
     鑰匙＝搭檔 key、值＝次數。誰寫：`enterSaint`／`enterNightmare`／`enterCoop`（進入模式的唯一管道，鐵律 8）；
     誰清：`inspector.clearSessionGain()`，與 `partnerFights` 同生共死（一局的帳）。 */
  partnerInstalls: null,
  /* ══ 這一局裡每位伙伴**實際扣到敵人的血量**（ver -2890，Ray：「女主好感改成以該女主為伙伴時戰鬥造成的傷害計算」）══
     鑰匙＝搭檔 key、值＝血量（overkill 不算）。誰寫：`combat.enemyDamage` 扣血那一行（唯一的入口，鐵律 8），記在**當時的伙伴**頭上；
     誰清：`inspector.clearSessionGain()`，與 `partnerFights` 同生共死（一局的帳）。 */
  partnerDamage: null,
  sessionLoot: null,     // 連戰中間場記帳的掉落（ver -869，Ray：「戰利品也到結算時給」）；收段結算一起發

  pickedPartner: GAME_CONFIG.storyPartner,   // ver -3133：defaultPartner（蕾妮）隨挑戰撤，開機預設＝本篇搭檔   // 玩家實選搭檔（擁有者 partner；選人畫面經 setPickedPartner 寫入）

  /* 這一次戰敗罰掉了誰的多少戰鬥紀錄（ver -1135，擁有者 combat／讀者 inspector）。
     `{who, name, lost}`；null＝這一次沒有罰到（無夥伴、或她本來就是 0）。
     ⚠ 它是**給結算頁印一列**用的，不是狀態 —— 每次 `lose()` 重設一次。 */
  deathPenalty: null,

  /* ── 3.8 增益（擁有者：combat） ─────────────────────────────── */
  atkBuff: false,
  atkBuffTimer: null,
  lowHpBuff: false,      // 低血量普攻加倍（馬季諾被動「高裝藥彈」）：HP≤門檻即生效、回門檻上解除。
                         //   狀態型（無計時器），跨盤跨怪自然延續；由 partner 經 combat 的 setLowHpBuff 管道寫。

  /* ── 3.9 教學關卡（擁有者：tutorial） ───────────────────────────
   *  tutorialActive：教學進行中（含對話段之間的實戰段；首次出陣才啟動）。
   *  tutorialDialog：對話插入中＝真暫停（走 combat.pauseForDialog / cutinPlaying）。
   *    main.js 退出確認據此放行（暫停中仍可按退出）並讓位（關閉確認框不解除教學暫停）。 */
  tutorialActive: false,
  tutorialDialog: false,
  tutorialRun: false,    // 本場為教學戰（maybeStart 設 true、combat.startGame 歸零）：
                         //   與 tutorialActive 不同——存續到結算，inspector 據此切教學專屬台詞/按鈕
  /* 本場教學是**劇情帶起來的那一場**（諾薇兒帶）：台詞走 tutorial.story 那一份，
     且結算整段跳過（Ray 指定，見 script/TUTORIAL_LINES_NOUVELLE.md 第八節）。
     ⚠ 與 tutorialRun 同壽命（開場歸零、requestReplay({story:true}) 設回）。 */
  tutorialStoryRun: false,
  /* ── 劇情插入戰（ver -375（-893 前用詞）；擁有者：combat）────────────────────
     腳本 `{ battle:'guild_hunter' }` 叫起來的那種**單敵一場**：沒有教學台詞、
     不走連戰序列、打完直接交還劇情（同 tutorialStoryRun 的框架，但沒有教學那一套）。
     ⚠ 為什麼不沿用 `tutorialStoryRun`：那支旗標同時代表「這是教學」——
       攻擊力會被鎖成 2、敵人打不死、結算走教學台詞。借用它就得逐條開洞。
     ⚠ `storyFramed()`（combat 內）＝ tutorialStoryRun || scriptRun：兩者共用的是
       **框**（門開門關、不播櫻花過渡禎、打完交還劇情），那部分才是同一件事。 */
  scriptRun: false,      // 本場是劇情插入戰（存續到結算）
  scriptBattleId: null,  // 是哪一場（查 config.battles）
  /* 剛打完的那一場是哪一場（ver -698（-893 前用詞））。⚠ 與上面那個的差別：`scriptBattleId` 在
     `lose()` 就被清掉了（結算頁要靠它分流），但**戰敗頁按下鈕之後**才輪到啟動層
     決定「回哪裡」—— 那時它已經是 null。所以另存一份，唯一的寫入點在 `lose()`。 */
  lastBattleId: null,
  /* 這一場是不是**劇情戰**（ver -493（-893 前用詞），Ray：「在戰鬥加上一個是否為劇情戰的判定，
     之後就讀那一個」）。由發起端在 startScriptBattle 宣告（飛行的隨機遭遇＝false，
     劇本遭遇／城鎮插入戰＝true），startGame 寫入 —— 開場白要不要播、talkOnce
     打贏要不要記，**一律只讀這一支**，不要再各自從卡或旗標推。 */
  storyBattle: false,
  /* ══ 計時挑戰（ver -396（-893 前用詞），打靶場）══
     戰鬥卡的 `timeAttack` 直接放這裡（`{wrongPenaltySec, se}`；不是那種場次就是 null）。
     ⚠ 它一開就把**整條攻擊路徑**關掉（`enemyAttack` 與 `defense.scheduleAssault` 各自守門），
       所以大絕紅點、蓄力槽、延時懲罰、按錯扣血通通不會演 —— 畫面上只剩「打靶」。
     ⚠ 唯一的懲罰是**時間**：按錯 → 碼表加 `wrongPenaltySec` 秒（見 combat 的 tap）。 */
  timeAttack: null,
  /* 這一場的計時挑戰**有沒有超過標準時間**（ver -396（-893 前用詞））。
     ⚠ 它借用既有的「打輸了」那條分歧路（`onLose`）—— 對腳本而言「超時」與「戰敗」
       是同一件事：接另一支台詞。由 `combat.win()` 判定、`inspector` 交棒時帶出去。 */
  timeOver: false,
  /* 鎖血（ver -463，管理人測試用）：左上「鎖血」鈕切換，開著時玩家不掉血＝打不死。
     ⚠ 只擋 HP 扣除那一行（combat.enemyAttack 唯一入口，鐵律 8）——受擊特效／音／震動／
       combo 歸零照演，測的手感不失真。跨場沿用（測試工具，不隨 startGame 歸零）。 */
  hpLock: false,
  enterClipOverride: null,   // 這一場的出場片（戰鬥卡 enterClip，combat 開場寫、enemy.clipFor 讀；12-08）
  enemyExitDir: null,   // 擊退時往哪邊退場（'L'｜'R'｜'up'，ver -3167）：town 追擊戰開打前依龍要逃的方向寫，enemy.purgeEnemy 讀
  brt: null,             // BRT 相殺對射進行中的帳 { cfg, bank, lost }（擁有者 weapon：開窗設、收窗清；combat 記 bank，12-22）
  brRule: null,          // 這一場的 BR 新規則（config.tuning.brNew；戰鬥卡 brRule:1 才有，combat.startGame 每場明確設一次，12-22）
  noSaint: false,        // 這一場不能聖徒化（讀者：saint / main 的手勢綁定）
  noPartner: false,      // 這一場不能用搭檔技（讀者：partner / weapon 的按鈕）

  /* ── UI 閘門（跨模組共享的演出鎖；擁有者：播演出的模組） ──────────
   *  cutinPlaying：cut-in／結局演出期間鎖住盤面點擊與敵大絕生成。
   *  combat / defense / saint 皆需「讀」此旗標分支；寫入者為當下播演出的模組
   *  （本輪僅 combat 的結算會用到，聖徒化/雙槍 cut-in 下一輪接）。
   *  此為 §3 契約之外、但確為跨模組共享的旗標，統一收進 state 而非散落全域。 */
  cutinPlaying: false,
};

/* ============================================================================
 *  具名 setter（受控寫入）
 *  ---------------------------------------------------------------------------
 *  跨擁有者的寫入、或需要連帶副作用的狀態轉移，一律走這裡，禁止外部直接賦值。
 *  ⚠ 本輪僅立函式簽章與最小狀態轉移，副作用（cut-in、更新血條、結束流程等）
 *    留待對應模組步驟接上。
 * ========================================================================== */

/* partner.js 專用：即死防禦攔截 playerHp。
 * 這是 3.2 playerHp 的唯一跨擁有者寫入例外——致死時保留 1 HP。
 * TODO(partner)：插入即死防禦 cut-in、標記 deathGuardUsed 由 partner 流程處理。 */
/* 敵人時間倍率（≥1）：減速期間＝1/slowMul（0.5 → 2 倍時間＝速度減半），否則 1。唯一計算點。 */
export function enemyTimeK(){
  return (Date.now() < state.enemySlowUntil && state.enemySlowMul>0) ? 1/state.enemySlowMul : 1;
}
export function applyDeathGuard(){
  state.playerHp = 1;
  state.deathGuardUsed = true;
}

/* saint.js 專用：進入聖徒化。saintMode 的寫入唯一入口。
 * 其他模組一律只讀 state.saintMode 來分支，不得寫入。
 * 只切 saintMode；saintUsedThisBattle 為 saint 自有欄位，於 activateSaint（cut-in 前）
 * 自行標記，時序與 reference 一致（發動即鎖一場一次，cut-in 結束才真正 startSaintMode）。 */
export function enterSaint(){
  state.saintMode = true;
  noteInstall();
}

/* saint.js 專用：離開聖徒化（三結局收尾共用）。 */
export function exitSaint(){
  state.saintMode = false;
}

/* saint.js 專用：進入／離開惡夢化。`niMode` 的唯一寫入管道（同 saintMode 的規矩）。 */
export function enterNightmare(){ state.niMode = true; noteInstall(); }
export function exitNightmare(){ state.niMode = false; }
/* saint.js 專用：進入／離開共鬥。`coopMode` 的唯一寫入管道（同 saintMode 的規矩）。 */
export function enterCoop(){ state.coopMode = true; state.coopUses++; noteInstall(); }   // ver -958：評價要算次數
export function exitCoop(){ state.coopMode = false; }
/* saint.js 專用：戰犬圍獵（ver -2336）。⚠ 不佔 Install 槽、不算次數（Ray：「隨時可用…同場也可再用」）。 */
export function enterHunt(){ state.huntMode = true; }
export function exitHunt(){ state.huntMode = false; }

/* saint.js 專用：以 Maximum Burst 擊殺 → 標記本場處決（EXSECUTIŌ）。
 * sawExecution 擁有者為 inspector（3.6，結算讀取加乘）；saint 是唯一使其為真的來源，
 * 比照 addCounter/addPerfect 的「跨擁有者計數例外」，經具名 setter 寫入。 */
export function markExecution(){
  state.sawExecution = true;
}
/* saint.js 專用：以 Maximum Burst 收尾（**沒有擊殺**那一種）→ 標記本場 MB。
   ⚠ 與 `sawExecution` 是**兩件事**：擊殺的那一次走處決（EXSECUTIŌ），
     沒擊殺的才是 MB —— 評價折的秒數不同（ver -675）。
   ⚠ 惡夢化清空殘格（`triggerNiBurst`）也算 MB（Ray：「同 SI 的 MB」）。 */
export function markMaxBurst(){
  state.sawMaxBurst = true;
}

/* ══ 聖徒化／惡夢化期間的「期間總傷」—— MB 追打 20% 的底數（ver -1695）══
   ⚠⚠⚠ **一個量一個計算點（鐵律 7）**：盤面點格與反擊都走這一支，
     由**它**決定該記進哪一條槽 —— 呼叫端不必知道玩家現在在 SI 還是 NI，
     日後多一種「期間也會打出傷害」的來源，只要叫這一支就自動兩邊都對。
   ⚠ 兩條槽是分開的（`saintDamageDealt` / `niDamage`），因為兩種模式不會同時開著；
     合成一條的話收尾那兩支要各自判「這一輪是誰的帳」，那才是兩份真相。
   ⚠ 0 不記：反擊 MISS 也會呼叫 `addCounter(0)`（那是為了記「開火了」）。 */
export function addInstallDamage(dmg){
  if(!(dmg>0)) return;
  if(state.saintMode)   state.saintDamageDealt += dmg;
  else if(state.niMode) state.niDamage += dmg;
}
/* weapon.js 專用：反擊成功時累加反擊計數/傷害（3.6 的跨擁有者計數例外）。
 * inspector 結算時只讀這兩個值。一次反擊事件呼叫一次（+1 次、+dmg 傷害）。
 * ⚠⚠ ver -1695（Ray：「把反擊也算進去，兩邊一起改」）：反擊打出去的傷害
 *   **也計入聖徒化／惡夢化的期間總傷**（MB 追打的底數）。收在這裡而不是三個
 *   vfx 分支各寫一次 —— 這一支本來就是「一次反擊事件記一次帳」的唯一入口
 *   （鐵律 8），三種武器、共鬥飛刀、艦載覆寫全部自動吃到。
 * ⚠ 共鬥（`coopMode`）不在那兩條槽裡，所以飛刀照樣只記反擊帳，不會誤加。 */
export function addCounter(dmg){
  state.counterFired += 1;
  state.counterDamage += dmg;
  addInstallDamage(dmg);
}
/* ══ 完美反擊（紅圈）專用的計數與折秒（ver -721（-893 前用詞））══════════════════════════
   ⚠ 與上面那一支是**兩件事**：`counterFired`／`counterDamage` 算的是「反擊開火了」
     （-706 之後黃橘圈也會開火，那是對的 —— 傷害本來就要記帳）；
     這一支算的是「**完美**反擊」，只有紅圈。評價折秒讀這一支。
   ⚠ 秒數由**武器卡**決定（`counterSec`），所以船艦戰自動一致 ——
     那一場的數值本來就跟著玩家身上的裝備走，只有視聽效果被換掉（ver -504）。 */
export function addPerfectCounter(sec){
  state.perfectCounters += 1;
  state.counterSec += (sec||0);
}

/* defense.js 專用：完美防禦成功時累加完美次數（3.6 的跨擁有者計數例外）。
 * perfectCount 擁有者為 inspector；由 defense 判定 Perfect 時 +1、inspector 結算時讀。 */
export function addPerfect(){
  state.perfectCount += 1;
}

/* 搭檔選人畫面專用：切換實選搭檔（pickedPartner 唯一寫入管道）。
 * partner.currentPartner() 讀此值決定能力歸屬——換人即技能切換。 */
/* ══⚠⚠ **`null` ＝ 這一場身邊沒有人**（ver -1127，Ray：「北泊墓地戰的第一戰是處於
   無夥伴的狀態」）══ `state.pickedPartner` 是「誰在你旁邊」的**唯一真相**
   （十幾處直接讀 `GAME_CONFIG.partners[state.pickedPartner]`，鐵律 7）——
   所以「沒有人」就用 null 表達，不要另立一支「其實有人但當作沒有」的旗。
   ⚠ **只有明寫 null 才清**：其餘查不到的鍵照舊忽略（那是打錯字，不是「沒有人」）。
   ⚠ 誰把它放回去：下一場戰鬥的 `combat.startGame`（劇情戰問 `storyPartnerKey()`、
     其餘退回上一位）與整備頁開啟時（`gear.js`）—— 鐵律 9。 */
export function setPickedPartner(key){
  if(key===null){ state.pickedPartner = null; return; }
  if(GAME_CONFIG.partners[key]) state.pickedPartner = key;
}
/* 這一局又多打了一場：記在**當時出場的那一位**頭上（ver -921）。
   ⚠ 呼叫點只有 `enemy.setEnemy` 一處（鐵律 8）：那是「場」的唯一邊界。 */
/* 這一局有人發動了 Install：記在**當時出場的那一位**頭上（ver -2177）。只由上面三支 enter* 呼叫。 */
function noteInstall(){
  const key=state.pickedPartner; if(!key) return;
  if(!state.partnerInstalls) state.partnerInstalls = {};
  state.partnerInstalls[key] = (state.partnerInstalls[key]|0) + 1;
}
export function addPartnerDamage(n){
  const key=state.pickedPartner; if(!key || !(n>0)) return;
  if(!state.partnerDamage) state.partnerDamage = {};
  state.partnerDamage[key] = (state.partnerDamage[key]||0) + n;
}
export function addPartnerFight(key){
  if(!key) return;
  if(!state.partnerFights) state.partnerFights = {};
  state.partnerFights[key] = (state.partnerFights[key]|0) + 1;
}

/* enemy.js 專用：載入敵人時，初始化敵方血量（3.2 combat-owned 的載入時寫入）。
 * 戰鬥中對敵血的持續變動仍由 combat 的 enemyDamage 負責；此處僅是換怪時的基準設定，
 * 集中成具名 setter 以符合「跨擁有者寫入走 setter」的契約（見 CLAUDE.md 3.2 / 3.3 註）。 */
export function initEnemyHp(hp){
  state.enemyMax = hp;
  state.enemyHp = hp;
}

/* ══ 現在是「本篇」還是「試玩版」？（ver -378）══
   本篇＝劇情插入戰／劇情帶起來的教學（城鎮那條線）；其餘（首頁出陣、首頁教學）＝試玩版。
   ⚠ 武器數值分兩套（`config.weapons[].story`），**只有這一支**決定要用哪一套 ——
     不要在各模組各判斷一次（鐵律 8）。 */
/* 現在這位搭檔的變身是哪一種（分流同 saint.activateSaint：安雅＝夢魘化、索菈娜＝共鬥、其餘＝聖徒化） */
export function installSlot(){ const k=state.pickedPartner; return storyMode() ? (k==='anya' ? 'ni' : k==='sorana' ? 'coop' : 'si') : 'si'; }
export function storyMode(){ return !!(state.scriptRun || state.tutorialStoryRun); }
