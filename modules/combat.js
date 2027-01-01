/* ============================================================================
 *  modules/combat.js — 戰鬥核心 / 唯一協調者
 *  ---------------------------------------------------------------------------
 *  職責：Schulte 盤面生成/切換、tap 判定（按對/按錯）、逐格計時與延時懲罰、
 *    combo 傷害計算、聖能累積、血條/敵血更新、五盤流程到 win/lose 調度。
 *    combat 是唯一協調者：import 並調度 enemy / defense / weapon / partner；
 *    對 defense / weapon 以「注入 api」的方式回呼（避免它們反向 import combat）。
 *
 *  狀態擁有者：3.1 戰鬥核心、3.2 生命/敵我、3.8 增益（見 state.js）。
 *    所有數值一律讀 config，不寫死。
 *
 *  ⚠ 本輪範圍：一般怪 faceless 一場能打完並進結算。聖徒化 / 雙槍 / 評價細節
 *    與監察官結算為下一輪；相關分支以 TODO 標註、以最小佔位不影響本輪流程。
 * ========================================================================== */

import { i18nT } from '../i18n/scriptTr.js';   // 介面字譯文（ver -1909；中文時原樣回傳）
import { GAME_CONFIG, HITFX, SE_PLAY, asset, bgmVol, sfxGain } from '../config.js';
import { state, initEnemyHp, setPickedPartner, enemyTimeK, addPartnerDamage } from '../state.js';
import { SFX } from '../audio.js';
import { TEL } from '../telemetry.js';
import { L, fmt } from '../i18n.js';   // 多語言（浮動字/RELOADING）   // 遙測（底層純輸出，同 audio 定位；未設定後端時 no-op）
import * as enemy from './enemy.js';
import * as hap from './haptics.js';   // 震動（葉節點：只依賴 settings/瀏覽器 API）
import * as settings from './settings.js';  // 戰鬥提示開關（fxOn，ver -748；settings 是葉節點不反向 import）
import * as atkShoot from './atkshoot.js';
import * as defense from './defense.js';
import * as weapon from './weapon.js';
import * as saint from './saint.js';
import * as partner from './partner.js';
import * as inspector from './inspector.js';
import * as tutorial from './tutorial.js';
import * as crypt from './cryptrush.js';   // 墓穴突襲（gk_crypt 的主動攻擊，12-07）
import * as coffin from './coffinseal.js';   // 棺封（守墓者・聖印失效 大絕命中蓋一整欄，12-05）   // 教學關卡（首次出陣穿插對話；暫停走 pauseForDialog）
import { playTransition, hideHome } from './transition.js';   // 過渡禎（勝利進結算前的「驅逐完成」）＋收首頁（唯一那一支，ver -1372）
import * as prog from '../script/progress.js';      // 持久 HP／talkOnce 打贏才記（葉節點，無循環）
import { faceStyle } from '../script/speakers.js';  // 立繪當頭像（月彎中間的搭檔臉，ver -1036；唯一那一支）

const $ = id => document.getElementById(id);
const T = GAME_CONFIG.tuning;
const BOARDS = GAME_CONFIG.boards;

// 數值一律讀 config
const DMG_BASE=T.dmgBase, DMG_PER_COMBO=T.dmgPerCombo, DMG_COMBO_CAP=T.dmgComboCap;
const ENERGY_PER_HIT=T.energyPerHit;
const CRIT_BASE_RATE=T.critBaseRate, CRIT_PER_COMBO=T.critPerCombo;      // 普攻暴擊率＝base + critCombo*per
const CRIT_DMG_BASE=T.critDmgBase, CRIT_DMG_PER_COMBO=T.critDmgPerCombo; // 普攻暴擊加傷＝base + critCombo*per
const DMG_WRONG=T.dmgWrong, DMG_HEAVY=T.dmgHeavy, DMG_DELAY=T.dmgDelay;
const DMG_DUAL_MULT=T.dmgDualMult;                   // 雙槍破防窗口點擊傷害倍率（<1＝安全牌）
const ATK_BUFF_SECONDS=T.atkBuffSeconds;
/* ⚠ ver -1434：OVK／BR 的結束條件改成**閒置逾時**（`idleEndMs`，見 config 那一段）
   —— `overkillLimitMs` 已退役，這裡不再讀它。 */
const IDLE_END_MS=(T.idleEndMs||2000), OVERKILL_NEXT_DELAY_MS=T.overkillNextDelayMs;
const OVERKILL_ORDER_MULT=T.overkillOrderMult!=null ? T.overkillOrderMult : 1;   // overkill 照順序點的獎勵倍率
const SAINT_ADVANCE_DIVISOR=T.saintAdvanceDivisor;   // 聖徒化一次「受擊」推進量＝playerMax/此值
/* 聖徒化倒數槽的被動速度（滿槽需要幾秒）。⚠ 惡夢化把「受擊值多少秒」換算回來時要用
   （ver -691，見 enemyAttack 的 niMode 分支）—— 與 saint.js 讀的是同一格（鐵律 7）。 */
const SAINT_PASSIVE_HEAL_SEC=T.saintPassiveHealSec;

const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];}return a;};

// 教學期間敵方攻擊基礎傷害覆寫（config.tutorial.enemyAtkDamage；一律 2）。
//   按錯/延時懲罰經此；大絕與 Defense 格擋由 defense 的 effAssaultDamage 同源處理（格擋＝再減半 → 1）。
//   ⚠ 判定用 tutorialRun（存續到結算）而非 tutorialActive：聖徒化收尾台詞後段落結束
//     （tutorialActive=false）但收尾盤仍是教學戰，攻擊力必須鎖 2 直到勝負。
const tutAtkDmg = dmg => (state.tutorialRun && GAME_CONFIG.tutorial && GAME_CONFIG.tutorial.enemyAtkDamage!=null)
  ? GAME_CONFIG.tutorial.enemyAtkDamage : dmg;

// 教學劇情殺（tutorialStrike 三連擊）的實際擊數：腳本演出、非玩家失誤 →
//   結算受擊數扣除（win 內 clamp 0）。逐擊累計而非固定 -3：陣亡該段重來後
//   若再經歷一次劇情殺，扣除量同步跟上；未演到就死則不誤扣玩家真實受擊。
let _scriptedHits = 0;
let _crashHit = false;
let _cryptHit = false;   // 墓穴突襲破碎時的結算（12-07 Ray「不要有受擊音跟特效 都拿掉」）：只扣血，受擊音／受擊圖／紅閃／震動／手機震動全部不出
/* 撞破石棺那一下的受擊圖（12-06，Ray 數不清破上棺：「破棺以後背景是黑的」——那一下套到聖印失效的「撲咬」，整片黑底紅齒痕）：
   卡上 coffinVeil.crashFx:'none'＝不放圖（只留畫面震動與紅閃）；沒寫照舊走這隻怪的受擊表。 */
/* 光束破棺的音（卡上 coffinVeil.beamSe，12-06 Ray「光束音效要上」）：碎棺開播光束那一刻響（玩家打破／光束破棺都是） */
function beamSe(){ const k=(((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).coffinVeil||{}).beamSe; if(k){ try{ SFX.play(asset(k), sfxGain(k)); }catch(_){} } }
function crashAwareHitFx(k){
  const cf=_crashHit && (((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).coffinVeil||{}).crashFx;
  if(cf==='none') return;
  enemy.showHitFx(k);
}   // 撞破石棺那一下（D 的後果）不是 A，不落數字盤棺封（12-06）
let _scriptedAtk  = false;   // 現在這一擊是腳本演出（劇情殺）——不算玩家的失誤（ver -619）

/* ============================================================================
 *  啟動：注入 api 與開機閒置畫面（由 main.js 調度）
 * ========================================================================== */
export function setup(){
  /* 棺封（12-05 Ray）：點棺＝同普攻的槍響＋子彈飛行音＋彈殼；震動走 screenShake。
     「點棺不減 D 值」＝點棺**不重設**延時倒數，倒數照走（12-05 Ray 確認）。 */
  coffin.setHooks({
    onTap: el=>{ SFX.unlock(); try{ SFX.gunshot(false); }catch(_){} enemy.bulletsFlySe(); enemy.ejectShell(el); },
    shake: screenShake,
    quake: coffinQuake,
    broke: dir=>{ if(!state.over && state.enemyHp>0) enemy.playClipDir(dir, 'retract'); },   // 玩家打爆 ⇒ 播 rClip（數不清＝踉蹌，不放光束、不放光束音）   // 敵窗石棺打爆 ⇒ 播 R 段
    warmClip: dir=>enemy.warmClipDir(dir),
    beamSe,   // 光束破棺：ADM 觸發那一刻放光束音（玩家打破則在碎的那一刻，見 broke）
    veilUp: ()=>defense.clearThreat(),   // 石棺蓋下 ⇒ 場上的攻擊圈收掉（之後延後到棺破，見 defense.scheduleAssault）
    /* 敵窗石棺沒在時限內打爆 ⇒ 龍撞破石棺：衝撞傷害＝這隻怪的主動攻擊力（卡上 coffinVeil.crashAtk 可另寫） */
    crash: pre=>{ if(state.over || state.enemyHp<=0){ if(pre) pre(); return; } const cv=((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).coffinVeil||{};
                 let qOn=false;   /* 12-06 Ray「噴光破棺播放期間敵窗要持續震動」：片子播多久敵窗就連震多久，播完接大餘震（pre 會關震 ⇒ 扣血那一刻再補開） */
                 const hit=()=>{ if(pre) pre(); if(qOn) coffinQuake('clip'); if(!state.over && state.enemyHp>0){ _crashHit=true; try{ enemyAttack(cv.crashAtk!=null ? cv.crashAtk : state.ASSAULT_DAMAGE, 'assault'); } finally { _crashHit=false; } } };   // 撞棺的扣血走 assault，但不算 A ⇒ 不落數字盤棺封
                 /* 撞破石棺的演出（卡上 crashClip，12-06）：撲→咬（咬合那一格扣血）→後撤歸位；片子沒載好就直接扣 */
                 const ms=(cv.crashClip && enemy.warmClipDir(cv.crashClip.dir)) ? enemy.playActionClip('retract', ()=>{ if(qOn && _quakeClip) coffinQuake('clipEnd'); }, { clip:cv.crashClip, onHit:hit }) : 0;
                 if(!ms){ hit(); return; }
                 if(cv.crashGlow){ qOn=true; coffinQuake('clip'); } },   // 只限噴光破棺（卡上 crashGlow）；播完（onDone）接大餘震
  });
  /* 墓穴突襲（gk_crypt，12-07 Ray）：盤面、延時、傷害、換人都在這裡，演出在 cryptrush.js */
  crypt.setHooks({
    clearBoard: ()=>{ defense.resetEnemyTimers(); stopIntervalTimer(); state.intervalDeadline=0;
                      crPrevBoard={ N:state.N, cols:state.cols }; clearShards(); coffin.clearAll(true);
                      $('grid').innerHTML=''; state.cells=[]; },
    reloadOn: ()=>{ const t=$('transition'), txt=$('transText'); txt.textContent=L.battle.reloading;
                    SFX.play(asset('sfx_reload'), sfxGain('sfx_reload')); t.classList.add('on');
                    txt.style.animation='none'; void txt.offsetWidth; txt.style.animation=''; },
    reloadOff: ()=>{ $('transition').classList.remove('on'); },
    suckIn: ()=>{ enemy.clearFeathers(); },   // 被吸進肋骨那一刻：血手印（M 留下的）快速依序淡出（12-07 Ray「血手印在被吸進去的時候就要撤」）
    showBoard: ()=>{ state.N=16; state.cols=4; buildGrid(); },
    markNext,
    /* 點對＝跟一般盤面同一套：槍聲＋格子碎掉噴玻璃（12-07 Ray「為何點了不碎」） */
    hitCell: (cell)=>{ SFX.gunshot(false); cell.classList.remove('next'); enemy.shatterCell(cell); glassShards(cell); },
    settle: cryptSettle,
    /* 時限到（v4 limitFrame）：還沒點的格子當場碎掉，回傳剩幾格（結算用） */
    /* 12-08 Ray「咬下那一瞬間卡機」：時限＝咬下那幾格，16 格同時各噴一把玻璃屑太重 ⇒ 只翻 class（CSS 碎掉），玻璃屑只噴最多 4 格、下一幀才噴 */
    breakRest: ()=>{ const left=(state.cells||[]).filter(c=>c && !c.classList.contains('done'));
                     left.forEach(c=>{ c.classList.add('done'); enemy.shatterCell(c); });
                     if(left.length){ SFX.play(asset('se_glasscrack'), sfxGain('se_glasscrack'));
                                      requestAnimationFrame(()=>{ left.filter((_,i)=>i%Math.ceil(left.length/4)===0).forEach(glassShards); }); }
                     return left.length; },
    shake: (lv)=>screenShake(lv||'heavy'),   // 時間軸上帶 {shake} 的那一支音效起播時（龍吟，12-07 Ray）
    restore: ()=>{ if(state.over) return; const b=crPrevBoard||{N:16,cols:4}; crPrevBoard=null;
                   if(state.saintMode || state.niMode){ state.saintPrevBoard={ N:b.N, cols:b.cols }; return; }   // 夢魘化中途結束突襲：盤面還是它的，收尾時換回原盤
                   state.N=b.N; state.cols=b.cols; buildGrid(); resetIntervalDeadline(); startIntervalTimer();
                   defense.scheduleAssault(); updateStatus(); },
  });
  // combat 把自己擁有的狀態變動原語注入下游模組，切斷反向依賴
  //   onThreatSpawned/onThreatResolved：教學「首紅點/首次防禦成功」節點通知
  //   assaultSuppressed/firstThreatPending：教學暫緩大絕（一次一顆/腳本盤）與首顆固定位
  //   （defense 不 import tutorial，經此轉交）
  defense.init({ enemyAttack, enemyDamage, floatDmg, triggerAtkBuff,
                 /* 重擊那一震（ver -1659）：演出的擁有者是 enemy（`#enemyImg`），
                    「什麼時候該震」的判斷在 defense —— 經此轉交（defense 不 import enemy）。 */
                 slamEnemy: enemy.slamEnemy,
                 adWipe, sweepAssault, atkCutin, roarWipe: enemy.roarWipe,   // Boss 大招前震盤（12-18 A.L.；唯一那一支在 enemy）
                 onAssaultLand: (hit, start)=>{ const f=atkShoot.track(), w=enemy.onAssaultLand(hit && (()=>f.run(hit)), start); f.wait(w); return w; },   // 出手到打到之間可以連點開槍減傷（2027-01-01，modules/atkshoot.js）
                 spawnStrike: enemy.spawnStrike, spawnBurst: ultSpawn, breakCombo,
                 larvaCounter: enemy.larvaeCounter, orbWave: enemy.orbWave, orbThreat: enemy.orbThreat, orbBeam: enemy.orbBeam, orbGone: enemy.orbGone,   // 光點攻擊（12-03 王座徘徊者空戰覺醒態 A）   // breakCombo：圈沒擋下來落下那一刻就斷連擊（12-03）
                 groupRingSources: enemy.groupRingSources, enemyRingPoint: enemy.enemyRingPoint, ringOwnerAlive: enemy.ringOwnerAlive, setRingActor: enemy.setRingActor,   // 群戰一人一圈（ver -3015）
                 hasActionClips: enemy.hasActionClips,   // 有攻擊／延時動畫的怪（ver -2496）：攻擊落下就把延時倒數歸零   // 空戰怪主動攻擊的演出（ver -2445：收圈那一刻）：演出歸 enemy，「圈收了」歸 defense
                 /* 拉栓冷卻（ver -1009）：這一發開不開得出來由 weapon 回答
                    （鑰匙是那一把槍卡上的 `mag`／`reloadSec`，ver -1781）—— defense 不 import weapon。 */
                 counterReady: weapon.counterReady,
                 /* ══ 「堅殼星」（諾薇兒 Lv4，ver -971）：**反擊一次也算一發** ══
                    回血窗（即死防禦的免傷窗／生命歸還的吸血窗）本來只有三種射擊算
                    （普攻／BR／overkill，ver -965）；這顆星把副武器反擊也算進來。
                    ⚠ **一次反擊算 1 hit**（Ray 的卡）—— 不是每一顆子彈各算一次，
                      所以掛在「這一次反擊開火了」而不是逐發（`weaponCounter` 一次呼叫）。
                    ⚠ 包在**注入點**：weapon 不 import partner／combat，而
                      `shotHeal()` 的擁有者是 combat（鐵律 8，同 onThreatResolved 那幾支）。 */
                 weaponCounter: (sc, hit, roll, grade, opt)=>{   // 12-13：第 5 個 opt（noDamage／crit／mul）以前在這裡被丟掉，光點圈不扣血、安雅升階都沒生效
                   weapon.weaponCounter(sc, hit, roll, grade, opt);
                   if(prog.girlHas(state.pickedPartner,'guardHealCounter')) shotHeal();
                 },
                 /* ══ 霸王條款的價目表（ver -1012）══ **只有真的靠 `hitForce` 開出去
                    的那一發**才收費（defense 才分得出來，鐵律 7）——
                    掛在上面那個 `weaponCounter` 包裝的話會變成「每一次反擊都收費」，
                    連玩家真本事點到的紅圈也要付，那正好與 -974 的三分法相反。 */
                 onForcedCounter: saint.niForcedCounter,
                 /* ver -974：反擊的「攻擊力帶」與「命中霸王條款」由 partner 回答
                    （defense 不 import partner，經此轉交；理由見那兩支的說明）。 */
                 counterAtkStep: partner.counterAtkStep,
                 counterHitForced: partner.counterHitForced,
                 coopCounter: weapon.coopCounter,   // 共鬥：黃圈一出現就打的 3-hit 反擊（ver -822，Ray）
                 resetIntervalDeadline,
                 pushIntervalDeadline,   // 黃圈反擊把延時往前推（ver -3198）
                 easeIntervalDeadline,   // 反擊硬直：被反擊時延時退回一部分（ver -2618；卡上 counterStagger、成數 tuning.counterStaggerClear）
                 onThreatSpawned: tutorial.onThreatSpawned,
                 /* ⚠ 一次防禦判完 → **固定模式的副武器歸位一順位**（ver -422，Ray 指定）。
                    這裡是唯一的呼叫點（鐵律 8）：defense 不 import weapon，
                    所以由 combat 這個協調者把兩件事串起來。 */
                 /* ⚠ `g==='counter'` 才算「完美反擊」（ver -719，Ray 指定）——
                    黃圈與橘圈自 -706 起也會開火，但那不是**完美**反擊。
                    判定放在這裡是因為只有 defense 分得出帶（鐵律 7）。 */
                 onThreatResolved: (g, real, fired)=>{ weapon.onThreatResolved(); tutorial.onThreatResolved(g);
                                          partner.onCounterResult(!!fired);   // 赤爪星（ver -1778）
                                          /* ⚠ partner 收的是**真實**判定（ver -887，Ray：
                                             「真實點到紅圈就發動，靠技能強制算成紅圈的不算」）。
                                             ⚠ ver -974 起判定不再被技能覆蓋（「判定還是分色」），
                                               所以兩個等級恆等 —— 介面留著，語意沒變。 */
                                          partner.onThreatResolved(real || g); },
                 hintCurrentCell,   // 紅點解決了就指一下正確格（ver -718，見 tuning.hintNextCell）
                 /* ⚠ `lucidPerfect` 已於 ver -974 移除：明晰之夢不再把整帶升成紅圈，
                    改由 `counterAtkStep`／`counterHitForced` 兩支分開回答（見上）。 */
                 onThreatEarly: tutorial.onEarlyBlock,
                 /* ══⚠⚠⚠ **破防期間敵人不發動攻擊**（ver -1018，Ray 指定）══
                    彈雨傾洩是**獎勵射擊窗口**（4 秒對著敵人立繪狂點，ver -1329）—— 中間插一顆圈
                    等於把獎勵收回去一半，而玩家那時的注意力全在盤面上。
                    ⚠ 包在**注入點**：`dualWield` 的擁有者是 weapon、排程的擁有者是
                      defense，兩邊都不該去讀對方的旗（維持 §2 的依賴方向）。
                    ⚠ 走**既有的** `assaultSuppressed`（教學暫緩大絕用的同一條路，
                      鐵律 8）—— 它在 defense 那邊是「重排不是丟掉」，所以窗口一收
                      下一顆自己會回來，不會整場不攻擊。
                    ⚠ **已經在場上的圈不清**：`activateDual` 那一刻已經
                      `resetEnemyTimers()` 過了（weapon.js），所以窗口是乾淨的。 */
                 assaultSuppressed: ()=> !!state.dualWield || !!state.farPhase || tutorial.assaultSuppressed(),   // farPhase：遠影期間不出攻擊圈（12-03）
                 firstThreatPending: tutorial.firstThreatPending,
                 threatBand: tutorial.threatBand });
  // 教學：真暫停/續戰＋腳本化終盤所需原語注入（雙槍/聖徒化/搭檔主動技/三爪腳本/敵血封頂）
  tutorial.init({
    pauseForDialog, resumeFromDialog,
    activateDual: weapon.activateDual,
    activateSaint: saint.activateSaint,
    tryPartnerActive: partner.tryActive,
    strike: tutorialStrike,
    strikeTo: tutorialStrikeTo,           // 一擊打到剩 N 血（ver -671，惡夢化那一場）
    nightmare: saint.activateNightmare,   // 惡夢化（ver -671）：閘門 `action:'nightmare'`
    nightmareActive: saint.nightmareActive,  // 惡夢化的自爆（ver -672）：閘門 `action:'niBurst'`
    capEnemyHp: tutorialCapEnemyHp,
    respawnThreat: defense.startCharge,   // 反擊教學：太早格擋 → 罵完重放一次反擊圈
    /* 反擊教學的閘門要能**代點那顆圈**（ver -939）：對話期間 `#tutTouch` 蓋在最上層，
       玩家的手指碰不到底下的紅點（Ray：「用強力的副武器阻止他根本點不了」）。
       ⚠ 走 defense 既有的那一支（鐵律 8）—— 判定、反擊、音效、計數全部一致，
         不要在 tutorial 那邊另外模擬一次點擊。 */
    resolveThreat: defense.resolveThreat,
    fillEnergy: ()=>addEnergy(100),       // 削血保底：直接填滿破防值（走滿值引導路徑）
    segmentRestart: tutorialSegmentRestart, // 教學陣亡：「重來！」該段重來（滿血重建本盤，不重播已完成段落）
    goHome,   // 跳過鈕：中止教學戰回主選單
    playCutin: saint.playCutin,   // 劇情版教學：SAINT INSTALL 那一句配全畫面 cut-in
  });
  // 武器：反擊演算所需（enemyDamage/floatDmg）+ 雙槍破防窗口所需（cut-in/敵計時/盤面/破防值歸零）。
  weapon.init({
    enemyDamage, floatDmg,
    muzzleAt, muzzleAtPoint,                      // 反擊的槍火（ver -1054/-1055）：與普攻同一份特效
    counterAim: enemy.counterAim,                // 反擊的彈著點由敵人指定（12-18 夢魘米夏伸掌接彈）
    fireTracerAt: enemy.fireTracerAt,             // 反擊的火線（ver -1652）：一發一條，發數由呼叫端決定
    muzzleSmoke: enemy.muzzleSmoke,               // 步槍的硝煙（ver -1654）：冒在火線竄出面板的那一點

    playCutin: saint.playCutin,
    resetEnemyTimers: defense.resetEnemyTimers,
    scheduleAssault: defense.scheduleAssault,
    markNext, buildGrid, resetEnergy,
    addEnergy,                                    // 反擊給破防值（ver -880，見 weapon.counterEnergy）
    dualShot,                                     // 破防窗口開火（ver -1330：瞄準點點中時呼叫）
    brtStart: enemy.brtLoop, brtSteal,             // BRT 相殺對射（12-22）
    onDualClosed,                                 // 破防收窗 → 掃殘磚／交還 overkill（ver -1336）
    enemyBodyPoint: enemy.randomBodyPoint, aimSpot: enemy.aimSpotClient,   // aimSpot：只准打某個部位的怪（安雅的雙翼）
    enemyOnBody: enemy.onStandingBody,          // 群體敵人倒下時清掉落在空處的瞄準點（ver -2048）        // 瞄準點要落在敵人身上（ver -1332）
    /* 諾薇兒 Lv3「探覓星」（ver -1014）：彈雨傾洩回復主動技次數。
       `partnerActiveUsed` 的擁有者是 combat，跨模組的寫走具名 setter。 */
    resetPartnerActive: ()=>{ state.partnerActiveUsed = false; },
    /* 反擊成功 → 通知搭檔的被動（ver -693，明晰之夢：每隻怪第一次反擊時發動）。 */
    /* ver -719：明晰之夢改由 `onThreatResolved` 的判定等級觸發（只有紅圈），
       weapon 那一支已成空殼 —— 這一條留著，日後「開火就觸發」的被動可以接回去。 */
    onCounter: partner.onCounter,
    niAtkMul: saint.niAtkMul,                     // 夢魘化期間的反擊加成（安雅拳鬥者星，ver -974）
    /* 共鬥的飛刀＝**一次普攻**（ver -1012）：基底只有 `hitDamage` 一處在算（鐵律 7）。
       ⚠ `counterAtkStep` 留著給別的用途（`weaponCounter` 的帶位）—— 飛刀自 -1012
         起不再問帶位（`coopAtk` 已從星表移除）。 */
    hitDamage,
    counterAtkStep: partner.counterAtkStep,       // 反擊的攻擊力帶（ver -974）
    ejectCounterShell: enemy.ejectCounterShell,   // 反擊開火時從反擊點噴彈殼（ver -812）
    enemyGuard: ms=>enemy.guardHeavy(ms, true),                 // 反擊打中：敵人的硬擋演出，一次反擊叫一次（12-16 米夏）
    throwDagger: enemy.throwDagger,               // 共鬥反擊的飛刀（ver -839；命中時刻由 enemy 唯一決定）
  });
  // 聖徒化：combat 為協調者，把 combat/defense/partner 的原語打包注入 saint，
  //   saint 不直接 import 其他業務模組（維持 §2 依賴方向）。改血一律走本檔 HP API（Part A）。
  saint.init({
    cutinFreeze, cutinThaw,   // ver -1779：cut-in 一律凍結（見 cutinFreeze）
    onSaintStarted: ()=>tutorial.onSaintStarted(),   // ver -1886：戰鬥內對白的 `saintStart` 節點
    // 統一改血 API（Part A）
    healPlayer, setPlayerHpRatio, drainPlayer,
    // 教學掛鉤：倒數槽臨界攔截（引導生命歸還）＋結局通知（MB/生命歸還後的收尾台詞）
    onSaintCritical: tutorial.onSaintCritical,
    saintCriticalPending: tutorial.saintCriticalPending,   // 還有人在等 99% 那一拍嗎（ver -619）
    niBurstPending: tutorial.niBurstPending,               // 還有人在等「自爆」那一拍嗎（ver -705）
    onSaintEnded: tutorial.onSaintEnded,
    // combat 盤面/傷害/UI 原語
    buildGrid, updateBars, startIntervalTimer, resetIntervalDeadline,
    hitDamage, enemyDamage, floatDmg, markNext, setBoard, resetEnergy, setEnergy,
    onEnemyDefeated: finishEnemyOrAdvance,   // 聖徒化擊殺 → 轉下一敵 or（最後一敵）結算（連戰）
    hintCurrentCell,                         // 惡夢化發動時高光第一個該點的號碼（ver -683）
    autoTap,                                 // 戰犬圍獵替玩家點下一格（ver -2336）
    /* 惡夢化收尾要補判一次被動的門檻（ver -688）：期間不發動，退掉才發動。 */
    checkLowHpBuff: partner.checkLowHpBuff,
    shatterCell: enemy.shatterCell,
    // defense 原語（combat 代為轉交；大絕頻率經 setAssaultRate 擁有者管道）
    scheduleAssault: defense.scheduleAssault, clearThreat: defense.clearThreat,
    endCharge: defense.endCharge, resetEnemyTimers: defense.resetEnemyTimers,
    setAssaultRate: defense.setAssaultRate,
    /* 惡夢化發動時**凍住而不是清掉**攻擊圈（ver -967，Ray：「夢魘發動不清盤面
       攻擊圈」）—— 走退出確認框／戰鬥中對話用的同一對（鐵律 8），續玩時把暫停
       時長補回每一顆的 t0＝剩餘時間不變。 */
    pauseThreats: defense.pauseThreats, resumeThreats: defense.resumeThreats,
    // 計時碼表：cut-in 演出期間暫停（playCutin/playSaintCutin 開頭呼叫），維持「非可點不計時」
    //   clockResume 供 finishSaintMode 於三結局收尾後接回碼表（聖徒化全程不計時）
    clockPause, clockResume,
    // 共鬥（ver -803）：無敵窗的擁有者是 partner（免傷判定同一支 immune 窗）；
    //   saint 的 coop 經此設定/縮短/關窗（partner 不反向 import，一律經注入）。
    coopImmune: partner.setImmuneUntil,
    /* 夢境破碎收尾 → 開安雅「築壩者星」（Lv2）那扇反擊增益窗（ver -974）。
       窗口的擁有者是 partner（同免傷窗／吸血窗），saint 只負責通知。 */
    onDreamBreak: partner.startBurstBuff,
  });
  // 搭檔：combat 注入被動技所需原語 + 主動技各 handler 的分域 api。
  //   被動（即死防禦）：updateBars / floatDmg / resetEnemyTimers / scheduleAssault / playCutin。
  //   主動 saintApi（生命歸還）：saint 的中止+保血執行體。partner 不反向 import，一律經此注入。
  partner.init({
    /* ⚠ `healPlayer` 留著（範例 handler 與日後的回血技會用）—— 生命歸還自
       ver -964 起**不改血**（保留現血量），已經沒有人在這裡叫它。 */
    updateBars, floatDmg, healPlayer,
    barrageSweep,                             // 尼莫「彈幕支援」的機槍掃射（ver -2338）
    resetEnemyTimers: defense.resetEnemyTimers,
    scheduleAssault: defense.scheduleAssault,
    playCutin: saint.playCutin,
    hintCurrentCell,   // 即死防禦後標記當前應點格（一次性續命導航）
    rescaleCharge: defense.rescaleCharge,   // 清醒夢減速：亮著的圈照比例換算（ver -2607）
    stretchIntervalDeadline,   // 清醒夢減速生效那一刻拉長本盤延時（ver -2606）
    lucidFlood,        // 明晰之夢的金光淹漲時限（ver -746；發動端在 partner.fireBuff）
    saintApi: { lifeReturnAbort: saint.lifeReturnAbort },
    // 馬季諾：前線補給（cut-in 後直接進雙槍破防窗口，窗口本體歸 weapon）＋高裝藥彈（低血量普攻加倍；lowHpBuff 為 combat 擁有，經此管道寫）
    startDual: weapon.startDualWindow, setLowHpBuff,
    /* 獵手的戰吼連 5 盤那一發＝重置共鬥（ver -837）：saintUsedThisBattle 的擁有者
       是 saint，partner 經這一支具名 setter 寫（§3.5 的契約）。 */
    resetInstallSlot: saint.resetInstallSlot,
    deferInstallReload: saint.deferInstallReload,   // ver -1775：回填下一場才生效
  });
  // 監察官（評價/結算）：combat 擁有計時 → 算好 totalTime/avg 呼叫 inspector.settle。
  //   inspector 只 import state/config；goHome（combat）經此注入（triggerIntruder 已隨挑戰撤，ver -3133）。
  /* ⚠ `storyReturn` 也注入 inspector（ver -358）：劇情叫起來的教學打完會停在結算頁，
     按鈕按下去要**回劇情**而不是回首頁 —— 交還的實體只有 combat 這裡有
     （main.js 透過 setStoryReturn 給的）。 */
  inspector.init({ goHome,
                   /* ⚠ **參數要往下傳**（ver -430 修）：舊寫法 `()=>storyReturn()` 把結算頁
                      帶出來的 `res` 整個吃掉 —— 計時挑戰的「超時＝打輸」（`{lost:true}`）
                      因此接不上 `onLose` 那一支分歧，戰敗那三顆鈕也送不出去。 */
                   storyReturn: (res)=>{ killBattleFrame();   // ver -1024：結算頁交還之前清空戰鬥層
                                        if(storyReturn) storyReturn(res); else goHome(); },
                   /* 戰敗那一頁該給哪幾顆鈕（ver -430（-893 前用詞））：只有啟動層知道這一場是飛行頁
                      交棒過來的（船艦戰）、還是劇情插進來的（見 main.js 的 setLoseKind）。 */
                   loseKind: ()=> (loseKind ? loseKind() : 'home') });
  // 敵人：換敵刷血條（updateBars）等注入（Boss 亂入的 startIntruderFight 已隨挑戰撤，ver -3133）。
  /* ⚠ `screenShake` 給「降臨」的著地那一拍用（ver -640）——
     震動的實作只有 combat 這一支（鐵律 8），enemy 不自己加 class。 */
  atkShoot.init({ floatDmg, shoot:(x,y)=>{ const t=$('top').getBoundingClientRect(); muzzleAtPoint(x, y); enemy.ejectShellAt(x, y); enemy.fireTracerSide(x-t.left, y-t.top); SFX.gunshot(true); hap.shot(); }, resetIntervalDeadline, grabBreak });
  enemy.init({ grabStart: atkShoot.grabStart, grabEnd: atkShoot.grabEnd, brtClash, lifeSteal, floatDmg, muzzleAtPoint, clearThreat: defense.clearThreat, extRing: defense.resolveExtRing, extBand: defense.extBand, larvaHit:d=>{ if(state.over) return; floatDmg('-'+d, '50%', '40%', true); enemyAttack(d, 'assault', undefined, true); }, tossHit:d=>{ if(state.over) return; floatDmg('-'+d, '50%', '40%', true); _tossMute=true; try{ enemyAttack(d, 'assault', undefined, true); } finally { _tossMute=false; } },   /* 夢魘米夏甩回來的彈片打到（12-18）：扣一點血；受擊只有子彈飛行音＋彈孔（enemy.tossTracers 自己演），不出卡上的受擊特效與受擊音 */ clawHit:(d,fx)=>{ if(state.over) return; enemy.setActFx(fx||'claw1'); floatDmg('-'+d, '50%', '40%', true); enemyAttack(d, 'assault', undefined, true); },   /* 骨蕨懸刺者左右爪循環的每一爪（12-14）：單爪受擊＋扣血 */   /* 12-13 Ray「幼體被噴以後自爆增傷怎麼沒有」：爆幾隻扣幾倍，浮出扣血數字（鎖血測試也看得到） */   /* 囊冠飛魘幼體爆開扣血（12-13） */ stealFloat:n=>floatDmg('+'+n, '50%', '22%', false, 'heal'),   /* 吸血（12-12 吸根蚊） */ admBeam: ()=>coffin.veilBeamNow(), updateBars, screenShake, coffinQuake, roarBlast, healEnemyPct, wipeBoard, goNextBoard: ()=>goNextBoard(), plunderCell, shatterHalf, setEnergy, farHit, farDone,   /* 遠影 D 的結算（12-03） */   /* setEnergy：-2925 顱石堆攻擊扣破防值 */
    /* ══ 放光（光砲）那一段的整套處理（ver -1449 清圈；-1666 補齊）══
       清畫面上的圈 ＋ 取消這一波還沒出的 ＋ 光退了才從頭算下一次攻擊 ——
       **三件事在 defense 那一支裡**（它才擁有 threats 與排程，鐵律 7/8），
       這裡只轉交；enemy 不 import defense、也不直接寫共用狀態。 */
    holdAssault: defense.holdAssaultFor,
    /* 換了一隻怪 → 明晰之夢重新上膛（ver -693，Ray：「不算場，每隻怪都可以觸發一次」）。
       ⚠ 掛在 `setEnemy` 是因為那是**「換了一隻怪」的唯一時刻**（開場、連戰換敵、
         Boss 亂入都經過它）—— 在別的地方各補一次一定會漏（鐵律 8）。 */
    onEnemySet: onEnemySet });
}
/* ══ 換了一隻怪（＝一「場」，§0.5 用詞）的匯流點 ══════════════════════════
   ⚠⚠ **這裡是那件事的唯一時刻**：開場、連戰換敵、Boss 亂入全部經過 `enemy.setEnemy`。
     凡是「每換一隻怪就要做一次」的事都掛這裡，不要各自去找 setEnemy（鐵律 8）。 */
function onEnemySet(){
  partner.onEnemySet();          // 即死防禦 reload（ver -888）＋明晰之夢重新上膛（ver -693）
  /* 五連完美清盤 MB 的計數是「場」的資源（ver -3097，Ray：「mb bounus改成不跨場計算」）：
     換一隻怪就歸零，累計的總傷一起歸零（-3045 原本是跨場、限局內）。 */
  state.perfStreak=0; state.perfRunDmg=0;
  /* ══⚠⚠⚠ **副武器的輪轉每一「場」歸位一順位**（ver -1292，Ray：「武器切換模式的
       輪換每一場都會回歸玩家設定的順序的第一把槍」）══
     ver -983 只做到**每一局**（`resetWeaponSwitch` 掛在 `startGame`）—— 連戰打完
     第一隻換第二隻時，手上是上一場最後切到的那一把，於是「這一場帶哪把槍」
     由上一場的最後一次切換決定，玩家在整備頁排的順序做不了主（那正是 -983 要修的病，
     只是當時漏了連戰這一半）。
     ⚠ 照 §0.5 的問法：它在**換一隻怪**時歸零 ⇒ 這是「場」的資源，掛在這裡才對。
     ⚠ 只有本篇（`storyMode()`）與 `fixed` 模式 —— 與 -983 同一條守門，理由見那裡
       （試玩版的出擊整備是玩家在開打前那一頁直接挑的，蓋掉等於丟了那一頁的選擇）。
     ⚠ 走 `weapon.resetToFirst()` 而不是整支 `resetWeaponSwitch()`：後者還會清
       拉栓冷卻與排隊中的切換，那幾項是**開一局**才該歸零的（鐵律 7：不要把兩種
       粒度混成一支）。 */
  weapon.resetToFirst();
  weapon.resetCounterCd();       // 副武器每一場滿彈（ver -1806，Ray：「副武器殘彈每一場都會復歸至滿彈」）
}
export function bootIdle(){
  // 開機停在首頁：先建立盤面/血條供背景顯示，但 over=true 讓計時與敵人不啟動
  enemy.applyConfigToDOM();
  state.over=true;
  loadBoard(0); updateBars();
  armClaspLayout();   // 破防計量照實際血條位置取景（ver -527）
  $('home').classList.add('on');
  // 主選單 BGM 不在此播：playBgm 會立即開抓 1MB 檔，搶走載入畫面立繪/關鍵音效的頻寬。
  //   改由 main.js 預載批次段呼叫（實際起播本來就要等首次手勢 unlock，時序不變）。
}

/* ============================================================================
 *  盤面
 * ========================================================================== */
/* `hold`（12-17 A.L. 米夏 A：「等到米夏斬完復位才 reload 完成」）：回傳 true 的期間 RELOADING 一直撐著，新盤不出來（最多 6 秒，保險）。 */
export function goNextBoard(hold){
  stopSweep();   // 換盤就收掉上一盤的掃射計時（12-25 效能：原本靠下一拍自己發現 cells 換了才停）
  if(state.over) return;
  const nextIdx=state.boardIndex+1;
  state.transitioning=true;
  clockPause();                // 盤面轉場（RELOADING）不計時
  stopIntervalTimer();
  const t=$('transition'), txt=$('transText');
  txt.textContent=L.battle.reloading;
  if(!hold) SFX.play(asset('sfx_reload'), sfxGain('sfx_reload'));   // 清盤換彈音（RELOADING 顯示時）
  t.classList.add('on');
  txt.style.animation='none'; void txt.offsetWidth; txt.style.animation='';
  const cap=performance.now()+6000;
  const done=()=>{
    if(state.over) return;
    if(hold && (enemy.grabbing() || ((hold() || enemy.adPlaying()) && performance.now()<cap))){ setTimeout(done, 40); return; }
    if(hold) SFX.play(asset('sfx_reload'), sfxGain('sfx_reload'));   // 撐著等敵人復位的那種：換彈聲跟著新盤出來才響
    t.classList.remove('on');
    state.transitioning=false;
    loadBoard(nextIdx);
  };
  setTimeout(done, 900);   // 轉場緩衝：讓手停一下、看清新盤面
}
// 決定第 idx 盤（0-based）的格數：① 該怪 boardGrids[idx] 覆寫 → ② 第三盤(idx>=2)起 16 格。
/* ══⚠⚠⚠ **盤序打完一輪就從頭再來 —— 這是預設，不是選項**（ver -1630，Ray：
   「盤數 9,9,9,9,16 應該在最後一個 16 結束後再跑一次 9 9 9 9 16 才對，
   現在好像只要一進 16 就會卡著只出 16 了」）══════════════════════════════════
   ⚠⚠⚠ **-375 起這件事綁在卡上的 `boardLoop` 上，而 98 張有 `boardGrids` 的卡
     只有 5 張寫了它** ⇒ 其餘 93 張打完第 5 盤之後 `bg[idx]` 是 `undefined`，
     落到下面那條「`idx>=2` 就 16 格」的退路 ⇒ **一路 16 格到死**。
     更糟的是 `[9,9,9,9,9]` 那 38 張：它們從第 6 盤起會**憑空跳成 16 格**，
     而卡上明明寫著全部 9 格 —— 畫面上沒有任何錯誤訊息。
   ⚠⚠ 這正是鐵律 13 那條「**漏寫的下場必須落在安全的那一側**」：
     `boardLoop` 是 opt-in，漏寫＝難度暴增；改成預設繞回去之後，漏寫＝照卡上寫的跑。
   ⚠ `boardLoop:true` 那 5 張因此變成冗欄，已一併從資料上拿掉
     （沒有人讀的欄位就是下一個謊）。
   ⚠⚠ **一組 `boardGrids` ＝一個 round，長度不限 5**（ver -1630，Ray：「這個組數
     代表一個 round，不一定是 5 組，但是就是這個 round loop」）—— 繞的是**卡上那一組**
     的長度，不是 `config.boards` 的長度。
   ⚠ 盤面時限（`config.boards`）用**同一個索引**，不然難度會錯開。
     round 比 `boards` 長時（>5）超出的那幾盤沿用最後一格的時限（3.2 秒）——
     那是「最難的那一檔不再變」，不是繞回第一格（繞回去等於 round 中途時限變鬆）。 */
function boardSeqIdx(idx){
  const en=GAME_CONFIG.enemies[state.currentEnemyKey];
  const len=(en && en.boardGrids && en.boardGrids.length) || 0;
  return len ? (idx % len) : idx;
}
function boardGridFor(idx){
  const en=GAME_CONFIG.enemies[state.currentEnemyKey];
  const bg=en && en.boardGrids;
  idx=boardSeqIdx(idx);
  const baseBoard=BOARDS[idx]||BOARDS[BOARDS.length-1];
  let grid=(bg && bg[idx]!=null) ? bg[idx] : (idx>=2 ? 16 : baseBoard.grid);
  let cols=Math.round(Math.sqrt(grid));
  if(cols*cols!==grid){ grid=baseBoard.grid; cols=baseBoard.cols; }
  return { grid, cols };
}
export function loadBoard(idx){
  { const _cr=cryptCfg(); if(_cr) crypt.warm(_cr); else if(((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).formPurge) crypt.purge(); }   // 墓穴突襲的片子先抓（冪等）；守墓者換到別態 ⇒ 祭壇的片子放掉（12-08）
  state.boardIndex=idx;
  const g=boardGridFor(idx); state.N=g.grid; state.cols=g.cols;
  { const si=boardSeqIdx(idx);
    state.intervalLimit=(BOARDS[si]||BOARDS[BOARDS.length-1]).interval; }
  state.boardStartTime=Date.now();
  state.boardClean=true;
  state.boardDmg=0;               // 這一盤造成的傷害（五連完美清盤的底數，ver -3045）
  if(pcTest==='mb') state.perfStreak=Math.max(state.perfStreak|0, (PC().mbStreak||5)-1);   // 管理人測試：下一盤完美就 MB
  state.shieldDown=false; state.shieldBank=0;   // 六角護罩（ver -2120）：每一盤重新張開、帳歸零
  state.critCombo=0;              // 暴擊連擊為「盤內連續」：新盤（含清盤後換盤/換敵）歸零＝「清盤中斷」
  buildGrid();
  startIntervalTimer();
  clockResume();                  // 新盤載好、可點 → 碼表起算（開場/換盤/換敵首盤共用）
  if(_adReload && idx>0) defense.scheduleAssault(); else defense.scheduleOpeningAssault(); _adReload=false;   // A／D 清盤換來的新盤照平常間隔（12-19）；其餘＝開場保證：每盤 3 秒內敵方就發動大絕
  updateStatus();
  tutorial.onBoardLoaded(idx);    // 教學 'board:N' 節點（非教學中為 no-op）
}
function buildGrid(){
  /* ⚠⚠ 先收碎片再清盤面：`innerHTML=''` 會把它們的 DOM 掃掉，但**計數不會歸零**
     —— 漏了這一句，`shardLive` 會一路累積到上限，之後就再也不噴了（而且沒有任何
     錯誤訊息）。同一支也負責把元素收回池子。 */
  clearShards();
  if(!state.saintMode && !state.niMode) coffin.veilBreakNow();   // 12-06 Ray「換盤要碎」：上棺跟著換盤打爆（同點滿 12 下：碎片＋R 段）；聖徒化／惡夢化照舊直接收
  coffin.clearAll(true);   // 棺封跟著盤面走：換盤／聖徒化／惡夢化一律收（true＝不掃上棺正在飛的碎片）
  const grid=$('grid'); grid.innerHTML=''; state.cells=[];
  grid.style.gridTemplateColumns=`repeat(${state.cols},1fr)`;
  grid.style.gridTemplateRows=`repeat(${state.cols},1fr)`;
  /* 碎玻璃底圖的切片參數（ver -805）：盤面是 cols×cols，每格用 background-position
     顯示 bulletsrain 的**那一塊**（見 style.css）—— 底圖切在各格框內，**格間空隙不顯示**
     （Ray：「底圖不要出現在格子之間的空間」）。 */
  grid.style.setProperty('--cx', state.cols);
  const fs=state.N<=9?30:24;
  /* 由大點到小（卡上 `boardDesc:1`，12-29 A.L. 暴走安雅：「這一場順序全都限制為由大到小」）：內部順序照舊 1→N，只有**顯示的數字**反過來（第一個該點的印 N）
     ⇒ 暴擊／最後一擊／破防／聖徒化全部不必改。`data-num`＝內部順序，畫面上的字＝玩家看到的號碼，兩者不可混用。惡夢化本來就由大到小（自己倒著走），不翻。 */
  const desc=!state.niMode && !!((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).boardDesc;
  state.order=shuffle([...Array(state.N)].map((_,i)=>i+1));
  state.order.forEach(num=>{
    const c=document.createElement('div');
    /* 數字包進 span（ver -748）：帶 z-index:2 ＝格內永遠的最上層。
       明晰之夢的計時器最後改成盤外光柱（不壓盤面），這層包裝留著 ——
       日後任何要墊在數字後面的效果都有現成的夾層；textContent 讀取照樣穿透。 */
    c.className='cell'; c.dataset.num=num; c.style.fontSize=fs+'px';
    /* 這一格在盤面的行列（append 序＝格線填格序）→ 碎玻璃底圖的切片位置。 */
    const _col = state.cells.length % state.cols, _row = (state.cells.length / state.cols)|0;
    c.style.setProperty('--col', _col);
    c.style.setProperty('--row', _row);
    /* 裂紋輻射的逐格延遲（ver -839，Ray：「破防/ovk 時讓裂紋底圖從中心快速不規則
       輻射出去，0.3 秒跑完」）：離盤心越遠越晚出＋一點抖動（「不規則」），
       0.2s 內鋪完＋0.1s 的單格動畫＝0.3 秒跑完。CSS 端見 crackIn。 */
    { const cc=(state.cols-1)/2;
      const d=Math.hypot(_col-cc,_row-cc)/Math.max(0.001,Math.hypot(cc,cc));
      c.style.setProperty('--cd', (d*0.14+Math.random()*0.06).toFixed(3)+'s'); }
    const sp=document.createElement('span'); sp.textContent=desc ? state.N+1-num : num; c.appendChild(sp);
    let handled=false;
    c.addEventListener('touchstart',e=>{e.preventDefault();handled=true;tap(num,c,e);},{passive:false});
    c.addEventListener('click',e=>{if(handled){handled=false;return;}tap(num,c,e);});
    grid.appendChild(c); state.cells.push(c);
  });
  state.expect=1; markNext();
  fitGridSquare();
  enemy.seedBoardBuilt();   // 花開著進下一盤＝數字盤被藤綁住（12-15）
}
export function fitGridSquare(){
  const wrap=$('gridWrap'); if(!wrap) return;
  const side=Math.min(wrap.clientWidth, wrap.clientHeight);
  const grid=$('grid');
  grid.style.width=side+'px';
  grid.style.height=side+'px';
}
/* ══ 「現在要不要一直指下一格」的唯一查詢點（ver -971）══
   新增任何一個「全程指引」的來源都加在這裡，不要在 `markNext` 裡串一長條 or
   （鐵律 7/8：規矩收在一支，呼叫端只問它）。 */
function hintAlways(){
  if(partner.lucidActive()) return true;    // 明晰之夢發動中（ver -740）
  if(partner.guideActive()) return true;    // 「引路星」：生命歸還那扇窗（ver -971）
  return false;
}
function markNext(){
  state.cells.forEach(c=>c.classList.remove('next'));
  if(state.cryptRush) return;   // 墓穴突襲的 16 宮格不給下一格提示（12-07 Ray）
  if(state.saintMode){   // 聖徒化：只提示第一格（顯示端見 style.css 的 #grid.saint .cell.next，ver -833）
    /* 「端首星」（諾薇兒 Lv2，ver -971）：聖徒化期間**全程**指引 ——
       沒有那顆星就照舊只指第一格。 */
    /* 「第一格」看這一盤的順序（ver -3118，Ray：「夢魘化數字由大到小…為什麼1也是亮著的?」）：
       聖徒化由小到大＝1；惡夢化由大到小＝N。舊寫法寫死 1 ⇒ 惡夢化建盤那一刻把 1 標亮、之後一直留著。 */
    const first = state.niMode ? state.N : 1;
    if(state.expect!==first && !prog.girlHas(state.pickedPartner,'saintHint')) return;
    const c0=state.cells.find(c=>+c.dataset.num===state.expect);
    if(c0) c0.classList.add('next');
    return;
  }
  /* 明晰之夢發動中＝**每一格**都指引（ver -740，Ray：「發動期間會指引每一個
     應點格」）—— `hint:false` 的盤也照指。markNext 在每次點對與每次換盤都會跑，
     所以「指引每一格」就是把這一道門讓開（發動那一刻的第一格由 partner 的
     fireBuff 叫 hintCurrentCell 指）。 */
  if(!(BOARDS[state.boardIndex]||BOARDS[BOARDS.length-1]).hint && !hintAlways()) return;
  if(charmHas('extraShotDmg') && !hintAlways()) return;   // 掛飾 C03 的代價：不顯示下一格提示（ver -2505）
  const c=state.cells.find(c=>+c.dataset.num===state.expect);
  if(c) c.classList.add('next');
}

/* 把順序游標推到「下一個還沒被消掉的號碼」。
 *  只有 overkill 的照順序獎勵用得到：該窗口免順序，玩家可能先跳點掉靠後的號碼，
 *  游標若停在已消格上就再也對不上，順序鏈會永久斷掉。 */
function advanceExpectPastCleared(){
  while(state.expect<=state.N){
    const c=state.cells.find(c=>+c.dataset.num===state.expect);
    if(c && !c.classList.contains('done')) break;
    state.expect++;
  }
}

/* ══ 玻璃碎片落下（ver -805；-859 因效能停用；**ver -1049 加回來並重寫**，Ray：
   「碎玻璃效果加回來好了，實在很沒手感，效能優化一下」）════════════════════
   打掉一格時，從那一格灑幾片玻璃碎片：先往外上方炸開、再帶重力落到盤底。
   ── -859 為什麼會慢，以及這一版逐項換掉的東西 ──────────────────────────
     ① **每片一個 `drop-shadow`** —— filter 讓每一片都變成獨立的繪製層，
        十幾片 × 十幾格就是上百層。→ **整個拿掉**，亮度改由漸層本身給。
     ② **每片 create／remove** —— 一盤上百個短命節點，GC 與 layout 都在抖。
        → **物件池**：用過的收回來重用，穩態下 `document.createElement` 是 0 次。
     ③ **沒有上限** —— 連續清格會疊出幾百片同時在跑。
        → `SHARD_MAX` 夾住「同時存活數」，滿了就這一格少噴幾片（看不出來）。
     ④ 數量 9~13 → **6**，時長 .85s → **.62s**：同時存活數直接砍掉六成。
     ⑤ 一格的碎片**一次 append**（DocumentFragment）—— 每片各 append 一次會踢
        一次 layout。
   ⚠ 手感是 Ray 要的（「實在很沒手感」），所以**噴的樣子不改** —— 動的是
     怎麼畫、怎麼管，不是噴多遠、轉多少。
   ⚠ 碎片附在 #grid（relative）上，掉到盤底；CSS 見 style.css 的 `.glass-shard`。 */
const SHARD_MAX=42;           // 同時存活的上限（超過就少噴，不排隊）
const SHARD_MS=620;           // ⚠ 與 CSS 的 `shardFall` 同一個數字 —— 改一邊要改另一邊
const shardPool=[];
let shardLive=0;
function glassShards(cell){
  const grid=$('grid'); if(!grid||!cell) return;
  const n=Math.min(6, SHARD_MAX-shardLive);
  if(n<=0) return;
  const gx=cell.offsetLeft+cell.offsetWidth/2, gy=cell.offsetTop+cell.offsetHeight/2;
  const cw=cell.offsetWidth, ch=cell.offsetHeight;
  const fall=(grid.clientHeight - gy + 30).toFixed(0)+'px';
  const frag=document.createDocumentFragment();
  for(let i=0;i<n;i++){
    const s=shardPool.pop() || document.createElement('div');
    s.className='glass-shard';
    const sz=3+Math.random()*11;                       // 大小差很大（碎屑～大塊）
    s.style.left=(gx+(Math.random()-0.5)*cw*0.7)+'px';
    s.style.top =(gy+(Math.random()-0.5)*ch*0.5)+'px';
    s.style.width=sz.toFixed(1)+'px'; s.style.height=(sz*(0.5+Math.random()*0.9)).toFixed(1)+'px';
    s.style.setProperty('--dx',  ((Math.random()-0.5)*cw*1.5).toFixed(0)+'px');   // 往兩側噴開
    s.style.setProperty('--pop', (-(12+Math.random()*46)).toFixed(0)+'px');       // 先往上炸一下
    s.style.setProperty('--fall',fall);                                            // 再落到盤底
    s.style.setProperty('--rot', ((Math.random()-0.5)*1100|0)+'deg');
    s.style.animationDelay=(Math.random()*0.05).toFixed(2)+'s';
    frag.appendChild(s); shardLive++;
    /* ⚠ 回收＝**移出 DOM 再放回池子**：下一次 append 進來 animation 自己會重跑，
       不必清 class 或 reflow。 */
    setTimeout(()=>{ s.remove(); shardLive--; if(shardPool.length<SHARD_MAX) shardPool.push(s); },
               SHARD_MS+80);
  }
  grid.appendChild(frag);
}
/* 盤面收掉時把還在飛的碎片一起收（換盤／結算／退出）—— 不然它們會掛在
   已經被清空的 #grid 上等計時器到期（鐵律 10 的精神：不用的東西當場殺掉）。 */
function clearShards(){
  const grid=$('grid'); if(!grid) return;
  const list=grid.querySelectorAll('.glass-shard');
  for(const s of list){ s.remove(); if(shardPool.length<SHARD_MAX) shardPool.push(s); }
  shardLive=0;
}

/* ══⚠⚠ **這一發回多少血**（ver -740 即死防禦免傷 2%／ver -964 生命歸還吸血 5%）══
   「回多少」問 `partner.shotHealPct()` 一支（兩扇窗取大的、不相加，鐵律 7），
   「什麼時候回」由這一支負責 —— **實際射出去的每一發都算**（鐵律 8）。

   ⚠⚠⚠ **ver -965（Ray 改定）：放寬到雙槍破防與 overkill**
   > Ray：「放寬吧，強化諾的奶媽感」
   -740~-964 只掛在普攻那一支（那是即死防禦那扇窗當初的範圍）—— 於是開了 BR
   或進 overkill 的那幾秒，吸血窗**看起來像壞了**（明明在打、血一動都不動）。
   兩扇窗都是諾薇兒的，放寬之後她才真的是奶媽。

   ⚠ **聖徒化／惡夢化不會走到這裡**：那兩個模式在 `tap` 開頭就分流出去了
     （`saint.saintTap`／`nightmareTap`）—— 而且**絕對不可以**讓它們回血：
     那兩條血條是倒數槽／抽血槽，「回血」在那裡的語意是推向 OBE ／ 延長惡夢化。
   ⚠ 至少回 1 —— `playerMax` 小的場次乘完會被 `round` 抹成 0。 */
function shotHeal(){
  /* ⚠⚠ **聖徒化／惡夢化期間一律不回血**（ver -973，Ray 定案：「那就讓堅殼星的
     回血效果在聖徒化期間失效吧」）：那兩條血條是倒數槽，回血＝把自己推向 OBE
     （惡夢化則是延後熔斷）。
     原本的三種射擊分支進不來（`tap` 早就分流給 saint 了），所以以前不必守；
     但 -971 起**副武器反擊**也會叫它（「堅殼星」），而反擊在聖徒化期間打得出來。
     守在這一支＝日後任何新的呼叫點都自動吃到（鐵律 8）。 */
  if(state.saintMode || state.niMode) return;
  const gp = partner.shotHealPct();
  if(gp>0) healPlayer(Math.max(1, Math.round(state.playerMax*gp)));
}

/* ══⚠⚠⚠ 破防窗口的開火（ver -1329，Ray：「對著敵人立繪狂點就擊發」）══════════
   舊制是點盤面的格子、一格一發；新制**點敵人立繪**，可以點幾下由
   `state.dualShotsLeft` 管（發動當下算好＝剩餘格數 × `dualTapsPerCell`）。

   ⚠⚠ 這是 BR 開火的**唯一**那一支（鐵律 8）：手勢層（main.js）只負責把
     「這是一次點擊」交過來，傷害、音效、震動、回血窗、收窗都在這裡。
   ⚠ 擁有者是 combat 不是 weapon：傷害計算（`hitDamage`／`enemyDamage`／`shotHeal`）
     整族都住在 combat，搬去 weapon 會變成跨模組反向依賴（§2）。
   ⚠ 回傳 true ＝這一下真的打出去了（手勢層據此不要再往下判紅點）。 */
/* `weak`（12-22 BR 新規則）＝點中弱點：這一發 ×weak.mul，進子彈時間，打到那一刻才扣血。 */
export function dualShot(x, y, weak){
  if(!state.dualWield) return false;
  if(state.over||state.transitioning||state.cutinPlaying) return false;
  /* ⚠⚠ **敵人死了照樣打得下去**（ver -1336，Ray 指定）：BR 中途擊殺時窗口不收，
     剩下的額度繼續打 —— 那幾發由 `enemyDamage` 自己 1:1 進 overkill 點數
     （它的 else 分支），這裡不必也不該再判一次。 */
  if(state.dualShotsLeft<=0) return false;
  state.dualShotsLeft--;
  /* 受創語音在 BR 只給第一發與最後一發（ver -1969，Ray：「米夏如果是被 BR 打中，vo damage
     只播第一發跟最後一發」）。計數在收窗（`onDualClosed`）歸零。 */
  brShotN++;
  /* 閃避／格擋型的怪（索菈娜）BR 也會閃（ver -2828，Ray：「BR她也會閃」）：只是演出 —— BR 照舊打穿（parryOpen 排除 dualWield，同米夏），
     比例照普攻那條：有效率（1−parryBasic）演格擋、其餘演閃避；格擋播完之前不搶（enemyEvade 自己擋）。 */
  enemy.shootStance();   // 擊落型（聖徒尼莫）：玩家開火他也交叉開火（12-27 A.L.）
  if(enemy.hasEvade() && !enemy.hasHeavyGuard() && state.enemyHp>0) enemy.enemyEvade(Math.random() < (state.enemyParry||0) ? 'dodge' : 'parry');
  brVoiceOk = (brShotN===1 || state.dualShotsLeft<=0);
  weapon.pokeDual();          // 閒置逾時往後推（ver -1434）：還在打就不收窗
  /* ══⚠⚠ 拋彈殼與槍火：**與普攻同一份特效**（ver -1335）══ 普攻那一支（`tap`）是
     `enemy.ejectShell(cell)` ＋ `gunHitOnEnemy(cell)`，兩個都以「點到的那一格」為準；
     破防沒有格子可點，所以兩個都**以點擊處為準**：
     · **彈殼從點擊處飛出**（ver -1339，Ray 指定）—— `enemy.ejectShellAt(x,y)`。
       ⚠ -1335 曾經改成「從盤面隨便挑一格噴」（理由是「殼是從槍裡拋的」），
         **已被 Ray 推翻**：BR 的開火點就在敵人身上，殼要從那裡飛。
     · **槍火**打在點擊處（`muzzleAtPoint` 吃視窗座標，ver -1055 反擊用的那一支）。
     ⚠ 沒帶座標（日後若從別處呼叫）才退回盤面那一套，不要整個不畫。 */
  if(x!=null && y!=null){
    enemy.ejectShellAt(x, y);
    if(!state.brt) muzzleAtPoint(x, y);   // BRT：子彈在半路被擊落，打不到牠身上
    /* ══ BR 的火線：**從演出畫面兩側隨機高度射出**（ver -1622，Ray 指定）══
       破防沒有格子可點，所以起點不是「哪一格」而是畫面兩側（見 `fireTracerSide`）。 */
    { const t=$('top').getBoundingClientRect();
      enemy.fireTracerSide(x - t.left, y - t.top); }
  }else{
    const cell=state.cells[(Math.random()*state.cells.length)|0];
    if(cell){ enemy.ejectShell(cell); gunHitOnEnemy(cell); }
  }
  state.combo++; if(state.combo>state.maxCombo) state.maxCombo=state.combo;
  resetIntervalDeadline();
  /* 索菈娜「地弓星」（Lv1，ver -976）：破防彈雨的攻擊力 ×1.2。
     ⚠ 只有這一支在算（鐵律 7）—— BR 的傷害就這一處。 */
  const dmg=brShotDmg();
  SFX.gunshot(true);
  hap.shot();                          // 破防窗口：**每一發**都震（ver -398，Ray 指定）
  /* ══ BRT 相殺對射（12-22）══ 每一發都被擊落（不扣血，傷害記帳）；一個點都沒被奪、打完最後一發 ⇒ 子彈時間＋爆擊，整筆帳 × critMul 一次打進去。 */
  if(state.brt && state.enemyHp>0){
    const B=state.brt; B.bank+=weak ? dmg*(weak.mul||3) : dmg; if(weak) floatDmg('WEAK POINT','50%','26%',true); updateStatus();
    if(state.dualShotsLeft>0 || B.lost){ brtClash(x, y); if(state.dualShotsLeft<=0) weapon.endDual(); return true; }
    const t=$('top').getBoundingClientRect(), pt={ lx:(x!=null ? x-t.left : t.width/2), ly:(y!=null ? y-t.top : t.height*0.4) }, d=Math.round(B.bank*B.cfg.critMul);
    enemy.brtStop('freeze');
    bulletTime(()=>{
      weapon.brtClear(); brtWon=true; enemy.brtStop('cut');
      perfectCritFx(pt); enemyDamage(d, true, false, 'brt'); shotHeal(); updateStatus();
      if(state.enemyHp>0) enemy.playCritStagger();
      if(state.dualWield && state.dualShotsLeft<=0) weapon.endDual();
    });
    return true;
  }
  if(weak && state.enemyHp>0 && x!=null){
    const t=$('top').getBoundingClientRect(), pt={ lx:x-t.left, ly:y-t.top }, d=Math.round(dmg*(weak.mul||3));
    updateStatus();
    bulletTime(()=>{
      perfectCritFx(pt, 'WEAK POINT');
      if(coffin.veilActive()) coffin.veilTapBonus(3); else enemyDamage(d, true, false, 'dual');
      shotHeal(); updateStatus();
      if(state.enemyHp>0) enemy.playCritStagger();
      if(state.dualWield && state.dualShotsLeft<=0) weapon.endDual();
    });
    return true;
  }
  if(coffin.veilActive()) coffin.veilTapBonus(1);   // 12-06 Ray「上棺期間BR也是打在棺上 棺在BR結束前被打碎的話剩下的BR就可以打在敵身上」：一發＝點棺一下
  else enemyDamage(Math.round(dmg), false, false, 'dual');   // 破防窗口的射擊（ver -423：來源別）
  shotHeal();                          // 回血窗（ver -965：BR 的每一發也算）
  updateStatus();
  brFollow(x, y);                      // 尼莫「彈雨風暴」：跟一槍（ver -2336）
  /* ══ 額度打完就收窗（ver -1338）══ 另一條出路是計時器到期。
     兩條都走 `endDual` → `onDualClosed`，由那一支決定是「掃殘磚」還是
     「收掉這一段 overkill」—— **收尾只有一條路**（鐵律 8）。
     ⚠ -1337 曾經在這裡自己分歧（敵死時直接叫 `autoClearOverkill`），
       於是同一件事有兩個入口；現在一律交給 `onDualClosed`。 */
  if(state.dualShotsLeft<=0) weapon.endDual();
  return true;
}

/* ══⚠⚠⚠ 破防窗口收尾：殘磚一次性消除（ver -1330，Ray：「點完數量或時間到，
   下方的殘磚一次性消除，跑碎玻特效音效就好」）════════════════════════════════
   窗口期間盤面是不能點的（-1329），所以窗口結束時盤上一定還留著一批格子 ——
   這一支把它們**一次**敲掉：碎玻音 ＋ 逐格的碎片特效，然後照常走 `clearBoard()`。

   ⚠ 「跑碎玻特效音效就好」＝**只演出，不給傷害**：那一段的輸出已經由瞄準點結算過了，
     再依格給一次等於同一段打兩次。
   ⚠⚠ 清盤的記帳只有 `clearBoard()` 一份（鐵律 8）—— 用時、完美清盤、清盤聖能、
     獵手戰吼的連盤計數都在那裡，這裡不要手抄半套（-1329 之前的 BR 就是走它）。
   ⚠ 敵人已死（overkill）／戰鬥結束／聖徒化中**不掃**：那幾種情況盤面另有歸屬，
     掃掉會在敵人已清空時憑空推進一盤。
   ⚠ 音效只放**一次**（不是逐格）：九格各放一次會疊成一片白噪。 */
/* ══ 尼莫「彈幕支援」：機槍掃射把攻擊圈逐顆打掉（ver -2338，Ray：「直接用機槍掃射效果掃掉」）══
   由左往右掃：每顆圈挨三發（槍火＋火線＋彈殼＋重機槍聲）就爆掉；圈與圈之間補幾發空掃，讀起來是一整排掃過去。
   ⚠ 掃射期間圈凍住（`pauseThreats`，退出確認框那一對）—— 不然掃到一半先縮完的那顆照樣打到你。
   ⚠ 收尾走 `resetEnemyTimers`＋`scheduleAssault`（BR cut-in 撤下那一套）：一波裡還沒冒出來的那幾顆一起作廢。 */
function barrageSweep(){
  defense.pauseThreats();
  const pos=th=>{ const r=th.el.getBoundingClientRect(); return { x:r.left+r.width/2, y:r.top+r.height/2 }; };
  const ths=state.threats.filter(t=>t.el).map(t=>({ t, p:pos(t) })).sort((a,b)=>a.p.x-b.p.x);
  const top=$('top').getBoundingClientRect();
  const se=asset('se_weapon_heavygun'), g=sfxGain('se_weapon_heavygun');
  const shots=[];
  const sweepY=top.top+top.height*0.55;
  if(!ths.length){ for(let i=0;i<10;i++) shots.push({ x:top.left+top.width*(0.12+i*0.085), y:sweepY+(Math.random()*40-20) }); }
  let lastX=top.left+top.width*0.08;
  ths.forEach(({t,p})=>{
    for(let x=lastX+60; x<p.x-30; x+=70) shots.push({ x, y:p.y+(Math.random()*30-15) });   // 空掃補到下一顆
    for(let k=0;k<3;k++) shots.push({ x:p.x+(Math.random()*24-12), y:p.y+(Math.random()*24-12), pop:(k===2?t:null) });
    lastX=p.x;
  });
  const GAP=60;
  hap.burst(shots.length*GAP);
  shots.forEach((s,i)=>setTimeout(()=>{
    if(state.over) return;
    try{ SFX.play(se, g); }catch(_){}
    muzzleAtPoint(s.x, s.y);
    enemy.fireTracerAt(s.x, s.y, 'mg');
    enemy.ejectCounterShell(s.x, s.y, { sc:1, dir:1 });
    if(s.pop && s.pop.el){ const el=s.pop.el;
      el.style.transition='transform .18s ease-out, opacity .18s ease-out';
      el.style.transform=(el.style.transform||'')+' scale(1.6)'; el.style.opacity='0';
      setTimeout(()=>defense.removeThreat(s.pop), 180); }
  }, i*GAP));
  setTimeout(()=>{
    defense.resumeThreats();
    if(state.over) return;
    defense.resetEnemyTimers(); defense.scheduleAssault();
  }, shots.length*GAP+220);
}
/* 兩發子彈相撞：火星＋擊落音（四個音高輪播、不連續同一支）。沒給座標＝敵窗中段隨機一點（對手那一側的連射）。 */
let brtWon=false, brtClashAt=0, brtClashK=-1;
function brtClash(x, y){
  const top=$('top'), host=$('fxTop'), B=state.brt; if(!top || !host || !B) return;
  const t=top.getBoundingClientRect(), lx=x!=null ? x-t.left : t.width*(0.22+Math.random()*0.56), ly=y!=null ? y-t.top : t.height*(0.3+Math.random()*0.42);
  sparkSpray(host, lx, ly, 9, 0.8);
  const f=document.createElement('div'); f.className='brt-clash'; f.style.left=lx+'px'; f.style.top=ly+'px'; f.style.setProperty('--r', (Math.random()*180|0)+'deg'); host.appendChild(f); setTimeout(()=>f.remove(), 200);
  const now=performance.now(), L=B.cfg.clash||[]; if(!L.length || now-brtClashAt<B.cfg.clashGap) return;
  brtClashAt=now; let k=(Math.random()*L.length)|0; if(k===brtClashK) k=(k+1)%L.length; brtClashK=k; SFX.play(asset(L[k]), sfxGain(L[k]));
}
/* BR 點被奪走：對手的那一發打到玩家（受擊特效照牠 A 片的 clawFx） */
function brtSteal(cfg){
  if(state.over) return; const d=cfg.stealDmg;
  enemy.setActFx(cfg.stealFx || enemy.duelFx() || 'claw1'); floatDmg('-'+d, '50%', '40%', true); enemyAttack(d, 'assault', undefined, true);
}
/* BR 一發的傷害（唯一的計算點：玩家那一發與尼莫跟的那一發都問它，鐵律 7）。 */
function brShotDmg(){ return hitDamage()*DMG_DUAL_MULT*(1+prog.girlBonus(state.pickedPartner,'brDmgMul')); }
/* ══ 尼莫「彈雨風暴」（被動，ver -2336，Ray：「玩家在 br 期間每開一槍的 0.1~0.3 秒後尼莫也會跟著開一槍，
   等於 br 攻擊頻率翻倍」）══ 搭檔卡 `passive.key==='bulletStorm'`，延遲讀 `passive.delay`。
   ⚠ 跟的那一槍**不扣額度**、不推閒置計時、不收窗；槍火打在玩家那一槍旁邊一點。 */
function brFollow(x, y){
  const p=((GAME_CONFIG.partners||{})[state.pickedPartner]||{}).passive;
  if(!(p && p.key==='bulletStorm') || state.brt) return;
  const [a,b]=p.delay||[0.1,0.3];
  setTimeout(()=>{
    if(state.over) return;
    if(x!=null && y!=null){
      const fx=x+(Math.random()*40-20), fy=y+(Math.random()*40-20);
      muzzleAtPoint(fx, fy);
      const t=$('top').getBoundingClientRect(); enemy.fireTracerSide(fx - t.left, fy - t.top);
    }
    SFX.gunshot(true);
    enemyDamage(Math.round(brShotDmg()), false, false, 'dual');
    updateStatus();
  }, (a+Math.random()*(b-a))*1000);
}
let brShotN=0, brVoiceOk=false;   // BR 這一窗打到第幾發／這一發要不要出受創語音（見 dualShot）
function brSweepBoard(){
  if(state.over||state.saintMode||state.niMode||state.enemyHp<=0) return;
  const left=state.cells.filter(c=>!c.classList.contains('done'));
  if(!left.length) return;
  try{ SFX.play(asset('se_glasscrack'), sfxGain('se_glasscrack')); }catch(_){}
  left.forEach(c=>{
    c.classList.add('done'); c.classList.remove('next');
    enemy.shatterCell(c); glassShards(c);
  });
  /* 等碎片落完再收盤 —— `clearBoard` 會接著 `goNextBoard` 重建整盤，
     同一拍做完的話玻璃碎片會被新盤面直接蓋掉，等於沒演。 */
  setTimeout(()=>{ if(!state.over && state.enemyHp>0) clearBoard({ br:true }); }, BR_SWEEP_MS);   // br：這一盤是 BR 清的（ver -1829）
}
const BR_SWEEP_MS=260;

/* ============================================================================
 *  點擊判定
 * ========================================================================== */
/* 替玩家點「下一格」（戰犬圍獵，ver -2336）：走普攻那一支 `tap`（傷害／連擊／清盤只有那一份，鐵律 8）。 */
function autoTap(){
  if(state.over||state.transitioning||state.cutinPlaying||state.dualWield) return;
  const c=state.cells.find(x=>!x.classList.contains('done') && +x.dataset.num===state.expect);
  if(c) tap(state.expect, c, null);
}
function tap(num,cell,e){
  if(state.over||state.transitioning||state.cutinPlaying) return;   // 轉場/cut-in 期間不可點
  clockResume();                    // 盤面可點 → 碼表起算（冪等；overkill 時因 enemyHp<=0 不起算）
  SFX.unlock();                     // iOS：首次觸控解鎖音訊
  enemy.ejectShell(cell);           // 每次點擊都彈殼
  /* ══ 暴擊打穿劈落（ver -2012，Ray：「米夏被爆擊的時候也可以打穿防禦」）══
     暴擊的骰子**在這裡擲一次**，槍火（劈落刀光 or 正常槍火）與傷害（普攻那一支）都讀它 ——
     以前骰子在傷害分支裡才擲，而槍火在這一行就畫了，兩邊無從一致（鐵律 7）。
     ⚠ 只有「依序點中」那一發會真的用到它；點錯照舊被劈落（`pierce` 為 false）。 */
  const critRoll = Math.random();
  /* 完美清盤的收尾一擊（ver -3045）：'crit'＝PERFECT CRITICAL、'mb'＝這一盤收尾走 MB（不擲爆擊）、null＝一般。
     ⚠ 在槍火之前決定：慢動作子彈與打穿劈落都要先知道（同 critRoll 的理由，鐵律 7）。 */
  const pShot    = perfectShotKind(num);
  const critHit  = num===state.expect && (pShot==='crit' || critRoll < critRateAt(state.critCombo) || state.charmRevenge);   // 掛飾 C09：受擊後下一發必爆
  rollShotParry();                  // 劈落的骰子也在這裡擲一次（ver -2043，見 parryNow）
  /* ══ 閃避／格擋型的敵人（ver -2810，Ray 索菈娜：「攻擊有效（扣血）率為 30%，有效時就放格擋動畫，
     格擋動畫要播完，期間不觸發其他動畫且攻擊有效」）══ 有效率＝1−卡上 parryBasic（擋下＝閃掉）。
     · 擋下（沒扣血）→ 閃避動畫；有效 → 格擋動畫；點錯 → 閃避。
     · 格擋播放中：這一發強制有效（不擲擋），也不演別的動畫。 */
  if(enemy.hasEvade()){
    if(enemy.parryPlaying()) shotParry=false;
    else if(state.enemyHp>0 && !state.saintMode && !state.niMode && !state.dualWield)
      enemy.enemyEvade((num===state.expect && (critHit || !parryNow())) ? 'parry' : 'dodge');
  }
  const hitPt = gunHitOnEnemy(cell, critHit, pShot==='crit' ? btCfg().ms : 0);     // 槍擊特效映射到敵人對應位置（PERFECT CRITICAL：子彈飛滿整段子彈時間）

  // 聖徒化：依序點擊 16 格、受擊推進倒數槽（combat 於期間讓出主迴圈，交由 saint 驅動盤面游標）。
  if(state.saintMode){ saint.saintTap(num, cell); updateStatus(); return; }
  /* 惡夢化（ver -671）：與聖徒化同一個位置分流 —— 兩者不可能同時成立。 */
  if(state.niMode){ saint.nightmareTap(num, cell); updateStatus(); return; }

  // 雙槍破防（獎勵射擊窗口）：ver -1329 起盤面**不可操作**，開火改點敵人立繪（見 dualShot）。
  /* ══⚠⚠⚠ **ver -1329：破防窗口期間盤面不可操作**（Ray：「下方盤面保持玻璃化
     但不可操作」）══ 玻璃化（`.dualwield` 那整套裂紋底圖）照舊，但點它沒有反應
     —— 開火改成**對著敵人立繪狂點**（`dualShot()`，由 main.js 的手勢層叫）。
     ⚠ 擋在這裡是**唯一**那一處（鐵律 8）：CSS 的 `pointer-events` 只是不要讓它
       看起來可以按，真正的判定在這一行。 */
  if(state.dualWield) return;
  /* 墓穴突襲（12-07）：16 宮格交給 cryptrush 判，點錯只記帳、不出手（期間沒有 ADM） */
  if(state.cryptRush){ crypt.tap(num, cell); updateStatus(); return; }

  // Overkill（敵 HP 已歸零的追加輸出窗口）：不用管數字順序，點到未消格就算命中。
  //   結束只有兩條路：全清（clearBoard→finish）或 3 秒逾時（autoClearOverkill）；
  //   不再有「按錯結束」——已消格再點一律忽略。傷害/暴擊/聖能與正常命中同規格。
  //   ⚠ 照順序獎勵：免順序是底線，但仍照數字接下去點 → 該擊 ×OVERKILL_ORDER_MULT。
  //     敵已死時傷害 1:1 進 overkill 點數（見 enemyDamage 的 else 分支）→ 加傷即加點數。
  //     順序斷掉不罰（仍算命中，只是 1 倍），之後接回順序即可再拿獎勵。
  if(state.enemyHp<=0){
    if(cell.classList.contains('done')) return;
    /* ⚠ 打到了就把逾時往後推（ver -1434 的閒置逾時）——**停手兩秒才收**。 */
    armOverkillLimit();
    SFX.gunshot(false);
    const inOrder = (num===state.expect);
    cell.classList.add('done'); cell.classList.remove('next'); enemy.shatterCell(cell); glassShards(cell);   // overkill：玻璃碎片落下（ver -805）
    state.combo++; if(state.combo>state.maxCombo) state.maxCombo=state.combo;
    state.correctTaps++;
    partner.armMissGuard();              // 「點擊正確就重置」（引路星，ver -1014）
    tapEaseDelay(); addEnergy(state.brRule ? state.brRule.tap : ENERGY_PER_HIT);
    let okDmg=hitDamage()+comboKeepDmg(); if(state.atkBuff) okDmg*=2;   // 連擊延續（ver -971）
    if(inOrder){
      okDmg*=OVERKILL_ORDER_MULT;
      // 游標往後推到「下一個還沒消的號碼」——玩家先跳點過的號碼不該卡住順序鏈，
      //   否則 expect 停在已消格上，後面再也接不回順序（獎勵永久斷掉）。
      advanceExpectPastCleared();
    }
    let okCrit=false;
    if(Math.random() < critRateAt(state.critCombo)){
      okCrit=true; okDmg*=(1 + critDmgAt(state.critCombo));
    }
    state.critCombo++;
    saint.onSaintTap();                  // 九階「源泉」：連續 3 發 → 微量延長聖徒化（ver -707）
    enemyDamage(Math.round(okDmg), okCrit, false, 'saint');
    shotHeal();                          // 回血窗（ver -965：overkill 的追打也算）
    if(state.cells.every(c=>c.classList.contains('done'))){ clearBoard(); return; }
    updateStatus();
    return;
  }

  if(num===state.expect){
    SFX.gunshot(false);            // 普通開槍：重「碰」
    cell.classList.add('done'); cell.classList.remove('next'); enemy.shatterCell(cell); glassShards(cell); { const _v=enemy.seedTap(); if(_v>0){ drainPlayer(_v); floatDmg('-'+_v,'14%','80%',false,'vinedmg'); } }   // 一般點掉也噴玻璃碎片（ver -808，Ray）；寄生中每點一格花藤長一些（12-15）
    state.combo++; if(state.combo>state.maxCombo) state.maxCombo=state.combo;
    state.correctTaps++;                 // 命中率分子（依序正確點擊）
    partner.armMissGuard();              // 「點擊正確就重置」（引路星，ver -1014）
    tapEaseDelay(); addEnergy(state.brRule ? state.brRule.tap : ENERGY_PER_HIT);
    let dmg=hitDamage()+comboKeepDmg(); if(state.atkBuff||state.lowHpBuff) dmg*=2;   // 計時型（Counter）或低血量（高裝藥彈）皆加倍，不疊乘；連擊延續見 comboKeepDmg（ver -971）
    // 暴擊（普攻）：此分支必為普攻（雙槍破防走上面獨立分支，本輪 saintMode 亦 return），暴擊率/加傷隨 critCombo 成長。
    //   本擊先以「現值」擲骰再 +1（首擊＝base 暴擊率）；命中則跳紅字「暴擊」（交由 enemyDamage 的 isCrit 呈現）。
    let crit=false;
    const cc=state.critCombo;
    if(state.expect===state.N) dmg*=charmLastHitMul();   // 掛飾 C01／C02／C13：這一盤的最後一擊（ver -2505）
    const rev=state.charmRevenge; state.charmRevenge=false;   // 掛飾 C09：用掉
    if(pShot==='crit'){ crit=true; dmg*=(PC().mul||2); }   // PERFECT CRITICAL（ver -3045）：取代一般爆擊倍率；演出與扣血在子彈時間結束那一刻（下面）
    else if(pShot!=='mb' && (critRoll < critRateAt(cc) || rev)){   // 骰子是 tap 開頭那一顆（ver -2012：槍火要先知道會不會打穿劈落）；MB 那一盤的收尾不擲
      crit=true; dmg*=(1 + critDmgAt(cc) + (rev ? charmSum('revengeCritDmg') : 0));
    }
    state.critCombo++;
    const land = ()=>{
      if(coffin.veilActive()) coffin.veilTapBonus(3);   // 12-06 Ray「點一數字等於點棺3次」：上棺在 ⇒ 這一發不打敵人（敵無敵），改算點棺 3 下
      else {
      enemyDamage(Math.round(dmg),crit,false,'basic');   // 點擊直接扣敵血（crit=true → 敵區跳紅字「暴擊」）
      { const ex=charmSum('extraShotDmg'); if(ex) charmShot(hitDamage()*ex); }   // 掛飾 C03：每次點擊追加一發
      if(crit){ const er=charmSum('critEchoRate'); if(er && Math.random()<er) charmShot(hitDamage()*charmSum('critEchoDmg')); }   // 掛飾 C10
      }
      shotHeal();                          // 回血窗（即死防禦免傷／生命歸還吸血，ver -965 三種射擊都算）
      state.expect++;
      tutorial.onBoardProgress(state.expect-1);   // 教學：第四回合清滿 N 格 → 劇情殺（非教學 no-op）
      advanceExpectPastCleared();   // 被抽掉的號碼（心魘，ver -2763）要跳過，不然游標停在不存在的格子上
      if(state.expect>state.N) clearBoard(); else markNext();
      updateStatus();
    };
    /* PERFECT CRITICAL（ver -3048，Ray：「開槍那一瞬間有子彈時間那種時間變慢的效果」）：
       開槍那一刻進子彈時間，子彈慢慢飛過去；打到那一刻時間恢復，同時扣血＋放大的槍火與火星飛濺＋字（-3051 起不用 critfx）。期間不能點下一格。 */
    if(pShot==='crit') bulletTime(()=>{ perfectCritFx(hitPt); brCritClean=true; land(); brCritClean=false; if(state.enemyHp>0) enemy.playCritStagger(); });   // 被清盤爆擊打中（沒死）播踉蹌（ver -3175，Ray：「被清盤爆擊也要踉蹌」；卡在 ENEMY_DOWN 的 critStagger）
    else land();
  }else{
    // （overkill 免順序已在上方分支攔截；此處必為敵存活時的按錯）
    /* ══⚠⚠⚠ **容錯：點錯一次不算**（諾薇兒 Lv2「引路星」，ver -1014）══
       擋在這個 `else` 的**第一行** —— 底下每一件事（破完美清盤、記命中率分母、
       斷連擊、受擊、共鬥縮窗、計時挑戰加秒）都是「這一次點錯」的後果，
       而這一顆星說的正是「這一次不算」。
       ⚠ **評價也不算**（Ray：「留著，她就是衝評價女神，這是最開始我給她的定位」）——
         所以 `wrongTaps` 那一行也在下面，一起跳過。
       ⚠ **連擊不斷**：她整套的價值就在 combo 疊傷；斷了的話「不算」只在計分上
         成立，手感上還是被打斷一次。
       ⚠ 上膛與否的擁有者是 partner（鐵律 9），這裡只問一句（鐵律 8）。
       ⚠⚠ ver -1015 起這一句同時負責**失誤語音**與**被擋下的那一聲**：
         「只要點錯就出」的語音必須在容錯那條 return **之前**播，所以三件事
         收在 `partner.onMissTap()` 一支裡（分開寫必然漏掉被吃掉的那一次）。 */
    if(partner.onMissTap()){
      cell.classList.add('wrong'); setTimeout(()=>cell.classList.remove('wrong'),200);
      updateStatus();
      return;
    }
    // 按錯：紅字期間按錯 → 重擊且紅字消失；否則普通按錯
    state.boardClean=false;
    state.wrongTaps++;                    // 命中率分母（按錯格）
    cell.classList.add('wrong'); setTimeout(()=>cell.classList.remove('wrong'),300);
    state.combo=0; state.counterStreak=0;  // 斷 combo＝赤爪星的連續反擊中斷（ver -2007）
    /* 共鬥（ver -803）：點錯不受擊（enemyAttack 的 coopMode 分支不扣血），但**縮短
       無敵窗** —— 亂點會提早結束，點得準才維持滿窗口（Ray：技術仍有意義）。 */
    if(state.coopMode){
      const _c=(GAME_CONFIG.partners&&GAME_CONFIG.partners[state.pickedPartner])||{};
      saint.coopShorten((_c.coop&&_c.coop.wrongShortenSec)||1.5);
      /* ver -1015（Ray）：「點錯會射『一支』飛刀，所以攻擊力只有 1/3，
         但**失誤秒數扣全**」—— 上面那一行照扣，這一刀是她順手替你補的一下。 */
      weapon.coopMissKnife();
    }
    /* ══ 計時挑戰（ver -396（-893 前用詞））：唯一的懲罰是**時間**══
       按錯 → 碼表直接加秒數（`runElapsedMs` 是碼表的累計，加在那裡就等於「多花了那麼久」），
       並播那一場自己的失手音。⚠ 不走 `enemyAttack` —— 那條路上有扣血、受擊特效、
       致死判定，而這一場的靶子根本不會攻擊。 */
    /* ══ 沒有 M（點錯）動作的敵人：點錯不出手，改成延時倒數提前（ver -2523，Ray：
       「沒有 m 動作的敵人點錯一次敵人 -0.5 秒 delay」）══ 秒數在 `tuning.missDelaySec`（鐵律 1）。
       ⚠ 不清攻擊圈、不扣血，也不重設延時倒數（那會把提前的 0.5 秒洗掉）—— 所以這一支自己 return。
       ⚠ 打靶（timeAttack）照舊走下面那一套：那是加碼表秒數，不是延時。 */
    if(!state.timeAttack && !state.tutorialActive && !enemy.hasMissClip() && state.intervalDeadline){
      SFX.wrong();
      state.intervalDeadline -= Math.round(((GAME_CONFIG.tuning||{}).missDelaySec ?? 0.5)*1000);
      floatDmg('-'+((GAME_CONFIG.tuning||{}).missDelaySec ?? 0.5)+'s', '50%', '46%', true);
      { const _v=enemy.seedSurge(); if(_v>0){ drainPlayer(_v); screenShake(); floatDmg('-'+_v,'14%','80%',false,'vinedmg'); } }   // 沒有 M 動作的怪：寄生中點錯一樣跳兩格＋扣血（12-15 A.L.「adm都會」）
      updateStatus(); tutorial.onMistake('wrong');
      return;
    }
    if(state.timeAttack){
      const pen = state.timeAttack.wrongPenaltySec;
      if(pen>0) state.runElapsedMs += Math.round(pen*1000);
      const se = state.timeAttack.se;
      if(se && asset(se)) SFX.play(asset(se), sfxGain(se)); else SFX.wrong();
      /* 罰了多少秒要**看得見**，不然玩家只覺得「時間怎麼變慢了」。 */
      floatDmg('+'+pen+'s', '50%', '46%', true);
      if(state.threats.length) defense.clearThreat();
    }else if(state.threats.some(t=>t.orb) && ((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).orbAssault){
      SFX.wrong(); defense.fireOrbs(1);   // 光點亮著時點錯：不清圈、不演 M，最早那一顆直接射（12-03 Ray：「光球出來以後如果 m 的話就直接發射一顆」）
    }else if(state.threats.length && !((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).keepRingsOnMiss){
      defense.clearThreat();          // 攻擊點消失，不能再補救
      SFX.wrong();                    // 點錯音當下就響（12-03：M 可能排在 A 後面，扣血與受擊要等它打到；不等的回饋只剩伙伴叫聲不夠）
      enemyAttack(tutAtkDmg(wrongDamage(DMG_HEAVY)), 'wrong');
    }else if(state.threats.length){
      /* 卡上 keepRingsOnMiss（ver -2455，樹寄生石龍；Ray：「點錯、延時不重置攻擊圈」）：圈留著照常縮，這一下只算一般點錯 */
      SFX.wrong();                    // 同上：點錯音當下就響（12-03）
      enemyAttack(tutAtkDmg(wrongDamage(DMG_WRONG)), 'wrong');
    }else{
      SFX.wrong();
      enemyAttack(tutAtkDmg(wrongDamage(DMG_WRONG)), 'wrong');
    }
    /* 12-03 Ray 過的第 4 條：點錯不重置 D 倒數 —— D 罰的是「不顧數字」，點錯不算點對數字（以前任何一下都重置，亂點就能拖 D）。
       計時還沒在跑才立起來（同 easeIntervalDeadline 的第一下）。 */
    if(!state.intervalDeadline) resetIntervalDeadline();
    updateStatus();
    tutorial.onMistake('wrong');      // 教學中按錯 → 監察官插話（懲罰已落地才暫停；非教學為 no-op）
  }
}

/* 攻擊加倍視覺（#grid buffed class）由兩個來源共用：計時型 atkBuff（Counter 2 秒）與
 * 狀態型 lowHpBuff（高裝藥彈）。移除 class 前都要確認另一來源不在效。 */
function clearAtkBuff(){
  state.atkBuff=false; clearTimeout(state.atkBuffTimer);
  if(!state.lowHpBuff) $('grid').classList.remove('buffed');
}
function triggerAtkBuff(sec){
  /* 九階強化「交界點」：反擊後的增益延長（ver -707）。加在這唯一的發動點。 */
  sec = (sec||ATK_BUFF_SECONDS) + prog.bonus('buffSec');
  state.atkBuff=true;
  $('grid').classList.add('buffed');
  clearTimeout(state.atkBuffTimer);
  state.atkBuffTimer=setTimeout(()=>{
    state.atkBuff=false;
    if(!state.lowHpBuff) $('grid').classList.remove('buffed');
    updateStatus();
  }, sec*1000);
  updateStatus();
}
/* 低血量普攻加倍（馬季諾「高裝藥彈」）開/關管道：partner.checkLowHpBuff 經注入呼叫。
 * lowHpBuff 為 combat 擁有（3.8）；狀態型、無計時器，跨盤跨怪（clearAtkBuff 不碰它）。 */
function setLowHpBuff(on){
  state.lowHpBuff=!!on;
  if(on) $('grid').classList.add('buffed');
  else if(!state.atkBuff) $('grid').classList.remove('buffed');
  /* 明晰之夢的金光淹漲（見下）：buff 收掉的那一刻＝技能結束＝到頂爆散。
     馬季諾的 lowHpBuff 沒開過金光（lucidFlood 只有安雅那條在叫），這裡冪等。 */
  if(!on) clearLucidFlood(true);
}

/* ══ 明晰之夢的時限視覺＝盤面**兩側**的金光柱（ver -748，Ray 定案：
   「不要全盤面，讓盤面兩側同步升起金光，到頂結束」「一樣爆散」；
   -746 的整面淹起與三層夾心都撤了——蓋在格子上的光會被 #grid.alert 的
   filter 攪局，兩側的光柱不壓盤面（Ray：「被動技能計時器不可壓到盤面」），
   問題整個消失）══
   `.lucid-flood` 是掛在 #gridWrap、對齊 #grid 矩形的隱形量尺（高度＝進度，
   rAF 線性推滿 sec 秒），::before/::after 是盤外左右兩道光柱（style.css）。
   到頂的同一刻 fireBuff 的計時器把 buff 收掉，setLowHpBuff(false) 叫
   clearLucidFlood(true) 演爆散。掛 wrap 不掛 #grid：buildGrid 換盤會把
   #grid 子節點整批洗掉。 */
let lucidFloodEl=null, lucidFloodRaf=null;
function lucidFlood(sec){
  clearLucidFlood(false);
  if(!settings.fxOn('pass')) return;   // 玩家關掉被動技計時器（ver -748）
  const wrap=$('gridWrap'), grid=$('grid');
  if(!wrap || !grid || !(sec>0)) return;
  const wr=wrap.getBoundingClientRect(), gr=grid.getBoundingClientRect();
  if(!gr.height) return;               // 盤面沒顯示就不擺（量到 0 的通病，§6.5.4）
  const el=document.createElement('div');
  el.className='lucid-flood';
  el.style.left=(gr.left-wr.left)+'px';
  el.style.width=gr.width+'px';
  el.style.bottom=(wr.bottom-gr.bottom)+'px';
  el.style.height='0px';
  wrap.appendChild(el);
  lucidFloodEl=el;
  const t0=performance.now(), H=gr.height;
  const step=(now)=>{
    if(lucidFloodEl!==el) return;                       // 已被收掉
    const pct=Math.min(1, (now-t0)/(sec*1000));
    el.style.height=(pct*H)+'px';
    if(pct<1) lucidFloodRaf=requestAnimationFrame(step);
    /* 到頂自己爆散（ver -749）：它現在服務多個被動（明晰之夢／諾薇兒的免傷窗），
       不是每一個都有 setLowHpBuff(false) 那種收尾鉤 —— 終點由量尺自己認。
       clearLucidFlood 冪等，與 lucid 那端的鉤同刻叫到也不會演兩次。 */
    else clearLucidFlood(true);
  };
  lucidFloodRaf=requestAnimationFrame(step);
}
function clearLucidFlood(burst){
  const el=lucidFloodEl; lucidFloodEl=null;
  if(lucidFloodRaf){ cancelAnimationFrame(lucidFloodRaf); lucidFloodRaf=null; }
  if(!el) return;
  if(burst){
    el.classList.add('burst');
    setTimeout(()=>{ try{ el.remove(); }catch(_){} }, 650);
  } else { try{ el.remove(); }catch(_){} }
}

/* `opts.br`（ver -1829，Ray：「BR 清盤也不給 BR 計量獎勵，BR 清盤不能算在索的被動技計數中」）：
   這一盤是 BR 收窗掃掉的（`brSweepBoard`）—— 那一刻 `dualWield` 已經關了，只有呼叫端知道。 */
function clearBoard(opts){
  if(state.farPhase && !state.farBeaming){ state.farBeaming=true; enemy.farEscape(); }   // 遠影期間清完一盤（沒點錯才到得了這裡）＝防禦成功：往左飛走（12-03）
  const brClear = !!(opts && opts.br);
  const wasAlive = state.enemyHp>0;   // overkill 那一盤不算進五連完美清盤（ver -3045）
  SFX.clear();                      // 清盤：神聖鈴響
  enemy.clearFeathers();            // 羽蛇封窗的羽毛：清盤吹走（ver -2792）
  enemy.suckBoardClear();           // 對射循環：清盤＝收手。抓住型（吸血／連砍）清盤不鬆手，要點演出窗打掉（2027-01-01）
  if(!brtWon) enemy.clearGuard(); brtWon=false;   // BRT 收尾爆擊那一盤不硬接（牠剛被打穿）
                                    // 清盤放一次硬接（12-22 尼莫）
  enemy.seedCleared();              // 寄生種子（12-15）：清盤＝花全開
  enemy.gasClear();                 // 毒氣（骨蕨懸刺者 A，12-14）：清盤＝毒霧左右散＋張嘴吼叫
  enemy.bwBoardClear();           // 樹皮巢蜂：清盤＝窗上的小蜂飛走（12-13 Ray）
  enemy.larvaeBoardClear();        // 囊冠飛魘：清盤＝幼體逃走、擦掉數字盤血跡（12-13 Ray「血跡要清盤才會清掉」）
  if(!state.saintMode && !state.niMode) coffin.veilBreakNow();   // 12-08 Ray「上棺落下 清盤時會直接破碎」：清盤**那一刻**就碎（-3345 掛在 buildGrid＝RELOADING 900ms／MB cut-in 之後，這段空檔裡時限條照走、發光破棺照樣扣血）
  /* 六角護罩（ver -2120～-2122）：清盤那一刻護罩碎掉，把**這一盤擋下的傷害（`shieldBank`）全部**打進去
     （Ray -2122：「25% 拿掉，清盤就給全傷」；卡上 `shieldClearPct` 可以打折，沒寫＝1）。
     ⚠ 先放下護罩再結算 —— 那一下要真的打進血條、而且擊殺照常走下面的 enemyHp<=0。 */
  if(state.enemyHexShield && !state.shieldDown){
    state.shieldDown=true;
    const bank=state.shieldBank|0; state.shieldBank=0;
    try{ enemy.breakHexShield(); }catch(_){}
    const hit=Math.round(bank*(state.enemyShieldClearPct||1));
    if(hit>0) enemyDamage(hit, false, false, 'shield');
  }
  clearAtkBuff();                   // 攻擊加倍 buff 不跨盤
  const elapsed=(Date.now()-state.boardStartTime)/1000;
  recordBoardTime(elapsed);
  /* 掛飾 C12 銀色秒針（ver -2505）：清盤時間 ≤ 基準（格數 × 0.8 秒）＝疊一層，慢一盤就歸零 */
  if(charmHas('streakDmg')) state.charmStreak = elapsed <= state.N*charmTune('fastSecPerCell',0.8)
    ? Math.min(charmTune('streakMax',5), (state.charmStreak|0)+1) : 0;
  // 清盤 bonus 聖能：僅在本盤全程無出錯、未受擊時給予（依清盤速度）
  if(state.boardClean){
    /* 完美清盤 +1（ver -659，Ray：「完美清盤一次 −1 秒」）。
       ⚠ 條件就是既有的 `boardClean`，不另訂一套（鐵律 7）—— 給聖能與給折秒
         是**同一件事**的兩個獎勵。折算的秒數在 `config.rating.penalty.perfectBoard`。 */
    state.perfectBoards++;
    /* ══⚠⚠⚠ **共鬥期間不給清盤的破防值獎勵**（ver -1007，Ray：「共鬥期間沒有
       清盤破防值獎勵」）══ -1005 起破防計量表**就是**共鬥的碼表，所以這一筆
       （一盤十幾點）等於一次白送好幾秒 —— 那是「清一盤就再送你一段共鬥」。
       ⚠ **折秒照給**（`perfectBoards++` 在上面）：那是評價的事，與破防值無關
         —— 兩個獎勵條件同一個（`boardClean`），但份量各自決定。
       ⚠ 擋在這裡不是擋在 `addEnergy`：那一支管的是「回充打幾折」（`energyBackMul`），
         這一條是「這一筆根本不給」，兩件事分開才看得懂。 */
    if(!state.coopMode && !brClear){   // BR 清的盤不給破防值獎勵（ver -1829）
      const ideal=state.N*0.45;
      const speed=Math.max(0.4, Math.min(1.6, ideal/Math.max(elapsed,0.1)));
      const gain=state.brRule ? state.brRule.clean+(brCritClean ? state.brRule.cleanCrit : 0) : Math.round(state.N*1.8*speed);
      addEnergy(gain);
      floatDmg(fmt(L.battle.perfectClear,{n:gain}),'50%','30%',false);
    }
  }
  /* 索菈娜「獵手的直覺」被動（ver -803）：連續 N 輪完美清盤 → 破防值加速窗。
     ⚠ 帶這一盤的 `boardClean`（完美與否）：完美累加、破功歸零（partner 判是不是她）。 */
  partner.onBoardCleared(state.boardClean, brClear);
  /* ══⚠⚠ **反擊教學那一盤清完 → 下一盤「打一發就滿 BR」**（ver -938，Ray）══
     ⚠ 時機問 `tutorial.brPrimeDue()`（它知道反擊教學是在第幾盤做完的），
       **不要**寫死盤號 —— 舊版是 `boardIndex===1`，等於假設反擊教學一定發生在
       第二盤；玩家一路不防禦時那個假設就破了（見 tutorial.energyCapActive）。
     ⚠ 補到 `100 − energyPerHit` 是**算出來的**不是抄一個常數（鐵律 7）：
       「打一發就滿」是規則，數字跟著 `energyPerHit` 走。舊值 90 是「五發才滿」。 */
  if(tutorial.brPrimeDue()){
    state.energy = Math.max(state.energy, 100 - ENERGY_PER_HIT);
    updateEnergyClasp();
  }
  /* ══⚠⚠⚠ **正在換型態的那 2.5 秒不算「敵死」**（ver -1486，Ray：「第四型態的
     空中戰怎麼不見了？」）══ 這是第二條會吃掉它的路：擊殺落在**最後一格**時，
     `enemyDamage` 那一邊已經被 `maybeMorph` 接走了，但 `tap()` 會接著清盤 ⇒
     這一行看到血是 0 就直接收場。
     ⚠ 空窗結束時 `maybeMorph` 的收尾自己會 `loadBoard(0)` 給新型態一副新盤，
       所以這裡**什麼都不做**就對了。 */
  const after = ()=>{
    if(morphSwapping) return;
    if(state.enemyHp<=0){ if(ovkRefill()) return; finishEnemyOrAdvance(); return; }   // 敵死 → 轉下一敵 or（最後一敵）結算
    defense.resetEnemyTimers();   // 清盤瞬間即重置敵大絕與延遲懲罰（間隔懲罰由 loadBoard 重置）
    goNextBoard();
  };
  if(perfectBoardCleared(brClear, wasAlive, after)) return;   // 五連完美清盤 → MB cut-in 播完才往下（ver -3045）
  after();
}
/* ══ 完美清盤的收尾一擊（ver -3045，Ray 11-26；數字在 config.tuning.perfectCrit，全是暫定值）══
   E＝PERFECT CRITICAL、D＝五連完美清盤 MB。計數的擁有者是這裡（`state.perfStreak`／`perfRunDmg`，鐵律 9）：
     · 插：完美清盤 +1（perfectBoardCleared）　· 拔：不完美的一盤／觸發 MB／換局（startGame）／**換怪（onEnemySet）**
     · ver -3097（Ray：「mb bounus改成不跨場計算」）：單位改成「場」—— 換怪歸零、不再走 sessionCarry 帶過場。 */
const PC = () => (GAME_CONFIG.tuning||{}).perfectCrit || {};
let pcTest = null;   // 管理人測試：null／'crit'（必爆）／'mb'（下一盤完美就 MB）
export function perfectTestCycle(){
  pcTest = pcTest===null ? 'crit' : pcTest==='crit' ? 'mb' : pcTest==='mb' ? 'all' : null;   // 'all'＝每一發點對的普攻都走 PERFECT CRITICAL（只限測試）
  if(pcTest==='mb') state.perfStreak=Math.max(state.perfStreak|0, (PC().mbStreak||5)-1);
  return pcTest;
}
export function perfectTestMode(){ return pcTest; }
function perfectShotKind(num){
  if(pcTest==='all' && num===state.expect && state.enemyHp>0 && !state.saintMode && !state.niMode && !state.dualWield) return 'crit';   // 管理人測試：每發都爆
  if(!(num===state.expect && state.expect===state.N && state.boardClean && state.enemyHp>0)) return null;
  if(state.saintMode || state.niMode || state.dualWield || state.tutorialActive) return null;
  const C=PC(); if(!C.mbStreak && !C.time) return null;
  if(C.mbStreak && (state.perfStreak|0)+1 >= C.mbStreak) return 'mb';
  const ch = perfectChance((Date.now()-state.boardStartTime)/1000) + charmSum('critPerfect');
  return (pcTest==='crit' || Math.random() < ch) ? 'crit' : null;
}
/* 完美清盤爆擊的機率（ver -3166，參數 config.tuning.perfectCrit.time）：用時 ≤ 必中秒數＝100%，之後由 hi 平滑降到 lo。 */
export function perfectChance(sec){ const T=(PC().time)||{}, sure=(state.N||9)*((state.brRule && state.brRule.critPerCell)||T.perCell||2/9); if(sec<=sure) return 1;
  const x=Math.min(1, (sec-sure)/(sure*(T.win||1))), sm=x*x*(3-2*x), hi=T.hi!=null?T.hi:0.5, lo=T.lo!=null?T.lo:0.2; return lo+(hi-lo)*(1-sm); }
function perfectSe(){ const k=PC().se; if(k){ const src=asset(k); if(src){ try{ SFX.play(src, sfxGain(k)); }catch(_){} } } }
/* 搭檔讚聲（ver -3055）：搭檔卡 `cheerVoice`（陣列＝洗牌輪播 SFX.pickShuffle，12-04 起不照固定順序、一輪不重複）；沒有搭檔或卡上沒寫就不出聲。 */
function perfectCheer(){
  const pc=((GAME_CONFIG.partners||{})[state.pickedPartner])||{}; if(!pc.cheerVoice || state.noPartner) return;
  const k=SFX.pickShuffle(pc.cheerVoice); if(!k) return; const src=asset(k); if(src){ try{ SFX.playVoice(src, sfxGain(k)); }catch(_){} }
}
let critCue=null;
function perfectCritFx(pt, label){
  if(!label) perfectCheer();   // BR 弱點（有帶字）不放讚聲：一窗最多四次
  { const k=PC().hitSe; if(k){ const src=asset(k); if(src){ try{ if(critCue) critCue.stop(180); critCue=SFX.playCue(src, sfxGain(k)); }catch(_){} } } }   // 擊中音（3 秒長尾）：連發時先把上一聲的尾音淡掉，不疊成一團（01-02）
  if(pt){ const C=PC().hitBurst||{}, k=C.k||2.2;   // 原本的槍火放大＋火星飛濺（ver -3051，Ray：「gpt 的槍擊特效拿掉，換成大一點的原特效加上火星飛濺」）
    const host=$('fxTop'); muzzleBurst(host, pt.lx, pt.ly, k); sparkSpray(host, pt.lx, pt.ly, C.sparks||40, k*(C.sparkReach||1.6)); }
  floatDmg(label||'PERFECT CRITICAL','50%','26%',true);
}
/* ══ 子彈時間（ver -3048）══ 全場時間放慢的**唯一**入口（鐵律 8）；參數在 config.tuning.perfectCrit.bulletTime。
   · 遊戲邏輯（攻擊圈、延時懲罰、碼表）：走既有的 cutinFreeze／clockPause 凍住 —— 倍率 0.18 × 0.7 秒的進度不到 0.13 秒，
     凍住與放慢在手感上分不出來，而凍住不必改每一個系統的計時。
   · 畫面：#app 底下所有 CSS／WAAPI 動畫與影片 playbackRate × rate；敵人待機影格走 enemy.setIdleRate。
   · 視覺提示：#app.bullet-time（拉近、暗角、去飽和偏冷），槍聲＋低沉的放慢音、BGM 壓低。
   · 結束那一刻全部還原，再叫 done（扣血與命中特效）。期間 state.cutinPlaying＝不能點。 */
function btCfg(){ return PC().bulletTime || {}; }
let btLive=false;
let brCritClean=false;   // 這一次清盤是不是清盤爆擊收的尾（BR 新規則 cleanCrit 用；land() 前後開關）
/* ══ 子彈時間的敵窗全片效果（ver -3071 定案，Ray：「critical hit 要全畫面都感知得到」「要在敵窗全畫面」→ 速度線＋拉近；
   拖影 -3071 拿掉（Ray：「不用拖影，因為只有空戰會動來動去」）══ 只在敵窗（#top）裡：
   ① 放射速度線：整片從四邊往中心收、慢慢流動；打到那一刻往外炸散。
   ② 拉近 1.08（CSS #top.btfx-zoom）；打到那一刻彈回＋screenShake。
   回傳 end()＝打到那一刻收。 */
function btFxStart(){
  const top=$('top'); if(!top) return ()=>{};
  const W=top.clientWidth, H=top.clientHeight;
  const box=document.createElement('div'); box.className='btfx';
  const cv=document.createElement('canvas'), dpr=Math.min(2, devicePixelRatio||1);
  cv.width=W*dpr; cv.height=H*dpr; box.appendChild(cv); const cx=cv.getContext('2d'); cx.scale(dpr,dpr);
  top.appendChild(box);
  top.classList.add('btfx-zoom');
  const R=Math.hypot(W,H)/2, LN=Array.from({length:90},()=>({ a:Math.random()*6.283, r0:0.42+Math.random()*0.35, len:0.18+Math.random()*0.35, w:0.6+Math.random()*2.2, sp:0.3+Math.random()*0.7 }));
  const t0=performance.now(); let hitAt=0, done=false;
  const tick=now=>{ if(done) return; const t=(now-t0)/1000, h=hitAt ? (now-hitAt)/220 : 0;
    if(h>=1){ done=true; box.remove(); return; }
    cx.clearRect(0,0,W,H); cx.strokeStyle='#fff'; cx.lineCap='round';
    for(const l of LN){ let r=(l.r0-((t*l.sp*0.25)%0.3))*R; if(hitAt) r+=h*R*0.9;
      cx.globalAlpha=hitAt ? 0.85*(1-h) : 0.85; cx.lineWidth=l.w;
      cx.beginPath(); cx.moveTo(W/2+Math.cos(l.a)*r, H/2+Math.sin(l.a)*r); cx.lineTo(W/2+Math.cos(l.a)*(r+l.len*R), H/2+Math.sin(l.a)*(r+l.len*R)); cx.stroke(); }
    requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  return ()=>{ hitAt=performance.now(); top.classList.remove('btfx-zoom'); screenShake(); };
}
function bulletTime(done){
  const C=btCfg(), ms=C.ms||700, rate=C.rate||0.18;
  if(btLive){ done(); return; }
  btLive=true;
  state.cutinPlaying=true;
  const frz=cutinFreeze({ bt:1 }); clockPause();
  const app=$('app');
  const anims=document.getAnimations().filter(a=>{ const t=a.effect && a.effect.target; return t && app.contains(t) && !(t.classList && t.classList.contains('tracer')); });
  const rates=anims.map(a=>a.playbackRate); anims.forEach(a=>{ try{ a.playbackRate=a.playbackRate*rate; }catch(_){} });
  const vids=[...app.querySelectorAll('video')]; const vr=vids.map(v=>v.playbackRate); vids.forEach(v=>{ try{ v.playbackRate=Math.max(0.0625, v.playbackRate*rate); }catch(_){} });
  enemy.setIdleRate(rate);
  app.style.setProperty('--bt-zoom', String(C.zoom||1.04));
  app.classList.add('bullet-time');   // 槍聲用 tap 那一發原本的（ver -3053，Ray：「槍聲用原本的」）
  const fxEnd=btFxStart();   // 敵窗全片效果（ver -3071：速度線＋拉近）
  if(C.se){ const src=asset(C.se); if(src){ try{ C.seMod ? SFX.playMod(src, sfxGain(C.se), C.seMod) : SFX.play(src, sfxGain(C.se)); }catch(_){} } }
  if(C.duckBgm!==false){ try{ SFX.duckBgm(120); }catch(_){} }
  setTimeout(()=>{
    anims.forEach((a,i)=>{ try{ a.playbackRate=rates[i]; }catch(_){} });
    vids.forEach((v,i)=>{ try{ v.playbackRate=vr[i]; }catch(_){} });
    enemy.setIdleRate(1);
    app.classList.remove('bullet-time');
    try{ fxEnd(); }catch(_){}
    if(C.duckBgm!==false){ try{ SFX.unduckBgm(300); }catch(_){} }
    cutinThaw(frz); clockResume();
    state.cutinPlaying=false; btLive=false;
    if(!state.over) done();
  }, ms);
}
/* 清盤那一刻記帳；連到第 mbStreak 盤 → 追加傷害＋MB cut-in，回傳 true（`after` 交給 cut-in 播完才叫）。 */
function perfectBoardCleared(brClear, wasAlive, after){
  if(!wasAlive || brClear || state.saintMode || state.niMode || state.tutorialActive) return false;
  if(!state.boardClean){ state.perfStreak=0; state.perfRunDmg=0; return false; }
  const C=PC();
  state.perfStreak=(state.perfStreak|0)+1;
  state.perfRunDmg=(state.perfRunDmg||0)+(state.boardDmg||0);
  if(!C.mbStreak || state.perfStreak < C.mbStreak) return false;
  const bonus=Math.round(state.perfRunDmg*(C.mbPct||0.2));
  state.perfStreak=0; state.perfRunDmg=0;
  perfectSe();
  if(bonus>0){ enemyDamage(bonus, true, true, 'perfmb'); floatDmg('MAXIMUM BURST '+bonus,'50%','28%',true); }
  /* MB 這一下不放搭檔讚聲（ver -3107，Ray：「有mb就不cheer」；取代 -3106 的「MB 演完才播」）。
     判定就在這裡 —— MB 唯一的觸發點；讚聲只剩 PERFECT CRITICAL 那一條在叫。 */
  saint.playBoardBurst(after);
  return true;
}
function recordBoardTime(sec){
  state.boardsCompleted++;
  state.boardTimes.push(sec);
}

/* ============================================================================
 *  打擊 / 傷害
 * ========================================================================== */
// 槍擊命中敵人：從點到的那一格射一條火線過去，**火花就炸在火線的落點**（ver -1627）
function gunHitOnEnemy(cell, pierce, slowMs){
  const fxTop=$('fxTop');
  const cr=cell.getBoundingClientRect();
  const top=$('top').getBoundingClientRect();
  /* ══⚠⚠⚠ **火線的落點與槍火是同一個點**（ver -1627，Ray：「火線落點要跟火花一致」）══
     ⚠⚠ **算一次，兩邊都用**（鐵律 7）：-1622~-1626 它們是兩份 ——
       槍火走「格子的相對位置**映射**到敵人身上」（relX/relY 那一套），
       火線走 `enemy.enemyImpact()`（鏡射＋抖動）。兩份各自合理，疊在畫面上就是
       「線打在這裡、火花在那裡」。
     ⚠⚠⚠ **統一成火線那一份，不是統一成映射那一份**：映射與起點同相位
       ⇒ 每一發都垂直向上（-1623 被退回的就是那個）。要「大角度又一致」，
       只能讓火花跟著火線走。
     ⚠ 原本的 relX/relY 映射到此退役 —— 它是 -1052 時代「槍火打在對應位置」的作法，
       而 Ray 現在要的是「子彈射過去、打在哪就炸在哪」。 */
  const sx0=cr.left+cr.width/2 - top.left;
  const sy0=cr.top +cr.height/2 - top.top;
  const imp=crypt.aim(top.width, top.height) || enemy.enemyImpact(sx0, top.width, top.height);   // 墓穴突襲：落點跟著片子裡的屍體走（12-07）
  if(pierce || !parryNow() || enemy.guarding()){ const gp=enemy.guardPoint(); if(gp){ imp.x=gp.x-top.left; imp.y=gp.y-top.top; } }   // 硬擋：這一發打在他架起來的槍上（12-22 尼莫）
  enemy.noteImpact(imp.x, imp.y);   // 群體敵人：血量達標時倒的是被這一發打到的那一個（ver -2043）
  /* 劈落（ver -1957，米夏）：子彈打到那一點被銀色刀光擋下 —— 槍火照噴（12-16 A.L.「防禦時的彈道跟槍火都沒了?」）、不冒煙。
     ⚠ 條件與 `enemyDamage` 擋普攻那一條同一組（`parryNow`，鐵律 7）。 */
  if(!pierce && parryNow()){
    enemy.fireTracer(enemy.tracerOrigin(sx0, top.width), sy0, imp.x, imp.y);
    if(!enemy.hasEvade()){ enemy.spawnParry(imp.x, imp.y); muzzleBurst(fxTop, imp.x, imp.y); } else if(enemy.guarding()) muzzleBurst(fxTop, imp.x, imp.y);   // 閃避型（索菈娜）：子彈打空，不演刀光也沒有槍火（她閃開了）
    return;
  }
  /* 六角護罩（ver -2120）：子彈打在那一點的護罩上 —— 不噴槍火，閃一片六角形。暴擊也打不穿（防禦率 100%）。 */
  if(shieldUp()){
    enemy.fireTracer(enemy.tracerOrigin(sx0, top.width), sy0, imp.x, imp.y);
    enemy.spawnHexShield(imp.x, imp.y);
    return;
  }
  enemy.shootStance();   // 擊落型（聖徒尼莫）：打進去的那一發也擺射擊架勢（12-27 A.L.）
  enemy.hitBlood(imp.x, imp.y);   // 命中濺血（卡上 hitBlood，12-27 聖徒尼莫）
  if(!slowMs) muzzleBurst(fxTop, imp.x, imp.y);   // PERFECT CRITICAL：按下去那一刻不炸（子彈還在路上，ver -3051 Ray），打到那一刻才炸
  /* ══ 子彈的火線（ver -1622，Ray 指定）══ 從**點到的那一格**射向那個落點。
     ⚠ 座標換算成 `#top` 相對就交出去 —— 格子在 `#top` 之外（它在控制面板上），
       所以那一段會被 `#fxTop` 的 `overflow:hidden` 裁掉，看到的正好是
       「從面板底下竄出來」（實作與說明在 `enemy.fireTracer`）。
     ⚠⚠ 起點再由 `tracerOrigin` 往外推一截（它本來就在畫面外、被裁掉，
       推它只會讓看得見的那一段更斜）。 */
  enemy.fireTracer(enemy.tracerOrigin(sx0, top.width), sy0, imp.x, imp.y, slowMs||0);   // PERFECT CRITICAL：子彈時間裡慢慢飛（外觀照舊）
  /* 普攻的硝煙（ver -1655，Ray：「普攻也加煙」）—— 份量壓小：它每一下都會響。 */
  enemy.muzzleSmoke(0.55);
  return { lx: imp.x, ly: imp.y };   // 命中點（#fxTop 座標）：PERFECT CRITICAL 打到那一刻在這裡炸
}
/* ══ 槍火（ver -1052，Ray：「射擊時敵人身上槍火炸裂的感覺不夠…現在是個圓點而已，
   帶點不規則的芒跟火星如何？」）══════════════════════════════════════════════
   三層疊起來，全部是**程式生成**（不用圖）：
     ① **不規則星芒**：`clip-path` 的多角星，頂點數與每個尖的長度**每次重擲** ——
        同一發不會長得一樣，那正是「圓點」缺的東西。
     ② **衝擊環**：極短的一圈（.2s）往外擴 —— 「炸開」的那一下靠它。
     ③ **火星**：6~9 顆往外放射、帶一點重力往下墜，長短快慢各自不同。
   ⚠ 這是**每一發子彈**都會跑的特效（頻率遠高於碎玻璃），所以照 -1049 那一套來：
     **池化、不用 filter、夾住同時存活數**。三層加起來 8~11 個元素，
     舊版是 5 個 —— 多出來的成本靠「沒有 filter」與池化補回來還有餘。
   ⚠ 幾何（px/py）由呼叫端算好；這一支只管長相。 */
/* 同時存活的碎屑上限（超過就少噴）。⚠ ver -1056 由 90 放寬到 **130**：散彈是
   **一次噴出 `hits` 顆**（最多 8），每顆十來顆火星就會頂到舊的上限，於是後面那幾顆
   彈丸只剩星芒沒有火星 —— 那看起來像「有的彈丸沒打中」。⚠ 這幾層都沒有 filter，
   多這幾十個元素的成本遠低於 -859 那一版（見 `glassShards` 的說明）。 */
const MZ_MAX=130;
let mzLive=0;
const mzPool=[];
function mzEl(cls){
  const e=mzPool.pop() || document.createElement('div');
  e.className=cls; e.style.cssText=''; return e;
}
function mzFree(e, ms){
  mzLive++;
  setTimeout(()=>{ e.remove(); mzLive--; if(mzPool.length<MZ_MAX) mzPool.push(e); }, ms);
}
/* 不規則多角星的 `clip-path`。
   ⚠⚠ 外半徑用 **`random()²`** 分布（不是均勻）：多數尖短、偶爾竄出一兩根長的
   —— 均勻分布長出來的是「卡通星星」（每根差不多長），爆開的火不是那個樣子。
   ⚠ 角度也各自抖一點，不然尖與尖之間等距，一樣會讀成幾何圖形。 */
function starPolygon(spikes){
  const pts=[];
  for(let i=0;i<spikes;i++){
    const j=(Math.random()-0.5)*(Math.PI/spikes)*0.7;              // 角度抖動
    const a0=(i/spikes)*Math.PI*2 + j, a1=a0+Math.PI/spikes;
    const ro=0.30+Math.pow(Math.random(),2)*0.70, ri=0.14+Math.random()*0.14;
    pts.push((50+Math.cos(a0)*50*ro).toFixed(1)+'% '+(50+Math.sin(a0)*50*ro).toFixed(1)+'%');
    pts.push((50+Math.cos(a1)*50*ri).toFixed(1)+'% '+(50+Math.sin(a1)*50*ri).toFixed(1)+'%');
  }
  return 'polygon('+pts.join(',')+')';
}
/* `k` ＝尺寸倍率（ver -1054）：主武器普攻＝1；副武器逐槍種不同、船戰再放大
   （呼叫端決定，這裡只照著畫）。⚠ 火星的**顆數也跟著 k 走** —— 小的那一發噴
   十四顆會變成一團糊，而且白花上限。 */
function muzzleBurst(host, px, py, k, slow){   // slow＝慢動作：整組放慢幾倍（12-31）
  if(!host) return;
  k = (k>0 ? k : 1);
  const SL=slow>1 ? slow : 1, frag=document.createDocumentFragment();
  // ① 星芒
  const m=mzEl('muzzle');
  m.style.left=px+'px'; m.style.top=py+'px';
  m.style.width=(96*k).toFixed(0)+'px'; m.style.height=(96*k).toFixed(0)+'px';
  m.style.margin=(-48*k).toFixed(0)+'px';
  m.style.clipPath=starPolygon(7+(Math.random()*4|0));
  m.style.setProperty('--mzr', (Math.random()*360|0)+'deg');
  frag.appendChild(m); mzFree(m,240*SL);
  // ② 衝擊環
  const r=mzEl('mz-ring');
  r.style.left=px+'px'; r.style.top=py+'px';
  r.style.width=(68*k).toFixed(0)+'px'; r.style.height=(68*k).toFixed(0)+'px';
  r.style.margin=(-34*k).toFixed(0)+'px';
  frag.appendChild(r); mzFree(r,260*SL);
  /* ③ 火星（ver -1053 放大並拉出尾跡，Ray：「太小了根本看不到，而且要有火星散開
     消失的特效」）：**細長條**朝飛行方向，飛得越遠越小、末端轉暗紅熄掉。
     ⚠ 圓點看起來是「灰塵」，長條才像**噴出去的火星** —— 所以要跟著方向轉
       （`--a`，長條本身是直的，＋90° 才會頭朝外）。 */
  sparkSpray(host, px, py, Math.round(14*k), k, frag, SL);
  const slowed=SL>1 ? [...frag.children] : null;
  host.appendChild(frag);
  if(slowed) slowed.forEach(e=>e.getAnimations().forEach(a=>{ a.playbackRate=1/SL; }));
}
/* 火星：從 (px,py) 往四周噴 n 條（muzzleBurst 與 PERFECT CRITICAL 的火星飛濺共用，鐵律 8）。 */
function sparkSpray(host, px, py, n0, k, frag, slow){
  const own=!frag; frag=frag||document.createDocumentFragment();
  const n=Math.min(Math.max(4, n0), MZ_MAX-mzLive);
  for(let i=0;i<n;i++){
    const s=mzEl('mz-spark');
    const a=Math.random()*Math.PI*2, d=(34+Math.random()*84)*k;  // 散得更開
    s.style.left=px+'px'; s.style.top=py+'px';
    const w=(1.6+Math.random()*2.0)*Math.sqrt(k), h=w*(2.4+Math.random()*3.2);
    s.style.width=w.toFixed(1)+'px'; s.style.height=h.toFixed(1)+'px';
    s.style.setProperty('--dx', (Math.cos(a)*d).toFixed(0)+'px');
    s.style.setProperty('--dy', (Math.sin(a)*d + (18+Math.random()*40)*k).toFixed(0)+'px');  // ＋重力
    s.style.setProperty('--a',  (a*180/Math.PI+90).toFixed(0)+'deg');                    // 頭朝飛行方向
    s.style.animationDuration=(0.44+Math.random()*0.34).toFixed(2)+'s';                  // 慢一點才看得到它熄掉
    frag.appendChild(s); mzFree(s,900*(slow||1));
  }
  if(own) host.appendChild(frag);
}
/* ══ 在敵人身上某個相對位置噴一發槍火（ver -1054，Ray：「副武器也要有」）══
   `rx`／`ry` ＝相對 `#top` 的 0~1；`k` ＝尺寸倍率。
   ⚠ 開這一支出去是為了讓 **weapon 的反擊**共用同一份槍火（鐵律 8）——
     反擊沒有盤面格子可以映射，位置由它自己決定，但**畫的東西只有一份**。 */
export function muzzleAt(rx, ry, k){
  const fxTop=$('fxTop'), topEl=$('top');
  if(!fxTop||!topEl) return;
  const r=topEl.getBoundingClientRect();
  muzzleBurst(fxTop, rx*r.width, ry*r.height, k);
}
/* 同上，但吃**視窗座標**（ver -1055）：反擊的落點是以「玩家點的那個圈」為中心算的，
   而那個圈的座標是 defense 用 `getBoundingClientRect` 記的（`state.counterPoint`）。
   ⚠ 換算只有這一處：`#fxTop` 的原點就是 `#top` 的左上（同 `muzzleAt`）。 */
export function muzzleAtPoint(x, y, k, slow){
  const fxTop=$('fxTop'), topEl=$('top');
  if(!fxTop||!topEl) return;
  const r=topEl.getBoundingClientRect();
  muzzleBurst(fxTop, x-r.left, y-r.top, k, slow);
}
/* 主槍的永久強化（ver -655，北方泊地槍店）。⚠ **只有這一支在算**（鐵律 7）：
   資料在 `tuning.gunTune`、旗標在 progress，這裡只是把兩者接起來。
   ⚠ 不快取成模組常數（像 `DMG_BASE` 那樣）：旗標是**遊戲中途**才立的，
     而模組常數是 import 那一刻就定死的 —— 那樣強化要重整頁面才生效。 */
/* ══⚠⚠ 主武器的傷害倍率（ver -699）══════════════════════════════════════
   **只有這一支在算**（鐵律 7）：槍店的永久強化（`tuning.gunTune`）＋兩支槍
   掛件槽上的強化護符（`items.defs[].charm.dmgMul`），一起乘出來。
   ⚠ 護符要別的效果（暴擊、破防、聖能）就在**這裡**加一支對應的取值函式，
     不要在各處自己乘一次 —— 那正是鐵律 7 反覆踩過的那個坑。
   ⚠ 不快取：旗標與掛件都是**遊戲中途**才變的（同 gunTuneMul 原本的理由）。 */
/* ══ 掛飾（ver -2505）══ 兩支槍掛件槽上的護符，欄位逐一加總、乘全域係數 `items.charmScale`。
   **掛飾的每一個效果都只問這幾支**（鐵律 7）。 */
function charmList(){
  const MG=GAME_CONFIG.mainGun; if(!MG || !MG.barrels) return [];
  const defs=(GAME_CONFIG.items||{}).defs||{};
  return MG.barrels.map(b=>defs[prog.charmOf(b.id)]).filter(d=>d && d.charm).map(d=>d.charm);
}
function charmSum(f){
  let s=0; for(const c of charmList()) if(isFinite(c[f])) s+=c[f];
  const k=(GAME_CONFIG.items||{}).charmScale; return s*(k!=null ? k : 1);
}
function charmHas(f){ return charmList().some(c=>c[f]!=null); }
function charmTune(k, d){ const t=(GAME_CONFIG.items||{}).charmTune||{}; return t[k]!=null ? t[k] : d; }
/* 普攻的掛飾倍率：C07 常駐／C08 破防值越高越痛／C11 血越少越痛／C12 連續快速清盤的層數 */
function charmDmgMul(){
  let m=1+charmSum('dmgMul');
  const e=charmSum('dmgByEnergy'); if(e) m*=1+e*Math.max(0,Math.min(1,state.energy/100));
  const lh=charmSum('dmgByLowHp'); if(lh && state.playerMax>1) m*=1+lh*(1-Math.max(0,Math.min(1,(state.playerHp-1)/(state.playerMax-1))));
  const sd=charmSum('streakDmg'); if(sd) m*=1+sd*(state.charmStreak|0);
  return m;
}
function mainGunDmgMul(){ return gunTuneMul() * charmDmgMul(); }
/* 一盤最後一擊的掛飾加傷：C01 越慢越痛／C02 越快越痛（基準＝格數 × 0.8 秒）／C13 完美清盤 */
function charmLastHitMul(){
  const el=(Date.now()-state.boardStartTime)/1000; let b=0;
  const ps=charmSum('lastHitPerSec'); if(ps) b+=Math.min(charmSum('lastHitCap'), ps*el);
  const fs=charmSum('fastPerSec'); if(fs) b+=Math.min(charmSum('fastCap'), fs*Math.max(0, state.N*charmTune('fastSecPerCell',0.8)-el));
  if(state.boardClean) b+=charmSum('cleanLastHit');
  return 1+b;
}
/* 掛飾的追加射擊（C03 每次點擊一發／C10 爆擊時機率一發）：隨機打在怪身上，不暴擊、不再觸發追加。 */
function charmShot(dmg){
  if(!(dmg>0)) return;
  setTimeout(()=>{
    if(state.over || !state.cells || !state.cells.length) return;
    const cell=state.cells[(Math.random()*state.cells.length)|0];
    gunHitOnEnemy(cell, false); try{ SFX.gunshot(false); }catch(_){}
    enemyDamage(Math.round(dmg), false, false, 'basic');
  }, 70+Math.random()*60);
}
/* ══ 普攻暴擊：率與加傷（ver -707）══ 兩處點擊分支（聖徒化／一般）**共用這兩支**
   （鐵律 7）—— 九階強化的「運之王」（率 +10%）與「王之運」（加傷 +20%）
   只加在這裡。 */
function critRateAt(cc){ return CRIT_BASE_RATE + cc*CRIT_PER_COMBO + prog.bonus('critRate') + partner.installCritRate() + charmSum('critRate'); }   // 諾的聖徒化 +30%（ver -2019）
function critDmgAt(cc){  return CRIT_DMG_BASE  + cc*CRIT_DMG_PER_COMBO + prog.bonus('critDmg') + charmSum('critDmg'); }
/* ver -707：普攻的永久強化＝九階裡的**吞噬者**（可多次，每次 +5%）。
   ⚠ -700 的線性等級已退役，舊存檔由 `progress.gunStars` 自動遷移成吞噬者的次數。 */
function gunTuneMul(){ return 1 + prog.bonus('dmgMul'); }
/* ══ 生命歸還之後那扇窗：普攻維持**聖徒化的連擊疊傷**（ver -971）══
   資料在諾薇兒卡的 `active.comboKeepSeconds`，窗口的擁有者是 partner
   （與吸血窗同一扇），**斜率問 saint**（`saintComboStep`，唯一計算點，鐵律 7）。
   ⚠ **雙槍破防（BR）不吃**：那一支本來就不吃暴擊與 atkBuff（降攻安全牌）。 */
function comboKeepDmg(){
  return partner.saintComboKeep() ? state.combo*saint.saintComboStep() : 0;
}
function hitDamage(){
  const c=Math.min(state.combo,DMG_COMBO_CAP);
  /* ⚠ 強化是**乘在整個普攻傷害上**（ver -656，Ray：「主槍普攻攻擊力強化5%」）——
     連擊加成也一起放大，那才是「攻擊力 +5%」。 */
  /* 明晰之夢：基本攻擊 +25%（ver -1700）—— **只乘在 DMG_BASE 上，不疊 combo**。 */
  return (DMG_BASE*(1+partner.lucidBaseAtk()) + c*DMG_PER_COMBO) * mainGunDmgMul();
}
/* 破防值被清零的大紅字（12-18 A.L.「破防歸零要跳顯眼紅字」「紅字壓在演出窗左下角破防值才對」，夢魘米夏注視）：
   掛在 #top、蓋在注視那層之上；位置照破防值（#energyClasp）現量：左緣對齊它、垂直置中在它身上。動畫跑完自己拆（長度只在 CSS 的 .breakzero）。 */
function breakZeroFloat(){ const top=$('top'); if(!top) return; const o=top.querySelector('.breakzero'); if(o) o.remove();
  const d=document.createElement('div'); d.className='breakzero'; d.textContent=i18nT('破防歸零'); d.addEventListener('animationend', ()=>d.remove());
  const c=$('energyClasp'), tr=top.getBoundingClientRect(), cr=c && c.getBoundingClientRect();
  if(cr && cr.width){ d.style.left=Math.max(4, cr.left-tr.left)+'px'; d.style.top=(cr.top+cr.height/2-tr.top)+'px'; }
  top.appendChild(d); }
function floatDmg(txt,left,top,crit,extraClass){
  const d=document.createElement('div');
  d.className='dmgnum'+(crit?' critnum':'')+(extraClass?' '+extraClass:''); d.textContent=txt;
  d.style.left=left; d.style.top=top; $('fxTop').appendChild(d);
  setTimeout(()=>d.remove(),700);
}
// 被攻擊：扣玩家血 + 受擊特效 + 震動（saintMode 分支下一輪接）
/* 命中敵人 → 牠被打得一縮（ver -598，Ray：「我方攻擊命中敵人，敵人也要震動或
   其他更好的效果」）。演出在 CSS 的 `enemyHit`，這裡只負責**每一發都重播**：
   ⚠ 一定要 remove → reflow → add，不然連點時第二發之後動畫不會重來
     （class 已經在身上）—— 那正是原本「幾乎看不出來」的一部分原因。
   ⚠ 只動 `#enemyImg`，背景不動（ver -592）；玩家受擊那一下才是整個畫面震（-593）。 */
function enemyHitFlash(){
  const el=$('enemyImg'); if(!el) return;
  el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
  enemy.groupHitFlash();   // 群體敵人：只抖被打中的那一個（ver -2154）
  clearTimeout(enemyHitFlash._t);
  enemyHitFlash._t=setTimeout(()=>el.classList.remove('hit'), 180);
}
/* 玩家受擊 → 整個畫面震一下（ver -593，Ray 指定）。
   ⚠ 掛在 `#app`（＝鏡頭）不是 `#enemyImg`：背景與怪一起動才讀得出「你被打到了」。
   ⚠ 只有這一支在做（鐵律 8）—— `enemyAttack` 是所有扣血路徑的唯一入口，
     兩個分支（聖徒化／一般）都叫它。 */
/* 敵回血（最大 HP 的比例）：動作片上的程式特效叫它（ver -2692，崩岩巨像咆哮 +10%）。浮字與血條同 healOnFault。 */
/* 震掉整盤（ver -2694，崩岩巨像咆哮，Ray：「咆效果是把盤面全清 但是不會對他造成傷害」）：
   剩下的格子作廢、直接換下一盤 —— 不走 clearBoard（那是「玩家清完」：清盤獎勵、紀錄、護罩結算都不給），也不扣敵血。
   聖徒化／惡夢化的盤、正在轉場的不動。 */
/* 抽掉一個數字（ver -2763，Ray：心魘的攻擊「讓盤面上的數字隨機被抽掉一個」；取代 -2759 的重組）：
   從還沒點掉的格子裡隨機拿走一格（當場消失、留空位），那一格等於點掉了（不給傷害、不算連擊），而且這一盤沒有清盤獎勵；順序游標推過它，免得卡在一個不存在的號碼上。
   ⚠ 只剩一格時不抽：抽掉等於幫玩家清盤。 */
function plunderCell(){
  if(state.over) return;
  const live=state.cells.filter(c=>!c.classList.contains('done'));
  if(live.length<2) return;
  const c=live[(Math.random()*live.length)|0];
  c.classList.add('done','gone'); c.classList.remove('next');   // 直接消失、留空位（ver -2765，Ray：「被抽掉的格子要直接消失」）
  state.boardClean=false;   // 這一盤沒有清盤獎勵（同上）—— 完美清盤的折秒／破防值／連續完美清盤都掛在 boardClean 上
  advanceExpectPastCleared(); markNext(); updateStatus();
}
/* 隨機碎掉盤面上一半的格子（12-03，Ray：王座徘徊者覺醒態 M「暴風…隨機碎掉盤面上一半格子」）：
   還沒點掉的格子裡隨機挑一半（無條件捨去、至少留一格）碎裂作廢 —— 碎掉的等於點掉了（不給傷害、不算連擊），
   這一盤沒有清盤獎勵；順序游標推過它們（同 plunderCell）。特效同 wipeBoard（碎裂＋玻璃碎片）。 */
function shatterHalf(){
  if(state.over || state.transitioning || state.saintMode || state.niMode) return;
  const live=state.cells.filter(c=>!c.classList.contains('done'));
  const n=Math.min(live.length-1, Math.floor(live.length/2)); if(n<1) return;
  for(let k=live.length-1;k>0;k--){ const j=(Math.random()*(k+1))|0; [live[k],live[j]]=[live[j],live[k]]; }
  live.slice(0,n).forEach((c,k)=>{ c.classList.add('done'); c.classList.remove('next');
    setTimeout(()=>{ enemy.shatterCell(c); glassShards(c); }, k*40); });
  state.boardClean=false; SFX.heavyHit();
  advanceExpectPastCleared(); markNext(); updateStatus();
}
/* 遠影 D（12-03）：橫掃光線打到那一刻 ⇒ 結束遠影、照延時扣血、一擊清盤；遠影結束（打到或飛走）⇒ 延時倒數從頭算 */
let _farLand=false;
function farHit(dmg, kind){ setFarPhase(false); _farLand=true; try{ enemyAttack(dmg, 'delay', undefined, true); } finally { _farLand=false; } wipeBoard(); resetIntervalDeadline(); }
/* 遠影的開關只有這一支：順手掛／拔破防計量表的鎖（12-04 Ray：「遠景無法發動br 上個鎖 弄個禁止標微閃」；擋發動在 weapon.activateDual） */
function setFarPhase(on){ state.farPhase=!!on; const c=$('energyClasp'); if(c) c.classList.toggle('far-lock', !!on); }
function farDone(){ setFarPhase(false); state.farBeaming=false; resetIntervalDeadline(); }
/* `untilAtk`（動作片 fx 寫 `wipe:'hold'`）：數字一口氣全震掉（不逐格等），RELOADING 撐到這支 A 播完、敵人回到站姿才出新盤。 */
/* `untilAtk`：true＝新盤等 A 片播完（enemy.atkPlaying）；也可以直接給一支「還要撐著嗎」的函式（12-18 Boss 大招震盤：撐到大招那一波的圈收完）。
   `opts.pause`：碎裂那一段也停碼表（12-18 A.L.「盤面震掉後計時、combo 不能被扣」；goNextBoard 起本來就停）。回傳 true＝真的震掉了。 */
/* ══ A／D 觸發清盤（12-19 A.L.「AD都改成觸發清盤 M不清」）══ 唯一的一支：A＝defense.releaseAssault 的 aStart、D＝enemyAttack 的 delay 入口。
   開關 `tuning.adWipe`；哪些招式不清問 enemy.adWipeSkip。新盤之後照平常的間隔排下一發（_adReload），不走「開盤 1～2 秒就出手」——不然 A 清盤會越打越密。 */
let _adReload=false;
/* 掃射計傷（12-25 A.L.「A的掃射計傷方式 每0.5秒打掉一格數字 由大到小 每打掉一格扣一次血」）：卡上 `atkSweep:{every}`（毫秒）。
   A 打到那一刻起，每 every 毫秒把盤上還沒點掉、號碼最大的那一格打碎（同 plunderCell：不給傷害、不算連擊，這一盤沒有清盤獎勵），
   每碎一格扣一次這發 A 的傷害；玩家同時由小往大點，兩邊搶。盤被掃光照 wipeBoard 的收法換下一盤；換盤／戰鬥結束／聖徒化就停。
   回傳 false＝不歸這裡管（沒這一格、或上一輪還在掃），呼叫端照舊一次扣完。 */
let _sweepT=null;
function stopSweep(){ if(_sweepT){ clearTimeout(_sweepT); _sweepT=null; enemy.suckRelease(); } }   // 片子若是循環開火（duel，聖徒尼莫）一起收槍
function sweepAssault(dmg){
  const cfg=((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).atkSweep; if(!cfg || _sweepT) return false;
  const cells=state.cells, every=cfg.every||500, soft=atkShoot.current(); let shots=0;   // `max`＝最多打幾發、`dmg`＝每格扣多少（沒寫照這發 A 的傷害）：聖徒尼莫的 BR（12-28 A.L.「交叉開火16發」）
  const end=()=>{ enemy.suckRelease(); };
  const step=()=>{ _sweepT=null;
    if(state.cutinPlaying && !state.over && state.cells===cells){ _sweepT=setTimeout(step, 100); return; }   // CI／暫停中不開槍
    if(state.over || !(state.enemyHp>0) || state.cells!==cells || state.transitioning || state.saintMode || state.niMode) return end();
    const live=cells.filter(c=>!c.classList.contains('done')); if(!live.length) return end();
    const c=live.reduce((a,b)=>(+b.textContent>+a.textContent ? b : a));
    c.classList.add('done'); c.classList.remove('next'); enemy.shatterCell(c); glassShards(c);
    state.boardClean=false; advanceExpectPastCleared(); markNext(); updateStatus();
    enemy.sweepShot(shots++);
    atkShoot.withMul(soft, ()=>enemyAttack(cfg.dmg!=null ? cfg.dmg : dmg, 'assault', undefined, true));   // 起手時開槍的減傷算在整輪掃射上
    if(state.over) return end();
    if(live.length===1){ end(); state.transitioning=true; stopIntervalTimer(); _adReload=true; setTimeout(()=>{ state.transitioning=false; goNextBoard(); }, 450); return; }
    if(cfg.max>0 && shots>=cfg.max) return end();
    _sweepT=setTimeout(step, every); };
  _sweepT=setTimeout(step, 0); return true;
}
/* A 出手前先播牠的 CI（卡上 `atkCutin:{cutin,voice}`，12-28 聖徒尼莫的 BR）：播完才開始這發 A。回傳 false＝這隻沒有。 */
function atkCutin(go){
  const a=((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).atkCutin; if(!a || !a.cutin || !(state.enemyHp>0) || state.saintMode || state.niMode) return false;
  if(a.voice) SFX.playVoice(asset(a.voice), sfxGain(a.voice));
  const key=state.currentEnemyKey;
  saint.playCutin(()=>{ if(!state.over && state.enemyHp>0 && state.currentEnemyKey===key) go(); }, L.cutins.dualBreak+'<span class="cutin-en">Bullets Rain</span>', a.cutin, { dim:T.brDim, cls:'br' });
  return true;
}
function adWipe(kind){
  if(_sweepT) return;   // 掃射逐格計傷進行中：別的 A／D／M 不准先清盤，掃射自己打到清盤才停（12-25 A.L.「掃射到清盤才停」）
  if(!T.adWipe || state.tutorialActive || state.timeAttack || state.coopMode || _scriptedAtk || !(state.enemyHp>0) || enemy.adWipeSkip(kind)) return;
  if(wipeBoard(kind==='wrong' ? ()=>enemy.adPlaying() || enemy.missPending() : enemy.adPlaying, { pause:true })) _adReload=true;
}
function wipeBoard(untilAtk, opts){
  const gap=untilAtk ? 12 : 40, holdFn=(typeof untilAtk==='function') ? untilAtk : (untilAtk ? enemy.atkPlaying : null);
  if(state.over || state.transitioning || state.saintMode || state.niMode) return false;
  state.transitioning=true; stopIntervalTimer();   // 碎裂期間鎖點擊（goNextBoard 會再接手）
  if(opts && opts.pause) clockPause();
  /* 碎掉特效（Ray：「全清格要有碎掉特效」）：同 overkill 的連環爆 —— 殘留格 40ms 錯開逐一碎裂＋玻璃碎片 */
  let k=0;
  state.cells.forEach(c=>{
    if(c.classList.contains('done')) return;
    setTimeout(()=>{ c.classList.add('done'); c.classList.remove('next'); enemy.shatterCell(c); glassShards(c); }, (k++)*gap);
  });
  SFX.heavyHit(); { const ws=(opts&&opts.se)||'se_crypt_glassbreak'; SFX.play(asset(ws), sfxGain(ws)); }   // 12-18 A.L.「大招清盤都是破碎音」：清盤唯一這一支，所有震盤／吼盤／光束清盤一起響破碎音
  setTimeout(()=>{ state.transitioning=false; goNextBoard(holdFn); }, k*gap+450);
  return true;
}
/* 點錯回血（卡上 missHeal＝每點錯一下敵回最大 HP 的比例，12-05 聖印失效 Ray「m就放R 效果是回血」「10%」）：
   M 打到那一格一次結算，欠著的幾下累加（n 下＝n 倍）。 */
/* A／D 互換模式（12-06 Ray「M 也會讓模式切換」「此為場中決定」）：點錯 M 那一支打到結算時翻面（一支 M 翻一次，播放中連點錯累加不再翻）；A／D 正在播時點錯（被吸收、不播 M）當場翻。 */
let _absorbFlipSeq=-1;
function adSwapFlip(){ const en=(GAME_CONFIG.enemies||{})[state.currentEnemyKey]; if(en && en.adSwap) state.adSwap=!state.adSwap; }
function missHealNow(n){ const p=+(((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).missHeal)||0; if(p>0 && n>0) healEnemyPct(p*n); }
function healEnemyPct(p){
  if(state.over || !(state.enemyHp>0) || state.enemyHp>=state.enemyMax) return;
  const add=Math.max(1, Math.round(state.enemyMax*p));
  state.enemyHp=Math.min(state.enemyMax, state.enemyHp+add);
  floatDmg('+'+add, '50%', '22%', false, 'heal'); updateBars();
  enemy.spawnHealFx();
}
/* `level`（ver -3007，Ray：「被敵船砲擊畫面要震動」）：'heavy'＝重砲 —— 幅度大、撐 0.6 秒蓋過整輪側舷齊射；
   手機震動同一刻一起放長（hap.burst）。由敵人卡的 `hitShake:{<kind>:'heavy'}` 決定（只有 enemyAttack 會傳，見 _shk）。
   ⚠ 仍是**唯一一支**畫面震動（鐵律 8）：力道是參數，不另開一支。 */
/* 落棺震（12-05 Ray「劇烈快速震動到棺落下」→「天崩地裂」→「震動要含動作射棺全程」）。
   mode：'clip'＝射棺動作起手（ENEMY_ATK 的 fx quake on）開始連震、'clipEnd'＝射棺結束（棺開始歸位那一格）接大餘震；
   true／false＝棺砸下／落地（coffinseal 叫）—— 動作連震進行中就不打斷，沒有動作連震時才自己震一段；null＝清場。
   保險：連震最長 4 秒自己收。 */
let _quakeClip=false;
function coffinQuake(mode){
  const el=$('top'); if(!el) return;   // 12-06 Ray「飛棺震動幅度在手機上太大 縮一點 並只限敵窗」：只震 #top 裡面（框不動）
  if((mode===true || mode===false) && _quakeClip) return;
  clearTimeout(coffinQuake._t);
  el.classList.remove('coffinquake','coffinquake-end'); void el.offsetWidth;
  if(mode!=null){ clearTimeout(screenShake._t); $('app')?.classList.remove('hitshake','heavy'); }   // 落棺震期間全畫面受擊震讓位（以前同掛 #app 時由 CSS 蓋掉）
  if(mode==='clip' || mode===true){ _quakeClip = mode==='clip'; el.classList.add('coffinquake'); hap.burst(600);
          coffinQuake._t=setTimeout(()=>{ _quakeClip=false; el.classList.remove('coffinquake'); }, 4000); }
  else if(mode==='clipEnd' || mode===false){ _quakeClip=false; el.classList.add('coffinquake-end'); hap.burst(500);
          coffinQuake._t=setTimeout(()=>el.classList.remove('coffinquake-end'), 1000); }
  else _quakeClip=false;
}
function screenShake(level){
  if(_cryptHit) return;
  const el=$('app'); if(!el) return;
  { const t=$('top'); if(t && (t.classList.contains('coffinquake')||t.classList.contains('coffinquake-end'))) return; }   // 落棺震只限敵窗（12-06）
  const heavy = level==='heavy';
  el.classList.remove('hitshake','heavy'); void el.offsetWidth; el.classList.add('hitshake'); if(heavy) el.classList.add('heavy');
  if(heavy) hap.burst(320);
  clearTimeout(screenShake._t);
  screenShake._t=setTimeout(()=>el.classList.remove('hitshake','heavy'), heavy ? 640 : 300);
}
/* ══⚠⚠⚠ **龍吟：迎面衝擊的動態模糊**（ver -1443，Ray：「龍吟的特效不應該是震動，
   應該是動態模糊，像被迎面衝擊那樣」）══ 配方在 CSS 的 `#app.roarblast`。
   ⚠ 與 `screenShake` 是**兩件事**，不要合併成一支帶參數的：一個是「你被打到」、
     一個是「衝擊波撞上來」（見 CSS 那一段的說明）。
   ⚠ 掛在 `#app`（＝鏡頭）：背景與怪一起糊掉才是「整個世界被撞了一下」。
   ⚠ 收尾要把 class 拔掉 —— `forwards` 讓 `filter`／`transform` 停在最後一格，
     不拔的話 `#app` 會**永遠掛著一個 transform**，而那會建立一個新的
     containing block，`position:fixed` 的子元素（結算頁、面板）會整個跑位。 */
function roarBlast(){
  const el=$('app'); if(!el) return;
  el.classList.remove('roarblast'); void el.offsetWidth; el.classList.add('roarblast');
  clearTimeout(roarBlast._t);
  roarBlast._t=setTimeout(()=>el.classList.remove('roarblast'), 520);
}
/* 受擊那一格的音效鑰匙（ver -951）：卡上寫的是**一個名字**（字串），
   也仍吃得下舊的物件寫法 —— 兩種都收在這一支（鐵律 7/8：查表只有一處）。
   ⚠ 沒有這一支的話字串寫法會走 `_hf.type` → undefined → **敵攻擊音整個消失**，
     而畫面上完全看不出來（同 -932 那個「沉默的退化」）。 */
/* 受擊音：`HITFX[].se` 可以是陣列＝同一拍一起放（ver -2689，崩岩巨像）。播放只走這一支（鐵律 8）。 */
function playHitSe(sk){ for(const k of [].concat(sk)) if(k){ if(SE_PLAY[k]) SFX.playMod(asset(k), sfxGain(k), SE_PLAY[k]); else SFX.play(asset(k), sfxGain(k)); } }   // SE_PLAY：變調／失真（ver -2765）
function hitFxSe(hf, kind){
  const raw = hf && (hf[kind] || (kind==='ult' ? hf.assault : null));
  if(!raw) return null;
  const key = (typeof raw === 'string') ? raw : raw.type;
  return (HITFX[key] && HITFX[key].se) || null;
}
/* 毒液污損數字盤（ver -2533；-2535 Ray：「三片半透明黏液，大小不一，遮住多少數字是隨機，跟格子無關」；
   -2539 Ray：「還是太圓太卡通，要有雨洗的方向性」）：
   一次潑三片，位置與大小全隨機、不對齊格子（可以壓在格線上、可以超出盤緣一點）。
   形狀＝毒雨打上來的潑痕：左邊一團濃的著點，往右（雨的方向，略往下）拉出幾條長短不一、逐漸收尖淡掉的拖痕，
   拖痕前方落幾顆小滴。整片同一層透明度（g opacity）—— 拖痕互相疊的地方不會疊深成一塊塊。
   掛在 #grid 裡（absolute，不佔格位）⇒ 盤面重建（buildGrid 的 innerHTML=''）＝清盤，黏液跟著消失，不必另外收。 */
/* ══ GPT 畫的九張潑痕（-2543，Ray：「你畫的實在太醜了，用 gpt 畫九宮格不同樣式輪用」）══
   卡上 `venomSlimes:[路徑…]`。輪用＝洗牌後依序發，發完再洗（同一輪不重複；三片一次不會撞同一張）。
   沒有寫或載不到 ⇒ 退回下面程式畫的那一版。 */
let venomDeck=[], venomWarm=null;
function venomImgs(){
  const list=((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).venomSlimes;
  if(!list || !list.length) return null;
  if(venomWarm!==list){ venomWarm=list; venomDeck=[]; list.forEach(u=>{ const im=new Image(); im.src=u; }); }
  return list;
}
function nextVenomImg(list){
  if(!venomDeck.length){ venomDeck=list.slice(); for(let i=venomDeck.length-1;i>0;i--){ const j=(Math.random()*(i+1))|0; [venomDeck[i],venomDeck[j]]=[venomDeck[j],venomDeck[i]]; } }
  return venomDeck.pop();
}
function venomBoard(){
  const grid=$('grid'); if(!grid) return;
  const rnd=(a,b)=>a+Math.random()*(b-a), f=v=>v.toFixed(1);
  const imgs=venomImgs();
  if(imgs){
    for(let k=0;k<3;k++){
      const s=document.createElement('div'); s.className='venom-slime venom-img';
      const im=document.createElement('img'); im.alt=''; im.src=nextVenomImg(imgs);
      im.onerror=()=>s.remove();
      s.appendChild(im);
      const sz=rnd(52,88);   // 盤寬的 52～88%
      s.style.width=f(sz)+'%';
      s.style.left=f(rnd(-12, 100-sz*0.75))+'%';
      s.style.top=f(rnd(-10, 82))+'%';
      s.style.setProperty('--vr', f(rnd(2,18))+'deg');   // 圖本身已經往右，只再往下壓一點（跟毒雨同向）
      s.style.animationDelay=(k*0.09).toFixed(2)+'s';
      grid.appendChild(s);
    }
    return;
  }
  for(let k=0;k<3;k++){
    const hx=rnd(28,38), hy=rnd(36,44), hr=rnd(15,21);   // 著點（viewBox 200×80，雨往 +x）
    let shapes=`<ellipse cx="${f(hx)}" cy="${f(hy)}" rx="${f(hr*1.35)}" ry="${f(hr*0.8)}"/>`;
    for(let j=0, m=5+((Math.random()*4)|0); j<m; j++){   // 拖痕：從著點往右拉，寬→尖
      const y0=hy+rnd(-hr*0.95, hr*0.95), w=rnd(4,11), len=rnd(55,165), x0=hx+rnd(-4,6), x1=Math.min(198, x0+len), y1=y0+rnd(-4,7), bend=rnd(-3,3);
      shapes+=`<path d="M${f(x0)} ${f(y0-w)} Q${f((x0+x1)/2)} ${f((y0+y1)/2-w*0.55+bend)} ${f(x1)} ${f(y1)} Q${f((x0+x1)/2)} ${f((y0+y1)/2+w*0.55+bend)} ${f(x0)} ${f(y0+w)} Z"/>`;
      if(Math.random()<0.6){ const dx=x1+rnd(4,16); if(dx<198) shapes+=`<ellipse cx="${f(dx)}" cy="${f(y1+rnd(-1,2))}" rx="${f(rnd(1.6,3.4))}" ry="${f(rnd(1,2))}"/>`; }   // 拖痕前方的小滴
    }
    for(let j=0, m=2+((Math.random()*3)|0); j<m; j++)   // 著點旁邊濺開的細點
      shapes+=`<ellipse cx="${f(hx+rnd(-18,40))}" cy="${f(hy+rnd(-22,22))}" rx="${f(rnd(1.2,2.6))}" ry="${f(rnd(0.8,1.8))}"/>`;
    const id='vg'+Date.now().toString(36)+k, mk='vm'+Date.now().toString(36)+k;
    const s=document.createElement('div'); s.className='venom-slime';
    s.innerHTML=`<svg viewBox="0 0 200 80" preserveAspectRatio="none"><defs>`+
      `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgb(70,150,36)"/><stop offset=".3" stop-color="rgb(110,196,62)"/><stop offset="1" stop-color="rgb(150,226,100)"/></linearGradient>`+
      `<linearGradient id="${mk}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".25"/></linearGradient>`+
      `<mask id="${mk}"><rect width="200" height="80" fill="url(#${mk}g)"/></mask></defs>`+
      `<g opacity=".88" mask="url(#${mk})" fill="url(#${id})">${shapes}</g>`+
      `<path d="M${f(hx-hr*0.6)} ${f(hy-hr*0.35)} Q${f(hx+20)} ${f(hy-hr*0.55)} ${f(hx+rnd(40,70))} ${f(hy-hr*0.2)}" stroke="rgba(235,255,215,.45)" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`;   // 一道沿雨向的反光
    const sz=rnd(58,92);   // 盤寬的 58～92%（長條形，高度只有寬的四成）
    s.style.width=f(sz)+'%';
    s.style.left=f(rnd(-12, 100-sz*0.75))+'%';
    s.style.top=f(rnd(-6, 88))+'%';
    s.style.setProperty('--vr', f(rnd(8,24))+'deg');   // 跟毒雨同向：往右略下（毒雨 7°～24°）
    s.style.animationDelay=(k*0.09).toFixed(2)+'s';
    grid.appendChild(s);
  }
}
/* 盤面上的毒液全部淡掉拿走（被 A 打到時，見 enemyAttack）。清盤那條不必走這裡 —— 盤面重建就一起消失了。 */
function clearVenom(){
  document.querySelectorAll('#grid .venom-slime').forEach(e=>{ e.classList.add('venom-off'); setTimeout(()=>e.remove(), 260); });
}
/* ══ 斷連擊＝失誤發生的那一刻（12-03 Ray：「斷連擊判定應該要即時」）══
   點錯／延時觸發／攻擊圈沒擋下來落下 ⇒ 當下就斷，不等動作片（可能排在別支後面）真的打到。
   enemyAttack 進門（還沒延後之前）與 defense 的收圈各叫一次；真的扣血那一刻原本那幾行照跑（冪等）。
   聖徒化期間 combo 不斷（-1016）、共鬥／惡夢化的分流照舊 —— 這裡只把「何時」提前，「斷什麼」與原本那幾行一致。 */
function breakCombo(){
  saint.resetSaintCombo();
  if(!state.saintMode){ state.combo=0; state.counterStreak=0; }
  if(!state.coopMode && !state.niMode){ state.critCombo=0; state.boardClean=false; }
}
let owedMiss=null;   // 欠著的 M（見 enemyAttack 的延時／點錯動畫那一段）；stopAll 清，另有 8 秒過期保險
let _tossMute=false;
/* 被掐住吸血時延時／點錯（卡上 suck.adMul，12-31 A.L.「米夏吸血時md會造成3倍傷害 也要有受傷音效」）：不演 D／M 片，當場扣 N 倍；受傷音、紅閃、震動照走，跳出扣的數字 */
/* 抓住型攻擊被打掉的最後一槍（2027-01-01 A.L.，modules/atkshoot.js 叫）：卡上 `suck.crit` ＝清盤爆擊同一套演出與倍率（12-31 A.L.「把吸血打掉的那一擊也要出爆擊特效跟傷害」） */
function grabBreak(x, y){
  if(!enemy.suckCrit()){ enemy.suckRelease(); return; }
  const r=$('top').getBoundingClientRect();
  bulletTime(()=>{ perfectCritFx({ lx:x-r.left, ly:y-r.top }); enemyDamage(Math.round(hitDamage()*(PC().mul||2)), true, false, 'basic'); enemy.suckRelease(); });
}
function suckHurt(dmg, kind){ const k=enemy.suckMul(); if(!k) return false; const d=Math.round(dmg*k); floatDmg('-'+d, '50%', '40%', true); enemyAttack(d, kind, undefined, true); return true; }
function enemyAttack(dmg, kind, saintAmt, _rainLanded){
  /* ADM 輪換（12-07 Ray 守墓者墓穴突襲型：「已中m的話 如果再m就d」）：血手印還在畫面上（M 已打到、還沒清）⇒ 這一下點錯當延時 D 演、照 D 的傷害 */
  if(kind==='wrong' && !_rainLanded && !_cryptHit && enemy.handsOn()){ kind='delay'; dmg=delayDamage(); }
  coffin.veilWarm();   coffin.warm();   // 有棺封的怪：第一次挨打就預熱 27 張棺圖（冪等）
  /* ══ 遠影 D（卡上 farD，12-03 Ray 王座徘徊者空戰覺醒態）══
     延時倒數跑完 ⇒ 不當場扣血：龍振翅飛出畫面、在極遠方化成黑影帶飛機雲（state.farPhase）——
     這段期間無敵（enemyDamage 擋）、不出攻擊圈（assaultSuppressed 擋）；點對數字照常重置延時倒數。
     延時倒數再跑完 或 點錯 ⇒ 從頭部橫掃光線：扣血＋一擊清盤；遠影期間清完一盤（沒點錯）⇒ 往左飛走＝防禦成功。 */
  /* 光點還亮著時（卡上 orbAssault，12-03 Ray：「光球出來以後如果 m 的話就直接發射一顆 如果 D 的話就齊射」）：
     點錯 ⇒ 不演 M，最早那一顆光點直接射；延時 ⇒ 不進遠影，所有光點齊射（延時倒數重算）。扣血由光束打到那一刻（defense.landAssault）結算。 */
  if(!_rainLanded && !_farLand && (kind==='wrong' || kind==='delay') && ((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).orbAssault && !state.farPhase){
    if(defense.fireOrbs(kind==='wrong' ? 1 : Infinity) > 0){ if(kind==='delay') resetIntervalDeadline(); return; } }
  if(!_farLand && ((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).farD){
    if(state.farPhase && (kind==='delay' || kind==='wrong')){ if(!state.farBeaming){ state.farBeaming=true; enemy.farBeam(dmg, kind); } return; }
    if(kind==='delay' && !state.farPhase && !state.over && state.enemyHp>0){ defense.clearThreat(); setFarPhase(true); state.farBeaming=false; enemy.farStart(); resetIntervalDeadline(); return; }
  }
  if(!_rainLanded && !_scriptedAtk && (kind==='delay'||kind==='wrong') && enemy.seedIntercept(kind, dmg, (d,k)=>{ if(!state.over) enemyAttack(d,k||'delay',undefined,true); })){ breakCombo(); return; }   // 寄生種子（12-15 A.L.）：蔓生中 D／M 記帳、花枯瞬間突襲一次結算；平時 D＝突襲、M＝天外種子
  /* 斷連擊＋取消完美清盤＝觸發當下判一次（12-03 Ray：「斷連擊判定應該要即時 同時影響完美清盤」）。
     `_rainLanded`＝這一下是延後結算回來的（鱗雨／毒液／動作片打到／defense 收圈後的 A）—— 觸發時已經判過，結算時**不再判**：
     不然 M／A 排隊晚幾秒才打到，會把失誤之後新打出來的連擊、甚至下一盤的完美清盤一起斷掉（罰兩次）。 */
  if(!_rainLanded) breakCombo();
  if((kind==='delay' || (kind==='wrong' && ((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).mWipe)) && !_rainLanded) adWipe(kind);   // 12-19 D 一觸發就清盤（片子在下面同一拍開播，新盤等它演完）
  /* 點錯＝注視一閃（12-18 夢魘米夏，卡上 missStare）：不扣血、不播動作，破防值歸零；連擊照斷 */
  if(kind==='wrong' && !_rainLanded && !_scriptedAtk && !state.saintMode && !state.niMode && enemy.missStare()){ resetEnergy(); breakZeroFloat(); saint.resetSaintCombo(); hap.hit(); if(T.hintNextCell) hintCurrentCell(); return; }
  /* 卡上 `hitPlain:true`（ver -2446，樹寄生石龍；Ray：「玩家受擊…畫面震動，不用其他受擊效果」）：
     主動攻擊（assault／擋一半 block）打到時只震畫面 —— 受擊特效、紅閃、受擊音都不放（龍自己衝過畫面就是那一擊）。 */
  /* -2449（Ray：「我說了攻擊不用另外給受擊效果」「點錯或延時龍會往後噴鱗片，然後鱗片雨刮過受擊，畫面抖動」）：
     點錯／延時也一樣不放受擊特效 —— 改演龍噴鱗片＋鱗片雨（enemy.skyScaleRain），只留畫面抖動。 */
  const _feather = (kind==='delay'||kind==='wrong') && !!((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).featherBlock;   // 羽蛇 D／M＝羽毛封窗（ver -2792）：同鱗雨，不放受擊特效、延到羽毛貼上那一刻扣血
  const _plain = _farLand || !!((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).hitPlain || _feather
    || ((kind==='assault'||kind==='block') && enemy.takeIssenHit());   // 一閃那一刀（-2643，Ray：「不要有其他的受擊特效」）：同 hitPlain，只留震動
  let _crashMute=(_crashHit && !!(((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).coffinVeil||{}).beamSe) || !!((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).noHitFx;   // 卡上 noHitFx（12-06 Ray「為什麼還是有齒痕受擊特效」）：這隻怪任何一擊都不出舊受擊音／受擊圖／紅閃（震動、煙塵、片子自己的音照舊）   // 12-06 Ray「光束音效要上啊 原本的受擊特效跟受擊音都拿掉」：光束破棺那一下不出受擊音、受擊特效、紅閃（光束音在開播時已響）
  if(_cryptHit) _crashMute=true;
  if(_tossMute) _crashMute=true;   // 夢魘米夏甩回彈片（12-18）：音效與彈孔由 enemy.tossTracers 演
  if((kind==='assault' || kind==='block') && !_cryptHit && cryptCfg()) _crashMute=true;   // 12-07 Ray「A不要再有受擊音跟受擊特效」：墓穴突襲型的 A 命中只留震動，緊接著就是突襲片
  if(kind==='assault' && !_cryptHit && !_crashHit && cryptCfg() && !state.cryptRush) dmg=0;   // 12-08 Ray「墓襲命中不應該扣血」：A 命中只發動墓穴突襲，血只在破碎那一刻照殘格扣
  if(kind==='wrong' && !_cryptHit && enemy.missNoDmg()){ dmg=0; _crashMute=true; }   // 12-07 Ray「鬼魂撲擊沒有傷害」：守墓者墓穴突襲型的 M 不扣血、不出受擊特效（懲罰＝血手印擋反擊）
  /* -2450（Ray：「噴鱗跟鱗雨要有一點時間差，鱗雨時才受擊」）：先噴、隔一拍鱗雨刮過，這一擊（扣血、計數、畫面抖動）延到鱗雨那一刻 */
  if(_plain && (kind==='delay'||kind==='wrong') && !_rainLanded){
    const wait=_feather ? enemy.featherBurst() : enemy.skyScaleRain();
    if(wait>0){ const f=atkShoot.track(); f.wait(wait); setTimeout(()=>f.run(()=>{ if(state.over) return; enemyAttack(dmg, kind, saintAmt, true); }), wait); return; }
  }
  /* 卡上 `delayVenom:true`（ver -2533，蜈蚣）：延時＝噴毒 → 一秒後毒液刷過全畫面那一刻才扣血，並污損數字盤（清盤才解除） */
  const _venom = kind==='delay' && !!((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).delayVenom;
  if(_venom && !_rainLanded){
    venomImgs();   // 先暖九張潑痕圖：毒雨到之前約一秒，圖已經在快取裡
    const wait=enemy.venomSpit();
    if(wait>0){ const f=atkShoot.track(); f.wait(wait); setTimeout(()=>f.run(()=>{ if(state.over) return; enemyAttack(dmg, kind, saintAmt, true); }), wait); return; }
  }
  if(_venom){ venomBoard(); dmg=0; }
  /* A／D 互換模式（12-06 守墓者，state.adSwap）：石棺的效果跟著片子走 —— A 放飛起掉棺（上棺、不扣血）、D 放射棺（下棺、扣血）。撞破石棺（_crashHit）不換。 */
  const ck = (state.adSwap && !_crashHit) ? (kind==='assault' ? 'delay' : kind==='delay' ? 'assault' : kind) : kind;
  if((ck==='delay'||ck==='wrong') && coffin.veilEnabled(ck)){ dmg=0; if(((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).coffinVeil && GAME_CONFIG.enemies[state.currentEnemyKey].coffinVeil.beamSe) _crashMute=true; }   // 12-06 Ray「把舊的受擊音跟特效拿掉」：數不清落上棺那一下不出受擊音／受擊圖／紅閃   /* 12-06 Ray「上棺是不扣血的 破牆才扣 下棺只要被命中就扣血」：敵窗石棺（D／M 落棺）本身不扣血，扣血只在 crash（破牆，kind='assault'）；下棺＝A 命中照扣 */   // -2541 Ray：「毒液不扣 hp」—— 懲罰就是盤面被污損；計數、震動、受擊音照走
  if(kind==='assault' || kind==='block'){ clearVenom(); enemy.clearFeathers(); }   // -2792 Ray：羽毛「被攻擊才會被吹走」（同毒液）   // -2541 Ray：「毒液被 A 攻擊就會消失」—— 主動攻擊打到（含擋一半）那一刻盤面的毒液全清
  /* 12-06 Ray（數不清）「上棺存在時不論 ADM 都是播光束破棺」：上棺在場 ⇒ 這一下 D／M 不演自己的片、不扣自己的血，改成光束破棺（扣血在破棺那一格） */
  if(!_rainLanded && !_scriptedAtk && !_crashHit && (kind==='delay'||kind==='wrong'||kind==='assault'||kind==='block') && coffin.veilBeamNow()) return;
  /* 延時／點錯的動畫（ver -2472，config.ENEMY_DELAY）：先演、劈到那一格才扣血（同上一段的延後法） */
  let _missAbsorbed=false;   // 12-03 第 2 條：這一下點錯被正在播的 A／D 吸收（不排 M）
  if(!_plain && (kind==='delay'||kind==='wrong') && !_rainLanded){
    /* -2496 Ray「攻擊播放時延時先到的話就消掉攻擊圈，所以不會兩動畫衝突」：有動作動畫的怪，延時先到 ⇒ 場上的攻擊圈全消
       （12-03 定為 A、D 互相取消的一半；另一半「A 先到 ⇒ D 倒數歸零」在 defense.releaseAssault） */
    /* D 爪擊循環期間點錯＝推一爪（12-14 A.L.：「在d播放的期間m的話加速攻擊 每m一次推一次」）：這一下就是那一爪（受擊＋扣血由 clawHit 走），不另外結算 M */
    if(kind==='wrong' && suckHurt(dmg, 'wrong')){ saint.resetSaintCombo(); return; }
    if(kind==='wrong' && enemy.suckPush()){ saint.resetSaintCombo(); return; }
    if(kind==='delay' && enemy.hasActionClips()) defense.clearThreat();
    if(ck==='delay' && !_scriptedAtk) coffin.veilArm(ck);   // 敵窗石棺：D 一出手就撤圈、停排程到棺破（12-05 Ray）
    /* ══ 欠著的 M（12-03，Ray：「A 的時候如果 M 了就會欠著 不管 M 幾次就放一次動畫 但是效果與傷害一次結算 此為通用規則」）══
       M 從觸發到真的打到那一格之間（含排在 A 後面等的那一段）再點錯 ⇒ 不另播一支，傷害與聖徒推進累加進同一筆，打到那一刻一次結算（召喚等效果也只一次）。 */
    if(owedMiss && (!enemy.missPending() || performance.now()-owedMiss.t>8000)) owedMiss=null;   // 那一支 M 已經不在了（打死／換怪＝作廢，12-03 Ray：「打死就作廢」）   // 保險：那一支被清掉（換怪／倒地）沒有叫到 onHit ⇒ 過期作廢，不讓之後的點錯永遠併進一筆不會結算的帳
    if(kind==='wrong' && owedMiss){ owedMiss.dmg+=dmg; owedMiss.saint+=(saintAmt!=null ? saintAmt : state.playerMax/SAINT_ADVANCE_DIVISOR); owedMiss.n++; return; }
    /* 12-05 Ray「動畫播放中連續點錯就累加 不重覆播動畫」：M 已經打到、還在播（後半段）⇒ 不再排一支 M，這一下當場結算（卡上 missHeal 照算） */
    if(kind==='wrong' && !owedMiss && enemy.missPlaying()){ enemy.boardFxNow('miss'); missHealNow(1); enemyAttack(dmg, 'wrong', saintAmt, true); return; }
    /* 12-03 Ray 過的第 2 條：A 或 D 正在播（或排著）時點錯 ⇒ 不排 M 動畫，當下結算（扣血、受擊、碎盤都現在；不跟 A／D 互相取消） */
    if(kind==='wrong' && enemy.adBusy()){ enemy.boardFxNow('miss'); _missAbsorbed=true; if(_absorbFlipSeq!==enemy.adSeq()){ _absorbFlipSeq=enemy.adSeq(); adSwapFlip(); } }   // 被 A／D 吸收的 M 也翻面（12-06）；同一支 A／D 片裡連點錯只翻一次
  }
  if(!_plain && (kind==='delay'||kind==='wrong') && !_rainLanded && !_missAbsorbed){
    if(kind==='wrong'){ owedMiss={ t:performance.now(), dmg, saint:(saintAmt!=null ? saintAmt : state.playerMax/SAINT_ADVANCE_DIVISOR), n:1 };
      enemy.boardFxNow('miss'); }   // 第 1 條：盤面效果（碎盤）在點錯當下就發生，動畫只負責演
    const hitNow = kind==='wrong'
      ? ()=>{ const o=owedMiss; owedMiss=null; if(state.over || !o || state.enemyHp<=0) return; missHealNow(o.n); adSwapFlip(); enemyAttack(o.dmg, 'wrong', o.n>1 ? o.saint : saintAmt, true); }
      : ()=>{ if(state.over || state.enemyHp<=0) return; enemyAttack(dmg, kind, saintAmt, true); if(enemy.delayWipes()){ wipeBoard(); resetIntervalDeadline(); } };   // 片上寫 wipe＝打到那一格整盤碎掉（12-17 米夏 D）
    const f=atkShoot.track(), wait=enemy.playActionClip(kind==='wrong' ? 'miss' : 'delay', null, { onHit:()=>f.run(hitNow), boardDone:kind==='wrong' });   // 點錯播 M（沒有 M 的怪 clipFor 會借延時那一支，ver -2524）；12-03 ADM 排隊：扣血由 enemy 在真的打到那一刻叫 hitNow
    f.wait(wait);
    if(wait>0) return;
    if(kind==='wrong') owedMiss=null;   // 沒有動作片（當場結算）＝沒有欠
  }
  if(kind==='wrong' && !_plain) missSpawnNow();
  if(!_rainLanded) saint.resetSaintCombo();   // 受擊／點錯／逾時 → 連擊斷（九階「源泉」，ver -707）；延後結算的不再斷（入口已判，12-03）
  /* 卡上 `delayEmpowers`（ver -2525，安雅光翼：「爆炎是 D，下一發攻擊會 200% 傷害」）：
     延時落地 → 下一發主動攻擊（含擋一半）傷害 ×N，用掉就歸 1。 */
  if((kind==='assault' || kind==='block') && state.enemyNextAtkMul>1){ dmg=Math.round(dmg*state.enemyNextAtkMul); state.enemyNextAtkMul=1; enemy.setEmpowered(0); }
  if(kind==='delay'){ const _ce=(GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}; if(_ce.delayEmpowers>1){ state.enemyNextAtkMul=_ce.delayEmpowers; enemy.setEmpowered(_ce.delayEmpowers); } }
  /* ⚠⚠ **失誤之後指一下正確的格子**（ver -717，Ray 指定）。掛在**這一支**是因為
     大絕／延時／按錯／格擋四條扣血路徑全部經過它 —— 守一次就全吃到（鐵律 8），
     與上面那兩行（震動、連擊歸零）同一個理由。
     ⚠ 擺在 `timeAttack` 的守門**之前**：打靶不扣血、那一支會提早 return，
       但「點錯了指一下」在打靶一樣成立（那裡的代價是秒數不是血）。
     ⚠ 走既有的 `hintCurrentCell`（即死防禦續命導航／惡夢化發動同一支，鐵律 8）——
       它自己會擋掉聖徒化（那一盤可以亂點，指一格反而誤導）、擋掉演出中與敵已死。 */
  if(T.hintNextCell) hintCurrentCell();
  /* ⚠ 計時挑戰：靶子**不攻擊**（ver -396）。守在這裡是因為所有會扣玩家血的路徑
     （大絕／延時懲罰／按錯懲罰／格擋）都經過這一支 —— 守一次就全關掉（鐵律 8）。
     ⚠ `hitPenaltySec`（ver -858，蕃茄人11號）：被大絕**打中**＝碼表加秒
       （同按錯那一套的 runElapsedMs 帳＋浮字）；**格擋成功不罰**（防住了）。 */
  if(state.timeAttack){
    const hp3=state.timeAttack.hitPenaltySec;
    if(hp3>0 && kind==='assault'){
      state.runElapsedMs += Math.round(hp3*1000);
      const se=state.timeAttack.se;
      if(se && asset(se)) SFX.play(asset(se), sfxGain(se)); else SFX.wrong();
      floatDmg('+'+hp3+'s', '50%', '46%', true);
    }
    return;
  }
  /* 受到敵人主動攻擊 → 震一下（ver -398，Ray 指定）。⚠ 守在這裡就涵蓋了所有扣血路徑
     （大絕／延時／按錯／格擋），與這一支「唯一入口」的定位一致（鐵律 8）。 */
  if(!_cryptHit) hap.hit();
  /* 受擊＝連擊歸零（ver -522，Ray：「只要受擊就歸0」）。
     ⚠⚠ ver -527 修：-522 的插入錨點「if(state.saintMode){」在檔案裡第一次出現
       是 markNext（**每一次點擊**都跑）—— 連擊每點先歸零再 +1 ＝「計數永遠在 1」
       （Ray 連報兩次）。守在這裡才是「受擊」的唯一入口。
     ══⚠⚠⚠ **聖徒化期間敵人的攻擊不中斷連擊**（ver -1016，Ray：「combo 不會被
       中斷喔，終焉星的效果是完全免傷」）══
       聖徒化期間受擊本來就**不扣血**（基礎免傷），Lv8「負行星」再讓它**不推倒數槽**
       —— 那一擊唯一還剩下的作用就是「把你的連擊打斷」，而那與「免傷」自相矛盾。
       實際的後果也很嚴重：鹿主那種高頻攻擊（`ult` 4 連發 ＋ `assault` 每 0.35 秒）
       會讓連擊永遠停在 0~1，於是**吃連擊的東西整組失效** ——「先鋒星」的 150% 疊傷、
       Lv9「終焉星」（-1015 之前的守門是 `combo>=2`）全部沒作動，
       而且畫面上沒有任何錯誤訊息（Ray：「終焉星效果沒發動啊」）。
       ⚠ **只擋敵人打的那一下**：點錯與反應逾時**照樣**歸零（`saint.saintTap` 與
         `startSaintReactTimer` 自己歸零）—— 那是玩家的失誤，不是免傷管得到的事。
       ⚠ 惡夢化（`niMode`）**不吃這一條**：那一段的血條是她自己的代價，
         Ray 沒說要改，不要順手一起給。 */
  if(!state.saintMode && !_rainLanded){ state.combo=0; state.counterStreak=0; }  // 斷 combo＝赤爪星的連續反擊中斷（ver -2007）；延後結算的不再斷（12-03）
  if(state.over) return;
  /* ══ 玩家失誤／受擊 → 敵人回血（ver -1858，Ray 的羅賽爾稿：「慈愛的殘像：玩家點錯／受擊／超時受攻擊時，
     敵回血 10%」）══ 卡上的 `healOnFault`（enemy.setEnemy 搬進 state）。守在這個唯一入口，四條扣血路都吃到（鐵律 8）。
     ⚠ 敵已死（overkill 中）不回：那時候牠已經倒了。 */
  if(state.enemyHealOnFault>0 && state.enemyHp>0 && state.enemyHp<state.enemyMax){
    const add=Math.max(1, Math.round(state.enemyMax*state.enemyHealOnFault));
    state.enemyHp=Math.min(state.enemyMax, state.enemyHp+add);
    floatDmg('+'+add, '50%', '22%', false, 'heal');
    updateBars();
    enemy.spawnHealFx();   // RPG 補血特效（ver -2696）
  }
  /* ══⚠⚠ `kind` 有**兩個用途**，ver -600 之後不再是同一個值（ver -619 修）══
     · **計數**（評價的失誤秒數）要分得出「打中了」與「擋下一半」→ 'assault' / 'block'
     · **演出**（音效、受擊特效）分法不同 —— 見下面那一段。
     ⚠ 這是 ver -600 留下的破口：那一版把格擋的呼叫由 'ult' 改成 'block' 卻沒有
       別名，於是 `curEnemySound['block']`／`hitFx['block']` 全部查不到 ——
       格擋的敵攻擊音沒了、受擊特效退回預設的三爪。
     ⚠ ver -932 起 `'ult'` 這個 kind **已經不存在**（Ray：「ult 歸 ult 不要混用」）：
       一般主動攻擊一律 `'assault'`，`'ult'` 只保留給**血量門檻的特殊波**，
       而那是**受擊特效**的分類、不是計數的分類。 */
  /* ══⚠⚠ **受擊特效四分**（ver -932，Ray：「受擊有四種狀況：延時／按錯／攻擊 assault／
     大絕 ult」）══ `kind` 是**計數**用的（assault／block／delay／wrong），
     受擊特效另外分四格：延時／按錯／一般攻擊／門檻波的大絕。
     ⚠ 「這一顆圈是不是門檻波」只有 defense 算得出來（鐵律 7），這裡只**讀**
       它發佈的 `state.lastAssaultUlt`；擋一半（block）也是同一顆圈，所以一起吃。
     ⚠ 卡上沒寫 `hitFx.ult` ＝ **退回 assault**（見 enemy.showHitFx）——
       六十張卡不必為了這一版全部補一格。 */
  const fxKind = (kind==='delay' || kind==='wrong') ? (enemy.singleAttackAnim(kind) ? 'assault' : kind)   // 只有一支攻擊動畫的怪：延時／點錯照攻擊那一套（ver -2678）
               : (state.lastAssaultUlt ? 'ult' : 'assault');
  /* 這一擊的震動力道（ver -3007）：卡上 `hitShake:{assault|block|delay|wrong:'heavy'}`（空賊船的砲擊），沒寫＝一般。 */
  const _airCrash = state.shipBattle && (kind==='assault' || kind==='block');   // 空戰主動攻擊撞上船：音只放空戰撞擊組（enemy.showHitFx 裡放），原本的受擊音拿掉（12-03 Ray：「原本的受擊音拿掉」）
  const _shk = (((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).hitShake||{})[kind] || (_airCrash ? 'heavy' : null);   // 空戰：敵人的主動攻擊撞上船＝撞擊系 ⇒ 重震（12-03 Ray：「撞擊系的攻擊畫面震動都要大一點」「全部空戰敵都套」）；卡上 hitShake 寫了的照卡
  /* ══ 共鬥（Predator's Pack，ver -803）══ 無敵：不扣血、不記失誤、無延時懲罰；
     敵攻擊自動完美反擊（全額）。點錯（kind==='wrong'）只吃「不受擊」，不反擊
     （縮短窗口由 tap 的 coopMode 分支做）。放在計數之前 → 期間一律不算失誤。 */
  if(state.coopMode){
    /* ⚠⚠ **延時懲罰也扣一秒**（ver -976，Ray：「玩家受擊會扣一秒（失誤或延時）」）——
       -803~-975 只有點錯會縮短（那一支在 `tap` 的 coopMode 分支）。
       份量讀卡上的 `coop.wrongShortenSec`（同一個數字，鐵律 7）。 */
    if(kind==='delay'){
      const _c=(GAME_CONFIG.partners&&GAME_CONFIG.partners[state.pickedPartner])||{};
      saint.coopShorten((_c.coop&&_c.coop.wrongShortenSec)||1);
    }
    const sk0  = enemy.actHitSe(fxKind) || state.curEnemyHitSe || hitFxSe(state.curEnemyHitFx, fxKind);   // 群戰成員自己的受擊音優先（-2651）   // 卡上 hitSe 優先（ver -1881）
    if(sk0 && !_plain && !_airCrash && !_crashMute) playHitSe(sk0);
    screenShake(_shk);
    if(!_plain && !_crashMute) crashAwareHitFx(fxKind);
    if(!_plain && !_crashMute){ $('redFlash').style.opacity=.35; setTimeout(()=>$('redFlash').style.opacity=0,120); }
    /* ⚠ 反擊已移到**黃圈生成那一刻**（ver -822，Ray：「敵人出黃圈瞬間就反擊」）——
       由 defense.spawnThreat 呼叫 weapon.coopCounter，敵大絕根本發不出來。所以這裡
       只保留**無敵**（不扣血、不記失誤）當保險，不再在攻擊落地時反擊（免得雙重反擊）。 */
    return;                          // 無敵：不扣血、不記失誤
  }
  /* ══⚠⚠ **失誤計數**（ver -619（-893 前用詞） 補）══ ver -600 定了 `penAssault`／`penBlock`／`penDelay`
     這三個欄位、結算也在讀它們，**但從來沒有人 ++** —— 於是新評價的懲罰秒數
     永遠只有「點錯」那一項，挨大絕／格擋／延時全部免費。
     （那就是「用滑鼠點都可以每場 S」的真正原因，timeK 一路被推到 550 也壓不住。）
     ⚠ 守在這裡＝所有扣血路徑的唯一入口（鐵律 8）。
     ⚠ **腳本演出的擊數不算**（劇情殺三連擊）：那不是玩家的失誤，同 `_scriptedHits`。
     ⚠ 放在聖徒化分支**之前**：聖徒化期間挨打不掉血，但那一擊照樣把倒數槽推短，
       仍是失誤。 */
  if(!_scriptedAtk){
    if(kind==='assault'){ state.penAssault++; }   // 赤爪星的中斷改由「斷 combo」統一處理（ver -2007，見上面那一行）
    else if(kind==='block') state.penBlock++;
    else if(kind==='delay') state.penDelay++;
    // 'wrong' 由 state.wrongTaps 記（點錯那一支自己的計數），不重複記
  }
  /* 敵攻擊音（ver -800）：**綁在 hitFx 的 type 上**——同一格的受擊特效與音效是一組
     （HITFX 那張表：type→{base 視覺, se 音效}）。卡上不再有 `sound` 欄位，改 hitFx
     的 type 就連特效帶音一起換（Ray 定案）。block 讀 ult（fxKind 已折）。 */
  const sk  = enemy.actHitSe(fxKind) || state.curEnemyHitSe || hitFxSe(state.curEnemyHitFx, fxKind);   // 群戰成員自己的受擊音優先（-2651）   // 卡上 hitSe 優先（ver -1881）
  if(sk && !_plain && !_airCrash && !_crashMute) playHitSe(sk);   // 受擊層增益（全域響度階層見 tuning.sfxGain）
  if(state.saintMode){
    // 聖徒化期間敵攻擊不扣血：改推進倒數槽（推滿＝OBE）。視覺（震動/受擊特效/紅閃）留在 combat，
    //   倒數槽推進交由 saint.saintAdvance（內部走 HP API healPlayer，滿則觸發 OBE）。
    //   推進量：一般受擊＝playerMax/SAINT_ADVANCE_DIVISOR（≈+1s）；格擋由呼叫端傳 saintAmt（≈+0.5s）。
    const amt=(saintAmt!=null)?saintAmt:(state.playerMax/SAINT_ADVANCE_DIVISOR);
    screenShake(_shk);                   // 畫面震一下（ver -593）
    if(!_plain && !_crashMute) crashAwareHitFx(fxKind);
    if(!_plain && !_crashMute){ $('redFlash').style.opacity=.8; setTimeout(()=>$('redFlash').style.opacity=0,120); }
    /* ══ 「終焉星」（諾薇兒 Lv9，ver -971）：**被攻擊不推進倒數槽** ══
       演出（震動／受擊特效／紅閃）與失誤計數照走 —— 只是不推槽。
       ⚠ 只擋**敵人的攻擊**（含格擋那一半，兩者都走這條路）；點錯與反應逾時
         照舊推進（那兩支在 `saint.js` 自己叫 `saintAdvance`）—— Ray 的卡寫的是
         「被攻擊不增血」。 */
    if(!prog.girlHas(state.pickedPartner,'saintNoHitAdvance')) saint.saintAdvance(amt);
    return;
  }
  /* ══⚠⚠ **惡夢化期間也一樣不扣「原始傷害」**（ver -691，Ray：「夢魘時被攻擊血掉得
     好像比聖徒化快很多？讓兩邊因受擊所減少的持續時間一致」）══
     那條倒數槽的單位雖然是血，但它量的是**時間** —— 直接扣敵人的攻擊力，
     一發大絕（22）在 12.8 秒的槽上就吃掉 2.9 秒，而聖徒化的同一發只吃 1 秒；
     而且它會隨**敵人的攻擊力**變動（換一隻怪手感就不一樣）。
     ⚠ 作法：把「這一發值多少秒」交給 saint 換算（`saint.niHitSeconds`），
       兩邊用**同一個秒數**（`saintPassiveHealSec / saintAdvanceDivisor`；格擋照舊減半）。
     ⚠ 演出（震動／受擊特效／紅閃）與計數（penAssault…）照走 —— 只換「掉多少」。 */
  if(state.niMode){
    const sec = (saintAmt!=null)
      ? (saintAmt / (state.playerMax/SAINT_PASSIVE_HEAL_SEC))   // 格擋那一半：換算回秒
      : (SAINT_PASSIVE_HEAL_SEC / SAINT_ADVANCE_DIVISOR);
    screenShake(_shk);
    if(!_plain && !_crashMute) crashAwareHitFx(fxKind);
    if(!_plain && !_crashMute){ $('redFlash').style.opacity=.8; setTimeout(()=>$('redFlash').style.opacity=0,120); }
    saint.nightmareHit(sec);
    return;
  }
  if(!_crashMute) SFX.hit();                         // 受擊撞擊音
  if(!_rainLanded){ state.boardClean=false;            // 受擊 → 本盤取消清盤破防獎勵（延後結算的不再取消：入口已判，不能罰到下一盤，12-03）
  state.critCombo=0; }                 // 受擊中斷：暴擊連擊歸零（延時懲罰/按錯重擊/大絕/格擋掉血皆經此路徑）
  state.hitsTaken++;                 // 評價受擊數（此路徑＝真實掉血；=0 即無傷 gate）
  if(charmHas('revengeCrit')) state.charmRevenge=true;   // 掛飾 C09 復仇手鍊：受擊上膛（ver -2505）
  state.enemyHitsTaken++;            // 這一隻的受擊數（九階「方舟」，ver -708）
  /* 真實受擊 → 整場無傷旗標取消。⚠ **腳本演出的那幾擊不算**（劇情殺三連擊，
     ver -620（-893 前用詞），Ray：「如果玩家除此之外無傷的話一樣記無傷」）—— 同 `_scriptedHits`
     從 `hitsTaken` 扣掉的作法，兩者要一致，不然畫面上標了無傷、旗標卻是假的。 */
  if(!_scriptedAtk) state.flawlessRun=false;
  /* ══ 免傷窗（ver -740，Ray：「免傷仍算受擊，只是不扣血」）══
     即死防禦／生命歸還開的那扇窗（partner.immuneActive）——
     受擊計數、破無傷、失誤折秒、震動特效**全部照走**（上面一行都沒跳過），
     只有扣血這一行不做。與鎖血同一個位置、同一個理由：手感不失真。 */
  const immune = partner.immuneActive();
  if(immune && dmg>0) floatDmg((L.battle.immune||i18nT('免傷')),'50%','46%',true);
  // 鎖血（管理人測試，ver -463）：只擋掉血這一行——上面的特效/計數照走，手感不失真
  if(!_scriptedAtk) dmg=atkShoot.soften(dmg);   // 攻擊演出中開的槍（2027-01-01）
  /* 酒「苦行者」（ver -3194）：受到的傷害 ×0.8。只在真的扣血這一行乘（聖徒化／惡夢化的槽不受影響）。 */
  if(dmg>0){ const _dm=prog.drinkMul('dmgTaken'); if(_dm!==1) dmg=Math.max(1, Math.round(dmg*_dm)); }
  if(dmg>0 && !_scriptedAtk){ const _v=enemy.seedSurge(); if(_v>0){ dmg+=_v; floatDmg('-'+_v,'14%','80%',false,'vinedmg'); } }   // 寄生中又被打中：藤跳兩格＋額外傷害（12-15）
  if(!state.hpLock && !immune && !(enemy.actsHeld() && !_scriptedAtk)) state.playerHp=Math.max(0,state.playerHp-dmg);   // CI 期間 HP 鎖定（12-18 A.L.「不能在 ci 期間被打死」）
  /* 敵人卡的 hitVoice（ver -1920，尼莫）。⚠ 點錯（`wrong`）不出聲（ver -1926，Ray：「會跟我方的點錯音混在一起」）。 */
  if(dmg>0 && !immune && !state.hpLock && kind!=='wrong' && !_crashMute) enemy.playHitVoice();
  updateBars();
  tutorial.onHpChange();             // 血量觸發（ver -599）：玩家這一側（`php:N`）
  if(!_plain && !_crashMute) crashAwareHitFx(fxKind);           // 依 kind 播放該怪對應受擊特效（'block' 讀成 'ult'）
  if(!_plain && !_crashMute){ $('redFlash').style.opacity=.8; setTimeout(()=>$('redFlash').style.opacity=0,120); }
  screenShake(_shk);                     // 畫面震一下（ver -593，取代原本只抖敵人立繪那一版）
  /* 棺封（卡上 coffinSeal）：A（主動攻擊圈）**命中**（不是格擋）⇒ 一具石棺蓋住一整欄。
     12-06 Ray：「我明明設定是 A」—— 不限門檻波，半血前的一般 A 也封（門檻波本來就是 A）。 */
  if(ck==='assault' && !_scriptedAtk && !_crashHit && state.playerHp>0) coffin.sealOnHit();
  /* 墓穴突襲（gk_crypt，12-07 Ray「這個動畫是 a 命中以後才發生的」）：A 圈**命中**（不是格擋）之後才發動，
     受擊演出先走完一拍再蓋片子。聖徒化／夢魘化／共鬥／破防期間不發動（盤面不歸 combat 管）。 */
  if(kind==='assault' && !_cryptHit && !_scriptedAtk && !_crashHit && state.playerHp>0 && cryptCfg() && !state.cryptRush){
    clearTimeout(enemyAttack._crT);
    enemyAttack._crT = setTimeout(()=>{ if(!state.over && state.enemyHp>0 && state.playerHp>0) cryptStartForEnemy(); }, CRYPT_AFTER_HIT_MS);
  }
  /* 敵窗石棺（卡上 coffinVeil，12-05 Ray）：D／M 命中 ⇒ 石棺墜下蓋住敵窗，限時連點打爆 */
  if((ck==='delay' || ck==='wrong') && !_scriptedAtk && state.playerHp>0) coffin.veilOnHit(ck);
  if(state.playerHp<=0){ handlePlayerLethal(kind); }
}
/* ============================================================================
 *  致死判定鏈（統一入口）
 *  ---------------------------------------------------------------------------
 *  所有會扣玩家血的路徑（挨大絕 / 延時懲罰 / 按錯懲罰 / Defense 格擋）都經 enemyAttack，
 *  故致死判定集中於此單一 choke point。刻意偏離 reference：修正「玩家與敵人 HP
 *  同一攻防瞬間同時歸零時，勝利/overkill 搶先結算蓋掉戰敗」的競態——戰敗一律優先。
 *  （見 DECISIONS.md）
 *
 *  ⚠ 判定點刻意放在「未來即死防禦會插入的位置」：本輪 partner 為佔位、deathGuard
 *    恆不可用，實際行為＝致死即戰敗；下一輪接 partner 時只需讓 tryDeathGuard 回真、
 *    於其內把 playerHp 鎖 1，combat 這裡不必再改。
 * ========================================================================== */
function handlePlayerLethal(){
  // 1) 先問即死防禦（本場未用過才可用）。可用 → 已於 tryDeathGuard 內把 HP 鎖 1、續盤；
  //    這一擊若同時打死敵人＝1 HP 慘勝，照常由 clearBoard/tap 走 win（未上戰敗鎖）。
  if(partner.tryDeathGuard()) return;
  // 2) 教學戰不設戰敗：監察官「服了你了。重來！」→ 收段後整場教學重來（tutorial 接手）
  if(state.tutorialRun && tutorial.onPlayerDead()) return;
  // 3) 不可用 → 戰敗。先上鎖：即使同一瞬間敵人也歸零，win() 一律讓位（戰敗優先）。
  state.defeated = true;
  lose();
}

/* ══⚠⚠ **體力上限是算出來的，不是常數**（ver -953，Ray：「HP 上限＋40 是一輪內」）══
   `state.playerMax` 原本在 state.js 載入時就等於 `tuning.playerHp` —— 那是**模組常數**，
   而料理是遊戲**中途**吃的，快取住的話要重整頁面才生效（同主槍強化 `gunTune` 那個坑）。
   ⚠ 所以每次開戰重算一次，計算點只有這一支（鐵律 7/8）：
       上限的**式子**住在 `progress.playerMaxHp()`（鐵律 7），這一支只負責把它寫進 state。
   ⚠ 只在**重置血量的那兩處**呼叫（startGame／新場）：戰鬥中途改上限會讓血條跳。 */
export function refreshPlayerMax(){
  state.playerMax = prog.playerMaxHp();   // 計算點只有 progress.playerMaxHp 一支（鐵律 7）
  return state.playerMax;
}

/* ============================================================================
 *  統一改血 API（Part A · 見 DECISIONS.md D3）
 *  ---------------------------------------------------------------------------
 *  playerHp 的擁有者仍是 combat；任何想改血的系統（聖徒化三結局、回血/緩回血、
 *  吸血反擊、各結局回不同百分比…）一律走這組 API，不得直接寫 state.playerHp。
 *  邊界規則全部集中在此：
 *    · 扣血：唯一入口 enemyAttack → handlePlayerLethal（D1 致死鏈：即死防禦 / 戰敗優先）。
 *            致死只可能發生在扣血路徑，故所有來源都自動受 D1 保護。
 *    · 加血 healPlayer：上限裁切至 playerMax；只增不減，永不致死。
 *    · 設比例 setPlayerHpRatio：夾在 [1, playerMax]（下限 floor 1，故 ratio<=0 → 1 HP）。
 *  唯一契約允許的例外寫入：partner 即死防禦 state.applyDeathGuard()（鎖 1 HP）。
 * ========================================================================== */
// 加血（回血/吸血/緩回血 tick / 聖徒化 saintAdvance 推進都走這）。回傳裁切後的當前血量。
export function healPlayer(amount){
  const add=Math.max(0, amount||0);
  state.playerHp=Math.min(state.playerMax, state.playerHp+add);
  updateBars();
  /* 血量觸發（ver -599）：聖徒化期間那條倒數槽走的就是回血這一支 ——
     「血回到 99% 自動觸發主動技教學」靠它（`php:99`）。 */
  tutorial.onHpChange();
  return state.playerHp;
}
/* ══⚠⚠ **抽血**（惡夢化的倒數槽，ver -672）══════════════════════════════
   ⚠ **不可以用 `healPlayer(-x)`**：那一支開頭就 `Math.max(0, amount)` ——
     負數被吃掉，什麼事都不會發生（-671 就是這樣，血是被敵人打掉的，
     倒數槽其實一格都沒動）。
   ⚠ 也**不可以走 `enemyAttack`**：那是「被打到」—— 會記失誤、破無傷、震畫面。
     惡夢化的失血是**它自己的代價**，不是敵人造成的。
   ⚠ 夾在 1：抽到 0 是陣亡，而規格是「剩 hp1 熔斷」。 */
/* ══ 吸血（12-12，吸根蚊；Ray：「在蚊子被擊退前會一直吸取玩家HP並轉成自己HP」）══
   玩家扣多少、敵人就回多少（回滿為止）。回傳實際吸到的量。
   ⚠ 不走 `enemyAttack`（那是「被打到」：記失誤、破無傷、震畫面）——吸血是持續的狀態，不是一擊。
   ⚠ 鎖血（測試）時**照樣吸**，吸到 `lockFloor`×上限就停住（Ray：「看得到 HP 被吸走、蚊子 HP 上升」）；
     沒鎖血時夾在 1（不會被吸死，要不要吸死等 Ray 定）。 */
function lifeSteal(n, lockFloor){
  if(state.over || !(state.enemyHp>0) || !(n>0)) return 0;
  const floor=state.hpLock ? Math.max(1, Math.ceil(state.playerMax*(lockFloor!=null ? lockFloor : 0.2))) : 1;
  const cut=enemy.actsHeld() ? 0 : Math.max(0, Math.min(n, state.playerHp-floor));   // CI 期間 HP 鎖定
  if(cut<=0) return 0;
  state.playerHp-=cut;
  state.enemyHp=Math.min(state.enemyMax, state.enemyHp+cut);
  updateBars(); tutorial.onHpChange();
  return cut;
}
export function drainPlayer(amount){
  const cut=Math.max(0, amount||0);
  /* ⚠ 鎖血（管理人測試）**這一條也要吃**（ver -1611）：它是「玩家的血不會掉」，
     不是「敵人打不到你」—— 惡夢化的倒數槽同樣是掉血。漏掉的話開著鎖血測夢魘
     照樣會被抽到 hp1，而那正是最需要鎖血的那一段。 */
  if(state.hpLock) return state.playerHp;
  state.playerHp=Math.max(1, state.playerHp-cut);
  updateBars();
  tutorial.onHpChange();
  return state.playerHp;
}
// 把血量設為 playerMax 的某百分比（各結局回血走這）。夾在 [1, playerMax]。回傳結果血量。
export function setPlayerHpRatio(ratio){
  const hp=Math.max(1, Math.min(state.playerMax, Math.round(state.playerMax*ratio)));
  state.playerHp=hp;
  updateBars();
  return state.playerHp;
}
// 設定當前盤面格數（N/cols 為 combat 擁有；聖徒化換 16 宮格 / 收尾還原經此，維持擁有者管道）。
function setBoard(n, cols){ state.N=n; state.cols=cols; }
// 一次性標記「當前應點的數字格」（即死防禦續命導航經注入呼叫）：沿用 .next 高亮；
//   點掉該格後由 tap → markNext 回到該盤原本的提示規則，不持續提示。
/* ⚠⚠ ver -1020：**聖徒化不再被擋掉**（Ray：「所有 CI 除了 BR 之外都要顯示下一個
   正確格」）—— 舊註解寫的理由是「那一盤可以亂點，指一格反而誤導」，但那是**雙槍破防**
   （`dualWield`）的性質：聖徒化的 16 格是**依序**點的（`saintTap` 要 `num===state.expect`），
   指出來完全不誤導。真正該擋的只有 `dualWield`，那一格仍然擋著。 */
function hintCurrentCell(){
  if(state.over || state.dualWield || state.enemyHp<=0) return;
  /* 下一格只會有一格（ver -3118）：先把盤上所有舊的 `.next` 清掉再標 —— 以前只加不清，
     惡夢化建盤時留下的「1」與這裡標的「N」同時亮。 */
  state.cells.forEach(x=>x.classList.remove('next'));
  const c=state.cells.find(x=>+x.dataset.num===state.expect && !x.classList.contains('done'));
  if(c) c.classList.add('next');
}
// 歸零聖能並更新 C 字計量表（聖徒化開場清零破防值；energy 為 combat 擁有）。
function resetEnergy(){ state.energy=0; updateEnergyClasp(); }
/* 直接設定破防值（夾 0~100）＋刷新計量表 —— `energy` 的擁有者是 combat（§3.1），
   跨模組的寫一律走這支具名 setter（共鬥的抽表／點錯縮短／收窗都經它，ver -1005）。 */
function setEnergy(v){ state.energy = Math.max(0, Math.min(100, +v||0)); updateEnergyClasp(); }

// 對敵造成傷害（含 overkill / 擊殺凍結計時）
/* ══ 抗性／弱點／破防增傷（ver -423，Ray 的敵人卡）══════════════════════
   ⚠⚠ **只有這一處在算**（鐵律 7）：所有打到敵人的傷害都走 `enemyDamage`，
     所以修正也只掛在這裡 —— 不要在反擊、普攻、雙槍那三邊各乘一次。
   ⚠ `src` ＝傷害來源（`basic`／`counter`／`dual`／`saint`…）。卡上的
     `Ganymede` 是主武器（普攻）的增減傷、`weaponMod[類別][0]` 是各把副武器的
     （只對反擊生效）—— ver -949 起只有這兩條，舊的 `resist`／`weak` 已移除。
   ⚠ 至少留 1 點：減傷 100% 也不該變成打不動（那會讓玩家以為卡住）。 */
function applyEnemyMods(dmg, src){
  if(!(dmg>0)) return dmg;
  let k = 1;
  /* 主武器（普攻）的增減傷（ver -949）：與副武器那三把同一排，正＝增傷、負＝減傷。
     ⚠ 只對 `basic` 生效 —— 迦尼米德就是點盤面開的那把槍。 */
  if(src==='basic' && state.enemyGanymede) k += state.enemyGanymede;
  /* 副武器**傷害調整**（ver -796，Ray：一欄 `weaponMod:{ 類別:[傷害,迴避] }`，加法）：
     只對**反擊**生效（反擊打出去的就是當下裝備的副武器 state.equippedWeapon）。
     取 [0]＝傷害率：正=增傷、負=抗性減傷（0.1＝+10%、−0.2＝−20%，加進 k，不是乘）。
     ⚠ 取代 -500 的 `weak['cat:類別']`（鐵律 7）；[1]＝迴避在 weapon.weaponCounter 讀。 */
  if(src==='counter' && state.enemyWeaponMod){
    const w=(GAME_CONFIG.weapons||{})[state.equippedWeapon];
    const m = w && state.enemyWeaponMod[w.cat];
    if(m && m[0]) k += m[0];
  }
  /* ══⚠⚠ **船戰：BR 窗口期間多吃一成傷害**（ver -947，Ray：「只要船戰敵都吃這個
     就好了」）══ 以前是逐卡的 `dualBonus`（只有那三隻飛行遭遇填 0.2）——
     那其實不是「這隻怪的性質」而是「**這種場次**的性質」，所以改成規則：
     場次是船戰（由飛行頁交棒過來的那一場）就一律吃 `tuning.shipDualBonus`。
     ⚠ 這樣日後新增任何一隻飛行遭遇的怪都自動吃到，不必記得在卡上補一格。 */
  if(state.dualWield && state.shipBattle) k += (T.shipDualBonus||0);
  /* 防禦型（`atype:'D'`）的 BR 增傷（ver -1584）：與船戰那一條同一排，加法。 */
  if(state.dualWield && state.enemyBrBonus) k += state.enemyBrBonus;
  return Math.max(1, Math.round(dmg * Math.max(0, k)));
}
/* 劈落是否生效（ver -1957）：卡上 `parryBasic` ＋ 牠還活著 ＋ 不在聖徒化／惡夢化／破防窗口。
   ⚠ **暴擊打穿劈落**（ver -2012）：那一條不在這裡判 —— 這一支回答「牠現在擋不擋」，
     「這一發擋不擋得住」由呼叫端帶 `isCrit`／`pierce` 進來（`enemyDamage`／`gunHitOnEnemy`）。
   ⚠ 槍火那一邊（`gunHitOnEnemy`）與傷害這一邊（`enemyDamage`）都問這一支（鐵律 7）。 */
/* ⚠ ver -2043：`parryBasic` 是**機率**（1＝每發都擋，米夏；0.5＝一半，帝都教廷衛士 Ray 指定）。
   骰子在 `tap` 開頭擲一次（`shotParry`），槍火（gunHitOnEnemy）與傷害（enemyDamage）讀同一顆 ——
   同暴擊那一顆的理由（ver -2012）：兩邊各擲一次會「畫面被擋、血卻掉了」。
   ⚠ 這一發的結果只活到這一次點擊結束（microtask 歸零），不會漏到下一發或別的路徑。 */
let shotParry=false;
function parryOpen(){
  return state.enemyParry>0 && state.enemyHp>0 && !state.saintMode && !state.niMode && !state.dualWield && !enemy.openHold();   // 掐脖中不防禦（12-30）
}
function rollShotParry(){
  shotParry = parryOpen() && !enemy.duelOn() && Math.random() < state.enemyParry;
  queueMicrotask(()=>{ shotParry=false; });
}
function parryNow(){ return shotParry && parryOpen(); }
/* 六角護罩張著嗎（ver -2120）：卡上 `hexShield` ＋ 這一盤還沒清 ＋ 牠還活著。聖徒化／BR 期間**照樣擋**（Ray：「BR 反擊都一樣」）。 */
function shieldUp(){ return !!state.enemyHexShield && !state.shieldDown && state.enemyHp>0; }
function enemyDamage(dmg,isCrit,silent,src){
  if(window.__dmgDbg) window.__dmgDbg(dmg, src, new Error().stack);   // 除錯掛鉤（沒掛就不做事）
  if(state.farPhase && src!=='dev') return;   // 遠影期間無敵（12-03 覺醒態 D）
  if(src!=='dev' && enemy.delayInvuln()){ if(!silent) floatDmg('GUARD', (30+Math.random()*40)+'%', '35%', false, 'guardnum'); return; }   // D 播放期間無敵（片上 invuln，12-17 米夏）
  if(coffin.veilActive() && src!=='dev') return;   // 12-06 Ray「上棺在敵人就不扣血」：敵窗石棺蓋著期間敵人無敵（點數字改算點棺，見 tap）
  /* 劈落（ver -1957，Ray：「普攻無效」「劈落在畫面顯示字樣跳 guard」）：普攻整發不計，
     浮一個 GUARD。⚠ 連擊／破防值／清盤照常（`tap` 那一支在這之外記帳）——
     那是「打中了但被擋下」，不是「沒點到」；破防值照累積，BR 才開得出來。 */
  if((src||'basic')==='basic' && lsActive) lastStandTap();   // NI 期間每一發普攻都催它回血（ver -1964）
  /* 閃避型的敵人：反擊也只有 30% 有效（ver -2817，Ray：「反擊也要一樣30%」）——率同卡上 parryBasic；
     擋下的那一發演閃避＋浮 MISS，有效的演格擋；格擋播放中每一發都有效。 */
  if(src==='counter' && enemy.hasEvade() && !enemy.hasHeavyGuard() && !enemy.parryPlaying() && state.enemyHp>0){
    if(Math.random() < state.enemyParry){ enemy.enemyEvade('dodge'); if(!silent) floatDmg('MISS', (30+Math.random()*40)+'%', '35%', false, 'guardnum'); return; }
    enemy.enemyEvade('parry');
  }
  if((src||'basic')==='basic' && !isCrit && parryNow()){   // 暴擊打穿（ver -2012）
    if(!silent) floatDmg(enemy.hasEvade() && !enemy.guarding() ? 'MISS' : 'GUARD', (30+Math.random()*40)+'%', '35%', false, 'guardnum');   // 閃避型：閃掉＝MISS
    return;
  }
  /* ══⚠⚠⚠ **換型態的空窗裡不吃傷害**（ver -1486，Ray：「我剛剛好像是用反擊殺的」）══
     這是**最常踩到**的那一條：反擊是**連發**的 —— 第一發把血打到 0、`maybeMorph`
     接走；**同一串的後續幾發**再進來時 `morphed` 已經是 true ⇒ 不再攔，
     而血是 0 ⇒ 直接走死亡流程 ⇒ **第四型態整個被吃掉**，畫面上沒有任何錯誤訊息。
     （機槍那一串、雙槍破防窗口、聖徒化追打都是同一個形狀。）
     ⚠ 空窗裡「牠」其實不存在（舊卡的血歸零、新卡還沒掛上），
       所以正解是**這一段時間的傷害整個不計**，而不是「再攔一次死亡」。
     ⚠ 擋在**唯一的入口**（鐵律 8）：所有傷害來源都經過這一支。 */
  if(morphSwapping) return;
  if(src!=='shield') dmg = applyEnemyMods(dmg, src||'basic');   // 'shield'＝清盤釋放的帳，記帳時已經乘過了
  /* ══ 六角護罩（ver -2120，Ray：「術師全程都會開防護，被子彈打中的地方會閃六邊型構成的防護罩，防禦率 100%，
     要清盤才會破碎並造成傷害，BR 反擊都一樣」）══ 卡上 `hexShield:true`。
     所有來源（普攻／BR／反擊／聖徒化…）在護罩張著時**全額擋下、記在 `shieldBank`**；
     清盤那一刻護罩碎掉、這一盤的帳全額打進去（clearBoard，Ray -2122：「清盤就給全傷」）。
     ⚠ 擋在唯一的入口（鐵律 8）。普攻的命中點演出在 gunHitOnEnemy；其他來源沒有落點，隨機閃在牠身上。 */
  /* 卡上 `counterImmune`（ver -2131，Ray：「愛里歐對反擊完全免疫，反擊不要對他造成任何傷害累積」）：
     反擊**任何時候**都不計（護罩剛碎、下一盤還沒開的空檔也一樣）—— 閃護罩、跳 GUARD（ver -2131 Ray：「打上去跳 guard 就好」）、不記帳、不扣血。 */
  if(src==='counter' && state.enemyCounterImmune && state.enemyHp>0 && dmg>0){
    try{ enemy.spawnHexShield(); }catch(_){}
    if(!silent) floatDmg('GUARD', (30+Math.random()*40)+'%', '35%', false, 'guardnum');
    return;
  }
  if(shieldUp() && dmg>0){
    state.shieldBank=(state.shieldBank|0)+Math.round(dmg);
    if(src!=='basic'){ try{ enemy.spawnHexShield(); }catch(_){} }
    if(!silent) floatDmg('GUARD', (30+Math.random()*40)+'%', '35%', false, 'guardnum');
    return;
  }
  // 教學：段落未播完前（tutorialActive）敵不可被打死——致死傷害夾到留 1 HP。
  //   防 EXSECUTIŌ／聖徒化中擊殺跳過最後一段教學（finishMB/LR 播完 endTutorial 後才解鎖擊殺）。
  if(state.tutorialActive && dmg>=state.enemyHp && state.enemyHp>0){
    dmg = state.enemyHp - 1;
    if(dmg<=0){ enemyHitFlash(); return; }
  }
  if(dmg>0){
    if(state.enemyHp>0){
      let after=state.enemyHp-dmg;
      /* 米夏的 NI（ver -1964）：卡上有 `lastStand` 的那一隻，血**最低停在 1** ——
         第一次被打到 1 就發動，NI 期間也打不下去（這一場打不贏，靠劇情殺收尾）。 */
      let lsTrigger=false;
      if(after<1 && (lsActive || lastStandDue())){
        after=1; dmg=state.enemyHp-1; lsTrigger=!lsActive;
      }
      if(after<0 && !noOverkill()) state.overkill+=(-after);
      addPartnerDamage(state.enemyHp - Math.max(0,after));   // 好感的帳（ver -2890）：實際扣掉的血，overkill 不算
      if(src!=='perfmb') state.boardDmg=(state.boardDmg||0)+(state.enemyHp - Math.max(0,after));   // 五連完美清盤的底數（ver -3045）
      enemy.spawnAbsorb(state.enemyHp - Math.max(0,after));   // 點錯生出來的怪先吃傷害（ver -2980）
      state.enemyHp=Math.max(0,after);
      if(state.enemyHp>0 && src==='brt') enemy.guardHit(); else
      if(state.enemyHp>0 && ['basic','dual'].includes(src||'basic')) (isCrit ? enemy.critGuard() : enemy.guardHeavy(0));   // 打穿劈落的那一發（暴擊／BR；反擊由 weapon 整串叫一次，帶秒數）：雙手硬擋（12-16 米夏；沒有這一支的怪不動作）
      tutorial.onHpChange();          // 血量觸發的 talk 步驟（ver -599）
      updateBars();
      /* 卡上語音（ver -1967，米夏）：這一下真的打進去了 → 受創語音；跨過血量門檻 → 那一句。
         NI 一發動就由 NI 語音接手（必播），這一擊不再疊受創那一句。 */
      if(lsTrigger) startLastStand();
      else if(dmg>0){ enemy.checkHpVoice(state.enemyHp/state.enemyMax*100);
                      if(src!=='dual' || brVoiceOk) enemy.playDamageVoice();
                      if(state.enemyHp>0) enemy.playHurt(); }   // 受擊片（ver -2895）
      tutorial.onEnemyHp(state.enemyHp/state.enemyMax);   // 教學：削血保底觸發（非教學為 no-op）
      const morphing = maybeMorph();    // 型態切換（ver -1418 空中戰；-1433 起也吃 onDeath）
      if(!silent) floatDmg((isCrit?L.battle.crit:'')+dmg, (30+Math.random()*40)+'%','35%',isCrit);
      /* ⚠⚠ ver -1433：`onDeath` 的型態切換把這一下接走了 ⇒ **不走死亡流程**
         （牠還有第二條血）。傷害數字照樣浮出來 —— 那一下真的打中了。 */
      if(morphing) return;
      if(state.enemyHp<=0){
        if(state.killTime===0) state.killTime=Date.now();   // 敵死標記（OVERKILL 起點）
        /* ⚠⚠ **overkill 現在照樣計時**（ver -611，Ray：「那 ovk 改計時，一格減 0.1 秒」）。
           以前這裡 `clockPause()`＝overkill 完全不計時，於是那一段是**白拿的**：
           每一格還倒扣秒數，堆個三十格就白送六秒（timeK 600 之下＝12 分）。
           現在碼表照走、每一格只折抵 0.1 秒 —— 想賺就得真的花時間去敲，
           划不划算變成玩家的判斷，那才是取捨。
           ⚠ 碼表由 `win()`／`advanceEnemy()` 收（兩邊本來就有 `clockPause`），
             這裡不收也不會漏掉。 */
        defense.killThreatSchedule(); clearAtkBuff();
        if(noOverkill()) skipOverkill();
        else { floatDmg(L.battle.overkill,'50%','48%',true);
               enterOverkillFx(); }   // 聖徒化中擊殺也進 overkill（藍光/鈴鐺；限時與撤游標僅非聖徒化，見函式內）
      }
    }else if(!noOverkill()){
      state.overkill+=dmg;
      SFX.play(asset('sfx_startbt'), sfxGain('sfx_startbt'));   // overkill 期間每一槍帶神楽鈴（StartBT_SE；普攻/雙槍/聖徒化追打統一在此掛鉤）
      floatDmg(fmt(L.battle.overkillAdd,{n:dmg}), (30+Math.random()*40)+'%','35%',true);
    }
  }
  enemyHitFlash();
}

/* ============================================================================
 *  聖能（本輪只累積與 C 字計量表視覺；雙槍發動下一輪接）
 * ========================================================================== */
function addEnergy(v){
  if(state.saintMode) return;        // 聖徒化期間不累積破防值
  const was=state.energy;
  /* 索菈娜「獵手的直覺」被動（ver -803）：連續完美清盤開的加速窗期間，破防值累積 ×energyMul。
     ⚠ 乘在**入口**這一處（同「疾走」的理由，鐵律 7/8）——窗由 partner.onBoardCleared 開。 */
  let svBoost=1;
  if(state.energyBoostUntil && Date.now()<state.energyBoostUntil){
    const _sc=(GAME_CONFIG.partners&&GAME_CONFIG.partners[state.pickedPartner])||{};
    svBoost=(_sc.passive&&_sc.passive.energyMul)||2;
  }
  /* 九階強化「疾走」：破防值累積加速（ver -707）。⚠ 乘在**入口**這一處 ——
     呼叫端有好幾個（點擊、反擊…），各自乘一次必然漏掉其中一個（鐵律 7/8）。 */
  let gain = v*svBoost*(1+prog.bonus('energyMul')+charmSum('energyMul'));   // 掛飾 C04 破甲吊墜（ver -2505）
  /* ══⚠⚠⚠ **共鬥期間預設不累積破防值**（ver -1002，Ray：「在索拉娜 lv9 之前，
     共鬥時是不會累計破防值的」）══ 共鬥是**消耗全部破防值**換來的一段，
     期間又照樣累積的話等於一邊燒一邊補。
     ⚠ Lv9「獵手星」才解開它 —— 那顆星的整句話就是「共鬥期間可累積之破防值，
       延長爆發時間」：**先能累積，才有得換成時間**。
     ⚠ -976 那一版寫「共鬥期間本來就照常累積」是**錯的判讀**（我當時沒問）。 */
  /* ══⚠⚠⚠ **三個變身期間都不累積破防值**（ver -1012，Ray：「夢魘化、聖徒化、
     共鬥期間都不加破防值，共鬥要 Lv9 獵手星解鎖才會加」）══
     ⚠ 為什麼要有這一條：破防計現在是**三個人的共通貨幣**，而且在兩個人身上
       直接等於「時間」（索菈娜的共鬥碼表、安雅 Lv9 的抽血緩衝）——
       變身期間還照常累積的話，那兩位都會變成永動機（共鬥 -1005 已經踩過一次）。
     ⇒ 破防計因此是**進場前存好的彈藥**，不是場內的自動循環。
     ⚠ 守門收在這一處（鐵律 8）：點擊、反擊、清盤獎勵所有加值都經過這裡。 */
  if(state.saintMode || state.niMode || state.huntMode) return;   // 戰犬圍獵期間也不累積（ver -2336：燒的正是這一條）
  /* BR 期間不累積破防值（ver -1829，Ray：「BR 期間不要累積 BR 計量」）—— 同變身期間那一條的理由：
     破防計是進場前存好的彈藥，燒它的那一段不能一邊燒一邊補。 */
  if(state.dualWield) return;
  if(state.coopMode){
    if(!prog.girlHas(state.pickedPartner,'coopEnergyTime')) return;
    /* 索菈娜「獵手星」（Lv9）：這裡**不必再換算成秒**（ver -1005）——
       共鬥期間破防計量表就是碼表（saint 的抽表逐拍把它推成 `coopUntil`），
       所以加進表裡的點數自己就是延長的時間。ver -976 的 `coopExtendByEnergy` 已撤。
       ⚠⚠ 但正因為如此，**回充要打折**（ver -1006）：照平時的速率加，
         點盤面每秒賺到的時間比抽掉的還多 ＝ 永動機。
         比例在卡上（`coop.energyBackMul`，現行 0.5＝減半，鐵律 1）。 */
    const _cp=((GAME_CONFIG.partners&&GAME_CONFIG.partners[state.pickedPartner])||{}).coop||{};
    gain *= (_cp.energyBackMul!=null ? _cp.energyBackMul : 0.5);   // Ray 定案：減半
  }
  state.energy=Math.min(100,state.energy+gain);
  // 教學：雙槍引導前破防值封頂於 preFullEnergy（第三盤起放行 → 首擊即滿、交給教學引導）
  if(tutorial.energyCapActive()){
    state.energy=Math.min(state.energy, (GAME_CONFIG.tutorial && GAME_CONFIG.tutorial.preFullEnergy) || 99);
  }
  updateEnergyClasp();
  if(was<100 && state.energy>=100){
    energyFullBurst();               // 滿的瞬間：計量表為中心發一圈光圈
    tutorial.onEnergyFull();         // 教學：滿值瞬間插入雙槍引導（非教學為 no-op）
    /* 搭檔主動技卡上 `reloadOnFull`（尼莫「彈幕支援」，ver -2336，Ray：「只要破防值滿就 reload」）：破防值滿的瞬間解開主動技。 */
    { const act=((GAME_CONFIG.partners||{})[state.pickedPartner]||{}).active;
      if(act && act.reloadOnFull && state.partnerActiveUsed){ state.partnerActiveUsed=false;
        floatDmg((act.name||'')+' RELOAD','50%','34%',true); } }
  }
}
// 破防值滿瞬間演出：以 C 字計量表為中心擴散一圈半透漸層光圈（~0.85s，不擋點擊）。
function energyFullBurst(){
  const clasp=$('claspArc')||$('energyClasp'); if(!clasp) return;   // 光圈以計量表本體為中心（-1037）
  const r=clasp.getBoundingClientRect();
  const d=document.createElement('div'); d.className='energy-burst';
  d.style.left=(r.left+r.width/2)+'px';
  d.style.top =(r.top +r.height/2)+'px';
  document.body.appendChild(d);
  setTimeout(()=>d.remove(), 900);
}
/* ══ 破防計量表的幾何（ver -1037，Ray：「放棄原本的計量設計，改成以角色圓頭像
   為中心，在外圍 7 點到 2 點的角度做成破防計量表，前粗後細」）════════════════
   ver -539~-1036 那張月牙圖（`clasp_moon.webp` ＋ frame／glow／疊在臉上的下半）
   整組退場。現在只有兩件東西：**中心的圓頭像** ＋ **外圍一條錐形環帶**。
   程式管三件事（同以前）：
     ① 大小／位置錨定血條（S＝紅頂→藍底，§6.5 老原則：取景算成常數，之後只讀）
     ② 形狀＝`arcPath()` 算出來的 path（底槽與計量共用同一條 `d`）
     ③ 計量＝conic-gradient 遮罩，由起角**順時針**掃 —— 那套邏輯一個字沒動
   ⚠ 角度用 **CSS conic 的慣例**（0°＝正上、順時針increase），這樣 `ARC.a0`
     可以直接餵給遮罩，不必在兩個座標系之間換算（鐵律 7）。
   ⚠ 7 點＝210°、2 點＝60°，順時針從 210° 走 210° 正好到 60°。 */
const ARC={
  /* ⚠ ver -1039（Ray：「讓計量從 6 點鐘方向開始跑」）：起角由 7 點改到 **6 點**，
     終點仍是 2 點 —— 所以掃角由 210° 變 **240°**（180 + 240 = 420 ≡ 60°＝2 點）。 */
  a0    : 180,     // 起角＝6 點（粗的那一端）
  /* ⚠⚠⚠ **形狀是「一截橫槓 ＋ 一圈環」，但它是同一條**（ver -1044，Ray：
     「第二版的形狀是對的，只是你把他做成兩條了，照那個形狀做成一條就好了」）：
     起點在血條左緣（橫槓的右端）→ 往左走到 6 點 → 順時針繞到 2 點。
     ⚠ 橫槓與環在 6 點**天生接得上**：橫槓的中心線就是環在 6 點的中線
       （`ri + w0/2`），上下緣正好是環的內外緣 —— 不必對齊，是同一個算式。
     ⚠ -1043 曾把它改成「純環、掃角 300°」——那也是誤讀（那樣就沒有伸向血條的
       那一截了）。 */
  sweep : 240,     // 順時針掃到 2 點（細的那一端）
  /* ⚠⚠ **內緣是常數**（ver -1038，Ray：「計量要緊貼角色頭像」）：粗細一律往**外**長。
     中心線固定、往兩側長的話，越細的那一段內緣就離頭越遠 —— 那正好與「緊貼」相反。 */
  /* ⚠⚠ **比例 ver -1044 重排：頭像要比環的內緣窄**。-1040 那一版把頭像放到 0.66
     （＝半徑 33 單位）而環的內緣是 31.5 —— 頭像整個壓在環上，畫面上幾乎只看得到
     頭，環細得像一條線（我一度以為是沒畫出來）。
     現在：頭像半徑 27 ＜ 內緣 29.5，左右兩側**讓開**環；而那一格仍往上長
     （`faceH`），所以「頭頂稍遮住計量」照舊成立 —— 遮的是 12 點那一段。
     ⚠ 外緣正好用滿 viewBox（29.5＋20.5＝50），整組的直徑就是 `BOX`。 */
  ri    : 29.5,    // 內緣半徑（頭像半徑 27 ＋ 2.5 的縫）
  w0    : 20.5,    // 起點厚（前粗）→ 外緣 50（貼齊框）
  w1    : 8,       // 終點厚（後細；-1040 的 3.5 在 46px 的框裡只有 1.6px，看不見）
  /* ⚠ ver -1045（Ray：「角色放大，右邊與計量右側切齊」）：0.54 → **0.72**。
     ⚠⚠ 放大之後它**不再置中**，改成右緣切齊橫槓的右端（見 layoutClasp）——
       多出來的那一截正好落在環的開口（2 點～4 點）裡，所以左側仍然讓得開環。
       上限就是那個「左緣不越過環的內緣」：0.72 之下差 1.3px，再大就會壓到環。 */
  face  : 0.72,    // 頭像**寬度**佔 viewBox 的比例
  faceH : 1.34,    // 頭像那一格的高＝寬 × 這個（往**上**長，讓頭頂蓋到環上）
  steps : 72,      // 折線近似的段數（每 ~3°）
  /* ⚠⚠ **下緣不要平**（ver -1074，Ray：「下緣不要平，要有一點弧度保持計量表整體
     流線感」）：橫槓沿著一個**半徑很大、在 6 點與環相切**的圓走 —— 曲率方向與環
     一致（往右走同時往上抬），只是緩得多，所以它讀起來是「環被攤平的那一段」，
     不是接上去的一根棍子。
     ⚠ 內外緣位移**同一個** `dy`，所以**厚度不變** —— 那一端是「粗邊」，
       一變細就與 `w0`／`w1` 那條「前粗後細」的語言打架了。
     ⚠ 數字越小越彎；90 在 44px 的框裡末端抬起約 2.7px（＝「一點弧度」）。 */
  tailArcR : 90,   // 橫槓那一段的虛擬半徑（viewBox 單位）
  tailSteps: 14,   // 橫槓的折線段數
};
/* ══⚠⚠⚠ **形狀照 `reference/gb.png` —— 沒有「G」，底下是一截平的橫槓**
   （ver -1073，Ray：「計量不要往上勾，照我給你的圖畫…長度延伸到綠色的部份。
     記得是同一個計量表延伸，不是另一段，顏色要一樣，不用往上勾，把『G』給忘了」）══
   -1070／-1071 那個往內勾的尾巴**整個退場**，回到 -1044 定下來的形狀：
   **橫槓（右端 → 6 點）＋ 錐形環帶（6 點 → 2 點），同一條路徑**。
   ⚠ 橫槓的上下緣直接寫成 `ri` 與 `ri+w0`（＝環在 6 點的內外緣），所以兩段
     **天生接得上** —— 不必對齊、也不會有縫，而且「同一個計量表延伸，不是另一段」
     這句話在幾何上就是成立的（`arcSamples` 只是多吐一個取樣點）。
   ⚠ ver -1074 起長度是**算出來的**（與上緣切齊，見 `arcTail`）、下緣帶一點弧度
     （見 `tailArcR`）—— -1072／-1073 的「量血條、伸到血條左緣」已被取代。 */
/* 橫槓的右端 ＝ **上緣（環的細端）那一端的外緣**（ver -1074，Ray：「讓計量表的
   下方（粗邊）往左縮，與上緣切齊」）。
   ⚠⚠ 所以它**算得出來、不再量血條**（鐵律 7）：改 `sweep`／`w1`／`ri` 這一端
     自己會跟上，不必記得回來調長度。
   ⚠ -1072／-1073 那個「伸到血條左緣內 2px」已被這一條取代 —— 連帶 viewBox 的
     動態加寬也不需要了（切齊之後 x 最遠只到 82.5，本來就在框內）。
   ⚠ 環的細端就是它的**最右點**：外半徑一路縮，而 sin 在 60° 之前都還在長，
     所以最右的就是終點那一個斷面。 */
function arcTail(){
  return (ARC.ri+ARC.w1)*Math.sin((ARC.a0+ARC.sweep)*Math.PI/180);
}
/* 整組比切換武器鈕大多少（ver -1040，Ray：「計量跟女主頭像稍微放大」）。
   ⚠⚠ **上限是硬的**：能用的只有「面板左緣 → 血條左端」那 50px，扣掉左邊距 6px
     ＝ 44px。1.10 正好用滿（40×1.10）；再大就是真的遮到血量。
     ⚠ 所以頭像的大小也到頂了 —— 要再大只能把整組移出血條那一列（那又與
       「下緣貼藍條」打架）。 */
const CLASP_UP=1.10;
/* ══ 那一條計量表的形狀（唯一那一支）══ 橫槓（右端 → 6 點）＋ 錐形環帶
   （6 點 → 2 點），外緣順走、內緣逆走，閉合成**一片**。
   `tail` ＝橫槓由圓心往右幾個 viewBox 單位（`layoutClasp` 量出來的）。
   ⚠⚠ 形狀與中心線（進度／高光沿著它跑）由**同一組取樣**算出來 ——
     兩邊各算一次的話，進度會與形狀對不起來（鐵律 7）。 */
function arcSamples(){
  const cx=50, cy=50, T=Math.max(0, arcTail()), out=[], inn=[], mid=[];
  /* ① 橫槓：由右端走到 6 點。上下緣就是環在 6 點的內外緣（`dy` 一起位移，
     所以 6 點那一格天生對齊、也不會有縫），中間沿大圓弧微微抬起。 */
  const R=ARC.tailArcR;
  for(let i=0;i<ARC.tailSteps;i++){
    const dx=T*(1-i/ARC.tailSteps);
    const dy=R-Math.sqrt(Math.max(0, R*R-dx*dx));      // 相切於 6 點：dx=0 → dy=0
    out.push([cx+dx, cy+ARC.ri+ARC.w0-dy]);
    inn.push([cx+dx, cy+ARC.ri-dy]);
    mid.push([cx+dx, cy+ARC.ri+ARC.w0/2-dy]);
  }
  /* ② 環：`a0`（6 點）順時針掃 `sweep`，前粗後細。
     ⚠ 角度→座標只有這裡在換：`(cx + R·sin a, cy − R·cos a)` —— SVG 的 y 向下，
       所以這個式子同時滿足「0°在正上」與「順時針為正」。 */
  for(let i=0;i<=ARC.steps;i++){
    const k=i/ARC.steps, a=(ARC.a0+ARC.sweep*k)*Math.PI/180;
    const w=ARC.w0+(ARC.w1-ARC.w0)*k, si=Math.sin(a), co=Math.cos(a);
    out.push([cx+(ARC.ri+w)*si, cy-(ARC.ri+w)*co]);
    inn.push([cx+ARC.ri*si,     cy-ARC.ri*co]);
    mid.push([cx+(ARC.ri+w/2)*si, cy-(ARC.ri+w/2)*co]);
  }
  return {out, inn, mid};
}
function arcPath(){
  const {out, inn}=arcSamples();
  const P=p=>p[0].toFixed(2)+','+p[1].toFixed(2);
  let d='M'+P(out[0]);
  for(let i=1;i<out.length;i++) d+='L'+P(out[i]);
  for(let i=inn.length-1;i>=0;i--) d+='L'+P(inn[i]);
  return d+'Z';
}
function arcMidPath(){
  const {mid}=arcSamples();
  return 'M'+mid.map(p=>p[0].toFixed(2)+','+p[1].toFixed(2)).join('L');
}
/* ⚠ ver -1069：`claspSig`／`claspRetry` **回來了** —— Ray：「破防計的改動錯了，
   破防計先回到上一版」，計量表的定位退回 -1067 的量測版；
   **副武器鈕維持 -1068 的 CSS flex 定位**（他要退的只有破防計那一半）。 */
let claspSig='';
let claspRetry=0;                                       // 「血條還沒排好」的重試次數（ver -1067）
let claspGeo=null;                                      // 遮罩/連擊數用的幾何（layoutClasp 算好，update 只讀）
function layoutClasp(){
  const host=$('energyClasp'); if(!host) return;
  const svgEl=$('claspArc'), track=$('claspArcTrack'), fillEl=$('claspArcFill');
  const blue=document.querySelector('.hpbar.player-bar'), red=document.querySelector('.hpbar.enemy-bar');
  if(!svgEl||!track||!fillEl||!blue||!red) return;
  const hr=host.getBoundingClientRect(), br=blue.getBoundingClientRect(), rr=red.getBoundingClientRect();
  /* ⚠⚠ 還沒排好 → **自己排下一次重試**（ver -1067，Ray：「某次鹿主戰換武器的
     按鈕不見了」）。這一支不只擺計量表，**副武器切換鈕的 left/top/width/height
     也是它寫的** —— 提早 return 就等於那顆鈕沒有被定位，停在 CSS 的預設位置
     （`position:absolute` 沒有座標＝跟著上一個兄弟元素跑，實際上就是看不見）。
     `armClaspLayout` 原本只排四次（0／120／400／1000ms），手機慢一點、或
     那一場的立繪解碼卡住，四次全部落在「血條還沒排好」那一段就**永遠不會再量**。
     ⚠ 退避重試，上限 12 次（約 2.5 秒）—— 再久就是別的地方壞了，不要無限排。
     ⚠ 成功量到就把計數歸零：下一次進場重新算。 */
  if(hr.height<10||br.width<10){
    if(claspRetry<12){ claspRetry++; setTimeout(layoutClasp, 200); }
    return;
  }
  claspRetry=0;
  const sig=[hr.x,hr.y,br.x,br.y,br.height,rr.y].map(v=>Math.round(v)).join(',');
  if(sig===claspSig) return; claspSig=sig;
  const S=(br.y+br.height)-rr.y;             // S＝紅條頂→藍條底（慣例單位）
  const BL=br.x;                             // 血條左緣（視口座標）
  /* 擺位（ver -1039，Ray：「位置跟大小要跟切換武器的鈕對稱」）——
     整組是**正方形**（viewBox 100×100），邊長＝**切換武器鈕的高**（`Hb`，見下），
     垂直中心＝**兩條血條的中線**（與鈕同一條），水平則是鈕的鏡像：
     鈕的右緣貼齊面板右緣內 `BPAD`，這一組的左緣就貼齊面板左緣內 `BPAD`。
     ⚠ 一起解決了 -1038 那兩道夾位：縮到這個大小之後，整組落在「面板左緣 →
       血條左端」那 48px 之內 —— 既不會被 `#top` 的 `overflow:hidden` 裁掉，
       也不會壓到血條，兩條規矩自動成立，不必再夾。 */
  const GAPB=0.05*S;                         // 鈕與血條右端的縫（-550，Ray：「不要遮到 hp 條」）
  /* 鈕的尺寸與落點（-551，Ray：「小一點…更靠右一些 低一些」）：
     縮成月的 0.78、右緣貼齊面板右緣內 6px、垂直中心＝兩條血條的中線。 */
  /* ⚠ 鈕的大小**維持原尺寸**（ver -551 Ray 調過的那一版）：它以前寫成「月的 0.78」，
     而月高是 1.548S —— 換算成 S 就是 1.207S，直接寫那個數字，行為一個像素不變。
     不跟著新的 BOX 走：那會讓一個與它無關的改動悄悄改掉鈕的大小。 */
  const Hb=1.207*S, Wb=Hb*(276/272), BPAD=6;
  /* ⚠ ver -1069：血條右側的「讓位量」那一段拿掉了 —— 副武器鈕自 -1068 起是
     **flex 的子元素**，血條 `flex:1` 自己讓位（見 style.css 的 `#barsBlock`）。
     這裡只還需要 `btn` 來取它的 offsetParent（計量表的落點是它的鏡像）。 */
  const btn=document.getElementById('wpSwitch');
  /* ⚠⚠ **-1038 那兩道夾位已經不需要了**（ver -1039）：整組縮到與鈕同大之後，
     它本來就落在「面板左緣 → 血條左端」那 48px 之內 —— 既不會被 `#top` 的
     `overflow:hidden` 裁掉（那是 -1038 抓到「整條計量表看不見」的真正原因），
     也不會壓到血條。**位置與大小現在只有「跟鈕對稱」這一條規則。** */
  /* ⚠ 落點跟著鈕走（見上）：`BPAD` 是鈕那一段算出來的，這裡只讀 ——
     兩邊各算一次的話，調鈕的位置就會與這一組走鐘（鐵律 7）。
     ⚠⚠ 大小 ver -1040 由「＝鈕的高」改成 **鈕的高 × `CLASP_UP`**（Ray：「計量跟
       女主頭像稍微放大」）：位置仍是鈕的鏡像，只有尺寸大一階。放大量寫成係數
       而不是另一個絕對值 —— 鈕的大小一改，這一組還是跟著等比走。
     ⚠⚠ **下緣貼著藍條**（Ray：「把計量下緣拉到與藍 hp 條緊貼，只留 2px」）：
       縱向的錨因此由「兩條血條的中線」換成**藍條的底**往上 2px —— 放大時它就
       往**上**長，不會越過血條往下擠。 */
  const BOX=Hb*CLASP_UP, RAD=BOX/2, FACE_D=BOX*ARC.face;
  /* ⚠ 鈕自 -1068 起是 `position:static`，`offsetParent` 不再是那塊面板 ——
     直接問 `#barsBlock`（它本來就是 -549 當初的定位錨）。 */
  const panel=document.getElementById('barsBlock');
  const par=panel ? panel.getBoundingClientRect() : {left:hr.x};
  const CX=(par.left+BPAD+RAD)-hr.x;                    // 鈕是「右緣內 BPAD」，這一組是左緣
  const CY=(br.y+br.height-2)-RAD-hr.y;                 // 底緣＝藍條底往上 2px
  svgEl.style.left=(CX-RAD)+'px'; svgEl.style.top=(CY-RAD)+'px';
  svgEl.style.width=BOX+'px';     svgEl.style.height=BOX+'px';
  /* ver -1804：會動的兩層各自一張 SVG（見 index.html 的說明）—— 擺位與本體同一組數字。 */
  for(const id of ['claspArcG','claspArcSh','claspLock']){ const e=$(id); if(!e) continue;
    e.style.left=svgEl.style.left; e.style.top=svgEl.style.top; e.style.width=svgEl.style.width; e.style.height=svgEl.style.height; }
  /* ⚠ ver -1074：形狀**完全由 `ARC` 決定**（橫槓與上緣切齊、下緣帶弧度），
     不再吃版面量出來的長度 —— 所以 viewBox 回到固定的 100×100，
     -1072 那段動態加寬也退休了。
     ⚠ 高光那一層（`#claspArcShine`）與進度共用同一條中心線與同一個遮罩。
     ⚠ `d` 仍在這裡設：整組的大小是量出來的，形狀跟著一起重掛最省事（而且冪等）。 */
  const dShape=arcPath();
  track.setAttribute('d', dShape); fillEl.setAttribute('d', dShape);
  { const g=$('claspArcFillG'); if(g) g.setAttribute('d', dShape); }   // 綠色複本（ver -1729，見 style.css arcFullGW）
  const midD=arcMidPath();
  const sh=$('claspArcShine');
  /* ⚠ 高光**不要太粗**（ver -1071，Ray）：0.8 → **0.42** 倍的 `w0` ——
     它是掠過去的一道光，不是把整條蓋掉的第二層填色。 */
  if(sh){ sh.setAttribute('d', midD);
          sh.setAttribute('stroke-width', String(ARC.w0*0.42)); }
  const mp=$('claspProgPath');
  if(mp){ mp.setAttribute('d', midD);
          /* 筆畫要蓋得住最厚的地方（`w0`）＋一點餘裕；溢出到形狀外沒關係 ——
             真正決定形狀的是 fill 那條 path，遮罩只管「走到哪裡」。 */
          mp.setAttribute('stroke-width', String(ARC.w0+6)); }
  /* ⚠ ver -1069：副武器鈕的位置與大小**不再由這裡寫** —— 那是 -1068 搬進 CSS 的
     （`--ws-size` ＋ flex），而 Ray 要退回的只有**破防計量表**這一半。 */
  claspGeo={ cx:CX, cy:CY, faceD:FACE_D, blpx:BL-hr.x, S };   // 中心（host 座標）＝頭像／連擊數的錨
  /* 連擊數（Ray 定稿）：白粗斜體黑邊、錨在**環帶的圓心**（＝頭像的位置）；
     **不可蓋過 HP 條**（右緣的夾在 updateEnergyClasp 換字時做，
     因為夾多少取決於當下的字寬）。 */
  const combo=host.querySelector('.clasp-combo');
  if(combo){ combo.style.top=CY+'px';
             combo.style.bottom='auto'; combo.style.transform='translate(-50%,-50%)';
             const b=combo.querySelector('b');
             if(b){ b.style.fontSize=Math.round(0.9*S)+'px';                  // 定稿截圖：字高≈0.9S
                    b.style.webkitTextStroke=Math.max(1.6,0.05*S).toFixed(1)+'px rgba(8,8,12,.9)'; }
             placeCombo(); }                                                  // 橫向＝夾位那一支（唯一實作）
  /* ══ 搭檔頭像（ver -1036；-1037 起是這一組的中心）══ 與連擊數同一個錨。
     ⚠ 寬度就是上面算 BOX 時用的 `FACE_D`（一個量一個計算點，鐵律 7）。
     ⚠⚠ 這一格**往上長**（高＝寬 × `ARC.faceH`，ver -1038，Ray：「角色頭頂可以稍
       遮住計量」）：底邊仍是那個圓的底，多出來的高度全加在上面 —— 立繪的頭頂
       本來就貼齊圖的上緣（`ART[].top` 都是個位數），所以那一段長出來的正好是頭頂，
       它疊在環帶之上（`.clasp-face` 的 z-index 比 svg 高）就成了「頭伸出環外」。 */
  const face = $('claspFace');
  if(face){ const D=Math.round(FACE_D), H=Math.round(FACE_D*ARC.faceH);
            face.style.width=D+'px'; face.style.height=H+'px';
            /* ⚠ 橫向**不置中**（ver -1045）：右緣切齊**血條左緣內 2px**，往左長。
               多出來的那一截落在環的開口裡（2 點～4 點沒有環），所以左側照樣
               讓得開環。
               ⚠ ver -1074 起橫槓縮回「與上緣切齊」，所以她的右緣**比橫槓再往右**
                 一點（她本來就會越過環的開口，見 gb.png）—— 兩者不再是同一條線，
                 不要為了「對齊」把橫槓拉回去（那正是 Ray 要縮掉的東西）。
               ⚠⚠ 縱向的錨是**藍條的中線**（ver -1046，Ray：「所有角色下移，底線與
                 藍 hp 條中線齊平」）：她的**底邊**壓在那條線上，往上長的是頭頂。
                 ⚠ 不是「圓的底」也不是「計量的底」—— 那兩個會隨環的比例變，
                   而這一條是對著**血條**訂的，換誰上場、環怎麼調都不會跑掉。 */
            const faceBase=(br.y+br.height/2)-hr.y;
            face.style.left=(((BL-hr.x)-2)-D)+'px'; face.style.top=(faceBase-H)+'px'; }
  updateEnergyClasp();                       // 幾何換了 → 遮罩與連擊數重掛
}
/* 連擊數的橫向擺位（唯一實作，鐵律 8）：錨在缺口中心，但 Ray：「可覆蓋月牙、
   **不可蓋過 HP 條**」—— 依當下字寬把右緣夾在血條左緣內。layoutClasp（幾何變了）
   與 updateEnergyClasp（字換了、變寬了）都呼叫這一支。 */
/* 連擊數的橫向擺位（唯一實作，鐵律 8）：錨在圓心，但 Ray：「可覆蓋月牙、
   **不可蓋過 HP 條**」—— 依當下字寬把右緣夾在血條左緣內。 */
function placeCombo(){
  if(!claspGeo || claspGeo.cx==null) return;
  const cb=$('claspCombo'); if(!cb) return;
  const w=cb.offsetWidth;                     // 藏著時是 0 → 落在圓心，無妨
  cb.parentNode.style.left=Math.min(claspGeo.cx, claspGeo.blpx-2-w/2)+'px';
}
/* 頭像那一張圖的 CSS（唯一那一支）：
   ① 本篇三位走 `speakers.faceStyle` —— 立繪的臉位置（`fx`）量過（鐵律 7）。
   ② 試玩版的蕾妮／馬季諾**不在 `SPEAKERS` 裡**（她們只存在於挑戰，§6.5.2），
      退回搭檔卡的選人立繪 `image`，臉當作在正中上方。
   ⚠ 兩張都拿不到就回空字串 → `claspFaceOn()` 退回連擊數（空的圓圈比數字糟）。 */
const FACE_ZOOM=300;      // 這個框比旅店的門小，臉要再拉近一點（旅店那邊照舊 260）
/* ══⚠⚠⚠ **逐次減半的預縮圖**（ver -1041，Ray：「怎麼破防計一亮 alpha 就糊了？」）══
   立繪是 1024 寬，貼進這個框只有 ~90px（DPR2 也才 180）＝**縮小 6~11 倍**，而
   canvas／瀏覽器縮小時只讀 2×2 個 texel —— 漏取樣，結果就是糊掉、髮絲變雜點。
   §6.5「立繪縮小超過 2 倍要走逐次減半的預縮圖（等同 mipmap）」講的就是這件事，
   -1036 直接把大圖丟給 `background-size` 是漏了那一條。
   ⚠ 縮到「還差不到一半」才停，最後一次交給瀏覽器（那一步縮不到 2 倍，是乾淨的）。
   ⚠ 結果快取在模組上（一場戰鬥只做一次）；還沒好就先回原圖 —— 先糊一下下，
     好了再自己重畫一次（`updateEnergyClasp`），不要讓臉整個不出現。
   ⚠ 同源圖才 `toDataURL` 得到（立繪都是本站的），拋了就退回原圖。 */
/* 翻牌動畫的長度（ver -1048）。⚠ 與 style.css 的 `@keyframes faceFlip` 是同一個
   數字（`.36s`）——改一邊要改另一邊（鐵律 7 的但書，兩邊註解互指）。 */
const FLIP_MS=360;
let faceFlipT=0;
const faceThumbs=new Map();
function faceThumb(src, wantW){
  const key=src+'@'+wantW;
  if(faceThumbs.has(key)) return faceThumbs.get(key);
  faceThumbs.set(key, null);                       // 佔位：不要重複發第二次請求
  const img=new Image();
  img.onload=()=>{
    try{
      let w=img.naturalWidth, h=img.naturalHeight;
      let cv=document.createElement('canvas'); cv.width=w; cv.height=h;
      cv.getContext('2d').drawImage(img,0,0);
      while(w>wantW*2){
        const nw=Math.max(1,Math.round(w/2)), nh=Math.max(1,Math.round(h/2));
        const c2=document.createElement('canvas'); c2.width=nw; c2.height=nh;
        const x2=c2.getContext('2d'); x2.imageSmoothingEnabled=true; x2.imageSmoothingQuality='high';
        x2.drawImage(cv,0,0,nw,nh); cv=c2; w=nw; h=nh;
      }
      faceThumbs.set(key, cv.toDataURL('image/png'));
      const f=$('claspFace'); if(f) f.dataset.who='';   // 指紋作廢 → 下一拍換上清晰版
      updateEnergyClasp();
    }catch(_){ faceThumbs.set(key, ''); }             // 拿不到就永遠用原圖
  };
  img.onerror=()=>faceThumbs.set(key, '');
  img.src=src;
  return null;
}
/* 把 `background-image:url(x)` 換成預縮好的那一張（還沒好就原樣回去）。 */
function withThumb(css){
  const m=/background-image:url\("([^"]+)"\)/.exec(css||'');
  if(!m) return css;
  /* 預縮圖的目標寬度：頭像的實際寬度（`--clasp-box` × 0.72，同 CSS）× zoom × DPR。
     ⚠ 與 CSS 的那個 0.72 是同一個數字，改一邊要改另一邊。 */
  const faceW=(claspGeo && claspGeo.faceD ? claspGeo.faceD : 32);
  const want=Math.max(48, Math.round(faceW * (FACE_ZOOM/100)
             * Math.min(2, window.devicePixelRatio||1)));
  const th=faceThumb(m[1], want);
  return th ? css.replace(m[1], th) : css;
}
/* 她現在該用哪一張臉：變身的槽用掉了就換「沒招了」那一張（ver -1047）。
   ⚠ 判定只有這一支（鐵律 8）—— `claspFaceCss` 與畫面指紋都問它，
     不然會出現「圖換了、指紋沒變」＝ 換不過去。 */
function claspFaceExpr(who){
  const p=(GAME_CONFIG.partners||{})[who]||{};
  if(!p.faceSpent || !state.saintUsedThisBattle) return '';
  /* ⚠⚠ **發動期間不換**（ver -1048，Ray：「發動期間不要換立繪，發動完畢後才換」）：
     槽是在**發動那一刻**就鎖的，照它換的話，聖徒化／夢魘化／共鬥一開始她就先擺出
     「沒招了」的臉 —— 那一段她正在打，換完才是。 */
  if(state.saintMode || state.niMode || state.coopMode || state.huntMode) return '';
  return p.faceSpent;
}
function claspFaceCss(who){
  const s = faceStyle(String(who||'').toUpperCase(), FACE_ZOOM, claspFaceExpr(who));
  if(s) return s;
  const p = (GAME_CONFIG.partners||{})[who] || {};
  const src = p.image && asset(p.image);
  return src ? 'background-image:url("'+src+'");background-size:'+FACE_ZOOM+'% auto;background-position:50% 0%;' : '';
}
/* ══⚠⚠ **下滑換搭檔**（ver -1040，Ray：「手勢下滑可以切換女主，測試期間先開放，
   正式版這功能是三女主好感都滿了以後才開放」）════════════════════════════════
   解鎖的判定只有這一支（鐵律 8）：測試期間看 `body.testmode`（明寫的開發梯子，
   同章節跳關），正式版看名單上**每一位**的好感是否到門檻。名單與門檻在資料上。
   ⚠ 用**名單**判好感，不是「所有角色」：蕾娜不是可以帶出場的搭檔，
     把她算進去等於永遠解不開。 */
export function partnerSwapUnlocked(){
  const cfg=(GAME_CONFIG.tuning||{}).partnerSwap||{};
  const keys=cfg.keys||[];
  if(keys.length<2) return false;
  if(cfg.open || document.body.classList.contains('testmode')) return true;   // 12-15 A.L.：對所有玩家開放（代價＝每換一次延時條 +50%）
  const need=cfg.needAffection;
  if(need==null) return false;
  const aff=prog.getAffection()||{};
  return keys.every(k => (aff[k]||0) >= need);
}
/* 換下一位（`step` 給 −1 就是往回）。回傳有沒有真的換掉。
   ⚠ 擋在**這一支**、不在手勢那一端（鐵律 8）：日後多一個入口（鍵盤、整備頁的鈕）
     不必再抄一次守門。
   ⚠⚠ **變身中一律不換**：聖徒化／夢魘化／共鬥／破防那幾段演出從頭到尾綁著
     「現在是誰」（cut-in、語音、倒數槽的規則都是她的），中途抽換人就是走鐘。 */
export function cyclePartner(step){
  if(!partnerSwapUnlocked()) return false;
  if(state.over || state.transitioning || state.cutinPlaying) return false;
  if(state.saintMode || state.niMode || state.coopMode || state.huntMode || state.dualWield) return false;
  /* 開放之後的守門（12-15）：沒有夥伴的場次、劇本指定一個人的場次、教學、約會同行 ⇒ 不給換；
     輪轉只含這一場准帶的、已經入隊而且沒出局的人（名單的真相在 partner.storyPartnerPool／benchLabel）。 */
  const card=(GAME_CONFIG.battles||{})[state.scriptBattleId]||{};
  if(state.pickedPartner===null || state.tutorialRun || state.tutorialActive) return false;
  if(card.partner && !card.partners) return false;
  if(!(card.partners) && dateParty && dateParty()) return false;
  const SW=(GAME_CONFIG.tuning||{}).partnerSwap||{}, test=document.body.classList.contains('testmode');
  const pool=test ? null : partner.storyPartnerPool();
  const keys=(SW.keys||[]).filter(k=>k===state.pickedPartner ||
    ((!card.partners || card.partners.indexOf(k)>=0) && !partner.benchLabel(k) && (!pool || pool.indexOf(k)>=0)));
  const i=keys.indexOf(state.pickedPartner);
  const taken=state.cryptTaken||{};          // 被墓穴吞掉的不在輪轉裡（12-07）
  let nx=null;
  for(let n=1;n<=keys.length;n++){
    const k=keys[((i<0?0:i) + (step||1)*n + keys.length*n) % keys.length];
    if(k && !taken[k]){ nx=k; break; }
  }
  if(!nx || nx===state.pickedPartner) return false;
  /* 主動技的「用過了」逐位搭檔各記一格（ver -1844，見 state.activeUsedBy）。 */
  state.activeUsedBy = state.activeUsedBy || {};
  state.activeUsedBy[state.pickedPartner] = !!state.partnerActiveUsed;
  state.partnerActiveUsed = !!state.activeUsedBy[nx];
  setPickedPartner(nx);
  /* 代價：延時條往前推滿額的 delayPush 成（12-15 A.L.：「每切一次伙伴就會＋50%的D值」）；推到底由計時那一支照常觸發延時 */
  if(SW.delayPush>0){ if(!state.intervalDeadline) resetIntervalDeadline(); pushIntervalDeadline(effIntervalLimit()*SW.delayPush); }
  updateEnergyClasp();                       // 頭像立刻換（那就是「換了誰」的回饋）
  /* 順便播她自己的選人確認音（卡上的 `selectVoice`）—— 沒寫就安靜換。 */
  const pc=(GAME_CONFIG.partners||{})[nx]||{};
  const vk=SFX.pickRot(pc.selectVoice);
  if(vk && asset(vk)){ try{ SFX.playVoice(asset(vk), sfxGain(vk)); }catch(_){} }
  return true;
}
/* 月彎中間現在該放頭像還是連擊數（唯一的判定，鐵律 7）。 */
function claspFaceOn(){
  if(!(GAME_CONFIG.tuning||{}).claspFace) return false;
  if(state.pickedPartner===null) return false;   // 無夥伴（ver -1127）→ 圓心放連擊數
  return !!claspFaceCss(state.pickedPartner);
}
/* 進場後多試幾拍（血條要排好才量得到）；視窗變了整組重量。 */
/* 進場後多試幾拍（血條要排好才量得到）；視窗變了整組重量。
   ⚠ ver -1069 回到量測版之後這一支又有意義了（-1067 的重試也跟著回來）。 */
function armClaspLayout(){ claspSig=''; claspRetry=0; [0,120,400,1000].forEach(ms=>setTimeout(layoutClasp,ms)); }
window.addEventListener('resize', ()=>{ claspSig=''; setTimeout(layoutClasp,60); });

function updateEnergyClasp(){
  /* ══ 計量（ver -1044：conic → **沿路徑推進**）══
     整條（橫槓 ＋ 環）是一條 path，進度用遮罩裡那一筆的 `stroke-dasharray` 表達：
     `pathLength="100"` 讓它用 0~100 講話，所以「橫槓佔幾成」是**長度自己決定的**，
     不必另外分配（-1041 那個 `tailFrac` 就是為了兩個元件才需要的東西）。
     ⚠ 0＝整條藏起（只剩底槽）；滿＝畫滿。 */
  const fillEl=$('claspArcFill'), progEl=$('claspProgPath');
  if(fillEl && claspGeo){
    const p=Math.max(0,Math.min(1,state.energy/100));
    fillEl.style.visibility = p<=0 ? 'hidden' : '';
    { const g=$('claspArcFillG'); if(g) g.style.visibility = fillEl.style.visibility; }   // ver -1729
    if(progEl) progEl.setAttribute('stroke-dasharray', (p*100).toFixed(2)+' 100');
  }
  $('energyClasp').classList.toggle('full', state.energy>=100);
  /* 累積中隱隱發光（ver -543）：0<energy<100 掛 .charging（滿檔另有強光暈）。 */
  $('energyClasp').classList.toggle('charging', state.energy>0 && state.energy<100);
  /* 中央連擊數（ver -511，Ray：「像 VP1 那樣顯示連擊數在中間」「連擊為 0 的時候
     不顯示，每次連擊數字就由大縮小跳一次，連擊失敗數字就轉紅消失重計」）。
     這一支由 updateBars 帶著跑 —— 每一次打中／被打／點錯都會經過那裡，
     combo 的變動全數涵蓋。變了才動 DOM：
       升 → 換數字＋由大縮小彈一下（.pop 重觸發走 reflow）
       斷（>0 → 0）→ **舊數字**轉紅縮小消散（textContent 不動），散完才藏
       開場歸零（本來就 0）→ 直接藏著 */
  /* ══ 圓心放什麼：頭像或連擊數（ver -1036）══ 每次都問一次 `claspFaceOn()`
     ——搭檔是**這一場**才決定的（`startGame` 寫 `state.pickedPartner`），
     而這一支是每一拍都會經過的匯流點。變了才動 DOM（`dataset.who` 當指紋）。
     ⚠ 連擊數那一整段照舊跑：切回去（`claspFace:false`）不必改任何程式。
     ⚠ 只換**背景**，位置與大小是 `layoutClasp` 寫進 inline style 的，別動到。 */
  const faceOn = claspFaceOn();
  const face = $('claspFace');
  if(face){
    const who = faceOn ? (state.pickedPartner||'') : '';
    /* 指紋＝**誰 ＋ 哪一張臉**：變身用掉那一刻要換圖，只比對「誰」會換不過去。 */
    const sig = who ? who+'#'+claspFaceExpr(who) : '';
    if(face.dataset.who !== sig){
      const first = !face.dataset.who;          // 第一次上場沒有「前一張」，不翻
      face.dataset.who = sig;
      const put=()=>{
        face.style.backgroundImage=''; face.style.backgroundSize=''; face.style.backgroundPosition='';
        if(who){ const st=withThumb(claspFaceCss(who));
                 if(st) face.setAttribute('style', face.getAttribute('style')+';'+st); }
        face.classList.toggle('on', !!who);
      };
      /* 翻牌（ver -1048，Ray：「立繪更換用翻牌效果」）：轉到側面那一刻才換牌，
         再轉回來。⚠ 半程的時間與 CSS 的 `faceFlip` 是同一個數字（`FLIP_MS`／
         那條 animation 的長度）—— 改一邊要改另一邊。
         ⚠ 連著換第二次要把上一支計時器收掉，不然新牌會被舊的那一支蓋回去。 */
      if(faceFlipT){ clearTimeout(faceFlipT); faceFlipT=0; }
      if(first){ put(); }
      else{
        face.classList.remove('flip'); void face.offsetWidth; face.classList.add('flip');
        faceFlipT=setTimeout(()=>{ faceFlipT=0; put(); }, FLIP_MS/2);
      }
    }
  }
  const cb=$('claspCombo');
  if(cb && faceOn){ const wrap=cb.parentNode; if(wrap) wrap.classList.remove('on'); }
  if(cb && !faceOn){
    const v=state.combo|0, prev=+cb.dataset.v||0;
    if(v!==prev){
      cb.dataset.v=v;
      const wrap=cb.parentNode;
      if(v>0){
        cb.textContent=v;
        wrap.classList.add('on');
        placeCombo();                          // 字寬變了 → 重夾（不可蓋過 HP 條）
        cb.classList.remove('pop','break'); void cb.offsetWidth; cb.classList.add('pop');
      }else if(prev>0){
        cb.classList.remove('pop'); void cb.offsetWidth; cb.classList.add('break');
        setTimeout(()=>{ if((+cb.dataset.v||0)===0){ wrap.classList.remove('on'); cb.classList.remove('break'); } }, 460);
      }else{
        wrap.classList.remove('on');
      }
    }
  }
}

/* ============================================================================
 *  間隔時限（逐格延時懲罰）
 * ========================================================================== */
/* ══ 延時懲罰的視覺化（ver -458，Ray：「讓盤面外面有一圈光圈繞著盤面
   順時針行走，走滿的時候延時懲罰發生，從左上角開始走」）══════════════════
   一條貼著盤面外緣的發光線：從**左上角**起、順時針長，走滿一圈＝時限到。
   ⚠ 它是**顯示**不是第二個計時器（鐵律 7）：每一幀讀 `state.intervalDeadline`
     與 `effIntervalLimit()` —— 懲罰何時發生仍由 startIntervalTimer 那一支決定，
     玩家每點一格（resetIntervalDeadline）光圈自己回到左上角重走。
   ⚠ SVG 的 `pathLength="100"`：dash 用 0~100 講話，與盤面實際幾何無關 ——
     盤面尺寸怎麼變（fitGridSquare）都不必重算。
   ⚠ ver -529（Ray 指定）：路徑只剩**上緣一條線**（M0,0→H100）——
     左到右跑滿＝時限到，不再繞整圈。
   ⚠ 掛在 #grid 裡（absolute，不佔 grid 版位）：buildGrid 重建盤面會把它掃掉，
     所以每一幀 `ensureDelayRing` 都會補 —— 那正好也處理了「第一次進場」。 */
let ringRaf=0;
function ensureDelayRing(){
  /* 玩家關掉延時懲罰計時器（ver -748，settings.fxOn）：不畫、有就收 ——
     懲罰本體照跑（那是玩法），只有這條線是提示。 */
  if(!settings.fxOn('delay')){
    const s0=document.getElementById('delayRing'); if(s0) s0.remove();
    return null;
  }
  let sv=document.getElementById('delayRing');
  if(sv) return sv;
  const grid=$('grid'); if(!grid) return null;
  /* ⚠⚠⚠ ver -1729：**掛在 `#grid` 的父層（`#gridWrap`），不掛在 `#grid` 裡** ——
     `#grid.saint` 是一條靜態 drop-shadow 濾鏡，這條線每幀改 dashoffset，住在裡面等於
     半個畫面的模糊每幀重算（-851 那一型的發熱源；Ray -1729：「手機過熱很快」）。
     位置由 `placeDelayRing` 照 `#grid` 的 offset 擺（含以前 `inset:-9px` 的外擴）。
     ⚠ 也因此 `buildGrid` 不再會把它掃掉 —— `stopDelayRing` 是唯一的收場。 */
  const host=grid.parentElement || grid;
  sv=document.createElementNS('http://www.w3.org/2000/svg','svg');
  sv.id='delayRing';
  sv.setAttribute('viewBox','0 0 100 100');
  sv.setAttribute('preserveAspectRatio','none');
  /* ver -529（Ray：「延時懲罰計時器在盤面上邊跑就好了，左到右跑滿觸發，
     不要跑整圈了」）：路徑改成**上緣一條線**，dash 仍用 0~100 講話。
     `.dr-glow` ＝光暈（寬而淡的第二筆，取代 -1729 前的 drop-shadow）。 */
  sv.innerHTML='<path class="dr-rail" d="M0,0 H100" pathLength="100"/>'
             + '<path class="dr-glow" d="M0,0 H100" pathLength="100"/>'
             + '<path class="dr-prog" d="M0,0 H100" pathLength="100"/>';
  host.appendChild(sv);
  ringPos='';
  return sv;
}
/* 把光圈擺到 `#grid` 上（外擴 9px，同以前的 `inset:-9px`）。四個 offset 讀取只在
   數字變了才寫 style；盤面尺寸只在 fitGridSquare 時變，所以幾乎每幀都是純比對。 */
let ringPos='';
function placeDelayRing(sv, grid){
  const k=grid.offsetLeft+','+grid.offsetTop+','+grid.offsetWidth+','+grid.offsetHeight;
  if(k===ringPos) return;
  ringPos=k;
  sv.style.left=(grid.offsetLeft-9)+'px';  sv.style.top=(grid.offsetTop-9)+'px';
  sv.style.width=(grid.offsetWidth+18)+'px'; sv.style.height=(grid.offsetHeight+18)+'px';
}
function ringTick(){
  /* 戰鬥結束＝迴圈自滅（ver -853（-893 前用詞），新探針抓到：bootIdle 建背景盤面時把這條 rAF
     帶起來、之後沒有人收 —— 首頁掛機它每幀空跑到天荒地老，鐵律 10）。
     over=true 只在勝敗定案／bootIdle（overkill 窗口 over 仍是 false，不受影響）；
     下一場 startIntervalTimer 會重新拉起來。 */
  if(state.over){ stopDelayRing(); return; }
  if(document.body.classList.contains('heat-noring')){ stopDelayRing(); return; }   // 發熱排除（ver -1805）：連迴圈一起停
  ringRaf=requestAnimationFrame(ringTick);
  const sv=ensureDelayRing(); if(!sv) return;
  const lim=effIntervalLimit()*1000;
  /* 聖徒化／overkill／cut-in 中時限不斷被重置（見 interval 那一支）→ 光圈自然停在起點。
     對話真暫停（_intPausedAt）→ 拿暫停時刻當「現在」＝光圈凍結在當下（ver -464）。 */
  const now=_intPausedAt||Date.now();
  let t=state.intervalDeadline ? 1-((state.intervalDeadline-now)/lim) : 0;
  t=Math.max(0, Math.min(1, t));
  { const grid=$('grid'); if(grid) placeDelayRing(sv, grid); }
  const off=String(100*(1-t));
  const p=sv.querySelector('.dr-prog'); if(p) p.style.strokeDashoffset=off;
  const g=sv.querySelector('.dr-glow'); if(g) g.style.strokeDashoffset=off;
  sv.classList.toggle('danger', t>0.72);     // 快走滿 → 轉紅示警
}
function stopDelayRing(){
  cancelAnimationFrame(ringRaf); ringRaf=0;
  const sv=document.getElementById('delayRing'); if(sv) sv.remove();
}
function startIntervalTimer(){
  clearInterval(state.intervalTimer);
  stopDelayRing();
  if(state.cryptRush) return;   // 墓穴突襲期間沒有延時（12-07）：夢魘化／BR 在突襲中結束時也不准把它開回來
  /* ⚠ 計時挑戰：**沒有延時懲罰**（ver -396，Ray 指定）—— 靶子不會催你，
     唯一的壓力是碼表本身。連計時器都不起，「太慢了」那一格也就不會跳。
     （光靠 `enemyAttack` 守門只擋得住扣血，那行字與 combo 歸零還是會演。）
     光圈跟著不出（它是這個計時器的臉，計時器不在它就不在）。 */
  if(state.timeAttack) return;
  ringRaf=requestAnimationFrame(ringTick);
  state.intervalDeadline=Date.now()+effIntervalLimit()*1000;
  if(_intPausedAt) _intPausedAt=Date.now();   // 對話凍結中換盤：期限是新的，補時從此刻重新起算
  state.intervalTimer=setInterval(()=>{
    if(state.over){clearInterval(state.intervalTimer);return;}
    /* 聖徒化／overkill（敵已死的追擊窗口）不受間隔壓力：**期限清成 0＝沒有倒數**
       （ver -468，Ray：「一直重覆歸零，要讓他完全不跑才行」—— 每 tick 回滿的話，
       兩次 tick 之間光圈還是會在左上角冒出一小截又縮回去，看起來像在閃）。
       deadline=0 時 ringTick 的 t 恆為 0，光圈穩定全空。
       離開這些狀態的路都會把期限接回來：換盤 loadBoard→startIntervalTimer、
       聖徒化收尾 saint.finishSaintMode→resetIntervalDeadline、盤內點格 tap→reset
       （聖徒化中點格會被下一 tick 再清回 0，無妨）。
       ⚠ overkill 不能只擋扣血——期限走到頭那一下還會把 combo 歸零，
       追擊的連段會被憑空打斷。 */
    /* ⚠⚠⚠ **惡夢化也要在這裡**（ver -1683，Ray：「NI 狀態下好像一直被延時懲罰」）——
       -671 加惡夢化時只在 **tap 那一支**照聖徒化分流（`if(state.niMode) nightmareTap(); return;`），
       **漏了這裡**。後果：`resetIntervalDeadline()` 在 tap 的那個 early-return **之後**
       （662／689／757 三處都是）⇒ 惡夢化期間**點得再快也不會重置期限**
       ⇒ 每過一個 `effIntervalLimit` 就必定「逾時」一次，而它在 niMode 走
       `enemyAttack(...,'delay')` ⇒ 震動＋紅閃＋抽倒數槽。**跟玩得好不好完全無關。**
       ⚠ 這與「受擊會抽槽」（-691）不衝突：那是**敵人打到你**，這是**間隔壓力**，
         而間隔壓力在聖徒化本來就是關掉的 —— 惡夢化是它的鏡像，那條槽自己就是計時器，
         上面再壓一層等於一罪兩罰。
       ⚠ ver -703「聖徒/夢魘化期間不算時間」那一條（碼表）**早就把 niMode 算進去了**，
         這裡漏掉純粹是抄漏了一格。 */
    if(state.saintMode||state.niMode||state.enemyHp<=0){state.intervalDeadline=0;return;}
    /* 對話真暫停（pauseForDialog）＝凍結在當下，補時在 resumeFromDialog（ver -464）；
       其他演出（雙槍/搭檔 cut-in）維持每 tick 回滿、撤下重走（發動瞬間不被連段）。 */
    if(state.cutinPlaying){ if(!_intPausedAt) resetIntervalDeadline(); return; }
    /* deadline=0＝「沒有倒數」的哨兵（上面兩個狀態清的）：不算到期 ——
       否則 overkill 收尾、敵血已回而新盤未載的那一格會誤發懲罰。 */
    if(state.intervalDeadline && Date.now()>=state.intervalDeadline){
      // 教學：第二盤在首次防禦成功前不套延時懲罰（只重置期限，手感不受壓）
      if(tutorial.delayPenaltySuppressed()){ resetIntervalDeadline(); return; }
      if(enemy.suckLooping()){ if(enemy.suckMul() && state.enemyHp>0){ breakCombo(); suckHurt(delayDamage(), 'delay'); } resetIntervalDeadline(); return; }   // D 爪擊循環期間不另外跑 D（12-14 A.L.）：延時到了只重算期限
      state.combo=0; state.counterStreak=0;  // 斷 combo＝赤爪星的連續反擊中斷（ver -2007）
      // 延時懲罰傷害＝一般怪基礎 × 該怪 DELAY_PENALTY_SCALE（Boss=0.5）；時限已由 effIntervalLimit 減
      if(state.enemyHp>0){
        enemyAttack(tutAtkDmg(delayDamage()), 'delay');
        /* 「太慢」浮字拿掉（12-30 A.L.）：只剩受擊特效、音效與掉血 */
        tutorial.onMistake('delay');   // 教學中延時 → 監察官插話（非教學為 no-op）
      }
      updateStatus(); resetIntervalDeadline();
    }
  },80);
}
/* ══ 懲罰傷害：**絕對值優先**（ver -375）══
   敵人標準卡寫的是絕對值（「延時懲罰 5 秒，攻擊力 5」）→ 有寫就直接用；
   沒寫（null）才走舊的「tuning 基礎 × 該怪縮放」。
   ⚠ 只有這兩支在算懲罰傷害（鐵律 7：一個量一個算式）—— 呼叫端不要自己再乘一次。 */
function delayDamage(){
  if(state.DELAY_DAMAGE!=null) return Math.max(1, Math.round(state.DELAY_DAMAGE));
  return Math.max(1, Math.round(DMG_DELAY*state.DELAY_PENALTY_SCALE));
}
function wrongDamage(base){
  if(state.WRONG_DAMAGE!=null) return Math.max(1, Math.round(state.WRONG_DAMAGE));
  return Math.max(1, Math.round(base));   // ver -947：`wrongPenalty.dmgScale` 已移除（沒有卡在用）
}
/* 本盤實際延時時限。卡上寫了絕對秒數（DELAY_SECONDS）就是那個數字，逐盤都一樣；
   否則＝盤面 intervalLimit + 該怪 DELAY_TIME_DELTA（Boss=-1）。下限 0.6 秒防呆。 */
function effIntervalLimit(){
  /* 米夏 NI 期間延時縮短（卡上 `lastStand.delayMul`，Ray：「NI 後延時縮短為 1/2」）。 */
  const ls = lsActive && lsCard();
  const k = ((ls && ls.delayMul>0) ? ls.delayMul : 1) * enemyTimeK();   // ×敵人減速（清醒夢，ver -2606）
  if(state.DELAY_SECONDS!=null) return Math.max(0.6, state.DELAY_SECONDS*k);
  return Math.max(0.6, (state.intervalLimit + state.DELAY_TIME_DELTA)*k);
}
/* 減速剛生效：把這一盤剩下的延時照倍率拉長（之後每次重置自然吃到 effIntervalLimit 的新值）。 */
function stretchIntervalDeadline(k){
  if(!state.intervalDeadline || !(k>0)) return;
  const now=Date.now(); state.intervalDeadline = now + Math.max(0, state.intervalDeadline-now)*k;
}
function resetIntervalDeadline(){ state.intervalDeadline=Date.now()+effIntervalLimit()*1000; }
/* 把延時計時**已經走掉的那一段**退回 frac 成（ver -2618，反擊硬直用；frac=1 ＝ resetIntervalDeadline）。
   剩餘＝剩餘＋(滿額−剩餘)×frac —— 滿額讀 effIntervalLimit（唯一那一支，鐵律 7）。 */
function easeIntervalDeadline(frac){
  if(!state.intervalDeadline) return;
  const now=Date.now(), full=effIntervalLimit()*1000, left=Math.max(0, state.intervalDeadline-now);
  state.intervalDeadline = now + Math.min(full, left + Math.max(0, full-left)*Math.min(1, Math.max(0, frac)));
}
/* 反過來：把延時計時往前推 `sec` 秒（ver -3198，黃圈反擊 tuning.suppress.blockPushSec）。最多推到現在 —— 到底了就由計時那一支照常觸發延時。 */
function pushIntervalDeadline(sec){
  if(!state.intervalDeadline || !(sec>0)) return;
  state.intervalDeadline = Math.max(Date.now(), state.intervalDeadline - sec*1000);
}
/* 普攻減延時（ver -2834，Ray：「1 是全清，0.8 是清當前延時條的 80%」）：點對一格時延時退回
   `state.enemyTapDelayClear` 成（逐隻，由 enemy.setEnemy 寫）。以前這裡是 resetIntervalDeadline 全清。
   計時沒在跑（deadline 0）時照舊整條重開 —— 第一下點擊要把計時立起來。 */
/* ver -3041（壓制力）：退回的比例＝主槍壓制力（progress.mainSuppress，30%＋星）×怪卡的 tapDelayClear（沒寫＝1）。 */
function tapEaseDelay(){
  if(!state.intervalDeadline){ resetIntervalDeadline(); return; }   // 計時沒在跑：第一下把計時立起來
  const ef = (state.enemyTapDelayClear!=null) ? state.enemyTapDelayClear : 1;
  easeIntervalDeadline(prog.mainSuppress() * ef);
}
function stopIntervalTimer(){ clearInterval(state.intervalTimer); stopDelayRing(); }

/* ============================================================================
 *  UI
 * ========================================================================== */
function updateBars(){
  enemy.syncGroup();   // 群體敵人：每掉一份血倒一個（ver -2043；冪等）
  const eh=Math.max(0,state.enemyHp), ph=Math.max(0,state.playerHp);
  $('enemyHp').style.width=(eh/state.enemyMax*100)+'%';
  $('enemyHpNum').textContent=Math.round(eh)+' / '+state.enemyMax;
  $('playerHp').style.width=(ph/state.playerMax*100)+'%';
  $('playerHpNum').textContent=Math.round(ph)+' / '+state.playerMax;
  updateEnergyClasp();
  maybeGrapple();             // 空賊船的勾索（ver -2545）：敵血掉到門檻 → 射勾索；時限內擊沉 → 收掉
  partner.checkLowHpBuff();   // 所有 HP 變動的唯一匯流點 → 高裝藥彈門檻判定（partner 內自帶各情境守門）
}
function updateStatus(){ /* 狀態列已移出畫面（下半為純數字盤），保留為相容呼叫 */ }

/* ============================================================================
 *  勝負 / 結算（combat 擁有計時 → 算 totalTime/avg → 交 inspector.settle 演出）
 * ========================================================================== */
/* ══⚠⚠ 打靶的棄權（ver -730，Ray：「給打靶遊戲都加個棄權鈕」）══════════════
   當成**沒過關**收場：走 `storyBattleEnd(true)` —— 那一支本來就是「劇本輸」
   的出口（`allowLose` 用的同一條），所以腳本那一拍的 `onLose` 分歧會照常接上，
   玩家回到店裡／劇情，不必打完。
   ⚠ 走既有的出口而不是另開一條（鐵律 8）：交棒、持久 HP、talkOnce 的記法
     全部在那一支裡，另寫一條必然漏掉其中一項。
   ⚠ `timeOver` 一併標起來：結算與腳本判「有沒有過關」讀的是它。 */
export function giveUpTimeAttack(){
  if(!state.timeAttack || state.over) return false;
  state.timeOver = true;
  return storyBattleEnd(true);
}

/* ══ 墓穴突襲（gk_crypt 的主動攻擊，12-07 Ray）══ 演出在 cryptrush.js，這裡只管規則。 */
let crPrevBoard=null;
function cryptCfg(){ const en=(GAME_CONFIG.enemies||{})[state.currentEnemyKey]; return en && en.cryptRush; }
/* A 圈命中（enemyAttack）之後隔這麼久才發動突襲：受擊特效與震動先演完一拍（12-07 Ray「a 命中以後才發生」）。 */
const CRYPT_AFTER_HIT_MS = 450;
/* A 圈命中之後叫這一支：true＝已發動、'wait'＝盤面不歸 combat 管（這一次不發動）、false＝這隻怪沒有。
   ⚠ 聖徒化／夢魘化／共鬥／破防期間盤面不歸 combat 管 ⇒ 那一次命中就不發動。 */
function cryptStartForEnemy(){
  const c=cryptCfg(); if(!c || state.cryptRush) return false;
  if(state.saintMode || state.niMode || state.coopMode || state.huntMode || state.dualWield) return 'wait';
  return crypt.start(c) ? true : false;
}
/* 破碎那一刻結算（Ray）：點完＝只結算點錯傷害（沒點錯就不吃傷）；時限到＝每剩一格 perCell HP（v4，12-07 Ray「每剩一格結算扣10hp」）＋點錯傷害，並帶走當前夥伴。 */
function cryptSettle(r){
  if(state.over) return;
  /* 12-08 Ray「墓襲的扣血機制是清盤失敗殘格每一格結算時扣10 在畫面碎的那一瞬結算」⇒ 點錯不另算、點完不扣 */
  const dmg = r.cleared ? 0 : (r.remain||0) * (r.perCell ?? 10);
  if(dmg>0){ _cryptHit=true; try{ enemyAttack(dmg, r.cleared ? 'wrong' : 'assault', undefined, true); } finally { _cryptHit=false; } }   // 第 4 參數 true＝不再排 M／延時動作片（當場結算）
  if(!r.cleared && !state.over) cryptTakePartner();
}
/* 帶走當前夥伴（Ray：「如果是安中招出來就強制換索 反之亦然 兩個都被抓就留空 並且要留紀錄兩人的是否中招」）
   紀錄＝旗標 `crypt_taken_<搭檔鍵>`（打完之後的劇情對話差分讀它）。
   換人的名單＝這一場戰鬥卡的 `partners`；名單上沒被帶走的下一位上場，都被帶走＝無夥伴。 */
function cryptTakePartner(){
  const cur=state.pickedPartner; if(!cur) return;
  saint.abortForPartnerLoss();   // 12-08 Ray「墓襲播放中發動 NI／共鬥，夥伴被帶走仍會播 OBE」：人都被帶走了，她的 NI／共鬥當場靜默收掉（不演熔斷／飛刀耗盡）
  cryptTakenFx(cur);
  prog.addFlags(['crypt_taken_'+cur]);
  const sb=((GAME_CONFIG.battles||{})[state.scriptBattleId])||{};
  /* 換人看**這一場**被吞過誰（state.cryptTaken，開場歸零、同一局帶過場），不看旗標 ——
     旗標是給戰後劇情讀的紀錄，會跟著存檔留下來；拿它判的話重打一次就可能兩個都不在（12-07 Ray：
     「安雅被吞了就換剩下的索，索被吞了就換剩下的安，兩個都被吞了就留空」）。 */
  state.cryptTaken = state.cryptTaken || {};
  state.cryptTaken[cur] = true;
  const pool=(sb.partners||(cryptCfg()||{}).partners||[]).filter(k=>k!==cur && !state.cryptTaken[k]);   // 戰鬥卡沒列 partners 就用敵人卡 cryptRush.partners（12-07 Ray「夥伴被帶走要換下一個」：每一場墓穴突襲都換，不只 tomb_low_final）
  const nx=pool[0]||null;
  state.activeUsedBy = state.activeUsedBy || {};
  state.activeUsedBy[cur] = !!state.partnerActiveUsed;
  state.partnerActiveUsed = nx ? !!state.activeUsedBy[nx] : true;
  setPickedPartner(nx);
  updateEnergyClasp();
  const nm=((GAME_CONFIG.partners||{})[cur]||{}).name;
  if(nm) floatDmg(nm+i18nT(' 被帶走了'),'50%','30%',true);
}
/* 被帶走的那一刻（12-07 Ray「被帶走的夥伴頭像切成熔斷然後透明放大 播vo」）：
   在月彎頭像的位置疊一張**熔斷臉**（卡上 faceSpent，同「沒招了」那一張），一邊放大一邊淡掉；同時播卡上 takenVoice。
   ⚠ 疊的是複本：底下真正的頭像照舊由 updateEnergyClasp 換成下一位（或收掉）。 */
function cryptTakenFx(who){
  const p=(GAME_CONFIG.partners||{})[who]||{};
  const vk=p.takenVoice; if(vk && asset(vk)){ try{ SFX.playVoice(asset(vk), sfxGain(vk)); }catch(_){} }
  const face=$('claspFace'); if(!face) return;
  const r=face.getBoundingClientRect(); if(!r.width) return;
  const css=withThumb(faceStyle(String(who).toUpperCase(), FACE_ZOOM, p.faceSpent||'') || claspFaceCss(who)); if(!css) return;
  const el=document.createElement('div');
  el.style.cssText='position:fixed;left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px;border-radius:50%;overflow:hidden;pointer-events:none;z-index:9500;background-repeat:no-repeat;'+css;
  document.body.appendChild(el);
  el.animate([{ transform:'scale(1)', opacity:1, filter:'brightness(1)' },
              { transform:'scale(1.25)', opacity:1, filter:'brightness(1.3)', offset:0.18 },
              { transform:'scale(3.2)', opacity:0, filter:'brightness(1.6) blur(2px)' }],
             { duration:1200, easing:'cubic-bezier(.3,.1,.4,1)', fill:'forwards' });
  setTimeout(()=>el.remove(), 1300);
}
function stopAll(){ owedMiss=null; atkShoot.clear(); prog.setBattleAllStars(null);
  stopSweep();   // 掃射逐格計傷（12-25 效能：勝負／離戰當下就停，不等下一拍）
  coffin.clearAll();
  crypt.abort(); crPrevBoard=null; clearTimeout(enemyAttack._crT);
  document.body.classList.remove('timeattack');   // 棄權鈕：所有結束路徑的匯流點（ver -730）
  stopIntervalTimer();   // 含光圈（ver -464 修：raw clearInterval 會把 rAF 留著抱過期 deadline 繼續畫）
  clearTimeout(state.atkBuffTimer);
  endOverkillFx();       // 中途退出/結算時清 overkill 限時與藍光
  tutorial.abort();      // 教學中途收場（goHome/勝負/重開場）：只撤 UI，不記已看
  defense.stopAll();
  enemy.clearFeathers(true);   // 羽蛇封窗的羽毛（ver -2792）
  saint.stopTimers();    // 停聖徒化計時器（saintTimer / saintReactTimer）
  weapon.stopTimers();   // 停雙槍破防計時器（dualTimer）
  clearLucidFlood(false);   // 明晰之夢的金光（ver -746）：任何結束路徑都收掉，不爆散
  enemy.stopAirMotion();   // 戶外空戰的接舷漂移（ver -2499）
  enemy.freezeBattleBgVideo();   // 戰鬥動態背景（ver -2729）：12-06 改成凍在當下那一格，淨化／閉棺時上半才不會黑；真的收掉在 killBattleFrame／goHome
  enemy.stopSakura();    // 鹿主的櫻花狂亂（ver -899）：它是全螢幕的層＋一支還在響的音
  enemy.stopHolyBurst(); // 王座徘徊者的放光（ver -1351）：同上
  enemy.stopSkyBattle(); // 空戰的視差背景（ver -2444）：一個 rAF＋四層 DOM
  clearTimeout(grappleT); grappleT=0; enemy.clearGrapple();   // 勾索（ver -2545）：任何結束路徑都收
  enemy.stopEntranceSe(); // 登場音（龍吟／詠唱）在結束時淡出（ver -1881）
  enemy.bwSndStop();      // 樹皮巢蜂的振翅循環（12-13）：任何結束路徑都收
  enemy.suckStop();       // 吸根蚊的吸血／嗡嗡聲（12-12）：任何結束路徑都收
  stopLastStand();       // 米夏的 NI 回血計時（ver -1964）
  brShotN=0; brVoiceOk=false;   // BR 受創語音計數（ver -1969）：戰鬥中途收場也歸零
}

/* ---- 計時碼表（連戰用；規則：只在「盤面可點且非 overkill／非聖徒化」時作動）----
 *  clockResume：盤面可點才起算（敵活著、非結算/演出/轉場/聖徒化）。多處呼叫皆冪等（僅在暫停中才起算）。
 *  clockPause ：敵死(overkill)/轉場/cut-in/結算時暫停，把這段併入 runElapsedMs。
 *  clockElapsedMs：目前累計＝已併入 + 進行中的一段。overkill 與轉場自然不計入。
 *  ⚠ saintMode 一併排除：聖徒化是獨立計時的演出段（倒數槽自有節奏、盤面規則不同），
 *    不該算進「實打時間」。守在 clockResume 而非只在進場暫停一次——tap() 每次點擊都會
 *    呼叫 clockResume，只暫停一次會被聖徒化期間的點擊立刻重新起算。
 *  ⚠⚠ **惡夢化（niMode）同理**（ver -703，Ray：「聖徒/夢魘化期間不算時間」）——
 *    它是聖徒化的鏡像，同樣有自己的倒數槽與盤面規則。漏了它的話，NI 那 12.8 秒
 *    會整段算進攻略時間，而玩家在那段裡根本不是在「打」。 */
function clockResume(){
  if(state.clockRunSince===0 && !state.over && state.enemyHp>0
     && !state.cutinPlaying && !state.transitioning && !state.saintMode && !state.niMode){
    state.clockRunSince=Date.now();
  }
}
function clockPause(){
  if(state.clockRunSince>0){
    state.runElapsedMs += Date.now()-state.clockRunSince;
    state.clockRunSince=0;
  }
}
function clockElapsedMs(){
  return state.runElapsedMs + (state.clockRunSince>0 ? Date.now()-state.clockRunSince : 0);
}
function resetClock(){ state.runElapsedMs=0; state.clockRunSince=0; }

/* 退出確認框／戰鬥中對話：真暫停／續玩。cutinPlaying 已擋新大絕/敵傷害/點擊/間隔懲罰；
 *  這裡再凍結攻擊圈縮放 + 碼表 + 延時（間隔）倒數，續玩時原樣接回
 *  （clockResume 需在清旗標後呼叫）。
 *  延時倒數的凍結（ver -464，Ray：「跑對話的時候延時懲罰條不要動，停在當下位置，
 *  對話解除才繼續」）：與 defense.pauseThreats 同一套補時慣例 —— 記下暫停時刻，
 *  續玩把暫停時長加回 intervalDeadline ＝ 剩餘時間不變；光圈（ringTick）在凍結中
 *  拿暫停時刻當「現在」，畫面就停在當下。
 *  ⚠ 只凍對話（走這兩支的路徑）；cut-in（雙槍/搭檔）不走這裡，維持原本
 *    「演出中每 tick 歸零、撤下重走」的設計（發動瞬間不被連段）。 */
let _intPausedAt = 0;
/* ══⚠⚠⚠ **cut-in 一律凍結**（ver -1779，Ray：「cut-in 期間遊戲要凍結，不可在 cut-in 期間還在縮圈」
   「cut-in 規則應該通用，只要 cut-in 就 freeze」）══ 縮圈、延時（間隔）倒數停在當下，撤下原樣接回。
   ⚠ 收在 `saint.playCutin`／`playSaintCutin` 這兩個 CI 的唯一入口（經 api 注入，鐵律 8）。
   ⚠ 疊層安全：只收**自己**凍的那一份（對話層已經凍著時 `pauseThreats` 回 false、_intPausedAt 已有值 → 這裡不解）。 */
export function cutinFreeze(opt){
  const tk = { th: defense.pauseThreats(), iv:false, en:!(opt && opt.bt) };
  if(tk.en) enemy.holdActs(true);   // 12-18 A.L.：CI 期間敵人動作暫停、HP 鎖定（子彈時間不算 CI，不停）
  if(!_intPausedAt){ _intPausedAt = Date.now(); tk.iv = true; }
  return tk;
}
export function cutinThaw(tk){
  if(!tk) return;
  if(tk.th) defense.resumeThreats();
  if(tk.en) enemy.holdActs(false);
  if(tk.iv && _intPausedAt){ state.intervalDeadline += Date.now()-_intPausedAt; _intPausedAt = 0; }
}
export function pauseForDialog(){
  state.cutinPlaying = true;
  clockPause();
  defense.pauseThreats();
  if(!_intPausedAt) _intPausedAt = Date.now();   // 疊次暫停取最早那一刻（教學中已暫停＝冪等）
}
export function resumeFromDialog(){
  state.cutinPlaying = false;
  defense.resumeThreats();
  clockResume();
  if(_intPausedAt){ state.intervalDeadline += Date.now()-_intPausedAt; _intPausedAt = 0; }
}

/* ---- Overkill 演出/限時 ----
 *  進場（擊殺瞬間，enemyDamage 呼叫）：盤面藍光 + 鈴鐺音 + 起 3 秒限時。
 *  限時到（autoClearOverkill）：殘留格連環碎裂 → 鎖點擊 1 秒（碼表已停，天然不計時）
 *  → finishEnemyOrAdvance。所有 overkill 結束路徑（自然清盤/按錯/逾時/聖徒化擊殺）
 *  都經 finishEnemyOrAdvance → endOverkillFx 統一清理（冪等）。 */
let overkillTimer=null;
/* ══ 人類不給 OVK（ver -2048，Ray：「人類敵人不給 ovk」）══
   判定只有這一支（鐵律 7）：卡上 `kind:'human'` ＝沒有 overkill 那一段；
   個案要給回來就在卡上寫 `overkill:1`。 */
/* 必出 overkill（12-04 Ray 王座徘徊者：「讓BOSS必出ovk 這樣就可以趁ovk移到正確大小」「重點就是不要跳」）：
   卡上 `ovkAlways` ⇒ 擊殺落在最後一格（盤面清空、沒有 overkill 可打）時，就地補一盤新的給 overkill 敲（不轉場、不排攻擊），
   這一段裡敵人推到倒地片的框（enemy.nearTick），倒地片開播時不跳。一次擊殺只補一次（鑰匙＝killTime）。 */
let ovkRefillFor=0;
function ovkRefill(){ const en=(GAME_CONFIG.enemies||{})[state.currentEnemyKey];
  if(!(en && en.ovkAlways) || state.over || state.saintMode || state.niMode || state.dualWield || noOverkill() || ovkRefillFor===state.killTime) return false;
  ovkRefillFor=state.killTime;
  state.boardIndex++; const g=boardGridFor(state.boardIndex); state.N=g.grid; state.cols=g.cols;
  buildGrid(); state.expect=1; $('grid').classList.add('overkill'); state.transitioning=false;
  advanceExpectPastCleared(); armOverkillLimit(); return true; }
function noOverkill(){
  const en=(GAME_CONFIG.enemies||{})[state.currentEnemyKey];
  return !!(en && en.kind==='human' && !en.overkill);
}
/* 擊殺那一下**直接閉棺**（ver -2049，Ray：「不要給 ovk 就是直接閉棺，不管殘格」）——
   殘格不碎、不等，直接走「一隻怪倒下」的匯流點（finishEnemyOrAdvance → 換敵／win 閉棺）。
   BR 開著就順手關窗（onDualClosed 看到「人類已死」就不再走 OVK 收尾）。
   聖徒化中擊殺不碰：那一段的收尾歸 saint。 */
function skipOverkill(){
  if(state.saintMode) return;
  state.cells.forEach(c=>c.classList.remove('next'));
  state.overkillClean=true;
  clearAtkBuff();
  if(state.dualWield) weapon.endDual();
  state.transitioning=true;                       // 這一拍之後不再吃點擊
  enemy.playKillFall();                           // 單人敵人有倒地動畫就播（ver -2065，Ray：「man 戰閉棺也要等倒地播了才開始關」）
  /* 等倒地播完才閉棺：群體＝最後倒下的那個人（ver -2063）、單人＝上面那一段（-2065），都記在 enemy.fallPendingMs。 */
  setTimeout(()=>{ if(state.over) return; state.transitioning=false; finishEnemyOrAdvance(); }, enemy.fallPendingMs());
}
function enterOverkillFx(){
  $('grid').classList.add('overkill');            // 數字藍光（見 style.css #grid.overkill）
  try{ SFX.play(asset('se_glasscrack'), sfxGain('se_glasscrack')); }catch(_){}   // 裂紋輻射音（ver -839）
  SFX.play(asset('sfx_startbt'), sfxGain('sfx_startbt'));   // 神楽鈴（StartBT_SE，擊殺這一槍；之後每槍由 enemyDamage 補鈴）
  /* ══⚠⚠⚠ **BR 中擊殺：窗口不收，改用瞄準點打完這一段 overkill**（ver -1337，
     Ray 定案：「br ovk 時下方磚不可點」「ovk 兩種結束條件：① 敵 hp 歸零 3 秒
     ② br 額點完」「ovk 時 br 配額＝殘磚數」）══
     舊版（-1335 以前）是「殺敵瞬間 `endDual()`」，理由是 endDual 會 `buildGrid`
     憑空生出一盤新的 overkill 盤 —— 那個理由自 ver -1330 起就不存在了。
     現在：**窗口留著、盤面照舊鎖著**（`.dualwield` 還在 ⇒ `tap` 與 CSS 兩道都還擋著），
     玩家繼續打瞄準點，那幾發由 `enemyDamage` 進 overkill 點數。
     ⚠⚠ **額度重設成「殘磚數」**（不是原本的 ×2）—— 這一段是 overkill 不是破防，
       份量由 Ray 定成一磚一發。
     ⚠ 兩個結束條件：**3 秒到**（由 **BR 自己那一支計時器**跑，見 `weapon.setDualBudget`）
       或 **額度打完**。兩條都是「BR 關窗」，收尾統一在 `onDualClosed`（唯一的收尾）。 */
  state.cells.forEach(c=>c.classList.remove('next'));   // 免順序（含聖徒化追打）→ 撤下「下一格」高亮
  if(state.saintMode) return;   // 聖徒化：3 秒限時不套（由倒數槽/反應時限施壓），saintTap 走免順序分支
  // 照順序獎勵的起點：擊殺這一槍可能來自雙槍/反擊（免順序清格），游標會停在已消格上
  //   → 先推到下一個還活著的號碼，玩家一進 overkill 就接得回順序鏈。
  advanceExpectPastCleared();
  /* ══ BR 還開著 → **這一段由 BR 自己跑**（ver -1338，Ray：「BR 時優先走 BR，
     BR 的三秒跑完就結束」）══ 額度換成殘磚數、BR 的計時器重設成 overkill 的 3 秒，
     盤面維持鎖住。
     ⚠ **不要再 `armOverkillLimit()`**：那會變成兩支計時器同時在跑（BR 的與 overkill
       的），誰先到誰收尾 —— 讀起來就是「有時候 3 秒有時候 6 秒」。收尾統一在
       BR 關窗那一刻（`onDualClosed`）。 */
  if(state.dualWield){
    const left=state.cells.filter(c=>!c.classList.contains('done')).length;
    weapon.setDualBudget(left, IDLE_END_MS);
    return;
  }
  armOverkillLimit();
}
/* ══ overkill 的**閒置逾時**（ver -1434，Ray：「兩秒內不點下一格就結束」）══
   起算／重設只有這一支（鐵律 8）：擊殺那一刻、BR 收窗那一刻、**以及每一次點到格子**。
   ⚠ 它現在是「距離上一次點擊」不是「這一段的總長」—— 還在打就一直開著。 */
function armOverkillLimit(){
  clearTimeout(overkillTimer);
  overkillTimer=setTimeout(autoClearOverkill, IDLE_END_MS);
}
/* ══ BR 窗口關掉的那一刻要做什麼 —— 判定只有這一支（ver -1338）══
   · 敵人還活著 → 殘磚一次性消除（-1330 那一條）
   · 敵人已經死了（BR 中途擊殺）→ **直接收掉這一段 overkill**（連環碎裂 → 進下一隻）。
     BR 的計時器就是那 3 秒（見 `enterOverkillFx`），所以「BR 關窗」＝「這一段結束」，
     兩個結束條件（3 秒到／額度打完）都會走到這裡來 —— 收尾只有一條路（鐵律 8）。
   ⚠⚠ **不要把盤面交還給玩家點**：Ray 定的是「br ovk 時下方磚不可點」「不要解鎖」，
     這一段從頭到尾都不給點；殘磚由 `autoClearOverkill` 自己碎掉。
   ⚠ 這裡是在 `endDual` 裡面被叫的（`dualWield` 已經是 false），所以
     `autoClearOverkill` 內那一行 `if(state.dualWield) weapon.endDual()` 不會再遞迴。 */
export function onDualClosed(){
  if(state.brt) enemy.brtStop();       // 對射收槍（12-22）
  brShotN=0; brVoiceOk=false;          // 受創語音的 BR 計數歸零（ver -1969）
  if(state.over) return;
  if(state.enemyHp>0){ brSweepBoard(); return; }
  if(state.saintMode) return;
  if(noOverkill()) return;                       // 人類：skipOverkill 已經直接閉棺（ver -2049）                    // 聖徒化的追打不吃這一套
  clearTimeout(overkillTimer); overkillTimer=null;
  autoClearOverkill();
}
function endOverkillFx(){
  clearTimeout(overkillTimer); overkillTimer=null;
  $('grid').classList.remove('overkill');
}
function autoClearOverkill(){
  overkillTimer=null;
  if(state.over||state.transitioning||state.cutinPlaying||state.enemyHp>0||state.saintMode) return;
  /* ══⚠⚠ **「ovk 完全清空殘額」就在這一刻量**（ver -1389，Ray 的追逐規則）══
     這一支是 overkill 收尾的**匯流點**（3 秒到／BR 關窗兩條路都走它，鐵律 8）——
     此刻還沒碎掉的格子有幾個，就是玩家**沒**點完的幾個。0 個＝clean。
     ⚠ 量在 forEach **之前**：那一圈就是替玩家把剩下的碎掉，量在後面永遠是 0。
     ⚠ 它是**這一場**的量（`startGame` 歸零），由 `modules/town.js` 的追逐讀 ——
       那邊只讀不算（鐵律 7）。 */
  state.overkillClean = state.cells.every(c=>c.classList.contains('done'));
  /* ⚠⚠ 惡夢化中殺的：不管殘格點完沒有，一律交給 NI 的處決收尾（ver -1700，見
     `saint.niExecuteOnKill`）—— 它會碎格、演 EXSECUTIŌ、再 `onEnemyDefeated`。 */
  if(state.niMode){
    state.cells.forEach(c=>{ if(!c.classList.contains('done')){ c.classList.add('done'); c.classList.remove('next'); enemy.shatterCell(c); } });
    clearAtkBuff();
    if(state.dualWield) weapon.endDual();
    if(saint.niExecuteOnKill()) return;
  }
  // 全數字磚破碎：殘留格逐一 done+碎裂，40ms 錯開成連環爆
  let k=0;
  state.cells.forEach(c=>{
    if(c.classList.contains('done')) return;
    setTimeout(()=>{ c.classList.add('done'); c.classList.remove('next'); enemy.shatterCell(c); }, (k++)*40);
  });
  SFX.heavyHit();
  clearAtkBuff();
  if(state.dualWield) weapon.endDual();           // 雙槍窗口若橫跨 overkill，一併收掉
  state.transitioning=true;                       // 延 1 秒插入下一盤：鎖點擊、碼表不 resume（不計時）
  setTimeout(()=>{
    if(state.over) return;
    state.transitioning=false;
    finishEnemyOrAdvance();
  }, OVERKILL_NEXT_DELAY_MS);
}

/* ══⚠⚠⚠ **淨化與關門是同時的，不要把門押後**（ver -1008，Ray：「淨化跟關門同時
   就好，因為有些 boss 自帶背景，不同時會露陷」）══
   -1007 曾經讓門等 0.6 秒，好讓淨化演得完 —— 但怪一散開，卡上自帶背景的那幾隻
   就會露出一張**空的背景**（怪沒了、門還開著），那比看不到淨化更糟。
   ⚠ 真正的洞不在時序，在**可見性**：`#storyStage.on` 會把 `#app` 整層藏起來
     （鐵律 10，ver -849）。門開著的那幾秒本來就該露出戰鬥層（`kerb-open` 那一段
     CSS 的原話：「縫裡要露出底下的戰鬥畫面」），修在 style.css 那一條例外。
   ⇒ 兩件事因此同時成立：淨化 600ms、兩扇合上 900ms（`KERB_T.open`）——
     怪在門闔上的過程中散掉，門闔上時它剛好不見了。 */
/* ---- 敵死收尾：局內還有下一敵→轉敵、否則→結算 ---- */
/* 「這是不是最後一名敵人」只有這一支（鐵律 7）。
   教學戰／劇情插入戰＝單敵一場，永遠是最後一名。
   （ver -499（-893 前用詞）：聖徒化 overkill 的 EXSECUTIŌ 不再看這個 —— Ray：「只要清空敵 hp
   就發生」；這一支現在只剩 finishEnemyOrAdvance 在用。） */
/* 點錯生怪（ver -2980，節制者）：分離怪出場、敵人總血量 +hp（同一條血條，先扣的那一份算分離怪的，見 enemy.spawnAbsorb） */
/* 大招一次生 k 隻（defense ULT_ACTS.spawn，12-18）：照站位能生幾隻就生幾隻，回傳生出幾隻 */
/* 大招生子機（12-18 A.L.「大招也要播生出子機動畫」）：先播本體的分離動畫（同點錯那一支 M），打到那一格才生出 k 隻；站位全滿回 0（defense 改出一般圈） */
export function ultSpawn(k){ const ms=((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).missSpawn; if(!ms || enemy.spawnCount()>=(ms.max||2)) return 0;
  const go=()=>{ if(state.over || state.enemyHp<=0) return; spawnBurst(k); };
  const w=enemy.playActionClip('miss', null, { onHit:go }); if(!(w>0)) go(); return k; }
export function spawnBurst(k){ let n=0; for(let i=0;i<k;i++){ if(missSpawnNow(true)) n++; else break; } return n; }   // 12-18 A.L.「大招生的子機不要加血」：不加總血量（子機那一份從本體現有的血裡算）
export function missSpawnNow(noHp){ const r=enemy.summonSpawn(); if(!r) return false; if(!noHp){ state.enemyHp+=r.hp; state.enemyMax+=r.hp; updateBars(); } spawnAssaultLoop(r.id, true); return true; }
/* 分離怪自己的攻擊圈（ver -2983／-2990）：每一隻在場就照牠卡上的 assaultEvery 另外出圈（一隻一圈），跟本體的圈同時存在；牠倒了／換怪／打完就停。 */
function spawnAssaultLoop(id, first){
  const inf=enemy.spawnInfo(id), c=inf && (GAME_CONFIG.enemies||{})[inf.card]; if(!c) return;
  const ev=c.assaultEvery||[3,5], wait=(first?1.2:0)*1000 + (ev[0]+Math.random()*(ev[1]-ev[0]))*1000;
  setTimeout(()=>{ if(state.over || !enemy.spawnAlive(id)) return; defense.spawnExtraThreat(c.attack||10, id); spawnAssaultLoop(id, false); }, wait); }
function finishEnemyOrAdvance(){
  /* ══⚠⚠⚠ **不論血是怎麼歸零的，型態切換一定要發生**（ver -1486，Ray 定案：
     「應該要讓它不論怎麼歸零都會開第四型態」）══
     這一支是**「一隻怪倒下」的唯一匯流點**（自然清盤／按錯／逾時／聖徒化擊殺
     ——它自己的註解就這麼寫著）⇒ **守門放這裡，日後多出任何一條路都自動吃到**
     （鐵律 8：規矩做成一道門，不是一份清單）。
     ⚠ 換型態的那 2.5 秒裡「牠」其實不存在：舊卡的血歸零、新卡還沒掛上 ——
       這段時間任何人問「牠死了嗎」，答案都是**還沒**。
     ⚠ 空窗結束時 `maybeMorph` 的收尾自己會換卡＋`loadBoard(0)`，不必這裡接手。 */
  if(morphSwapping) return;
  /* 群戰的 overkill 留著最後一隻吃子彈（ver -3021）：到這裡才放牠倒，倒完再往下走（換敵／閉棺）。 */
  { const ms=enemy.releaseGroupLast(); if(ms>0){ endOverkillFx(); state.transitioning=true;
      setTimeout(()=>{ if(state.over) return; state.transitioning=false; finishEnemyOrAdvance(); }, ms); return; } }
  endOverkillFx();   // overkill 藍光/限時統一在此清理（所有結束路徑的匯流點，冪等）
  /* ══ 總擊場數 +1（ver -1023，Ray：「統計…總擊場數」）══ 「場」＝一隻怪（§0.5），
     而**這裡是「一隻怪倒下」的唯一匯流點**（自然清盤／按錯／逾時／聖徒化擊殺
     四條路都經過它，同上面那幾件事的理由，鐵律 8）——**包含連戰的中間場**。
     ⚠ 教學戰不記：那一場的怪是打不死的道具，記進去統計就會騙人。 */
  if(!state.tutorialRun){ try{ prog.addKillStat(1); }catch(_){} }
  saint.applyInstallReload();   // ver -1775：這一場欠著的回填（MB／處決／烙印星）換怪才兌現
  if(!state.tutorialRun){ try{ prog.drinkTick(); }catch(_){} }   // 酒（ver -3194）：清掉一隻怪＝少一場（三場或安全點，先到先算）
  partner.onEnemyCleared();   // 九階「方舟」：無傷擊殺 → 已用掉的一次性被動重新上膛（ver -707）
  /* 血歸零 → **淨化**（ver -588，Ray：「怪 hp 歸零後淡出」）。
     ⚠ 掛在這個**匯流點**（鐵律 8）：自然清盤／按錯／逾時／聖徒化擊殺四條路都經過它。
     ⚠ 連戰換敵那一條不掛：那一隻是被「掠過」不是被淨化，它有自己的 `enemy-leave`。 */
  /* 擊敗演出要先演完才閉棺的（ver -3066，羽蛇 deathFx:'dive'）：purgeEnemy 回傳毫秒數 ⇒ 鎖點擊、等它演完再 win()。 */
  { const ms=enemy.purgeEnemy()||0;   // 連戰換下一隻（挑戰的 lineup）已撤（ver -3133）：每一場都是最後一隻
    if(ms>0){ state.transitioning=true;
      if(directExitCard()) setTimeout(()=>blackOut(260), Math.max(0, ms-260));   // directExit：劃完那一刻已經全黑，不讓戰鬥畫面再露出來（ver -3105）
      setTimeout(()=>{ state.transitioning=false; if(!state.over) win(); }, ms+150); return; } }
  win();
}
/* ══⚠⚠⚠ **型態切換**（`morph`，ver -1418，Ray：「空中戰敵人有兩型態…敵 hp 50%
   以下放光…放光完換第 4 型態」）══════════════════════════════════════════════
   卡上寫 `morph:{ hp:<百分比>, to:'<下一張卡>', fx:'<受擊特效名>' }`。
   **判定與執行只有這一支**（鐵律 8）—— 它掛在 `hitDamage` 那唯一一個扣血點上。

   ⚠⚠ **與連戰（`advanceEnemy`）是兩件事**：那個是「這一隻死了，換下一隻」
     （會併 overkill、併時間、重開盤序）；這個是**同一隻換了個樣子** ——
     血條重開、立繪換掉，但**局／場的帳一個都不動**（§0.5：換一隻怪才是換一場，
     而這在敘事上仍是同一隻）。
   ⚠⚠ **只放光不受擊**（Ray 的原話）：走 `enemy.showHitFx(fx)` 而**不是**
     `enemyAttack()` —— 後者會扣血、記失誤、破無傷、震畫面。這一下是演出不是攻擊。
   ⚠ **一場只換一次**：`morphed` 由 `startGame` 歸零（同那一排每場重置的狀態）。
     不擋的話 50% 以下每挨一發都會再換一次。
   ⚠ 等放光演完才換圖（`HOLY_SWAP_MS`）：光還在綻放時把立繪抽掉，
     讀起來是「牠消失了」而不是「牠變了」。
   ⚠ `transitioning` 期間鎖點擊：換卡的那一瞬盤面還是舊的，讓玩家點下去會打到
     還沒設定好的新怪（同 `advanceEnemy` 的作法）。 */
/* ⚠⚠ ＝ `enemy.js` 的 `HOLY_GROW_MS`（光**綻放完、蓋滿畫面**的那一刻）——
   改一邊要改另一邊。ver -1433 隨光圈再放慢一半：1100→2200。
   ⚠ 換圖就是要發生在**光最亮、蓋住整個畫面**的那一刻（Ray：「先用光圈特效全蓋，
     光圈散去以後進入第四型態」）—— 等光真的散完才換，玩家會先看到舊型態還站著。 */
const HOLY_SWAP_MS = 2500;   // ver -1449：與 enemy.js 的 HOLY_GROW_MS 同一個數字（＝首頁那一顆的 2.5s）
/* ══ 空賊船的勾索 → 登艦戰（卡上 `grapple:{hp,sec,to}`，ver -2545，Ray：「空賊船 hp 50 以下會射出勾鎖…
   勾鎖射出後沒戰勝就進登艦戰」）══ 一局一次：血掉到 hp% 以下 → 射勾索；sec 秒內沒擊沉 → 船飛走、船員滑下、
   一個人影的剪影全景落下、劃過時換成 `to` 那張卡（背景寫在那張卡上；-2559 起不閉棺）。擊沉了就跟著船一起收（clearGrapple）。
   判定掛在 updateBars（所有血量變動的匯流點，同 checkLowHpBuff）。 */
let grappleFired=false, grappleT=0, grappleTo=null;
function resetGrapple(){ grappleFired=false; grappleTo=null; clearTimeout(grappleT); grappleT=0; enemy.clearGrapple(); }
function maybeGrapple(){
  const card=(GAME_CONFIG.enemies||{})[state.currentEnemyKey], g=card && card.grapple;
  if(grappleFired && grappleT && state.enemyHp<=0){ clearTimeout(grappleT); grappleT=0; enemy.clearGrapple(); return; }   // 時限內擊沉
  if(!g || grappleFired || state.over || morphSwapping || state.enemyHp<=0) return;
  if(state.enemyHp > state.enemyMax*((+g.hp||50)/100)) return;
  grappleFired=true;
  /* 要登艦的那一組現在就抽、現在就預載（-2589）：10 秒後換卡時格子多半已經載好，不會先站著不動 */
  grappleTo=Array.isArray(g.to) ? g.to[(Math.random()*g.to.length)|0] : g.to;
  enemy.preloadGroupCard(grappleTo);
  enemy.fireGrapple(g);
  const key=state.currentEnemyKey;
  grappleT=setTimeout(()=>{ grappleT=0; boardShip(g, key); }, (g.sec||10)*1000 + enemy.grappleFlyMs());
}
function boardShip(g, key){
  /* `to` 可以是一張卡或一串卡（隨機抽一張，-2575 空賊群戰 8 組） */
  const to=grappleTo || (Array.isArray(g.to) ? g.to[(Math.random()*g.to.length)|0] : g.to);
  if(state.over || state.enemyHp<=0 || state.currentEnemyKey!==key || !(GAME_CONFIG.enemies||{})[to]){ enemy.clearGrapple(); return; }
  morphSwapping=true; state.transitioning=true;      // 演出期間鎖點擊、不吃傷害（同換型態）
  stopIntervalTimer();
  defense.resetEnemyTimers();                        // 收掉船的紅點與排程
  clearVenom();
  /* -2559：不閉棺 —— 剪影劃過畫面正中那一刻換卡（甲板背景跟著那張卡），劃完才放手 */
  enemy.boardingRun(g,
    ()=>{ if(state.over) return; enemy.clearGrapple(); enemy.setEnemy(to); state.killTime=0; updateBars(); },
    ()=>{ if(state.over) return; morphSwapping=false; state.transitioning=false; loadBoard(0); updateBars(); });
}
let morphed=false;
/* 戰鬥卡上的 morph（12-08）：`morph:{ from:'<卡>', hp:<百分比>, to:'<卡>', clip:'<變身片資料夾>' }` ＝只有**這一場**會變（同一張敵人卡在別場照舊不變）。 */
function battleMorph(){ const b=state.scriptBattleId && (GAME_CONFIG.battles||{})[state.scriptBattleId], m=b && b.morph; return (m && (!m.from || m.from===state.currentEnemyKey)) ? m : null; }
/* ⚠⚠⚠ **「正在換型態」與「換過了」是兩件事**（ver -1486）：
   `morphed` ＝這一場換過了（一場只換一次）；`morphSwapping` ＝**換卡的那 2.5 秒空窗**
   （血已經是 0、新卡還沒掛上）。少了後者，空窗裡任何一條「看到血是 0 就收場」的路
   都會把下一個型態吃掉 —— 見 `enemyDamage` 與 `clearBoard` 的兩道守門。 */
let morphSwapping=false;
export function resetMorph(){ morphed=false; morphSwapping=false; }
/* ══⚠⚠⚠ **`onDeath:true` ＝「第一條血打完才變」**（ver -1433，Ray：「龍把第一條血
   打完進入第二型態，第二型態血 500」）══
   與百分比門檻是**兩種**，卡上選一種：
     · `morph:{ hp:50, to:… }`        血掉到 50% 就變（-1418 的空中戰）
     · `morph:{ onDeath:true, to:… }` 血**歸零**那一刻變（兩條血的 BOSS）
   ⚠⚠ 它必須攔在「敵人死了」那一整套演出**之前** —— 所以這一支現在**回傳 true**
     ＝「這一下被型態切換接走了」，呼叫端看到就不要再走死亡流程
     （同惡夢化自爆下限那條的教訓：先攔住，不要打完再把牠救回來）。 */
function maybeMorph(){
  if(morphed || state.over) return false;
  const card=(GAME_CONFIG.enemies||{})[state.currentEnemyKey];
  const m=battleMorph() || (card && card.morph);
  if(!m || !m.to || !(GAME_CONFIG.enemies||{})[m.to]) return false;
  if(m.onDeath){
    if(state.enemyHp>0) return false;                // 還有血＝還沒到那一刻
  }else{
    /* ⚠⚠⚠ **一擊跨過門檻、順手把血打到 0 的那一下也要變**（ver -1434，Ray：
       「第三形態怎麼打完 hp 就結算了？第四型態呢？」）══
       -1418 這裡寫的是 `if(state.enemyHp<=0) return false;`（「打死了就不換」）——
       於是**一擊從門檻之上直接打到 0** 就直接走死亡結算，第四型態整個跳過。
       空中戰特別容易：第三型態 500 血、門檻 250，而那時玩家已經是全裝
       （反擊／破防／聖徒化追打一下就是幾百）。
       ⚠⚠ **卡上說的是「掉到 50% 就換型態」，那條血本來就還沒打完** ——
         「牠死了」與「牠變了」在這一擊上只有一個是對的，而卡宣告的是後者。
       ⚠ 換型態時 `setEnemy` 會把血重設成新卡的 `hp`，所以這一擊溢出多少都不必管。
       ⚠ 沒有 `morph` 的那一張（第四型態）照舊會死 —— 這一條只影響宣告過要變的卡。 */
    if(state.enemyHp > state.enemyMax*((+m.hp||50)/100)) return false;
  }
  morphed=true;
  morphSwapping=true;                                // ver -1486：換卡的那 2.5 秒
  state.transitioning=true;                          // 演出期間鎖點擊
  stopIntervalTimer();
  defense.resetEnemyTimers();                        // 收掉舊型態的紅點與排程
  /* ⚠⚠⚠ **走 `playFx`（依名字）不是 `showHitFx`（依受擊種類）**（ver -1455）——
     `m.fx` 是**特效的名字**（`'holyburst'`）；餵給 `showHitFx` 會被當成受擊種類
     去查敵人卡的 `hitFx`，查不到就靜靜退回三爪（Ray：「為什麼三轉四型態我會看到
     爪擊特效？」）。⚠ 只放特效，不走 `enemyAttack` ⇒ 不扣玩家血、不記失誤。 */
  /* ══ 戰鬥卡的 morph 帶變身片（12-08 Ray 守墓者：「數不清第一次出場時是聖印失效 hp被打到80以後播變身動畫 變成數不清
     然後聖印失效就可以全部釋放掉了」）══ 先換卡（setEnemy 會放掉舊卡的動檔＝聖印失效全放）、立刻播變身片蓋住新卡待機，播完才開盤。
     ⚠ 變身片畫在新卡的畫布座標上（TO_CODE：最後一格對齊數不清待機）⇒ 一定要先換卡再播。 */
  if(m.clip){
    /* 12-08 Ray「變身以後靜態殘圖留在畫面」：先等變身片與新卡的待機都載好才換卡；換卡不演降臨（變身片本身就是登場）。 */
    const done=()=>{ if(state.over) return; morphSwapping=false; state.transitioning=false; state.killTime=0; loadBoard(0); updateBars(); };
    Promise.all([enemy.warmClipDir(m.clip), enemy.warmCardIdle(m.to)]).catch(()=>{}).then(()=>{ if(state.over) return;
      enemy.suppressRiseOnce(true); enemy.setEnemy(m.to);
      if(!enemy.playActionClip('retract', done, { clip:{ dir:m.clip } })) done(); });   // 整支播完才開盤（回傳值只是打到那一格的時間）
    return true;
  }
  if(m.fx) enemy.playFx(m.fx);
  setTimeout(()=>{
    if(state.over) return;
    /* ⚠⚠⚠ **血條由 `setEnemy` 自己設**（ver -1430 修）：那一支裡面就有
       `initEnemyHp(en.hp)`。-1419 我在這裡又補了一次 `initEnemyHp()`，
       而它的簽名是 `initEnemyHp(hp)` —— **沒帶參數 ⇒ `enemyMax`／`enemyHp`
       都變成 `undefined`**，於是 `enemyDamage` 的 `if(state.enemyHp>0)` 永遠不成立
       ＝ **打不動、血條也是錯的**（Ray：「第四階段以後敵人 HP 錯誤完全鎖血」）。
       ⚠ 這是鐵律 7 的原形：同一個量兩個設定點，而第二個還設錯了。 */
    enemy.setEnemy(m.to);                            // 換卡（立繪、數值、大絕參數、血條都跟著換）
    morphSwapping=false;
    state.transitioning=false;
    state.killTime=0;
    loadBoard(0);                                    // 新型態自己的盤序（loadBoard 內 clockResume）
    updateBars();
  }, HOLY_SWAP_MS);
  return true;
}
/* 局內連戰換敵（advanceEnemy）已撤（ver -3133，挑戰回收）。 */
// 整場敵人總血量（評價時間預算用）。
//   隨敵人 config 血量自動變動，設計新敵人時評價門檻自動跟著調整（見 config.rating 說明）。
function runTotalHp(){
  /* 挑戰的連戰（lineup）加總已撤（ver -3133）：現在每一場都是單敵（城鎮戰的多格由 bankSessionGain 逐場累加）。
     ⚠ 劇情版教學以前會落進 lineup 那一支、拿挑戰第一隻的血量當分母 —— 一併修正成這一場自己的。 */
  return state.enemyMax;
}
/* 劇情把戰鬥叫起來的那一場（tutorialStoryRun）：打完要**直接交還劇情**。
   ⚠ 不能走一般收尾 —— 那條路上有「驅逐完成」過渡禎（要點一下）、結算 BGM、
     評價頁、主選單，玩家會看到首頁與評價頁閃過去（Ray：「切乾淨」）。
   ⚠ 勝負都走這裡：教學的即死防禦讓戰敗幾乎不可能，但收尾台詞之後盤面交還玩家，
     那一段是真的會死的 —— 沒接的話會卡在戰敗結算頁，劇情永遠回不來。 */
let storyReturn = null;
export function setStoryReturn(fn){ storyReturn = fn; }
/* 「這一場輸了要給哪幾顆鈕」的判定器（ver -430（-893 前用詞），由 main.js 注入；轉交給 inspector）。
   ⚠ combat 不認識 `flightBack`／`storyResume` —— 那兩個是啟動層的交棒狀態。
   ⚠ 只是**轉交**，這裡不加任何判斷：加了就變成第二個判定點（鐵律 7）。 */
let loseKind = null;
export function setLoseKind(fn){ loseKind = fn; }
/* 關門演出（`story.playKerberosClose`）由 main.js 注入 —— combat **不 import story**
   （模組邊界：劇情層不在戰鬥的依賴圖裡，見 CLAUDE.md §2；同 storyReturn 的作法）。 */
let storyClose = null;
export function setStoryClose(fn){ storyClose = fn; }
/* 原地閉棺（`story.playKerberosShut`）也由 main.js 注入 —— 城鎮戰打掉一隻雜怪之後
   門在控制盤高度闔上、變回控制板（ver -587）。combat 一樣不 import story。 */
let storyShut = null;
export function setStoryShut(fn){ storyShut = fn; }
/* ⚠⚠ 「殺光所有頁面」（ver -494，Ray：「返回首頁就要 kill 所有的 page 再回去」）。
   由 main.js 注入（combat 不認識飛行 iframe／城鎮／劇情層，§2 依賴方向）——
   goHome 在黑幕全蓋的那一刻呼叫它，把還活著的每一層（飛行 iframe、城鎮、
   劇情舞台、整備頁、選單、單子）整個收掉。實作只有 main 那一份（鐵律 8）。 */
let pageKiller = null;
export function setPageKiller(fn){ pageKiller = fn; }
/* ══⚠⚠ **自由活動期間誰陪你打**（ver -1380）══ `combat` 不 import `town`（依賴方向），
   由 `main` 注入 `()=>town.dateParty()`（同 `setStoryReturn`／`story.setGateSkip` 的作法）。
   ⚠ 真相在 `town.dateParty()` 那一支，這裡只是把它接過來（鐵律 7：不要在這邊再判一次
     「現在是不是自由活動」）。 */
let dateParty = null;
export function setDateParty(fn){ dateParty = fn || null; }
/* speaker id（大寫）→ 搭檔卡的鑰匙（小寫）。⚠ **蕾娜沒有搭檔卡** —— 她是監察官，
   所以「約蕾娜」在這裡查不到 ⇒ 落到無夥伴那一條，而她的在場改成**給評價**
   （`inspector` 那一邊，Ray 的第三條）。 */
function partnerKeyOf(who){
  const k = String(who||'').toLowerCase();
  return (k && GAME_CONFIG.partners && GAME_CONFIG.partners[k]) ? k : null;
}
/* ⚠ ver -358 起**只有戰敗**走這條「不結算直接交還劇情」的路。
   勝利改成照樣上結算頁（Ray：「教學關卡結束後跳出結算畫面…並跳出拾得道具視窗」），
   由結算頁的按鈕再把場子交還劇情（見 inspector.onRematchBtn 的 tutorial-home 分支）。
   ⚠ 戰敗維持原樣：教學的即死防禦讓戰敗幾乎不可能，真的死了也不該給結算與掉落。 */
/* 開發者跳關（ver -366，Ray：「教學戰也寫個 skip 鈕，跳到下一幕」）。
   ⚠ 不演關門、不上結算、不給掉落 —— 這是**開發用的梯子**，目的只是快點回到劇情往下看。
   ⚠ 走 `storyBattleEnd()` 那條既有的「不結算直接交還劇情」路徑，不要另寫一份收尾。 */
/* 開發用（ver -2905）：直接打一發到玩家身上，走唯一的扣血入口 `enemyAttack`（tools/tests/deathguard_burst.js 用）。
   ⚠ 明寫的開發梯子（同 devSkipBattle），正規的傷害一律由敵人／防禦流程呼叫 enemyAttack。 */
export function devEnemyAttack(dmg, kind){ enemyAttack(dmg, kind||'assault'); }
export function devSkipBattle(){
  if(state.over) return;
  if(storyFramed()){ storyBattleEnd(state.defeated); return; }
  state.over=true; clockPause(); stopAll();
  state.tutorialRun=false;
  goHome();
}

/* ══ 「劇情框」的戰鬥（ver -375）══
   ＝ 劇情帶起來的教學（tutorialStoryRun）**或** 腳本插入戰（scriptRun）。
   兩者共用的是**框**：不播櫻花過渡禎、進出走 Kerberos 之門、打完直接交還劇情。
   ⚠ 共用的只有框 —— 教學那一套（鎖攻擊力、敵人打不死、教學台詞結算）只看
     `tutorialRun`，不要混進來。 */
function storyFramed(){ return state.tutorialStoryRun || state.scriptRun; }

/* ══⚠⚠ 連續戰鬥：整張戰鬥地圖算「同一場」（ver -585（-893 前用詞），Ray：「城鎮戰內打掉一個怪
   不用閉棺，打掉 Boss 才閉，戰鬥地圖中移動期間算同一場，hp／聖徒化次數／
   主動技發動次數／破防值算同一場」）══════════════════════════════════════
   戰鬥卡寫 `session:'<id>'` ＝這一場屬於那一段連續戰鬥；`sessionEnd:true` ＝
   打贏它就收段（＝Boss）。同一段之內：
     · **開棺只演第一次**（判定在 `main.js` 注入給 story 的 `setGateSkip`）
     · **每場一次的資源不回滿**：聖徒化、搭檔主動技、破防值（`energy`）
     · HP 本來就延續（持久 HP，ver -481），不必另外處理
   ⚠⚠ 存的是**離場那一刻的值**（`sessionSave`），下一格開場再放回去（`sessionLoad`）
     —— 不是「不要 reset」：`startGame` 開頭那整排歸零是所有場次共用的乾淨起點，
     在那裡開特例會讓「這一場到底重置了什麼」變成兩份答案（鐵律 7）。
   ⚠ 段落的收尾有三處，全部走 `endSession()`（鐵律 8）：`sessionEnd` 的那一場打贏、
     `goHome`（回首頁／被抬走）、`progress.newRun`（重開一輪，由 main 呼叫）。 */
let sessionCarry=null;                 // { installUsed, partnerUsed, energy }
export function sessionOf(battleId){
  const b=GAME_CONFIG.battles && GAME_CONFIG.battles[battleId];
  return (b && b.session) || null;
}
/* 這一場要不要演開棺：**沒有連續段、或這一段還沒開始**才演（story 經 main 注入）。 */
/* ══ 回填道具（ver -3194，Ray 12-04：「回填道具永遠買得到 身上最多帶兩個」）══
   戰鬥外用：這一局（連戰中）的變身槽已經用掉 ⇒ 解開帶過場的那一份，下一隻怪開打就是滿槽。
   ⚠ 沒有連戰中的帳（`sessionCarry`）＝下一場本來就是新的一局、滿槽 ⇒ 回 false（不扣道具）。 */
export function refillCarriedInstall(){
  if(!sessionCarry || !Object.values(sessionCarry.installUsed||{}).some(Boolean)) return false;
  sessionCarry.installUsed={};   // 三種變身一起補滿
  return true;
}
export function battleNeedsGate(battleId){
  const sess=sessionOf(battleId);
  return !(sess && state.battleSession===sess);
}
/* 戰敗「繼續」＝再打同一場（12-20 A.L.）：血與變身／主動技／破防回到滿，**連戰的段落與帳留著**（前面幾隻已經打贏了）。 */
export function refillForRetry(){ sessionCarry=null; prog.clearHp(); }
export function endSession(){
  state.battleSession=null; sessionCarry=null;
  sessionUsedKeys=[];                // 這一段出過哪幾隻（ver -628）：下一次重新洗牌

  inspector.clearSessionGain();     // 半途離場：EXP/錢的帳不留到下一段（ver -595）
  /* ══⚠⚠ **一場結束＝回滿血、破防值歸零**（ver -611（-893 前用詞），Ray 指定）══
     「一場」＝**槍棺上彈到蕾娜評價**（Ray 的定義），也就是這一個 session：
     中間走幾格、打幾隻都算同一場，資源（HP／聖徒化／主動技／破防值）連著算；
     收段之後就是新的一場，全部回滿。
     ⚠ HP 走 `prog.clearHp()`（拔掉持久 HP 那把鑰匙）而不是寫一個滿值 ——
       「沒有鑰匙＝滿血」是既有的語意（§tivot_php_v1），寫值等於多一個真相（鐵律 9）。
     ⚠ 破防值／聖徒化／主動技不必在這裡動：`sessionCarry` 一清，
       下一場 `startGame` 那排歸零就是乾淨的起點（見 sessionSave 那一段）。 */
  prog.clearHp();
}
/* ══⚠⚠ **安全區：把這一局的帳結掉**（ver -913，Ray：「養息之間跟命之泉、前廳這三個
   是安全點，進入就結算戰鬥」「走進就閉棺，跳結算頁。但若之前沒有發生戰鬥就不會作動」）══
   ＝ `sessionEnd` 那一場打贏時做的那兩件事（結算 → 收段），只是**沒有最後那一隻怪**。
   ⚠ 「有沒有打過架」問的是**帳**（`state.sessionStats`，擁有者 inspector）不是
     `battleSession` 本身：走進戰鬥地圖但一場都還沒打時 `battleSession` 也是空的，
     而「打完最後一隻剛好走進安全區」時帳一定在（鐵律 9：看得到擁有者的那個值）。
   ⚠ `accuracy` 取**最後一場**的（`state.correctTaps/wrongTaps` 還留著）——
     與收段那一場的作法一致：它不在 `SUM_KEYS` 裡（比率不能相加），
     整局的命中率本來就只報最後一場那一份（鐵律 7：不要在這裡另訂一種算法）。
   ⚠ 結算頁的併帳／清帳／HP 回滿都在 `inspector.settle` 的開頭（那是所有結算路徑
     共通的手續）；`endSession` 一定要**在它之後**（它會清帳，而那筆帳正是要報的）。 */
export function hasSessionBank(){ return !!state.sessionStats; }
export function restSettle(title){
  if(!hasSessionBank()) return false;
  const totalTaps=state.correctTaps+state.wrongTaps;
  const stats={
    totalHP:0, isBoss:false, clearTime:0,
    accuracy: totalTaps>0 ? state.correctTaps/totalTaps : 1,
    maxCombo:0, perfectCounter:0, counterSec:0, counterDamage:0, overkill:0,
    hitsTaken:0, sawExecution:false, sawMaxBurst:false, coopUses:0, perfectBoards:0,
    wrongTaps:0, assaultHits:0, blocks:0, delays:0,
  };
  inspector.settle(0, stats, { isLose:false, rest:true, restTitle:title||null });
  endSession();
  return true;
}
/* 這一場的戰鬥背景覆寫（ver -592（-893 前用詞））：由 `main.js` 在交棒的那一刻設 ——
   城鎮插入戰給「你站的那一格」那張圖，其餘一律 null（走敵人卡的 `bg`）。
   ⚠ **每次交棒都要明確設一次**（含設 null）：靠上一場收乾淨會漏，
     漏了就是把上一格的背景帶進下一場（同 `noSaint` 那條的理由）。 */
export function setBattleBg(name){ state.battleBg = name || null; }
/* 降臨等門開（ver -875，見 enemy.holdRise）：combat 只是轉手——main/story 不 import enemy。 */
/* ══⚠⚠ **推棺之前先把這一場的敵人立繪暖起來**（ver -1414，Ray：「不降臨就是槍棺開
   的時候就在那裡了，推上前就暖讀圖」）══
   沒有降臨的怪**不是慢慢浮出來的，是門一開就站在那裡** —— 那就要求圖在門開之前
   **已經解碼完**。不暖的話它是在 `setEnemy` 那一刻才開始抓，慢網或冷快取下
   門都開了圖還沒到，玩家看到的是「空的戰場，然後怪啪一聲貼上去」。
   ⚠ 只 `new Image()` 預熱 HTTP／解碼快取，**不碰 `#enemyImg`** ——
     誰、什麼時候把圖掛上去，仍然只有 `loadEnemyPortrait` 一支說了算（鐵律 8）。
   ⚠ 圖是誰問 `enemy.enemyImage`（它會依時段挑 day/night 差分，鐵律 7）——
     不要在這裡自己拼一次 `asset(en.image)`。 */
/* 地圖／飛行畫面插旗用（ver -2053）：本篇現在的搭檔是誰，由 partner 回答（鐵律 8，同 startGame 的挑人點）。 */
export function warmStoryPartnerCi(){
  try{ const pk=partner.storyPartnerKey(); if(pk) saint.warmPartnerCi(pk); }catch(_){}
}
export function releasePartnerCi(){ saint.releasePartnerCi(); }
export function warmBattleImage(battleId, look){
  /* ver -3064（預載計畫）：收集改走 `enemy.preloadBattleCard`（唯一那一支，鐵律 7／8），回傳「開場要看到的都到了」的 Promise。
     ⚠ 隨機名單的場次先 `peekBattleEnemy` 抽好（同一抽會留到 startGame 用掉，暖到的就是真的會出場的那一隻）。 */
  try{
    const B=(GAME_CONFIG.battles||{})[battleId]; if(!B) return Promise.resolve();
    const E=GAME_CONFIG.enemies||{};
    const k=peekBattleEnemy(battleId) || (typeof B.enemy==='string' ? B.enemy : null); if(!k) return Promise.resolve();
    const en=(look && E[k+'@'+look]) || E[k];   // 外觀款（ver -2950）：暖的是真的會出場的那一張
    return enemy.preloadBattleCard(en);
  }catch(_){ return Promise.resolve(); }
}
export function holdEnemyRise(){ enemy.holdRise(); }
export function releaseEnemyRise(){ enemy.releaseRise(); }
/* 這一場不降臨（ver -1650）：走完整推棺的那一場，劇情層已經演過降臨了。 */
export function suppressEnemyRise(mute){ enemy.suppressRiseOnce(mute); }
/* 這一場是連續戰鬥的**中間一場**嗎（＝不是收段的那一場）。
   ⚠ 問的是**卡**不是 `state.battleSession`：Boss 打贏時段落已經被 `endSession()`
     收掉了，拿 state 判會把 Boss 也算成中間場（鐵律 9：判定要看得到擁有者的那個值）。 */
/* ══⚠⚠ 這一場打哪一隻（ver -596（-893 前用詞），Ray：「城鎮戰由這幾隻怪隨機出，數值都一樣，
   但是要各別做敵人卡方便我修改」）══ 戰鬥卡的 `enemy` 可以是**一個鍵**或**一串鍵**；
   是一串就隨機抽一隻。
   ⚠⚠ **一場之內只能抽一次**：`startGame` 會問好幾次（判劇情戰、換敵…），
     每次都現抽會抽到不同隻 —— 立繪與數值就對不起來。所以抽完記在 `pendingPick`，
     同一個 `sb` 再問回同一個（鐵律 7：一個量一個計算點）。
   ⚠ 抽的實作只有這一支（鐵律 8）。 */
let pendingPick=null;   // { sb, key }
/* 這一段（session）已經出過哪幾隻 —— **同一段之內不重覆**（ver -628，Ray：
   「北泊城鎮戰的怪每一區不可重覆」）。
   ⚠ 記在**段落**上而不是節點上：Ray 要的是「這一輪城鎮戰四區各不相同」，
     而不是「這一格永遠出這一隻」（後者就不是隨機了）。
   ⚠ 隨 `endSession()` 一起清（見那裡）—— 下一次城鎮戰重新洗牌。 */
let sessionUsedKeys = [];
const wheelTurn = new WeakMap();   // `wheelSeq` 測試戰輪到第幾隻（12-07）
function pickBattleEnemy(sb){
  if(!sb) return null;
  /* ══ `enemyTier:'C'` ＝**這一場隨機抽一隻那個等級的怪**（ver -1584，rush 用）══
     ⚠⚠ **名單是算出來的不是列出來的**（鐵律 7）：等級已經寫在每一張卡的 `tier` 上，
       這裡再列一份「C 級有哪幾隻」的話，Ray 在 Excel 裡改完等級這一份不會跟著動。
     ⚠ 抽到的一樣走下面 `pendingPick` 那一套（同一場的兩次呼叫要拿到同一隻）。 */
  /* ⚠⚠ **打靶與計時賽要濾掉**（ver -1584b）：`dart_target`／`sv_dart` 也被標成 E 級，
     但那是小遊戲的靶（`timeAttack`／`kind:'target'`）—— rush 抽到它會變成
     「一場打不起來的戰鬥」，而且畫面上看不出為什麼。 */
  const e = sb.enemyTier
    ? Object.keys(GAME_CONFIG.enemies||{}).filter(k=>{
        const c = GAME_CONFIG.enemies[k] || {};
        /* ⚠ **也要有 `atype`**：類型留白＝Ray 手動設製的那幾張（數值不在等級系統上，
           像教學的 `trainee` hp500/atk45）—— rush 是試跑台，抽到它量不出東西。 */
        return c.tier === sb.enemyTier && !!c.atype && c.kind !== 'target' && !c.timeAttack && k.indexOf('@')<0;   // `<卡>@<款>` 是外觀衍生卡（ver -2950），不另算一隻
      })
    : sb.enemy;
  if(!Array.isArray(e)) return e;
  if(!e.length) return null;
  if(pendingPick && pendingPick.sb===sb) return pendingPick.key;
  /* 抽**還沒出過的**；全部出過了就重新洗（怪比格子少時不至於卡住）。 */
  let pool = e.filter(k => sessionUsedKeys.indexOf(k) < 0);
  if(!pool.length){ sessionUsedKeys = []; pool = e; }
  if(sb.wheelSeq){ const t=(wheelTurn.get(sb)||0); wheelTurn.set(sb,t+1); pendingPick={ sb, key:e[t%e.length] }; return pendingPick.key; }   // 輪轉計數不跟 sessionUsedKeys（沒 session 的測試戰每場打完都會清它）
  const key = pool[(Math.random()*pool.length)|0];   // `wheelSeq:1` ＝照名單順序輪（12-07 Ray「數不清怎麼沒上」：隨機抽、每開新頁又重抽，三隻測不齊）
  pendingPick = { sb, key };
  return key;
}
/* ══⚠⚠ **開打之前先問「這一場會抽到誰」**（ver -1665，RUSH 用）══
   RUSH 要在 `startScriptBattle` **之前**知道敵人是誰：背景要不要換成天空、
   副武要不要走船戰，都看那一隻的 `kind`（見 `config.rush`）。
   ⚠⚠ 走**同一支** `pickBattleEnemy`（鐵律 8）——它的 `pendingPick` 本來就是為了
     「同一場的兩次呼叫要拿到同一隻」而存在，所以**先問一次不會讓牠換人**；
     另寫一支「預抽」必然與真正開打那一次走鐘（而症狀是立繪／數值對不起來）。
   ⚠ 這一抽會一直留到 `startGame` 用掉它為止（那裡 `pendingPick=null`）。 */
export function peekBattleEnemy(id){
  const sb = (GAME_CONFIG.battles||{})[id];
  if(!sb) return null;
  const k = pickBattleEnemy(sb);
  return (typeof k==='string') ? k : null;
}
/* ══ B 級以上的怪打贏就自帶結算（ver -2258，Ray：「加入B級以上的怪擊敗自帶結算」）══
   問**這一隻**的敵人卡等級（`tier`）—— 卡上沒寫 `sessionEnd` 也照樣收段（閉棺、結算、資源回滿）。
   ⚠ RUSH（卡上用 `enemyTier` 抽怪的試跑台）不吃這一條：它要六場打完才結算。
   ⚠ 判定只有這一支（鐵律 7）：`midSession` 與 win 的收段都問它。
   ⚠⚠⚠ **只管「不屬於任何局」的單場怪**（ver -3190，Ray 12-04：「探索地圖戰的結算邏輯被改掉了 改回來只有踩到安全點才結算
     不然每打完一場hp跟聖徒化就恢復 那幹嘛去商店買恢復道具」）—— 卡上有 `session` 的（探索地圖的 `<圖>_wild`、
     夜追、城鎮戰…）一律**不吃 tier**：局的終點只有卡上明寫的 `sessionEnd`、安全點（`rest:true`）與離開地圖。
     -2258 起這一條一直把那些局從中間截斷（守墓者 B／A、dm_watchW 的王座徘徊者 B…打贏就回滿），與 -1601 的
     「打完守墓者不應該結算，踩安全點才結算」互相打架。 */
/* ══⚠⚠⚠ **整條拿掉，改成「有標記的個別怪才結算」**（ver -3191，Ray 12-04：「把b級結算取消 改成有標記的個別怪才給結算」）══
   上面 -2258／-3190 那兩段是紀錄。現在收段只認**明寫的標記**，兩處：
   · 場次卡 `battles[id].sessionEnd:true`（既有，-585）
   · 敵人卡 `enemies[key].sessionEnd:true`（這一版新開）＝「這一隻打贏就收局」——
     同名同義（鐵律 7），寫在怪身上是因為隨機出沒的怪（`spawnAt` 生的 `<圖>_wild` 卡）沒有手寫的場次卡可標。
   ⚠ 沒有任何標記＝**不結算**（局內延續到安全點／離開地圖）。不屬於任何局的單場本來每場都結算（`carryHpOrClear`），不受影響。
   ⚠ RUSH（`enemyTier` 抽怪）不吃敵人卡的標記：它要六場打完才收，抽到有標記的怪也不能半途收。 */
function endsSession(b){
  if(!b) return false;
  if(b.sessionEnd) return true;
  if(b.enemyTier) return false;
  const c = (GAME_CONFIG.enemies||{})[state.currentEnemyKey];
  return !!(c && c.sessionEnd);
}
function midSession(){
  const b = state.scriptBattleId && GAME_CONFIG.battles && GAME_CONFIG.battles[state.scriptBattleId];
  return !!(b && b.session && !endsSession(b));
}
/* ══⚠⚠⚠ 持久 HP **只在「局內」帶**（ver -1083，Ray：「空戰不分場，一場就是一局，
   全域不分空陸戰一局結束 hp 會回滿，br 會歸零，就這麼簡單」）══
   -481~-1061 的作法是**每一場打贏都把殘量寫進鑰匙**，再靠後面某一步去清
   （-498 敗北、-786 羽蛇戰後、-977 船戰回程、-1061 結算頁各補了一次）——
   **只要有一條收場路徑沒走到那一步，血就留下來了**，補四個地方也還是會漏。
   Ray 連報三次「空戰殘血」問的就是這個。
   現在反過來：**鑰匙只在局還要繼續（連戰的中間場）時才寫**，其餘一律拔掉。
   「沒有鑰匙＝滿血」是持久 HP 既有的語意（§tivot_php_v1），所以
   **任何**沒走到結算的收場路徑也自動回滿 —— 不必再逐條補。
   ⚠ 破防值（BR）本來就已經是這樣：`startGame` 開頭一律 `state.energy=0`，
     只有「同一段連戰」才從 `sessionCarry` 搬回來。這一條讓 HP 與它一致。
   ⚠ 判準用 `midSession()`（＝卡上有 `session` 而且不是收段那一場）——
     那就是「局還沒結束」的唯一定義，不要另外發明一個。 */
function carryHpOrClear(){
  if(midSession()) prog.setHp(Math.max(1, state.playerHp));
  else prog.clearHp();
}
function sessionSave(){
  if(!state.battleSession) return;
  sessionCarry={ installUsed:Object.assign({}, state.installUsed),
                 partnerUsed:!!state.partnerActiveUsed,
                 activeUsedBy:Object.assign({}, state.activeUsedBy||{}, { [state.pickedPartner]:!!state.partnerActiveUsed }),
                 cryptTaken:Object.assign({}, state.cryptTaken||{}),
                 energy:state.energy||0,
                 /* 三個連段**跨場（怪）累積**（ver -891/-892，Ray）——
                    同一局之內換一隻怪不歸零，換局才歸零。（ver -893 用詞） */
                 svStreak:state.svPerfectStreak||0,
                 lucidStreak:state.lucidStreak||0,
                 /* 五連完美清盤的計數不再帶過場（ver -3097，Ray：「mb bounus改成不跨場計算」）—— 換怪就在 onEnemySet 歸零。 */
                 counterStreak:state.counterStreak||0,   // 赤爪星（ver -1778）
                 flawlessKills:state.flawlessKills||0 };
}
function storyBattleEnd(lost){
  if(!storyFramed()) return false;
  /* 持久 HP：局內（連戰中間場）才帶，局結束就拔鑰匙 —— 見 `carryHpOrClear`。 */
  carryHpOrClear();
  sessionSave();                      // 連續戰鬥：把「每場一次」的資源帶去下一格（ver -585）
  /* talkOnce 也在這裡記（ver -493（-893 前用詞），同 win 的那一段）：allowLose 的「劇本輸」
     與跳關都算「這一場過去了」—— 劇情不再重播。 */
  { const _sb2 = state.scriptBattleId && GAME_CONFIG.battles && GAME_CONFIG.battles[state.scriptBattleId];
    if(state.storyBattle && _sb2 && _sb2.talkOnce) prog.addFlags([_sb2.talkOnce]); }   // 只有劇情戰記（ver -493）
  state.tutorialRun=false; state.tutorialStoryRun=false; state.scriptRun=false;
  state.over=true; clockPause(); stopAll();
  /* ⚠ 把**勝負**一起交還（ver -377（-893 前用詞））：可戰敗的場次要靠它決定接哪一支分歧。 */
  killBattleFrame();                 // ver -1024：交還畫面之前先把戰鬥層清空（鐵律 10）
  if(storyReturn) storyReturn({ lost: !!lost });
  return true;
}

function win(){
  if(state.over || state.defeated) return;   // 戰敗優先：已判定戰敗則勝利結算一律讓位
  /* 車輪戰（`wheelSeq`，12-08 Ray「為什麼每次打完一個就結束」）：一隻倒下就直接開下一隻，名單輪完一圈才結算。 */
  if(wheelLeft>0 && ((GAME_CONFIG.battles||{})[state.scriptBattleId]||{}).wheelSeq){
    wheelLeft--; const id=state.scriptBattleId; state.over=true;
    if(state.brRule) sessionSave();   // 新 BR 測試場：破防值帶到下一隻
    setTimeout(()=>{ wheelNext=true; try{ startScriptBattle(id); } finally { wheelNext=false; } }, 700);
    return;
  }
  /* ⚠⚠ 持久 HP 寫回（ver -489（-893 前用詞） 修）：-481 誤掛在 storyBattleEnd —— 正常勝利走的是
     **這一支**（win → 結算頁 → 繼續交還），storyBattleEnd 只有 devSkip 與
     allowLose 在用，於是血量從來沒繼承過（Ray：「血量沒有繼承上一場的傷害」）。
     storyBattleEnd 那一份留著（它照顧自己那兩條路）。 */
  if(storyFramed()){
    /* 持久 HP：局內（連戰中間場）才帶，局結束就拔鑰匙 —— 見 `carryHpOrClear`。
       ⚠ ver -1083 之前這裡是無條件 `setHp(殘量)`，那正是「空戰殘血」的來源。 */
    carryHpOrClear();
    sessionSave();                    // 連續戰鬥：資源帶去下一格（ver -585）
    /* ⚠⚠ **收段（`endSession`）要等結算頁領完帳才做**（ver -621）——
       它會 `clearSessionGain()`，而這一段的統計與錢正是結算頁要報的。
       -595~-620 收在這裡：整段的用時／失誤／受擊／金錢在 `stats` 還沒組出來
       之前就被清光了（無傷與等第因此只算最後一隻）。改掛在 `toResult`。 */
    /* ⚠⚠ 開場白的 talkOnce **打贏才記**（ver -493（-893 前用詞），Ray：「敗北重來要跑，
       結束以戰鬥勝利為條件」）—— 敗北時根本沒記＝每次重來自動重播；
       記了＝這一場的劇情永久結束（隨機再遇同種怪也不播）。憲法 §6.5.2 原則。 */
    const _wsb = state.scriptBattleId && GAME_CONFIG.battles && GAME_CONFIG.battles[state.scriptBattleId];
    if(state.storyBattle && _wsb && _wsb.talkOnce) prog.addFlags([_wsb.talkOnce]);   // 只有劇情戰記（ver -493）
    /* `saintFlag`（ver -2269）：打贏時**這一場用過聖徒化**就插這支旗 —— 戰後劇情靠 `onlyIf`／`skipIf` 分兩種說法。
       ⚠ 只在打贏這一刻記（同 talkOnce）：打輸回檔重打，以最後打贏的那一次為準。 */
    if(_wsb && _wsb.saintFlag && state.installUsed.si) prog.addFlags([_wsb.saintFlag]);
  }
  enemy.playEndVoice(true);   // 敵人卡的 winVoice（ver -1920）
  state.over=true; clockPause(); stopAll();
  const totalTime=clockElapsedMs()/1000;               // 只累計實打時間（overkill/轉場/cut-in 皆不計）
  /* ══ 計時挑戰：超過標準時間就算「沒過關」（ver -396，Ray：「時間超過 50 秒出失敗分支的台詞」）══
     ⚠ 它**不是戰敗** —— 靶子不會攻擊，打完一定是 win()。這裡只是把「超時」翻譯成
       腳本看得懂的那個布林值（`onLose` 的分歧），交棒由 inspector 帶出去。 */
  state.timeOver = !!(state.timeAttack && state.timeAttack.parSec>0
                      && totalTime > state.timeAttack.parSec);
  const totalTaps=state.correctTaps+state.wrongTaps;
  // 評價系統輸入（見 inspector.evaluate）：時間/命中率/連擊/完美反擊/overkill/受擊。
  const stats={
    totalHP: runTotalHp(),
    isBoss: false,   // 挑戰的 Boss 亂入已撤（ver -3133）；評價本來就不看它（-602）
    clearTime: totalTime,
    accuracy: totalTaps>0 ? state.correctTaps/totalTaps : 1,   // 0~1 比率（非百分比）
    maxCombo: state.maxCombo,
    /* ver -721：完美反擊＝**紅圈**那一帶（-706 之後黃橘也會開火，
       `counterFired` 已經不等於「完美」了）。折秒另存，見 state.addPerfectCounter。 */
    perfectCounter: state.perfectCounters,
    counterSec: state.counterSec,                              // 完美反擊折抵的秒數（武器卡 counterSec）
    counterDamage: state.counterDamage,                        // 反擊累計總傷（結算顯示用）
    overkill: state.runOverkill + state.overkill,              // 整場累計 overkill
    // 教學劇情殺三連擊為腳本演出，不算玩家頭上（下限 0）
    hitsTaken: Math.max(0, state.hitsTaken - _scriptedHits),
    /* 以 EXSECUTIŌ（處刑）收尾（ver -630）：評價折抵一次幾秒，見 config.rating.penalty。 */
    sawExecution: !!state.sawExecution,
    /* 以 Maximum Burst 收尾（未擊殺那一種，ver -675）：折 10 秒。 */
    sawMaxBurst: !!state.sawMaxBurst,
    coopUses:    state.coopUses|0,      // 共鬥發動次數（ver -958：評價每次＋5 秒）
    /* 完美清盤的盤數（ver -659）：折算成秒數（負的＝獎勵），見 config.rating.penalty。 */
    perfectBoards: state.perfectBoards|0,
    /* 失誤計數（ver -600）：新評價把它們折算成秒數加進攻略時間。 */
    wrongTaps: state.wrongTaps|0,
    assaultHits:   state.penAssault|0,
    blocks:    state.penBlock|0,
    delays:    state.penDelay|0,
  };
  /* ⚠ 上報搬到 `stats` 之後（ver -456，Ray：「後台加入玩家的各別等級次數紀錄，
     分成一般跟 boss 戰」）：等第要一起上報，而它由 `stats` 算出來。
     `evaluate` 是純函式（同一份輸入永遠同一個等第），與結算頁顯示的必然一致 ——
     公式仍只有一份（鐵律 7），這裡只是再問一次答案。 */
  TEL.runEnd({ partner:state.pickedPartner, weapon:state.equippedWeapon,
               boss:false, result:'win', time_ms:Math.round(totalTime*1000),
               /* ⚠ 上報的等第也要**整場一起算**（ver -621（-893 前用詞））：`mergeSessionStats`
                  是純函式、不清帳，所以這裡先問一次不影響結算頁再問一次。 */
               grade: inspector.evaluate(inspector.mergeSessionStats(stats)).grade });
  /* 勝利 → 先播「驅逐完成」過渡禎；被點掉（done）後才建結算面板並起播結算 BGM。
     ⚠ **劇情叫起來的教學不播過渡禎**（ver -358（-893 前用詞））：那一場的進出都由劇情接手，
       中間插一張要點的過渡禎會把節奏切斷（同 -329「切乾淨」的理由）。
       結算頁照出 —— Ray 要的是「沒有監察官的戰績頁 ＋ 拾得道具」。 */
  /* ══⚠⚠ 連續戰鬥的**中間幾場不結算**（ver -586（-893 前用詞），Ray：「結算也不要留，
     一場打完才結算」）══ 對玩家而言整張戰鬥地圖是**同一場** —— 中間每打掉一隻就
     彈一頁戰績，等於把它切成五場。所以中間場：不演閉棺、不上結算，直接交還城鎮
     （＝回到戰鬥地圖），那兩件事留給 `sessionEnd` 的那一場（Boss）。
     ⚠ 上面的收尾（持久 HP、`sessionSave`、talkOnce）都已經跑過了，這裡只是不演。
     ⚠ 中間場的**戰績與錢先記帳**（`bankSessionGain`），由收段那一場的結算頁
       一起報（ver -621：用時／失誤／受擊／無傷／EXP／金錢全部以「場」為單位）。
       ⚠ 拾得道具仍只在有結算頁的那一場給 —— 那是掉落，不是帳。 */
  if(midSession()){
    /* ⚠ 回程演的是**原地閉棺**（ver -587，Ray：「雜怪 hp 清零後槍棺在原高度閉棺
       成為控制板」）：門在控制盤的高度闔上，闔上就是那張控制板 ——
       所以回城鎮那一段**不走 goHome 的淡出**（`inPlace` 讓 main 那邊分流），
       不然玩家會先看到一次黑幕，門的動作就白演了。 */
    /* EXP 與錢**整場結算**（ver -595（-893 前用詞））：中間這幾場先記帳，收段那一場一起入。 */
    inspector.bankSessionGain(stats);
    const back = ()=>{ killBattleFrame();   // ver -1024（同上）
                       if(storyReturn) storyReturn({ lost:false, inPlace:true }); };
    if(storyShut) storyShut(()=>{ enemy.releaseBattleMemory(); back(); }); else back();   // 閉棺就清記憶體（-2595）
    return;
  }
  const toResult = ()=>{
    /* ⚠ **教學戰的結算不放 result BGM**（ver -361（-893 前用詞），Ray 指定）：那首是「一場驅逐打完」的
       收束感，而教學是劇情中間的一段 —— 直接沿用地宮那條線的 crisis，情緒才接得上。
       ⚠ 同曲重播由 playBgm 自己擋掉（劇情本來就在放 crisis 的話這裡是 no-op）。 */
    /* ⚠ 劇情插入戰（scriptRun）**不換曲**：那一場是劇情中間插進來的一段，
       結算完就回城鎮 —— 換上 result 那首收束感的曲子等於幫這一段畫句點。
       回城鎮時由城鎮自己把該地的 BGM 接回去（town.open/enter）。 */
    if(!state.scriptRun){
      const key = state.tutorialRun ? 'bgm_crisis' : 'bgm_result';
      SFX.playBgm(asset(key), { volume: bgmVol(key) });
    }
    /* ⚠⚠ 劇情插入戰打贏：**結算頁上戰鬥曲續播，結算頁結束才切回**（ver -1745，Ray：「結算時續播戰鬥音樂
       結算畫面結束才切回」）—— 撤回 -1740 那一版「進結算就淡出」。切回由各條回程自己接：
       飛行 `openFlight` 收掉（飛行頁放自己的航行曲）、城鎮 `ensureBgm`、劇情 `resume.bgm`／卡上的 `bgmAfter`。 */
    inspector.settle(totalTime, stats, { isLose:false });
    /* ⚠ 這一場是段落的最後一場（Boss）→ 收段：下一次進戰鬥重新演開棺、資源回滿。
       ⚠ **一定要在 `settle` 之後**：它清帳，而 settle 開頭才把那筆帳領走（ver -621（-893 前用詞））。 */
    { const _es = state.scriptBattleId && GAME_CONFIG.battles && GAME_CONFIG.battles[state.scriptBattleId];
      if(_es && endsSession(_es)) endSession(); }
  };
  /* ⚠ 劇情版教學：**先演「關門」**（進場那一套的倒放）再上結算（ver -366，Ray 指定）。
     進場是門推上來、打開露出戰場；打完就該把門關回去 —— 沒有這一段，畫面會從戰鬥
     硬切到結算頁。關門的最後一步會上黑透遮罩並把劇情層收掉，才輪到結算。 */
  /* `directExit`（ver -3105，Ray：「羽蛇戰完…完了以後直接帶劇情 不要再回到戰鬥畫面」）：不演閉棺 ——
     擊敗演出劃完就已經 blackOut 全黑，黑著結算（noResult 不出頁）→ 交棒；goHome 的黑幕接著蓋，掀開就是下一段。 */
  if(directExitCard()){ blackOut(0); enemy.releaseBattleMemory(); toResult(); }
  else if(storyFramed() && storyClose) storyClose(()=>{ enemy.releaseBattleMemory(); toResult(); });   // 挑戰也關門（ver -2225）；門關上就清記憶體（-2595）
  else playTransition('finish', toResult);
}
/* ══ 敵人的 NI（ver -1964，米夏；Ray：「米夏 hp 被打到 1 就會發動 15 秒的 NI 開始回血，
   NI 狀態反擊無法重置延時，每次普攻可加速 0.5 秒回血，NI 結束前米夏會發動劇情殺一刀斬殺玩家，
   進入後面劇情」）══════════════════════════════════════════════════════════════
   資料在敵人卡的 `lastStand`（鐵律 1）：
     sec 時長／tapSpeed 每發普攻把它往前推幾秒／killLead 結束前幾秒出劇情殺／
     ci＋label 發動的 cut-in／voice 發動語音／image NI 立繪／killFx＋killVoice 那一刀。
   · 觸發：`enemyDamage` 一擊會把血打到 1 以下 ⇒ 停在 1、發動（一場一次）。之後也打不下去。
   · 回血：從當下的血線性回到滿，節奏＝`(max−1)/sec` 每秒；普攻每一發等於多過 `tapSpeed` 秒
     （剩餘時間扣、血也多回那一段 —— 「加速回血」兩件事一起成立）。
   · 反擊不重置延時：發動時把 `enemyCounterStagger` 關掉（下一隻 `setEnemy` 會自己寫回）。
   · 劇情殺：剩 `killLead` 秒時一刀 —— 演 `killFx`、玩家血直接歸零走 `lose()`
     （⚠ 不經 `enemyAttack`：那條路有即死防禦與鎖血，劇情殺兩個都不吃）。
     這一場的戰鬥卡寫 `allowLose`＋`onLose` 就接後面的劇情（§6.5.2）。
   · 暫停：cut-in／暫停選單／轉場期間不走（`state.cutinPlaying`／`transitioning`）。 */
let lsUsed=false, lsActive=false, lsLeft=0, lsTimer=0, lsKilling=false;
function lsCard(){ const c=(GAME_CONFIG.enemies||{})[state.currentEnemyKey]; return c && c.lastStand; }
function lastStandDue(){ return !lsUsed && !state.tutorialActive && !!lsCard(); }
function lsRegen(sec){
  const L=lsCard(); if(!L) return;
  const per=(state.enemyMax-1)/(L.sec||15);
  state.enemyHp=Math.min(state.enemyMax, state.enemyHp + per*sec);
  updateBars();
}
function startLastStand(){
  const L=lsCard(); if(!L) return;
  lsUsed=true; lsActive=true; lsKilling=false; lsLeft=(L.sec||15);
  state.enemyCounterStagger=0;                       // NI 期間反擊不重置延時
  enemy.playCardVoice(L.voice, true);                // 必播（Ray）：不受語音閘擋
  if(L.image) enemy.swapPortrait(L.image, { fit:L.fit, idle:L.idle });   // 換上 NI 立繪並鎖住；自己的取景＋待機循環（ver -2068）
  lsBarFx(true);                                     // 回血期間血條轉金（同主角聖徒化，`.saint-heal`）
  resetIntervalDeadline();                           // 延時從這一刻起就用縮短後的長度（delayMul）
  const tick=()=>{
    clearInterval(lsTimer);
    lsTimer=setInterval(()=>{
      if(state.over){ stopLastStand(); return; }
      if(state.cutinPlaying || state.transitioning || lsKilling) return;
      lsLeft-=0.1; lsRegen(0.1);
      lsCheckEnd(L);
    }, 100);
  };
  if(L.ci) saint.playCutin(tick, L.label||'NIGHTMARE INSTALL', L.ci); else tick();
}
function lastStandTap(){
  const L=lsCard(); if(!L || lsKilling) return;
  const t=(L.tapSpeed!=null ? L.tapSpeed : 0.5);
  lsLeft-=t; lsRegen(t);
  lsCheckEnd(L);
}
/* `noKill`（ver -2327，西泊米夏戰：「HP 打至 1 發動 NI，血慢慢回滿，再清空一次血條結束」）＝
   回滿就收掉 NI、**不出劇情殺**；之後血照常打得下去（lsUsed 留著 ⇒ 不會再發動一次）。 */
function lsCheckEnd(L){
  if(L.noKill){ if(lsLeft<=0) lastStandEnd(); return; }
  if(lsLeft <= (L.killLead!=null ? L.killLead : 1)) lastStandKill();
}
function lastStandEnd(){
  clearInterval(lsTimer); lsTimer=0; lsBarFx(false);
  lsActive=false; lsKilling=false;
  state.enemyHp=state.enemyMax; updateBars();
}
function lastStandKill(){
  if(lsKilling || state.over) return;
  const L=lsCard()||{};
  lsKilling=true; clearInterval(lsTimer); lsTimer=0; lsBarFx(false);
  state.transitioning=true;                          // 那一刀落下之前鎖點擊
  stopIntervalTimer();
  defense.resetEnemyTimers();
  enemy.playFx(L.killFx||'misha_attack');
  enemy.playCardVoice(L.killVoice);
  if(L.killSe && asset(L.killSe)) SFX.play(asset(L.killSe), sfxGain(L.killSe));   // 斬擊音（ver -2019）
  setTimeout(()=>{
    if(state.over) return;
    screenShake();
    $('redFlash').style.opacity=.9; setTimeout(()=>$('redFlash').style.opacity=0,160);
    state.playerHp=0; updateBars();
    state.transitioning=false;
    lose();
  }, L.killMs!=null ? L.killMs : 650);
}
function lsBarFx(on){
  const b=document.querySelector('.hpbar.enemy-bar'); if(b) b.classList.toggle('saint-heal', !!on);
}
function stopLastStand(){
  clearInterval(lsTimer); lsTimer=0; lsBarFx(false);
  lsActive=false; lsKilling=false; lsUsed=false;
}

function lose(){
  if(state.over) return;
  enemy.playEndVoice(false);   // 敵人卡的 loseVoice（ver -1920）——排在 allowLose 分流之前，兩條路都播
  enemy.skyDefeatHide();       // 空戰：戰敗畫面上不留龍（ver -2460）
  /* ══ 戰敗的去向（ver -376（-893 前用詞），Ray 定案）══
     「**除標明劇情殺／可戰敗之外，戰敗一律接 Game Over 畫面回主選單**」。
     所以這裡只有一個例外：那一場的卡上明寫 `allowLose`（＝劇本要它被打輸，
     輸了要接著演）。其餘一律往下走一般的失敗流程（死亡定格 → 驅逐失敗 → 結算 → 首頁）。
     ⚠ 劇情帶起來的那些場次**也吃這條**，包含教學 —— 教學真正的「劇情殺」是
       另一套（`tutorial.onPlayerDead()` 在傷害落地時就攔下來了，根本走不到這裡）；
       走到這裡就是玩家真的被打死了。
     ⚠ 城鎮那一段對白的旗標是**演完才記**的（見 town.enter），所以回頭再走一次
       還打得到 —— 不會因為輸過就永遠卡住。 */
  const _sb = state.scriptBattleId && GAME_CONFIG.battles && GAME_CONFIG.battles[state.scriptBattleId];
  if(_sb && _sb.allowLose && storyBattleEnd(true)) return;
  /* ⚠⚠ 戰鬥內開場白的 talkOnce **打贏才記**（ver -493，Ray：「敗北重來要跑…
     結束以戰鬥勝利為條件」）—— 敗北這裡**什麼都不必做**：旗標根本還沒記，
     重生自然重播；打贏才在 win／storyBattleEnd 記下去永久停播。
     （-480 的「敗北退旗標」與 -492 的「取段當下記、永不退」都已推翻。） */
  /* 走一般失敗流程之前，把「這一場是劇情場」的旗標收掉 —— 不收的話結算會走
     教學／插入戰那一頁（那是給打贏用的），玩家輸了卻看到一頁戰績。 */
  /* 「剛剛那一場是哪一場」交給戰敗頁的去向判定（ver -698（-893 前用詞），見 state.lastBattleId）——
     **要在清掉之前記**。 */
  state.lastBattleId = state.scriptBattleId;
  state.scriptRun=false; state.scriptBattleId=null;
  state.tutorialRun=false; state.tutorialStoryRun=false;
  /* ══⚠⚠⚠ **死亡代價：那一場的搭檔掉一半戰鬥紀錄**（ver -1135，Ray：「死亡代價是
     掉一半現有 exp，但是已經升的級不會往下掉，等級是棘輪」「掉該場夥伴的一半」）══
     ⚠ 罰則的算法只有 `prog.penalizeGirlExp` 一支（棘輪夾在現在這一級的門檻上，
       鐵律 7）—— 這裡只負責「什麼時候罰」。
     ⚠ 位置：在 `allowLose`（劇本要你輸）那道早退**之後** —— 那不是失敗，是劇情。
     ⚠ 結算頁要印出來（`state.deathPenalty`，由 inspector 讀）：不印的話玩家
       不會知道自己付了代價，那個代價就等於不存在。 */
  state.deathPenalty = null;
  try{
    const _p = prog.penalizeGirlExp(state.pickedPartner);
    if(_p) state.deathPenalty = { who:_p.who, lost:_p.lost,
      name:((GAME_CONFIG.partners||{})[_p.who]||{}).name || _p.who };
  }catch(_){}
  state.over=true; clockPause(); stopAll();
  TEL.runEnd({ partner:state.pickedPartner, weapon:state.equippedWeapon,
               boss:false, result:'lose', time_ms:Math.round(clockElapsedMs()) });
  // HP 歸零瞬間 → 畫面黑白定格 1 秒 → 再切「驅逐失敗」過渡禎（BGM 於過渡禎插入時起播）
  const app=$('app');
  if(app) app.classList.add('death-freeze');
  setTimeout(()=>{
    if(app) app.classList.remove('death-freeze');
    SFX.playBgm(asset('bgm_lose'), { volume: bgmVol('bgm_lose') });   // 驅逐失敗插入瞬間 → 任務失敗 BGM
    playTransition('fail', ()=> inspector.settle(null, null, { isLose:true }));
  }, 1000);
}

/* ============================================================================
 *  流程進出
 * ========================================================================== */
/* 搭檔 cut-in 預熱（ver -837（-893 前用詞））：把這一場搭檔會用到的所有 cut-in 圖抓下來解碼。
   鑰匙從搭檔卡收（變身／共鬥結束／主動／被動，陣列展開）—— 加新技能自動吃到。 */
function warmPartnerCutins(){
  const p = GAME_CONFIG.partners && GAME_CONFIG.partners[state.pickedPartner];
  if(!p) return;
  const keys=[];
  const add=v=>{ if(Array.isArray(v)) keys.push(...v); else if(v) keys.push(v); };
  add(p.cutin); add(p.coop && p.coop.endCutin);
  add(p.active && p.active.cutin); add(p.passive && p.passive.cutin);
  const run=()=>{ for(const k of keys){ const src=asset(k); if(!src) continue;
    const im=new Image(); im.src=src; if(im.decode) im.decode().catch(()=>{}); } };
  /* ⚠ rIC 的第二參數是 {timeout}，不是毫秒 —— 與 setTimeout 不能共用一組參數。 */
  if(window.requestIdleCallback) requestIdleCallback(run, {timeout:800});
  else setTimeout(run, 300);
}
/* 戰鬥特效圖的預熱（ver -1354）：這幾張住在 `style.css` 的 `background-image` 裡，
   `ASSETS` 掃不到，所以**讀取分工的白名單管不到它們** —— 以前靠「元素開機就在」
   被動地在開機那一批抓下來（`#claw` 那 304 KB 就是這樣混進首頁的）。
   現在 CSS 改成只在 `.on`／動態元素上宣告，改由這裡在**開打時**主動抓。
   ⚠ 清單就是 `style.css` 裡 `resources/effects/` 那幾條 —— 加一張就補一行
     （這是 CSS 與 JS 各一份的例外，鐵律 7 的但書：兩邊註解互指）。 */
const BATTLE_FX_IMGS=[
  'resources/effects/ef_claws.webp',   // #claw.on
  'resources/effects/ef_claw1.webp',   // #claw.on.one（單爪，ver -2652）
  'resources/effects/ef_bullethole.webp?v=458e256a',   // .bhole（九格彈孔，12-22）
  'resources/effects/ef_slash.webp',   // .fx-slash
  'resources/effects/ef_bite2.webp',   // .fx-bitei i
];
function warmBattleFx(){
  const run=()=>{ for(const src of BATTLE_FX_IMGS){
    const im=new Image(); im.src=src; if(im.decode) im.decode().catch(()=>{}); } };
  if(window.requestIdleCallback) requestIdleCallback(run, {timeout:800});
  else setTimeout(run, 300);
}
export function startGame(){
  warmBattleFx();
  state.over=false; state.defeated=false; state.combo=0; state.energy=0; state.expect=1; state.boardIndex=0;
  state.atkBuff=false; state.lowHpBuff=false;
  state.partnerActiveUsed=false; state.activeUsedBy={}; state.cryptTaken={}; state.enemySlowUntil=0;   // 搭檔主動技每場次數重置（逐位，ver -1844）
  /* ⚠ 三個連段（獵手的戰吼／明晰之夢／連續無傷擊殺）在這裡歸零，但**同一局的下一場
     會被 sessionCarry 搬回來**（ver -891/-892，Ray：「可跨場（怪）累積」）——
     同 saintUsed／energy 的作法：在開頭乾淨歸零，接得上同一局的那一場再放回去
     （鐵律 7：不要在歸零那排挖特例）。**（ver -893 用詞：局＝結算、場＝一隻怪）** */
  state.coopUntil=0; state.svPerfectStreak=0; state.lucidStreak=0; state.perfStreak=0; state.perfRunDmg=0; state.flawlessKills=0; state.energyBoostUntil=0; state.installReloadPending=false; state.counterStreak=0;
  saint.reset();   // 聖徒化狀態全重置（saintMode 經 exitSaint、清計時器、關手勢層、清 saint 旗標；共鬥 coopMode/coopTimer 一併）
  weapon.reset();  // 雙槍破防重置（清 dualWield/dualTimer + #grid dualwield class，防跨場殘留）
  /* 重畫破防計量表（ver -1067 加，-1068 之後它只是重算 path＋重掛頭像）。
     ⚠ -1067 那顆「換武器鈕不見了」的根因是**當時的座標要靠量血條算**，
       而進戰鬥沒有人清那道快取 —— -1068 把位置整個搬進 CSS 之後那個坑就沒了。 */
  armClaspLayout();
  partner.reset(); // 搭檔被動重置（高裝藥彈 10 秒計時器清除、上膛旗標歸位）
  state.overkill=0; state.killTime=0; state.transitioning=false;
  state.counterFired=0; state.counterDamage=0; state.perfectCount=0; state.sawExecution=false; state.sawMaxBurst=false; state.coopUses=0;
  state.perfectCounters=0; state.counterSec=0;   // 完美反擊（紅圈）的次數與折秒（ver -721）
  state.maxCombo=0; state.hitsTaken=0; state.correctTaps=0; state.wrongTaps=0; state.runOverkill=0; state.perfectBoards=0;   // 評價統計歸零
  state.penAssault=0; state.penBlock=0; state.penDelay=0;   // 失誤計數歸零（ver -600 的新評價）
  _scriptedHits=0;                                     // 教學劇情殺擊數（結算受擊數扣除用）
  refreshPlayerMax();
  state.playerHp=state.playerMax;
  state.N=9; state.cols=3;
  state.runStartTime=Date.now(); resetClock();   // 計時碼表歸零（loadBoard 起算）
  state.boardTimes=[]; state.boardsCompleted=0; state.charmStreak=0; state.charmRevenge=false; state.enemyNextAtkMul=1;
  state.flawlessRun=true;
  morphed=false; morphSwapping=false;   // 型態切換一場只做一次（ver -1418）；-1486 加上「換卡中」
  resetGrapple();                        // 勾索一局一次（ver -2545）
  state.overkillClean=false;   // 這一場的 ovk 是否完全清空殘額（ver -1389，追逐讀它）
  state.deathGuardUsed=false; state.resultMode='rematch';
  TEL.runStart({ partner:state.pickedPartner, weapon:state.equippedWeapon, boss:false });
  hideHome('startGame');
  $('banner').classList.remove('on'); $('banner').classList.remove('lose');
  $('transition').classList.remove('on');
  $('grid').classList.remove('saint'); $('grid').classList.remove('buffed'); $('grid').classList.remove('alert','hot');
  state.cutinPlaying=false;
  state.noSaint=false; state.noPartner=false;   // 這一場的禁令歸零（劇情插入戰於下方依卡設回）
  /* ⚠ 劇情插入戰的旗標在**這裡**依交棒變數決定，不是靠上一場自己收乾淨 ——
     「上一場結束時記得歸零」是會漏的（漏了就換成一般戰鬥變單敵、還不能聖徒化）。
     開場一律先歸零、再看這一次有沒有指定，才是不會漏的寫法。 */
  state.scriptRun=!!pendingScript; state.scriptBattleId=pendingScript; pendingScript=null;
  { const ec=(((GAME_CONFIG.battles||{})[state.scriptBattleId]||{}).enterClip)||null; state.enterClipOverride=ec; if(ec) enemy.warmClipDir(ec); }   // 戰鬥卡 enterClip：這一場的出場片（12-08 守墓者底層第一戰＝變身片）
  { const b=state.scriptBattleId && (GAME_CONFIG.battles||{})[state.scriptBattleId], bm=b && b.morph; if(bm && bm.clip){ enemy.warmClipDir(bm.clip); if(bm.to) enemy.warmCardIdle(bm.to); } }   // 這一場的變身片先載（鐵律 13：只由用到它的戰鬥載）
  state.hpLock = !!(((GAME_CONFIG.battles||{})[state.scriptBattleId]||{}).hpLock);   // 戰鬥卡 hpLock:1＝測試戰鎖血（12-08 Ray「車輪鎖血啊」：守墓者三態車輪戰）
  state.brRule = ((GAME_CONFIG.battles||{})[state.scriptBattleId]||{}).brRule ? GAME_CONFIG.tuning.brNew : null;   // BR 新規則（12-22 測試中）
  state.tutorialRun=false; state.tutorialStoryRun=false;   // 教學場旗標歸零（tutorial 擁有；開場統一歸零、maybeStart 啟動時設回）
  /* 副武器切換鈕（ver -410）：排隊中的切換不可以跨場留著。
     ⚠⚠ ver -1881 由上面挪到**這裡**：它要問 `storyMode()`（本篇 → 歸位編成的一順位、
       不把開機預設那一把寫回編成），而 `scriptRun` 到這一行才設好 —— 放在前面的話
       本篇的每一場都被當成試玩版，玩家在整備頁選的那一把就被預設的蓋回去。 */
  weapon.resetWeaponSwitch();
  /* 劇情插入戰（ver -375（-893 前用詞））：**單敵一場**，換上卡上那隻，且這一場不能聖徒化／不能用搭檔技。
     ⚠ 要在 `stopAll()`/`loadBoard(0)` **之前**換敵 —— 盤面配置（boardGrids）
       是查「目前這隻怪」來的，換晚了第一盤會用到上一隻的格數。 */
  const sb = state.scriptRun && GAME_CONFIG.battles && GAME_CONFIG.battles[state.scriptBattleId];
  /* 是否為**劇情戰**（ver -493；-495 改成卡上統一有這一格）—— 唯一判定，
     之後一律讀 `state.storyBattle`：
       ① 發起端明確宣告的優先（飛行交棒的 `scripted`：隨機遭遇 false、劇本遭遇 true）
       ② 沒宣告（城鎮／腳本插入戰、舊交棒鑰匙）→ 讀**敵人卡**的 `story`（1/0）
       ③ 卡上也沒寫 → true（腳本叫起來的場子天生就是劇情戰）。 */
  { const en = sb && GAME_CONFIG.enemies[pickBattleEnemy(sb)];
    /* ⚠ 戰鬥卡上寫了 `story` 就照戰鬥卡（ver -1886）：同一隻怪（地下聖徒）在挑戰裡是遭遇，
       在帝都第一夜的夢裡是劇情戰 —— 那是「這一場」的性質，不是那隻怪的。 */
    const cardStory = (sb && sb.story!=null) ? !!sb.story : (!en || en.story==null || !!en.story);
    state.storyBattle = state.scriptRun &&
      (pendingScriptStory!==null ? pendingScriptStory : cardStory);
    pendingScriptStory = null; }
  /* ══⚠⚠⚠ **「這一場是船戰」也可以寫在戰鬥卡上**（ver -1455，Ray：「三四態是空戰，
     怎麼不是用船戰重武裝？」）══
     -947 只讓**發起端**宣告（飛行頁交棒那條路帶 `ship:true`）—— 而那句註解自己
     寫著「船戰本來就是**場次**的性質」，而場次 ＝ **戰鬥卡**。
     ⇒ 卡上寫 `ship:true` 就算數，**不管是哪一條路把它叫起來的**
       （腳本的 `{battle:…}`、章節跳關、巡場…都一樣）。
     ⚠ 發起端的宣告**優先**（它知道這一次是不是真的從船上打的）；兩邊都沒說才是 false。
     ⚠ 這不是把它搬回敵人卡：那三隻怪（蜈蚣／羽蛇／空賊船）靠 `kind` 分不出來，
       而且同一隻怪在地上打就不是船戰 —— 分野在場次，不在怪。 */
  state.shipBattle = pendingScriptShip || !!(sb && sb.ship);
  pendingScriptShip = false;
  state.ucRoom = pendingUcRoom; pendingUcRoom = 0;   // 同 battleBand：每場明確設一次（-3423）
  state.battleBand = pendingBand; pendingBand = null;   // 每場明確設一次（ver -2951）：飛行交棒帶來的時段，沒帶＝null（照時鐘）
  state.timeAttack = null; state.timeOver = false;   // 開場先歸零（同 noSaint：不要靠上一場收乾淨）
  state.weaponSound = null;                          // 武器音覆寫也是（ver -423）
  state.counterGapMs = null;                         // 連射間隔覆寫也是（ver -476）
  /* ⚠⚠ 本篇的搭檔在**進場這一刻**切成 `config.storyPartner`（ver -510，Ray：
     「即死防的圖錯了」「飛行戰中的聖徒化CI也是錯的」）—— 以前只有開過整備頁才切，
     出航直接進的船戰帶著試玩版的蕾妮／露娜：即死防禦 cut-in 是蕾妮那張、
     聖徒化 cut-in 落回 Luna（saint.js 那條分流要求搭檔＝諾薇兒才給她的圖）。
     真相只有 config 一份（gear 的清單第一位與它互指，鐵律 7）。 */
  /* ⚠ 現在是誰由 `partner.storyPartnerKey()` 決定（ver -671：安雅入隊之後換她）——
     不要在這裡讀 `GAME_CONFIG.storyPartner`，那只是「都不成立時」的預設。 */
  /* ══ 搭檔的挑選（唯一的挑人點，鐵律 8）══
     ① 戰鬥卡若明寫 `partner` 就覆寫（一般性的逃生口，目前沒有卡在用 ——
        夏爾村村內戰改由劇情設定，見 storyPartnerBy 的 sv_night_done 分支，ver -804）。
     ② 否則走章節預設 `partner.storyPartnerKey()`。 */
  /* ③ 上一場是無夥伴（`solo`）的話，先把人放回來 —— 那是**那一場**的狀態，
        不是玩家的選擇（鐵律 9：誰拔的誰放回去）。放在①②之前，它們才蓋得掉。 */
  if(state.pickedPartner===null) setPickedPartner(partner.storyPartnerKey());
  if(sb && sb.solo) setPickedPartner(null);   // ⚠ 這一場身邊沒有人（見 state.setPickedPartner）
  /* ⚠ `partners:[…]` ＝這一場**准帶**的名單（ver -1715，古墓獨戰改成「安雅或索菈娜、預設索」）：
     現在這一位在名單裡（而且沒出局）就照他的，否則落回卡上的 `partner`。
     沒有 `partners` 的卡照舊：`partner` 就是強配。 */
  else if(sb && sb.partners && sb.partners.length){
    const cur = state.pickedPartner;
    const ok = cur && sb.partners.indexOf(cur)>=0 && !partner.benchLabel(cur);
    setPickedPartner(ok ? cur : (sb.partner || sb.partners[0]));
  }
  else if(sb && sb.partner) setPickedPartner(sb.partner);
  else if(state.scriptRun) setPickedPartner(partner.storyPartnerKey());
  /* ④ ⚠⚠⚠ **自由活動期間：約會對象就是搭檔，沒約人就是無夥伴**（ver -1380，Ray：
        「約會時誰同行　城鎮內戰鬥　打靶就是誰當夥伴　不可切換」「沒有約會的話預設無夥伴」）。
     排在**最後**＝它蓋得掉①②③ —— 那正是「**不可切換**」：玩家在整備頁挑的人
     （`load.partner()` → `storyPartnerKey`）到了這一刻一律被現場的事實覆寫。
     ⚠ 範圍由 `town.dateParty()` 決定（自由活動開著才回非 null）—— 見那一支的說明：
       照字面套到所有城鎮戰鬥會把北泊的聖徒化教學戰打成無夥伴。
     ⚠ 約的是**蕾娜**時 `partnerKeyOf` 查不到（她沒有搭檔卡）⇒ 一樣是無夥伴；
       她的在場改成「這一場照樣給評價」（inspector 那一邊）。 */
  /* ⚠ 戰鬥卡**明寫** `partner` 的那一場不吃這一條（ver -1886：帝都第一夜的夢境戰，搭檔是賽西莉 ——
     那不是約會的延伸，是劇本指定的人）。 */
  if(dateParty && !(sb && sb.partner)){
    const dp = dateParty();
    if(dp) setPickedPartner(partnerKeyOf(dp.who));   // null ＝無夥伴
  }
  /* 搭檔定下來了 → 暖她的變身 cut-in 動檔（ver -2024：-2021 掛在 warmBattleImage，那時搭檔還沒挑，
     暖到的是上一位或沒有人；共鬥一局只發一次，第一次沒就緒就永遠看不到它動）。 */
  /* 開戰：CI 預熱**讓位給這一場的敵人圖**（ver -2052／-2053，Ray：「CI 預熱要排最後」）——
     先 hold 住佇列，等敵人圖載完才放行；這一位還沒暖的話順手插旗（排在佇列最後）。
     setTimeout 0：這一行跑的時候怪還沒上場（下面才 setEnemy）。 */
  setTimeout(()=>{ saint.holdCiWarm(enemy.visualsReady());
    saint.warmPartnerCi(state.pickedPartner);
    { const b=((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).brt; if(b && b.cutin) saint.warmCutinAnim(b.cutin); }
    { const a=((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).atkCutin; if(a && a.cutin) saint.warmCutinAnim(a.cutin); } }, 0);   // 對手的 BR CI（BRT，12-22）   // ver -2258：沒有搭檔（null）也暖 —— 破防 CI 不分搭檔
  /* ══⚠⚠⚠ **這一場的怪，只在這裡上場一次**（ver -1467，Ray：「打空戰怪的圖竟然是
     出地下聖徒？？？？這個東西改過好幾次了怎麼還是會出？？？？」）══
     這一行以前是 `startGame` 最上面那一句無條件的 `enemy.startLineup()` ——
     它載的是 `GAME_CONFIG.lineup[0] || GAME_CONFIG.currentEnemy`，而後者是
     **挑戰模式的第一隻＝地下聖徒**。於是**每一場劇情插入戰都先把地下聖徒整隻載上去**
     （立繪、血條、大絕參數全套），七十行之後才換成戰鬥卡上真正的那一隻。
     · 網路快 ＝ 只是白抓一張 95 KB 的圖，看不出來；
     · 網路慢 ＝ `#enemyImg` 在新圖解碼完成之前**不會重繪**，玩家就看著**地下聖徒**
       站在空戰背景前面。
     ⚠⚠ **-1321 修過的是「開機」那一次**（`applyConfigToDOM` 的 `noArt`：開機不掛
       挑戰那張立繪）—— 那一條沒有錯，它只是**管不到「每一場戰鬥的開頭」這一條路**。
       這就是鐵律 8 的原形：規矩做成了函式，新的路徑沒有人呼叫它。
     ⚠ 搬下來順手修對了第二件事：`setEnemy` 會 `addPartnerFight(state.pickedPartner)`
       （這一場的出場帳，好感度要用）—— 而**搭檔是上面那幾行才決定的**，
       原本那個位置記到的是**上一場**的搭檔。
     ⚠ 位置仍在 `stopAll()`／`loadBoard(0)` **之前**：盤面配置（boardGrids）
       要查「目前這隻怪」，換晚了第一盤會用到上一隻的格數。 */
  const sbKey0 = (sb && GAME_CONFIG.enemies[pickBattleEnemy(sb)]) ? pickBattleEnemy(sb) : null;
  /* 飛行交棒帶來的外觀款（ver -2950，`startScriptBattle(id,{look})`，空賊船對上 3D 款）：
     有 `<卡>@<款>` 這張衍生卡（script/enemies.js）才換，沒有就照母卡。用一次就清。 */
  const sbKey = (sbKey0 && pendingLook && GAME_CONFIG.enemies[sbKey0+'@'+pendingLook]) ? sbKey0+'@'+pendingLook : sbKey0;
  pendingLook = null;
  enemy.startLineup(sbKey);   // 局：載這一場的怪（沒指定＝教學那一隻；挑戰的 lineup 已撤，ver -3133）
  if(sbKey){
    /* ══⚠⚠ 真的開打了才記「這一段出過牠」，**並且把這一抽用掉**（ver -628）══
       `pendingPick` 是為了讓 `startGame` 裡那兩次呼叫拿到同一隻（立繪與數值要對得起來）
       —— 但它從來沒有人清掉，於是**整輪都黏著第一次抽到的那一隻**
       （實測連開五場都是同一隻，「每一區不可重覆」根本無從談起）。
       ⚠ 記在**開打**這一刻不是抽的那一刻：中途離開／讀檔重來不該把沒打過的算掉。 */
    if(Array.isArray(sb.enemy)){
      const k=pickBattleEnemy(sb);
      if(sessionUsedKeys.indexOf(k)<0) sessionUsedKeys.push(k);
    }
    pendingPick=null;                  // 這一抽用完了 —— 下一場重抽（見上）
    state.noSaint = !!sb.noSaint;
    state.noPartner = !!sb.noPartner;
    state.timeAttack = sb.timeAttack || null;    // 計時挑戰（ver -396，打靶場）
    state.weaponSound = sb.weaponSound || null;  // 這一場的武器音覆寫（ver -423，船艦戰）
    state.counterGapMs = sb.counterGapMs || null;// 這一場的機槍連射間隔（ver -476，船艦戰）
  }
  stopAll();
  prog.setBattleAllStars(((GAME_CONFIG.battles||{})[state.scriptBattleId]||{}).allStars || null);   // 戰鬥卡 allStars：這一場那一位九星全開（12-08；stopAll 會清，所以設在它之後）
  enemy.restoreSkyBattle();   // 空戰的視差背景（ver -2444）：setEnemy 在 stopAll 之前就建好了，stopAll 會把它收掉 ⇒ 照這一隻的卡重鋪一次
  enemy.restoreEnemyLoops();  // 樹皮巢蜂振翅／吸根蚊嗡嗡聲（12-13）：同上，stopAll 收掉了 ⇒ 重開
  enemy.restoreAirMotion();   // 接舷漂移／飄浮（ver -2532）：同上，stopAll 收掉了 ⇒ 重起
  enemy.resumeBattleBgVideo();   // 戰鬥動態背景（ver -2729）：同上，stopAll 收掉了 ⇒ 照這一場的背景重放
  /* ⚠⚠ 棄權鈕的 class **要掛在 `stopAll()` 之後**（ver -730）：`stopAll` 會把它
     清掉（那是所有結束路徑的匯流點，見那一支）—— 掛在前面等於沒掛，
     鈕永遠不出現（實測就是這樣）。同憲法那條「talk 要掛在 stopAll 之後」的坑。
     ⚠ 只在計時挑戰出現；收由 `stopAll()` 負責，這裡不必再管。 */
  document.body.classList.toggle('timeattack', !!state.timeAttack);
  /* 這一場自己的戰鬥內對話（ver -426（-893 前用詞），例：船艦戰的反擊短教學）。
     ⚠ 要在 `stopAll()` **之後**掛：`stopAll` 會叫 `tutorial.abort()`，那一支會把它收掉。
     ⚠ 也要在 `loadBoard(0)` **之前**：loadBoard 會觸發 `board:0`，晚掛就吃不到那個節點。 */
  /* 開場白只屬於**劇情戰**（ver -493：state.storyBattle 是唯一判定）——
     隨機遭遇共用同一張卡（flight_centipede）也不播。
     已打贏過（talkOnce 旗標立了）也不播（startBattleTalk 自己守門）。 */
  if(state.storyBattle && sb) tutorial.startBattleTalk(sb.talk, { once:sb.talkOnce, sides:sb.talkSides });
  /* ══ `autoSaint:true` ＝一進戰鬥就聖徒化（ver -1886，Ray：「一進戰鬥就開賽西莉聖徒化」）══
     走**唯一的發動點** `saint.activateSaint`（鐵律 8）：cut-in、語音、盤面、倒數槽全照舊。
     ⚠ 等槍棺開完（開門期間 `cutinPlaying` 是真暫停）、也等開場白（`tutorialDialog`）才發 ——
       在門後面發動的話整段 cut-in 被門擋掉。 */
  if(sb && sb.autoSaint){
    let tries=0;
    const go=()=>{
      if(state.over || state.saintMode || state.saintUsedThisBattle) return;
      if((state.cutinPlaying || state.transitioning || state.tutorialDialog) && tries++ < 100){ setTimeout(go, 150); return; }
      saint.activateSaint('right');
    };
    setTimeout(go, 900);
  }
  /* ══⚠⚠ 本篇的 HP 是**延續的**（ver -481（-893 前用詞）；-490 修位置）══
     讀 progress 的持久 HP；沒有鑰匙＝滿血（開局／睡醒）。挑戰（試玩版）不吃。
     ⚠⚠ 一定要在 `state.scriptRun`（上面 1094）**設好之後**才讀 —— -481 把它放在
       函式開頭，那時 storyFramed() 讀到的是**上一場**的殘值（正常收場後是 false）
       → 讀取永遠被跳過、每場滿血。Ray 連報兩次「血量沒有繼承」就是這個；
       先前實測會過是僥倖（上一場沒收乾淨、旗標殘留 true）。
     ⚠ 劇情教學（tutorialStoryRun）在下面 maybeStart 才設 —— 那一場是本篇的
       **第一場**戰鬥，本來就該滿血開場，不必讀。 */
  if(storyFramed()){
    const ph=prog.getHp();
    if(ph!=null) state.playerHp=Math.max(1, Math.min(state.playerMax, ph));
  }
  /* ══⚠⚠ **`fullHp:true` ＝這一場無視持久 HP，滿血開場**（ver -1672，Ray：
     「強制夢魘化的那一場要**從滿血開始**…**只限這一場**」）══
     ⚠⚠⚠ 為什麼非要不可：惡夢化的**長度由發動時的血量決定**（ver -974：
       `niTotalMs = NI_MAX_SEC × (hp−1)/(max−1)`，滿血才有滿秒數）——
       而這一場是**劇本硬塞給玩家的**，他是在前面那一場被打得只剩幾滴血之後
       被推進來的。照持久 HP 開場的話，那一段惡夢化只會有一兩秒，
       **而畫面上看起來就只是「才剛發動就熔斷」**。
     ⚠ 它**只寫在這一張卡上**：這是劇本的例外，不是新的通則 ——
       其餘場次照舊延續血量（§tivot_php_v1）。
     ⚠ 位置在讀完持久 HP **之後**（要蓋過它），在連戰搬運資源之前。 */
  if(sb && sb.fullHp) state.playerHp = state.playerMax;
  /* ver -1917（Ray：「地下聖徒血改 330，夢境戰開場主角 hp 1 然後再跑 SI」）——卡上兩格，只管這一場：
     `startHp`＝主角開場血量（蓋過持久 HP／fullHp）；`enemyHp`＝這一場的敵人血量（蓋過敵人卡，地下聖徒那張卡挑戰也在用，不能改卡）。
     ⚠ 敵血走 `initEnemyHp`（同教學那條具名管道）；`autoSaint` 在 900ms 後才發，那時血已經是 1。 */
  if(sb && sb.startHp>0) state.playerHp = Math.min(state.playerMax, sb.startHp|0);
  if(sb && sb.enemyHp>0) initEnemyHp(sb.enemyHp|0);
  /* 群體敵人（ver -2043）：血量＝人數 × 每人血量（enemy.groupHp 是唯一計算點）。 */
  { const ce=(GAME_CONFIG.enemies||{})[state.currentEnemyKey]; const gh=enemy.groupHp(ce); if(gh>0) initEnemyHp(gh); }
  /* ══ 連續戰鬥：接上一格的資源（ver -585（-893 前用詞），見 sessionSave 那一段的說明）══
     ⚠ 要在**所有歸零之後**才放回去 —— 這一段是「把上一格的殘值搬回來」，
       不是在開頭挖特例（那會讓「這一場重置了什麼」有兩份答案，鐵律 7）。
     ⚠ 段落是**這一場的卡**宣告的：接得上（同一段）就沿用，接不上就是新的一段。 */
  { const sess = sb && sb.session || null;
    if(sess && state.battleSession===sess && sessionCarry){
      state.installUsed         = Object.assign({}, sessionCarry.installUsed||{});   // 三種變身各一格（2027-01-01）
      state.activeUsedBy        = Object.assign({}, sessionCarry.activeUsedBy||{});   // 逐位（ver -1844）
      state.cryptTaken          = Object.assign({}, sessionCarry.cryptTaken||{});    // 被墓穴吞掉的誰（12-07）
      if(state.pickedPartner && state.cryptTaken[state.pickedPartner]){   // 同一局裡被吞掉的不會回來：換剩下的，沒有就留空
        const left=(sb.partners||[]).filter(k=>!state.cryptTaken[k]);
        setPickedPartner(left[0]||null);
      }
      state.partnerActiveUsed   = sessionCarry.activeUsedBy
                                  ? !!state.activeUsedBy[state.pickedPartner]   // 沒記過＝這一位還沒用過
                                  : sessionCarry.partnerUsed;                    // 舊版的 carry（沒有逐位表）
      state.energy              = sessionCarry.energy;
      state.svPerfectStreak     = sessionCarry.svStreak||0;      // 獵手的戰吼（ver -891）
      state.lucidStreak         = sessionCarry.lucidStreak||0;   // 明晰之夢（ver -891）
      state.counterStreak       = sessionCarry.counterStreak||0; // 赤爪星（ver -1778）
      state.flawlessKills       = sessionCarry.flawlessKills||0; // 連續無傷擊殺（ver -892）
      updateEnergyClasp();          // 破防值搬回來了，扣環要跟著畫（同一支，鐵律 8）
    }else if(sess){
      state.battleSession = sess;     // 這一段從這一場開始（開棺就演這一次）
      sessionCarry = null;
    }else{
      endSession();                   // 不屬於任何連續段 → 收掉還開著的那一段
    }
  }
  loadBoard(0); updateBars();
  /* CI 預熱（ver -837（-893 前用詞），手機戰鬥卡頓調查的收尾）：這一場搭檔會用到的 cut-in
     開場就解碼掉 —— 不預熱的話「第一次發動技能」那一刻才下載＋解碼，
     手機上就是演出開頭卡一拍（playCutin 的 300ms 保底蓋不住大圖）。
     idle 時段做、失敗靜默（純優化，同 primeArt 的理由）。 */
  warmPartnerCutins();
  /* ══⚠⚠ **`niStart:true` ＝這一場一開打就是惡夢化**（ver -1671，Ray 的古墓底層稿：
     「CI_nightmareinstall 播 vo／推棺，進入戰鬥，**主角一開戰就是夢魘化的強化狀態**」）══
     ⚠⚠ 走**閘門那一支同一個入口**（`saint.activateNightmare`，鐵律 8）——
       不要在這裡自己開一套：CI、vo、把血灌滿、換 16 格盤、起倒數槽、收尾時把原本
       那一副盤換回去，那一整套只有它知道。
     ⚠ 掛在 `loadBoard(0)` **之後**：它會記下原本那一副盤（`saintPrevBoard`），
       盤還沒載就沒有東西可以記。
     ⚠⚠⚠ **CI 因此播在「推棺之後」而不是稿上寫的「推棺之前」** —— 這是刻意的：
       劇情層目前**沒有**播 CI 的拍子（`line.cutin` 不存在），為了早 0.8 秒而在
       story 那邊長出第二套 cut-in，就是鐵律 8 要擋的那件事。真的要照稿上的順序，
       要做的是**給劇情層一個 CI 拍**，不是在這裡複製一份。 */
  if(sb && sb.niStart){ const sid=state.scriptBattleId; enemy.afterGateOpen(()=>{ if(!state.over && state.scriptBattleId===sid) saint.activateNightmare(); }); }   // 門全開才發動（12-08：CI 才看得到）
  if(state.scriptRun){ updateBars(); return; }   // 劇情插入戰不進教學
  tutorial.maybeStart();   // 首次出陣 → 進教學（穿插式；看過/跳過後恆 no-op）
  if(state.tutorialActive && GAME_CONFIG.tutorial){
    /* 教學固定裝備：機槍＋（試玩版）蕾妮（原選擇暫存，goHome 還原）。
       ══⚠⚠ **劇情版教學的搭檔是本篇那一位，不是蕾妮**（ver -1127，Ray：
         「開場教學關卡破防計量表夥伴顯示錯誤，應該是諾薇兒卻放成蕾妮」）══
       `defaultPartner`（蕾妮）是**試玩版**的預設（§6.5.3「本篇與試玩版是兩套」）——
       而開場那一場是劇情帶起來的教學（`tutorialStoryRun`），身邊的人是諾薇兒。
       ⚠ 誰是本篇的搭檔只有 `partner.storyPartnerKey()` 一支在算（鐵律 7／8）：
         **在這裡問**再傳進去，不要讓 weapon 反過來 import partner（依賴方向，§2）。
       ⚠ 這同時修好她的聖徒化 cut-in 分流（saint.js 認的是 `state.pickedPartner`）。 */
    weapon.forceTutorialLoadout(state.tutorialStoryRun ? partner.storyPartnerKey() : null);
    // 教學戰：換上教學專用敵（訓練用聖徒；單敵一場，finishEnemyOrAdvance 的 tutorialRun 守門不走 lineup）
    const tk=GAME_CONFIG.tutorial.enemyKey;
    if(tk && GAME_CONFIG.enemies[tk]) enemy.setEnemy(tk);
    // 敵人血量覆寫（撐到腳本終盤；經 initEnemyHp 具名管道）
    if(GAME_CONFIG.tutorial.enemyHp) initEnemyHp(GAME_CONFIG.tutorial.enemyHp);
    updateBars();
  }
}
/* 劇情插入戰的入口（ver -375）：main.js 的 battleHandler 查到 `config.battles[id]` 就走這支。
   ⚠ 旗標要在 `startGame()` **之前**設 —— 開場那一段會依它換敵、跳過教學。 */
let pendingScript = null;   // 下一次 startGame 要開的插入戰 id（交棒用，見 startGame）
/* 發起端對「這一場是不是劇情戰」的**明確宣告**（ver -493（-893 前用詞）；-495 起卡上也有 `story`）。
   null＝沒宣告（走敵人卡）；true/false＝宣告了（飛行交棒的 `scripted` 走這裡，優先）。
   startGame 寫進 state.storyBattle —— 開場白與 talkOnce 都只讀它分流。 */
let pendingScriptStory = null;
/* 這一場是不是**船戰**（飛行頁交棒過來的）—— 由發起端宣告（ver -947）。
   ⚠ 為什麼不從敵人卡認：那三隻（蜈蚣／羽蛇／空賊船）不是靠 `kind` 分得出來的
     （harm／ship 混著），而「船戰」本來就是**場次**的性質不是怪的性質。 */
let pendingScriptShip = false;
let pendingLook = null;
let pendingUcRoom = 0;   // 飛行交棒那一刻在地下古城的哪一間（-3423，見 state.ucRoom）
let pendingBand = null;   // 飛行交棒那一刻的時段（ver -2951，見 state.battleBand）   // 飛行交棒的外觀款（ver -2950，見 startGame 的 sbKey）
let wheelLeft=0, wheelNext=false;   // 車輪戰這一圈還剩幾隻要接（win 讀）／這一次開場是不是接下一隻
export function startScriptBattle(id, opts){
  pendingScript = id;
  if(!wheelNext){ const _w=(GAME_CONFIG.battles||{})[id]; wheelLeft = (_w && _w.wheelSeq && Array.isArray(_w.enemy)) ? _w.enemy.length-1 : 0; }
  /* 只有**明確的布林**才算宣告（ver -495）—— undefined/null 一律交給敵人卡。 */
  pendingScriptStory = (opts && typeof opts.story==='boolean') ? opts.story : null;
  pendingScriptShip  = !!(opts && opts.ship);
  pendingLook        = (opts && typeof opts.look==='string' && opts.look) ? opts.look : null;
  pendingBand        = (opts && typeof opts.band==='string' && opts.band) ? opts.band : null;
  pendingUcRoom      = (opts && opts.ucRoom|0) || (((GAME_CONFIG.battles||{})[id]||{}).ucRoom|0) || 0;   // 戰鬥卡也可寫 ucRoom（12-12 測試戰 test_rootgnat：直接開也是地下古城的捲動背景）
  startGame();
}

/* Boss 亂入的重開場（startIntruderFight）已撤（ver -3133，挑戰回收）。 */
// 全螢幕黑幕過場：淡出（轉黑）→ 全黑時執行 mid() 切畫面 → 淡入（浮現）。約 2×half ms。
let _fadeOv=null;
function fadeOvEl(){
  if(!_fadeOv){
    const ov=document.createElement('div'); ov.id='fadeOverlay';
    ov.style.cssText='position:fixed;inset:0;z-index:9000;background:#000;opacity:0;pointer-events:none;';
    document.body.appendChild(ov); _fadeOv=ov;
  }
  return _fadeOv;
}
/* 只轉黑、不掀（ver -3105，戰鬥卡 `directExit`）：同一片黑幕（fadeTransition 那片），之後由 goHome 的
   fadeTransition 接手 —— 它把 opacity 再設成 1（已經是 1＝不變）、全黑時切畫面、再掀開。 */
function blackOut(ms){
  const ov=fadeOvEl();
  if(ov.style.opacity==='1') return;
  ov.style.transition='opacity '+(ms|0)+'ms ease';
  ov.style.pointerEvents='auto';
  void ov.offsetWidth;
  ov.style.opacity='1';
}
/* `directExit` 只在不出結算頁（noResult）的場次成立：結算頁（banner）在黑幕底下，出頁的話會黑著卡在那一頁。 */
function directExitCard(){
  const b = state.scriptBattleId && GAME_CONFIG.battles && GAME_CONFIG.battles[state.scriptBattleId];
  return !!(b && b.directExit && b.noResult);
}
function fadeTransition(mid, half){
  const ms = half || 1400;
  const ov=fadeOvEl();
  ov.style.transition='opacity '+ms+'ms ease';
  ov.style.pointerEvents='auto';
  void ov.offsetWidth;
  ov.style.opacity='1';                      // 淡出（轉黑）
  setTimeout(()=>{
    if(mid) mid();                           // 全黑瞬間切畫面
    void ov.offsetWidth;
    ov.style.opacity='0';                    // 淡入（浮現）
    setTimeout(()=>{ ov.style.pointerEvents='none'; }, ms);
  }, ms);
}
// onCovered（選填）：黑幕全蓋瞬間的接續回呼——跳過教學→出擊整備用（蓋著開新畫面不露餡，
//   單次淡出淡入直達，不會先閃一下主選單/整備頁再轉場一次）。
/* opts.noBgm＝黑幕下不起播主選單 BGM。劇情把戰鬥叫起來時用：黑幕之下要接的是
   劇情自己的曲子，起了主選單 BGM 只會在交棒的那一秒漏出半句（Ray：「BGM 切乾淨」）。 */
/* ══⚠⚠⚠ **戰鬥打完就把戰鬥層清空**（ver -1024，Ray：「戰鬥結束後要把戰鬥頁面整個
   kill 掉，不然閉棺都會有上一場戰鬥畫面殘留」）══════════════════════════════
   鐵律 10 的落地：**一次只跑一個 frame**，被蓋住的層不是「藏起來」是**殺掉**。
   ⚠⚠ 為什麼現在才浮出來：ver -1020 讓門開著的那幾秒（`#storyStage.kerb-open`）
     把 `#app` 露回來（不然開棺看不到降臨、閉棺看不到淨化）—— 於是**下一次**開棺／
     閉棺的縫裡看到的就是上一場的殘骸（敵人立繪、盤面、血條）。
     兩件事都要：門要看得到底下，底下就不能留著上一場。
   ⚠ 清的是**畫面**不是狀態：盤面格子、敵人立繪與它的動畫 class、受擊特效層、
     浮字層、上半的背景圖。數值歸零由 `startGame` 那一排負責（它才是「新的一場」
     的擁有者，鐵律 9）—— 這裡動 state 只會與那邊打架。
   ⚠ 收在**一支**（鐵律 8）：三條收場路都叫它（劇情交還／結算頁收掉／回首頁）。 */
export function killBattleFrame(){
  clearShards();                       // 還在飛的碎片一起收（ver -1049）
  const g=$('grid'); if(g){ g.innerHTML=''; g.className=''; }
  state.cells=[];
  const ei=$('enemyImg');
  if(ei){ ei.classList.remove('enemy-rise','enemy-unpurge','enemy-purge','enemy-quake','enemy-enter','enemy-leave','hit','shake');
          ei.removeAttribute('src'); ei.style.objectPosition=''; ei.style.objectFit=''; }
  const top=$('top'); if(top) top.style.backgroundImage='';
  enemy.stopBattleBgVideo();          // 凍住的動態背景在這裡才真的收（12-06，見 enemy.freezeBattleBgVideo）
  enemy.stopSkyBattle(true);          // 空戰捲動背景打贏後照捲到這裡才收（12-15）
  for(const id of ['hitFxLayer','fxTop','redDots','slashFx']){ const el=$(id); if(el) el.innerHTML=''; }
  const nm=$('enemyName'); if(nm) nm.textContent='';
  const rf=$('redFlash'); if(rf) rf.style.opacity=0;
  const cw=$('chargeWarn'); if(cw) cw.classList.remove('on');
}

export function goHome(onCovered, opts){
  fadeTransition(()=>{                        // 回主選單：淡出淡入約 3 秒
    state.over=true; stopAll(); enemy.stopSkyBattle(true); enemy.stopBattleBgVideo();   // 回首頁：凍住的動態背景一起收（12-06）
    /* ⚠⚠ **返回首頁＝殺光所有頁面**（ver -494，Ray 指定）：黑幕全蓋的這一刻把
       飛行 iframe／城鎮／劇情層／整備頁／選單全部收掉再回去 —— 藏起來不算，
       背景還活著的頁面（音、計時器、模擬）都要死。
       ⚠ 例外只有 `opts.keepPages`：那幾條是**借 goHome 當過場**、onCovered 立刻
         開回某一頁的路（打完回飛行畫面、戰敗「再戰」續播劇情）—— 那不是回首頁。 */
    /* 連續戰鬥的段落也一起收（ver -585）：真的回首頁＝那一段結束。
       ⚠ `keepPages` 是「借 goHome 當過場」（打完回城鎮續播、戰敗再戰）——
         那幾條不收，不然城鎮戰走一格就把段落斷掉，資源會回滿。 */
    if(!(opts && opts.keepPages)) endSession();
    if(!(opts && opts.keepPages)) enemy.releaseBattleMemory();   // 沒走閉棺就回首頁的路（暫停→回主選單…）也要放掉動檔（12-29；以前整套留到下一場）
    if(!(opts && opts.keepPages) && pageKiller){ try{ pageKiller(); }catch(_){}}
    weapon.restoreTutorialLoadout();          // 教學固定裝備（蕾妮＋機槍）→ 還原玩家原選擇（非教學為 no-op）
    state.cutinPlaying=false;                 // 清掉可能的暫停旗標（退出確認用）
    $('banner').classList.remove('on'); $('banner').classList.remove('lose');
    $('transition').classList.remove('on');
    $('home').classList.add('on');
    if(!(opts && opts.noBgm)) SFX.playBgm(asset('bgm_home'), { volume: bgmVol('bgm_home') });   // 主選單 BGM
    if(typeof onCovered==='function') onCovered();
    /* ══ 首頁離場即殺（ver -849，Ray：「首頁離開就殺不就好了？又不會一天到晚
       回首頁」）══ `keepPages` 的過場借道會把 #home 掛回 .on、再讓下一頁蓋上去 ——
       -848 抓到它就是「沒進飛行也發燙」的主因（團徽光暈在底下畫到天荒地老）。
       黑幕還蓋著的此刻檢查：onCovered 真的開了別的頁（劇情舞台／飛行）就把
       #home 拔掉（display:none＝整層連動畫帶 layout 全滅）；什麼都沒開才留著當保底
       （-585「剩零句露出首頁」那一族的安全網）。 */
    if(opts && opts.keepPages){
      setTimeout(()=>{
        const covered = document.querySelector('#storyStage.on')
                     || document.body.classList.contains('flight-on');
        if(covered) hideHome('goHome/keepPages');
      }, 600);   // 黑幕還蓋著的窗內（掀開前）——晚一點檢查，讓慢的開頁路徑也來得及
    }
  }, 1400);
}

/* ============================================================================
 *  教學腳本原語（注入 tutorial 使用；非教學不會被呼叫）
 * ========================================================================== */
// 劇情殺三連擊：「小心！」收段後依 config.tutorial.strike.hits 分次攻擊——
//   三種受擊畫面各出一次（kind 對應該敵 hitFx：delay=血痕/ult=三爪/wrong=紅刀痕），
//   傷害為真實值（不受教學 enemyAtkDamage=2 管制）；非末擊絕不打死（至少留 1 HP），
//   末擊必致死 → 蕾妮即死防禦保 1 HP＋cut-in。
//   保險：當前搭檔無即死防禦（或已用掉）時末擊退化為「打到剩 1 HP」，不讓教學直接戰死。
/* 回傳「整段演完要多久」（毫秒）——呼叫端要等它（ver -619：戰鬥卡的 `strike:true`
   打完才接下一段）。⚠ 長度只有這一支算得出來（鐵律 7）：呼叫端不要自己乘一次。 */
function tutorialStrike(){
  const st=(GAME_CONFIG.tutorial && GAME_CONFIG.tutorial.strike) || {};
  const hits=st.hits || [{kind:'ult', dmg:999}];
  const gap=st.gapMs || 700;
  hits.forEach((h,i)=>{
    setTimeout(()=>{
      if(state.over || state.saintMode) return;
      const last = (i === hits.length-1);
      let dmg = h.dmg;
      if(!last){
        // 非末擊：至少留 1 HP。血已見底則 0 傷照打——受擊演出（第二擊三爪）必須出現，
        // 不因玩家先前掉血過多而被跳過
        dmg = Math.min(dmg, Math.max(0, state.playerHp-1));
      }else{
        const p=GAME_CONFIG.partners[state.pickedPartner];
        const guardOk = p && p.passive && p.passive.key==='deathGuard' && !state.deathGuardUsed;
        dmg = guardOk ? state.playerHp + 50 : Math.max(1, state.playerHp - 1);
      }
      _scriptedHits++;            // 本擊為腳本演出（結算受擊數扣除）
      _scriptedAtk=true;          // …失誤秒數也不算（ver -619）
      const guardBefore = state.deathGuardUsed;
      enemyAttack(dmg, h.kind);
      _scriptedAtk=false;
      /* ══ 劇情殺用掉的獄門天鎖不算數（ver -2137，Ray：「我被北泊聖徒教學戰的 boss 打死了，明明有獄門天鎖啊」）══
         末擊是**劇本安排**讓它發動的（演給玩家看），一局一次的那一次不該被劇情吃掉 ——
         演出照舊（cut-in＋免傷窗都在 tryDeathGuard 裡跑完了），只把「已用過」還回去，之後真的瀕死它還會再接一次。 */
      if(last && !guardBefore && state.deathGuardUsed) state.deathGuardUsed = false;
    }, i*gap);
  });
  return (hits.length-1)*gap;
}
// 教學陣亡「重來」＝該段重來：滿血、即死防禦歸還、清雙槍/威脅狀態、重建當前盤面。
//   教學步驟旗標不動（已看過的對話不重播）；敵血維持現值（教學夾底 1 不會被誤殺）。
function tutorialSegmentRestart(){
  state.playerHp = state.playerMax;
  state.deathGuardUsed = false;          // 每次重試都還原即死防禦（劇情殺腳本依賴它保命）
  if(state.dualWield) weapon.endDual();  // 死在雙槍窗口 → 收窗（避免殘留旗標/盤面樣式）
  defense.resetEnemyTimers();            // 清場上紅點與大絕排程（loadBoard 會重排開場保證）
  clearAtkBuff();
  updateBars();
  loadBoard(state.boardIndex);           // 重建當前盤（interval/碼表/開場大絕一併重置）
}
// 敵殘血封頂：聖徒化收尾後把敵血壓到 finishEnemyHp 以下，保證玩家「本盤」就能殺進
//   overkill 結束教學戰；跳過教學時也用它把覆寫的高血量收回該敵 config 值。
/* ══⚠⚠ **一擊打到剩 N 血**（`strikeTo`，ver -671，Ray：「玩家受擊，hp1」）══
   與三連擊（`tutorialStrike`）是**兩種劇情殺**：那一套是「三擊清零 → 即死防禦」，
   這一套是「一下打到剩 1 → 由安雅接手惡夢化」。
   ⚠ 走**同一個受擊入口** `enemyAttack`（演出／音效／畫面震都在那裡，鐵律 8），
     傷害算成「現在的血 − 目標血」。
   ⚠ 這一擊**不算在玩家頭上**（`_scriptedAtk`／`_scriptedHits`，同三連擊的規矩）：
     那是腳本演的，不是他失誤。
   ⚠ 回傳這一段演出的長度（毫秒），呼叫端拿它接下一拍 —— 不要自己乘一次（鐵律 7）。 */
function tutorialStrikeTo(leave){
  const to = Math.max(1, leave|0);
  const dmg = Math.max(1, state.playerHp - to);
  _scriptedAtk = true; _scriptedHits++;
  enemyAttack(dmg, 'assault');
  _scriptedAtk = false;
  return 0;
}
function tutorialCapEnemyHp(maxHp){
  if(maxHp==null) return;
  if(state.enemyHp>maxHp){ state.enemyHp=maxHp; updateBars(); }
}

/* ---- 測試用「清盤」鈕：依當前應點順序逐格模擬點擊，把盤面清空走 clearBoard ---- */
/* ══⚠⚠ **一鍵清盤 ＝ 秒殺**（ver -1428，Ray：「鎖血以後按清盤＝秒殺」）══
   ver -463 起這一支是「把這一盤點完」—— 一盤只打掉一盤的傷害，五盤的場次要按五次。
   Ray 要的是**一按就結束這一場**，所以清完盤之後**把剩下的血補掉**。
   ⚠ 走 `enemyDamage`（**與普攻同一條**，`src:'dev'` 不套武器倍率）——
     擊殺演出／overkill／連戰換敵／結算全部照舊。
     **不要自己把 `enemyHp` 設成 0**：那會繞過上面那一整套。
   ⚠ 這一支本來就只有 `body.testmode` 的那顆鈕叫得到（`#testClearBtn`）。 */
export function testClearBoard(){
  if(state.over||state.transitioning||state.cutinPlaying) return;
  let guard=0;
  while(!state.over && state.cells.length && guard++ < 200){
    if(state.cells.every(c=>c.classList.contains('done'))) break;
    let target=null;
    if(state.saintMode || !state.dualWield){
      target=state.cells.find(c=>+c.dataset.num===state.expect && !c.classList.contains('done'));
    }
    if(!target){ target=state.cells.find(c=>!c.classList.contains('done')); }
    if(!target) break;
    const before=state.expect, beforeDone=state.cells.filter(c=>c.classList.contains('done')).length;
    tap(+target.dataset.num, target);
    const afterDone=state.cells.filter(c=>c.classList.contains('done')).length;
    if(afterDone===beforeDone && state.expect===before){
      const fix=state.cells.find(c=>+c.dataset.num===state.expect && !c.classList.contains('done'));
      if(fix && fix!==target){ tap(+fix.dataset.num, fix); } else break;
    }
  }
  /* 清完盤還沒死就補掉剩下的血 ＝ **秒殺**（ver -1428，見上面的說明）。
     ⚠ 已經死了（或這一場結束了）就不要再打一發 —— 那會變成白白多一段 overkill。 */
  if(!state.over && state.enemyHp>0) enemyDamage(state.enemyHp, false, true, 'dev');
}
