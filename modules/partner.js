/* ============================================================================
 *  modules/partner.js — 搭檔（被動技 + 主動技通用框架）
 *  ---------------------------------------------------------------------------
 *  本模組是「搭檔能力」的歸屬地：一個搭檔帶「被動技（自動觸發）」與「單一主動技槽
 *  （固定發動入口）」。能力屬於誰、能不能發，全部在此判定——換 partner，其能力即消失。
 *
 *  被動技 · 即死防禦（deathGuard，整場一次性）：
 *    致死傷害改為保留 1 HP 並插 cut-in。判定與執行都在 tryDeathGuard，由 combat 的致死鏈
 *    （handlePlayerLethal）在扣血致死時呼叫；回 true = 已擋下，combat 不進 lose（D1 預留，combat 不動）。
 *
 *  主動技 · 單槽 + 情境標註（context）：
 *    一個搭檔一次只有一個主動技槽（config `active`），一個固定發動入口 tryActive(context)。
 *    每個主動技在 config 帶 `context`（'saint'＝聖徒化內 / 'board'＝一般盤面）標註其發動情境。
 *    tryActive 依 active.key 分派到 handler、並先以 active.context 判定「當前情境能不能發」，
 *    不符即回 false（不執行）。行為執行靠各分域注入 api（saintApi / combatApi / defenseApi），
 *    每個 handler 只取所需。新增能力＝加一筆 handler + 一段 config，不動分派骨架。
 *    本輪只實作 lifeReturn（context='saint'，經 saintApi 中止聖徒化並保留當前血量）。
 *
 *  狀態互動：playerHp 的唯一跨擁有者寫入例外——即死防禦致死時保留 1 HP，必須走
 *    state.applyDeathGuard()（鎖 1 + 標記 deathGuardUsed），不得散寫（見 CLAUDE.md 3.2 / D3）。
 *    applyDeathGuard 不碰 DOM，故鎖 1 後由注入的 api.updateBars() 刷新血條（對齊 reference）。
 *
 *  依賴：只 import state / config。combat / defense / saint 的原語一律由 combat 於 setup()
 *    注入 api（維持 §2 依賴方向，不反向 import）。
 * ========================================================================== */

import { i18nT } from '../i18n/scriptTr.js';   // 介面字譯文（ver -1909；中文時原樣回傳）
import { GAME_CONFIG, asset, sfxGain } from '../config.js';
import { state, applyDeathGuard } from '../state.js';
import { SFX } from '../audio.js';
import { L } from '../i18n.js';   // 多語言（即死防禦浮動字/cut-in 標題）
import * as prog from '../script/progress.js';   // 本篇搭檔換人的旗標（ver -671；葉節點，無循環）
import * as load from '../script/loadout.js';    // 玩家的搭檔選擇（ver -741；同為葉節點資料層）

/* combat 於啟動時注入的原語：
 *   被動技所需：updateBars / floatDmg / resetEnemyTimers / scheduleAssault / playCutin
 *   主動技分域 api：saintApi（本輪；未來再加 combatApi / defenseApi）
 * 每個 handler 只取所需，多來源共存於此單一注入袋。 */
let api = {};
export function init(a){ api = a; }

// 目前啟用的搭檔 config：讀玩家實選（state.pickedPartner，選人畫面經 setPickedPartner 寫入）。
// 換 partner 即能力切換——被動/主動的歸屬判定全在本模組、全經此函式取當前搭檔。
/* ══⚠⚠ **本篇現在的搭檔是誰**（ver -671，Ray：「從玩家跟安雅一起出旅店後，
   夥伴就從諾薇兒換成安雅了」）══
   資料在 `config.storyPartnerBy`（由上往下取第一個 `need` 成立的），
   **判定只有這一支**（鐵律 8）：`combat.startGame` 與整備頁都問它。 */
/* ══ 現在能挑的本篇搭檔（ver -741，Ray 的 stage2 稿：「選安或諾都可以」）══
   `storyPartnerBy` 每一條 need 成立的都在池子裡＋預設那一位墊底 —— 以前是
   「第一條成立的**取代**預設」（-671 的換人），現在是「入隊的都可選」。
   pool[0]＝旗標推出來的預設（沒選過的人用它，行為與 -671 相同）。 */
/* 這一段劇情主角身上沒有伙伴（`config.storyPartnerNone`，ver -1881）。 */
export function storyPartnerless(){
  for(const r of (GAME_CONFIG.storyPartnerNone||[])){
    if(!r) continue;
    if(r.need && !prog.hasFlag(r.need)) continue;
    if(r.until && [].concat(r.until).some(f=>prog.hasFlag(f))) continue;
    return true;
  }
  return false;
}
/* 這張地圖上被拿掉的搭檔（`config.partnerMapOff`，ver -2203）。⚠ 注不進地圖時不成立（＝不拿掉）。 */
function mapOff(key){
  const rows = GAME_CONFIG.partnerMapOff || []; if(!rows.length) return false;
  let here=null; try{ here = mapGetter && mapGetter(); }catch(_){}
  return rows.some(r => r && r.key===key && r.map===here);
}
export function storyPartnerPool(){
  if(storyPartnerless()) return [];
  return storyPartnerPoolRaw().filter(k => !mapOff(k));
}
function storyPartnerPoolRaw(){
  const out=[];
  for(const r of (GAME_CONFIG.storyPartnerBy||[])){
    /* `not`（ver -970）＝**這支旗立了這一條就不算**。用途：夏爾村圍城期間強配
       索菈娜，圍城打完（`safehouse_shinier`）那一條就退場，改由不帶 `not` 的
       那一條把她留在池子裡＝自由選（Ray：「過了夏爾村圍城夜之後就自由選」）。
       ⚠ 同 `wildSpawn` 的 `not`（ver -919）：語意一致，不要另立一套代號。 */
    if(r && r.not && prog.hasFlag(r.not)) continue;
    /* force（ver -2181）＝強配：這條成立就**只有她**（玩家挑過誰都不算、整備頁也換不了）。 */
    if(r && r.force && r.key && (!r.need || prog.hasFlag(r.need)) && GAME_CONFIG.partners[r.key]) return [r.key];
    if(r && r.key && (!r.need || prog.hasFlag(r.need)) && GAME_CONFIG.partners[r.key]
       && out.indexOf(r.key)<0) out.push(r.key);
  }
  const d = GAME_CONFIG.storyPartner;   // defaultPartner 隨挑戰撤（ver -3133）
  if(GAME_CONFIG.partners[d] && out.indexOf(d)<0) out.push(d);
  return out;
}
/* ══⚠⚠⚠ **出局中的搭檔**（`partnerBench`，ver -1679，Ray：「強制 NI 那一場以後
   諾薇兒到走出古墓為止都不能選做夥伴，選她時確定鈕會顯示熔斷」）══════════════
   **唯一的判定點**（鐵律 7）：回傳確認鈕上要印的字，沒出局就回 null。
   ⚠⚠ 她**還在池子裡**（頁籤看得到、按得下去預覽）—— 出局只擋「配對」那一步，
     §6.5.5：不要靠藏起鈕擋。
   ⚠ 「人現在在哪張圖」由啟動層注入（`setMapGetter`）：`partner` 不可以 import
     `town`（§2 的依賴方向 —— town 本來就在 import partner）。
     ⚠⚠ 注不進來時 `map` 那一條**不成立**（＝不出局）：漏接的下場是
       「她照樣選得到」而不是「所有人都選不到」（鐵律 13：安全的那一側是預設）。 */
let mapGetter = null;
export function setMapGetter(fn){ mapGetter = (typeof fn==='function') ? fn : null; }
export function benchLabel(key){
  for(const r of (GAME_CONFIG.partnerBench||[])){
    if(!r || r.key!==key) continue;
    if(r.need && !prog.hasFlag(r.need)) continue;
    if(r.until && prog.hasFlag(r.until)) continue;
    if(r.map){ let here=null; try{ here = mapGetter && mapGetter(); }catch(_){}
               if(here !== r.map) continue; }
    return r.label || i18nT('出　局');
  }
  return null;
}
export function storyPartnerKey(){
  if(storyPartnerless()) return null;     // 無夥伴（ver -1881）—— 不准退回預設那一位
  const pool = storyPartnerPool();
  /* 玩家在整備頁挑過人（ver -741）：選擇存 loadout（跨輪偏好，§6.9），
     **還在池子裡才算** —— 讀檔回到安雅還沒入隊的章節時，「安雅」不能成立。
     ⚠⚠ **出局中的也不算**（ver -1679）：「不能選做夥伴」不只是 UI 的事 ——
       他上一次選的若是現在出局的那一位，戰鬥裡還是會派她上場。 */
  const chosen = load.partner();
  if(chosen && pool.indexOf(chosen)>=0 && !benchLabel(chosen)) return chosen;
  for(const k of pool) if(!benchLabel(k)) return k;
  return pool[0];   // 全部出局（不該發生）⇒ 退回原行為，不要回 null（那是「無夥伴」）
}
/* ⚠⚠ `state.pickedPartner===null` ＝**無夥伴**（ver -1127，見 `state.setPickedPartner`）
   → 回 null，**不准退回預設那一位**。本檔每一處都是 `const p=currentPartner()` 之後
   `p && p.xxx`，所以被動（即死防禦／明晰之夢／獵手的直覺…）一律不發 ——
   那正是「沒有任何主被動技能」（§6.5.2 的 -681）。
   ⚠ `tryActive` 的 `noPartner` 是**另一件事**：那是「有人，但這一場不准用主動技」。 */
/* 聖徒化期間的爆擊率加成（ver -2019）：卡上 `install.critRate`，沒寫＝0。只有 combat.critRateAt 在問。 */
export function installCritRate(){
  if(!state.saintMode) return 0;
  const p = currentPartner();
  return (p && p.install && p.install.critRate) || 0;
}
export function currentPartner(){
  if(state.pickedPartner===null) return null;
  return GAME_CONFIG.partners[state.pickedPartner] || GAME_CONFIG.partners[GAME_CONFIG.storyPartner];
}

/* ============================================================================
 *  被動技 · 即死防禦
 * ========================================================================== */
// 回傳 true = 已擋下（呼叫端 handlePlayerLethal 應 return，不進 lose）。
// cut-in 圖鑰匙讀 config passive.cutin（維持資料/程式分離；renee 為 'cutin_guard'＝Renee_CI_pas.jpg）。
export function tryDeathGuard(){
  const p = currentPartner();
  const pas = p && p.passive;
  if(!pas || pas.key!=='deathGuard') return false;
  if(pas.oncePerBattle && state.deathGuardUsed) return false;   // 一次性且已用掉 → 不再擋
  applyDeathGuard();          // 鎖 1 HP + 標記 deathGuardUsed（D3 契約例外的唯一入口）
  /* ══⚠⚠⚠ **發動那一刻就開免傷，撐到 cut-in 撤下接上 10 秒的窗**（ver -2905，Ray：「獄門天鎖發動時碰到高密度攻擊有機率直接被打死」）══
     根因：免傷窗原本**等 cut-in 撤下才開**（下面 playCutin 的回呼），而 HP 在這一行已經是 1、`deathGuardUsed` 也記掉了 ——
     同一幀裡排好的連發（大絕連射、群體怪的連擊、延時懲罰）與 cut-in 演出那一段的傷害照樣走 `enemyAttack` 扣血，
     下一發把 1 HP 打掉、第二次致死已經沒有防禦可接 ⇒ 直接戰敗。
     ⇒ 這一扇「演出中」的窗**同步**掛上（同一幀後面的傷害就吃得到），cut-in 回呼收掉、換成那 10 秒；回呼沒來的保險是 15 秒。
     ⚠ 只給有免傷窗的卡（`immuneSeconds`，諾薇兒）：挑戰那一套（蕾妮）照舊不動（ver -694）。 */
  if(pas.immuneSeconds) guardHoldUntil = Date.now() + GUARD_HOLD_CAP_MS;
  api.updateBars();           // applyDeathGuard 不碰 DOM，於此刷新血條（對齊 reference）
  const vo = asset(pas.voice); if(vo) SFX.playVoice(vo, sfxGain(pas.voice));   // SE 與 cut-in 同步（→ vo_death_guard；增益見 tuning.fileGain）
  /* ══⚠⚠ **名字讀卡，不讀 i18n**（ver -985）══ 那兩條 i18n 字串是**蕾妮與諾薇兒
     共用**的 —— ver -984 直接改那裡，等於把試玩版蕾妮的技能一起改名了
     （憲法：試玩版不要動）。名字是**那一張卡的性質**（鐵律 1）：
     諾薇兒＝獄門天鎖／Hellgate Seal、蕾妮＝即死防禦／Death Guard。
     ⚠ i18n 那兩條留著當**退路**：卡上沒寫名字的搭檔照舊拿得到字。 */
  api.floatDmg(pas.name || L.battle.deathGuard,'50%','40%',true);
  const label = (pas.name || L.cutins.deathGuard)
              + '<span class="cutin-en">'+(pas.en || 'Death Guard')+'</span>';
  api.playCutin(()=>{
    if(state.over||state.saintMode){ guardHoldUntil = 0; return; }
    // 即死防禦後：cut-in 撤下瞬間重置敵大絕與延時（間隔）懲罰倒數，避免剛保命就被連段擊殺
    api.resetEnemyTimers();
    api.scheduleAssault();        // 重新排程敵大絕
    /* 免傷窗（ver -740，Ray）：cut-in 撤下才起算，秒數完整可用（同 fireBuff）。
       秒數與回血比例都在諾薇兒的卡上（`immuneSeconds`／`immuneHealPct`）——
       蕾妮的卡沒寫＝沒有這扇窗（挑戰那一套不動，ver -694）。 */
    if(pas.immuneSeconds){
      startImmune(pas.immuneSeconds);
      guardHoldUntil = 0;      // 演出中的窗交棒給 10 秒那一扇（上一行已經接上，沒有空檔）
      /* ══⚠⚠⚠ **回血窗改成「到本盤清盤為止」**（ver -1014，Ray：「獄門天鎖改為
         同機制」＝跟魂之歸所一樣以盤面為單位；⚠ **免傷那 10 秒不動**（Ray 選 B：
         「10 秒不是為了增加保命窗口，是有時候瀕死救活結果按太快直接點錯死在那」）
         —— 那 10 秒是**容錯**，與這扇回血窗是兩件事，所以兩個窗長度不同是刻意的。 */
      /* ⚠⚠ **順手修掉一個從 ver -986 起就沒作用的 bug**：舊寫法是
         `if(pas.immuneHealPct) …`，而 -986 已經把卡上的 `immuneHealPct` 改成 **0**
         （5% 整份移到 Lv4「堅殼星」）—— 於是這扇窗**從來沒有被打開過**，
         堅殼星等於完全沒生效，而且畫面上沒有任何錯誤訊息。
         窗要不要開是「這張卡有沒有免傷窗」的事，回多少才是卡＋星的事（見 guardHealPct）。 */
      guardHealBoard = true;
      /* 被動技計時器（ver -749，Ray：「諾薇兒的被動怎麼沒有計時器？」）——
         免傷窗也走盤外金光柱（與明晰之夢同一支 lucidFlood，鐵律 8），
         升滿＝窗關、到頂自己爆散（combat 端 rAF 收尾）。 */
      if(api.lucidFlood) api.lucidFlood(pas.immuneSeconds);
    }
    // 續命導航：標記「當前應點的數字格」一次（玩家被救回來不必找格找到被秒）。
    //   只提示這一格——點掉後回到該盤原本的提示規則（hint:false 盤不再標下一格）。
    if(api.hintCurrentCell) api.hintCurrentCell();
  }, label, pas.cutin);       // 插入 cut-in（即死防禦專屬大圖，讀 config）
  return true;
}

/* ============================================================================
 *  主動技 · 通用框架（單槽 + 情境分派）
 * ----------------------------------------------------------------------------
 *  handler 表：key 對應 config active.key。每個 handler 接注入袋 api、只取所需分域 api，
 *  回傳 true = 已執行 / false = 未執行。新增能力只需在此加一筆 + 補 config（含 context），
 *  分派骨架 tryActive 不動。
 * ========================================================================== */
const ACTIVE_HANDLERS = {
  /* 安雅・夢境破碎的非夢魘化那一半（ver -1778）。夢魘化期間上滑不會走到這裡（main 先交給 saint）。 */
  dreamBreakInfo(a, act){
    if(state.niMode || state.saintMode || state.over) return false;
    const p = currentPartner(), pas = p && p.passive;
    if(!(pas && pas.key==='firstCounter')) return false;
    startEnemySlow(pas, act);
    return true;
  },
  /* ══ 生命歸還（ver -740，Ray 定案：「生命歸還只有聖徒化期間可發動，只是原本
     回血是看當前血量，現在發動一律直接全滿」）══
     一度改成「隨時可發＋免傷窗」，Ray 同日撤回 —— 聖徒化限定照舊，唯一的
     改變是**回滿**。免傷窗是即死防禦的，這一招沒有。
     ⚠ 回滿在中止**之後**：`lifeReturnAbort` 的 `exitSaint` 同步收掉 saintMode，
       血條語意回到一般血，這時回滿才是回滿（聖徒化期間血條＝倒數槽，
       推滿＝OBE，先回滿就出事）；結局的 finalHpThunk 是 no-op，不會蓋回去。 */
  /* ⚠⚠ **聖徒化限定是對的**（ver -889，Ray：「只有聖徒化期間才能發動是正確的，
     放回去」）—— -888 一度把 `context` 改成 `'any'`，**已撤回**。
     ⚠ 這一條 ver -740 就定過（「生命歸還只有聖徒化期間可發動，只是原本回血是看
       當前血量，現在發動一律直接全滿」），-888 誤讀 Ray 的「不囉唆」把門拆了
       —— 他指的是**回滿**那一半，不是發動條件。**兩次都被推翻的東西不要再動。**
     ⚠ 回滿在中止**之後**：`exitSaint` 同步收掉 saintMode，血條的語意才回到一般血
       —— 先回滿的話那時的血條還是倒數槽，推滿＝OBE。 */
  lifeReturn(a, act){
    /* ══⚠⚠⚠ **ver -1014：一般時間也發得動**（Ray 交卡）══
       > 「一般時間發動：至本盤清盤為止，每次射擊回復最大體力 5%。
       >   聖徒化期間發動，強制中止爆發時間，保留已回復之 HP。」
       ⚠ **這不是把 -889 那條推翻回去**：-888 想做的是「隨時可發＝隨時中止聖徒化」，
         被 Ray 撤回過兩次。這一版是**兩個情境兩種效果** —— 聖徒化那半一個字沒動。
       ⚠ 兩個入口早就分開了（main.js 的兩個手勢層 → `tryActive('board')` /
         `tryActive('saint')`），所以這裡只要按 `state.saintMode` 分流。 */
    if(!state.saintMode){
      if(!(act.boardHealPct>0)) return false;      // 卡上沒寫＝這張卡沒有這一半
      const vo = asset(act && act.voice); if(vo) SFX.playVoice(vo, sfxGain(act.voice));
      /* 窗在 cut-in **撤下**才開（同即死防禦的免傷窗、同 fireBuff）：
         演出期間盤面鎖著，從發動那一刻起算等於白送掉一段。
         ⚠ 開窗那一刻若剛好已經清盤，`onBoardCleared` 會在下一次清盤再拔一次 ——
           冪等，不必特別處理。 */
      if(api.playCutin) api.playCutin(()=>{ if(!state.over) vampBoard = true; },
                                      act.name || '', act.cutin || '', { noShot:true });
      else vampBoard = true;
      return true;
    }
    const vo = asset(act && act.voice); if(vo) SFX.playVoice(vo, sfxGain(act.voice));   // SE 與結局 cut-in 同步（→ vo_nou_return）
    /* ══⚠⚠ **ver -964（Ray 改定）：不再回滿，改成「保留現血量 ＋ 10 秒吸血」** ══
       > Ray：「主動技中止聖徒化，**保留現血量**並發動 10 秒吸血 buff，
       >   **一發回復玩家最大血量 5%**」
       ⚠ 「保留現血量」＝這裡與 saint 的 `finalHpThunk` **兩邊都不改血**
         （鐵律 7：一個量一個計算點 —— 不改就是不改，不要在任何一邊補一行）。
         聖徒化期間血條＝倒數槽，中止那一刻 `exitSaint` 把語意換回一般血，
         槽推到哪裡就是他現在剩多少 —— 那正是 Ray 要的「現血量」。
       ⚠ 窗口**在 cut-in 撤下才起算**（同即死防禦的免傷窗、同 fireBuff）：
         演出 1.5 秒期間盤面鎖著，從發動那一刻起算等於白送掉一成半。 */
    /* ══ 這一扇窗開多久（ver -986 改）══ 吸血、連擊延續、全程指引**共用它**
       （鐵律 7：Ray 的卡上三者永遠同一個數字，分成三個計時器必然走鐘）。
       ⚠⚠ 長度取**卡上兩個秒數的大者**再加星：ver -986 起基礎**不吸血**
         （`lifestealSeconds:0`）但**連擊延續 10 秒是基礎的**（`comboKeepSeconds:10`）
         —— 只讀吸血那一個的話，沒點星的人這扇窗會是 0 秒，連擊延續當場失效。
       ⚠ 引路星 `lifeReturnSec:5` → 10 ＋ 5 ＝ 15 秒（吸血與連擊一起延長）。 */
    const sec = Math.max(act.lifestealSeconds || 0, act.comboKeepSeconds || 0)
              + prog.girlBonus(state.pickedPartner, 'lifeReturnSec');
    a.saintApi.lifeReturnAbort(()=>{
      if(!(sec>0) || state.over) return;
      vampUntil = Date.now() + sec*1000;
      /* 計時器：走既有的盤外金光柱（鐵律 8，同免傷窗與明晰之夢）——
         ver -749 Ray 問過「諾薇兒的被動怎麼沒有計時器？」，這扇窗同理。 */
      if(api.lucidFlood) api.lucidFlood(sec);
    });
    return true;
  },
  // 前線補給（馬季諾·主動）：發動即進入雙槍破防射擊窗口（不吃破防值、不另播雙槍
  //   cut-in——馬季諾自己的 cut-in 撤下後經注入的 startDual 直接開窗；窗口本體/收尾
  //   仍歸 weapon：startDualWindow/endDual）。
  //   ⚠ 聖徒化期間不可發動（「聖徒化不能開雙槍」原則）：config context:'board' 在
  //   tryActive 已擋掉聖徒化入口，此處再守一道 saintMode 保險。
  supplyRefill(a, act){
    if(state.over || state.saintMode || state.coopMode || state.dualWield || state.cutinPlaying || state.transitioning) return false;   // 共鬥期間不可發（ver -803）
    if(state.enemyHp<=0) return false;   // overkill（敵已死）不可發動雙槍破防 → 技能不消耗
    /* 語音（ver -837）：`voice` 陣列＝輪播（索菈娜 supply1/2），單支照舊（馬季諾）。 */
    const vk = SFX.pickRot(act && act.voice);
    const vo = asset(vk); if(vo) SFX.playVoice(vo, sfxGain(vk));
    a.floatDmg(act.name,'50%','40%',true);
    const label = `${act.name}<span class="cutin-en">${act.en||''}</span>`;
    a.playCutin(()=>{
      if(state.over||state.saintMode) return;
      a.resetEnemyTimers();   // cut-in 撤下瞬間重置敵大絕/延時倒數（同雙槍/即死防禦慣例）
      a.scheduleAssault();
      a.startDual();          // cut-in 撤下 → 直接進入雙槍破防窗口
      /* ══ 索菈娜的兩顆星掛在**主動技發動之後**（ver -976）══
         · 「曳弦星」（Lv3）：追加一段破防值累積 ×2 的窗（與戰吼同一個執行體）。
         · 「聚落星」（Lv7）：**回填共鬥** —— 與「海宣星」（戰吼回填主動技）串成
           一個循環：戰吼 → 主動技 → 共鬥 → …，那就是卡上「單場可連續使用」。
         ⚠ 兩者都在 cut-in 撤下才起算（同免傷窗／吸血窗的理由：演出期間盤面鎖著）。
         ⚠ 空槍才報「共鬥再開」（ver -896 的規矩）：還沒發動過共鬥就不報一件沒發生的事，
           但**槽照樣解開**（下一次右滑本來就發得出來，這裡只是不演）。 */
      const who = state.pickedPartner;
      fireEnergyBuff(prog.girlBonus(who,'activeEnergyBuffSec'));
      if(prog.girlHas(who,'activeReloadCoop')){
        const had = !!state.saintUsedThisBattle;
        if(a.resetInstallSlot) a.resetInstallSlot();
        if(had && act && act.reloadName){
          const vk = SFX.pickRot(act.reloadVoice); const vo = asset(vk);
          if(vo) SFX.playVoice(vo, sfxGain(vk));
          a.floatDmg(act.reloadName,'50%','34%',true);
        }
      }
    }, label, act && act.cutin);
    return true;
  },
  /* ══ 尼莫「彈幕支援」（ver -2336，Ray：「清掉畫面上所有攻擊圈」「只要破防值滿就 reload」）══
     上滑發動：重機槍由左往右掃射，攻擊圈逐顆被打爆（combat.barrageSweep），收尾下一波重新排。
     ⚠ 插圖（仰角單手提重機槍）還沒有 ⇒ 先不演 cut-in，當場清。reload 在 combat.addEnergy（卡上 `reloadOnFull`）。 */
  barrage(a, act){
    if(state.over || state.saintMode || state.niMode || state.dualWield || state.cutinPlaying || state.transitioning) return false;
    if(state.enemyHp<=0) return false;
    a.floatDmg(act.name,'50%','40%',true);
    if(a.barrageSweep) a.barrageSweep();            // 機槍掃射逐顆打掉（ver -2338）；收尾自己重排下一波
    else { a.resetEnemyTimers(); a.scheduleAssault(); }
    return true;
  },
  // 未來擴充範例（本輪不實作）：
  //   clearThreats(a){ a.defenseApi.clearAll(); return true; }        // context:'board'，清紅圈
  //   heal(a){ a.combatApi.healPlayer(a.combatApi.playerMax*0.3); return true; }  // 回血
  //   shield(a){ ... a.combatApi ... }                                // 護盾
};

/* 統一發動入口。context＝當前發動情境（'saint' / 'board'）。
 * 判定：當前搭檔有主動技、該技 config 的 context 與傳入情境相符（'any'＝皆可）、
 * 未耗盡每場次數（oncePerBattle）、且有對應 handler → 執行。
 * 任一不符回 false（不執行）。「能否發、屬於誰」全在此——換 partner 即該技消失。 */
/* ══⚠⚠⚠ **容錯：點錯一次不算**（諾薇兒 Lv2「引路星」，ver -1014，Ray 交卡）══
   > 「失誤一次不受擊，點擊正確就重置。」
   這是三個人裡**第一個直接接進核心循環（舒爾特方格）的機制** —— 另外兩位都接在
   戰鬥外圍（攻擊圈、計量表），這一顆接在**玩家的手**上。
   · 被吃掉的那一次：不受擊、不破完美清盤、不推延時懲罰、**評價也不算**
     （Ray：「留著，她就是衝評價女神，這是最開始我給她的定位」）。
   · **連擊不斷**：她整套的價值就在 combo 疊傷，斷了的話「不算」只在計分上成立，
     手感上還是被打斷一次。
   · 「點擊正確就重置」＝下一次點對就重新上膛（`armMissGuard`）。
   ⚠ 狀態的擁有者是 partner（誰插＝點對、誰拔＝吃掉一次，鐵律 9）；判定與扣血
     在 combat.tap，那裡只問這一支（鐵律 8）。
   ⚠ 它與獄門天鎖那 10 秒免傷是**同一件事的兩層**（Ray：「10 秒不是為了增加保命
     窗口，是有時候瀕死救活結果按太快直接點錯死在那」）—— 一個防手滑、一個防手快。 */
let missGuardArmed = true;
export function armMissGuard(){ missGuardArmed = true; }
function tryMissGuard(){
  if(!missGuardArmed) return false;
  if(!prog.girlHas(state.pickedPartner, 'missGuard')) return false;
  missGuardArmed = false;
  return true;
}
/* ══⚠⚠⚠ **點錯的唯一入口**（ver -1015，Ray 交檔）══════════════════════════════
   `combat.tap` 的按錯分支第一行就叫它，回傳「這一次要不要吃掉」。
   把三件事收在一支（鐵律 8）—— 分開寫的話，容錯那條 return 會讓語音漏掉：
     ① **失誤語音**：只要點錯就出（三支輪播，卡上的 `missVoice`）
     ② **容錯**：吃掉這一次（諾薇兒 Lv2 引路星）
     ③ **被擋下來的那一聲**：容錯吃掉、**或**在無敵窗裡點錯 → 與①**同時**再疊一聲
        （卡上的 `missBlockSe`，Ray：「無敵期間點錯，容許點錯時與 se_windblock 一同播放」）
   ⚠ ①與③是**同時**不是二選一：語音是她的反應，SE 是「這一下沒落在你身上」。
   ⚠ 卡上沒寫那兩格＝什麼都不會發生（蕾妮／馬季諾的行為一個字不變）。
   ⚠ 「無敵」問既有的 `immuneActive()`（獄門天鎖的免傷窗／共鬥窗共用那一支，鐵律 7）
     —— 不要另外判「現在是不是在某某狀態」。 */
export function onMissTap(){
  const p = currentPartner();
  /* ① 失誤語音（走既有的輪播助手，同戰吼／共鬥語音，鐵律 8） */
  /* ver -3005（Ray：「連續點錯不要連續放 miss VO，播出中不會播第二個」）：上一句還在播就略過（SFX.playVoiceOnce），
     輪播游標也只在真的開播時才前進 —— 不然連點會把句子跳掉。點錯的 SE 不在這裡，照舊每次都響。 */
  if(p && p.missVoice && !SFX.voiceBusy('miss')){ const vk = SFX.pickShuffle(p.missVoice);
    if(vk && asset(vk)){ try{ SFX.playVoiceOnce('miss', asset(vk), sfxGain(vk)); }catch(_){} } }
  /* ② 容錯（要在③之前算出來 —— ③要知道這一下有沒有被吃掉） */
  const guarded = tryMissGuard();
  /* ③ 被擋下來的那一聲 */
  if(guarded || immuneActive()){
    const k = p && p.missBlockSe;
    if(k && asset(k)){ try{ SFX.play(asset(k), sfxGain(k)); }catch(_){} }
  }
  return guarded;
}
export function tryActive(context){
  /* ⚠ `noPartner`（ver -375（-893 前用詞））：這一場不准用搭檔技（劇情插入戰）。同 saint 的作法 ——
     擋在唯一的發動點上，不要在每個呼叫端各擋一次。 */
  if(state.noPartner) return false;
  const p = currentPartner();
  const act = p && p.active;
  if(!act || (act.context !== context && act.context !== 'any')) return false;   // 無主動技 / 情境不符 → 不發
  /* ══⚠⚠⚠ **沒寫 `oncePerBattle` ＝ 一局一次（不是無限次）**（ver -1463，Ray：
     「魂之歸所不知為何可以無限使用，沒關好？」）══
     ⚠⚠⚠ 真因：諾薇兒那張卡的 `active` **漏寫了 `oncePerBattle`**，而這一行以前是
       `if(act.oncePerBattle && …)` ⇒ **條件永遠是 false ⇒ 守門等於不存在**，
       而且畫面上完全看不出來（它就是「可以一直用」）。
       ⚠ 那張卡漏寫並不孤單：試玩版的蕾妮（同一招）也漏了。
     ⇒ 把**預設翻到安全的那一側**（鐵律 13）：不寫＝一局一次；
       真的要無限次，**卡上明寫 `oncePerBattle:false`**。
       漏寫的下場從此是「少用一次」（看得出來），不是「無限用」（看不出來）。
     ⚠ 這與 §0.5 那張表一致：搭檔主動技的單位是**局**（`partnerActiveUsed`，
       連戰整段共用一個槽、走 `sessionCarry` 帶過場）。
     ⚠ 安雅的 `dreamBreakInfo` 不受影響 —— 它沒有 handler，本來就走不到這裡。 */
  const onceOnly = (act.oncePerBattle !== false);
  if(onceOnly && state.partnerActiveUsed) return false;   // 一局一次且已用 → 不發
  const handler = ACTIVE_HANDLERS[act.key];
  if(!handler) return false;                            // 尚無對應 handler → 不發
  const ok = handler(api, act) === true;
  if(ok && onceOnly) state.partnerActiveUsed = true;
  return ok;
}

/* ============================================================================
 *  被動技 · 高裝藥彈（lowHpBuff，馬季諾）
 * ----------------------------------------------------------------------------
 *  計時型被動：玩家 HP 降至 playerMax×threshold（50%）以下的「瞬間」發動——
 *  普攻傷害加倍 buffSeconds（10）秒，時間到自然結束；效果可跨盤面延續
 *  （clearAtkBuff 不碰 lowHpBuff，見 combat）。
 *  邊緣觸發：發動後在門檻下不重複觸發；HP 回到門檻上（聖徒化結局回血等）重新上膛，
 *  再跌破可再發動。HP 回升不提前解除進行中的 buff（時長既定 10 秒）。
 *  觸發檢查掛在 combat.updateBars（所有 HP 變動的唯一匯流點）呼叫本函式：
 *    · 聖徒化期間不判定（血條＝倒數槽，語義不同）；結局設定血量時自然重新評估。
 *    · HP=0（致死流程中）不發動；即死防禦保 1 HP 後的 updateBars 會接著發動。
 *  發動瞬間插 cut-in＋SE（已有其他演出在播則只跳字，buff 立即起算）；
 *  走 cut-in 時 buff 於演出撤下才起算，10 秒完整可用。
 *  buff 旗標 state.lowHpBuff 為 combat 擁有（3.8），經注入的 setLowHpBuff 管道寫入；
 *  10 秒計時器為 partner 自有狀態（reset() 清理，combat 開場調度）。
 * ========================================================================== */
let lowHpArmed = true;    // 上膛旗標：HP 在門檻上方＝已上膛；跌破發動一次即卸膛
let lowHpTimer = null;    // 10 秒 buff 計時器

/* ══⚠⚠ 免傷窗（ver -740，Ray：「諾薇兒的即死防禦加上十秒免傷，期間普攻每次
   回血2%」「life return 改為…10 秒免傷」「免傷仍算受擊，只是不扣血」）══
   兩支技共用同一扇窗（`immuneUntil`）：窗開著時 `combat.enemyAttack` **只跳過
   扣血那一行** —— 受擊計數、破無傷、失誤折秒、震動特效全部照走（Ray 明訂）。
   `guardHealBoard` 是**即死防禦專屬**的第二扇窗（ver -1014 起以**盤**為單位）：期間每次射擊回血
   （比例在諾薇兒的卡上 `immuneHealPct`）—— 生命歸還的免傷不回血。
   鐵律 9：誰插的＝tryDeathGuard／lifeReturn；誰拔的＝時間到（唯一事件）；
   `reset()` 開場歸零。 */
let immuneUntil = 0;
/* 獄門天鎖「演出中」的免傷（ver -2905，見 tryDeathGuard）：發動那一刻 → cut-in 撤下。保險上限 GUARD_HOLD_CAP_MS。 */
let guardHoldUntil = 0;
const GUARD_HOLD_CAP_MS = 15000;
/* ══⚠⚠ **盤面窗**（ver -1014，Ray：「限定在一個盤面內有效，不算秒數，清盤就結束」）══
   兩扇回血窗都改成以**盤**為單位（§0.5 的「盤」＝一次清盤）：
     · `guardHealBoard` ＝獄門天鎖的免傷回血（Lv4 堅殼星）
     · `vampBoard`      ＝魂之歸所在**一般時間**發動的回血
   鐵律 9：誰插的＝各自的發動點；**誰拔的＝`onBoardCleared` 這唯一一個事件**；
   `reset()` 開場歸零（不跨場）。
   ⚠ 為什麼是盤不是秒：份量因此由**盤面大小**決定（9 格最多 9 發＝45%、
     16 格 80%），而玩家可以自己挑「開盤時發動」——那是技術表現，不是讀秒。
   ⚠ 免傷窗（`immuneUntil`）**仍然是 10 秒**，不跟著改（見 tryDeathGuard 的說明）。 */
let guardHealBoard = false;
let vampBoard = false;
/* ══ 吸血窗（ver -964，Ray：「發動 10 秒吸血 buff，一發回復玩家最大血量 5%」）══
   生命歸還**專屬**的第三扇窗。與 `guardHealBoard` 是**兩件事**（一個是即死防禦的
   免傷附贈、一個是主動技本體），但問「這一發回多少血」的地方只有一個
   （`shotHealPct()`，鐵律 7/8）—— 兩扇窗同時開著取**大**的那一個，不相加：
   它們是兩個獨立的來源，疊起來只會讓數值失控（同「Counter 與高裝藥彈不疊乘」）。
   鐵律 9：誰插的＝lifeReturn handler（cut-in 撤下那一刻）；誰拔的＝時間到；
   `reset()` 開場歸零（不跨場）。 */
let vampUntil = 0;
function startImmune(sec){ if(sec>0) immuneUntil = Math.max(immuneUntil, Date.now()+sec*1000); }
export function immuneActive(){ const t=Date.now(); return t < immuneUntil || t < guardHoldUntil; }
/* ══ 共鬥（ver -803）：無敵窗由 saint 的 coop **直接設定**結束時刻 ══
   （不是延長 —— 點錯要把它往前縮，所以一支 setter 管到底，鐵律 8）。
   共用 `immuneUntil`＝`combat.enemyAttack` 的免傷判定（免傷仍算受擊、只是不扣血），
   正是共鬥「無敵」要的語意（Ray）。 */
export function setImmuneUntil(ts){ immuneUntil = ts||0; }
function guardHealPct(){
  if(!guardHealBoard) return 0;              // ver -1014：改成「到本盤清盤為止」
  const p = currentPartner();
  const pas = p && p.passive;
  if(!(pas && pas.key==='deathGuard')) return 0;
  /* ══⚠⚠ ver -986（Ray 選 (C)）：**基礎不再回血，整份由「堅殼星」給** ══
     卡上的 `immuneHealPct` 現在是 0（諾薇兒）／沒寫（蕾妮），5% 全部來自星。
     ⚠ 仍然寫成「卡 ＋ 星」而不是「只讀星」：那一格是**這張卡的免傷窗回不回血**
       的旋鈕，日後別的搭檔要有基礎回血，加一個數字就好（鐵律 1）。
     ⚠ 兩者都是 0 就直接回 0（免得白跑一次 `shotHeal` 的 round）。 */
  const base = pas.immuneHealPct || 0;
  return base + prog.girlBonus(state.pickedPartner, 'guardHealPct');
}
function vampHealPct(){
  if(Date.now() >= vampUntil) return 0;
  const p = currentPartner();
  const act = p && p.active;
  if(!(act && act.key==='lifeReturn')) return 0;
  /* ⚠⚠ ver -988：**魂之歸所那扇窗現在完全不回血** —— 定稿把引路星的
     「一發回最大體力 5%」整句拿掉了，回血只剩獄門天鎖那扇窗（Lv4 堅殼星）。
     這一支因此目前恆為 0；欄位與星鑰匙（`lifeReturnPct`）留著不刪 ——
     它是「這扇窗回不回血」的旋鈕，哪天要加回來只要填一個數字（鐵律 1）。 */
  return (act.lifestealPct || 0) + prog.girlBonus(state.pickedPartner, 'lifeReturnPct');
}
/* ══ 魂之歸所在**一般時間**發動的回血（ver -1014）══ 與上面那一支是**兩件事**：
   那一支是聖徒化期間中止之後那扇（秒數制、目前不回血），這一支是新的
   「一般時間發動 → 到本盤清盤為止，每發回 `boardHealPct`」。
   ⚠ 比例寫在**卡上**（`active.boardHealPct`，鐵律 1）——技能文案上那個 5% 就是它。 */
function vampBoardPct(){
  if(!vampBoard) return 0;
  const p = currentPartner(), act = p && p.active;
  if(!(act && act.key==='lifeReturn')) return 0;
  return act.boardHealPct || 0;
}
/* ══ 「這一發回多少血（佔 playerMax 的比例）」的**唯一**查詢點（ver -964）══
   日後再多一扇窗也是加在這裡，不要在呼叫端各問一次（鐵律 7/8）。
   ⚠ 「什麼時候回」不歸這裡管 —— 那是 `combat.shotHeal()` 一支
     （ver -965 起：普攻／雙槍破防／overkill 三種射擊都算，Ray：「放寬吧，
     強化諾的奶媽感」）。 */
export function shotHealPct(){ return Math.max(guardHealPct(), vampHealPct(), vampBoardPct()); }
/* ══ 生命歸還那一扇窗現在開著嗎（ver -971）══ 吸血是它、連擊延續也是它、
   引路星的全程指引還是它 —— **一扇窗三個效果**（見諾薇兒卡上的 `comboKeepSeconds`）。
   ⚠ 這一支只回答「開著嗎」；**要不要吃**由呼叫端各自問卡／問星（鐵律 7）。 */
export function lifeReturnWindow(){ return Date.now() < vampUntil; }
/* 聖徒化的連擊疊傷要不要延續到普攻上（＝那扇窗開著、而且卡上有寫秒數）。
   ⚠ 卡上沒寫 `comboKeepSeconds` ＝沒有這件事（蕾妮那張就沒有）。 */
export function saintComboKeep(){
  if(!lifeReturnWindow()) return false;
  const p=currentPartner(), act=p&&p.active;
  if(!(act && act.key==='lifeReturn')) return false;
  /* ver -988：連擊延續由 Lv5「引路星」給（`lifeReturnCombo`）——基礎那一格
     （`comboKeepSeconds`）現在是 0。⚠ 仍然寫成「卡 ｜ 星」而不是「只讀星」：
     那一格是**這張卡有沒有基礎連擊延續**的旋鈕（鐵律 1，同兩支回血查詢）。 */
  return (act.comboKeepSeconds>0) || prog.girlHas(state.pickedPartner, 'lifeReturnCombo');
}
/* 「全程指引下一格」的來源（`combat.hintAlways` 問它）。ver -974 起有兩個：
   · 諾薇兒「引路星」（Lv5）：生命歸還那扇窗
   · 安雅「築壩者星」（Lv2）：夢境破碎之後那扇窗
   ⚠ 一次性的那一下（cut-in 撤下時指第一格）ver -833 就有了，這兩顆星加的是「全程」。 */
export function guideActive(){
  const who = state.pickedPartner;
  if(lifeReturnWindow() && prog.girlHas(who,'lifeReturnHint')) return true;
  if(burstBuffActive()  && prog.girlHas(who,'burstHint'))      return true;
  return false;
}

/* ══⚠⚠⚠ 反擊的「攻擊力帶」與「命中霸王條款」（ver -974，Ray 定案）══════════
   > 「只有攻擊力走紅圈，判定還是分色。命中則是技能霸王條款覆蓋。」
   `defense.resolveThreat` 問這兩支（經 combat 注入）—— 它只知道玩家點到哪一帶，
   **不知道現在是誰、開著哪扇窗、點了哪幾顆星**（鐵律 7：這裡是那個唯一的答案）。

   `counterAtkStep()` 0＝照判定那一帶／1＝橘圈攻擊力／2＝紅圈攻擊力。來源三個，**取最大**：
     · 夢魘化期間        ＝ 2（安雅的基礎：卡上「攻擊力走紅圈」）
     · 明晰之夢發動中    ＝ `counterAtk`（赤足星 1 → 蹄鐵星累計 2）
     · 夢境破碎之後那扇窗＝ `burstAtk`  （築壩者星 1 → 赤爪星累計 2）
   ⚠ 這幾扇窗可以同時開著，所以取最大不是相加（階數不是增益）。 */
export function counterAtkStep(){
  /* ══⚠⚠⚠ ver -1778（Ray 定案）：**階數是「往上升幾階」，不是絕對的圈色**。
     明晰之夢與夢魘化吃**同一套**：基本＝反擊必中、威力照玩家點到的那一圈（0 階）；
     赤足星 +1（黃→橘、橘→紅、紅→全暴擊）、鐵蹄星再 +1（黃→紅、橘→全暴擊、紅→兩倍）。
     ⚠ 推翻 -974 的「夢魘化期間一律紅圈攻擊力（=2）」。換算成傷害參數在 `defense.resolveThreat`。 */
  const who = state.pickedPartner;
  let step = 0;
  if(state.niMode || lucidActive()) step = Math.max(step, prog.girlBonus(who,'counterAtk'));
  if(burstBuffActive()) step = Math.max(step, prog.girlBonus(who,'burstAtk'));
  /* ⚠ ver -1012：共鬥那一項（`coopAtk`）已移除 —— 飛刀改成「三刀合計＝一次普攻」，
     不再問帶位（見 `weapon.coopCounter`）。共鬥期間玩家**自己**點到的圈仍走這裡的
     其他來源（niMode／lucid／burst），所以這一支不必為共鬥特別處理。 */
  return Math.max(0, Math.min(2, step|0));
}
/* 命中壓成 100%。⚠ 安雅的卡上兩處都明寫了（夢魘化期間、以及被動的 10 秒）——
   夢境破碎那扇窗**沒有**（卡上只說攻擊力），所以不列進來。 */
export function counterHitForced(){ return !!(state.niMode || lucidActive()); }

/* ══ 夢境破碎之後的反擊增益窗（安雅「築壩者星」Lv2，ver -974）══
   秒數與帶位全在星上（`burstBuffSec`／`burstAtk`／`burstHint`）—— 沒點星就是 0 秒
   ＝這扇窗不存在。鐵律 9：誰插的＝`startBurstBuff`（夢境破碎收尾那一刻，由 saint
   經 combat 呼叫）；誰拔的＝時間到；`reset()` 開場歸零（不跨場）。 */
let burstBuffUntil = 0;
export function burstBuffActive(){ return Date.now() < burstBuffUntil; }
export function startBurstBuff(){
  const sec = prog.girlBonus(state.pickedPartner, 'burstBuffSec');
  if(!(sec>0) || state.over) return;
  burstBuffUntil = Date.now() + sec*1000;
  /* 計時器走既有的盤外金光柱（鐵律 8，同免傷窗／吸血窗／明晰之夢）。 */
  if(api.lucidFlood) api.lucidFlood(sec);
}

/* ══⚠⚠ **明晰之夢：每隻怪第一次反擊成功時發動**（`firstCounter`，ver -693（-893 前用詞），Ray：
   「娜塔莉戰如果先觸發 lucid dream 再進入 NI 劇情會卡住，或者同時，所以我決定改
     luciddream 的發動條件為觸發單怪觸發第一次反擊成功時發動，不算場，
     每隻怪都可以觸發一次，觸發期間 5 秒普攻 2 倍」）══
   ⚠ 為什麼換掉血量門檻：那一條與惡夢化的劇情**搶同一個時刻** ——
     NI 的倒數槽本來就會把血抽到 1，於是「跌破 30%」與「進 NI 劇情」同時發生，
     兩段演出疊在一起就卡住了。改成**反擊**之後兩者再也不會撞。
   ⚠ **每隻怪一次**（不是每場一次）：連戰換敵要重新上膛 —— 由 `enemy.setEnemy`
     經 combat 呼叫換敵鉤子（那是「換了一隻怪」的唯一時刻）。
   ⚠ 效果與原本同一支（`setLowHpBuff` ＋計時器）：只換觸發條件，不換效果。 */
/* ══⚠⚠ **改成無限制發動**（ver -886（-893 前用詞），Ray：「把安雅的被動技改成無限制發動」）══
   -693 的「每隻怪一次」（`fcArmed` 那把鑰匙）整個撤掉：現在**每一次完美反擊都發動**。
   ⚠ 但保留一道「**同一段還在跑就不重播**」（`state.lowHpBuff`）——這不是回頭加上限，
     是避免它把自己鎖死：ver -740 起「明晰之夢**發動期間任何反擊都算完美反擊**」，
     所以不擋的話，發動中的每一次反擊都會再發動一次 ⇒ 每一發都插一張 cut-in
     （cut-in 會凍住盤面），技能就變成連續播片。擋掉之後的行為是
     「**5 秒跑完 → 下一次完美反擊立刻可以再開**」，那才是「無限制」的樣子。
   ⚠ 「每場（怪）一次」那把鑰匙撤掉之後，`onEnemySet()` 換去做別的事（見那一支）。 */
/* ══⚠⚠ **換了一隻怪**（`enemy.setEnemy` 經 combat 的 `onEnemySet` 注入，
   那是「這一場換敵」的唯一時刻，鐵律 9）══
   · **即死防禦每場（怪）reload 一次**（ver -888，Ray：「death guard 改成每一場
     （每個怪）都會 reload 一次」）—— 卡上仍是 `oncePerBattle`，語意由「一局一次」
     收窄成「**一場（怪）一次**」：同一局裡每換一隻怪就把 `deathGuardUsed` 解開。
     （ver -893 用詞：局＝結算、場＝一隻怪、盤＝一次清盤）
     ⚠ 這一支是唯一的解鎖點；九星「方舟」（無傷擊殺）那一條照舊獨立存在
       —— 那是「同一隻怪身上再賺回一次」，與換敵是兩件事。
   · 明晰之夢自 -886 起無限制發動，這裡不再需要上膛。 */
export function onEnemySet(){
  /* ⚠⚠⚠ **ver -971：每場 reload 收成 Lv7「蟹生星」的獎勵**（Ray：「兩條都收」）。
     -888~-970 這裡是無條件解開的（＝一場一次）；現在**本篇的三位**要有那顆星
     才解，沒有就退回卡上 `oncePerBattle` 的原義＝**一局一次**。
     ⚠ **試玩版不受影響**：蕾妮／馬季諾不在 `girls.who` 裡（`isGirl` 為 false），
       直接走到下面那一行 —— 他們照舊每換一隻怪 reload（§6.5.3「本篇與試玩版
       是兩套」的同一個原則：動之前先確認那張卡是誰在用）。 */
  const who = state.pickedPartner;
  if(prog.isGirl(who) && !prog.girlHas(who, 'guardPerEnemy')) return;
  state.deathGuardUsed = false;
}
/* ══ 九階強化「方舟」（ver -707（-893 前用詞），Ray：「無傷使敵 HP 歸零，可回復已使用的被動技」）══
   打倒一隻敵人的那一刻，**這一場全程無傷**就把用掉的一次性被動重新上膛：
   即死防禦（`deathGuardUsed`）。⚠ ver -886 起明晰之夢是無限制發動，不在這裡回復。
   ⚠⚠ 「無傷」是**逐隻**算的（`state.enemyHitsTaken`，ver -708，Ray：「是用逐隻，
     連戰才有意義的技能」）—— 不是整場的 `hitsTaken`：整場算的話，連戰只要中途挨過
     一次就永遠回不了，而這顆星的用處正是在連戰裡把用掉的被動一隻一隻賺回來。
   ⚠ 掛在 `combat.finishEnemyOrAdvance` 那個匯流點（自然清盤／按錯／逾時／
     聖徒化擊殺四條路都經過它，鐵律 8）。 */
export function onEnemyCleared(){
  /* ══ 連續無傷擊殺 → reload Install（ver -892 定為兩場；**ver -903 Ray 改成一場**：
     「諾薇兒改無傷一場就恢復聖徒化」）══ **次數在卡上**（`installReload.flawless`，
     鐵律 1）—— 這一支一個字都不必改，改的是那個數字。
     ⚠ 「無傷」逐隻算（`state.enemyHitsTaken`，同九星「方舟」的定義）——
       挨過一下就歸零重數。
     ⚠ 解槽走 `api.resetInstallSlot`（saint 的具名 setter，鐵律 9）。
     ⚠ 這一段在方舟那道守門**之前**：它與那顆星無關，沒有星也要生效。 */
  { const p0=currentPartner(), ir=p0 && p0.installReload;
    /* `needStar`（ver -971）＝要有那顆星才生效（諾薇兒 Lv3「探覓星」）。
       ⚠ 條件寫在**卡上**，這裡只讀（鐵律 1）；沒寫 `needStar` 的卡照舊無條件生效。 */
    const irOk = ir && (!ir.needStar || prog.girlHas(state.pickedPartner, ir.needStar));
    if(irOk && ir.flawless){
      if(state.enemyHitsTaken!==0) state.flawlessKills = 0;
      else{
        state.flawlessKills = (state.flawlessKills||0) + 1;
        if(state.flawlessKills >= ir.flawless){
          state.flawlessKills = 0;
          /* ⚠ 空槍才演（ver -896，Ray）：聖徒化還沒發動過就什麼都不做 ——
             那一槍本來就在膛裡，跳「聖徒再臨」是報一件沒發生的事。
             ⚠ 計數照樣歸零（同另外兩支的理由）。 */
          if(!state.saintUsedThisBattle) return;
          if(api.resetInstallSlot) api.resetInstallSlot();
          /* ⚠ 演出**先借她被動（即死防禦）那張 CI**（Ray：「先用被動 CI／聖徒再臨／
             SAINT RELOAD」；專屬圖之後再補 → 屆時在卡上寫 `installReload.cutin`）。
             ⚠ 英文那一行掛 `.reload`：與明晰之夢的 NIGHTMARE RELOAD 同一條金綠光，
               玩家才認得出「這是賺回一次發動」（樣式見 style.css）。
             ⚠ 已有演出在播就只跳字 —— 兩張 cut-in 疊在一起會互相蓋掉（同 fireBuff）。 */
          /* 卡上明寫 `cutin:null` ＝不演（ver -2960）；完全沒寫這一格才退回借被動那張。 */
          const ci = ('cutin' in ir) ? ir.cutin : (p0.passive && p0.passive.cutin);
          const label = `${ir.name||''}<span class="cutin-en reload">${ir.en||''}</span>`;
          /* 語音（ver -893，Ray 交件 vo_nouvelle_saintreload）：與 CI 同步起播，
             增益讀 tuning.fileGain 的逐支表（鐵律 7，不寫死在這裡）。 */
          if(ir.voice){ const vk=SFX.pickRot(ir.voice); const vo=asset(vk);
            if(vo) SFX.playVoice(vo, sfxGain(vk)); }
          api.floatDmg(ir.name||'','50%','30%',true);
          if(ci && !state.cutinPlaying && api.playCutin) api.playCutin(()=>{}, label, ci);
        }
      }
    } }
  if(!prog.hasStar('safina')) return;
  if(state.enemyHitsTaken!==0) return;
  state.deathGuardUsed = false;
  /* ⚠ ver -886：明晰之夢已改成無限制發動，沒有「用掉的一次」可以還 ——
     這顆星現在只回復即死防禦。 */
}
/* ══⚠⚠ **連續三次完美反擊 → reload 惡夢化**（ver -887，Ray：「安雅連續三次完美
   反擊可以 reload 夢魘化，第三次完美反擊 CI 字改成 Nightmare Returns 夢魘再臨」）══
   與索菈娜「獵手的戰吼」的兩段式同一個形狀（鐵律 8 的同族）：數連續次數，滿了
   就 `api.resetInstallSlot()`（saint 的具名 setter，把 `saintUsedThisBattle` 解開）
   —— 惡夢化與聖徒化、共鬥共用那一個槽，所以解開它就是「可以再發一次」。
   ⚠ 「連續」＝中間不能有非紅圈的判定：`onThreatResolved` 收到 `counter` 以外的
     等級就歸零（那是唯一知道判定等級的地方，鐵律 7）。
   ⚠⚠ **收的是「真實」判定，不是加成後的**（ver -887，Ray：「我偏向真實點到紅圈
     就發動，而靠技能強制算成紅圈發動的就不算」）：明晰之夢發動期間任何一圈都會被
     算成紅圈（-740），拿加成後的等級來數，這條被動就會**自己養活自己**（發動中的
     每一發都續一次連段）。`defense.resolveThreat` 現在同時報兩個等級，這裡讀
     `realGrade`（見那一支的 `realCounter`）。
   ⚠ 第三次那一發**即使效果還在跑也照演**：那一拍的重點是「夢魘再臨」這張 CI，
     擋掉玩家就看不到自己把惡夢化賺回來了。 */
/* ══ 安雅「赤爪星」：連續十次反擊成功（不限圈色）→ 回填主動技（ver -1778，Ray）══
   `fired` 由 defense 回報（那一次有沒有真的開火）；沒開火的那一次**不算數也不中斷**。
   ⚠⚠ **中斷只有一種：斷 combo**（ver -2007，Ray：「赤爪星目前沒有發動，發動條件是連續十次反擊，
     中間未被斷 combo」）—— 點錯／逾時／受擊，與 `state.combo=0` 同一處歸零（combat／saint）。
     -1778 原本「沒開火就歸零」＋「到 10 次槍沒空就把計數丟掉」，兩條都會讓它看起來永遠不發動。
   ⚠ 滿 10 次但主動技還在膛裡（沒用過）＝**留著蓄滿的計數**，用掉之後下一次反擊就回填。
   ⚠ 回填的是**主動技**（`partnerActiveUsed`，一局一次那一格），立即生效（同索菈娜海宣星），不是 Install。 */
export function onCounterResult(fired){
  const who = state.pickedPartner;
  const need = prog.girlBonus(who,'counterReloadActive');
  if(!(need>0) || !fired) return;
  state.counterStreak = Math.min(need, (state.counterStreak||0) + 1);
  if(state.counterStreak < need) return;
  if(!state.partnerActiveUsed) return;          // 空槍才回填（同 -896 的規矩）；計數蓄滿留著
  state.counterStreak = 0;
  state.partnerActiveUsed = false;
  const act = (currentPartner()||{}).active || {};
  api.floatDmg((act.name||'')+' RELOAD','50%','30%',true);
}
export function onThreatResolved(g){
  if(g === 'counter'){ onCounter(); return; }
  state.lucidStreak = 0;           // 連續中斷（非紅圈）
}
export function onCounter(){
  if(state.over || state.saintMode || state.niMode) return;   // 演出中不插隊（同 checkLowHpBuff）
  const p = currentPartner();
  const pas = p && p.passive;
  if(!(pas && pas.key==='firstCounter')) return;
  state.lucidStreak = (state.lucidStreak||0) + 1;
  const need = pas.fireStreak || pas.reloadStreak || 3;
  /* ⚠⚠ **槽是空的才叫 reload**（ver -896，Ray：「如果該場還沒使用過聖夢鬥，就不會出
     reload，要空槍才有 reload」）—— 惡夢化還沒發動過的話那一槍本來就在膛裡，
     跳「夢魘再臨」等於報一件沒發生的事。
     ⚠ 連段**照樣歸零**：那三次已經兌現過（只是這一次沒有東西可以還），
       不歸零的話下一次完美反擊就會立刻又觸發一次。 */
  /* `reloadNeedStar`（ver -974）＝要有那顆星才會回填（安雅 Lv3「烙印星」）。
     ⚠ 條件寫在**卡上**，這裡只讀（鐵律 1，同 `installReload.needStar`）。
     ⚠ 只擋 **reload**，不擋連段計數與明晰之夢本體 —— 那兩件事本來就與這顆星無關。 */
  const starOk = !pas.reloadNeedStar || prog.girlHas(state.pickedPartner, pas.reloadNeedStar);
  const canReload = !!state.saintUsedThisBattle && starOk;
  const streakHit = state.lucidStreak >= need;
  const reload = streakHit && canReload;
  if(streakHit){
    state.lucidStreak = 0;
    if(canReload && api.deferInstallReload) api.deferInstallReload();   // 惡夢化再一次 —— ver -1775 起**下一場**才生效（Ray）
  }
  /* ver -3039（Ray：「夢中夢改成連續三次紅圈反擊成功才發動」）：連續到 `fireStreak` 那一發才發動（-886 是每次完美反擊都發動）。
     ⚠ 計數在上面已經 +1、到 need 時歸零 —— 這裡用「歸零前的值」判：streakHit。 */
  if(!streakHit) return;
  fireBuff(pas, reload);
}
/* ══⚠⚠ 明晰之夢**發動中**？（ver -740，Ray：「明晰夢增加發動期間反擊不論哪一圈
   都算完美反擊，傷害跟評價都是。並且發動期間會指引每一個應點格」）══
   「發動期間」＝buff 旗標亮著的那一段（`state.lowHpBuff`，時長走 `buffSeconds`）。
   ⚠ 只有**安雅的明晰之夢**（passive `firstCounter`）算：馬季諾的高裝藥彈共用
     同一支旗標，但那是挑戰限定的另一招（ver -694：正篇不會有他，別動他）——
     所以判的是「旗亮著**而且**現任搭檔的被動是 firstCounter」。
   ⚠⚠⚠ **ver -974（Ray 改定）：它不再把整帶升成紅圈**（-740 已推翻）——
     現在只做兩件事：**命中壓成 100%**（`counterHitForced`）＋**攻擊力照星升級**
     （`counterAtkStep`，赤足星→橘圈、蹄鐵星→紅圈）。免傷、完美反擊計數、折秒、
     硬直一律照玩家**真的點到的那一帶**（「判定還是分色」）。
   讀它的三處：`counterAtkStep`／`counterHitForced`（defense 問）／
     `combat.markNext`（全程指格，這一條沒變）。 */
export function lucidActive(){
  if(!state.lowHpBuff) return false;
  const p = currentPartner();
  const pas = p && p.passive;
  return !!(pas && pas.key==='firstCounter');
}
/* 明晰之夢期間普攻的**基本攻擊**加成（ver -1700，卡上的 `passive.baseAtk`）——
   沒發動＝0。只由 `combat.hitDamage` 讀（那是普攻的唯一計算點）。 */
export function lucidBaseAtk(){
  if(!lucidActive()) return 0;
  const p = currentPartner();
  return +(p && p.passive && p.passive.baseAtk) || 0;
}
/* ══ 獵手的直覺（`perfectStreak`，索菈娜的被動，ver -803）══
   連續 `streak`（3）輪完美清盤 → 開一段 `energyBoostUntil`（破防值累積 ×`energyMul`）。
   ⚠ combat.clearBoard 每清一盤呼叫（帶那一盤的 `boardClean`）——完美就累加、破功歸零。
   ⚠ 變身／演出中不計不發（同 checkLowHpBuff 的守門）：那時清盤的語意不同。 */
/* ══ 破防值累積加速的那一段窗（ver -976 抽出）══ 兩個地方共用**同一個執行體**
   （鐵律 8）：獵手的戰吼（被動）與「曳弦星」（Lv3：主動技發動後追加 10 秒）。
   ⚠ 倍率不在這裡 —— `addEnergy` 讀 `passive.energyMul`（那是卡上的，鐵律 1）。
   ⚠ 計時器走既有的盤外金光柱（同免傷窗／吸血窗／明晰之夢）。 */
function fireEnergyBuff(sec){
  if(state.over || !(sec>0)) return;
  state.energyBoostUntil = Date.now()+sec*1000;
  if(api.lucidFlood) api.lucidFlood(sec);
}
export function onBoardCleared(clean, br){
  /* ══ 盤面窗的**唯一**拔旗點（ver -1014，鐵律 9）══ 放在最前面：底下那幾道
     守門（不是索菈娜就 return、變身期間就 return）不該影響「清盤了」這件事。 */
  guardHealBoard = false;
  vampBoard = false;
  /* BR 清的盤不算進戰吼的連續計數（ver -1829，Ray）—— 不加一、也不歸零，當作這一盤不存在。 */
  if(br) return;
  const p = currentPartner();
  const pas = p && p.passive;
  if(!(pas && pas.key==='perfectStreak')) return;
  if(state.saintMode || state.niMode || state.coopMode || state.over) return;
  if(!clean){ state.svPerfectStreak = 0; return; }
  state.svPerfectStreak++;
  /* ══⚠⚠⚠ **ver -976（Ray 的射手座卡）：改回單段** ══
     > 「被動技：獵手的戰吼，**連 5 盤**完美清盤增加 10 秒的破防值累積量 200%」
     ⚠⚠ **推翻 ver -837／-894 的兩段式**（連 3 發動／連 5 再發動＋重置共鬥）：
       門檻回到卡上那一個數字，reload 共鬥搬到 Lv7「聚落星」（主動技發動時）。
     · 門檻 ＝ `passive.streak`(5) − Lv5「箭頭星」的 `roarStreakCut`(2) ＝ 3。
       **只有這一處在算**（鐵律 7）：Lv2「海宣星」那句「5 盤戰吼可 reload 主動技」
       指的就是這個門檻，不是另一個數字。
     · 滿了就發動並**歸零重頭數**（單段沒有「留著等下一階」的理由）。
     ⚠ 語音兩支輪播（Ray：「被動語音改輪播」）—— 走既有的 `SFX.pickRot`。 */
  const need = Math.max(1, (pas.streak || 5) - prog.girlBonus(state.pickedPartner,'roarStreakCut'));
  if(state.svPerfectStreak < need) return;
  state.svPerfectStreak = 0;
  const vkey = SFX.pickRot(pas.voice);
  /* 「海宣星」（Lv2，ver -976）：戰吼發動時**回填主動技**。
     ⚠ 與 Lv7 的「回填共鬥」是兩件事：那一個掛在主動技發動時（見 supplyRefill）。 */
  if(prog.girlHas(state.pickedPartner,'roarReloadActive')) state.partnerActiveUsed = false;
  const nm = pas.name;
  const en = pas.en;
  const sec = pas.buffSeconds || 10;
  /* ⚠⚠ **計時器走既有的盤外金光柱**（ver -879，Ray：「索拉娜被動計時器加上」）——
     `api.lucidFlood(秒)` 就是 ver -749 為同一個問題（Ray：「諾薇兒的被動怎麼沒有
     計時器？」）做的那一支，現在服務明晰之夢與諾薇兒的免傷窗。獵手的戰吼開的
     也是一段看不見的限時窗（破防加速），照鐵律 8 用同一支，不另做一套讀法不同的。 */
  const fire = ()=> fireEnergyBuff(sec);
  const vo = asset(vkey); if(vo) SFX.playVoice(vo, sfxGain(vkey));
  api.floatDmg(nm,'50%','34%',true);
  if(state.cutinPlaying){ fire(); return; }        // 已有演出在播 → 只跳字、buff 立即起算
  /* CI 隨機輪播（ver -809，Ray）：`cutin` 寫成陣列＝發動時隨機挑一張（三張合擊圖）。 */
  const cut = Array.isArray(pas.cutin) ? pas.cutin[Math.random()*pas.cutin.length|0] : pas.cutin;
  api.playCutin(()=>{
    fire();
    if(state.over) return;
    api.resetEnemyTimers(); api.scheduleAssault();
    /* 伙伴被動發動後標示當前應點格（ver -833，Ray）：獵手的直覺在清盤那一刻發動，
       cut-in 撤下時下一盤已經擺好（clearBoard → goNextBoard 是同步接著跑的）——
       指的就是新盤的第一格。走既有的 hintCurrentCell（鐵律 8）。 */
    if(api.hintCurrentCell) api.hintCurrentCell();
  /* ⚠⚠⚠ **ver -998 修：這裡本來還在用 `reload`，而那個變數 -976 就刪掉了** ══
     -976 把戰吼由兩段式改成單段（reload 共鬥移到 Lv7 的主動技），連同
     `let vkey, reload=false;` 一起拿掉 —— 但這一行的樣板字串沒跟著改。
     樣板字串是**呼叫 playCutin 時就求值**的，所以戰吼一發動就丟 ReferenceError，
     `onBoardCleared` 整支炸在 `clearBoard` 中間 → **下一盤沒被建出來＝盤面消失**
     （Ray 回報：「盤面打到一半又不見了，用的是索拉娜，感覺是被動發動時不見的」）。
     ⚠⚠ 這與 ver -963（MB 的 reload 標籤交叉寫錯）是**同一個病的第二次**：
       改語意的那一版，**要把所有讀它的地方掃一遍**（教訓 5）。
     ⚠ 單段的戰吼沒有「reload 那一發」，所以 `.reload` 那個 class 整個不要。 */
  }, `${nm}<span class="cutin-en">${en||''}</span>`, cut, { full:true });   // 被動技全屏（ver -874，Ray）
}
/* 明晰之夢的秒數 ＝ 卡上 `buffSeconds` ＋ 星的 `lucidSec`（赤足／鐵蹄各 +5）。
   ⚠ ver -1778 修：星的 `lucidSec` 從 -974 起**從來沒有人加**（fireBuff 只讀卡上的 5 秒）。 */
function lucidSeconds(pas){
  const add = (pas && pas.key==='firstCounter') ? prog.girlBonus(state.pickedPartner,'lucidSec') : 0;
  return (pas.buffSeconds || 10) + (add||0);
}
/* ══ 夢境破碎・非夢魘化期間（ver -1778，Ray）══ 主動進入明晰之夢那一套增益。
   ⚠ ver -1779（Ray）：**要演 cut-in**，cut-in 期間整場凍結（`playCutin` 通用規則）；
     撤下之後**不重排敵人計時**（fireBuff 那一支會 resetEnemyTimers）—— 「不重置場上攻擊圈」。
     增益在 cut-in 撤下才起算（同 fireBuff：演出期間盤面鎖著，從發動那一刻起算等於白送）。 */
/* 清醒夢（ver -2606，Ray：「安雅主動技效果改成敵人的 d 跟 a 速度減半 10 秒」）：
   敵人的延時讀秒（D）與攻擊圈的縮圈（A）都變成 1/slowMul 倍時間
   （ver -2607，Ray：「縮圈變慢，不是頻率變慢」「d 讀秒 x2」—— 攻擊頻率不動）。倍率只由 state.enemyTimeK() 算。 */
let slowEndTimer=null;
function startEnemySlow(pas, act){
  const sec = (act && act.slowSec) || 10, mul = (act && act.slowMul) || 0.5;
  const go = ()=>{
    if(state.over) return;
    const was = (Date.now() < state.enemySlowUntil);
    state.enemySlowMul = mul;
    const until = state.enemySlowUntil = Date.now() + sec*1000;
    if(!was){ if(api.stretchIntervalDeadline) api.stretchIntervalDeadline(1/mul);
              if(api.rescaleCharge) api.rescaleCharge(1/mul); }   // 已亮著的圈從這一刻起變慢、不跳
    clearTimeout(slowEndTimer);
    slowEndTimer = setTimeout(()=>{
      if(state.enemySlowUntil !== until) return;     // 換場歸零或又續了一次 → 不是這一次的結束
      if(api.rescaleCharge) api.rescaleCharge(mul);  // 恢復原速：亮著的圈照比例換回
    }, sec*1000);
  };
  const vk = SFX.pickRot(pas.voice); const vo = asset(vk); if(vo) SFX.playVoice(vo, sfxGain(vk));
  const nm = (act && act.name) || pas.name, en = (act && act.en) || pas.en || '';
  if(state.cutinPlaying || !api.playCutin){ api.floatDmg(nm,'50%','34%',true); go(); return; }
  api.playCutin(go, `${nm}<span class="cutin-en">${en}</span>`, (act && act.cutin) || pas.cutin);
}
/* 「5 秒普攻加倍」的執行體（`lowHpBuff` 與 `firstCounter` 共用，鐵律 8）。 */
function fireBuff(pas, reload){
  /* `reload`＝這一發是「連續三次」那一發（ver -887）：CI、浮字、語音都換成夢魘再臨。
     ⚠ ver -894：專屬圖與語音已交件（卡上的 `reloadCutin`／`reloadVoice`）——
       不再沿用明晰之夢那張。卡上沒寫就退回原本那一套（鐵律 1）。 */
  const nm = (reload && pas.reloadName) ? pas.reloadName : pas.name;
  const en = (reload && pas.reloadEn)   ? pas.reloadEn   : pas.en;
  const sec = lucidSeconds(pas);
  const fire = ()=>{
    if(state.over) return;
    api.setLowHpBuff(true);
    clearTimeout(lowHpTimer);
    lowHpTimer = setTimeout(()=>{ api.setLowHpBuff(false); lowHpTimer=null; }, sec*1000);
    /* 明晰之夢（ver -740）：發動那一刻就把當前應點格指出來 —— 之後每一格
       由 combat.markNext 接手（它看 lucidActive），一路指到技能結束。
       ⚠ ver -833 起**兩支被動都指**（Ray：「所有戰鬥中的伙伴主被動…發動後都要
         標示現在應該點的格子」）—— 高裝藥彈（lowHpBuff）發動那一刻也指一次
         （只有明晰之夢有後續的全程指引，那是 lucidActive 的事）。 */
    if(api.hintCurrentCell) api.hintCurrentCell();
    /* 時限視覺（ver -746）：金光從盤底淹起，`sec` 秒到頂＝與上面那顆計時器
       同一刻結束（爆散由 setLowHpBuff(false) 那一端演）。 */
    if(pas.key==='firstCounter' && api.lucidFlood) api.lucidFlood(sec);
  };
  /* 語音：陣列＝輪播（ver -759；-837 起走 SFX.pickRot，鐵律 8）。
     ⚠ reload 那一發用它自己的語音（ver -894）。 */
  const vk = SFX.pickRot((reload && pas.reloadVoice) ? pas.reloadVoice : pas.voice);
  const vo = asset(vk); if(vo) SFX.playVoice(vo, sfxGain(vk));
  api.floatDmg(nm,'50%','34%',true);
  /* 這一發用哪張 CI：reload 那一發卡上**有寫**就用它（空字串＝刻意不放，ver -2084），沒寫才退回 `cutin`。 */
  const ci = (reload && pas.reloadCutin !== undefined) ? pas.reloadCutin : pas.cutin;
  if(state.cutinPlaying || !ci){ fire(); return; }   // 已有演出在播／這一發不放 CI → 只跳字、buff 立即起算
  api.playCutin(()=>{
    fire();                                   // cut-in 撤下才起算，秒數完整可用
    if(state.over) return;
    api.resetEnemyTimers();                   // 同其他 cut-in 的慣例
    api.scheduleAssault();
     /* ⚠ reload 那一發的英文行加 `.reload`（ver -891，Ray：「用顯眼的字寫
        NIGHTMARE RELOAD…要讓人一看就知道夢魘可以再用了」）—— 副標平常是 16px 的
        小字，那一行要跳出來才讀得到「可以再發一次」。樣式在 style.css。 */
  }, `${nm}<span class="cutin-en${reload?' reload':''}">${en||''}</span>`,
     ci);   // 專屬 CI（ver -894；判斷見上面 `ci`）
}
export function checkLowHpBuff(){
  /* ⚠⚠ **惡夢化期間不發動**（ver -688，Ray：「明晰之夢在夢魘期間不發動，如果是
     夢魘期間 hp 降到標準以下，要等夢魘退掉才會發動」）——
     那一段的失血是**它自己的代價**（倒數槽），不是被打到；在那裡發動等於把
     惡夢化的代價換成獎勵。
     ⚠ **不要在這裡把 `lowHpArmed` 用掉**：直接 return 就好 —— 上膛狀態留著，
       惡夢化收尾時 `saint` 會再叫一次這一支，那時才真的發動（那就是「等夢魘退掉」）。
     ⚠ 聖徒化那一條（`saintMode`）本來就在，同一個理由。 */
  if(state.saintMode || state.niMode || state.over) return;
  const p = currentPartner();
  const pas = p && p.passive;
  if(!(pas && pas.key==='lowHpBuff')) return; // 非馬季諾：不判定（lowHpBuff 由開場重置歸位）
  const th = pas.threshold || 0.20;
  const low = state.playerHp>0 && state.playerHp <= state.playerMax*th;
  if(!low){ lowHpArmed = true; return; }      // 回到門檻上 → 重新上膛（進行中的 buff 由計時器自然收）
  if(!lowHpArmed) return;                     // 門檻下已觸發過 → 不重複發動
  lowHpArmed = false;
  const sec = pas.buffSeconds || 10;
  const fire = ()=>{                          // 起算 10 秒 buff（時間到自然結束，可跨盤）
    if(state.over) return;
    api.setLowHpBuff(true);
    clearTimeout(lowHpTimer);
    lowHpTimer = setTimeout(()=>{ api.setLowHpBuff(false); lowHpTimer=null; }, sec*1000);
  };
  const vo = asset(pas.voice); if(vo) SFX.playVoice(vo, sfxGain(pas.voice));   // SE（→ vo_hc_rounds；增益見 tuning.fileGain）
  api.floatDmg(pas.name,'50%','34%',true);
  if(state.cutinPlaying){                     // 已有演出在播（如即死防禦 cut-in）→ 只跳字、buff 立即起算
    fire();
    return;
  }
  api.playCutin(()=>{
    fire();                                   // cut-in 撤下才起算，10 秒完整可用
    if(state.over) return;
    api.resetEnemyTimers();                   // cut-in 撤下瞬間重置敵大絕/延時倒數（同其他 cut-in 慣例）
    api.scheduleAssault();
  }, `${pas.name}<span class="cutin-en">${pas.en||''}</span>`, pas.cutin);
}

/* 全重置（combat.startGame / startIntruderFight 調度）：清 10 秒計時器、上膛旗標歸位。
 * state.lowHpBuff 本體由 combat 於開場自清；此處只清 partner 自有狀態。 */
export function reset(){
  /* ver -886：明晰之夢改成無限制發動，沒有「上膛」這回事了（`fcArmed` 已撤）。 */
  /* ⚠ ver -891（-893 前用詞）：連段**不在這裡清**（Ray：「luciddream 跟獵手的戰吼次數可跨場
     （怪）累積」）—— 清與搬都由 combat 的 startGame／sessionCarry 決定，
     那裡才知道這一場接不接得上上一格（鐵律 9：一個狀態一個擁有事件）。 */
  clearTimeout(lowHpTimer); lowHpTimer=null;
  lowHpArmed = true;
  immuneUntil = 0; guardHoldUntil = 0; guardHealBoard = false;    // 免傷窗不跨場（ver -740）；回血窗改盤面制（-1014）
  vampUntil = 0; vampBoard = false;           // 吸血窗不跨場（ver -964／-1014）
  missGuardArmed = true;                      // 容錯（引路星）開場上膛（ver -1014）
  burstBuffUntil = 0;                         // 夢境破碎的反擊增益窗不跨場（ver -974）
}
