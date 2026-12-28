/* ============================================================================
 *  modules/defense.js — 三級防禦（大絕紅點判定系統）
 *  ---------------------------------------------------------------------------
 *  職責：大絕排程與紅點的生成/縮放/判定。依剩餘時間比例 ratio 分三段——
 *    ratio 0.35~1.0 → Defense（黃圈）｜0.12~0.35 → Perfect（橘圈）｜<0.12 → Counter（紅圈）
 *    ⚠ ver -706：每一帶「反不反擊／打多少／命中率／挨多少」全部讀卡上的 `bands`
 *      （config 的 `weaponBand`，唯一的計算點）。舊的 defenseDamageScale 等欄位已退役。
 *    ratio 0.12~0.35 → Perfect（免傷；散彈改 perfectDamageScale 打反擊傷）
 *    ratio 0~counterWin → Counter（免傷 + weapon 反擊）
 *    Boss 多發（ASSAULT_SHOTS / ASSAULT_GAP_MS）。
 *
 *  狀態擁有者：3.3（threats / threatTick / assaultTimer）。大絕大寫參數與門檻
 *    由 enemy 於 setEnemy 寫入 state、本模組只讀。門檻常數讀 config。
 *
 *  依賴：import state / config / audio。對玩家/敵人造成效果一律走 combat 於
 *    啟動時注入的 api（enemyAttack / floatDmg / triggerAtkBuff / weaponCounter），
 *    不 import combat/weapon（維持 §2 依賴方向，不製造反向依賴）。
 * ========================================================================== */

import { GAME_CONFIG, asset, sfxGain, weaponOf, weaponBand, blockPushSecOf } from '../config.js';
import { state, addPerfect, addPerfectCounter, storyMode, enemyTimeK } from '../state.js';
import { SFX } from '../audio.js';
import { seSrc } from './story.js';   // 空槍音的路徑（ver -1807）
import { L, fmt } from '../i18n.js';   // 多語言（防禦浮動字）
import * as settings from './settings.js';  // 敵攻警告開關（fxOn('alert')，ver -748）
import * as prog from '../script/progress.js';   // 副武器壓制力（ver -3041，progress.subSuppress；葉模組）

const $ = id => document.getElementById(id);
const T = GAME_CONFIG.tuning;
const DEF_DEFENSE_MIN = T.defDefenseMin;   // ratio 0.35~1.0：Defense（傷害減半）
const DEF_PERFECT_MIN = T.defPerfectMin;   // ratio 0.12~0.35：Perfect（免傷）
const SAINT_BLOCK_DIVISOR = T.saintBlockDivisor;   // 聖徒化期間格擋推進量（下一輪聖徒化才會實際觸發）
/* 大絕（門檻波）的黃圈反擊命中率（ver -968，Ray 定案）—— 見 config 那一段的說明。 */
const ULT_BLOCK_HIT = (T.ultBlockHit!=null) ? T.ultBlockHit : 0;
// 開場第一發的延遲改**逐怪**（ver -795）：範圍在 state.ASSAULT_OPEN_MIN/MAX（由 enemy.setEnemy
// 從卡上的 openAssault 讀，預設 1~2 秒）。原本寫死 0~3 秒的 ULT_OPEN_MS 已移除。

// combat 於啟動時注入所需回呼
let api = {};
export function init(a){ api = a; }

/* ---------- 教學調整（config.tutorial）----------
 *  effAssaultDamage：教學中敵大絕基礎傷害一律 enemyAtkDamage（=2）；
 *    Defense 格擋沿用 defenseDamageScale 再減半 → 1（「除非被防禦減半」）。
 *  按錯/延時懲罰的同款覆寫在 combat 的 tutAtkDmg（同一 config 值，兩處同源）。
 *  ⚠ 判定用 tutorialRun（存續到勝負）：聖徒化收尾段落結束後（tutorialActive=false）
 *    收尾盤仍是教學戰，攻擊力必須鎖 2。 */
const TUT = () => GAME_CONFIG.tutorial || {};

/* ── 圈的大小（ver -552，Ray 指定三類武器的觸碰範圍）──────────────────
   視覺圈直徑＝visDia(ratio)（20+90r，唯一那條式子）；**觸碰圈**依武器類別另算：
     連射 orangeOnRed：平時同視覺，只剩紅圈時（ratio<defPerfectMin）擴到
                       橘圈的最大（＝進橘圈那一刻 0.35 的大小）
     散射 yellowMax  ：不論縮到多小，永遠＝黃圈最大（生成時的滿圈）
     高爆 visual     ：永遠＝視覺當下大小
   DOM：外層 .reddot＝觸碰區（它的 rect 就是判定），視覺畫在內層 .rd-vis ——
   dot 自己的 listener 與 main.js 的 hitThreatAt 都以外層 rect 判，天然同一份。 */
const visDia = r => 20 + 90*r;
function hitDia(ratio){
  const w = weaponOf(state.equippedWeapon, storyMode());
  const zone = (GAME_CONFIG.weaponCatHitZone||{})[w && w.cat] || 'visual';
  if(zone==='yellowMax') return visDia(1);
  if(zone==='orangeOnRed' && ratio<DEF_PERFECT_MIN) return visDia(DEF_DEFENSE_MIN);
  return visDia(ratio);
}
function effAssaultDamage(){
  return (state.tutorialRun && TUT().enemyAtkDamage!=null) ? TUT().enemyAtkDamage : state.ASSAULT_DAMAGE;
}
/* ══⚠⚠ **這一顆圈值多少傷害**（ver -939，Ray：「每個圈 atk 多少」）══
   一般攻擊的圈＝敵人卡的 `attack`（`ASSAULT_DAMAGE`）；**大絕那一波的圈**另有
   自己的攻擊力（`ult.atk`）—— 那正是「大絕」與「一般攻擊」的差別之一。
   ⚠ 教學一律照 `enemyAtkDamage`（2）壓平：那一場的傷害是教材不是數值設計，
     所以 `effAssaultDamage()` 優先，不讓大絕在教學裡把人打死。
   ⚠ 一個計算點（鐵律 7）：滿額命中與擋一半都問這一支，不要各自去翻 `enemyUltAct`。 */
function ringDamage(th){
  if(state.tutorialRun && TUT().enemyAtkDamage!=null) return TUT().enemyAtkDamage;
  const ua=state.enemyUltAct;
  if(th && th.ult && ua && ua.atk>0) return ua.atk;
  if(th && th.atk>0) return th.atk;   // 分離怪自己的圈（ver -2983）：用分離怪卡上的攻擊力
  return effAssaultDamage();
}

/* ---------- 大絕頻率（擁有者管道）----------
 *  ASSAULT_MIN / ASSAULT_MAX 為 defense 擁有（3.3）。聖徒化需暫時改密集頻率、離場再還原——
 *  saint 只「讀」現值存進自有的 saintPrevAssault，實際「寫」一律經此 setter（經 combat 注入的 api），
 *  維持「跨擁有者寫入走擁有者管道」的契約（見 CLAUDE.md 3.3）。 */
export function setAssaultRate(min, max){
  state.ASSAULT_MIN = min;
  state.ASSAULT_MAX = max;
}

/* ---------- 大絕排程 ---------- */
// 每盤開場呼叫：開場保證，逐怪的延遲範圍內隨機發動第一發（ver -795，預設 1~2 秒）。
export function scheduleOpeningAssault(){
  const lo=state.ASSAULT_OPEN_MIN, hi=state.ASSAULT_OPEN_MAX;
  scheduleAssault(lo + Math.random()*Math.max(0, hi-lo));
}

export function scheduleAssault(firstDelayMs, spanMs){
  clearTimeout(state.assaultTimer);
  /* ⚠ 計時挑戰：靶子**不攻擊**（ver -396）—— 連排程都不要開，不然紅點與蓄力槽
     還是會演一遍（`enemyAttack` 只擋得住扣血，擋不住畫面）。
     ⚠ 例外：`timeAttack.assaultOn`（ver -858，杰羅的「蕃茄人11號」——Ray：「3秒發動
       一次攻擊，被擊中的話時間加3秒」）＝照常排程，被打中的帳走 enemyAttack
       的加秒分支（hitPenaltySec）。 */
  if(state.timeAttack && !state.timeAttack.assaultOn) return;
  /* `spanMs`（12-08 卡上 everyFromLast）＝這一波從第一顆到最後一顆要多久：頻率改從**最後一顆**起算
     （Ray：「前波最後一個跟後波第一個最少隔三秒最多四秒」）。只有剛發完一波、立刻排下一波的那一處會給。 */
  const delay = (firstDelayMs!=null) ? firstDelayMs
                                     : state.ASSAULT_MIN+Math.random()*(state.ASSAULT_MAX-state.ASSAULT_MIN) + (spanMs||0);
  state.assaultTimer=setTimeout(()=>{
    // overkill/演出/轉場期間不生成；聖徒化期間照常出攻擊點
    if(state.over||state.enemyHp<=0||state.cutinPlaying||state.transitioning){ scheduleAssault(200); return; }
    if(state.coffinVeilUp){ scheduleAssault(300); return; }
    if(state.suckHold){ scheduleAssault(300); return; }   // 吸根蚊吸血中（12-12）：吸到清盤擊退、飛回原位之前不出新圈
    if(state.cryptRush){ scheduleAssault(300); return; }   // 墓穴突襲進行中（12-07）：期間沒有 ADM   // 敵窗石棺蓋著（12-05 Ray：「上棺蓋下時不跑攻擊圈 但是 D 值照跑」）＝攻擊圈延後；延時倒數不受影響
    // 教學：暫緩大絕的情境統一問 tutorial.assaultSuppressed（首回合純清盤／劇情殺盤／
    //   場上已有紅點＝一次只出一顆），經 combat 注入轉交
    if(api.assaultSuppressed && api.assaultSuppressed()){ scheduleAssault(250); return; }
    /* ⚠ 「不疊圈」（敵人卡的 `stack:0`，ver -1582 由 `noStack` 改名）：場上還有紅點就不再生一顆，
       等它被解掉。⚠ 用**重排**不是丟掉 —— 丟掉的話這一隻怪會在玩家慢一拍之後
       整場不再攻擊。 */
    if(state.enemyNoStack && state.threats && state.threats.length){ scheduleAssault(300); return; }
    if(state.enemyMaxRings && state.threats && state.threats.length >= state.enemyMaxRings){ scheduleAssault(300); return; }   // 卡上 maxRings（ver -2459）
    /* 卡上 enrage（ver -2459）：血掉到門檻下的第一次排程起，縮圈時間 ×chargeMul（之後每一顆都照新的速度縮） */
    { const eg=state.enemyEnrage; if(eg && !state.enrageOn && state.enemyHp <= state.enemyMax*(eg.hp/100)){ state.enrageOn=true; const k=(eg.chargeMul||1), now=Date.now(); state.CHARGE_SECONDS *= k; state.threats.forEach(th=>{ th.t0 = now-(now-th.t0)*k; }); } }   // 已經亮著的圈照比例換算，不會一換速度就瞬間收圈
    // cut-in／清盤後緩衝期內敵不發動，等窗口過了再排
    if(Date.now() < state.enemyAtkSuppressUntil){ scheduleAssault(state.enemyAtkSuppressUntil - Date.now() + 50); return; }
    /* ══ 大絕（ver -760，Ray 的敵攻四態定義：延時／攻擊（一般圈）／失誤／大絕）══
       卡上 `ult:{ hp:30, act:'ring4' }` ＝ hp 掉到 30% 以下起，這一次攻擊改走
       具名行為（ULT_ACTS 那張表）；沒到門檻＝照常出一般圈（startCharge）。
       ⚠ 判在**發動那一刻**：打到門檻下的下一次排程自然切換，不用另掛監聽。 */
    /* 墓穴突襲（gk_crypt）不在這裡發動：12-07 Ray「這個動畫是 a 命中以後才發生的」⇒ 照常出圈，命中由 combat.enemyAttack 接。 */
    const ua=state.enemyUltAct;
    const belowHp = ua && state.enemyHp <= state.enemyMax*(ua.hp/100);
    if(belowHp){
      const fire=force=>{ if(ua.act && ULT_ACTS[ua.act]) ULT_ACTS[ua.act](force, ua);   // 具名波（ring4＝4 同時）
                          else spawnWave(ua.count, ua.gapMs, true, force); };       // 依次波：count 顆、每顆隔 gapMs
      const lead=bigWipeLead(ua);
      if(lead>0) waveTimers.push(setTimeout(()=>{ if(state.over||state.enemyHp<=0||state.cutinPlaying) return; fire(true); }, lead));
      else fire(false);
    }else startCharge();
    /* 下一波的排程（ver -798）：門檻行為可自訂 CD（整波之間的冷卻，自這一波起算）；
       沒寫＝照常規頻率（ASSAULT_MIN~MAX）。⚠ 不疊圈仍在排程層擋著：場上有圈就重排，
       所以 CD 是「最快多久一波」，不是保證。 */
    if(belowHp && ua.cdMs!=null) scheduleAssault(ua.cdMs);
    else if(!belowHp && ((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).everyFromLast)
      scheduleAssault(null, Math.max(0,(state.ASSAULT_SHOTS||1)-1)*(state.ASSAULT_GAP_MS||0));
    else scheduleAssault();     // 立即排下一個 → 錯開生成、可累積多個
  }, delay);
}
/* 一波攻擊圈：`count` 顆、每顆隔 `gapMs` **依次**隨機出現（gapMs=0＝同時）。
   ⚠ startCharge（Boss 的 ASSAULT_SHOTS/GAP_MS）與 ring4 都是它的特例——同一支（鐵律 8）。 */
/* `isUlt` ＝這一波是**血量門檻的特殊波**（卡上的 `ult:{hp,…}`）—— 由它生出來的圈
   打中時走「大絕」那一種受擊特效（ver -932，見 releaseAssault）。 */
/* ══⚠⚠⚠ **波內後續那幾顆的計時器要收得起來、而且要再問一次守門**
   （ver -1019，Ray：「BR 時敵人還在丟攻擊圈啊，沒修正到」）══
   -1018 把「破防期間不發動攻擊」擋在 `scheduleAssault` 的排程層 —— 但**一波多顆**
   （鹿主的 `ult:{count:4, gap:1}`）是在**第一顆發射的那一刻**就把後面三顆的
   `setTimeout` 全部排好了。那三顆：
     · **不問 `assaultSuppressed`** → 破防窗口正中間照樣掉圈
     · **沒有被任何人記著** → `resetEnemyTimers()`／`stopAll()` 清不掉它們
       （換敵、結算、退出之後還會噴 —— 那是同一個洞的另一半）
   ⇒ 兩件一起修：存進 `waveTimers`（唯一的清除點在 `clearWaveTimers`），
     並在每一顆真的要出來之前**再問一次**那道守門。
   ⚠ 守門成立時**這一顆就不出**（不是延後）：破防窗口只有 4 秒，延後等於窗口一收
     全部一起爆出來 —— 那比照樣掉圈更糟。 */
let waveTimers = [];
function clearWaveTimers(){ waveTimers.forEach(clearTimeout); waveTimers = []; }
/* ══ Boss 大招前震盤（12-18 A.L.「Boss 級的大招發招前，一律先把盤面震掉，再放招」「讓玩家在大招前被迫離開盤面，抬頭看敵人演出」）══
   卡上 `bigWipe:{ on:'ult', se?, ms?, shake?, lead?, every? }` ＝血量門檻那一波（`ult`）就是大招：
   先走 enemy.roarWipe（唯一那一支）把盤面震掉，`lead` 毫秒後才出圈；新盤撐到這一波的圈全部收完才出（最多 goNextBoard 的 6 秒）。
   ⚠ `every`（秒，預設 15）＝兩次震盤至少隔多久：門檻以下每一波都是大招（cd 4 秒），每波都震的話盤面一直沒了、打不到敵人 ⇒ 沒到間隔的那幾波照常出圈、不震。
   回傳 lead（0＝這一波不震，照常放）。 */
let bigWipeAt = { key:null, t:0 }, ultHoldUntil = 0;
function bigWipeLead(ua){
  const BW = ((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).bigWipe;
  if(!(BW && BW.on==='ult' && api.roarWipe)) return 0;
  const now = Date.now();
  if(bigWipeAt.key===state.currentEnemyKey && now-bigWipeAt.t < (BW.every!=null ? BW.every : 15)*1000) return 0;
  const lead = BW.lead!=null ? BW.lead : 700;
  ultHoldUntil = now + lead + Math.max(0,(ua.count||1)-1)*(ua.gapMs||0) + 200;   // 這一波最後一顆出來之前，新盤都撐著
  if(!api.roarWipe({ ...BW, hold:()=>Date.now()<ultHoldUntil || (state.threats||[]).some(t=>t.ult) })) return 0;
  bigWipeAt = { key:state.currentEnemyKey, t:now };
  return lead;
}
/* `force`：震盤撐著的轉場期間照樣出（大招震盤那一波，見 bigWipeLead）；平常轉場中不出。 */
function spawnWave(count, gapMs, isUlt, force){
  const n=Math.max(1, count||1), g=Math.max(0, gapMs||0);
  waveIsUlt = !!isUlt;
  spawnThreat();
  $('chargeWarn').classList.add('on');
  if(!state.threatTick){ state.threatTick=setInterval(updateThreats,50); }
  for(let s=1;s<n;s++){
    waveTimers.push(setTimeout(()=>{
      if(state.over||state.enemyHp<=0||state.cutinPlaying||(state.transitioning && !force)) return;
      if(api.assaultSuppressed && api.assaultSuppressed()) return;   // ver -1019：破防／教學暫緩
      waveIsUlt = !!isUlt;
      spawnThreat();
      $('chargeWarn').classList.add('on');
      if(!state.threatTick){ state.threatTick=setInterval(updateThreats,50); }
    }, s*g));
  }
}
/* ══ 大絕的具名行為表（ver -760）══ 資料寫不了函式（同 tutorial 的 GATE_ACTIONS），
   卡上寫名字、這張表翻成呼叫 —— 加新行為就加一列，不要在發動端各自翻譯（鐵律 7）。 */
const ULT_ACTS = {
  /* 同時四圈（索菈娜的實驗卡，Ray：「她 hp30% 以下時會同時出現四個攻擊圈」）
     ＝ spawnWave(4, 0)（gap=0＝同一瞬間全上）。 */
  ring4(force){ spawnWave(4, 0, false, force); },
  /* 一次生出 count 隻分離怪（12-18 A.L.「節制者大招不要放四圈 而是一次生出三個子機」）：走點錯生怪同一支（combat.missSpawnNow，鐵律 8），
     站位滿了生不出來 ⇒ 這一發照常出一般圈（不讓大招變成空檔）。 */
  spawn(force, ua){ const n=api.spawnBurst ? api.spawnBurst((ua && ua.count)||3) : 0; if(!n) startCharge(); },
};
// 生成一次大絕。Boss 可一次先後出多個點（ASSAULT_SHOTS），每發間隔 ASSAULT_GAP_MS
//   —— ＝ spawnWave 的特例（鐵律 8）。
export function startCharge(){
  /* ══ 群戰：一人一圈、錯開出圈（ver -3015，Ray：「群戰有幾個人就會有幾個攻擊圈，但是每個人出圈時間不一樣，要錯開」）══
     場上還站著幾個成員就出幾顆，圈從那個人身上出（enemy.groupRingSources），一顆隔 `tuning.groupRingGapMs`；
     倒下的不出、已經亮著的圈主人倒下就當場收掉（updateThreats）。所有群戰卡共用，不逐卡寫（鐵律 8）。
     ⚠ 取代這一次的 ASSAULT_SHOTS 連發（那是單隻 Boss 的「一隻連開幾發」，與「幾個人各開一發」是兩件事）。 */
  const src=api.groupRingSources && api.groupRingSources();
  if(src && src.length){ groupWave(src); return; }
  /* 光點攻擊（卡上 orbAssault，12-03 王座徘徊者空戰覺醒態 A）：先演收翅、收到最緊那一刻才出圈（每一顆圈由頭上光點飛過去），
     enemy.orbWave 回傳要等幾毫秒 */
  const od=api.orbWave ? (api.orbWave()||0) : 0;
  if(od>0){ waveTimers.push(setTimeout(()=>{ if(state.over||state.enemyHp<=0||state.cutinPlaying||state.transitioning) return; spawnWave(state.ASSAULT_SHOTS, state.ASSAULT_GAP_MS); }, od)); return; }
  spawnWave(state.ASSAULT_SHOTS, state.ASSAULT_GAP_MS);
}
function groupWave(src){
  const gap=Math.max(0, +(GAME_CONFIG.tuning||{}).groupRingGapMs || 0);
  const order=src.filter(x=>!state.threats.some(t=>t.owner===x.key)).sort(()=>Math.random()-0.5);   // 誰先出手每一波隨機；還有圈亮著的這一波不排
  if(!order.length) return;
  const busy=k=>state.threats.some(t=>t.owner===k);   // 一人同時只有一顆：上一波牠那顆還亮著就跳過牠
  const one=(s)=>{ if(busy(s.key)) return; ringAt=s; spawnThreat(); ringAt=null;
    $('chargeWarn').classList.add('on'); if(!state.threatTick){ state.threatTick=setInterval(updateThreats,50); } };
  one(order[0]);
  for(let i=1;i<order.length;i++){ const s=order[i];
    waveTimers.push(setTimeout(()=>{
      if(state.over||state.enemyHp<=0||state.cutinPlaying) return;   // 轉場中照出（12-20）：別人的 A 清盤不吃掉還沒出的這一顆；玩家自己清盤會由 resetEnemyTimers 收掉
      if(api.assaultSuppressed && api.assaultSuppressed()) return;
      if(api.ringOwnerAlive && !api.ringOwnerAlive(s.key)) return;   // 等出圈的期間倒下了 ⇒ 不出
      one(s);
    }, i*gap)); }
}
let ringAt=null;   // groupWave → spawnThreat：這一顆的主人與落點
// 更新所有攻擊點的視覺與倒數；到期則釋放
export function updateThreats(){
  // 演出/對話暫停中一律凍結（教學對話於 spawnThreat 內觸發暫停後，
  //   startCharge 尾端仍會重啟本 tick——沒有這道守門，紅點會在暫停中繼續縮小到被釋放）。
  //   時間補償仍由 pauseThreats/resumeThreats 的 t0 補時處理，剩餘時間不變。
  if(state.cutinPlaying) return;
  const threats=state.threats;
  if(!threats.length){ stopThreatTick(); return; }
  const CHARGE=chargeSec();
  let hot=false;   // 盤面警戒第二段（ver -462）：任一顆已縮過黃圈帶 → 盤面轉紅光
  for(let i=threats.length-1;i>=0;i--){
    const th=threats[i];
    if(th.owner && api.ringOwnerAlive && !api.ringOwnerAlive(th.owner)){ removeThreat(th); continue; }   // 群戰：圈主倒下 ⇒ 牠的圈收掉（ver -3015）
    const left=Math.max(0,CHARGE-(Date.now()-th.t0)/1000);
    const ratio=left/CHARGE;
    const size=visDia(ratio);
    const hd=hitDia(ratio);                      // 觸碰區（外層）與視覺（內層）分開（-552）
    th.el.style.width=hd+'px'; th.el.style.height=hd+'px';
    const vis=th.vis||th.el;
    vis.style.width=size+'px'; vis.style.height=size+'px';
    th.el.style.opacity=0.5+0.5*ratio;
    /* ver -706：`noPerfectBand` 退役 —— 三把槍現在**都有真正的橘帶**
       （狙擊的橘圈是「挨 1/4 傷」，與黃圈的 1/2 不同），所以圈色不再有特例。 */
    let col;
    if(ratio>=DEF_DEFENSE_MIN)      col='rgba(240,200,60';   // 黃圈
    else if(ratio>=DEF_PERFECT_MIN) col='rgba(240,140,40';   // 橘圈
    else                            col='rgba(240,50,50';    // 紅圈：反擊窗
    if(ratio<DEF_DEFENSE_MIN) hot=true;   // 與圈的分帶同一條門檻；狙擊圈色不同但門檻同一個
    vis.style.background=`radial-gradient(circle,${col},.75),${col},.3) 60%,${col},0) 72%)`;   // ⚠ 收尾用同色 alpha 0，不用 transparent：舊 WebKit 會以透明黑內插，圈緣灰一圈（ver -3134，Ray iOS 回報光圈灰塊）
    vis.style.borderColor=col+',.95)';
    vis.style.boxShadow=`0 0 22px ${col},.85),inset 0 0 12px ${col},.6)`;
    if(left<=0){ releaseAssault(th); }
  }
  /* 盤面警戒跟著圈走（ver -462，Ray：「亮黃圈時數字盤亮橘光，亮橘圈的時候
     數字盤轉紅光」）：alert（橘光）自 spawnThreat 起、.hot（紅光）自進橘圈帶起
     （紅圈維持紅光）。這裡是唯一的切換點（鐵律 8）——移除一律跟著 alert 一起。 */
  /* 敵攻警告是可關的提示（ver -748，settings.fxOn('alert')）：關掉＝盤面不變色
     不脈動，紅點本體照出（那是玩法不是提示）。 */
  $('grid').classList.toggle('hot', hot && settings.fxOn('alert'));
}
export function stopThreatTick(){
  clearInterval(state.threatTick); state.threatTick=null;
  $('chargeWarn').classList.remove('on');
}
/* 暫停/續玩（退出確認框用）：攻擊圈以 Date.now()-t0 計縮放，暫停時停 tick 凍結畫面，
 *  續玩時把暫停時長補回每個攻擊點的 t0 → 剩餘時間不變、無憑空提前釋放。 */
let _threatPausedAt = 0;
/* ⚠ 回傳值（ver -967）：**這一次真的由我暫停的才回 true** —— 已經暫停著就回 false。
   惡夢化發動時要「凍住攻擊圈、演完再原樣接回」，但它可能是**在教學對話裡**被觸發的
   （那時 `pauseForDialog` 已經暫停過了）—— 不分辨的話 saint 會在對話還開著時
   把圈解凍，玩家一邊讀字一邊挨打。呼叫端據此決定自己該不該 resume。 */
export function pauseThreats(){
  if(_threatPausedAt) return false;
  _threatPausedAt = Date.now();
  clearInterval(state.threatTick); state.threatTick=null;   // 凍結縮圈（不動 chargeWarn 提示）
  return true;
}
export function resumeThreats(){
  if(!_threatPausedAt) return;
  const dt = Date.now() - _threatPausedAt;
  _threatPausedAt = 0;
  state.threats.forEach(th=>{ th.t0 += dt; });              // 補時 → 剩餘時間不變
  if(state.threats.length && !state.threatTick){ state.threatTick=setInterval(updateThreats,50); }
}
// 某個攻擊點時間到 → 釋放攻擊，移除該點
export function releaseAssault(th){
  /* 光點攻擊（12-03 Ray：「每一個光點都有一個攻擊圈 沒點掉那個光點就會朝玩家射出光束」）：
     這一顆沒點掉 ⇒ 它的光點朝鏡頭射光束、打到才扣血；其他圈照舊各自倒數（不清圈、不走 A 片） */
  if(((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).orbAssault && th.orb){
    const o=th.orb; th.orb=null; removeThreat(th);
    if(state.over||state.cutinPlaying){ if(api.orbGone) api.orbGone(o); return; }
    if(api.breakCombo) api.breakCombo();
    const ms=api.orbBeam ? (api.orbBeam(o)||0) : 0;
    setTimeout(()=>{ if(state.over||state.enemyHp<=0) return; landAssault(th); }, ms);
    return; }
  removeThreat(th);
  if(state.over||state.cutinPlaying) return;
  if(!th.ult && !th.ciDone && api.atkCutin && api.atkCutin(()=>releaseAssault(th))){ th.ciDone=true; return; }   // 卡上 atkCutin：先播牠的 CI，播完再回來走同一條（12-28 聖徒尼莫 BR）
  /* 收圈＝攻擊落下 ⇒ 空戰怪的攻擊演出（ver -2445／-2446，Ray：「攻擊圈沒點掉就刷一根近樹，近樹掃過龍就消失，然後龍從左下往右上衝出，玩家受擊」）：
     演出回傳「還要幾毫秒才撞到玩家」—— 扣血延到那一刻（沒有演出的怪回 0 ＝當場）。 */
  /* 分離怪的圈（12-18 A.L.「子機怎麼不會攻了」）：由那一隻分離怪自己出手（撲抓片），打到那一格才扣血；
     牠是另一隻怪，不清別隻的圈、不動延時、不讓本體播 A。 */
  if(th.spawnId && api.spawnStrike){ if(api.breakCombo) api.breakCombo(); const w=api.spawnStrike(th.spawnId)||0;
    if(w>0){ setTimeout(()=>{ if(state.over||state.enemyHp<=0) return; landAssault(th); }, w); return; } landAssault(th); return; }
  if(api.setRingActor) api.setRingActor(th.owner);   // 群戰：落下的是誰的圈就由誰出手（ver -3015）
  const hitNow=()=>{ if(state.over||state.enemyHp<=0) return; landAssault(th); };
  /* A 開播那一刻（排在 M 後面的話是輪到它的那一刻）：清掉其餘的圈（12-03 Ray：「A 的設計本來就是發動就清圈 不會連 A」）。 */
  const hasClips = !!(api.hasActionClips && api.hasActionClips());
  if(api.breakCombo) api.breakCombo();   // 圈沒擋下來＝失誤：連擊當下就斷，不等 A 片真的打到（12-03 Ray：「斷連擊判定應該要即時」）
  /* ⚠⚠ A、D 互相取消（12-03 Ray：「D 跟 A 設成互相取消好了 只要一個先到另一個就歸零」）：
     A 先到 ⇒ D 倒數當下歸零重算（這裡）；D 先到 ⇒ 攻擊圈全清（combat.enemyAttack 的 delay 分支）。
     只對有動作動畫的怪（同 -2496 的範圍）。取代同日早先的「A 跟 D 分開、A 不動 D」。 */
  if(hasClips && api.resetIntervalDeadline) api.resetIntervalDeadline();
  /* ⚠⚠ 12-08 Ray「攻擊圈只要命中就會被清空 此為全域規則」：清圈不再限有動作動畫的怪（取代 -2455 的 resetRingsOnAssault 卡上開關，那一格留著無害） */
  const aStart=()=>{ if(state.over) return; clearRingsOf(th); if(api.adWipe) api.adWipe('atk'); };   // 12-19 A 一觸發就清盤
  const wait = api.onAssaultLand ? (api.onAssaultLand(hitNow, aStart)||0) : (aStart(), 0);   // 12-03 ADM 排隊：wait>0 ＝ enemy 已經在真的打到那一刻排好 hitNow
  /* 卡上 resetRingsOnAssault（ver -2455，樹寄生石龍；Ray：「只要發動一次攻擊就重置攻擊圈」）：
     一發攻擊落下 ⇒ 其餘亮著的圈與這一波還沒出的全部作廢，攻擊演出跑完才重新開始算下一次攻擊（holdAssaultFor 那一套） */
  /* 12-03 通用規則（Ray：「兩 A 不會重疊 1A 發動就會清圈 清 D」）：有動作動畫的怪，A 一發動 ⇒ 其餘的圈全清、這一波還沒出的作廢、演完才重新排下一發（同 resetRingsOnAssault 那一套）；D 倒數在上面已經歸零重算（A、D 互相取消） */
  /* 12-20 A.L.「複數敵場上任一隻的 A 圈判定後，其他人的圈都不清掉 才是對的」：只收**出手那一隻**自己的圈（clearRingsOf）；
     單隻怪場上只有牠的圈 ⇒ 照舊全清。群戰一人一圈：別人亮著的、這一波還沒出的、下一波的排程都不動。 */
  if(!th.owner) holdAssaultFor(wait+600, th);   // 全域（12-08）：命中 ⇒ 其餘亮著的圈與這一波還沒出的全部作廢，攻擊演完才重新排下一波
  if(wait>0) return;
  landAssault(th);
}
/* 光點強制發射（12-03 Ray：「光球出來以後如果 m 的話就直接發射一顆 如果 D 的話就齊射」）：
   n＝要發幾顆（Infinity＝全部齊射）；挑最早出的那幾顆，各自走上面那條光點路（光束→打到才扣血）。回傳實際發了幾顆。 */
export function fireOrbs(n){ const list=(state.threats||[]).filter(t=>t.orb).sort((a,b)=>a.t0-b.t0).slice(0, n>0 ? n : 0);
  list.forEach(th=>releaseAssault(th)); return list.length; }
function landAssault(th){
  /* 受擊特效落在**這一顆圈**的位置（ver -766，Ray：「攻擊效果要跟光圈的位置
     一樣」）—— 座標發佈給 state，enemy.spawnBite 讀完即清。 */
  state.lastAssaultPos = { x:th.lp, y:th.tp };
  /* ══⚠⚠ **受擊有四種狀況**（ver -932，Ray：「延時／按錯／攻擊 assault／大絕 ult」）══
     這一顆圈是**門檻波**（`ult:{hp,…}`）生出來的，還是一般攻擊？ —— 只有 defense
     分得出來（旗在 spawnThreat 那一刻寫進 `th.ult`，見 spawnWave）。
     ⚠ `kind` 仍是 `'assault'`：**計數**那一族只有四格（assault／block／delay／wrong），
       門檻波打中照樣算一次 assault。分開的是**受擊特效**，走 `state.lastAssaultUlt`
       —— 一個量一個計算點（鐵律 7），combat 的 fxKind 只讀不算。 */
  state.lastAssaultUlt = !!th.ult;
  if(!th.ult && api.sweepAssault && api.sweepAssault(ringDamage(th))) return;   // 卡上 atkSweep（12-25 A.L. 重裝尼莫機槍掃射）：扣血改成逐格，由 combat 打
  api.enemyAttack(ringDamage(th), 'assault', undefined, true);   // 大絕那一波用 ult.atk（見 ringDamage）；第 4 個參數 true＝連擊／完美清盤在收圈那一刻已判過（breakCombo），結算不再判（12-03）
  /* 命中浮字（「被擊中」）全遊戲拿掉（12-21 A.L.「所有敵人都不要有大絕字樣 全遊戲都不要有」）：只剩受擊特效與掉血數字。 */
}
// 兼容舊呼叫：結束/清除所有攻擊點
export function endCharge(){ clearThreat(); }
/* 這一顆圈是不是門檻波生的（ver -932）：`spawnWave(…, true)` 之前設、
   `spawnThreat` 讀完就歸零 —— 一般攻擊（startCharge／ring4 以外）一律 false。 */
let waveIsUlt=false;
export function spawnThreat(){
  const layer=$('redDots');
  const dot=document.createElement('div');
  dot.className='reddot';
  const size=visDia(1);                        // 生成＝滿圈；三類武器此刻觸碰＝視覺
  dot.style.width=size+'px'; dot.style.height=size+'px';
  const vis=document.createElement('i');       // 視覺圈（-552：與觸碰區分層）
  vis.className='rd-vis';
  vis.style.width=size+'px'; vis.style.height=size+'px';
  dot.appendChild(vis);
  // 位置挑選：黃圈可重疊，但橘圈／紅圈核心範圍不可與現有攻擊點重疊。
  const lw=layer.clientWidth||360, lh=layer.clientHeight||360;
  const coreDia=visDia(DEF_DEFENSE_MIN);
  const coreR=coreDia/2;
  const pxLeft=l=>l/100*lw, pxTop=t=>t/100*lh;
  // 生成範圍：一般＝left 20~80% / top 25~70%；**會插對話的場次**＝中央帶
  //   （左右立繪滑入、下方有對話框——中央帶保證紅點不被蓋住）。
  //   ⚠ 「這一場會不會插對話」由 tutorial 那一層回答（教學／戰鬥內短教學同一支，
  //     ver -426）——這裡不去認識那兩種場次的差別。
  const ts=(api.threatBand && api.threatBand()) || null;
  const rnd=(min,max)=>min+Math.random()*(max-min);
  const rollL=()=> ts ? rnd(ts.leftMin,ts.leftMax) : 20+Math.random()*60;
  const rollT=()=> ts ? rnd(ts.topMin, ts.topMax)  : 25+Math.random()*45;
  let lp=rollL(), tp=rollT();
  const own=ringAt;   // 群戰的一人一圈：落在那個人身上（落點撞到別顆核心就在身邊小範圍挪）
  if(own && own.lp!=null){ lp=own.lp; tp=own.tp; }
  /* 單隻：圈從敵人現在的位置出（12-15 A.L.：「反擊圈都要從敵人所在位置出」）。光點攻擊的圈是光點飛去的地方，不算。
     撞到別顆的核心就在牠身上另挑一點（下面的迴圈再問一次）。 */
  const fromBody=()=>(!own && !ts && !((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).orbAssault && api.enemyRingPoint && api.enemyRingPoint()) || null;
  const body0=fromBody(); if(body0){ lp=body0.lp; tp=body0.tp; }
  // 反擊教學第一顆：固定畫面正中偏上（凍結講解時不壓左右立繪）
  if(ts && ts.first && api.firstThreatPending && api.firstThreatPending()){
    lp=ts.first.left; tp=ts.first.top;
  }
  const orbMode=!!((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).orbAssault;
  /* 光點攻擊（12-03 Ray：「光點再分散一點」）：出圈範圍放寬到敵窗四邊、圈之間至少隔 0.3 個敵窗短邊；挑不到就取「離其他圈最遠」的那一個候選（不是最後亂丟的那個） */
  const spreadD=orbMode ? Math.max(coreR*2, Math.min(lw,lh)*0.30) : coreR*2;
  const rollL2=()=> orbMode ? 12+Math.random()*76 : rollL(), rollT2=()=> orbMode ? 15+Math.random()*62 : rollT();
  if(orbMode && !(own && own.lp!=null)){ lp=rollL2(); tp=rollT2(); }
  let best=null;
  for(let tries=0;tries<80;tries++){
    const cx=pxLeft(lp), cy=pxTop(tp);
    let ok=true, md=Infinity;
    for(const o of state.threats){
      const ol=parseFloat(o.el.style.left), ot=parseFloat(o.el.style.top);
      const ox=pxLeft(ol), oy=pxTop(ot);
      const dx=cx-ox, dy=cy-oy, d2=dx*dx+dy*dy; if(d2<md) md=d2;
      if(d2 < spreadD*spreadD){ ok=false; }
    }
    if(ok){ best=null; break; }
    if(!best || md>best.md) best={ lp, tp, md };
    if(own && own.lp!=null){ lp=Math.max(12,Math.min(88, own.lp+(Math.random()-0.5)*(10+tries*2))); tp=Math.max(15,Math.min(80, own.tp+(Math.random()-0.5)*(8+tries*2))); }
    else if(body0){ const b=fromBody()||body0, g=tries*0.6; lp=Math.max(10,Math.min(90, b.lp+(Math.random()-0.5)*g)); tp=Math.max(12,Math.min(82, b.tp+(Math.random()-0.5)*g)); }
    else { lp=rollL2(); tp=rollT2(); }
  }
  if(best && (orbMode || body0)){ lp=best.lp; tp=best.tp; }
  dot.style.left=lp+'%';
  dot.style.top=tp+'%';
  const th={el:dot, vis, t0:Date.now(), lp, tp, ult:waveIsUlt, owner:own ? own.key : null};   // 圈的落點（ver -766）＋是不是門檻波（-932）
  waveIsUlt=false;                                 // 讀完就歸零：下一顆預設是一般攻擊
  dot.addEventListener('touchstart',e=>{e.preventDefault();resolveThreat(th);},{passive:false});
  dot.addEventListener('click',()=>resolveThreat(th));
  layer.appendChild(dot);
  state.threats.push(th);
  if(api.orbThreat){ th.orb=api.orbThreat(th)||null; th.isOrb=!!th.orb; }   // 光點攻擊：頭上飛一顆光點到這顆圈（12-03）
  if(settings.fxOn('alert')) $('grid').classList.add('alert');   // 可關的提示（ver -748）
  if(api.onThreatSpawned) api.onThreatSpawned();   // 教學「首紅點」節點通知（教學外為 no-op）
  /* ══ 共鬥（Predator's Pack，ver -822，Ray）══ 「只要敵人出黃圈瞬間就反擊」——
     黃圈一生成就立刻收掉這一顆、由 weapon.coopCounter 打出 3-hit 反擊，敵不發動。
     ⚠ 稍等 90ms 再收：讓黃圈先畫出來，玩家看得到「出圈瞬間被打掉」。 */
  if(state.coopMode && api.coopCounter){
    const _th = th;
    setTimeout(()=>{ if(state.coopMode && state.threats.indexOf(_th)>=0){
      /* 反擊點＝**這顆圈**（ver -839：飛刀要射到反擊圈）——收掉之前先記
         （同 resolveThreat 那一行，鐵律 7：counterPoint 的來源就是圈）。 */
      try{ const rr=_th.el.getBoundingClientRect();
           state.counterPoint={x:rr.left+rr.width/2, y:rr.top+rr.height/2}; }catch(_){}
      removeThreat(_th); api.coopCounter(); } }, 90);
  }
}
// 從清單移除單一攻擊點
/* 額外的一顆圈（ver -2983，Ray 節制者：「分離怪出來以後就會同時多一個攻擊圈，一個是節制的，一個是分離的」）：
   不走本體的排程（不吃 stack／maxRings），由 combat 的分離怪計時器叫；`atk`＝這一顆打中扣多少。 */
export function spawnExtraThreat(atk, spawnId){ if(state.over||state.enemyHp<=0||state.cutinPlaying||state.transitioning) return;
  const n0=state.threats.length; spawnThreat(); const th=state.threats[state.threats.length-1]; if(state.threats.length>n0 && th){ th.atk=atk; th.spawnId=spawnId; th.el.classList.add('rd-spawn'); $('chargeWarn').classList.add('on'); if(!state.threatTick && !_threatPausedAt){ state.threatTick=setInterval(updateThreats,50); } } }   // 12-18 A.L.「節制者的子機怎麼不會攻了」「紅圈出了卡著不動」：場上沒有別的圈時縮圈計時器是停的，分離怪的圈要自己把它開起來（同 spawnWave）；暫停中（對話／NI 發動）由 resumeThreats 接
export function removeThreat(th){
  if(th.el && th.el.parentNode) th.el.remove();
  if(th.orb){ if(api.orbGone) api.orbGone(th.orb); th.orb=null; }   // 圈被點掉／收掉 ⇒ 光點一起消失
  const i=state.threats.indexOf(th);
  if(i>=0) state.threats.splice(i,1);
  if(!state.threats.length){ $('grid').classList.remove('alert','hot'); stopThreatTick(); }
}
// 清除全部攻擊點（清盤/overkill/聖徒化結束等）
export function clearThreat(){
  state.threats.forEach(th=>{ if(th.el && th.el.parentNode) th.el.remove(); if(th.orb){ if(api.orbGone) api.orbGone(th.orb); th.orb=null; } });
  state.threats=[];
  $('grid').classList.remove('alert','hot');
  stopThreatTick();
}
/* ══⚠⚠⚠ **放光（光砲）那一段：清場、取消整波、光退了才從頭算下一次攻擊**
   （ver -1666，Ray：「光砲應該發動以後清掉所有攻擊圈啊」「我覺得是判定時間問題，
   光砲從命中到特效跑完多久？**應該從特效跑完開始重算攻擊**」）══════════════

   ⚠⚠⚠ **-1449 只清了「當下畫面上那幾顆」，所以看起來像沒清**：
     王座徘徊者（第四型態）的 `ult` 門檻是 `hp:100` ＝**永遠成立** ⇒ 牠每一次攻擊
     走的都是 `spawnWave(4, 1000)`（四顆一波、每顆隔一秒）。而**一波裡後面那幾顆
     是 `waveTimers` 事先排好的**，它們只問 `assaultSuppressed()`、**不看
     `enemyAtkSuppressUntil`** ⇒ 光還蓋著（2.9 秒）它們照樣一顆一顆冒出來，
     整個埋在全螢幕白光底下：玩家看不到，然後莫名其妙挨打。
     實測：手動把窗口押住 6 秒，圈照樣每秒長一顆。

   三件事一起做，缺一個都還是會漏：
     ① `clearWaveTimers()` —— **這一波還沒出的那幾顆整個取消**（不是延後：
        延後等於光一退全部一起爆出來，比照樣掉圈更糟，同 -1019 的判斷）
     ② `clearThreat()`     —— 畫面上已經亮著的那幾顆
     ③ 光退了**才重新開始算**下一次攻擊（Ray 的原話）—— 不是「窗口一到就打」

   ⚠ 計時器借 `state.assaultTimer`（就是排程本來用的那一格）⇒ `stopAll()`／
     `resetEnemyTimers()` 收得掉它，不會變成沒有人擁有的 setTimeout。
   ⚠ **戰鬥中才重排**（`live`）：劇情裡放光（`story` 的 `playFx`）本來就沒有排程，
     憑空 `scheduleAssault()` 會在沒有戰鬥的畫面上生出攻擊圈。
   ⚠ 窗口只延不縮（`Math.max`）：別把別人（cut-in／清盤緩衝）押著的縮短了。 */
/* 這一顆圈是誰的（群戰成員 owner／分離怪 spawnId／都沒有＝本體）—— 只收那一隻的圈，別隻的留著（12-20 A.L.） */
const ringWho=t=>t.owner || (t.spawnId!=null ? 's'+t.spawnId : '');
function clearRingsOf(th){ const k=ringWho(th); state.threats.filter(t=>ringWho(t)===k).forEach(removeThreat); }
/* `th`（可省）＝只收這一顆圈的主人的圈；不給＝全收。 */
export function holdAssaultFor(ms, th){
  const live = !!state.assaultTimer;
  clearWaveTimers();                                   // ①
  if(th) clearRingsOf(th); else clearThreat();         // ②
  state.enemyAtkSuppressUntil = Math.max(state.enemyAtkSuppressUntil||0, Date.now()+(ms|0));
  if(!live) return;
  clearTimeout(state.assaultTimer);
  state.assaultTimer = setTimeout(()=>scheduleAssault(), ms|0);   // ③
}
/* 反擊硬直（ver -495，Ray：「被反擊時延時歸零；預設為 1，0 的話就算被反擊
   延時計時也不會歸零」）。「被反擊」＝`weaponCounter` 真的開火的那兩個分支
   （Counter 帶、散彈的 Perfect 改傷帶）—— 免傷不開火的 Perfect 不算。
   ver -2618 起不歸零、只退回 `tuning.counterStaggerClear` 成，走 combat 注入的 `easeIntervalDeadline`（唯一那一支，鐵律 8）；
   `enemyCounterStagger` 由 enemy.setEnemy 從卡上載入（沒寫＝1）。 */
function staggerOnCounter(grade){
  /* 黃圈反擊懲罰（blockPushSec）不在這一支：12-06 起打不中也罰，移到 resolveThreat 黃圈開火那一段。 */
  if(state.enemyCounterStagger===0) return;
  /* ver -2618（Ray：「反擊不應該全清延時 應該清1/2」）：不再歸零，只把已經走掉的那一段退回一部分。
     ver -2702（Ray：「黃圈反擊只減 1/4 delay，橘圈 1/3，紅圈 1/2」）：依帶分；表在 tuning.counterStaggerClear。 */
  /* ver -3041（壓制力）：退回的比例＝副武器壓制力（progress.subSuppress：卡上 suppress＋改裝階），整串反擊算一次（這一支每次反擊只叫一次）。
     取代 -2702 依圈色的表（counterStaggerClear）。 */
  /* 依帶的倍率在 tuning.suppress.bandMul：紅圈多退（ver -3043）；黃圈 ×0＝不退（ver -3123，Ray：「黃圈反擊不扣延時」）。
     只動延時 —— 黃圈的開火、傷害、音效、計數照舊（那些不經過這一支）。 */
  const k = prog.subSuppress(state.equippedWeapon, grade);
  if(!(k>0)) return;   // 黃 ×0：不退（黃圈改走 blockPushSecOf 往前推）；橘 ×0.5、紅 ×1（12-22「三圈都吃制止力」）
  if(api.easeIntervalDeadline) api.easeIntervalDeadline(k);
  else if(api.resetIntervalDeadline) api.resetIntervalDeadline();
}
// 點掉單一攻擊點 → 依剩餘時間判定 Counter / Perfect / Defense
/* 別人畫的圈（敵人自帶的小攻擊圈：樹皮巢蜂的小蜂，12-13 Ray「攻擊圈應該會觸發反擊武器」）：
   當成一顆真的攻擊圈走同一支判定（三帶分色、反擊開火、裝填中點不掉，鐵律 8）。
   k＝圈縮到哪裡（0 剛出、1 縮完）⇒ 換算成 t0。回傳 true＝這一下真的判掉了（裝填中＝false，圈留著）。 */
export function resolveExtRing(el, k, noTake){   // noTake：黃／橘圈沒擋掉的那一份不扣玩家血（地上妖花還沒出手）
  const th={ el, t0:Date.now()-Math.max(0,Math.min(1,k||0))*chargeSec()*1000, ext:true, noTake:!!noTake };
  state.threats.push(th); lastExt=null; resolveThreat(th);
  const i=state.threats.indexOf(th); if(i>=0){ state.threats.splice(i,1); return false; }
  return lastExt || { grade:'block', fired:true };   // {grade:'block'|'perfect'|'counter', fired}：地上妖花照帶扣耐打（12-15）
}
let lastExt=null;
/* 外來圈縮到 k 時是哪一帶（0 黃／1 橘／2 紅），給畫圈的上色用 —— 門檻只在這裡（鐵律 7） */
export function extBand(k){ const w=weaponOf(state.equippedWeapon, storyMode()), r=1-Math.max(0,Math.min(1,k||0)); return r<(w ? w.counterWin : DEF_PERFECT_MIN) ? 2 : r<DEF_DEFENSE_MIN ? 1 : 0; }
export function resolveThreat(th, chained){
  if(!th || state.threats.indexOf(th)<0) return;
  /* ══⚠⚠ **裝填中點不掉攻擊圈**（ver -1806，Ray：「副武器換彈期間點反擊仍可以把攻擊圈點掉，
     這是錯的，副武器換彈期間應無法用換彈中的副武器消除攻擊圈」）══
     裝填中的槍＝這一下**什麼都沒發生**：圈留著照樣縮、到時照樣打下來；只浮 RELOAD。
     ⚠ 擋在這一支的入口（玩家點圈的唯一去處，鐵律 8）；散射連鎖的鄰圈也走這裡 ——
       最後一發打空之後，剩下的鄰圈同樣留著。 */
  if(api.counterReady && !api.counterReady()){
    /* 空槍的「喀」（ver -1807，Ray：「空槍點攻擊圈播 se_ginclick」）。路徑問 story 的 `SE_FILES`
       （那張表是唯一登記處），戰鬥那一批預載在 `main.battleAudioSet`。 */
    { const src = seSrc('se_ginclick'); if(src) SFX.play(src, sfxGain('se_ginclick')); }
    api.floatDmg((L.battle && L.battle.boltCd) || 'RELOAD','50%','34%',false);
    return;
  }
  const CH=chargeSec();
  const left=Math.max(0,CH-(Date.now()-th.t0)/1000);
  const ratio=left/CH;
  const w=weaponOf(state.equippedWeapon, storyMode());   // 本篇／試玩版兩套數值（ver -378）
  /* ══⚠⚠ **散射：範圍內的圈一起反擊**（ver -1700，`config.weaponCatSpread`）══
     先在這顆還掛著的時候量出鄰居（中心距 ≤ 黃圈最大直徑 × 倍數），這一顆判完
     再逐顆走**同一支**（鐵律 8）—— 每一顆照自己縮到哪一帶分色、各自開火、各自扣傷。
     ⚠ `chained` 擋連鎖：只從**玩家點的那一顆**往外找一圈，不會一路傳下去。 */
  let spreadHits = null;
  if(!chained && th.el && w){
    const k = (GAME_CONFIG.weaponCatSpread||{})[w.cat];
    if(k>0){
      const R = visDia(1)*k, a = th.el.getBoundingClientRect();
      const ax=a.left+a.width/2, ay=a.top+a.height/2;
      spreadHits = state.threats.filter(o=>{
        if(o===th || !o.el) return false;
        const b=o.el.getBoundingClientRect(), dx=b.left+b.width/2-ax, dy=b.top+b.height/2-ay;
        return dx*dx+dy*dy <= R*R;
      });
    }
  }
  resolveOne(th, ratio, w);
  if(spreadHits) spreadHits.forEach(o=>resolveThreat(o, true));
}
function resolveOne(th, ratio, w){
  /* 反擊點（ver -812）：趁威脅還在，記下它的視窗座標中心 → weapon 從這裡噴彈殼。
     ⚠⚠ ver -1055 多記一個**半徑**（Ray：「機槍的命中點要在一定範圍內亂跳，範圍就在
       玩家點的圈內，圈越大跳越散，散彈也是」）—— 槍火的落點散佈由它決定。
     ⚠ 量的是**視覺圈**（`.rd-vis`）不是觸碰區：玩家看到、也是他瞄的那一個
       （觸碰區是固定的滿圈，縮到紅圈時兩者差很多）。
     ⚠ 幾何只有 defense 算得出來（它擁有 threats），這裡**發佈**、weapon 只讀
       （鐵律 7）—— 反擊那一端沒有辦法自己知道玩家剛剛點的是多大的圈。 */
  if(th.el){ const rr=th.el.getBoundingClientRect();
    const v=th.el.querySelector('.rd-vis');
    const vr=v ? v.getBoundingClientRect() : rr;
    state.counterPoint={x:rr.left+rr.width/2, y:rr.top+rr.height/2,
                        r:Math.max(6, vr.width/2)}; }
  removeThreat(th);
  SFX.confirm();

  const counterWin = w ? w.counterWin : DEF_PERFECT_MIN;
  /* ⚠ **被推翻的舊版留著當紀錄**：ver -740「明晰之夢發動期間反擊不論哪一圈都算
     完美反擊，傷害跟評價都是」與 ver -959「惡夢化期間三帶一律紅圈」—— 兩者都是把
     `grade` 直接改成 `'counter'`。ver -974 由 Ray 改成下面這一套三分法。 */
  /* ══⚠⚠⚠ **ver -974（Ray 定案）：反擊是三件事，分開處理** ══
     > 「只有**攻擊力**走紅圈，**判定**還是分色。**命中**則是技能霸王條款覆蓋。」

       | 面向 | 誰決定 | 誰吃它 |
       |---|---|---|
       | **判定** `grade` | **只看 `ratio`**（玩家真的點到哪一帶） | 免傷、完美反擊計數與折秒、硬直、教學通知、烙印星的連段 |
       | **攻擊力** `atkStep` | 技能（0＝照判定的那一帶／1＝橘圈／2＝紅圈） | 只有 `weaponCounter` 的傷害參數 |
       | **命中** `hitForce` | 技能（壓成 100%） | 只有 `weaponCounter` 的命中率 |

     ⚠⚠⚠ **這推翻了兩條舊規則**（舊註解會騙人）：
       · ver -740「明晰之夢期間任何反擊都算完美反擊，**傷害跟評價都是**」
       · ver -959「惡夢化期間三帶一律紅圈」
       兩者原本都是把 `grade` 直接改成 `'counter'`（＝連免傷、評價、硬直一起送）。
       現在**判定不再被覆蓋** —— 所以夢魘化期間點到黃圈**會照那一帶挨打**
       （萊福槍的黃橘圈更是本來就不反擊，抬攻擊力也不會讓它開火）。
     ⚠ 兩支查詢都由 `partner` 回答（經 combat 注入）：它才知道現在是誰、開著哪扇窗、
       點了哪幾顆星（鐵律 7）。
     ⚠ `realCounter`／`realGrade` 保留不動：判定分色之後它與 `grade` 恆等，
       但呼叫端的介面不變（`onThreatResolved(grade, realGrade)`）。 */
  const atkStep  = (api.counterAtkStep ? (api.counterAtkStep()|0) : 0);
  const hitForce = !!(api.counterHitForced && api.counterHitForced());
  /* ══ 索菈娜：任何顏色的圈都反擊、命中 100%（ver -2258，Ray：「索拉娜不論什麼反擊圈色都要出手，100%反擊」）══
     搭檔卡上的 `counterAll:true`（鐵律 1）。只動「開不開火」與「命中」—— 判定（grade）、減傷（take）照舊，
     所以**不是**無敵（不走 `hitForce`：那一條會把 take 歸零、還會收安雅的霸王條款費）。 */
  const counterAll = !!(((GAME_CONFIG.partners||{})[state.pickedPartner])||{}).counterAll;
  /* 這一發反擊要用哪一組數值。`nat` ＝判定那一帶卡上的設定、`natHit` ＝它原本的命中。
     ⚠ **不改變「開不開火」**：呼叫端只在 `bands[帶].counter` 為真時才叫這一支 ——
       萊福槍的黃橘圈卡上沒有 `counter`，抬攻擊力也不會讓它開火（那是那一把槍的
       性質：只有紅圈才反擊）。
     ⚠ 階 2（紅圈）＝三個參數都不給 —— `weaponCounter` 的預設就是全額傷害、命中 1。 */
  /* ══⚠⚠⚠ ver -1778：`atkStep` 是**往上升幾階**（Ray 定案）══
     階梯：0 黃圈 → 1 橘圈 → 2 紅圈 → 3 紅圈全暴擊 → 4 紅圈兩倍傷害。
     這一發的實際階 ＝ 玩家點到的那一帶（黃 0／橘 1／紅 2）＋ `atkStep`（赤足 +1、鐵蹄 +2）。
     ⚠ 回傳多一格 `opt`（`{crit}`／`{mul}`），交給 `weaponCounter` 的第 5 個參數。 */
  /* 囊冠飛魘（卡上 larvae，12-13 Ray 改戰法：「玩家反擊他就會從背後往後噴出卵 然後幼體進入」）：反擊照常打、照常扣敵血，另外叫 enemy 噴卵放幼體 */
  const larvaOn = !!(((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).larvae);
  if(larvaOn && api.larvaCounter) api.larvaCounter();
  const noDmg = !!th.isOrb;   // 光點圈：點掉照開火，但不扣敵人 HP（12-03 Ray：「點掉要開火 … 打掉了不要扣敵人hp」）
  const fireArgs = (nat, natHit, base)=>{ const r0=fireArgs0(nat, natHit, base); if(noDmg) r0.opt={ ...(r0.opt||{}), noDamage:true }; return r0; };
  const fireArgs0 = (nat, natHit, base)=>{
    const lv = Math.min(4, (base|0) + atkStep);
    const hit = (hitForce || counterAll) ? 1 : natHit;
    if(lv>=2){
      const opt = lv===3 ? { crit:true } : (lv===4 ? { mul:2 } : undefined);
      return { scale:undefined, hit:undefined, roll:undefined, opt };   // 階 2 以上＝紅圈的整組參數（命中 1，同 -974 的階 2）
    }
    const band = (lv===1) ? weaponBand(w,'perfect') : nat;
    return { scale:band.scale, hit, roll:band.roll, opt:undefined };
  };
  /* ══⚠⚠⚠ **命中被壓成 100% 那一帶就不扣血**（ver -1005，Ray：「安雅反擊命中率
     100% 時，步槍不應該扣血，只要反擊發生就不扣」）══
     萊福槍（`Sniper_Falcon`／`Rifle_Shahin`）的黃橘圈是「**會反擊、但仍挨一半／
     四分之一**」（卡上的 `take`）—— 那個殘傷的意思是「你只擋掉一部分」。
     可是命中被技能壓成 1 之後，那一發是**保證被反擊打掉**的，再扣一次血就自相矛盾。
     ⚠ 條件是「**這一帶真的開火**（`band.counter`）**而且**命中被壓成 1」——
       · 不開火的帶（萊福槍以外的黃圈…）照舊挨打：技能壓的是命中，不是傷害。
       · 沒有 `hitForce` 時一個字都不變（`take` 照卡上的）。
     ⚠ 只改「挨不挨那一發」，**判定（`grade`）不動**：完美反擊計數、折秒、免傷、
       硬直照舊只看 `ratio`（ver -974 的三分法）。 */
  const takeOf = (band, fired)=> (th.noTake || (fired && hitForce)) ? 0 : (band.take||0);
  /* ══ 拉栓冷卻（ver -1009）══ 這一發開不開得出來由 weapon 回答（`counterReady`，
     鑰匙是那一把槍自己的 `mag`／`reloadSec`（ver -1781 起彈數＋裝填），鐵律 7）—— defense 只負責問。
     ⚠ 開不出來就是**沒反擊**：那一帶的 `take` 照樣挨（上面 `takeOf` 的 `fired`）、
       硬直也不給。玩家要看得懂為什麼，所以浮一個 BOLT。 */
  const canFire = ()=> !api.counterReady || api.counterReady();
  /* 霸王條款開了一發（ver -1012）：**只有 `hitForce` 真的把它抬成命中**才算 ——
     玩家自己點到紅圈那一發不算（判定歸技術、覆蓋歸技能，ver -974 三分法）。
     ⚠ 只有這一支答得出「這一發是不是靠技能開出去的」，所以由它通知（鐵律 7）；
       收多少錢是 saint 的事（`niForcedCounter`）。 */
  /* ⚠ ver -1024：帳單改**依這一發打了多少傷**（Ray：「安雅夢魘化扣秒依反擊照傷害
     為比例」）。傷害量問 `state.counterDamage` 的**差值** —— `weaponCounter` 一進去
     就把整串的總傷 `addCounter(sum)` 記完了（三種 vfx 都是先擲定再演），
     所以呼叫回來的那一刻差值就是「這一發打了多少」（鐵律 7：不在這裡重算一次）。 */
  const billForced = (d0)=>{
    if(!hitForce || !api.onForcedCounter) return;
    api.onForcedCounter(Math.max(0, (state.counterDamage||0) - (d0||0)));
  };
  const boltFloat = ()=> api.floatDmg((L.battle && L.battle.boltCd) || 'RELOAD','50%','34%',false);   // ver -1781：裝填中（含步槍拉栓）
  let firedAny=false;   // 這一次有沒有真的開火（赤爪星的連續計數，ver -1778）
  lastExt={ grade:'block', fired:false };   // 外來圈問這一下判到哪一帶、有沒有開火（resolveExtRing）
  let grade='block';   // 判定等級：'counter' | 'perfect' | 'block'（傳給教學層分流，見文末通知）
  /* ⚠⚠ **「真的點到紅圈」與「被技能算成紅圈」要分開報**（ver -887，Ray：
     「我偏向真實點到紅圈就發動，而靠技能強制算成紅圈發動的就不算」）。
     `grade` 是**加成後**的等級（傷害、免傷、完美反擊計數與折秒、硬直都吃它，
     ver -740 的定義不動）；`realGrade` 是**沒有明晰之夢時**會是什麼 ——
     只有「要靠玩家真本事才給」的東西讀它（現在是安雅那條連續三次的計數）。
     ⚠ 兩個都在這一支算（鐵律 7）：帶的判定只有這裡知道，呼叫端不准自己重算。 */
  const realCounter = (ratio < counterWin);
  if(ratio < counterWin){
    // === Counter === 免傷 + 反擊武器大傷害（金色微閃）
    grade='counter';
    flashDefense('gold');
    api.floatDmg(L.battle.counter,'50%','38%',true);
    /* ══⚠⚠ **完美反擊的獎勵只剩一件，而且是全域的**（ver -947，Ray 定案）══
       秒數走 `tuning.atkBuffSeconds`（3）、倍率走全域那一套 —— **不要傳參數**。
       ⚠⚠ 舊版是 `api.triggerAtkBuff(cb && cb.seconds ? cb.seconds : 2)`：
         那個寫死的 `2` **繞過了全域的 3**，於是實際跑起來是「四張老卡吃 5 秒、
         其餘所有怪吃 2 秒、沒有人吃到 3」—— 同一個量兩處各寫一次的老毛病（鐵律 7）。
       ⚠⚠ **反擊硬直（`counterStun`）整條拿掉**（Ray：「完美反擊後那隻 3 秒不出手，
         邏輯本身就不對，空戰要靠反擊打傷害，他不出手怎麼反擊？」）——
         那個「獎勵」會把玩家的輸出來源關掉，方向是反的。 */
    api.triggerAtkBuff();
    /* ══ 完美反擊的折秒（ver -721）══ 秒數讀**武器卡**的 `counterSec`，
       沒寫才回去用 `rating.penalty.counter`（鐵律 1：狙擊 −3 寫在那一把槍上）。
       ⚠ 只有這一帶算 —— 黃橘圈自 -706 起也會開火，但那不是**完美**反擊。 */
    { const pc=(GAME_CONFIG.rating&&GAME_CONFIG.rating.penalty)||{};
      addPerfectCounter((w && w.counterSec!=null) ? w.counterSec : (pc.counter||0)); }
    /* ⚠ 紅圈也吃拉栓（栓動就是栓動）—— 但**免傷照給**（`bands.counter.take` 恆為 0），
       完美反擊仍然值得點；沒開出來的只是那一發傷害。 */
    if(canFire()){
      firedAny=true;
      { const fa = fireArgs(null, 1, 2);   // ver -1778：紅圈也吃升階（全暴擊／兩倍）
        api.weaponCounter(undefined, undefined, undefined, 'counter', fa.opt); }   // ver -970：帶名交給 weapon 查 bandMul
      staggerOnCounter('counter');
      /* ══⚠⚠⚠ **重擊：劇烈一震 ＋ 清掉所有攻擊圈**（ver -1659，Ray：「步槍跟高爆彈
         在紅圈命中時敵人都要劇烈一震，像遭到重擊，且命中可以清掉所有攻擊圈」）══
         ⚠ **只有紅圈**（這一整段就是紅圈那一帶）——黃橘圈自 -706 起也會開火，
           但那不是完美反擊（§「完美反擊只有紅圈」）。
         ⚠ **是不是那種槍寫在卡上**（`counterWipe`，鐵律 1）：陸戰萊福槍與船戰高爆砲
           是同一張卡的兩個場合（`vfx:'single'`＝爆發型），所以兩把萊福槍各標一次
           就涵蓋了「步槍」與「高爆彈」。別的槍日後要就加那一格。
         ⚠⚠ **清場收在 defense**（`threats` 的擁有者，鐵律 7/9）——不要讓 weapon 去清：
           它不認識那個陣列，而且這一支正跑在 `resolveThreat` 裡面。
           ⚠ 安全性：這一拍的 `th` 在函式開頭就 `removeThreat` 掉了（見上面），
             所以現在清的是**其他**還掛在畫面上的圈。
         ⚠⚠ **只清「畫面上那幾顆」**（ver -1660，Ray 定案）——**還沒生出來的那一波
           不取消**（`clearWaveTimers` 不叫）：一波三顆的齊射打中第一顆之後，
           剩下兩顆照舊會冒出來。
           ⚠ -1659 我一度連那一波的計時器一起清掉（理由是「齊射被打斷才叫清掉
             所有」）—— 那是**我把規則放大**，Ray 要的是清當下畫面上的。
             留著這一行註解，不要再「順手」加回去。
         ⚠ 震動的實作只有 `enemy.slamEnemy()` 一支（份量在 CSS 的 `#enemyImg.slam`）。 */
      if(w && w.counterWipe){
        if(api.slamEnemy) api.slamEnemy();
        clearThreat();
      }
    }else boltFloat();
  }else if(ratio < DEF_DEFENSE_MIN){
    // === Perfect Defense ===（金色微閃）
    grade='perfect';
    addPerfect();
    flashDefense('gold');
    /* ══ 橘圈（ver -706 改寫）══ 行為全部來自卡上的 `bands.perfect`（鐵律 1）：
       會反擊就開火（帶這一帶的傷害與命中率），不反擊就照 `take` 決定挨多少。
       ⚠ 反擊那一支的音由 `weaponCounter` 的武器 SE 出聲，這裡不再疊合成重擊音。 */
    const bp = weaponBand(w, 'perfect');
    if(counterAll) bp.counter = true;
    /* ver -3038（Ray：「橘圈命中不再跳 PERFECT 字樣，只有紅圈＝完美反擊才跳」）：橘圈不浮字（-722：完美反擊只有紅圈）。 */
    let bpFired = false;
    if(bp.counter && canFire()){
      const fa = fireArgs(bp, bp.hit, 1);       // ver -974／-1778：橘圈（階 1）＋升階
      const _d0 = state.counterDamage||0;
      api.weaponCounter(fa.scale, fa.hit, fa.roll, 'perfect', fa.opt);
      if(fa.hit!==0) staggerOnCounter('perfect');   // ver -2703（Ray：「MISS 不退延時」）：命中 0（步槍黃橘圈）不退
      if(w && w.counterWipe) clearThreat();     // ver -2702（Ray：「步槍維持一槍清圈…但只有紅圈才打得中」）：黃橘圈開火也清掉畫面上的圈（不打中、不震）
      billForced(_d0);                          // ver -1012／-1024：橘圈靠霸王條款命中 → 依傷害收費
      bpFired = true; firedAny=true;
    }else if(bp.counter){
      boltFloat();                              // ver -1009：拉栓中，這一發開不出來
    }else if(bp.take<=0){
      SFX.play(asset('se_guard'), sfxGain('se_guard'));   // 完美防禦音（免傷那一支）
    }
    const bpTake = takeOf(bp, bpFired);      // ver -1005：命中壓成 1 的反擊 → 不扣血
    if(bpTake>0){
      state.lastAssaultUlt = !!th.ult;      // 擋一半也是同一顆圈（ver -932）
      const dmg=Math.max(1, Math.round(ringDamage(th)*bpTake));
      /* 聖徒化（ver -755）：橘圈的 take 也是「擋下一部分」那一族 → 半格推進
         （同黃圈；不給的話 enemyAttack 會用全額 +1s，把橘圈打成挨大絕）。 */
      api.enemyAttack(dmg, 'block',
        state.saintMode ? state.playerMax/SAINT_BLOCK_DIVISOR : undefined);
      api.floatDmg(fmt(L.battle.blockDmg,{n:dmg}),'50%','46%',false);
    }
  }else{
    // === Defense（格擋＝不完美防禦，仍挨大絕）===（白色微閃）。攻擊音由下方 enemyAttack('assault') 出敵攻擊音。
    flashDefense('block');
    {
      /* ══ 黃圈（ver -706 改寫；**-755 起聖徒化也走同一套**，Ray：「聖徒化期間
         反擊用的是舊系統，更新之」）══ 行為讀卡上的 `bands.block` —— 開不開火、
         挨多少，聖徒化內外**同一張卡**（鐵律 7）。
         聖徒化的差別只有「挨打不掉血、改推倒數槽」——那件事收在 enemyAttack 的
         saintMode 分支（唯一入口），這裡只把「格擋＝+0.5s」的推進量交給它
         （舊規矩不變：擋下是半格推進，不看 take 折了多少）。 */
      const bb = weaponBand(w, 'block');
      if(counterAll) bb.counter = true;
      let bbFired = false;
      api.floatDmg(L.battle.block,'50%','42%',false);
      if(bb.counter){
        /* ══⚠⚠⚠ **大絕的黃圈打不中**（ver -968，Ray：「敵大絕 ult 的黃圈命中率
           皆為 0，除非被安雅的技能壓過」＋ ver -969：「還有獵手的共鬥也壓得過」）══
           規則在 `tuning.ultBlockHit`（鐵律 1），這裡只是唯一那個「這一顆是不是
           大絕」答得出來的地方（`th.ult`，同 -932）。

           **壓得過的有三個，但走的是兩條不同的路** ——
           · **安雅**（明晰之夢／惡夢化）：**ver -974 起改由 `hitForce` 只壓命中**
             （見上面那一段）—— 她現在照樣走到這一支，只是命中被壓成 1。
             ⚠ -968~-973 是「把整帶判成紅圈」順便繞過這裡，那條已經推翻。
           · **獵手的共鬥**（索菈娜）：它**整個繞過帶位系統** —— 黃圈一生成就由
             `spawnThreat` 的共鬥分支收掉、`weapon.coopCounter` 打三把飛刀
             （固定傷害，沒有命中判定）。所以「共鬥壓得過」平時是自動成立的。
             ⚠⚠ **但有一個 90ms 的縫**：那一支是等 90ms 才收圈（讓玩家看得到
               「出圈瞬間被打掉」），玩家在那之前手快點下去就會走到**這裡**——
               不排除的話，共鬥期間點大絕圈反而是保證 0 傷。所以要明寫 `!coopMode`。
           ⚠ **只把它排除在「命中率 0」之外，不把它升成紅圈**：升級會連帶送出免傷、
             完美反擊計數、評價折秒與硬直，那些 Ray 沒說要給（而且共鬥本來就無敵）。
           ⚠ 只動命中率 —— 減傷（`bb.take`）照舊，擋得住還是擋得住。 */
        const hit = (th.ult && !state.coopMode) ? ULT_BLOCK_HIT : bb.hit;
        /* ⚠⚠ 安雅的「命中霸王條款」壓得過大絕那條 0（ver -968 就寫了「除非被安雅的
           技能壓過」）—— -974 之前那件事是靠「把整帶升成紅圈」順便達成的，
           現在改由 `hitForce` **只壓命中**，免傷與評價照舊不送。 */
        if(canFire()){
          const fa = fireArgs(bb, hit, 0);      // ver -1778：黃圈（階 0）＋升階
          const _d0 = state.counterDamage||0;
          api.weaponCounter(fa.scale, fa.hit, fa.roll, 'block', fa.opt);
          if(fa.hit!==0) staggerOnCounter('block');   // ver -2703：MISS 不退延時
          /* 黃圈反擊懲罰（ver -3198 起 tuning.suppress.blockPushSec）：開了火就罰，**打不中也罰**（12-06 Ray「打不中也要罰」）；
             安雅的必中（hitForce：明晰之夢／夢魘化）開著的那一發不罰（12-06 Ray「對安雅的必中系技能無效」）。 */
          if(!hitForce){ const ps=blockPushSecOf(prog.subSuppress(state.equippedWeapon)); if(ps>0 && api.pushIntervalDeadline) api.pushIntervalDeadline(ps); }
          if(w && w.counterWipe) clearThreat();   // ver -2702：步槍黃圈開火也清圈（見橘圈那一行）
          billForced(_d0);                      // ver -1012／-1024：黃圈靠霸王條款命中 → 依傷害收費
          bbFired = true; firedAny=true;
        }else boltFloat();                // ver -1009：拉栓中，這一發開不出來
      }
      const bbTake = takeOf(bb, bbFired);  // ver -1005：命中壓成 1 的反擊 → 不扣血
      if(bbTake>0){
        state.lastAssaultUlt = !!th.ult;    // 同上（ver -932）
        const dmg=Math.max(1, Math.round(ringDamage(th)*bbTake));   // 教學：2 減半 → 1
        api.enemyAttack(dmg, 'block',
          state.saintMode ? state.playerMax/SAINT_BLOCK_DIVISOR : undefined);   // 聖徒化：格擋＝+0.5s
        api.floatDmg(fmt(L.battle.blockDmg,{n:dmg}),'50%','46%',false);
      }
      if(!state.saintMode && api.onThreatEarly) api.onThreatEarly();   // 教學「太早防禦」插話（教學外/聖徒化為 no-op）
    }
  }
  /* ⚠⚠ **紅點解決了就指一下正確格**（ver -718，Ray：「反擊、格擋成功也顯示下一個
     正確格，要爽就要降難度」）—— **不分成功失敗**：反擊與完美防禦那一刻畫面上是
     cut-in／浮字／連續槍聲，眼睛根本不在盤面上，回來要重新找「我點到幾了」。
     ⚠ 走 `combat.hintCurrentCell`（唯一那一支，鐵律 8）；它自己會擋掉聖徒化
       （那一盤可以亂點，指一格反而誤導）與演出中／敵已死。 */
  if(GAME_CONFIG.tuning.hintNextCell && api.hintCurrentCell) api.hintCurrentCell();
  /* 第二個參數＝**真實**判定等級（ver -887，見上面 realCounter 的說明）。
     ⚠ 加成後與加成前一樣時兩者相同 —— 呼叫端不必分辨有沒有開技能。 */
  if(lastExt) lastExt={ grade, fired:firedAny };
  const realGrade = realCounter ? 'counter' : (grade==='counter' ? 'block' : grade);
  if(api.onThreatResolved) api.onThreatResolved(grade, realGrade, firedAny);   // 教學「首次防禦成功」節點通知（帶判定等級；教學外為 no-op）
}
// 防禦統一閃光：color 'block'（白）或 'gold'（金）。整張敵圖微微一閃。
export function flashDefense(color){
  const el=$('defFlash'); if(!el) return;
  el.classList.remove('block','gold'); void el.offsetWidth;
  el.classList.add(color==='block'?'block':'gold');
  setTimeout(()=>el.classList.remove('block','gold'), 400);
}

/* ---------- 清盤/換盤瞬間：重置敵大絕蓄力與排程 ----------
 *  只負責 threat/ult 部分；間隔（點擊延遲）懲罰倒數由 combat 於 loadBoard 重置。 */
/* 這一刻的縮圈秒數 ＝ 卡上的 CHARGE_SECONDS × 敵人時間倍率（清醒夢減速，ver -2607：Ray「縮圈變慢，不是頻率變慢」）。
   縮圈進度只准問它（tick 與判定兩處）。 */
function chargeSec(){ return state.CHARGE_SECONDS * enemyTimeK(); }
/* 倍率切換那一刻：已亮著的圈照比例換算 t0，進度不跳（同 enrage 那一行的作法）。k＝新秒數／舊秒數。 */
export function rescaleCharge(k){
  if(!(k>0) || !state.threats) return;
  const now=Date.now(); state.threats.forEach(th=>{ th.t0 = now-(now-th.t0)*k; });
}
export function resetEnemyTimers(){
  clearThreat(); endCharge(); clearTimeout(state.assaultTimer); clearWaveTimers();
}
// 敵擊殺瞬間：停掉大絕蓄力與排程（combat.enemyDamage 於敵 HP 歸零時呼叫）
export function killThreatSchedule(){
  clearThreat(); endCharge(); clearTimeout(state.assaultTimer); clearWaveTimers();
}
// 全停（combat.stopAll 調度）：清掉本模組所有計時器與紅點
export function stopAll(){
  clearTimeout(state.assaultTimer);
  clearInterval(state.threatTick); state.threatTick=null;
  clearWaveTimers();                      // ver -1019：一波多顆的後續計時器也要收
  clearThreat();
}
