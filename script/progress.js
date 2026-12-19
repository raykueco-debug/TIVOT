/* ══════════════════════════════════════════════════════════════════════
   progress.js — 劇情層進度狀態（跨頁共用的單一真相）
   ──────────────────────────────────────────────────────────────────────
   stage / flags / 好感 / 玩家名。**主遊戲與 flight 頁讀寫同一組 localStorage
   鑰匙**，不會兩邊各有一份而走鐘（作法沿用 flight/index.html 的既有慣例）。

   ⚠ 資料流（TIVOT_SCRIPT_ARCHITECTURE §0.2）：**主線寫，其餘讀**。
     只有 mainScript 的 scene 有權 setStage / setFlags；閒聊、支線、旅店互動
     一律只讀。這裡不強制，但寫入點請保持在 story.js 的 scene 收尾。
   ⚠ flight/index.html 目前有自己的一份讀取程式（STAGE_KEY / AFFECTION_KEY），
     **鑰匙字串與本檔相同故不會走鐘**；哪天要收斂成單一實作，改 flight 那邊
     來 import 本檔即可。
   ══════════════════════════════════════════════════════════════════════ */

import { i18nT } from '../i18n/scriptTr.js';   // 介面字譯文（ver -1909；中文時原樣回傳）
import { GAME_CONFIG } from '../config.js';   // 只為了拿教學的 storageKey（不要抄第二份字串）
import { BUILD } from '../build.js';
import { isDemoBuild } from './demo_mode.js';   // 試玩判定本體（ver -3113）   // 建置設定：試玩版（ver -3073）
/* ⚠ 「一輪遊戲」包含道具與時鐘，所以存讀檔要一起帶（見 runSnapshot）。
   兩支都是 `script/` 的同層資料模組，沒有循環相依。 */
import * as inv from './inventory.js';
import * as shopStock from './shopstock.js';   // 店鋪存貨（ver -405）
import * as clock from './clock.js';

const K = {
  stage:     'tivot_stage_v1',
  flags:     'tivot_flags_v1',
  affection: 'tivot_affection_v1',
  /* 好感的**棘輪地板**（ver -358）：每個角色「曾經達到的 tier 的下限」。
     ⚠ 另開一支鑰匙而不是塞進 affection：`tivot_affection_v1` 的形狀
       （`{renna:10,…}` 純數字）是 flight/index.html 也在讀的，不能動。 */
  affFloor:  'tivot_aff_floor_v1',
  name:      'tivot_player_name_v1',
  /* 暱稱（ver -395）：蕾娜之後會用暱稱叫他。⚠ 另開一支鑰匙而不是塞進 name ——
     兩個是分開輸入、分開顯示的（`{P}` 名字／`{N}` 暱稱）。 */
  nick:      'tivot_player_nick_v1',
  /* ══ 本篇的持久 HP（ver -481（-893 前用詞），Ray：「hp除非回旅店睡覺或者用道具補血，
     否則會延續上一場」）══ 沒有這把鑰匙＝滿血（開局／睡醒）。
     ⚠ 只有**本篇**（storyFramed 的場次）讀寫；挑戰（試玩版）每場照舊滿血。 */
  hp:        'tivot_php_v1',
  /* 上一次睡覺的旅店（ver -481：「連敗三場被送到上一次睡覺的旅店」）。 */
  innLast:   'tivot_inn_last_v1',
  /* 飛行遭遇的連敗數（ver -481（-893 前用詞））：贏一場歸零、第三敗送回旅店並歸零。 */
  flightLoss:'tivot_flight_losses_v1',
  /* 蕾娜的 S 計數（ver -557）：她不是搭檔，每拿四次 S 好感 +1（docs 的 +0.25 整數化）。 */
  rennaS:    'tivot_renna_s_v1',
  /* 實體遊玩時間（ver -564，Ray：「在測跑中計時，玩家的實體遊玩時間」）：
     一輪內累計的**真實秒數**（分頁看得見且不在首頁才走，main.js 的計時器累加）。
     鐵律 9：newRun 插 0，只有 addPlaySeconds 能動。 */
  playtime:  'tivot_playtime_v1',
  /* 主武器兩支槍的掛件（ver -699）：`{alpha:'<道具id>', beta:'…'}`。
     ⚠⚠ **這是「一輪內」的東西**（§6.9）：護符是**道具**，而道具一輪一清 ——
       所以 `newRun()` 要清、`runSnapshot/runRestore` 要帶（同一張清單的兩面）。
       它與 `script/loadout.js` 的副武器編成**不同類**：那個是玩家的操作偏好
       （跨輪不清），這個掛的是身上真的有的東西。 */
  charms:    'tivot_charms_v1',
  /* 主武器的強化等級（ver -700）：舊的線性 Lv1~9，-707 已由九顆星取代，
     這把鑰匙只剩**遷移來源**（見 gunStars）。 */
  gunLv:     'tivot_gunlv_v1',
  /* 主武器的九階強化（ver -707）：`{星id: 已升幾次}`。一輪內（同掛件）。 */
  gunStars:  'tivot_gunstars_v1',
  /* ══ 女主的九級（ver -970）══ `{搭檔key: 累計 EXP}`。**一輪內**（同九星／掛件）。
     ⚠ **只存 EXP，不存等級**：等級由累計值查 `config.girls.expTo` 推出來
       （鐵律 7 —— 存了就是第二個真相，兩者一定會走鐘）。 */
  girlExp:   'tivot_girlexp_v1',
  /* ══ 女主**已點亮的星**（ver -1132，Ray：「女主的星要用戰鬥紀錄點亮」）══
     `{搭檔key: {星序(1起): 1}}`。**一輪內**（同 EXP／九星／掛件）。
     ⚠ 與等級是**兩件事**：等級（由 EXP 推）只決定「能不能點」，
       真的亮不亮看這裡（`girlBonus` 只加這裡有的）。
     ⚠ 鑰匙不存在 ＝ **舊存檔**，見 `girlStarsAll()` 的一次性遷移。 */
  girlStars: 'tivot_girlstars_v1',
  /* ══ 女主的 **NIEM 等級**（ver -1186，Ray 交稿）══
     `{搭檔key: 用掉幾份}`。等級＝1＋這個數字（出廠就是 LV.1）。
     ⚠⚠ 與九星（`girlStars`）是**兩套**：那是戰鬥裡的能力（戰鬥紀錄點亮），
       這是**飛行地圖**上的能力（NIEM 提升）。見 `config.girls.niem`。
     ⚠ **一輪內**（同 EXP／九星／掛件）：`newRun` 要清、快照要帶。
     ⚠ 飛行頁是另一個 document，**直接讀這把鑰匙**（§6.10 的跨頁慣例）。 */
  girlNiem:  'tivot_girlniem_v1',
  /* ══ 戰績統計（ver -1023，Ray：「統計總局數、總擊場數、各女角的局數、平均得分」）══
     `{ sessions, kills, byGirl:{ <who>:{ n, score } } }`
       · `sessions` ＝**總局數**（一次結算算一局，§0.5 的「局」）
       · `kills`    ＝**總擊場數**（打倒幾隻怪，§0.5 的「場」）
       · `byGirl[x].n`／`.score` ＝那一位出過場的局數、與那幾局的**原始分**總和
     ⚠⚠ **存原始分，不存鏡射過的**：索菈娜「反著算」是**顯示**的事
       （名單在 `rating.exp.invertFor`，鏡射只有一個計算點，鐵律 7）——
       存進去就再也分不出「這是原始分還是已經翻過的」。
     ⚠⚠ **這是「一輪內」的東西**（§6.9）：`newRun()` 要清、`runSnapshot/runRestore`
       要帶 —— 同一張清單的兩面。Ray：「這些都要跟存檔」。 */
  stats:     'tivot_stats_v1',
  /* ══⚠⚠⚠ **追兵的狀態**（ver -1577；規格 ver -1576，資料在 `TOWNS[].chase`）══
     `{ town, node, stun, steps, fights, hits }` —— 追逐中那一隻站在哪、還停幾回合、
     這一趟走了幾格／打了幾場／被追上過幾次。
     ⚠⚠ **一輪內**（§6.9）：`newRun()` 要清、`runSnapshot/runRestore` 要帶 ——
       同一張清單的兩面。**它非帶不可**：古墓的安全點就是存檔點（`rest:true` →
       `autoSave`），不帶的話玩家在安全點存一次再讀回來，追兵就消失了 ——
       「安全點不重置追兵位置」（Ray 明講）當場作廢，而且畫面上沒有任何錯誤訊息。
     ⚠⚠ **`town` 那一格是身分證**：追兵屬於那一張圖，換圖就不算數
       —— 少了它，古墓的追兵會跟著玩家飛到別的地圖上（而 `node` 在那張圖裡
       多半查無此格 ⇒ 靜靜壞掉，不會報錯）。
     ⚠ 這與貝利薩爾那條龍**不同類**：龍那一段從頭到尾沒有存檔點，所以它刻意
       只活在記憶體裡（`modules/town.js` 的 `dragonNode`，`open()` 歸零）。 */
  chase:     'tivot_chase_v1',
  /* ══ 事件日期（ver -2111／-2112，Ray：「O月X日要實際跟遊戲時間掛勾」「不是記進城，記事件」）══
     `{事件名: 開局起算的分鐘數}`。**一輪內**。鐵律 9：誰插＝那個事件第一次發生（`markEventDate`，已經有就不動）；
     誰拔＝沒有人（只有 newRun 清）。沒有那一格＝還沒發生（或跳章跳過了），查詢端自己給退路（`eventDateText`）。
     現在的事件（三個插的地方）：
       np_natalia    北方泊地娜塔莉戰打完（script/town.js 那一拍的 `eventDate`）
       valse_serpent 瓦爾士羽蛇強制戰打贏（flight/index.html 的 afterBattleReturn —— 那一頁 import 不到這裡，
                     **自己寫同一把鑰匙**，規則照抄：第一次才記、試飛不記；改一邊要改另一邊）
       muyak         第一次進木雅克神殿（TOWNS.shinier_ruins 的 `eventDate`，town.open 記） */
  eventDate: 'tivot_eventdate_v1',
  /* 副武器的改裝等級（ver -714）：`{武器id: 階}`，0~卡上的 `maxMod`。一輪內。 */
  wmod:      'tivot_wmod_v1',
  /* ══ 吃過的料理（ver -953，Ray：「HP 上限＋40 是一輪內」）══ 陣列，元素＝
     `config.cooking.dishes` 的鑰匙。**每一道的加成只算一次** —— 存的是「吃過哪幾道」
     不是「吃過幾次」，不然帶食材反覆煮同一道就能無限刷上限。
     ⚠ 一輪內（同掛件／九星／改裝）：`newRun()` 清、`snapshot/restore` 帶。
     ⚠ 鐵律 9：誰插＝`addCooked`（煮出來那一刻）；誰拔＝只有 newRun／restore。 */
  dishes:    'tivot_dishes_v1',
  /* 杰羅的賭博式改造（ver -866，Ray 的 E 規格）：`{武器id: 加成小數}`（0.15~0.50，
     成功一次就定住）。一輪內（同 wmod）。 */
  jmod:      'tivot_jeromod_v1',
};

/* ⚠ 測試期間預設 3（Ray 指定，與 flight/index.html 的 STAGE_DEFAULT 一致）。
   改這個值會連帶改變閒聊聽得到哪些內容 —— 兩邊要一起改。 */
export const STAGE_DEFAULT = 7;   // ver -742（Ray：「試飛改 stage7」）：S5＝北泊出航已定案，測試預設再推開（flight 那份同值）
/* ver -560（Ray：「預設是全 0，進帝都後諾才 5」）：預設全 0；諾薇兒的 5 是
   **進帝都那一刻**的一次性初始化（modules/town.js 的 open，旗標擋重複）。
   ⚠ flight/index.html 的 AFFECTION_DEFAULT 是同一個數字的複本（非 module 頁），
     改一邊要改另一邊（鐵律 7 的但書，兩邊註解互指）。 */
export const AFFECTION_DEFAULT = 0;
/* ⚠⚠ 預設名（ver -477，Ray 定案）：**托爾斯坦／托爾**（-395 曾是凱勞諾斯／凱）。
   ⚠ 故事文本**一律用暱稱 `{N}`**，除非 Ray 的稿特別標註使用全名（ver -477 同批指定）。
   西文的檔名/id（素材、插圖）與玩家自己輸入的名字**脫鉤** ——
   不要拿玩家輸入的字去拼路徑。 */
export const PLAYER_DEFAULT = i18nT('托爾斯坦');
export const NICK_DEFAULT   = i18nT('托爾');
/* ⚠⚠ **取名之前一律叫 `HUND`**（ver -398，Ray 指定）—— 那是蕾娜在還不知道他名字時
   對他的稱呼（德語「犬」）。所以「還沒取名」與「取了名」是**兩個不同的顯示**，
   不是「預設值」：預設值（托爾斯坦／托爾）是**輸入框裡的預填**，玩家按確定才成立。
   ⚠ `{P}` 與 `{N}` 在取名之前都代換成 HUND —— 台詞裡不必為此寫兩套。 */
export const NAME_BEFORE = 'HUND';
export const CHARS = ['renna','nouvelle','sorana','anya'];

const rd = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
const wr = (k,v) => { try{ localStorage.setItem(k,String(v)); }catch(e){} };

/* ── stage ── */
/* ⚠ **stage 0 是合法章節**（ver -556 修，Ray：「開始故事是從 stage0 開始」）——
   主線開場（拿到船之前）就是 stage 0。舊寫法 setStage 夾下限 1、getStage 只認 v>0，
   0 根本存不進去 → 「開始故事」會吃到 STAGE_DEFAULT(3)。
   ⚠ `STAGE_DEFAULT` ＝**鑰匙不存在**（試玩版／沒跑主線）時的測試預設（現行 7）。
   ⚠⚠⚠ **`flight/index.html` 有自己的一份，而且它漏了這個修正六百版**（ver -1362 才補）：
     那一份的 `hasStageKey`／`gameStage` 一直是 `v>0`、`setGameStage` 是 `Math.max(1,…)`
     ⇒ 整個 stage 0 被判成「沒跑主線」→ 索敵／探索／加速在 S0 全開。
   ⚠⚠⚠ **這一行原本寫的是**「它的預設也是 3 —— stage 0 時本來就沒有船、進不了飛行頁，
     **不受影響**」。**兩句都假**：預設早就不是 3，而「進不了飛行頁」被首頁的「試飛」
     推翻了。那句話就是另一份沒被修的原因 —— **它不是沒幫上忙，它是主動說服人不要修。**
   ⇒ 所以這裡**不寫「另一邊不必改」**，只寫事實：**兩份都要是 `v>=0`／`Math.max(0,…)`**。
     真的要保證，就去加一支會執行的檢查（鐵律 7 的但書，ver -1362 入憲）。 */
export function getStage(){
  const v = parseInt(rd(K.stage),10);
  return (isFinite(v) && v>=0) ? v : STAGE_DEFAULT;
}
export function setStage(n){ n=Math.max(0, n|0); wr(K.stage, n); return n; }
/* ══ 旗標 → 章節下限（ver -1862，Ray：「我是在打完 S14 後的存檔，接不上 S15」）══
   章節是在**演到那一拍**才升的（例：救回蘿法那一幕第一拍 `stage:15`，ver -1850 才加）。
   在那之前就演過那一幕的存檔，那一拍永遠不會再演 ⇒ 章節號卡在舊值，後面的東西接不上。
   ⇒ 讀檔與進城各補一次：那支旗插著、章節卻還沒到，就升上去（**只升不降**，鐵律 9 的守門看值）。
   ⚠ 日後在已演過的段落補 `stage:` 時，順手在這裡加一列（同 memory：新劇情的鑰匙要舊存檔拿得到）。 */
export const STAGE_BY_FLAG = [
  { flag:'ss_raid_home', stage:15 },   // 救回蘿法（ver -1850）
];
export function stageFloorFromFlags(){
  let st=getStage();
  for(const r of STAGE_BY_FLAG) if(hasFlag(r.flag) && st < r.stage){ setStage(r.stage); st=r.stage; }
  return st;
}

/* ── flags：一次性旗標集合（scene 播完寫入，存檔要帶）── */
export function getFlags(){
  try{ const j=JSON.parse(rd(K.flags)||'[]'); return Array.isArray(j)? j : []; }catch(e){ return []; }
}
export function setFlags(list){ wr(K.flags, JSON.stringify([...new Set(list||[])])); }
export function addFlags(list){
  if(!list || !list.length) return getFlags();
  const s=new Set(getFlags()); for(const f of list) s.add(f);
  const out=[...s]; setFlags(out); return out;
}
export function hasFlag(f){ return getFlags().indexOf(f)>=0; }
/* ══ 試玩版（ver -3073）══ 唯一的判定（鐵律 7／8）：建置設定 `build.js` 的 `demo`（dist/demo 打包時是 true），
   開發機可用網址 `?demo=1` 臨時切成試玩版測試（不寫任何存檔，關掉分頁就回來）。
   誰在讀：main（首頁入口、`window.__tivotDemo` 給飛行頁）、story（試玩終點的收尾）。 */
let _demo=null;
export function isDemo(){
  if(_demo==null) _demo=isDemoBuild();   // 本體在 demo_mode.js（ver -3113：i18n.js 也要問，它 import 不到這裡）
  return _demo;
}
/* 管理人／診斷入口准不准開（ver -3092，Ray：「網頁版不要有管理人手勢」）：試玩版一律不准。
   ⚠ 唯一的判定（鐵律 8）：首頁畫圓＋橫劃（main 的 toggleAdmin）、開機還原簽名、團徽連點 5 下與 ?debug（debugHud）、
     選單的管理人開關（settings.isAdminDevice）都問這一支；飛行頁（非 module）讀父頁的 `__tivotDemo` 走同一個答案。 */
export function adminAllowed(){ return !isDemo(); }
/* 約會開放了沒（ver -3005，Ray：「把到測試版結束為止的約會鈕都拿掉」）：試玩版終點（config.demo.endFlag）之前一律不開。
   ⚠ 唯一的判定（鐵律 8）：旅店的伙伴門（inn.refresh）與城鎮的 dateOpen 都問這一支。沒設終點＝一直開。
   ⚠ 章節 ≥ `demo.chapterStage` 也算過了終點：舊存檔（終點旗是 -3005 才有的）與章節跳關（不經過 lake_deck）都靠這一條。 */
export function datesUnlocked(){
  const D=(GAME_CONFIG.demo)||{}; if(!D.endFlag || hasFlag(D.endFlag)) return true;
  return D.chapterStage!=null && getStage() >= D.chapterStage;
}
/* 現在的任務提示（ver -2886）：資料與判定在 `script/quests.classic.js`（經典腳本，飛行頁也載同一份），這裡只是主程式的門面。 */
export function currentQuest(){
  const Q = (typeof window!=='undefined') && window.TIVOT_QUESTS;
  try{ return Q ? Q.current(hasFlag, getStage()) : null; }catch(_){ return null; }
}
/* ══ 本篇的持久 HP（ver -481）══ null＝滿血（鑰匙不存在）。
   讀寫點：combat.startGame（讀）、combat.storyBattleEnd（勝場寫回殘量）、
   inn.sleepHere（睡覺 clear＝滿血）、日後的補血道具（用時 setHp）。 */
/* ══ 戰鬥外使用回復道具（ver -497，Ray：「整備頁可以使用回復道具」）══
   **唯一的實作**（鐵律 8）：整備頁、日後任何戰鬥外的使用入口都走這一支。
   住在這裡是因為它動的是持久 HP（本檔擁有），而 progress → inventory 的依賴
   方向本來就通（反過來會循環）。
   回傳：{healed, hp, max}＝用掉了；{full:true}＝滿血不消耗；null＝這個道具不能用。 */
export function useHealItem(id){
  const d=inv.defOf(id), u=d && d.use;
  if(!u || u.hp==null || inv.count(id)<=0) return null;
  const max=playerMaxHp();   // ⚠ 上限的計算點只有那一支（ver -953：料理會把它墊高）
  const g=getHp();
  const cur=(g!=null) ? Math.min(g, max) : max;
  if(cur>=max) return { full:true, hp:cur, max };
  const hp=Math.min(max, cur+u.hp);
  setHp(hp); inv.remove(id,1);
  return { healed:hp-cur, hp, max };
}
export function getHp(){
  const v = parseInt(rd(K.hp), 10);
  return isFinite(v) && v>0 ? v : null;
}
export function setHp(v){ wr(K.hp, String(Math.max(1, Math.round(v)))); }
export function clearHp(){ try{ localStorage.removeItem(K.hp); }catch(e){} }

/* ══ 上一次睡覺的旅店（ver -481）══ 睡覺那一刻記；連敗三場送回這裡。 */
export function setLastInn(town, node){ wr(K.innLast, JSON.stringify({ town, node })); }
export function getLastInn(){
  try{ const j=JSON.parse(rd(K.innLast)||'null');
       return (j && j.town && j.node) ? j : null; }catch(e){ return null; }
}

/* ══ 連敗數（ver -481（-893 前用詞） 建、**ver -697 擴大成全域**）══════════════════════════
   Ray 的戰鬥分級：「遭遇戰防卡死就是死三次後送旅店」——
   所以它算的是**遭遇戰**的連敗（飛行的、城鎮那一格一格的），不分在哪張地圖。
   ⚠ **劇情戰不計數**：它的防卡死是「回檔點必須落在主角仍然可以自由行動的地方」
     （Ray 指定），不是三次送旅店。
   ⚠ 誰歸零：任何一場打贏（main 的 storyReturn 入口）、睡覺。誰累加：只有遭遇戰敗北。
   ⚠ 鑰匙沿用 `flightLoss` —— 舊存檔照樣讀得到，改鑰匙只會把在途的連敗數洗掉。 */
export function lossStreak(){ const v=parseInt(rd(K.flightLoss),10); return isFinite(v)?v:0; }
export function setLossStreak(n){
  if(n>0) wr(K.flightLoss, String(n));
  else { try{ localStorage.removeItem(K.flightLoss); }catch(e){} }
}
/* 舊名（ver -481~-696 的呼叫點）—— 同一個量，不要在別處再算一次（鐵律 7）。 */
export const flightLossCount = lossStreak;
export const setFlightLossCount = setLossStreak;

/* ══ 主武器的掛件（ver -699）══════════════════════════════════════════════
   `barrel` ＝ `config.mainGun.barrels[].id`（alpha／beta）。
   ⚠ 讀取一律經過這裡（鐵律 7）：`combat` 算傷害、`gear` 畫槽、存讀檔都問它。
   ⚠ **掛了之後被賣掉的護符**：`charmOf` 不查持有 —— 查持有是 `inventory` 的事，
     而掛件槽本來就該顯示「掛著什麼」。要擋「賣掉還在生效」就在賣的那一端卸下。 */
export function charms(){
  try{ const j=JSON.parse(rd(K.charms)||'null'); return (j&&typeof j==='object') ? j : {}; }
  catch(e){ return {}; }
}
export function charmOf(barrel){ return charms()[barrel] || null; }
/* ⚠⚠ **同一張護符不能同時掛兩支槍**（ver -700）：身上只有一個就只掛得了一支 ——
   裝到另一支等於**移過去**（原本那一支自動空出來）。持有兩個以上才各掛一個。
   ⚠ 收在這一支（鐵律 8）：日後有別的地方會裝護符（劇情給、遺蹟開到就自動裝上），
     那條路不必記得再判一次。
   ⚠ `id` 傳 null／空 ＝ **卸下**。 */
export function setCharm(barrel, id){
  const c=charms();
  if(id){
    const have=inv.count(id);
    for(const k in c) if(k!==barrel && c[k]===id){
      /* 這張已經掛在別支上：夠用就各掛一個，不夠就把它移過來。 */
      if(have<2) delete c[k];
      break;
    }
    c[barrel]=id;
  }else delete c[barrel];
  wr(K.charms, JSON.stringify(c));
  return c;
}

/* ══⚠⚠ 主武器的九階強化（ver -707，Ray 交卡：水瓶座九顆星）══════════════════
   `{星id: 已升幾次}`。非線性 —— 玩家自由選要升哪一顆，沒有先後。
   ⚠⚠ **累計加成只有 `bonus` 一個查詢點**（鐵律 7）：九個效果散在
     combat／weapon／defense／saint／inspector，各自去翻 `gunStars` 的話，
     哪天改欄位名就會有一半沒跟上。
   ⚠ 舊存檔（線性 Lv1~9）**遷移成「吞噬者」的次數**：那時的效果就是 +5% 普攻
     （`tuning.gunTune`），語意完全對得上；Lv1 是出廠所以 (lv−1) 次。
     遷移之後把舊鑰匙留著不動 —— 它已經沒有人讀，刪不刪都一樣，留著可回溯。 */
function starDefs(){ return (GAME_CONFIG.gunStars||[]); }
export function gunStars(){
  try{ const j=JSON.parse(rd(K.gunStars)||'null'); if(j && typeof j==='object') return j; }catch(e){}
  /* 一次性遷移：這一輪還沒有這把鑰匙 → 由舊的線性等級換算並寫回。 */
  const lv=parseInt(rd(K.gunLv),10);
  const base=((GAME_CONFIG.tuning||{}).gunTune||{}).base || 1;
  const n=(isFinite(lv) && lv>base) ? (lv-base) : 0;
  const out=n>0 ? { albali:n } : {};
  wr(K.gunStars, JSON.stringify(out));
  return out;
}
export function starCount(id){ return (gunStars()[id]|0); }
export function hasStar(id){ return starCount(id)>0; }
export function addStar(id, n){
  const def=starDefs().find(d=>d.id===id); if(!def) return null;
  const cur=gunStars();
  const have=cur[id]|0;
  if(have>0 && !def.repeat) return cur;          // 單次的星升過就不再升
  cur[id]=have+(n==null?1:n);
  wr(K.gunStars, JSON.stringify(cur));
  return cur;
}
/* ⚠⚠ **直接設定次數：管理人模式限定的梯子**（ver -714，Ray：「管理人模式下可以
   自由點亮，熄滅槍的九星」）。正規的路只有兩條 —— 槍店的素材強化與腳本的
   `gunStar:`（都走 `addStar`）；這一支是給 `body.testmode` 的整備頁用的，
   同章節跳關那種開發工具（鐵律 9 的例外要明寫，不要讓它看起來像正規入口）。 */
export function setStarCount(id, n){
  const def=starDefs().find(d=>d.id===id); if(!def) return null;
  const cur=gunStars();
  const v=Math.max(0, n|0);
  if(v>0) cur[id]=v; else delete cur[id];
  wr(K.gunStars, JSON.stringify(cur));
  return cur;
}

/* ══⚠⚠⚠ 女主的九級（ver -970，Ray 交辦）══════════════════════════════════
   > 「像嘉尼米德那樣分九級，但是**純吃 exp**」「你先放 lv1~lv9，星名跟對應技能
   >   我會分角色給你」「蕾娜沒有」

   ⚠⚠ **與九星刻意不共用**（它們不是同一個量）：九星是非線性、吃素材、`{id:次數}`；
     這一套是線性 Lv1→Lv9、純吃 EXP、一位一個累計數字。
   ⚠⚠ **只存 EXP，等級是算出來的**（鐵律 7）：`girlLevel()` 拿累計值去查
     `config.girls.expTo` 的門檻 —— 存「等級」就是第二個真相，改了陡度就走鐘。
   ⚠ 名單問 `config.girls.who`（＝三位戰鬥搭檔），不要在這裡抄一份。
   ══════════════════════════════════════════════════════════════════════════ */
function girlCfg(){ return (GAME_CONFIG.girls||{}); }
function girlKeys(){ return girlCfg().who || []; }
export function isGirl(who){ return girlKeys().indexOf(who)>=0; }
/* 累計 EXP 表（`{key: exp}`）。⚠ 沒有鑰匙＝這一輪還沒有人拿過 EXP，回空物件。 */
export function girlExpAll(){
  try{ const j=JSON.parse(rd(K.girlExp)||'null'); if(j && typeof j==='object') return j; }catch(e){}
  return {};
}
export function girlExp(who){ return (girlExpAll()[who]|0); }
/* 累計 EXP → 等級（1~9）。⚠ 門檻是**累計值的下限**（同 `rating.tiers` 的讀法）：
   由高往低找第一個過得了的。查不到表（還沒填）就一律 Lv1 —— 不要回 0，
   「等級 0」在這個系統裡沒有意義，而且會讓顯示端跑出「Lv0」。 */
export function girlLevel(who){
  const tab = girlCfg().expTo || [0];
  const e = girlExp(who);
  for(let i=tab.length-1; i>=0; i--){ if(e >= tab[i]) return i+1; }
  return 1;
}
export function girlMaxLv(){ return (girlCfg().expTo || [0]).length; }
/* 她有幾顆星（九顆）。⚠ ver -1776 起等級上限（20）≠ 星數（9），畫面上「★幾/幾」要問這一支。 */
export function girlStarCount(who){ return (((girlCfg().levels||{})[who])||[]).length; }
/* ══ 距離下一級還差多少／這一級的區間 ══ 滿級 `to` 回 null。
   ⚠⚠ ver -1022：拆成**吃「累計 EXP」的純函式**（`girlProgressOf`）＋ 讀現況的
   包裝（`girlProgress`）—— 結算頁的 EXP 進度條要畫「這一局之前」與「之後」兩個
   位置，那個「之前」是算出來的，不是現在存檔裡的值。
   ⇒ 等級的門檻表因此仍然**只有這一支在查**（鐵律 7）：呼叫端不要自己拿 `expTo` 比。 */
export function girlProgressOf(exp){
  const tab = girlCfg().expTo || [0];
  const e = Math.max(0, +exp||0);
  let lv = 1; for(let i=tab.length-1; i>=0; i--){ if(e >= tab[i]){ lv = i+1; break; } }
  if(lv >= tab.length) return { lv, exp:e, from:tab[lv-1], to:null, need:0, ratio:1 };
  const from = tab[lv-1], to = tab[lv];
  return { lv, exp:e, from, to, need:Math.max(0, to-e),
           ratio: (to>from) ? Math.min(1, Math.max(0, (e-from)/(to-from))) : 1 };
}
export function girlProgress(who){ return girlProgressOf(girlExp(who)); }
/* 加 EXP。回傳 `{who, gain, exp, from, to}`（`from`／`to` ＝等級，用來報升級）；
   不是這套系統裡的人就回 null。
   ⚠ **只有 `inspector` 的結算會叫它**（正規入口只有一個，鐵律 8）——
     日後要在別的地方給 EXP（劇情獎勵那種），照 `gunStar:` 的作法走腳本那一拍。 */
export function addGirlExp(who, n){
  if(!isGirl(who)) return null;
  const gain = Math.max(0, Math.round(+n||0));
  if(!gain) return null;
  const all = girlExpAll();
  const before = girlLevel(who);
  all[who] = (all[who]|0) + gain;
  wr(K.girlExp, JSON.stringify(all));
  const after = girlLevel(who);
  /* ══⚠⚠⚠ **升一級 ＝ 入袋一份《她的戰鬥紀錄》**（ver -1132，Ray 交辦）══
     發放**只有這一處**（鐵律 8）：任何加戰鬥紀錄的路徑都經過這一支，
     所以「升級就給」不必在每個呼叫端記得寫。
     ⚠ 一次升好幾級（跳關／大量點數）就給好幾份 —— 乘的是**級數差**。
     ⚠ 份數在資料上（`girls.recordPerLevel`，鐵律 1）。
     ⚠ 回傳多一格 `records`：結算頁要印「入手 ×N」（畫面端不要自己再算一次）。 */
  /* ⚠⚠ ver -1776：改成「**補到應得的份數**」—— 應得＝(等級−1)×每級份數；已有＝手上＋已經點亮的星花掉的。
     正常情況與舊寫法（級數差×份數）一模一樣；差別在**門檻表改過之後**（-1776 由九級改二十級）：
     舊存檔的等級一下子跳上去，舊寫法一份都不補，這裡會在下一次結算把差的補齊。 */
  const owed = (after-1) * ((girlCfg().recordPerLevel|0) || 0);
  let spent = 0; { const lit=girlStarsAll()[who]||{}, fr=girlCfg().freeStars||[]; for(const k in lit) if(lit[k] && !fr.includes(+k)) spent += girlStarCost(+k); }
  let records = Math.max(0, owed - girlRecords(who) - spent);
  if(records) inv.add(recordIdOf(who), records);
  return { who, gain, exp:all[who], from:before, to:after, records };
}
/* 《她的戰鬥紀錄》的道具 id ——**只有這一支在拼**（鐵律 7）：`items.defs` 那三筆
   的鍵就是這個規則（`rec_<搭檔key>`）。 */
export function recordIdOf(who){ return 'rec_'+who; }
/* 她手上有幾份（讀道具袋，唯一的帳本）。 */
export function girlRecords(who){ return inv.count(recordIdOf(who))|0; }

/* ══⚠⚠⚠ **已點亮的星**（ver -1132）══════════════════════════════════════════
   `{who:{星序:1}}`。⚠ 星序**1 起算**（與畫面上的 LV.n 同一個數字，免得兩邊差一）。
   ⚠⚠ **舊存檔的遷移**：這把鑰匙不存在 ＝ 這個檔是 -1132 之前的，那時**等級到了
     星就自動亮** —— 直接沒收玩家手上已經有的能力是錯的，所以視為
     「Lv1~現等級全部已點亮」並寫回去（一次性，寫完就有鑰匙了）。
   ⚠ 之後新升的等級**不會**自動亮：那正是這一版要改的事。 */
export function girlStarsAll(){
  let j=null;
  try{ j=JSON.parse(rd(K.girlStars)||'null'); }catch(e){}
  if(j && typeof j==='object') return j;
  const out={};
  for(const w of girlKeys()){
    const lv=girlLevel(w), set={};
    /* ⚠ 只有真的練過的人要遷移（Lv1 且 EXP 0 ＝ 還沒開始，給她一顆 Lv1 星
       反而是憑空多給）。 */
    if(girlExp(w) > 0) for(let i=1;i<=Math.min(lv, girlStarCount(w));i++) set[i]=1;   // ver -1776：等級上限 20 ≠ 九顆星
    if(Object.keys(set).length) out[w]=set;
  }
  wr(K.girlStars, JSON.stringify(out));
  return out;
}
/* 這一場戰鬥某一位九星全開（12-08 Ray「第二場數不清安雅…只限該場安雅是九星全開的狀態」）：戰鬥卡 `allStars:'<誰>'`，
   combat 開場設、stopAll 清 —— 不寫進存檔，打完就回到她自己點亮的那幾顆。 */
let battleAllStars=null;
export function setBattleAllStars(who){ battleAllStars = who || null; }
export function girlStarOn(who, i){
  if(battleAllStars && who===battleAllStars) return true;
  if(isGirl(who) && (girlCfg().freeStars||[]).includes(+i)) return true;   // ver -1776：出場就亮（不花紀錄）
  return !!((girlStarsAll()[who]||{})[i]);
}

/* ══⚠⚠⚠ NIEM ＝ 她們飛行能力的等級（ver -1186）══════════════════════════════
   ⚠ **只存「用掉幾份」，不存等級**（同 EXP 那一條，鐵律 7）：
     等級是 `1 + 份數` 推出來的，存了就是第二個真相。 */
export function girlNiemAll(){
  let j=null;
  try{ j=JSON.parse(rd(K.girlNiem)||'null'); }catch(e){}
  return (j && typeof j==='object') ? j : {};
}
export function girlNiemUsed(who){ return (girlNiemAll()[who]|0); }
/* 畫面上印的那個 LV.n。出廠 LV.1 ⇒ 第一份用下去就是「提升為 LV.2」（Ray 的稿）。 */
export function girlNiemLv(who){ return isGirl(who) ? 1+girlNiemUsed(who) : 0; }
/* 這一位的 NIEM 技能卡（`config.girls.niem.skill[who]`，鐵律 1）。 */
export function girlNiemSkill(who){ return ((girlCfg().niem||{}).skill||{})[who] || null; }
/* 累計加成（每一級 `per`）。⚠ **只有這一支在算**（鐵律 7）——
   飛行頁那三處乘的都是它算出來的數字。 */
export function girlNiemBonus(who){
  const sk=girlNiemSkill(who); if(!sk) return 0;
  return (sk.per||0) * girlNiemUsed(who);
}
/* 「現在能把 NIEM 用在她身上嗎」——**唯一的判定**（鐵律 7/8）：UI 畫暗、
   按下去、日後任何自動使用的路徑都問它。回傳 `{ok, why}`。
   ⚠⚠ **教過之前只給 `firstTo`（索菈娜）**：Ray 的稿是「使用對象三女角，
     但只有索菈娜高光可點」—— 那一段戲就是她自告奮勇。
     教過（`niem_taught`）之後三位都能選。 */
export function canUseNiem(who){
  const N=girlCfg().niem||{};
  if(!isGirl(who))                 return { ok:false, why:'notgirl' };
  if(!girlNiemSkill(who))          return { ok:false, why:'noskill' };
  if(inv.count('niem') <= 0)       return { ok:false, why:'none' };
  if(N.taughtFlag && !hasFlag(N.taughtFlag) && N.firstTo && who!==N.firstTo)
                                   return { ok:false, why:'first' };
  return { ok:true, why:'' };
}
/* 用一份 NIEM。回傳 `{ who, lv, skill, voice }`，不成立回 null。
   ⚠ 扣道具與加等級是**同一支**（鐵律 8）：日後劇情要直接給也走它。 */
export function useNiem(who){
  if(!canUseNiem(who).ok) return null;
  if(!inv.remove('niem', 1)) return null;
  const all=girlNiemAll();
  all[who]=(all[who]|0)+1;
  wr(K.girlNiem, JSON.stringify(all));
  const N=girlCfg().niem||{};
  return { who, lv:girlNiemLv(who), skill:girlNiemSkill(who), voice:(N.voice||{})[who]||'' };
}
/* 第 i 顆星要幾份戰鬥紀錄（資料在 `girls.starCost`，鐵律 1）。
   ⚠ 表短了就用最後一格（不要回 0 ＝ 免費）。 */
export function girlStarCost(i){
  const t=girlCfg().starCost||[];
  if(!t.length) return 0;
  if((girlCfg().starCond||{})[i]) return 0;   // ver -1774：條件星不花紀錄
  return Math.max(0, (t[Math.min(i, t.length)-1]|0));
}
/* 「現在點得動這一顆嗎」——**唯一的判定**（鐵律 7/8）：UI 畫暗、按下去、
   日後任何自動點亮的路徑都問它。回傳 `{ok, why, cost, have}`。 */
export function canLightStar(who, i){
  const cost=girlStarCost(i), have=girlRecords(who);
  if(!isGirl(who))            return { ok:false, why:'notgirl', cost, have };
  if(girlStarOn(who,i))       return { ok:false, why:'on',      cost, have };
  /* ⚠ ver -1774：**不看等級**（Ray）。第 9 顆走條件旗（`girls.starCond`），不花紀錄。 */
  const cond=(girlCfg().starCond||{})[i];
  if(cond && !hasFlag(cond+'_'+who)) return { ok:false, why:'cond', cost, have };
  if(have < cost)             return { ok:false, why:'record',  cost, have };
  return { ok:true, why:'', cost, have };
}
/* 點亮。`free`＝管理人模式的梯子（不扣道具、不看門檻，同 `setGirlLevel`／
   `setStarCount` 的性質，鐵律 9 的明寫例外）。回傳有沒有真的點亮。 */
export function lightGirlStar(who, i, free){
  if(!isGirl(who)) return false;
  if(!free && !canLightStar(who,i).ok) return false;
  if(girlStarOn(who,i) && !free) return false;
  const all=girlStarsAll();
  const set=all[who]||(all[who]={});
  if(free && set[i]){ delete set[i]; wr(K.girlStars, JSON.stringify(all)); return true; }   // 管理人：再點一次熄掉
  if(!free){ const c=girlStarCost(i); if(c) inv.remove(recordIdOf(who), c); }
  set[i]=1; wr(K.girlStars, JSON.stringify(all));
  return true;
}
/* ══⚠⚠⚠ **收回重新配點**（ver -1777，Ray：「不限地點，怕玩家等級不夠卡在迷宮裡出不來，至少重新配點還有機會」
   「重配會把當前該女主角的 exp 清零，如果 exp 是零的話就等於免費，這點優待可以給」）══
   · 收回：點亮過的星全部熄掉、花掉的《戰鬥紀錄》**全額退回**。出場就亮（`freeStars`）與條件星（`starCond`，
     不花紀錄）不動。
   · 代價：**這一級累積的經驗歸零**（夾回這一級的門檻）—— 等級是棘輪不會掉（同死亡代價那一條）。
     剛升級、經驗條是空的時候就等於免費（Ray 給的優待）。
   · 不限地點：戰鬥外的整備頁都能按（`gear.js` 技能表那一顆鈕）。
   `respecCost` 只回報「會失去多少經驗／退回幾份」，`respecGirl` 真的做 —— 兩支共用同一段算法（鐵律 7）。 */
function respecPlan(who){
  if(!isGirl(who)) return null;
  const lit=girlStarsAll()[who]||{}, fr=girlCfg().freeStars||[], cond=girlCfg().starCond||{};
  const drop=[]; let refund=0;
  for(const k in lit){ const i=+k; if(!lit[k] || fr.includes(i) || cond[i]) continue; drop.push(i); refund+=girlStarCost(i); }
  const tab=girlCfg().expTo||[0], lv=girlLevel(who), floor=tab[lv-1]|0;
  return { drop, refund, lostExp:Math.max(0, girlExp(who)-floor), floor };
}
export function respecCost(who){ const p=respecPlan(who); return p ? { refund:p.refund, lostExp:p.lostExp, stars:p.drop.length } : null; }
export function respecGirl(who){
  const p=respecPlan(who); if(!p || !p.drop.length) return null;
  const all=girlStarsAll(), set=all[who]||{};
  for(const i of p.drop) delete set[i];
  all[who]=set; wr(K.girlStars, JSON.stringify(all));
  if(p.refund) inv.add(recordIdOf(who), p.refund);
  const ex=girlExpAll(); ex[who]=p.floor; wr(K.girlExp, JSON.stringify(ex));
  return { refund:p.refund, lostExp:p.lostExp, stars:p.drop.length };
}

/* ══⚠⚠⚠ **死亡代價：掉一半現有戰鬥紀錄，但等級是棘輪**（ver -1135，Ray：
   「死亡代價是掉一半現有 exp，但是已經升的級不會往下掉，等級是棘輪」
   「掉**該場夥伴**的一半現有 exp」）══════════════════════════════════════════
   · 掉的是**點數**（`girlExp`），不是已經點亮的星 —— 星是花道具換的，不退。
   · **棘輪**：夾在**現在這一級的門檻**上，所以等級一階都不會掉
     （門檻表只有 `girlProgressOf`／這裡在查，鐵律 7 —— 呼叫端不要自己拿 `expTo` 比）。
   · 已經升起來的那一級因此只會「離下一級更遠」，不會變成 Lv 掉一格。
   ⚠ 只有**那一場出戰的搭檔**（`state.pickedPartner`，由呼叫端傳進來）——
     無夥伴（`solo`）那幾場傳 null，`isGirl` 擋掉，什麼都不會發生。
   ⚠ 唯一的呼叫點是 `combat.lose()`（鐵律 8）：`allowLose` 的「劇本要你輸」
     那幾場**不罰** —— 那是劇情不是失敗。
   回傳 `{who, from, to, lost, lv}`（沒有可罰的就 null），給結算頁印那一列。 */
export function penalizeGirlExp(who){
  if(!isGirl(who)) return null;
  const all = girlExpAll();
  const cur = all[who]|0;
  if(cur <= 0) return null;
  const tab = girlCfg().expTo || [0];
  const lv  = girlLevel(who);
  const floorExp = tab[lv-1]|0;                    // 這一級的門檻＝棘輪的地板
  const next = Math.max(floorExp, Math.floor(cur/2));
  if(next >= cur) return null;
  all[who] = next; wr(K.girlExp, JSON.stringify(all));
  return { who, from:cur, to:next, lost:cur-next, lv };
}

/* ⚠⚠ **直接設等級：管理人模式限定的梯子**（同 `setStarCount` 的性質，鐵律 9 的
   明寫例外）—— 把累計 EXP 寫成那一級的門檻值。正規的路只有結算發放。 */
export function setGirlLevel(who, lv){
  if(!isGirl(who)) return null;
  const tab = girlCfg().expTo || [0];
  const v = Math.max(1, Math.min(tab.length, lv|0));
  const all = girlExpAll();
  all[who] = tab[v-1]|0;
  wr(K.girlExp, JSON.stringify(all));
  return all;
}
/* ══⚠⚠ **女主等級的加成：唯一查詢點**（鐵律 7，同 `bonus()` 對九星做的事）══
   把 Lv1~現在這一級的 `levels[who][i][key]` 加總。
   ⚠⚠ **現在一定回 0** —— `config.girls.levels` 的九格是空的（星名與效果等 Ray
     分角色給）。這一支先立好，卡填進去那一刻所有呼叫點自動吃到，一行都不必改。
   ⚠ 它與 `bonus()` **分開**：那一支是「玩家自己」的加成（槍與料理），
     這一支是「哪一位搭檔」的 —— 混在一起就答不出「換人之後還算不算」。 */
export function girlBonus(who, key){
  /* ══ 代理（ver -1886，`girls.proxy`）══ 例：賽西莉 ＝ 諾薇兒九星全亮 —— 那一位的星表全部算上。 */
  { const px = (girlCfg().proxy||{})[who];
    if(px && px.as){
      const arr = (girlCfg().levels||{})[px.as] || [];
      let sum = 0;
      for(let i=0; i<arr.length; i++){
        if(!px.allStars && !girlStarOn(px.as, i+1)) continue;
        const v = arr[i] && arr[i][key]; if(v!=null) sum += v;
      }
      return sum;
    } }
  if(!isGirl(who)) return 0;
  const arr = (girlCfg().levels||{})[who] || [];
  /* ⚠⚠⚠ **ver -1132：只加「已點亮」的星**（原本是 Lv1~現等級全加）——
     等級現在只是「能不能點」的門檻，真的要生效還得花《戰鬥紀錄》點亮。
     ⚠ 這是**唯一**一處在決定「她現在有哪些能力」（鐵律 7）：呼叫端照舊只問
       `girlBonus`／`girlHas`，一行都不必改。 */
  let sum = 0;
  for(let i=0; i<arr.length; i++){
    if(!girlStarOn(who, i+1)) continue;   // ver -1776：走唯一那支（含「出場就亮」）
    const v = arr[i] && arr[i][key];
    if(v!=null) sum += v;
  }
  return sum;
}
/* ══ 「這一位有沒有那顆星」的唯一查詢點（ver -971）══ 旗標型的效果（`saintHint`、
   `saintReload`…）在卡上寫 `1`，所以「有沒有」就是加總 >0。
   ⚠ 與 `girlBonus` 是同一件事的兩種讀法（**不要**在呼叫端自己寫 `>0`）——
     日後要改成「可疊加的次數」時，只有這兩支要動（同 `hasStar`／`bonus` 那一對）。
   ⚠ 不是這套系統裡的人（蕾妮／馬季諾）一律 false ＝ 這些規則只咬本篇的三位。 */
export function girlHas(who, key){ return girlBonus(who, key) > 0; }
/* 這一級的星名（顯示用）。⚠ 還沒填就回空字串，**不要自己編一個** ——
   顯示端看到空字串要印「Lv N」而不是印一個假名字。 */
export function girlStarName(who, lv){
  const arr = (girlCfg().levels||{})[who] || [];
  const i = (lv==null ? girlLevel(who) : lv) - 1;
  return (arr[i] && arr[i].name) || '';
}

/* ══ 吃過的料理（ver -953）══ 一輪內；每一道只記一次（見 K.dishes 的說明）。 */
export function cookedDishes(){
  try{ const j=JSON.parse(rd(K.dishes)||'null'); if(Array.isArray(j)) return j; }catch(e){}
  return [];
}
export function hasCooked(id){ return cookedDishes().indexOf(id)>=0; }
/* 回傳「這一道是不是第一次」—— 演出端要靠它決定給不給加成的大字。 */
export function addCooked(id){
  const cur=cookedDishes();
  if(cur.indexOf(id)>=0) return false;
  cur.push(id); wr(K.dishes, JSON.stringify(cur));
  return true;
}

/* ══⚠⚠ **體力上限的唯一計算點**（ver -953，鐵律 7）══
   `tuning.playerHp` 是**出廠值**，料理會把它墊高（`boon.hpMax`，一輪內）。
   兩個讀它的地方（`combat.refreshPlayerMax` 寫進 state、整備頁顯示上限）
   一律問這一支 —— 各寫一次「基礎＋bonus」的式子就是第二個計算點，
   而走鐘的症狀是「整備頁顯示 140、實際只有 100」，畫面上看不出誰對。 */
export function playerMaxHp(){
  return (GAME_CONFIG.tuning.playerHp|0) + bonus('hpMax');
}

/* ══⚠⚠ **累計加成的唯一查詢點**（鐵律 7）══════════════════════════════════
   `key` ＝效果欄位名（`dmgMul`／`critRate`／`hpMax`…）。來源有兩條，都在這裡加總：
     · 主武器九星  `config.gunStars`  的 `<key>` × 已升次數
     · 吃過的料理  `config.cooking.dishes[].boon[<key>]`（一道算一次）
   ⚠⚠ ver -953 由 `bonus` **改名**為 `bonus`：加了料理之後它就不只是「星」的
     加成了，名字要說實話（同 `counterCount`→`counterFired` 的教訓）——
     不然下一個人會以為料理沒算進去，於是在自己那邊再加一次（那就是第二個計算點）。
   ⚠ 九個呼叫點（combat／inspector／saint）**一行都不必改邏輯**，料理自動吃到。 */
export function bonus(key){
  let sum=0;
  const owned=gunStars();
  for(const d of starDefs()){
    const n=owned[d.id]|0;
    if(n>0 && d[key]!=null) sum += d[key]*n;
  }
  const C=GAME_CONFIG.cooking||{};
  const dishes=C.dishes||{};
  const cooked=cookedDishes();
  for(const id of cooked){
    const b=(dishes[id]||{}).boon;
    if(b && b[key]!=null) sum += b[key];
  }
  /* ══⚠ **這一輪的第一餐，額外一份**（ver -1659，見 `config.cooking.firstMeal`）══
     ⚠ 條件是「吃過任何一餐」——**不另立旗標**（鐵律 9）：那個狀態就是 `cookedDishes()`
       非空，它本來就存檔、本來就 `newRun()` 清。
     ⚠ 放在**這一支**而不是散到 `playerMaxHp()`：加總點只有一個（鐵律 7），
       日後 `firstMeal` 要給別的欄位（`dmgMul`…）自動吃到。 */
  if(cooked.length){
    const f=C.firstMeal;
    if(f && f[key]!=null) sum += f[key];
  }
  /* 酒（ver -3194）：加總型的效果（critRate／critDmg／energyMul）也收在這一支。
     乘法型的（受傷、反擊命中）走 `drinkMul`。 */
  const dk=drinkFx();
  if(dk && typeof dk[key]==='number') sum += dk[key];
  return sum;
}

/* ══ 酒（ver -3194，Ray 12-04：「三種酒就不限量帶 一次只有一種酒能起效
     效果期間再喝會跳出 任務中還是節制一點吧」）══
   卡上 `use:{ drink:{…效果…} }`（config.items.defs，鐵律 1）；持續場數 `tuning.drinkFights`。
   ⚠ 效果分兩種：加總型（critRate／critDmg／energyMul）由 `bonus()` 併進去；
     乘法型（dmgTaken／counterHit）由 `drinkMul(key)` 回倍率；`blur` 是畫面效果（main 的 body class）。 */
export function activeDrink(){
  try{ const j=JSON.parse(rd(K.drink)||'null'); if(j && j.id && j.left>0) return j; }catch(e){}
  return null;
}
function drinkFx(){
  const a=activeDrink(); if(!a) return null;
  const d=(GAME_CONFIG.items && GAME_CONFIG.items.defs || {})[a.id];
  return (d && d.use && d.use.drink) || null;
}
export function drinkMul(key){ const f=drinkFx(); return (f && typeof f[key]==='number') ? f[key] : 1; }
export function drinkBlur(){ const f=drinkFx(); return !!(f && f.blur); }
/* 喝：已經有一種在起效 ⇒ `{busy:true}`、不扣；喝下去 ⇒ `{ok:true}`。 */
export function drink(id){
  if(activeDrink()) return { busy:true };
  if(inv.count(id)<1) return null;
  inv.remove(id, 1);
  const n=((GAME_CONFIG.tuning||{}).drinkFights|0) || 3;
  wr(K.drink, JSON.stringify({ id, left:n }));
  drinkChanged();
  return { ok:true };
}
export function drinkTick(){
  const a=activeDrink(); if(!a) return;
  if(a.left<=1){ try{ localStorage.removeItem(K.drink); }catch(e){} }
  else wr(K.drink, JSON.stringify({ id:a.id, left:a.left-1 }));
  drinkChanged();
}
export function drinkEnd(){
  if(!activeDrink()) return;
  try{ localStorage.removeItem(K.drink); }catch(e){}
  drinkChanged();
}
/* 畫面效果（盤面模糊）跟著酒走：唯一那一支（鐵律 8）。讀檔／newRun 之後也要叫一次（main 開局時）。 */
export function drinkChanged(){
  try{ document.body.classList.toggle('drink-blur', drinkBlur()); }catch(_){}
}

/* ══ 副武器的改裝（ver -714，Ray：「每次升級增加攻擊力 20%，最高五階」）══════
   ⚠ 上限問**卡上的 `maxMod`**（那是那一把槍的性質），加成率在
     `tuning.weaponMod.perLv`（全域規則）—— 兩者分開，不要合成一個數字。
   ⚠ 一輪內（同九星與掛件）：`newRun()` 清、`snapshot/restore` 帶。 */
export function weaponMods(){
  try{ const j=JSON.parse(rd(K.wmod)||'null'); if(j && typeof j==='object') return j; }catch(e){}
  return {};
}
export function weaponMod(id){ return (weaponMods()[id]|0); }
export function weaponModMax(id){
  const w=(GAME_CONFIG.weapons||{})[id];
  return (w && w.maxMod|0) || 0;
}
export function setWeaponMod(id, n){
  const cur=weaponMods();
  const v=Math.max(0, Math.min(weaponModMax(id), n|0));
  if(v>0) cur[id]=v; else delete cur[id];
  wr(K.wmod, JSON.stringify(cur));
  return v;
}

/* ══ 杰羅的賭博式改造（ver -866，Ray：「杰羅不賣槍，只改槍，50%機率會失敗白花錢，
   成功的話增加增益15~50%隨機」）══════════════════════════════════════════
   `{武器id: 加成小數}` —— 成功**一次**就定住（⚠ 我的假定：改成的槍不再收第二次，
   失敗可以一直重試；要能重賭洗加成再跟 Ray 確認）。
   ⚠ 與 `wmod`（固定 +20%/階）**分開存、相乘**：兩套是不同的來源，折進反擊傷害的
     乘點只有 weapon.js 的 `subgunPowerMul` 一支（鐵律 7）。 */
export function jeroMods(){
  try{ const j=JSON.parse(rd(K.jmod)||'null'); if(j && typeof j==='object') return j; }catch(e){}
  return {};
}
/* ══ 副武器的火力乘數 —— **唯一的計算點**（鐵律 7；ver -866 立在 weapon.js，
   ver -1881 搬到這裡：商店／整備的規格表也要印改裝後的數字，而它們構不到 weapon.js）══
   ＝（1 ＋ 改造增益）×（1 ＋ 杰羅加成）。weapon.subgunPowerMul 是它的別名。
   ⚠ ver -3022（Ray：「馬上變強」）：杰羅加成**獨立相乘**，槍店改裝 0 階的槍賭中當下就變強
     （-867 的「1 ＋ 改造增益 ×（1 ＋ 杰羅加成）」只放大改造增益，沒改裝過的槍等於沒效）。 */
/* ══ 壓制力（ver -3041，config.tuning.suppress）—— **唯一的計算點**（鐵律 7）══
   每一下把已累積的延時條縮掉的比例（0~1）。戰鬥（combat.tapEaseDelay／defense.staggerOnCounter）與規格表都問這兩支。
   · 主槍（普攻）：`main` ＋ 九顆星的 `suppress`。怪卡的 `tapDelayClear` 是戰鬥那一邊乘上去的（那是怪的性質）。
   · 副武器（反擊）：武器卡 `suppress`（沒寫＝`sub`）＋ 槍店改裝階數 × `perModLv`。 */
export function mainSuppress(){
  const S=(GAME_CONFIG.tuning||{}).suppress||{};
  return Math.max(0, Math.min(1, (S.main!=null?S.main:0.3) + bonus('suppress')));
}
/* `grade`＝反擊落在哪一帶（defense 的 block／perfect／counter）；再乘 `tuning.suppress.bandMul[grade]`（紅圈多退 ver -3043；黃圈 0 ＝不退延時 ver -3123，Ray：「黃圈反擊不扣延時」）。不傳＝不分帶（規格表印的是這個）。 */
export function subSuppress(id, grade){
  const S=(GAME_CONFIG.tuning||{}).suppress||{};
  const w=(GAME_CONFIG.weapons||{})[id]||{};
  const base=(w.suppress!=null) ? w.suppress : (S.sub!=null?S.sub:0.3);
  /* 依帶的倍率（tuning.suppress.bandMul：黃 0／橘 0／紅 1，ver -3198；黃圈另有 blockPushSec 往前推）；沒寫的帶＝×1。 */
  const bm=(grade && S.bandMul && S.bandMul[grade]!=null) ? Math.max(0, +S.bandMul[grade]||0) : 1;
  return Math.max(0, Math.min(1, (base + weaponMod(id)*(S.perModLv||0)) * bm));
}
export function subgunPowerMul(id){
  const WM = (GAME_CONFIG.tuning||{}).weaponMod || {};
  const modLv = Math.min(weaponMod(id), WM.statLv || 99);
  return (1 + modLv * (WM.perLv || 0)) * (1 + jeroMod(id));
}
export function jeroMod(id){
  const v=jeroMods()[id];
  return (typeof v==='number' && isFinite(v) && v>0) ? v : 0;
}
export function setJeroMod(id, v){
  const cur=jeroMods();
  if(v>0) cur[id]=v; else delete cur[id];
  wr(K.jmod, JSON.stringify(cur));
  return v;
}

/* ══ 主武器的強化等級（ver -700，已由九顆星取代；保留供遷移與舊呼叫端）══
   ⚠⚠ **唯一真相**（鐵律 9）：加成由等級算（`combat.gunTuneMul`），
     `np_gun_tuned` 那支旗**不再**參與 —— 它只剩「北方泊地那一次做過了」。
   ⚠ 誰改它：腳本那一拍的 `gunTune:N`（→ `addGunLevel`）。沒有別人。
   ⚠ 舊存檔（打過靶、還沒有這把鑰匙）**遷移一次並寫回**：不留「鑰匙不存在時
     用旗標推」那種查詢層預設值 —— 那正是鐵律 9 禁止的東西。 */
function gunCfg(){ return (GAME_CONFIG.tuning||{}).gunTune || {}; }
export function gunLevel(){
  const g=gunCfg(), base=g.base||1;
  const v=parseInt(rd(K.gunLv),10);
  if(isFinite(v)) return Math.max(base, Math.min(g.max||base, v));
  /* 一次性遷移：這一輪還沒有這把鑰匙。打過靶的存檔補成 base+1，其餘 base。 */
  const lv = base + (g.flag && hasFlag(g.flag) ? 1 : 0);
  wr(K.gunLv, lv);
  return lv;
}
export function setGunLevel(n){
  const g=gunCfg(), base=g.base||1;
  wr(K.gunLv, Math.max(base, Math.min(g.max||base, n|0)));
  return gunLevel();
}
export function addGunLevel(n){ return setGunLevel(gunLevel() + (n|0)); }

/* ══ 實體遊玩時間（ver -564）══ 秒。累加只有這一支（鐵律 8/9）。 */
export function playSeconds(){ const v=parseInt(rd(K.playtime),10); return isFinite(v)?v:0; }
export function addPlaySeconds(n){ wr(K.playtime, playSeconds()+Math.max(0,n|0)); return playSeconds(); }

/* ══⚠⚠ **拔旗**（ver -634 重新啟用；-480 那一版於 -495 拆掉，理由見下）══
   ⚠⚠ 鐵律 9：**旗插了以後被拔之前不動，要拔旗只有單一事件能拔**。
     所以這一支存在**不代表**可以隨手退旗 —— 目前唯一的呼叫者是安全區旗
     （`modules/town.js` 的 `pullSafehouse`：特殊戰開演前拔、演完插回去），
     那是「這張地圖現在安不安全」這個狀態的正常開關，不是把進度倒回去。
   ⚠ -480 那一版是拿它做**敗北回捲**（把記過的進度退掉），已被
     「打贏才記」原則取代（§6.5.2）—— **不要**再用它做那件事。 */
export function removeFlags(list){
  const cur=getFlags(), drop=new Set([].concat(list||[]));
  const next=cur.filter(f=>!drop.has(f));
  if(next.length!==cur.length) wr(K.flags, JSON.stringify(next));
  return next;
}

/* ── 好感 ──
   ⚠ tier 界線 10/20/30/40/50，**棘輪只升不降**（docs/TIVOT_IMPL_SPEC.md §2）。
     tier = floor((aff-1)/20)+1 → 1..5（ver -724 由 /10 改）。這裡只做值與查詢；
     tier_lock 的落地（affection 可跌但不跌破已達 tier 的底）尚未實作。 */
/* ══⚠⚠ **管理人模式：所有女角好感直接吃滿**（ver -1598，Ray：「管理者模式所有
   女角的好感度都預設最高」）══ 好感分段控制著一大堆分支（`textByTier`、
   旅店敲門、約會、評價者的台詞…），測後段內容時一格一格養太慢。
   ⚠⚠ **只覆蓋在「查詢」這一層，不寫進鑰匙**（鐵律 9：預設值永遠不准被物化進存檔）
     —— 拔掉 `testmode` 就回到真實值，而存檔裡存的一直是真實值。
   ⚠ 這是**唯一的**好感查詢點（鐵律 7），所以掛在這裡就全域都吃得到。 */
function testmodeOn(){
  try{ return !!(document.body && document.body.classList.contains('testmode')); }
  catch(e){ return false; }
}
/* ══⚠⚠⚠ **管理人的全滿是「預設值」，不是「覆蓋」**（ver -1659，Ray：「管理人模式
   默認好感全滿，但如果是點故事開始進去就會從 0 開始算，讀取存檔、點擊繼續等
   則會繼承進度」）══════════════════════════════════════════════════════════
   -1598 那一版是**無條件**覆蓋 —— 於是「開始故事」從頭跑也是全滿、讀檔回來
   也被蓋掉（存檔裡的真值根本讀不到）。那正是**鐵律 9** 明令禁止的形狀：
   「不准讓『鑰匙不存在』以外的情境吃到預設值」。
   ⇒ 現在只有**鑰匙真的不存在**時才套（＝沒跑主線：挑戰、試飛、還沒開局）。
     主線一開始，`newRun()` 就把四個 0 真的寫進去（見那一支），
     於是「開始故事」走 0、讀檔走存檔裡的值。
   ⚠ 照舊**不寫進鑰匙**：這裡只是查詢層的假定值，拔掉 testmode 就回到真實值。 */
export function getAffection(){
  const out={}; for(const c of CHARS) out[c]=AFFECTION_DEFAULT;
  let keyed=false;
  try{
    const j=JSON.parse(rd(K.affection)||'null');
    if(j){ keyed=true; for(const c of CHARS) if(typeof j[c]==='number') out[c]=j[c]; }
  }catch(e){}
  if(!keyed && testmodeOn()) for(const c of CHARS) out[c]=AFF_MAX;
  return out;
}
export function setAffection(obj){ wr(K.affection, JSON.stringify(obj||{})); }
/* ══⚠⚠⚠ **ver -981（Ray 定案）：T1＝1~19、20 進 T2** ══
   > 「t1 應該是 1~19，20 進 t2」（起因：他的蕾娜 20.5、諾薇兒 20，兩位都還在跑 T1 的台詞）
   舊式 `floor((aff−1)/20)+1` ＝ T1 1~20、T2 21~40 —— 差一點點，
   而且 (20,21) 那個空隙**只有蕾娜會踩到**（她是唯一拿得到小數的：S 級 +0.25）。
   新式 `floor(aff/20)+1` ＝ **每累積 20 點升一段**。Ray 給的表（逐字）：

       0~19 = T1　20~39 = T2　40~59 = T3　60~79 = T4　80~99 = T5

   ⚠ 上限 100 也是 T5（式子算出 6，由 `Math.min(5,…)` 夾回來）。
   ⚠ 小數落在哪一段照同一條線：19.99 是 T1、20.0 是 T2（蕾娜的 +0.25 才踩得到）。
   ⚠⚠ 這個式子在**兩個檔**各有一份（`flight/index.html` 的 `progTier`），改一邊要改另一邊
     （鐵律 7 的但書，兩邊註解互指）。⚠ `flight/talks.js` 的 `AFFECTION_BANDS`
     本來就是 `[20,40,60,80,100]`（取「不超過現值的最高門檻」），與新式天然一致，不必動。 */
export function tierOf(aff){ return Math.min(5, Math.max(1, Math.floor((+aff||0)/TIER_W)+1)); }
/* tier 的下限值（tier 1→1、2→**20**、3→40…，ver -981 跟著上面那一條改）。
   棘輪就是「不跌破這條線」。
   ⚠⚠ ver -724：上限 50→**100**、一段 10→**20**（Ray：「好感度上限改成100…每20一個tier」）。
     ⚠ 這個寬度在**三個地方**各有一份（鐵律 7 的但書，改一處要改三處）：
       · 這裡（`TIER_W`）
       · `flight/index.html` 的 `progTier`（管理人進度面板）
       · `flight/talks.js` 的 `AFFECTION_BANDS`（閒聊台詞池的門檻）
     三邊的註解互指。 */
const TIER_W = 20;
export function tierFloor(t){ return Math.max(1, (Math.min(5,Math.max(1,t|0))-1)*TIER_W); }

/* ── 好感度的加減（ver -358，四人各自計數）───────────────────────────
   ⚠⚠ 三條規矩，缺一個都會走鐘：
     ① **棘輪**：可以扣，但**不跌破已達 tier 的下限**（docs/TIVOT_IMPL_SPEC.md §2）。
        地板另存一支鑰匙（見 K.affFloor），因為 affection 那支的形狀被 flight 頁共用。
     ② **小數要留住**：蕾娜只吃 S 評價且一次 **+0.25**（docs/TIVOT_AFFECTION_RULES.md），
        存的時候**不可以 `|0`**。這裡一律存實數，四捨到 1/4（`Math.round(v*4)/4`）——
        避免浮點誤差累積成 10.249999。
        ⚠ flight/index.html 的 `setAffection` 有 `v|0`（它自己寫入時會截斷）；
          **讀**是好的。哪天要在飛行頁加減好感，那一行也得跟著改。
     ③ 上限 50（tier 5 的頂）、下限 0。 */
const AFF_MAX = 100;   // ver -724：上限 50→100（Ray 指定）
function getFloors(){
  /* ⚠⚠ 預設 **0** 不是 1（ver -723 修）：好感的預設值是 0（`AFFECTION_DEFAULT`），
     而地板預設 1 的話，**第一次的 +0.5 會被拉成 1** —— A（半份）與 S（整份）
     就分不出來了。舊規則全是整數所以看不出來，Ray 這一版加了「A 給一半」才露餡。
     沒存過＝還沒達到過任何 tier ＝ 沒有地板。 */
  const out={}; for(const c of CHARS) out[c]=0;
  try{ const j=JSON.parse(rd(K.affFloor)||'null');
    if(j) for(const c of CHARS) if(typeof j[c]==='number') out[c]=j[c];
  }catch(e){}
  return out;
}
/* ══ 戰後評價 → 好感（ver -557（-893 前用詞），Ray 指定）════════════════════════════════
   「與搭檔的伙伴一起拿了 S 就會該伙伴好感度 +1，索菈娜例外，C 以下她才會 +1，
     蕾娜因為不是搭檔，所以她每拿四次 S +1」
   實作只有這一支（鐵律 8），inspector 的劇情結算算出等第後呼叫。
   · 搭檔＝CHARS 裡那幾位才有好感層（蕾妮／馬季諾是試玩版搭檔，沒有）。
   ⚠ ver -723 起**次一級也給一半**（Ray：「評價A好感度也給一半。跟別人相反的
     索菈娜則是評價D＋1 評價C+0.5」）—— 數字全部搬進 `config.rating.affection`。
   · 索菈娜：方向相反，**D +1／C +0.5**（-557 的「C 以下都 +1」已由這張表取代）。
   · 蕾娜：不看搭檔欄，**S +0.5／A +0.25**（ver -724 全面 ×2 之後直接給小數）。
   回傳這一場加到誰（[]＝沒人），呼叫端要顯示可以用。 */
/* ⚠⚠ 第二個參數可以是**一位**（字串，舊用法）或**一份分配表**（ver -921）：
   `[{ key, mul }]` —— `mul` 是那一位拿到的**份額**（全拿 1、平手一人一半 0.5）。
   誰拿、拿幾分之幾由呼叫端決定（`inspector.settleAffectionShares`，它才知道
   這一局誰打了幾場）；**加多少**仍然只有這裡在查表（鐵律 7）。 */
export function applyRankAffection(grade, partnerKey){
  const got=[];
  /* ⚠ 表在 config（`rating.affection`，鐵律 1）——這一支只負責照表加。 */
  const A=((GAME_CONFIG.rating||{}).affection)||{};
  const share = Array.isArray(partnerKey) ? partnerKey
              : (CHARS.indexOf(partnerKey)>=0 ? [{ key:partnerKey, dmg:0 }] : []);
  /* ══ ver -2890：伙伴的好感＝她這一局實際打掉的血 ÷ perDamage × 等第倍率 ＋ Install（見 config.rating.affection）══
     `one.dmg` 由 inspector 從 `state.partnerDamage` 帶進來；`one.mul`（舊的份額）已不用。 */
  const per = +A.perDamage || 600;
  const GM = A.gradeMul || {};
  for(const one of share){
    const k=one && one.key; if(CHARS.indexOf(k)<0) continue;
    const gm = ((GM[k] || GM._ || {})[grade]);
    const base = (+one.dmg||0) / per * (gm!=null ? gm : 1);
    /* ══ `always` ＝**只要出場就給的保底**（ver -1024，Ray：「索拉娜只要出場就會
       好感+1，D＋3 C+2」）══ 與等第那一格**相加**（D 總共 +4、C +3、其餘 +1）。
       ⚠ 沒寫 `always` 的人（諾薇兒／安雅／蕾娜）行為一個字不變。
       ⚠ 份額（`mul`）照乘：平手均分時保底也一起分（同等第那一份的處理）。 */
    /* Install 有沒有發動（ver -2177）：`inst`＝這一局她發動過幾次（inspector 從 `state.partnerInstalls` 帶進來）。 */
    const ins = (A.install||{})[k] || {};
    const used = (one.inst|0) > 0;
    const d = base + (used ? (ins.used||0) : (ins.unused||0));
    if(d){ addAffection(k, d); got.push(k); }
  }
  /* 蕾娜：不看搭檔欄，照她自己那一欄加。
     ⚠ ver -724 起**直接給小數**（S +0.5／A +0.25）—— 兩個都對得上 `addAffection`
       的 1/4 對齊，所以 -723 那套「點數換算」退休了（`K.rennaS` 已無人讀，
       留在 newRun／snapshot 只為了舊存檔載得乾淨）。 */
  const rd2=(A.renna||{})[grade];
  if(rd2){ addAffection('renna', rd2); got.push('renna'); }
  return got;
}
/* ══⚠⚠⚠ 逐人的好感天花板（ver -1353，Ray 的東泊稿）══════════════════════════
   「蕾娜從此用無髮飾立繪，**好感度再也無法到達 T4，封頂 T3**」
   「經過此事件才能上 T4，當前沒上 T4 無所謂，**數字將來上得去**」
   ⚠⚠ **兩支旗、兩個擁有事件**（鐵律 9）：
     · `renna_hairpin_lost` ＝髮飾被吞掉那一拍插 —— 從此封頂 T3
     · `renna_t4_ok`        ＝T3 夜襲把髮飾奪回來那一段插 —— 解除封頂
     沒有第三種狀態；誰插誰拔都答得出來。
   ⚠⚠ **判定只有這一支**（鐵律 7）：`addAffection` 與 `setAffectionDev` 都夾它 ——
     少夾一邊的話，管理人工具調出來的狀態與玩家真的玩出來的不一樣。
   ⚠ 封頂＝**那一段的頂**不是那一段的底：T4 的地板是 60，所以夾在 59.75
     （對齊 1/4，蕾娜的 +0.25）—— 她在 T3 裡照樣加得上去，只是跨不過去。
   ⚠⚠ **不動棘輪的地板**：封頂只擋「往上」，已經達到的段位不會被扣回來。
     真的有人在封頂前就上了 T4（劇本上到不了，但讀檔／管理人工具做得到），
     那就讓她留在 T4 —— 夾的是新值，不是既有的值（見下面的 `Math.min` 位置）。 */
const AFF_CAPS = [
  { who:'renna', need:'renna_hairpin_lost', until:'renna_t4_ok', maxTier:3 },
  /* ver -2307（Ray 的孤舟島稿：「索T4解鎖」）：索菈娜 T4 要等孤舟島房內那一段（`sorana_t4_ok`，script/town.js 的 LI_SOR_ROOM 最後一拍）。
     ⚠ 已經在 T4 的不會被扣回來（夾的是新值）。 */
  { who:'sorana', until:'sorana_t4_ok', maxTier:3 },
  /* ver -1719 的「M2 封頂 T4」**ver -1732 拿掉**（Ray：「把蕾娜的 M2 T4 鎖取消，M2 降好感就行」）——
     改成雪都合流 BA・M2 版「扣分。」那一拍直接 `aff:{renna:-10}`（`script/town.js`）。 */
];
export function affCap(who){
  for(const c of AFF_CAPS){
    if(c.who!==who) continue;
    if(c.need && !hasFlag(c.need)) continue;
    if(c.until && hasFlag(c.until)) continue;
    return tierFloor(c.maxTier+1) - 0.25;     // T4 地板往下一個 1/4 ＝ T3 的頂
  }
  return null;
}
/* ══ 好感降到**這一級的最低值**（ver -1707，Ray 的古墓稿：「蕾娜好感度降到該 T 最低值」）══
   ＝ `tierFloor(tierOf(現值))`。**不跌級**（地板就是那條線，棘輪照舊成立），
   也不動地板本身。劇本拍上寫 `affToFloor:'RENNA'`（story.applyPersist 讀）。 */
export function affToTierFloor(who){
  if(CHARS.indexOf(who)<0) return null;
  const aff=getAffection();
  const cur = typeof aff[who]==='number' ? aff[who] : AFFECTION_DEFAULT;
  const v = Math.max(0, tierFloor(tierOf(cur)));
  if(v < cur){ aff[who]=v; setAffection(aff); }
  return aff[who];
}
export function addAffection(who, delta){
  if(CHARS.indexOf(who)<0) return null;
  const aff=getAffection(), floors=getFloors();
  const q = v => Math.round(v*4)/4;                    // 對齊到 1/4（蕾娜的 +0.25）
  let v = q((typeof aff[who]==='number' ? aff[who] : AFFECTION_DEFAULT) + (+delta||0));
  v = Math.min(AFF_MAX, Math.max(0, v));
  /* ③ 天花板（ver -1353）：夾在棘輪**之前** —— 兩者方向相反，先夾頂再抬底，
     已經在頂之上的人（讀檔／管理人工具）才不會被往下扯。 */
  { const cap=affCap(who); if(cap!=null && v>cap) v=Math.max(cap, aff[who]||0); }
  const floor = floors[who]||0;   // ⚠ `||1` 會把「還沒有地板」當成 1（ver -723 修，見 getFloors）
  if(v < floor) v = floor;                             // ① 棘輪
  aff[who]=v; setAffection(aff);
  /* ⚠ 地板只在**真的達到那條線**之後才抬（ver -723 修）：`tierOf()` 對 0.5 也回 1，
     不加 `v >= nf` 的話 0.5 就會把地板記成 1 —— 等於把半份直接補成整份。 */
  const nf = tierFloor(tierOf(v));
  if(v >= nf && nf > floor){ floors[who]=nf; wr(K.affFloor, JSON.stringify(floors)); }
  return v;
}

/* ══⚠⚠ **管理人限定：直接把好感設成某個值**（ver -982，Ray：「讓管理人可以在
   伙伴欄手動改好感度」）══ 明寫的開發梯子（鐵律 9 的例外，同 `setStarCount`／
   `setGirlLevel`）—— 正規的路只有 `applyRankAffection`（戰後評價）。
   ⚠⚠ **連棘輪的地板一起改**：`addAffection` 只會把值往上夾（① 棘輪），
     不動地板的話這個工具**只上得去下不來**，等於沒有用。
   ⚠ 地板照 `addAffection` 的同一條規矩算（達到那條線才抬，見那一支的 ver -723 註解）
     —— 不要在這裡另訂一套，不然開發時調出來的狀態與玩家真的玩出來的不一樣。
   ⚠ 一樣對齊到 1/4（蕾娜的 +0.25）、夾在 [0, AFF_MAX]。 */
export function setAffectionDev(who, v){
  if(CHARS.indexOf(who)<0) return null;
  const aff=getAffection(), floors=getFloors();
  let val = Math.min(AFF_MAX, Math.max(0, Math.round((+v||0)*4)/4));
  /* 封頂也夾管理人工具（ver -1353，鐵律 7）：不夾的話開發時調出來的狀態
     與玩家真的玩得出來的不一樣，那比沒有工具更糟。 */
  { const cap=affCap(who); if(cap!=null && val>cap) val=cap; }
  aff[who]=val; setAffection(aff);
  const nf = tierFloor(tierOf(val));
  floors[who] = (val >= nf) ? nf : 0;
  wr(K.affFloor, JSON.stringify(floors));
  return val;
}

/* ── 玩家名 ──
   ⚠ 台詞裡寫 {P}，**顯示的那一刻才代換**（存進播放佇列就換的話，玩家中途
     改名，正在播的那段還是舊名字）。代換函式在 story.js 的 subst。 */
/* 取過名了沒。⚠ 判的是**鑰匙存不存在**，不是「等不等於預設值」——
   玩家真的把自己取名叫「托爾斯坦」也該算取過名。 */
export function isNamed(){ const v=rd(K.name); return !!(v && v.trim()); }
export function getPlayerName(){ const v=rd(K.name); return (v && v.trim()) ? v : NAME_BEFORE; }
export function setPlayerName(v){ wr(K.name, (v||'').trim() || PLAYER_DEFAULT); }
export function getPlayerNick(){
  const v=rd(K.nick); if(v && v.trim()) return v;
  return isNamed() ? NICK_DEFAULT : NAME_BEFORE;   // 還沒取名 → HUND
}
export function setPlayerNick(v){ wr(K.nick, (v||'').trim() || NICK_DEFAULT); }

/* ══ 開新的一輪（ver -381，Ray：「劇情只跑一次是指**一輪遊戲內**只跑一次；
   從頭開始、或從之前的存檔開始，都要跑劇情」）══
   ⚠⚠ 「一輪遊戲」的邊界寫在**這一支**：要清哪些東西只在這裡列一次（鐵律 8）。
     漏掉一項的下場 Ray 已經回報過 —— 從頭開始卻沒有劇情（城鎮的旗標還留著）。
   ⚠ 清的是「這一輪打出來的東西」：旗標、階段、好感、時鐘、道具、金錢、玩家名、
     教學看過沒。**不清**的是跨輪的設定（靜音、語言、管理人模式、最佳紀錄）——
     那些是玩家的偏好與成績，不是劇情進度。
   ⚠ 讀檔**不要走這一支**：讀檔是 `restore()`（把那個存檔的旗標放回來），
     兩者是不同的事 —— 讀檔之後該演的劇情自然會演，因為那個存檔就還沒演過。 */
/* ══ 章節（ver -429，Ray：「首頁插入管理員鈕『章節』，進去可直接選章節開始」）══
   ⚠⚠ **管理人限定的跳關工具**，不是正式流程 —— 每一章都先 `newRun()`（＝從頭開始的
     那一支，§6.9 的唯一邊界），再把「這一章開始時本來就該有的東西」放回去。
   ⚠ `flags` 只列**擋路的那幾個**：進場對白會不會重播、演出會不會插隊。
     列太多反而難維護，而且這是除錯工具 —— 重播一段對白不致命。
   ⚠ `clockMin` ＝開局起算的分鐘數（`script/clock.js` 的 EPOCH 是 6/13 11:00）。
     stage 1 是「隔天早上七點」，所以問 `clock.firstHourAt(7)` **不要寫死 1200**（鐵律 7）。
   ⚠ `enter` 由 `main.js` 執行（劇情／城鎮的入口在啟動層，這裡不認識它們）。 */
export const CHAPTERS = [
  { id:'stage0', name:'Stage 0', sub:i18nT('地宮 → 帝都探索 → 旅店睡覺'),
    enter:'story' },
  /* ══ 夢境戰（ver -1922，Ray：「開個夢境戰給我」）══ 測試用：帝都旅店、第一天 21:00，**按睡覺就入夢**
     （同正常玩那一條，鐵律 8）。旅店初見／蕾娜晚歸／一次性說明都當成看過，不擋路；`cap_dream` **不給**（那就是夢本身）。 */
  { id:'dream', name:i18nT('夢境戰'), sub:i18nT('帝都旅店 21:00・按「回房睡覺」入夢（賽西莉）'),
    stage:0, clockHour:21, named:true,
    flags:['dungeon_cleared','hq_briefed','renna_named','mapcard_capital',
           'inn_seen_capital_inn','town_capital_inn','town_kind_inn','inn_wait','inn_missed',
           'inn_tip_sit','inn_tip_knock','inn_tip_sleep',
           'town_evening_nudge'],   // ver -2886：「陪諾薇兒逛逛帝都」算完成 —— 不給的話旅店不出睡覺鈕（quests.classic.js 的 innHold）
    enter:'town', town:'capital', node:'inn' },
  /* ⚠ Stage 1 從**夢結束後的那一幕**開始（ver -1904，Ray：「stage1 切點改成夢結束後開始，
     從『不過……我不討厭就是了。』之後的那一幕開始」）：隔天 07:00 的帝都旅店 ——
     落在旅店、**不帶** `stage1_open`，進場那一刻 07:00 閘門自己接手
     （蕾娜「好囉，該出發囉」→ 船塢、升 S1，同正常玩，鐵律 8）。所以這裡 `stage:0`。
     ⚠ 旅店的初入對白／夢／蕾娜晚歸都要擋掉：`inn_seen_capital_inn`／`town_kind_inn`／`cap_dream`／`inn_missed`。 */
  { id:'stage1', name:'Stage 1', sub:i18nT('夢醒・旅店 → 船塢 → 出航 → 北方泊地'),
    stage:0, clockHour:7, named:true,
    flags:['dungeon_cleared','hq_briefed','renna_named','mapcard_capital',
           'inn_seen_capital_inn','town_capital_inn','town_kind_inn','inn_wait','inn_missed','cap_dream',
           'inn_tip_sit','inn_tip_knock','inn_tip_sleep'],
    enter:'town', town:'capital', node:'inn' },
  /* ⚠⚠ 章節重編號（ver -857，Ray：「章節編排錯誤，沒有第二章 —— 修正把第三章
     變成第二章，以降回推」）：新表 S0 開頭／S1 進帝都／S2 出航＋北泊第一天／
     S3 北泊第二天／S4 北泊出航／S5 夏爾村。落點：初進北泊**不再升段**
     （town.open 那一條拔了）、np_day3 設 3、np_farewell 設 4、sv_evening 設 5，
     PLACE_STAGE_FROM 與 rebuild.fromStage 對位到 4。 */
  /* ══ Stage 2（原 -600 的 Stage 3）══
     北方泊地：碼頭那一幕（司祭）→ 城鎮戰五格 → 教堂 Boss → 聖徒化教學戰。
     ⚠ `node` **不寫**：第一次降落走城上的 `firstEntry`（碼頭），跟正常玩一樣。
     ⚠ `stage:2` ＝正常玩 sailOut 已把 1 升成 2，北泊抵達不再另升。
     ⚠ `flags` 只列**擋路的那幾支**（§6.5.8）：出航／船塢那一段要當成看過，
       不然一進城會被主線段落抓走。城鎮戰與碼頭那一幕的旗標**故意不給** ——
       那正是要測的東西。 */
  { id:'stage2', name:'Stage 2', sub:i18nT('北方泊地・碼頭 → 城鎮戰 → 教堂 → 聖徒化教學戰'),
    stage:2, clockHour:13, named:true,
    flags:['dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2'],
    enter:'town', town:'northport' },
  /* ══ 山谷夢境（ver -2843，Ray：「把夢境章節放到合適位置」；敵人副理在 8203 實測過這一筆）══
     北方泊地那一夜（旅店）→ 演完經讀取頁去卡耶爾演碎片 02（`np_night_done` 那一段的
     `goto:'@canyon:entry'`）→ 回旅店時閘門推到隔天 8:00、升 S3（＝下一章 Stage 3 的起點）。
     ⚠ `np_night` 要給（閘門已用掉）、`np_night_done` **不給**（那一幕＋goto 正是要演的）、`np_day3` 不給。
     ⚠ `clockHour:22` ＝ `firstHourAt(22)` ＝ 6/13 22:00。正常玩是第二天晚上，但章節工具的
       Stage 2 本來就落在 6/13 13:00、Stage 3 在 6/14 08:00 —— 這一筆夾在中間，日期前後自洽。 */
  { id:'canyon_dream', name:i18nT('山谷夢境'), sub:i18nT('北方泊地・那一夜（旅店） → 卡耶爾碎片 02'),
    stage:2, clockHour:22, named:true,
    flags:['dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2',
           'np_port_arrive','np_clear_church','np_claws_done','safehouse_northport',
           'np_burial','np_burial_done','np_night'],
    enter:'town', town:'northport', node:'inn' },
  /* ══ Stage 3（原 -677 的 Stage 4）══ 北方泊地**第二天早上在旅店醒來**。
     ⚠ `np_day3` 要給、`np_day3_done` **不要給**：那是「閘門已經用掉了」與
       「早上那一幕演過了」的分別 —— 給了前者才不會一進去又被閘門抓一次，
       不給後者那一幕才演得到（那正是要測的東西）。
     ⚠ `clockHour:8` ＝ `firstHourAt(8)`（開局是 6/13 11:00，所以是**隔天 08:00**）。
     ⚠ 安全區旗要給：北方泊地這時已經不打仗了，不給的話走一格就被城鎮戰抓走。
     ⚠ `node:'inn'` ＝直接站在旅店裡（那一幕就在那裡演）。 */
  { id:'stage3', name:'Stage 3', sub:i18nT('北方泊地・第二天早上（旅店） → 自由探索 → 墓地'),
    stage:3, clockHour:8, named:true,
    flags:['dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2',
           'np_port_arrive','np_clear_church','np_claws_done','safehouse_northport',
           'np_burial','np_burial_done','np_night','np_night_done','np_day3'],
    enter:'town', town:'northport', node:'inn' },
  /* ══ Stage 4（原 -743 的 Stage 5）══
     北泊出航：直接站在碼頭，送行那一段（np_farewell）就緒 —— 演完自動插 S4
     並出航（羽蛇遭遇接著測）。
     ⚠ `stage:3`：S4 是**送行那一段自己插的**（act 的 stage 欄位），
       章節工具只把人擺到那一段之前。
     ⚠ `np_depart` 要給（閘門已用掉——直接站在碼頭，不再被抓一次）；
       `np_farewell` **不給**（那正是要演的）。 */
  { id:'stage4', name:'Stage 4', sub:i18nT('北泊出航・送行 → 羽蛇 → 甲板混亂'),
    stage:3, clockHour:8, named:true,
    flags:['dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2','flight_centipede_met',
           'np_port_arrive','np_clear_church','np_claws_done','safehouse_northport',
           'np_burial','np_burial_done','np_night','np_night_done','np_day3',
           'np_day3_done','np_anya_join','np_dock_ask','np_grave_done','np_depart','np_leave_ok'],
    enter:'town', town:'northport', node:'port' },
  /* ══ Stage 5（原 -824 的 Stage 6）══
     夏爾村・回到索菈娜的家（那一夜）——直接站在索菈娜家，`sv_night_done` 就緒。
     ⚠ `sv_evening` 給（18:00 閘門已用掉、時鐘定在 19:00）＋`sv_arrive` 給（村子已抵達，
       廣場那一幕不重播）；`sv_night_done` **不給**——那正是這一章要演的「回小屋後的劇情」。
     ⚠ `stage:5` 直接寫（正常玩是 sv_evening 閘門把它從 4 升上來，這裡是跳關工具）。
     ⚠ `clockHour:19` ＝ firstHourAt(19)＝夜景（band 19:00 起，ver -816）；羽蛇/甲板/
       man_sorana 都在飛行/scene（無城鎮旗），所以旗只需 S4 那批＋sv_arrive＋sv_evening。 */
  { id:'stage5', name:'Stage 5', sub:i18nT('夏爾村・回到索菈娜的家（那一夜） → 村內戰'),
    stage:5, clockHour:19, named:true,
    flags:['dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2','flight_centipede_met',
           'np_port_arrive','np_clear_church','np_claws_done','safehouse_northport',
           'np_burial','np_burial_done','np_night','np_night_done','np_day3',
           'np_day3_done','np_anya_join','np_dock_ask','np_grave_done','np_depart','np_leave_ok',
           'sv_arrive','sv_evening'],
    enter:'town', town:'shinier', node:'sorahome' },
  /* ══ Stage 6（ver -870，Ray：「加入stage6 翌日早上起床那一幕」）══
     夏爾村・翌日早上（索菈娜家 06:00）→ 晨戲 → 森林行 → 遺蹟入口鹿主。
     ⚠ `sv_forest_morning` 給（翌日閘門已用掉——直接站在屋裡）；
       `sv_forest_go` **不給**（起床那一幕正是要演的，它自己會 setStage 6）。
     ⚠ `shinier_siege`＋`sv_clear_wild`＋`safehouse_shinier` 都給：圍城已打完、
       村子是安全區——少了 siege 旗踏出家門會重演出擊那一段（onLeave 的旗）。
     ⚠ `clockHour:6` ＝ firstHourAt(6)＝隔天 06:00（開局 11:00 已過 6 點）。 */
  { id:'stage6', name:'Stage 6', sub:i18nT('夏爾村・翌日早上 → 森林行 → 遺蹟入口'),
    stage:6, clockHour:6, named:true,
    flags:['dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2','flight_centipede_met',
           'np_port_arrive','np_clear_church','np_claws_done','safehouse_northport',
           'np_burial','np_burial_done','np_night','np_night_done','np_day3',
           'np_day3_done','np_anya_join','np_dock_ask','np_grave_done','np_depart','np_leave_ok',
           'sv_arrive','sv_evening','sv_night_done','shinier_siege',
           'sv_clear_wild','safehouse_shinier','sv_forest_morning'],
    enter:'town', town:'shinier', node:'sorahome' },
  /* ══ Stage 7（ver -884，Ray：「把擊敗鹿主後的對話劃作 stage7」）══
     鹿主變異戰 —— 直接站在**夏爾森林的遺蹟入口**、時間已過黃昏，走進去就演。
     ⚠ `stage:6`：S7 是**戰後那一段自己升的**（那一拍的 `stage:7`），
       章節工具只把人擺到那一段之前（同 stage4 送行那一段的作法）。
     ⚠ `clockHour:18` ＝ `firstHourAt(18)`；黃昏分支的條件就是「不在 [5,17] 內」。
     ⚠ `sv_forest_intro` 要給（入口的叮嚀已經看過，不然一進去先被它抓走）；
       `sv_deer_met`／`sv_deer_harm` **不給** —— 那正是要演的。
     ⚠ `node:'ruins'` ＝直接站在遺蹟入口那一格。 */
  { id:'stage7', name:'Stage 7', sub:i18nT('夏爾森林・遺蹟入口（黃昏）→ 樹靈鹿主 → 紮營討論'),
    stage:6, clockHour:18, named:true,
    flags:['dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2','flight_centipede_met',
           'np_port_arrive','np_clear_church','np_claws_done','safehouse_northport',
           'np_burial','np_burial_done','np_night','np_night_done','np_day3',
           'np_day3_done','np_anya_join','np_dock_ask','np_grave_done','np_depart','np_leave_ok',
           'sv_arrive','sv_evening','sv_night_done','shinier_siege',
           'sv_clear_wild','safehouse_shinier','sv_forest_morning',
           'sv_forest_go','sv_forest_intro'],
    enter:'town', town:'shinier_forest', node:'ruins' },
  /* ══ Stage 8（ver -956，Ray 交稿）══ 索菈娜家 → 自由探索 → 餐廳（瑪麗亞的廚房、
     科爾文登場）→ 索菈娜家（作戰課的指令）。
     ⚠ **直接站在索菈娜家、時間中午 12:00** —— 正常玩是神殿收尾那道閘門
       （`shinier_ruins` 的 `sv_s8_noon`）把人搬過來並把時鐘推到下一個中午，
       跳關工具直接把那個結果擺好（同 stage6 用掉翌日閘門的作法）。
     ⚠ `stage:8` 直接寫：正常玩是 `sv_s8_home` 那一段的第一拍升上來的，
       這裡是跳關工具，人已經站在那一段之前。
     ⚠ 神殿那一整串旗（`sr_*`／`ruins_*`）全給 —— 少了 `sr_altar`，
       走回神殿會重演收尾那一段。
     ⚠ `sv_s8_noon` 也要給：不給的話一走進神殿就會被那道閘門再搬一次。
     ⚠ `sv_s8_home`／`sv_s8_dine`／`sv_s8_corvin` **不給** —— 那正是要演的。 */
  { id:'stage8', name:'Stage 8', sub:i18nT('夏爾村・索菈娜家（正午）→ 餐廳・瑪麗亞的廚房 → 科爾文'),
    stage:8, clockHour:12, named:true,
    flags:['dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2','flight_centipede_met',
           'np_port_arrive','np_clear_church','np_claws_done','safehouse_northport',
           'np_burial','np_burial_done','np_night','np_night_done','np_day3',
           'np_day3_done','np_anya_join','np_dock_ask','np_grave_done','np_depart','np_leave_ok',
           'sv_arrive','sv_evening','sv_night_done','shinier_siege',
           'sv_clear_wild','safehouse_shinier','sv_forest_morning',
           'sv_forest_go','sv_forest_intro','sv_deer_met','sv_deer_harm',
           'sr_intro','sr_gate_brazier','sr_gate_bridge','sr_brazier','sr_bridge',
           'sr_mural','ruins_gate_open','ruins_bell_done','ruins_thug_met','sr_altar',
           'ruins_altar_on','sv_s8_noon'],
    enter:'town', town:'shinier', node:'sorahome' },
  /* ══ Stage 9（ver -1095，Ray：「把『我好討厭他』作為 stage8 的結束，
     下一幕是 stage9，做入章節選擇」）══
     落點＝**餐廳**：Stage9 的第一段（`sv_s9_order`，聖皇諭令那一幕）就演在那裡，
     科爾文那一段一收它就原地接上。
     ⚠ 旗只列**擋路的那幾支**（§6.5.8）：這一章要的是「Stage8 整段演完」——
       `sv_s8_home`／`sv_s8_dine`／`sv_s8_corvin` 三支，缺一它就會從中間重演。
     ⚠ `sv_s8_hungry` **也列進來**：不列的話跳進這一章之後走六步，
       諾薇兒會再餓一次（ver -1095 那個 bug 的另一半 —— 章節工具這條路
       `skipIf` 擋得到，但把它插著更直接：那一段本來就算演過了）。 */
  { id:'stage9', name:'Stage 9', sub:i18nT('夏爾村・索菈娜家：聖皇的諭令 → 自由探索（可約會）'),
    stage:9, clockHour:12, named:true,
    flags:['dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2','flight_centipede_met',
           'np_port_arrive','np_clear_church','np_claws_done','safehouse_northport',
           'np_burial','np_burial_done','np_night','np_night_done','np_day3',
           'np_day3_done','np_anya_join','np_dock_ask','np_grave_done','np_depart','np_leave_ok',
           'sv_arrive','sv_evening','sv_night_done','shinier_siege',
           'sv_clear_wild','safehouse_shinier','sv_forest_morning',
           'sv_forest_go','sv_forest_intro','sv_deer_met','sv_deer_harm',
           'sr_intro','sr_gate_brazier','sr_gate_bridge','sr_brazier','sr_bridge',
           'sr_mural','ruins_gate_open','ruins_bell_done','ruins_thug_met','sr_altar',
           'ruins_altar_on','sv_s8_noon',
           'sv_s8_home','sv_s8_hungry','sv_s8_dine','sv_s8_corvin'],
    /* ⚠ 落點＝**索菈娜家**（ver -1098，Ray：「第九章應該要直接從索菈家開始，
       幹嘛從餐廳走回去？」）—— 諭令那一幕就演在那裡（正式流程是閘門
       `sv_s8_to_home` 把人從餐廳三秒黑搬回家，章節工具直接落在終點）。 */
    enter:'town', town:'shinier', node:'sorahome' },

  /* ══⚠⚠⚠ **Stage 10-B ／ 11-B**（ver -1466，Ray：「把二次進入古城設成 Stage10-B，
     把升空追擊那一幕設成 Stage11-B，列入章節選擇」）══════════════════════════
     ⚠⚠ **`-B` 只在 `name` 上，`stage` 仍然是整數**（10／11）：`stage` 是**遊戲邏輯
       的鑰匙**（`getStage()` 的門檻、地圖鎖、`FEATURE_FROM`），它必須比得大小；
       `-B` 是「這一段叫什麼」，那是顯示。兩件事不要合成一個欄位（鐵律 7）。
     ⚠⚠ **主線目前沒有任何一段會 `setStage(10/11)`** —— 東泊那一整段線上跑的還是
       stage 9（同 -1378 那條：「東泊不是第十章」）。所以這兩筆現在是**章節工具的
       落點**，不是「主線已經升到十章」。哪一段負責升章由 Ray 定，定了再把
       `stage:` 寫到那一段的 act 上（同 `sv_s9_order` 的作法）。
     ⚠ 好感給 `renna:40`（＝T3）：**現在它只是「這一章該有的狀態」，不再是一道門**
       —— ver -1489 把那一夜（`ep_night_raid`）的 `needTier:{renna:3}` 拿掉了
       （Ray：「髮飾劇情必跑」），所以好感給多少都演得到。
       留 40 的理由只剩「跳進這一章時，蕾娜的好感本來就該在這個位置」。 */
  { id:'stage10b', name:'Stage 10-B', sub:i18nT('那一夜・二次進入古城（夜襲）→ 追擊王座徘徊者'),
    stage:10, clockHour:21, named:true, aff:{ renna:40 },
    /* ⚠ `bl_night_land` **不插** —— 降落中庭那一段正是這一章要演的第一拍。 */
    flags:['dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2','flight_centipede_met',
           'np_port_arrive','np_clear_church','np_claws_done','safehouse_northport',
           'np_burial','np_burial_done','np_night','np_night_done','np_day3',
           'np_day3_done','np_anya_join','np_dock_ask','np_grave_done','np_depart','np_leave_ok',
           'sv_arrive','sv_evening','sv_night_done','shinier_siege',
           'sv_clear_wild','safehouse_shinier','sv_forest_morning',
           'sv_forest_go','sv_forest_intro','sv_deer_met','sv_deer_harm',
           'sr_intro','sr_gate_brazier','sr_gate_bridge','sr_brazier','sr_bridge',
           'sr_mural','ruins_gate_open','ruins_bell_done','ruins_thug_met','sr_altar',
           'ruins_altar_on','sv_s8_noon',
           'sv_s8_home','sv_s8_hungry','sv_s8_dine','sv_s8_corvin',
           /* S9 → 東泊：諭令演完 → 飛到古城降不下去 → 轉降東泊 */
           'sv_s9_order','belisar_noland_talk','ep_arrive',
           /* 東泊第一天：大學遇蕾娜 → 夜話 → 傍晚 → 翌日 */
           'ep_renna_met','ep_renna_night','ep_evening','ep_day2',
           /* 第二天：走古道 → 進古城 → 祭壇（髮飾被吞）→ 中庭 → 回東泊 */
           /* ⚠ `belisar_seen` ＝古城的 `visitFlag`（`TOWNS.belisar`，進圖就插）。
              ver -1527 補上：漏了它的話，從這幾章跳關直接飛去伊甸古墓會多演
              一句「為什麼偏偏先來這裡……」—— 那是**沒去過古城**才有的分歧
              （`tomb_gate` 的 `skipIf:'belisar_seen'`），而這幾章明明都已經
              走完整條古城線。章節表漏一支旗，分歧就走錯邊，而且**畫面上沒有
              任何錯誤訊息**。⚠ 新增章節時：凡是劇情上「去過某張圖」的，
              那張圖的 `visitFlag` 也要一起給。 */
           'belisar_seen',
           'ep_bel_gorge','ep_bel_sight','ep_bel_enter','bl_foyer_first',
           'bel_hint2','bel_hint3','bel_water','ep_bel_altar','renna_hairpin_lost',
           'ep_bel_court','ep_belisar_done','ep_bel_back',
           /* 那一夜：旅店決定夜襲（插 `ep_hairpin_hunt` ＝任務鎖、
              `belisar_land_ok` ＝古城從此降得下去） */
           'ep_night_raid','ep_hairpin_hunt','belisar_land_ok'],
    enter:'town', town:'belisar', node:'entrance' },

  { id:'stage11b', name:'Stage 11-B', sub:i18nT('升空追擊（上船追）→ 空中戰'),
    stage:11, clockHour:23, named:true, aff:{ renna:40 },
    flags:['dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2','flight_centipede_met',
           'np_port_arrive','np_clear_church','np_claws_done','safehouse_northport',
           'np_burial','np_burial_done','np_night','np_night_done','np_day3',
           'np_day3_done','np_anya_join','np_dock_ask','np_grave_done','np_depart','np_leave_ok',
           'sv_arrive','sv_evening','sv_night_done','shinier_siege',
           'sv_clear_wild','safehouse_shinier','sv_forest_morning',
           'sv_forest_go','sv_forest_intro','sv_deer_met','sv_deer_harm',
           'sr_intro','sr_gate_brazier','sr_gate_bridge','sr_brazier','sr_bridge',
           'sr_mural','ruins_gate_open','ruins_bell_done','ruins_thug_met','sr_altar',
           'ruins_altar_on','sv_s8_noon',
           'sv_s8_home','sv_s8_hungry','sv_s8_dine','sv_s8_corvin',
           /* S9 → 東泊：諭令演完 → 飛到古城降不下去 → 轉降東泊 */
           'sv_s9_order','belisar_noland_talk','ep_arrive',
           /* 東泊第一天：大學遇蕾娜 → 夜話 → 傍晚 → 翌日 */
           'ep_renna_met','ep_renna_night','ep_evening','ep_day2',
           /* 第二天：走古道 → 進古城 → 祭壇（髮飾被吞）→ 中庭 → 回東泊 */
           'belisar_seen',
           'ep_bel_gorge','ep_bel_sight','ep_bel_enter','bl_foyer_first',
           'bel_hint2','bel_hint3','bel_water','ep_bel_altar','renna_hairpin_lost',
           'ep_bel_court','ep_belisar_done','ep_bel_back',
           /* 那一夜：旅店決定夜襲（插 `ep_hairpin_hunt` ＝任務鎖、
              `belisar_land_ok` ＝古城從此降得下去） */
           'ep_night_raid','ep_hairpin_hunt','belisar_land_ok',
           /* 那一夜的古城：降落 → 前廳 → 四場追擊 → 開圖 → 王座戰打完 → 上船追 */
           'bl_night_land','bl_night_foyer','bl_chase1','bl_chase2','bl_chase3',
           'bl_chase4','bl_dragon_seen','bl_night_lionstair','bl_chase_talk3',
           'bl_night_throne','bl_sky_hunt'],
    /* ⚠ `enter:'flight'` ＝進度擺好之後開飛行畫面（同「試飛」那一筆）——
       `openFlight()` 非 resume ⇒ iframe 重載 ⇒ 開機那一刻就讀得到剛插上的
       `bl_sky_hunt`，升空過場跑完才輪諾薇兒那句「一片黑」（ver -1462／-1455）。
       ⚠ **不要插 `bl_night_sky`**：那是空中戰打完的旗，插了 `skyHuntHint` 就不演了。 */
    enter:'flight',
    /* ══⚠⚠⚠ **`enter:'flight'` 一定要給起飛位置**（ver -1472，Ray：「為什麼我讀 11B
       會出現在帝都？莫名其妙」）══
       飛行頁開機的 `restoreFlightPos` 讀 `tivot_flight_ret_v1`，**讀不到就停在 `cam`
       的初始值 ＝ `SAIL_FROM_CAPITAL`（帝都東南的出港位）**。而章節跳關的第一件事
       就是 `newRun()`，它正好把那把鑰匙清掉 ⇒ **必然落在帝都**，而且畫面上不會有
       任何錯誤訊息（看起來就是「莫名其妙跑到帝都」）。
       ⚠ 只寫 `town` 不寫座標：`restoreFlightPos` 會用 `townMapXY()` 去查
         （SETTLEMENTS／PLACES 兩張表都掃）—— 座標的真相留在飛行頁那一份（鐵律 7）。
       ⚠ 這一幕是「上船追」：人是從**貝利薩爾古堡**上空起飛的。 */
    flight:{ town:'belisar' } },

  /* ══⚠⚠⚠ **Stage 12-B**（ver -1517，Ray：「旅店對話定為 stage 12B，
     列入章節選擇」）══════════════════════════════════════════════════════
     ＝ 空中戰打完、髮飾拿回來之後，回東泊旅店的那一段長談（`ep_hairpin_talk`）。
     ⚠⚠ **落點是旅店那一格**，不是廣場 —— 同一版把古城那一段收尾的 `goto`
       改成 `@eastport:inn`（Ray：「把撿完髮飾後的劇情直接接到旅店對話」），
       章節的落點就跟著它走：**跳關與正常流程走到的是同一格**，
       不然這一筆測到的路跟玩家跑的路不一樣（那正是章節工具最沒有用的時候）。
     ⚠⚠ 同 10-B／11-B：**`-B` 只在 `name` 上，`stage` 是整數 12**
       —— `stage` 是遊戲邏輯的鑰匙（要比大小），`-B` 是顯示。
       ⚠ 主線目前一樣**沒有任何一段會 `setStage(12)`**（東泊線上跑的還是 stage 9）
         ⇒ 這一筆現在是**章節工具的落點**，不是「主線已經升到十二章」。
     ⚠ `clockHour:23` ＝那一夜打完回到旅店的深夜。**不可以給 0~6 點** ——
       下一段（安雅溜出房間，`ep_night_anya_out`）的門就是 `hourOfDay:[0,6]`，
       起點若已經過了午夜，長談與那一段會在同一次抵達連著演完，
       中間「守夜・坐兩小時跨過午夜」那一段就整個測不到。
     ⚠ 旗比 11-B 多**三支**，就是空中那一場與它的收尾：
       `bl_night_sky`（空中戰打完）／`bl_night_done`（髮飾奪回來那一段演完，
       ＝這一章的 `need`）／`renna_t4_ok`（那一段最後插的 T4 解鎖，鐵律 9：
       它是那個事件的產物，不給的話蕾娜會莫名其妙封頂在 T3）。
     ⚠⚠ **`ep_hairpin_talk` 不給** —— 那正是這一章要演的第一拍。 */
  { id:'stage12b', name:'Stage 12-B', sub:i18nT('那一夜之後・東泊旅店：長談 →（守夜）安雅溜出房間'),
    stage:12, clockHour:23, named:true, aff:{ renna:40 },
    flags:['dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2','flight_centipede_met',
           'np_port_arrive','np_clear_church','np_claws_done','safehouse_northport',
           'np_burial','np_burial_done','np_night','np_night_done','np_day3',
           'np_day3_done','np_anya_join','np_dock_ask','np_grave_done','np_depart','np_leave_ok',
           'sv_arrive','sv_evening','sv_night_done','shinier_siege',
           'sv_clear_wild','safehouse_shinier','sv_forest_morning',
           'sv_forest_go','sv_forest_intro','sv_deer_met','sv_deer_harm',
           'sr_intro','sr_gate_brazier','sr_gate_bridge','sr_brazier','sr_bridge',
           'sr_mural','ruins_gate_open','ruins_bell_done','ruins_thug_met','sr_altar',
           'ruins_altar_on','sv_s8_noon',
           'sv_s8_home','sv_s8_hungry','sv_s8_dine','sv_s8_corvin',
           /* S9 → 東泊：諭令演完 → 飛到古城降不下去 → 轉降東泊 */
           'sv_s9_order','belisar_noland_talk','ep_arrive',
           /* 東泊第一天：大學遇蕾娜 → 夜話 → 傍晚 → 翌日 */
           'ep_renna_met','ep_renna_night','ep_evening','ep_day2',
           /* 第二天：走古道 → 進古城 → 祭壇（髮飾被吞）→ 中庭 → 回東泊 */
           'belisar_seen',
           'ep_bel_gorge','ep_bel_sight','ep_bel_enter','bl_foyer_first',
           'bel_hint2','bel_hint3','bel_water','ep_bel_altar','renna_hairpin_lost',
           'ep_bel_court','ep_belisar_done','ep_bel_back',
           /* 那一夜：旅店決定夜襲（插 `ep_hairpin_hunt` ＝任務鎖、
              `belisar_land_ok` ＝古城從此降得下去） */
           'ep_night_raid','ep_hairpin_hunt','belisar_land_ok',
           /* 那一夜的古城：降落 → 前廳 → 四場追擊 → 開圖 → 王座戰打完 → 上船追 */
           'bl_night_land','bl_night_foyer','bl_chase1','bl_chase2','bl_chase3',
           'bl_chase4','bl_dragon_seen','bl_night_lionstair','bl_chase_talk3',
           'bl_night_throne','bl_sky_hunt',
           /* 空中戰打完（`bl_night_sky`）→ 古城入口的收尾（`bl_night_done`，
              它的 `goto` 就是這一章的落點）→ 那一段最後插的 T4 解鎖 */
           'bl_night_sky','bl_night_done','renna_t4_ok'],
    enter:'town', town:'eastport', node:'inn' },

  /* ══⚠⚠⚠ **Stage 13-BA-M2 ＝ 那一夜「沒有叫蕾娜、獨自跟上」的隔日**
     （ver -1560，Ray：「在章節選擇加上 Stage13BAM2，起點是旅店隔日，
       前晚沒有叫蕾娜獨自跟上安雅的路線」）══════════════════════════════════
     ⚠⚠ **與 13-BA 是同一個岔路的另一邊**：13-BA 走 M1（敲了蕾娜的門、她跟上、
       隔日有審訊、然後才去雪都）；這一條走 **M2**（自己跟上去）。
     ⚠⚠⚠ **`ep_night_renna`／`ep_m1_route`／`ep_interrogate` 一支都不能給**：
       · `ep_night_renna` 是**分岔的鑰匙**（上城區那兩段靠它分邊）——
         給了就會走成 M1，那正是這一章要避開的那一條。
       · `ep_interrogate` 的 `need` 是 `ep_m1_route`：**M2 本來就沒有隔日審訊**
         （蕾娜沒跟去就沒看到米夏）。給它等於憑空多演一段不屬於這條路的戲。
     ⚠ `ep_m2_route` ＋ `ep_night_mi_done` 要給：前者是「那一夜走的是哪一條」
       （雪都那幾段的分歧判準，ver -1530），後者是「那一夜過完了」。
     ⚠ 落點 `eastport/inn`、`clockHour:8` —— M2 那一段的 `clockToday:8` 本來就把
       時鐘推到隔天早上八點，這一章直接從那一刻開始（＝Ray 說的「旅店隔日」）。
     ⚠⚠ **雪都那一串一支都不給**（`ep_leave_tomb`／`tomb_gate`／`vn_*`）：
       這一章要看的是東泊隔日長什麼樣，不是跳去雪都。
     ⚠ 名字照 Ray 寫的 `Stage13BAM2`；**它的起點比 13-BA 早一站**
       （13-BA 已經到雪都了），不是它的續篇。 */
  /* ver -1741：「12-B・M2 隔日」獨立那一列拿掉 —— 它是 **Stage 13** 的 B・M2 起點，收進 Stage 13 的第二層（見 BA_CHAPTERS）。 */

];

/* ══⚠⚠⚠ **A 路線的四章：10-A／11-A／12-A／13-A**（ver -1725，Ray：「把 A 路線做成
   stage 10-A，始於初入雪都；11-A 始於鏡湖結束古墓開門的門口；12-A 始於古墓第三層；
   13-A 始於走出古墓回到墓門；並把 13-BA／14-BA／15 都刪掉，更新章節表」）══════════

   **A ＝ 先古墓**：S9 諭令 → 飛到墓門（`tomb_gate`）→ 雪都 → 鏡湖・石碑林（`tomb_opened`）
   → 古墓內部 → 出墓 → 雪都旅店合流。四筆的旗是**接上去的**（S9 的底 ＋ 逐站累加），
   不抄一份六十行的清單 —— 改 S9 這四筆自動跟上（鐵律 7）。

   ⚠⚠ **B 路線的旗一支都不給**（`ep_*`／`bl_*`／`bel*`／`belisar_noland_talk`）：
     A 路線的人**還沒去過東泊與古城**，墓門那一段因此走 `until:'ep_belisar_done'` 的 A 版
     （`script/town.js` 的 `tomb_exit_done` 第三個 act）、雪都合流走 A 版。
   ⚠⚠ `stage:` 給 10～13（整數，`-A` 只在名字上，同 10-B／11-B 那條的理由）。
     **真的升段的地方在資料上**：底層梯廳那一段第一拍 `stage:12`（原 15，這一版跟著改號）。
     ⚠ 那一拍只升不降（`story.js` 讀 `line.stage` 時夾 `Math.max`，ver -1725 才真的守住）——
       BA 順序的人走到那裡已經是 13（13-BA-M2），不會被拉回 12。
   ⚠⚠ **-1548 那三筆 13-BA／14-BA／15 已刪**（Ray 這一版指定）：先 B 後 A 的古墓現在
     沒有自己的章節號 —— 要測 BA 順序的古墓就從 **13-BA-M2**（或 12-B）一路玩過去，
     或用分歧面板（它會自己挑最近的一筆當底）。
   ⚠ 好感四人都給 45（T3）：同舊 15 那一筆的理由（`26_nouvellefaint`／`27_rennapull`
     那幾拍要 T3 才演得到）；雪都 M1 的 T4 派生要看就把蕾娜調到 60 以上（後臺改得了）。
   ⚠⚠ **每一章「要測的那一段」的旗都不給**：
     10-A 不給 `vn_arrive`／`free_explore_ravnsdal`（抵達那一段演完才插，`endStoryExplore`）；
     11-A 不給古墓裡任何一支（`tomb_enter` 起）；12-A 不給 `tomb_rejoin`／`tomb_low_arrive`／
     `nou_melted`／`tomb_altar_*`；13-A 不給 `tomb_exit_done`／`tomb_misha_met`／`tomb_done`。
   ⚠ 落點：10-A `ravnsdal/square`（港口廣場＝`entry`）；11-A `tomb/gate`＋`tomb_opened`
     ⇒ 一進去就是「門開了呢。走吧。」；12-A `tomb/landing3`（底層梯廳，-1671 由「三層梯廳」改名
     —— Ray 說的「第三層」就是它）；13-A `tomb/gate`＋`tomb_altar_done` ⇒ 一進去就是出墓那一幕。
   ⚠ 追逐的狀態不進旗標（`tivot_chase_v1`，一輪內），跳關進去追兵是乾淨的。 */
const A_S9 = (CHAPTERS.find(c=>c.id==='stage9')||{}).flags || [];
const A_TO_RAVNSDAL = [ ...A_S9, 'sv_s9_order',
  /* ⭐ 墓門初見 —— 雪都抵達那一段的前置（`need:'tomb_gate'`） */
  'tomb_gate' ];
const A_TO_TOMB = [ ...A_TO_RAVNSDAL,
  /* 雪都 → 鏡湖 → 石碑林（`tomb_opened`：古墓的門從此打得開）→ 尼莫那一段 */
  'vn_arrive','free_explore_ravnsdal','vn_evening','vn_lib_done','vn_night_done','vn_day2','vn_brief',
  'vn_depart','lakestele_found','lk_arrive','lk_steles','lk_nemo_done','tomb_opened' ];
const TOMB_CHASE_DONE = [
  'tomb_enter','tomb_talk','tomb_sealed_in',
  'tomb_hall2_arrive','tomb_gk1_done','tomb_chase_on','tomb_carry',
  'tomb_split','tomb_chase_taunt','tomb_gk1_split','tomb_chase_offer',
];
const A_TO_LANDING3 = [ ...A_TO_TOMB, ...TOMB_CHASE_DONE ];
const A_TO_EXIT = [ ...A_TO_LANDING3,
  /* 底層梯廳會合 → 熔斷 → 祭壇終戰打完（`tomb_altar_done` 是祭壇那一段的 flag） */
  'tomb_low_arrive','tomb_rejoin','nou_melted','tomb_altar_on','tomb_altar_done' ];
const A_AFF = { renna:45, nouvelle:45, sorana:45, anya:45 };
/* ver -1741：`H_VARIANTS` 拿掉 —— H／非 H 併進 Stage 13 的第二層（見 BA_CHAPTERS 的 `stage13`）。 */
const A_CHAPTERS = [
  { id:'stage10a', name:'Stage 10-A', sub:i18nT('先 A：諭令 → 墓門初見 → **初入雪都**（→ 鏡湖）'),
    stage:10, clockHour:10, named:true, aff:A_AFF, flags:A_TO_RAVNSDAL,
    enter:'town', town:'ravnsdal', node:'square' },
  { id:'stage11a', name:'Stage 11-A', sub:i18nT('先 A：鏡湖・石碑林開門 → **古墓門口**（初入古墓）'),
    stage:11, clockHour:10, named:true, aff:A_AFF, flags:A_TO_TOMB,
    enter:'town', town:'tomb', node:'gate' },
  { id:'stage12a', name:'Stage 12-A', sub:i18nT('先 A：**古墓第三層**（底層梯廳）：會合 → 熔斷 → 祭壇終戰'),
    stage:12, clockHour:10, named:true, aff:A_AFF, flags:A_TO_LANDING3,
    enter:'town', town:'tomb', node:'landing3' },
  /* ══ Stage 13（ver -1732，Ray：「stage 13-A／13-BAM1／13-BAM2 始於古墓出口，可選 H 或非 H；
     加入 stage 14 章始於 13 章結束後的飛行地圖」）══
     三條路線都從**走出古墓回到墓門**那一刻起（`tomb_altar_done` 已插、`tomb_exit_done` 沒插 ⇒
     一落地就演出墓那一幕，版本由路線旗選）。`variants` ＝章節鈕的第二層（`main.js` 的 chapterBtn）：
     H ＝ 第三層那一拍蕾娜「……嗯。謝謝你。」插的 `tomb_h_route`（抱著走的那一條），非 H 不插。
     ⚠ B 路線的底接「12-B・M2 隔日」那一筆（B_COMMON），M1／M2 的尾各自列；A 路線的尾
       （雪都→鏡湖→古墓）是 `A_TAIL`。三筆都是接上去的，不抄清單（鐵律 7）。 */
];
/* B 路線的底 ＝ 東泊隔日那一筆去掉 M2 的尾（那四支各路線自己列） */
const B_COMMON = ((CHAPTERS.find(c=>c.id==='stage12b')||{}).flags||[]).slice();   // ver -1741：＝12-B 那一筆（長談之前）
const B_M1_TAIL = ['ep_hairpin_talk','ep_night_anya_out','ep_night_renna','ep_m1_route',
                   'ep_night_mi_done','ep_interrogate','free_explore_eastport','ep_leave_tomb'];
/* 那一夜演完、隔日還沒開始（ver -1741，Stage 13 的 B・M1／M2 起點用） */
const B_M1_NIGHT = ['ep_hairpin_talk','ep_night_anya_out','ep_night_renna','ep_m1_route','ep_night_mi_done'];
const B_M2_NIGHT = ['ep_hairpin_talk','ep_night_anya_out','ep_m2_route','ep_night_mi_done'];
const B_M2_TAIL = ['ep_hairpin_talk','ep_night_anya_out','ep_m2_route','ep_night_mi_done',
                   'free_explore_eastport','ep_leave_tomb'];   // -1726 起 M2 也有自由探索與離店簡報
/* A 路線在 S9 之後的那一串（墓門初見 → 雪都 → 鏡湖 → 古墓內部 → 祭壇打完） */
const A_TAIL = A_TO_EXIT.filter(f=>!A_S9.includes(f) && f!=='sv_s9_order');
const BA_M1_EXIT = [ ...B_COMMON, ...B_M1_TAIL, ...A_TAIL ];
const BA_M2_EXIT = [ ...B_COMMON, ...B_M2_TAIL, ...A_TAIL ];
/* Stage 22 的起始旗（ver -2320 抽出來：Stage 23 接著它再加孤舟島那一段，同一份不要抄兩次）。 */
const CH22_FLAGS = [ ...BA_M1_EXIT, 'tomb_exit_done','tomb_misha_met','tomb_done','vn_after_tomb',
            's14_flight_talk','ss_arrive','ss_cityhall','ss_4pm','ss_inn_merge',
            'ss_slum_anya','ss_slum_nou','ss_slum_sor','ss_anya_after','ss_nou_after','ss_sor_resolve',
            'ss_raid_go','ss_lodge_seen','ss_lodge_done','ss_avenue_done','ss_carriage_done',
            'ss_forecourt_done','ss_hall_done','ss_raid_done','ss_raid_home','ss_depart','ss_depart_talk','nofly_lifted',
            'mapcard_dunmor','dm_arrive','dm_gate_done','dm_cairn_call','dm_altar_first',
            'dunmor_lit_ossuary','dunmor_lit_cairn','dunmor_lit_kingsbarrow','dunmor_lit_brochtop',
            'uc_updraft','uc_isles','uc_gate_found','uc_river','uc_bug_won','uc_bug_post','uc_treedragon_won','uc_drg_post','uc_altar_done','dm_altar_done','cr_flight_talk','cr_chase','cr_return',
            'mapcard_capital','inn_seen_capital_inn','town_capital_inn','town_kind_inn',
            'inn_wait','inn_missed','cap_dream','inn_tip_sit','inn_tip_knock','inn_tip_sleep',
            'cr_inn_raid','cap_raid','cap_clear_inn','cap_clear_uptown','cap_clear_square','cap_clear_oldtown','cr_dock',
            'vf_arrive','vf_manor','mapcard_verafond',
            'vf_inn','vf_raid','vf_day','vf_3days','vf_molly','vf_gate','li_depart_talk' ];
const BA_CHAPTERS = [
  /* ══⚠⚠ **Stage 13 一列，分支全在第二層**（ver -1741，Ray：「stage 12BM2 應該作 13，S13 分支做入選單」
     「因為還有 H 可能並存，所以 M1H M2H 都要列」）══
     第二層每一項用 `over`（整份覆寫：旗／落點／時刻／好感）—— 各分支的起點不在同一張圖上，只加旗不夠。
     ⚠ B・M1／B・M2 隔日＝東泊旅店早上八點（M1 接審訊、M2 接離店簡報，那兩段的第一拍就是升 13 的拍）。
     ⚠ 古墓出口那幾項照舊（A／BA・M1／BA・M2 × H／非 H）。 */
  { id:'stage13', name:'Stage 13', sub:i18nT('東泊隔日（B・M1／M2）或 古墓出口（A／BA × M × H）'),
    stage:13, clockHour:10, named:true, aff:A_AFF, flags:A_TO_EXIT,
    enter:'town', town:'tomb', node:'gate',
    variants:[
      { label:i18nT('B・M1：東泊旅店隔日'), sub:i18nT('審訊'),
        over:{ flags:[ ...B_COMMON, ...B_M1_NIGHT ], town:'eastport', node:'inn', clockHour:8, aff:{ renna:40 } } },
      { label:i18nT('B・M2：東泊旅店隔日'), sub:i18nT('離店簡報（原「12-B・M2 隔日」）'),
        over:{ flags:[ ...B_COMMON, ...B_M2_NIGHT ], town:'eastport', node:'inn', clockHour:8, aff:{ renna:40 } } },
      { label:i18nT('A：古墓出口'),      sub:i18nT('非 H'), over:{ flags:[ ...A_TO_EXIT ] } },
      { label:i18nT('A：古墓出口・H'),    sub:i18nT('插 tomb_h_route'), over:{ flags:[ ...A_TO_EXIT, 'tomb_h_route' ] } },
      { label:i18nT('BA・M1：古墓出口'),  sub:i18nT('非 H'), over:{ flags:[ ...BA_M1_EXIT ] } },
      { label:i18nT('BA・M1H：古墓出口'), sub:i18nT('插 tomb_h_route'), over:{ flags:[ ...BA_M1_EXIT, 'tomb_h_route' ] } },
      { label:i18nT('BA・M2：古墓出口'),  sub:i18nT('非 H'), over:{ flags:[ ...BA_M2_EXIT ] } },
      { label:i18nT('BA・M2H：古墓出口'), sub:i18nT('插 tomb_h_route'), over:{ flags:[ ...BA_M2_EXIT, 'tomb_h_route' ] } },
    ] },
  /* Stage 14：13 章結束（雪都旅店合流演完、自由探索、出航）之後的飛行地圖。
     底用 BA・M1（三條路合流後只差 `ep_m2_route` 那一支影響蕾娜的路線）；
     `flight:{town:'ravnsdal'}` ＝從雪都的出港位起飛（同讀檔接回飛行那把鑰匙）。 */
  { id:'stage14', name:'Stage 14', sub:i18nT('合流 → 往聖索菲亞（從雪都出航，起飛就演出航對白）'),
    stage:14, clockHour:10, named:true, aff:A_AFF,
    flags:[ ...BA_M1_EXIT, 'tomb_exit_done','tomb_misha_met','tomb_done','vn_after_tomb' ],
    enter:'flight', flight:{ town:'ravnsdal' } },
  /* ══ Stage 15（ver -1860，Ray：「stage 14 結束後沒能接上 15」＝選單上沒有這一章）══
     起點＝**救回蘿法那一幕**（ver -1850 定的 Stage 15 開頭）：聖索菲亞整段＋里朋莊園都演完、
     被帶回旅店的那一刻 —— 一跳進來旅店就演 `ss_raid_home`（演完插 `ss_depart`，出航往羅賽爾）。
     ⚠ 旗只列「會擋路／會重播」的那幾支：約會（`ss_date_*`）不給，那是自由探索的事。 */
  { id:'stage15', name:'Stage 15', sub:i18nT('聖索菲亞：救回蘿法 → 出航往羅賽爾廢城'),
    stage:15, clockHour:22, named:true, aff:A_AFF,
    flags:[ ...BA_M1_EXIT, 'tomb_exit_done','tomb_misha_met','tomb_done','vn_after_tomb',
            's14_flight_talk','ss_arrive','ss_cityhall','ss_4pm','ss_inn_merge',
            'ss_slum_anya','ss_slum_nou','ss_slum_sor','ss_anya_after','ss_nou_after','ss_sor_resolve',
            'ss_raid_go','ss_lodge_seen','ss_lodge_done','ss_avenue_done','ss_carriage_done',
            'ss_forecourt_done','ss_hall_done','ss_raid_done' ],
    enter:'town', town:'santasofia', node:'inn' },
  /* ══ Stage 16（12-14 改，A.L.「羅賽爾廢城劇本作廢」）══
     起點＝**聖索菲亞起飛、出航對白（開大地圖標深淵樹海、解除禁航）演完** —— 往深淵樹海飛就接
     上升氣流 → 阿爾尼塔／阿爾尼蘭島 → 感知找入口 → 地下古城（flight 的 UC_STORY）→ 祭壇平台起是主線 scene `uc_altar`。
     ⚠ 舊版（-2004）落在羅賽爾廢城主祭壇，已作廢。 */
  { id:'stage16', name:'Stage 16', sub:i18nT('往深淵樹海：上升氣流 → 雙子島 → 地下古城 → 深淵樹海（米夏）'),
    stage:16, clockHour:10, named:true, aff:A_AFF,
    flags:[ ...BA_M1_EXIT, 'tomb_exit_done','tomb_misha_met','tomb_done','vn_after_tomb',
            's14_flight_talk','ss_arrive','ss_cityhall','ss_4pm','ss_inn_merge',
            'ss_slum_anya','ss_slum_nou','ss_slum_sor','ss_anya_after','ss_nou_after','ss_sor_resolve',
            'ss_raid_go','ss_lodge_seen','ss_lodge_done','ss_avenue_done','ss_carriage_done',
            'ss_forecourt_done','ss_hall_done','ss_raid_done','ss_raid_home','ss_depart',
            'ss_depart_talk','nofly_lifted' ],
    enter:'flight', flight:{ town:'santasofia' } },
  /* ══ Stage 17（ver -2107，Ray：「加入 stage17，從米夏戰後從廢城升空開始」「加入章節列表」）══
     起點＝**主祭壇（米夏戰）演完、從羅賽爾廢城起飛** —— 一進飛行畫面升空完就演返回帝都的飛行對白
     （flight 的 `crFlightMaybe`）→ 開大地圖標帝都 → 降落帝都廣場演 `cr_return`（script/town.js 的 CAP_RETURN）。
     ⚠ 旗＝Stage 16 那一份＋`dm_altar_done`（主祭壇那一段本身）。 */
  { id:'stage17', name:'Stage 17', sub:i18nT('深淵樹海升空 → 返回帝都（米夏戰之後）'),
    stage:17, clockHour:14, named:true, aff:A_AFF,
    flags:[ ...BA_M1_EXIT, 'tomb_exit_done','tomb_misha_met','tomb_done','vn_after_tomb',
            's14_flight_talk','ss_arrive','ss_cityhall','ss_4pm','ss_inn_merge',
            'ss_slum_anya','ss_slum_nou','ss_slum_sor','ss_anya_after','ss_nou_after','ss_sor_resolve',
            'ss_raid_go','ss_lodge_seen','ss_lodge_done','ss_avenue_done','ss_carriage_done',
            'ss_forecourt_done','ss_hall_done','ss_raid_done','ss_raid_home','ss_depart','ss_depart_talk','nofly_lifted',
            'mapcard_dunmor','dm_arrive','dm_gate_done','dm_cairn_call','dm_altar_first',
            'dunmor_lit_ossuary','dunmor_lit_cairn','dunmor_lit_kingsbarrow','dunmor_lit_brochtop',
            'uc_updraft','uc_isles','uc_gate_found','uc_river','uc_bug_won','uc_bug_post','uc_treedragon_won','uc_drg_post','uc_altar_done','dm_altar_done' ],
    enter:'flight', flight:{ x:510*20, y:702*20 } },   // 深淵樹海上空（12-15 A.L.）＝ uc_story.js 的 UC_CROWN_XY ×20
  /* ══ Stage 17 帝都廣場（ver -2198，Ray：「要開給我廣場戲」）══ 跳過飛行段，直接在攝政王廣場演返回帝都
     （`cr_chase` 前半）→ 廣場往下通帝都外郊 → 廢風車演後半（`cr_return`）。旗＝Stage 17 那一份＋`cr_flight_talk`。 */
  { id:'stage17sq', name:i18nT('Stage 17　帝都廣場'), sub:i18nT('返回帝都：廣場 → 追安雅出城（帝都外郊）→ 廢風車'),
    stage:17, clockHour:15, named:true, aff:A_AFF,
    flags:[ ...BA_M1_EXIT, 'tomb_exit_done','tomb_misha_met','tomb_done','vn_after_tomb',
            's14_flight_talk','ss_arrive','ss_cityhall','ss_4pm','ss_inn_merge',
            'ss_slum_anya','ss_slum_nou','ss_slum_sor','ss_anya_after','ss_nou_after','ss_sor_resolve',
            'ss_raid_go','ss_lodge_seen','ss_lodge_done','ss_avenue_done','ss_carriage_done',
            'ss_forecourt_done','ss_hall_done','ss_raid_done','ss_raid_home','ss_depart','ss_depart_talk','nofly_lifted',
            'mapcard_dunmor','dm_arrive','dm_gate_done','dm_cairn_call','dm_altar_first',
            'dunmor_lit_ossuary','dunmor_lit_cairn','dunmor_lit_kingsbarrow','dunmor_lit_brochtop',
            'uc_updraft','uc_isles','uc_gate_found','uc_river','uc_bug_won','uc_bug_post','uc_treedragon_won','uc_drg_post','uc_altar_done','dm_altar_done','cr_flight_talk' ],
    enter:'town', town:'capital', node:'square' },
  /* ══ Stage 18（ver -2125，Ray：「時間鎖在晚上 11:00，始於安雅偷溜被主角逮到」「加入章節選擇」）══
     起點＝**帝都旅店・安雅偷溜**（`CR_INN_RAID` 第一拍，`stage:18`＋`clockSet:23`）——返回帝都那一段演完、走回旅店那一刻。
     ⚠ 旗＝Stage 17 那一份＋飛行段／返回帝都（`cr_flight_talk`／`cr_return`）＋旅店初見那一組（同下面衛士戰測試入口）。 */
  { id:'stage18', name:'Stage 18', sub:i18nT('帝都旅店 23:00：安雅偷溜 → 科爾文來襲 → 一路打到碼頭（愛里歐）'),
    stage:18, clockHour:23, named:true, aff:A_AFF,
    flags:[ ...BA_M1_EXIT, 'tomb_exit_done','tomb_misha_met','tomb_done','vn_after_tomb',
            's14_flight_talk','ss_arrive','ss_cityhall','ss_4pm','ss_inn_merge',
            'ss_slum_anya','ss_slum_nou','ss_slum_sor','ss_anya_after','ss_nou_after','ss_sor_resolve',
            'ss_raid_go','ss_lodge_seen','ss_lodge_done','ss_avenue_done','ss_carriage_done',
            'ss_forecourt_done','ss_hall_done','ss_raid_done','ss_raid_home','ss_depart','ss_depart_talk','nofly_lifted',
            'mapcard_dunmor','dm_arrive','dm_gate_done','dm_cairn_call','dm_altar_first',
            'dunmor_lit_ossuary','dunmor_lit_cairn','dunmor_lit_kingsbarrow','dunmor_lit_brochtop',
            'uc_updraft','uc_isles','uc_gate_found','uc_river','uc_bug_won','uc_bug_post','uc_treedragon_won','uc_drg_post','uc_altar_done','dm_altar_done','cr_flight_talk','cr_chase','cr_return',
            'mapcard_capital','inn_seen_capital_inn','town_capital_inn','town_kind_inn',
            'inn_wait','inn_missed','cap_dream','inn_tip_sit','inn_tip_knock','inn_tip_sleep' ],
    enter:'town', town:'capital', node:'inn' },
  /* ══ Stage 19（ver -2125，Ray：「轉 stage19 強制從帝都升空」）══ 碼頭戰演完、從帝都起飛那一刻。
     ⚠ 旗＝Stage 18 那一份＋整段帝都追擊戰（`cr_inn_raid`／`cap_raid`／四場城鎮戰／`cr_dock`）。 */
  { id:'stage19', name:'Stage 19', sub:i18nT('碼頭戰之後：從帝都起飛（往薇拉馮德）'),
    stage:19, clockHour:23, named:true, aff:A_AFF,
    flags:[ ...BA_M1_EXIT, 'tomb_exit_done','tomb_misha_met','tomb_done','vn_after_tomb',
            's14_flight_talk','ss_arrive','ss_cityhall','ss_4pm','ss_inn_merge',
            'ss_slum_anya','ss_slum_nou','ss_slum_sor','ss_anya_after','ss_nou_after','ss_sor_resolve',
            'ss_raid_go','ss_lodge_seen','ss_lodge_done','ss_avenue_done','ss_carriage_done',
            'ss_forecourt_done','ss_hall_done','ss_raid_done','ss_raid_home','ss_depart','ss_depart_talk','nofly_lifted',
            'mapcard_dunmor','dm_arrive','dm_gate_done','dm_cairn_call','dm_altar_first',
            'dunmor_lit_ossuary','dunmor_lit_cairn','dunmor_lit_kingsbarrow','dunmor_lit_brochtop',
            'uc_updraft','uc_isles','uc_gate_found','uc_river','uc_bug_won','uc_bug_post','uc_treedragon_won','uc_drg_post','uc_altar_done','dm_altar_done','cr_flight_talk','cr_chase','cr_return',
            'mapcard_capital','inn_seen_capital_inn','town_capital_inn','town_kind_inn',
            'inn_wait','inn_missed','cap_dream','inn_tip_sit','inn_tip_knock','inn_tip_sleep',
            'cr_inn_raid','cap_raid','cap_clear_inn','cap_clear_uptown','cap_clear_square','cap_clear_oldtown','cr_dock' ],
    enter:'flight', flight:{ town:'capital' } },
  /* ══ Stage 20 薇拉馮德（ver -2208 接上；-2209 Ray：「薇拉馮德是 stage20」）══ 跳過飛行段，直接進圓環廣場演抵達
     （那一段插 stage 20）→ 莊園（大門＋大廳）→ 旅店 → 敲蕾娜的門（T2 以下一句／T3 以上夜談）。旗＝Stage 19 那一份。 */
  { id:'stage20', name:'Stage 20', sub:i18nT('薇拉馮德：抵達 → 莊園（亞隆／阿爾伯特／茉莉）'),
    stage:19, clockHour:10, named:true, aff:A_AFF,
    flags:[ ...BA_M1_EXIT, 'tomb_exit_done','tomb_misha_met','tomb_done','vn_after_tomb',
            's14_flight_talk','ss_arrive','ss_cityhall','ss_4pm','ss_inn_merge',
            'ss_slum_anya','ss_slum_nou','ss_slum_sor','ss_anya_after','ss_nou_after','ss_sor_resolve',
            'ss_raid_go','ss_lodge_seen','ss_lodge_done','ss_avenue_done','ss_carriage_done',
            'ss_forecourt_done','ss_hall_done','ss_raid_done','ss_raid_home','ss_depart','ss_depart_talk','nofly_lifted',
            'mapcard_dunmor','dm_arrive','dm_gate_done','dm_cairn_call','dm_altar_first',
            'dunmor_lit_ossuary','dunmor_lit_cairn','dunmor_lit_kingsbarrow','dunmor_lit_brochtop',
            'uc_updraft','uc_isles','uc_gate_found','uc_river','uc_bug_won','uc_bug_post','uc_treedragon_won','uc_drg_post','uc_altar_done','dm_altar_done','cr_flight_talk','cr_chase','cr_return',
            'mapcard_capital','inn_seen_capital_inn','town_capital_inn','town_kind_inn',
            'inn_wait','inn_missed','cap_dream','inn_tip_sit','inn_tip_knock','inn_tip_sleep',
            'cr_inn_raid','cap_raid','cap_clear_inn','cap_clear_uptown','cap_clear_square','cap_clear_oldtown','cr_dock' ],
    enter:'town', town:'verafond', node:'square' },
  /* ══ Stage 21 薇拉馮德旅店（ver -2270，Ray：「把章節拆成 stage21 從回到旅店開始」）══ 莊園演完 `goto:'inn'`＋`clockToday:20` 的那一刻：
     旅店那一段（vf_inn）第一拍插 stage 21 → 敲蕾娜的門（夜談 → 夜襲）或直接睡（夜襲）→ 尼莫戰 → 亞隆收場。旗＝Stage 20 那一份＋抵達／莊園。 */
  { id:'stage21', name:'Stage 21', sub:i18nT('薇拉馮德旅店：蕾娜夜談／直接睡 → 第四課夜襲（尼莫戰）→ 亞隆'),
    stage:21, clockHour:20, named:true, aff:A_AFF,   // ver -2273：寫 21（選「跳劇情」時旅店那一段不演，不寫的話會停在 20）
    flags:[ ...BA_M1_EXIT, 'tomb_exit_done','tomb_misha_met','tomb_done','vn_after_tomb',
            's14_flight_talk','ss_arrive','ss_cityhall','ss_4pm','ss_inn_merge',
            'ss_slum_anya','ss_slum_nou','ss_slum_sor','ss_anya_after','ss_nou_after','ss_sor_resolve',
            'ss_raid_go','ss_lodge_seen','ss_lodge_done','ss_avenue_done','ss_carriage_done',
            'ss_forecourt_done','ss_hall_done','ss_raid_done','ss_raid_home','ss_depart','ss_depart_talk','nofly_lifted',
            'mapcard_dunmor','dm_arrive','dm_gate_done','dm_cairn_call','dm_altar_first',
            'dunmor_lit_ossuary','dunmor_lit_cairn','dunmor_lit_kingsbarrow','dunmor_lit_brochtop',
            'uc_updraft','uc_isles','uc_gate_found','uc_river','uc_bug_won','uc_bug_post','uc_treedragon_won','uc_drg_post','uc_altar_done','dm_altar_done','cr_flight_talk','cr_chase','cr_return',
            'mapcard_capital','inn_seen_capital_inn','town_capital_inn','town_kind_inn',
            'inn_wait','inn_missed','cap_dream','inn_tip_sit','inn_tip_knock','inn_tip_sleep',
            'cr_inn_raid','cap_raid','cap_clear_inn','cap_clear_uptown','cap_clear_square','cap_clear_oldtown','cr_dock',
            'vf_arrive','vf_manor','mapcard_verafond' ],
    enter:'town', town:'verafond', node:'inn' },
  /* ══ Stage 22 孤舟島（ver -2303，Ray：「22章沒進章節列表」）══ 跳過飛行段，直接進島心廣場演抵達
     （那一段插 stage 22）→ 六號船塢 → 自由探索（旅舍敲門：索菈娜房內）。旗＝Stage 21 那一份＋薇拉馮德整段＋出航對話。 */
  { id:'stage22', name:'Stage 22', sub:i18nT('孤舟島：抵達 → 六號船塢（胡安）→ 自由探索'),
    stage:21, clockHour:10, named:true, aff:A_AFF,
    flags:CH22_FLAGS,
    enter:'town', town:'loneisle', node:'plaza' },
  /* ══ Stage 23 溫斯摩爾港（ver -2320，Ray：「開成 stage 23 列入章節列表」）══ 跳過離島與南天的霸王，直接進碼頭演抵達
     （那一段插 stage 23）→ 自由行動（旅館敲門約人）→ 17:00 依約會對象通知 → 市政廳。旗＝Stage 22 那一份＋孤舟島整段＋離島＋南天的霸王。 */
  { id:'stage23', name:'Stage 23', sub:i18nT('溫斯摩爾港：抵達（阿什弗德）→ 自由行動 → 17:00 米夏攻城'),
    stage:22, clockHour:10, named:true, aff:A_AFF,
    flags:[ ...CH22_FLAGS,
            'li_arrive','li_sor_room','li_6days','li_refit','li_hunt_talk','li_lord1_talk',
            'li_lord1','li_lord2','li_lord3','li_lord4','li_report','sorana_t4_ok','li_leave_talk','li_south' ],
    enter:'town', town:'winsmoor', node:'dock' },   // ver -2322：抵達在碼頭
  /* ══ 帝都・教廷衛士戰（ver -2043，Ray：「劇情還沒推到，但是先把帝都戰處理一下」）══ 測試入口：
     落在旅店、插 `cap_raid` ⇒ 一進來就打第一場（旅店 → 上街區 → 廣場結算 → 舊街區）。
     旗與好感照 Stage 16（劇情接上之前，這一段在哪一章還沒定）；旅店的初見／夢都當成看過。 */
  { id:'capraid', name:i18nT('帝都・教廷衛士戰'), sub:i18nT('測試：旅店 → 上街區 → 廣場（結算）→ 舊街區'),
    stage:16, clockHour:23, named:true, aff:A_AFF,
    flags:[ 'cap_raid','mapcard_capital','inn_seen_capital_inn','town_capital_inn','town_kind_inn',
            'inn_wait','inn_missed','cap_dream','inn_tip_sit','inn_tip_knock','inn_tip_sleep' ],
    enter:'town', town:'capital', node:'inn' },
  /* ══ 溫斯摩爾港・城鎮版（ver -2221，Ray：「先把溫斯摩爾港的城鎮接好，開給我進去走走」）══ 測試入口：
     這座城還沒有劇情，落在中央廣場、早上 10 點（店都開著）。好感照 A 線那一組（不影響這座城）。 */
  { id:'winsmoortown', name:i18nT('溫斯摩爾港・城鎮'), sub:i18nT('測試：城鎮版 12 格走走看（無劇情）'),
    stage:16, clockHour:10, named:true, aff:A_AFF,
    flags:[ 'mapcard_winsmoor','inn_tip_sit','inn_tip_knock','inn_tip_sleep' ],
    enter:'town', town:'winsmoor', node:'square' },
];
/* 插在 Stage 9 之後，選單才是 9 → 10-A…12-A → 10-B…12-B → 13 → 14 的順序。 */
CHAPTERS.splice(CHAPTERS.findIndex(c=>c.id==='stage9')+1, 0, ...A_CHAPTERS);
CHAPTERS.push(...BA_CHAPTERS);

/* ══⚠⚠⚠ **腳本測試鈕的落點**（ver -1381，Ray：「在首頁先放一個腳本測試鈕，
   現在先設在東珀，以後每個探索地圖要測試就設在那」）══════════════════════
   首頁那顆「腳本測試」按下去就跳到**這裡設定的地方**。要測別張圖就**只改這一筆**
   —— 這是它與「章節」那張表的分野：

     `CHAPTERS`   ＝ 真的章節清單（S0~S9），是**遊戲的結構**，不會為了測試而動。
     `SCRIPT_TEST` ＝ **現在正在測哪一張探索地圖**，是**工作狀態**，隨時重指。

   ⚠⚠ ver -1378 曾經把東泊做成 `CHAPTERS` 的「Stage 10」——**那是錯的**：
     東泊不是第十章（它線上跑的是 stage 8），而且下次要測別張圖時，那張表就會
     長出一排根本不是章節的東西（鐵律 7：一張表一個意思）。
   ⚠⚠ **形狀就是一筆 CHAPTERS**，執行走**同一支** `startChapter`（鐵律 8，同
     `FLIGHT_TEST`）—— 補給、名字、旗、stage、時鐘那一整套不必再寫一遍。
   ⚠ 它與章節跳關一樣是**破壞性**的（`startChapter` 開頭就 `newRun()`），
     而且只有 `body.testmode` 看得到那顆鈕（§6.9 的白名單：**新鈕預設安全**）。

   ── 現在設在：**雪都瓦恩霍姆・中心區（進圖書館前）**（ver -1551，Ray：
        「把場景移到進圖書館前，我自己跑一次確認差分」）──

   ⚠⚠⚠ 要測的是 **ver -1550 索菈娜唸報告那六句的 `Sorana_SI_read`**：
     站在中心區，**往上走一格就是圖書館**，走進去那一整段（評鑑報告）就開演。
   ⚠⚠ **`vn_lib_done` 不給**（那正是要測的那一段）；**`vn_evening` 要給** ——
     它是圖書館那一段的 `need`，而且它自己是一道**六點的閘門**（`hourOfDay:[18,24]`
     ＋ `goto:'inn'`）：不給的話一走動就被抓回旅店，永遠進不了圖書館。
   ⚠ `clockHour:18` ＝六點那一段剛演完的時刻（旗已經給了，閘門不會再觸發）。
   ⚠ `mapcard_ravnsdal` 給了 —— 他在城裡已經逛了一整天，不要再彈一次圖名卡。
   ⚠ 圖書館**沒有 `hours`**（不會打烊），所以 18:00 走得進去。
   ⚠⚠ 底是 **`CHAPTERS` 的 `stage13ba`**（先 B 後 A・M1）那一串，再補上
     ①雪都抵達那三支 ②舊落點留下來的生活類旗（`ruin_a_found`／`got_Shotgun_Dragon`／
     `inn_tip_*`／東泊那三支記帳）—— **巡場吃的是這一份**（見下面那一段），
     少了它們巡場會退回「沒逛過」的狀態。

   ── 上一筆（貝利薩爾遺址・古城中庭）留著當範例 ──
   `stage:8, clockHour:9, town:'belisar', node:'entrance'`，旗給到 `ep_day2` 為止、
   **`ep_bel_enter` 以後一支都不給**（那是要測的內容）。

   **要改測別張圖**：換 `town`（＋需要的話 `node`／`clockHour`／`stage`），
   並把 `flags` 調成「那一段**之前**」的狀態 —— 要測的那幾支旗**不要給**。 */
export const SCRIPT_TEST = {
  id:'scripttest', name:i18nT('腳本測試'),
  sub:i18nT('雪都・中心區 →（往上）圖書館：評鑑報告（測索菈娜唸報告的差分）'),
  stage:13, clockHour:18, named:true, aff:{ renna:40 },
  flags:['dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2','flight_centipede_met',
           'np_port_arrive','np_clear_church','np_claws_done','safehouse_northport',
           'np_burial','np_burial_done','np_night','np_night_done','np_day3',
           'np_day3_done','np_anya_join','np_dock_ask','np_grave_done','np_depart','np_leave_ok',
           'sv_arrive','sv_evening','sv_night_done','shinier_siege',
           'sv_clear_wild','safehouse_shinier','sv_forest_morning',
           'sv_forest_go','sv_forest_intro','sv_deer_met','sv_deer_harm',
           'sr_intro','sr_gate_brazier','sr_gate_bridge','sr_brazier','sr_bridge',
           'sr_mural','ruins_gate_open','ruins_bell_done','ruins_thug_met','sr_altar',
           'ruins_altar_on','sv_s8_noon',
           'sv_s8_home','sv_s8_hungry','sv_s8_dine','sv_s8_corvin',
           'sv_s9_order','belisar_noland_talk','ep_arrive',
           'ep_renna_met','ep_renna_night','ep_evening','ep_day2',
           'belisar_seen',
           'ep_bel_gorge','ep_bel_sight','ep_bel_enter','bl_foyer_first',
           'bel_hint2','bel_hint3','bel_water','ep_bel_altar','renna_hairpin_lost',
           'ep_bel_court','ep_belisar_done','ep_bel_back',
           'ep_night_raid','ep_hairpin_hunt','belisar_land_ok',
           'bl_night_land','bl_night_foyer','bl_chase1','bl_chase2','bl_chase3',
           'bl_chase4','bl_dragon_seen','bl_night_lionstair','bl_chase_talk3',
           'bl_night_throne','bl_sky_hunt',
           'bl_night_sky','bl_night_done','renna_t4_ok',
           /* ── B route 的尾（旅店長談 → 守夜 → M1 → 隔日審訊 → 走出旅店）── */
           'ep_hairpin_talk','ep_night_anya_out','ep_night_renna','ep_m1_route',
           'ep_night_mi_done','ep_interrogate','free_explore_eastport','ep_leave_tomb',
       /* 舊落點留下來的生活類旗：瓦努努已開、帝都打靶拿過龍息、
              旅店三則說明學過了、東泊那三支「踏進過」的記帳（巡場吃得到） */
           'sv_s9_leave','ruin_a_found','got_Shotgun_Dragon',
           'inn_tip_knock','inn_tip_sit','inn_tip_sleep',
           'eastport_seen','mapcard_eastport','inn_seen_eastport_inn',
           /* ══ 雪都：抵達演過了、六點那一段也演過了 ══
              ⚠ `vn_lib_done` **不給** —— 那就是要測的那一段。 */
           'tomb_gate','vn_arrive','free_explore_ravnsdal','mapcard_ravnsdal','vn_evening'],
  enter:'town', town:'ravnsdal', node:'midtown' };
/* ⚠ ver -1410：`tourFlags`（-1396 手寫的貝利薩爾跳過清單）**已移除** ——
   巡場現在用 `town.storyFlagsOf(圖)` 從資料掃，涵蓋每一張圖，換圖不必手改。 */

/* ══⚠⚠ **章節的「無劇情」**（ver -1734，Ray：「分歧跟巡場鈕可以拿掉，在章節選擇裡多一個
   無劇情選項」）—— 取代 -1396／-1410 的「巡場」（`tourSpec`）══
   底＝**那一章自己的旗**（不再拿 `SCRIPT_TEST` 當底），再加兩件：
   | 要什麼 | 誰做的 |
   |---|---|
   | **沒有怪** | `safehouse_<城>`（由 `townId` 推，見 `town.safehouseFlag`） |
   | **劇情不演** | `town.storyFlagsOf(城)` **整組加上去＝當成演過了** |
   ⚠ 落點照章節的 `town`／`node`。⚠ 這仍是**破壞性**的（`startChapter` 開頭就 `newRun()`），
     而且只有 `body.testmode` 看得到「章節」鈕（§6.9 的白名單）。
   ⚠ `SCRIPT_TEST` 現在**沒有任何入口用它**（巡場拿掉之後）—— 留著當落點資料的紀錄。 */
export function noStorySpec(ch, storyFlags){
  const id = ch.town;
  const flags = (ch.flags||[]).concat(['safehouse_'+id], storyFlags||[]);
  return Object.assign({}, ch, { sub:(ch.sub||'')+i18nT('（無劇情・無怪）'), flags });
}

/* ══⚠⚠⚠ **試飛的預設進度**（ver -1359，Ray：「試飛默認為 s8 瓦努努開啟後的
   自由活動期間」）══════════════════════════════════════════════════════════
   `試飛` 以前是 `openFlight()` 一句話 —— **完全不碰進度**，於是沒跑主線時
   `getStage()` 掉進 `STAGE_DEFAULT`（暫填 5）、旗標全空：
     · 瓦努努（`fallen`）的名牌靠 `ruin_a_found` 才出得來 ⇒ **找不到、降不下去**
     · 那正是試飛最想去的地方（它是隱藏點，要用感應找）
   ⇒ 給它一組**真的插著的**鑰匙（鐵律 9：不准讓「鑰匙不存在」參與遊戲邏輯，
     預設值只能當顯示用的假定值）。

   ⚠⚠ **形狀就是一筆 CHAPTERS**（`enter:'flight'`），執行走**同一支** `startChapter`
     （鐵律 8）—— 補給、名字、旗、stage、時鐘那一整套不必再寫一遍。
   ⚠ **不放進 `CHAPTERS` 陣列**：那張表是「章節」選單的內容，試飛不是一個章節。
   ⚠⚠ 它與章節跳關一樣是**破壞性**的（`startChapter` 開頭就 `newRun()`）——
     那是既有的 dev 梯子語意（§6.5.8），而且只有 `body.testmode` 看得到這顆鈕（§6.9）。
     玩家的那一份存檔在存檔庫裡，不受 `newRun()` 影響（§6.9）。

   **為什麼是這幾支旗：**
   · 底稿抄 `stage8`（那一章就是「索菈娜家（正午）→ **自由探索** → 餐廳」）。
   · 多給 `sv_s8_home` ＝ 索菈娜家那一幕**演完了** ⇒ 人正落在**自由活動期間**，
     不是還沒開演。（`sv_s8_dine`／`sv_s8_corvin` **不給** —— 那是後面的內容。）
   · 多給 `ruin_a_found` ＝ **瓦努努開啟**（名牌與降落點出得來）。
     ⚠ `fallen_seen`／`fallen_named` **不給**：那是「**進去過**」，給了等於把
       那座遺蹟的內容當成看過 —— 試飛要的是飛得到，不是跳過它。
   ⚠ `clockHour:12` 同 stage8（正午起飛，看得到白天的地貌）。
   ⚠ 加速（Sturm）與感應的解鎖是 `FEATURE_FROM`（暫填 5）—— stage 8 ≥ 5，
     兩個都開著，這正是找隱藏點要用的。 */
export const FLIGHT_TEST = {
  id:'flighttest', name:i18nT('試飛'), sub:i18nT('S8・瓦努努開啟後的自由活動期間（無劇情・無限航區，ver -1744）'),
  stage:8, clockHour:12, named:true,
  flags:['free_flight',   // ver -1744：試飛＝完全無劇情、無限航區（誰問它見 flight/index.html 的 freeFlight）
         'dungeon_cleared','hq_briefed','renna_named','stage1_open',
           'set_sail','got_ship','dock_day2','flight_centipede_met',
           'np_port_arrive','np_clear_church','np_claws_done','safehouse_northport',
           'np_burial','np_burial_done','np_night','np_night_done','np_day3',
           'np_day3_done','np_anya_join','np_dock_ask','np_grave_done','np_depart','np_leave_ok',
           'sv_arrive','sv_evening','sv_night_done','shinier_siege',
           'sv_clear_wild','safehouse_shinier','sv_forest_morning',
           'sv_forest_go','sv_forest_intro','sv_deer_met','sv_deer_harm',
           'sr_intro','sr_gate_brazier','sr_gate_bridge','sr_brazier','sr_bridge',
           'sr_mural','ruins_gate_open','ruins_bell_done','ruins_thug_met','sr_altar',
           'ruins_altar_on','sv_s8_noon',

         'sv_s8_home',      // 索菈娜家那一幕演完 ＝ 自由活動期間
         'ruin_a_found'],   // 瓦努努開啟（名牌／降落點出得來）
  enter:'flight',
};

/* `opts.mainline:true` ＝**這是「開始故事」那一條**（ver -1659）：只有它會把好感的
   四個 0 真的插進鑰匙。章節工具與巡場**不要傳** —— 它們是開發梯子，要的是
   「鑰匙不存在＝管理人全滿」（見下面那一段）。 */
export function newRun(opts){
  for(const k of [K.stage, K.flags, K.affection, K.affFloor, K.name, K.nick,
                  K.hp, K.innLast, K.flightLoss, K.rennaS, K.playtime,
                  K.charms, K.gunLv, K.gunStars, K.wmod, K.jmod, K.dishes,
                  K.girlExp, K.girlStars, K.girlNiem, K.stats,
                  K.chase, K.eventDate, K.drink]) {                                   // chase＝追兵狀態（ver -1577，一輪內）   // stats＝戰績統計（ver -1023，一輪內）   // 持久HP／上次旅店／連敗數／蕾娜S計數／遊玩時間／掛件／強化／杰羅改造／吃過的料理／女主等級（-970）
    try{ localStorage.removeItem(k); }catch(e){}
  }
  /* ⚠⚠ 從頭開始＝**S0 要寫進鑰匙**（ver -563）。清掉 stage 之後不寫回的話，
     getStage() 會掉進「無鑰匙＝測試預設(5)」—— 「開始故事」自己有補 0，
     但**章節工具的 Stage 0、日後任何新的 newRun 呼叫者**都會踩這個洞
     （Ray：「他媽的直接變 stage5」就是章節/舊紀錄那條路）。
     規矩收在這一支（鐵律 8）：呼叫 newRun 的人不必記得補；要跳章的
     （章節工具）在之後自己 setStage 覆寫。 */
  wr(K.stage, 0);
  wr(K.playtime, 0);   // 實體遊玩時間也插著（鐵律 9）
  drinkChanged();      // 酒的鑰匙剛清掉 ⇒ 盤面模糊一起收（ver -3194）
  /* ⚠⚠ **女主的「已點亮的星」也要插著**（ver -1777，鐵律 9）：這把鑰匙**不存在**＝`girlStarsAll` 認定是
     -1132 之前的舊存檔、照等級把星**免費點亮**（一次性遷移）。新的一局清掉它之後，第一次拿到經驗那一刻就會誤判
     （實測：新局打一場升到 Lv5，②～⑤ 憑空亮起、紀錄一份都沒拿到）。寫空物件＝「這一局一顆都還沒點」。 */
  wr(K.girlStars, '{}');
  /* ══⚠⚠⚠ **好感的四個 0 只有「開始故事」那一條路要插**（ver -1659，Ray：
     「**只有點故事開始會從 0 開始**，還有讀取存檔會繼承該存檔的進度，
     其他試飛、點章節、巡場進去都是預設全滿」）══
     ⚠⚠ **不可以無條件插在這裡** —— `newRun()` 是三條路共用的
     （開始故事／章節工具／巡場），插下去會把後兩條也打成 0，
     而那兩條正是 -1598 要讓它全滿的開發梯子。
     ⚠ 形狀同上面的 `stage 0`（鐵律 9：主線一開始，主線鑰匙就要真的插著）——
       差別只在「誰算主線」：stage 三條路都要，好感只有開始故事要。
     ⚠ 章節工具照舊用 `c.aff` 覆寫（`setAffectionDev`，連棘輪地板一起處理）；
       沒寫的角色留在「鑰匙不存在＝管理人全滿」。
     ⚠ 地板（`K.affFloor`）**不必插**：沒有地板就是沒有地板，那個查詢沒有預設值。 */
  if(opts && opts.mainline){ const z={}; for(const c of CHARS) z[c]=0; setAffection(z); }
  /* 其他模組自己的存檔。⚠ 這裡列出來就是「它屬於一輪遊戲」的宣告 ——
     日後新增任何一輪內的存檔（例如城鎮的所在節點），**一定要加進這一行**。 */
  const tutKey = (GAME_CONFIG.tutorial||{}).storageKey;   // ⚠ 問 config，不要抄字串（鐵律 7）
  for(const k of ['tivot_clock_v1', 'tivot_inventory_v1', 'tivot_money_v1', tutKey,
                  shopStock.KEY,                            // 店鋪存貨（ver -405）
                  /* 飛行頁的交棒（ver -382）：待打的遭遇戰、以及打完要回去的座標。 */
                  'tivot_battle_req_v1', 'tivot_flight_ret_v1',
                  /* 飛行地圖的目標旗（ver -3140，Ray：「要清」）＝拔旗 ③；擁有者註解在 flight/index.html 的 `PIN_KEY`
                     （字串兩邊各一份，改名一起改）。一支鑰匙涵蓋地表與地底。 */
                  'tivot_flight_pin_v1']) {
    if(!k) continue;
    try{ localStorage.removeItem(k); }catch(e){}
  }
  /* 開局的掛件（ver -2974，Ray：「開局掛件槽補上紅寶石耳墜」）：`config.mainGun.barrels[].charm`。
     ⚠ 耳墜要**真的在道具袋裡**再掛（setCharm 的「同一張不能兩支同時掛」看的是持有數），
       所以先清道具袋（上面那一圈）、再入袋、再掛。⚠ 收在 newRun 這一支：開始故事／章節跳關／巡場三條路都經過它（鐵律 8）。
     ⚠ 舊存檔不補（Ray 指定）—— 只有新的一局才走得到這裡。 */
  for(const b of ((GAME_CONFIG.mainGun||{}).barrels||[])){
    if(!b.charm) continue;
    try{ inv.add(b.charm, 1); setCharm(b.id, b.charm); }catch(e){}
  }
  return true;
}

/* ══ 一輪遊戲的整包存讀（ver -381）══
   ⚠⚠ 與 `newRun()` 是**同一張清單的兩面**：newRun 清掉的東西，這裡就要存得起來、
     讀得回去。加了新的「一輪內」存檔，**兩支都要加**（漏一支的下場：讀了舊存檔
     卻還帶著新一輪的錢）。
   ⚠ 不含跨輪的東西（靜音、語言、最佳紀錄、武器/搭檔的選擇）—— 那些是玩家的偏好
     與成績，讀檔不該把它們拉回去。 */
export function runSnapshot(){
  return { progress:snapshot(), clock:clock.elapsed(), inv:inv.snapshot(),
           shop:shopStock.snapshot() };
}
export function runRestore(s, opts){
  if(!s) return;
  if(s.progress)     restore(s.progress, opts);
  try{ stageFloorFromFlags(); }catch(_){}   // ver -1862：舊存檔的章節號補齊（見 STAGE_BY_FLAG）
  if(s.clock!=null)  clock.setElapsed(s.clock);
  if(s.inv)          inv.restore(s.inv);
  /* ⚠ 店鋪存貨**沒有也要清**（給舊存檔用）：不清的話讀了一個「還沒買過東西」的檔，
     貨架卻停在上一輪買空的狀態（§6.9 的兩面）。 */
  shopStock.restore(s.shop || {});
}

/* ── 整包讀寫（存讀檔用）──────────────────────────────────────────────
   ⚠⚠ 存**鑰匙的原始狀態**，不存查詢結果（ver -561，Ray：「你的 flag 問題很大，
   會出事」）。getStage()／getPlayerName() 這類查詢會把「鑰匙不存在」烘成預設值
   （stage 的測試預設是 3、名字是 HUND）—— 照查詢結果存，任何在鑰匙缺席時落的
   快照都會把預設值當真值寫進存檔，讀回來就毒發（「繼續又變 stage3」連環案、
   「沒取名的檔讀回來變成取過名」都是這一類）。
   原始值：null＝鑰匙不存在，restore 時**原樣移除** —— 存與讀之後的 localStorage
   狀態一模一樣，查詢層的預設值只活在查詢的那一刻。 */
const rawS = k => rd(k);                                   // 字串鑰匙原樣（null＝沒有）
const rawN = k => { const v=parseInt(rd(k),10); return isFinite(v)?v:null; };
const rawJ = k => { try{ return JSON.parse(rd(k)||'null'); }catch(e){ return null; } };
const putRaw = (k,v,json) => {
  if(v==null){ try{ localStorage.removeItem(k); }catch(e){} }
  else wr(k, json ? JSON.stringify(v) : String(v));
};
export function snapshot(){
  return { v:2,                                            // v2＝原始鑰匙制
           stageRaw:rawN(K.stage), flags:getFlags(),
           affectionRaw:rawJ(K.affection), affFloorRaw:rawJ(K.affFloor),
           nameRaw:rawS(K.name), nickRaw:rawS(K.nick),
           hp:getHp(), innLast:getLastInn(), fLoss:flightLossCount(),
           rennaS:rawN(K.rennaS), playtimeRaw:rawN(K.playtime),
           charmsRaw:rawJ(K.charms),      // 主武器掛件（ver -699，一輪內）
           gunLvRaw:rawN(K.gunLv),       // 主武器強化等級（ver -700 的舊制，留著相容）
           gunStarsRaw:rawJ(K.gunStars),     // 主武器九階強化（ver -707，一輪內）
           wmodRaw:rawJ(K.wmod),            // 副武器改裝（ver -714，一輪內）
           jmodRaw:rawJ(K.jmod),            // 杰羅改造（ver -866，一輪內）
           dishesRaw:rawJ(K.dishes),        // 吃過的料理（ver -953，一輪內）
           girlExpRaw:rawJ(K.girlExp),      // 女主的九級（ver -970，一輪內）
           girlStarsRaw:rawJ(K.girlStars),  // 女主已點亮的星（ver -1132，一輪內）
           girlNiemRaw:rawJ(K.girlNiem),    // 女主的 NIEM 等級（ver -1186，一輪內）
           statsRaw:rawJ(K.stats),          // 戰績統計（ver -1023，一輪內）
           chaseRaw:rawJ(K.chase),          // 追兵狀態（ver -1577，一輪內）
           eventDateRaw:rawJ(K.eventDate),     // 事件日期（ver -2112，一輪內）
           drinkRaw:rawJ(K.drink) };           // 喝下去的酒（ver -3194，一輪內）   // 事件日期（ver -2112，一輪內）
}
/* ══⚠⚠ `opts.keepSeen`（ver -3085，Ray：「已探查的小地圖就算陣亡也不歸零」）══
   小地圖的探查紀錄＝旗標 `seen_<城>_<格>`（唯一寫入點 town.js 的 `markSeen`）。回檔整包覆蓋旗標會把
   快照之後走過的格抹掉 ⇒ 帶 `keepSeen` 時，現在已插著的 `seen_*` 併回去（插了就不拔，鐵律 9）。
   ⚠ 只有 main 的三條戰敗回檔路傳它（劇情戰回檔／遭遇戰回檢查點／連敗抬回旅店）；
     首頁「繼續」、讀檔、模擬存檔照舊整包還原。併入只寫在這一處（鐵律 8）。`newRun()` 照舊清空。 */
const isSeenFlag = f => typeof f==='string' && f.indexOf('seen_')===0;
function withSeen(list, opts){
  if(!(opts && opts.keepSeen)) return list||[];
  return [...(list||[]), ...getFlags().filter(isSeenFlag)];
}
export function restore(s, opts){
  if(!s) return;
  if('stageRaw' in s){                                     // v2：原樣放回（含「沒有」）
    putRaw(K.stage, s.stageRaw);
    setFlags(withSeen(s.flags, opts));
    putRaw(K.affection, s.affectionRaw, true);
    putRaw(K.affFloor,  s.affFloorRaw,  true);
    putRaw(K.name, s.nameRaw); putRaw(K.nick, s.nickRaw);
  }else{                                                   // v1（烘過預設的舊存檔）：僅相容
    if(s.stage!=null)     setStage(s.stage);
    if(s.flags)           setFlags(withSeen(s.flags, opts));
    if(s.affection)       setAffection(s.affection);
    if(s.affFloor)        wr(K.affFloor, JSON.stringify(s.affFloor));
    if(s.player)          setPlayerName(s.player);
    if(s.nick)            setPlayerNick(s.nick);
  }
  /* ⚠ 沒有也要清（舊存檔）：讀「還沒受傷」的檔不能帶著這一輪的殘血（§6.9 兩面）。 */
  if(s.hp!=null) setHp(s.hp); else clearHp();
  if(s.innLast) setLastInn(s.innLast.town, s.innLast.node);
  else { try{ localStorage.removeItem(K.innLast); }catch(e){} }
  setFlightLossCount(s.fLoss||0);
  putRaw(K.rennaS, s.rennaS);          // 蕾娜 S 計數（null＝沒有，原樣）
  putRaw(K.playtime, ('playtimeRaw' in s)?s.playtimeRaw:null);   // 遊玩時間（-564）
  /* 主武器掛件（ver -699）：舊存檔沒有這一欄 → 原樣移除（讀「還沒掛」的檔
     不該帶著這一輪掛上去的護符，§6.9 兩面）。 */
  putRaw(K.charms, ('charmsRaw' in s)?s.charmsRaw:null, true);
  putRaw(K.gunLv,  ('gunLvRaw'  in s)?s.gunLvRaw :null);
  putRaw(K.gunStars, ('gunStarsRaw' in s)?s.gunStarsRaw:null, true);
  putRaw(K.dishes, ('dishesRaw' in s)?s.dishesRaw:null, true);   // 料理（ver -953）：舊存檔沒有＝原樣移除
  putRaw(K.wmod,     ('wmodRaw'     in s)?s.wmodRaw    :null, true);
  putRaw(K.jmod,     ('jmodRaw'     in s)?s.jmodRaw    :null, true);
  /* 女主的九級（ver -970）：舊存檔沒有這一欄 → **原樣移除**（讀「還沒練」的檔
     不該帶著這一輪練出來的等級，§6.9 的兩面）。 */
  putRaw(K.girlExp,  ('girlExpRaw'  in s)?s.girlExpRaw :null, true);
  /* 已點亮的星（ver -1132）：同上，舊存檔沒有這一欄 → 原樣移除
     （讀回去之後 `girlStarsAll()` 會依那個檔的等級重新遷移一次）。 */
  putRaw(K.girlStars,('girlStarsRaw'in s)?s.girlStarsRaw:null, true);
  /* NIEM 等級（ver -1186）：同上，舊存檔沒有這一欄 → 原樣移除（＝三位都是 LV.1）。 */
  putRaw(K.girlNiem, ('girlNiemRaw' in s)?s.girlNiemRaw :null, true);
  /* 戰績統計（ver -1023）：同上，舊存檔沒有這一欄 → 原樣移除。 */
  putRaw(K.stats,    ('statsRaw'    in s)?s.statsRaw   :null, true);
  /* 追兵狀態（ver -1577）：舊存檔沒有這一欄 → **原樣移除**（讀一個「還沒被追」的
     檔不該帶著這一輪的追兵，§6.9 的兩面）。 */
  putRaw(K.chase,    ('chaseRaw'    in s)?s.chaseRaw   :null, true);
  /* 事件日期（ver -2112）：舊存檔沒有這一欄 → 原樣移除（查詢端走「開局第 N 天」的退路）。 */
  putRaw(K.eventDate,('eventDateRaw' in s)?s.eventDateRaw:null, true);
  putRaw(K.drink,    ('drinkRaw' in s)?s.drinkRaw:null, true);   // 酒（ver -3194）：舊存檔沒有＝沒在喝
  drinkChanged();
}
/* ══ 事件日期（ver -2112）══ 讀寫只有這兩支（鐵律 7/8；飛行頁那一份見 K.eventDate 的說明）。 */
function eventDates(){ try{ const o=JSON.parse(localStorage.getItem(K.eventDate)||'{}'); return (o&&typeof o==='object')?o:{}; }catch(e){ return {}; } }
/* 第一次才記（已經有就不動）；試飛不記。 */
export function markEventDate(name){
  if(!name || hasFlag('free_flight')) return;
  const o=eventDates(); if(o[name]!=null) return;
  o[name]=clock.elapsed(); wr(K.eventDate, JSON.stringify(o));
}
/* 那個事件的日期 ＋ plusDays 天，印成「M月D日」。沒有記錄（跳章／舊存檔）＝**開局第 fallbackDays 天**
   （Ray：「跳章檢查時以遊戲初日後 7 天起算」）。 */
export function eventDateText(name, plusDays, fallbackDays){
  const o=eventDates();
  const base = (o[name]!=null) ? o[name] : (fallbackDays==null?7:fallbackDays)*1440;
  return clock.dateTextAt(base, plusDays|0);
}

/* ══⚠⚠⚠ **戰績統計**（ver -1023，Ray 交辦）══════════════════════════════════
   讀寫只有這三支（鐵律 7/8）：`getStats()` 讀、`addSessionStat()` 記一局、
   `addKillStat()` 記一場。呼叫端不要自己碰那把鑰匙。
   ⚠ 「局」與「場」的定義照 §0.5：局＝一次結算、場＝一隻怪。
   ⚠ 分數存**原始分**；索菈娜的「反著算」在顯示端做（見 `settings` 的統計表）。 */
/* ══⚠⚠⚠ **追兵的狀態 —— 讀寫只有這兩支**（ver -1577，鐵律 7）══════════════
   判定與推進全部在 `modules/town.js`（唯一的實作，鐵律 8）；這裡只負責
   「讓它活過存讀檔」。呼叫端不要自己碰 `tivot_chase_v1`。
   ⚠ `getChase(town)` 帶著圖的 id 問 —— **不是這張圖的就回 null**（那一格是身分證，
     見 `K.chase` 的說明）。要整個清掉就 `setChase(null)`。 */
export function getChase(town){
  const o = rawJ(K.chase);
  if(!o || typeof o!=='object') return null;
  if(town && o.town !== town) return null;
  return o;
}
export function setChase(o){
  if(!o){ try{ localStorage.removeItem(K.chase); }catch(e){} return; }
  wr(K.chase, JSON.stringify(o));
}
const STATS0 = () => ({ sessions:0, kills:0, byGirl:{} });
export function getStats(){
  const o = rawJ(K.stats);
  if(!o || typeof o!=='object') return STATS0();
  return { sessions:o.sessions|0, kills:o.kills|0, byGirl:(o.byGirl&&typeof o.byGirl==='object')?o.byGirl:{} };
}
function putStats(o){ wr(K.stats, JSON.stringify(o)); }
/* 一局結算：總局數 +1，並把**這一局出過場的每一位**各記一局與那一局的分數。
   ⚠ `whos` 由呼叫端給（`state.partnerFights` 的參與者）—— progress 不讀戰鬥狀態。 */
export function addSessionStat(whos, score){
  const o = getStats();
  o.sessions++;
  for(const w of (whos||[])){
    if(!isGirl(w)) continue;                       // 蕾妮／馬季諾不進帳（鐵律 9：答不出來的不記）
    const g = o.byGirl[w] || (o.byGirl[w] = { n:0, score:0 });
    g.n++; g.score += Math.round(+score||0);
  }
  putStats(o);
  return o;
}
export function addKillStat(n){
  const o = getStats(); o.kills += Math.max(1, n|0 || 1); putStats(o); return o;
}
