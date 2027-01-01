/* ============================================================================
 *  modules/enemy.js — 敵人（立繪 / 受擊特效 / 設定當前敵人參數）
 *  ---------------------------------------------------------------------------
 *  職責（本輪）：faceless 立繪載入、受擊特效（血痕/齒痕/三爪/彈痕）、
 *    設定當前敵人時把大絕大寫參數與受擊特效寫入 state（供 defense 讀取執行）。
 *
 *  狀態：3.7 亂入/Boss（currentEnemyKey / curEnemyHitFx）為本模組所有。
 *    大絕大寫參數（3.3）由本模組於 setEnemy 寫入——此為 CLAUDE.md 3.3 明文
 *    授權的「設定敵人時寫入、defense 讀取執行」。敵方血量（3.2 combat-owned）
 *    的載入基準走 state.initEnemyHp() 具名 setter。
 *
 *  依賴：只 import state / config（不 import combat/defense，維持依賴方向）。
 *    受擊特效為純 DOM 輸出，不寫任何狀態。
 * ========================================================================== */

import { ucTune, pillarLayer, fogLayer, fallLayer, curveLayer } from './ucsky.js';
import { UC_SKY_TUNE } from '../script/uc_sky_tune.js';
import { i18nT } from '../i18n/scriptTr.js';   // 介面字譯文（ver -1909；中文時原樣回傳）
import * as clock from '../script/clock.js';   // 立繪的時段差分（ver -423）
import * as prog from '../script/progress.js';  // stage 加成要問現在第幾章（ver -1584b）
import { ENEMY_IDLE, SHIP_TRAIL, ENEMY_FLY, ENEMY_ATK, ENEMY_DELAY, ENEMY_MISS, ENEMY_AIM, ENEMY_ENTER, ENEMY_DOWN, ENEMY_HURT, ENEMY_DODGE, GAME_CONFIG, HITFX, SHIP_CRASH_SE, asset, sfxGain, assetVer, FLOOR_TOP, floorTop } from '../config.js';
import { state, initEnemyHp, addPartnerFight } from '../state.js';
import { SFX } from '../audio.js';
import * as story from './story.js';
import { bgFxOf } from '../script/bg_fx.js';   // 戰鬥背景的程式層（水面／雲，ver -2826）
import { prepFx, drawFx } from './bgfx.js';
import { BG_ANIM } from '../script/bg_anim.js';   // 戰鬥背景也用動態背景（ver -2729）   // 背景 URL 只有 story.bgUrl 一支在組（ver -905，鐵律 7）
import { GROUP_MEMBERS } from '../script/group_members.js';
import { GROUP_LAYOUT } from '../script/group_layout.js';
import { GROUP_COMPS } from '../script/group_comps.js';   // 群戰編組：立繪＋位置（ver -2635，tools/group_editor.html 存檔寫回）   // 群戰成員的位置與大小（ver -2632，編輯器存檔寫回）   // 群戰分層 → 原立繪的對位（自動產生，ver -2623）
import { lowSpec } from './device.js';   // 低階機判準（ver -3127，唯一一支）
import * as smoke from './smokefx.js';   // 煙團一律畫布（12-18 A.L.「所有固定演出的煙霧都改成畫布」）
import * as groundShadow from './groundShadow.js';   // 接地陰影（ver -1702，葉節點）
import * as biteShock from './biteshock.js';
import { groundBurst, warmGroundBurst } from './groundburst.js';   // 地面爆炸衝擊波（葉節點，12-29 暴走安雅 D）
import { risingFlame } from './risingflame.js';   // 持續升騰的紫燄（葉節點，12-30 單翼米夏掐脖）
import { flameBarrage, warmFlameBarrage } from './flamebarrage.js';   // 無數紫炎彈（葉節點，12-29 暴走安雅 A）
import * as niAura from './niaura.js';   // 夢魘米夏的法環／氣浪／眼光（葉節點，12-18）
import { bloodSpray } from './bloodspray.js';   // 血珠飛濺（葉節點）
import { swing, guardArcSvg, ARC_SWEEP, ARC_LIFE } from './guardarc.js';   // 劈落刀光的唯一畫法（編輯頁共用）
import * as flower from './seedflower.js';   // 地上妖花（同上，M；12-15）
import * as seed from './seedbloom.js';   // 寄生種子（樹寄生龍平台戰 A，12-15）：種子／花藤全在那一支畫，這裡只接流程
import { sakuraBurst } from './sakura.js';   // 鹿主的櫻花狂亂（ver -899）——同一支花瓣引擎，見 spawnSakura

const $ = id => document.getElementById(id);

/* ══ CI 凍結（12-18 A.L.「播完 ci 前 hp 都要是鎖定的 不能在 ci 期間被打死 敵人動作也要在 ci 期間暫停」）══
   這支檔案裡的計時一律走「遊戲時鐘」：CI 期間時鐘停住 —— 計時器、影格、rAF、敵窗（#top）裡的 WAAPI 動畫全部停在當下，CI 撤下原樣接回。
   ⚠ 做法是在本模組範圍內遮蔽 setTimeout／setInterval／requestAnimationFrame／performance.now（全檔幾百處一處都不必改，新寫的也自動吃到）。
   ⚠ 開關只有 holdActs（combat.cutinFreeze／cutinThaw 叫，可疊層）；扣血那一行問 actsHeld()。 */
const _RT={ st:globalThis.setTimeout.bind(globalThis), ct:globalThis.clearTimeout.bind(globalThis), si:globalThis.setInterval.bind(globalThis),
  raf:globalThis.requestAnimationFrame.bind(globalThis), caf:globalThis.cancelAnimationFrame.bind(globalThis), now:()=>globalThis.performance.now() };
let _holdN=0, _holdAt=0, _holdSum=0, _holdAnims=[], _tN=0;
const _gNow=()=>(_holdN ? _holdAt : _RT.now())-_holdSum;
const performance={ now:_gNow };
const _tMap=new Map();
function setTimeout(fn, ms, ...a){ const id=-(++_tN), due=_gNow()+(+ms||0);
  const arm=()=>{ _tMap.set(id, _RT.st(()=>{ if(_holdN || _gNow()<due-1){ arm(); return; } _tMap.delete(id); fn(...a); }, _holdN ? 50 : Math.max(0, due-_gNow()))); };
  arm(); return id; }
function clearTimeout(id){ const h=_tMap.get(id); if(h!==undefined){ _RT.ct(h); _tMap.delete(id); } else _RT.ct(id); }
function setInterval(fn, ms, ...a){ return _RT.si(()=>{ if(!_holdN) fn(...a); }, ms); }
const _rMap=new Map();
function requestAnimationFrame(cb){ const id=-(++_tN);
  const arm=()=>{ _rMap.set(id, _RT.raf(()=>{ if(_holdN){ arm(); return; } _rMap.delete(id); cb(_gNow()); })); };
  arm(); return id; }
function cancelAnimationFrame(id){ const h=_rMap.get(id); if(h!==undefined){ _RT.caf(h); _rMap.delete(id); } else _RT.caf(id); }
export function actsHeld(){ return _holdN>0; }
export function holdActs(on){
  if(on){ if(_holdN++) return; _holdAt=_RT.now();
    const top=document.getElementById('top');
    _holdAnims=top ? document.getAnimations().filter(a=>a.constructor===Animation && a.playState==='running' && a.effect && a.effect.target && top.contains(a.effect.target)) : [];
    for(const a of _holdAnims){ try{ a.pause(); }catch(_){} }
    return; }
  if(!_holdN || --_holdN) return;
  _holdSum+=_RT.now()-_holdAt;
  for(const a of _holdAnims.splice(0)){ try{ if(a.playState==='paused') a.play(); }catch(_){} } }

/* combat 於啟動時注入原語（維持依賴方向；enemy 不反向 import combat）。
 *   updateBars         — 換敵後刷新血條（enemyHp 顯示，combat 擁有）。 */
let api = { updateBars(){} };
export function init(a){ api = { ...api, ...a }; }

/* ══⚠⚠ **重擊：敵人劇烈一震**（ver -1659，Ray：「步槍跟高爆彈在紅圈命中時
   敵人都要劇烈一震，像遭到重擊」）══
   ⚠ **只有這一支在演**（鐵律 8）：誰在什麼時候該震是 `defense` 的判斷
     （爆發型 ＋ 紅圈），份量與曲線是 CSS 的 `#enemyImg.slam`（鐵律 1／7）。
   ⚠ `remove → reflow → add`：連續兩發之間不 reflow 的話瀏覽器會把它併成一次，
     第二發就不播（同 `hit`／`enemy-rise` 那一族的作法）。
   ⚠ 計時器掛在**模組**上不是閉包（同 -640 落地光那次的教訓：掛閉包的話
     前一次取消不掉，兩次疊起來會互相把 class 拔掉）。 */
let slamT=0;
export function slamEnemy(){
  const el=$('enemyImg'); if(!el) return;
  clearTimeout(slamT);
  el.classList.remove('slam'); void el.offsetWidth; el.classList.add('slam');
  slamT=setTimeout(()=>el.classList.remove('slam'), 460);
}

/* ---------- 受擊特效派工 ----------
 *  依當前怪 curEnemyHitFx[kind] 播放對應特效。
 *  kind：'delay'（延時懲罰）/'wrong'（按錯懲罰）/'assault'（一般攻擊）/'ult'（門檻波的大絕，ver -932）。
 *  缺設定或未知 kind → 退回既有爪痕。 */
/* ══ 群戰成員自己的受擊特效（ENEMY_ATK 的 `hitFx`／`strikes`，ver -2651，Ray：「鉗類的受擊用單爪痕 要跟著打擊節奏」）══
   群戰卡只有一組 hitFx（整組共用）；成員的攻擊片上寫了 `hitFx` 的，牠那一擊落地時改用牠自己的（特效與音效）。
   `strikes:[格…]` ＝片子裡每一下打擊的格：最後一格＝扣血（取代 `hit`），前面每一格各補一道同款特效＋音效 —— 節奏跟著片子走。
   落地那一刻怎麼認：成員出手時記「哪一款、預計幾點打到」，combat 扣血時在 ±ACT_FX_WIN 內就認（同一閃的 takeIssenHit）。 */
const ACT_FX_WIN=400;
let actFx=null, lastActIm=null;   // lastActIm＝最近一次出手的群戰成員（聲波從牠身上擴出）
export function setActFx(key){ actFx={ key, im:null, at:performance.now() }; }   // 單隻也能指定這一下的受擊特效（12-14 骨蕨懸刺者：爪擊＝單爪痕，A＝毒氣不出爪痕）
function actFxLive(kind){ return (kind==='assault' || kind==='ult' || kind==='delay' || kind==='wrong') && actFx && Math.abs(performance.now()-actFx.at)<ACT_FX_WIN ? actFx : null; }   // ver -2678：延時／點錯也認（那一隻出手演的片寫了 hitFx 就用牠的，Ray：「蠕蟲全攻擊受擊跟音效都一樣」）
export function actHitSe(kind){ const a=actFxLive(kind); return a ? ((HITFX[a.key]||{}).se || null) : null; }
/* ══ 聲波（`hitFx:'sonic'`，ver -2652，Ray：「他是聲波攻擊 聲波用程式跑 模糊 效果是讓盤面數字迅速淡出消失 再慢慢淡入回來」）══
   打到那一刻：從這隻的本體中心擴出幾圈模糊的聲波環（蓋過敵人區）；盤面每一格的數字快速淡出、停一下、再慢慢淡回。
   ⚠ 只淡數字（格內那個 span），格子本身、點擊判定都照舊 —— 玩家還是點得到，只是一時看不見號碼。 */
const SONIC_RINGS=3, SONIC_RING_MS=620, SONIC_RING_GAP=110, SONIC_FADE_MS=2600, SONIC_OUT=0.06, SONIC_HOLD=0.28;
function sonicHit(im){
  const g=$('enemyGroup'), gr=g && g.getBoundingClientRect();
  if(gr && gr.width){
    const o=(im && im._ov && im._ov.getBoundingClientRect()) || null;
    const cx=o && o.width ? (o.left+o.width/2-gr.left) : gr.width/2, cy=o && o.height ? (o.top+o.height*0.45-gr.top) : gr.height/2;
    const R=Math.hypot(gr.width, gr.height)*0.75;
    for(let k=0;k<SONIC_RINGS;k++){
      const r=document.createElement('div'); r.className='eg-sonic';
      r.style.cssText=`left:${cx-R}px;top:${cy-R}px;width:${R*2}px;height:${R*2}px;`;
      g.appendChild(r);
      const a=r.animate([{ transform:'scale(0.08)', opacity:0.9 }, { transform:'scale(1)', opacity:0 }], { duration:SONIC_RING_MS, delay:k*SONIC_RING_GAP, easing:'cubic-bezier(.2,.6,.4,1)', fill:'both' });
      a.onfinish=()=>r.remove(); setTimeout(()=>r.remove(), SONIC_RING_MS+k*SONIC_RING_GAP+200);
    }
  }
  for(const sp of document.querySelectorAll('#grid .cell > span'))
    if(sp.animate) sp.animate([{ opacity:1, offset:0 }, { opacity:0, offset:SONIC_OUT }, { opacity:0, offset:SONIC_HOLD, easing:'ease-in' }, { opacity:1, offset:1 }], { duration:SONIC_FADE_MS });
}
/* ══ 起手音（ENEMY_ATK／DELAY／MISS 的 `windupSe`，ver -2657，Ray：「吼聲從攻擊開始…咬下那一格應該是最後，適當伸縮音效讓他跟畫面對齊」）══
   動作片第 0 格起播；音檔本身已伸縮成「起手→打擊格」那一段長度，所以吼聲收在打擊格上。
   單隻（playActionClip）與群戰成員（memberActOnce）都走這一支（鐵律 8）。 */
/* 腳步音（ENEMY_ATK／DELAY／MISS 的 `stepSe:{ se, at:[格…] }`，ver -2724，Ray：「配合腳部給他爪在地上走的聲音」）：
   片子播到那幾格各放一聲；`skip:[a,b]` 跳掉的那一段會照實扣掉時間。單隻與群戰成員共用（鐵律 8）。 */
function clipFrameMs(sp, f, fps){ const sk=sp.skip; const g=(sk && f>sk[0]) ? (f>=sk[1] ? f-(sk[1]-sk[0]) : sk[0]) : f; return g*1000/fps; }
let stepSeTurn=0;   // se 寫成陣列＝每播一次輪下一支（12-07 Ray 墓穴突襲型 M 鬼魂尖嘯「1 跟 3 都收 輪用」）
function stepSes(sp, fps, alive){ const st=sp && sp.stepSe; if(!st || !st.se) return;
  /* layer:true＝陣列裡每一支同時疊著播（12-07 Ray 射布「四個疊一起播看看」），每支乘 1/√n 免得疊起來爆音 */
  const ses=Array.isArray(st.se) ? (st.layer ? st.se : [st.se[(stepSeTurn++)%st.se.length]]) : [st.se], k=st.layer ? 1/Math.sqrt(ses.length) : 1;
  for(const f of (st.at||[])) setTimeout(()=>{ if(!alive || alive()) for(const se of ses) SFX.play(asset(se), sfxGain(se)*k); }, clipFrameMs(sp, f, fps)); }
/* ══ 敵窗背景紫紅負片（12-17 A.L. 米夏袈裟斬：「23格起背景紫紅負片 88起恢復」）══
   動作片的 fx `{ frame, type:'bgNeg', ms }`：只翻 #top 的背景（怪、刀光、血條照原色），配方用劇情那一組 `--tint-nightmare`（單一真相）。
   靜態背景＝抄一層同一張圖套濾鏡；畫布／影片背景＝直接在那一層套（CSS `#top.bg-neg`）。
   ⚠ 自己收：到時間、或那一支片被打斷（換怪／倒地／結束，clipT 歸零）就拆，不會留在畫面上。 */
/* ══ 威壓＝放射動態模糊（12-17 A.L. 米夏：「威壓是動態模糊 不是圓圈」）══
   動作片的 fx `{ frame, type:'pressure', at, ms, wipe }`：以 `at`（這一格畫面的比例座標）為中心，背景／敵人／數字盤一起往外拉出拖影再收回。
   作法＝半解析度畫布：同一張圖反覆「自己疊自己放大一點點」（每一趟取樣數加倍，5 趟＝32 張平均＝真的放射模糊），不用整層 filter:blur（手機貴、而且沒有方向）。
   背景、敵人分兩張畫布（背景那張照負片狀態套 CSS 濾鏡）；數字盤自己一張（格子與數字重畫一次）。敵人每幀抄現在播到的格。到時間或片子被打斷就拆。 */
let pressT=0, pressEls=[];
function pressureOff(){ cancelAnimationFrame(pressT); pressT=0; pressEls.forEach(e=>e.remove()); pressEls=[]; }
function zoomSmear(out, tmp, cx, cy, amp){ let a=out, b=tmp; const PASS=5;   // 每一趟：原圖＋放大 amp/2^k 的同一張，各半
  for(let k=1;k<=PASS;k++){ const x=b.getContext('2d'), z=1+amp/Math.pow(2,k); x.setTransform(1,0,0,1,0,0); x.globalCompositeOperation='copy'; x.globalAlpha=0.5; x.drawImage(a,0,0);
    x.globalCompositeOperation='lighter'; x.setTransform(z,0,0,z,cx*(1-z),cy*(1-z)); x.drawImage(a,0,0); [a,b]=[b,a]; }
  return a; }
function pressureBlur(f, src){ const top=$('top'), grid=$('grid'); if(!top || !src) return; pressureOff();
  const ms=f.ms||520, amp=f.amp||0.5, R=0.5, tr=top.getBoundingClientRect(), sr=src.getBoundingClientRect(), at=f.at||[0.5,0.4];
  const X=sr.left+at[0]*sr.width, Y=sr.top+at[1]*sr.height, mk=(w,h)=>{ const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w*R)); c.height=Math.max(1,Math.round(h*R)); return c; };
  const W=tr.width, H=tr.height, host=document.createElement('div'); host.className='fx-pressure'; host.style.opacity='0';
  const bgV=mk(W,H), figV=mk(W,H), A=mk(W,H), B=mk(W,H); host.append(bgV, figV); top.appendChild(host); pressEls.push(host); top.style.isolation='isolate';
  const show=(v, c)=>{ const x=v.getContext('2d'); x.setTransform(1,0,0,1,0,0); x.globalAlpha=1; x.globalCompositeOperation='copy'; x.drawImage(c,0,0); };
  /* 背景：畫布／影片背景直接抄那一層，不然抄 #top 的底圖（cover＋background-position） */
  const live=top.querySelector(':scope>.battle-bgfx, :scope>video'), cs=getComputedStyle(top), m=/url\("([^"]+)"\)/.exec(cs.backgroundImage), bi=new Image(); if(m) bi.src=m[1];
  const pos=cs.backgroundPosition.split(',').pop().trim().split(/\s+/).map(v=>/%$/.test(v) ? parseFloat(v)/100 : 0.5);
  const drawBg=()=>{ const x=A.getContext('2d'), lv=live && (live.tagName==='CANVAS' || live.readyState>1), im=lv ? live : bi, iw=im.videoWidth||im.naturalWidth||im.width, ih=im.videoHeight||im.naturalHeight||im.height;
    if(!iw || (!lv && !bi.complete)) return false; const k=Math.max(A.width/iw, A.height/ih); x.setTransform(1,0,0,1,0,0); x.globalAlpha=1; x.globalCompositeOperation='copy';
    x.drawImage(im, (A.width-iw*k)*pos[0], (A.height-ih*k)*(pos[1]!=null?pos[1]:0.5), iw*k, ih*k); return true; };
  const drawFig=()=>{ const x=A.getContext('2d'), c=getComputedStyle(src), q=src.getBoundingClientRect(), g=v=>parseFloat(v)||0; x.setTransform(1,0,0,1,0,0); x.globalAlpha=1; x.clearRect(0,0,A.width,A.height); if(!src.naturalWidth) return;
    x.globalCompositeOperation='source-over'; x.drawImage(src, (q.left-tr.left+g(c.paddingLeft))*R, (q.top-tr.top+g(c.paddingTop))*R, (q.width-g(c.paddingLeft)-g(c.paddingRight))*R, (q.height-g(c.paddingTop)-g(c.paddingBottom))*R); };   // 格圖是裁邊的，位置靠 padding（framePad）
  /* 數字盤：照現在那一盤重畫一次（底＋格＋數字），蓋在盤上往外拖 */
  let G=null; const gp=grid && grid.parentNode; if(gp && grid.children.length){ const gr=gp.getBoundingClientRect(), base=mk(gr.width,gr.height), x=base.getContext('2d'); x.scale(R,R);
    x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()||'#0a0812'; x.fillRect(0,0,gr.width,gr.height); x.textAlign='center'; x.textBaseline='middle';
    for(const c of grid.children){ if(c.classList.contains('done')) continue; const q=c.getBoundingClientRect(), k=getComputedStyle(c), l=q.left-gr.left, t=q.top-gr.top;
      x.fillStyle=k.backgroundColor; x.fillRect(l,t,q.width,q.height); x.strokeStyle=k.borderTopColor; x.lineWidth=2; x.strokeRect(l,t,q.width,q.height); x.fillStyle='#fff'; x.font=`bold ${k.fontSize} ${k.fontFamily}`; x.fillText(c.textContent||c.dataset.num, l+q.width/2, t+q.height/2); }
    const v=mk(gr.width,gr.height); v.className='fx-pressure-grid'; gp.appendChild(v); pressEls.push(v); G={ base, v, a:mk(gr.width,gr.height), b:mk(gr.width,gr.height), cx:(X-gr.left)*R, cy:(Y-gr.top)*R }; }
  const cx=(X-tr.left)*R, cy=(Y-tr.top)*R, t0=performance.now();
  const tick=()=>{ const p=(performance.now()-t0)/ms; if(p>=1 || !clipT){ pressureOff(); return; }
    const s=p<0.18 ? Math.sin((0.25+0.75*p/0.18)*Math.PI/2) : Math.pow(1-(p-0.18)/0.82, 1.6), z=amp*s;   // 猛地拉到最滿、再慢慢收
    if(drawBg()){ show(bgV, zoomSmear(A, B, cx, cy, z)); drawFig(); show(figV, zoomSmear(A, B, cx, cy, z)); host.style.opacity=Math.min(1, s*4).toFixed(3); }
    host.classList.toggle('neg', top.classList.contains('bg-neg'));   // 背景負片開著 ⇒ 殘影的背景也翻
    if(G){ show(G.a, G.base); show(G.v, zoomSmear(G.a, G.b, G.cx, G.cy, z*0.35)); G.v.style.opacity=Math.min(1, s*1.6).toFixed(3); }
    pressT=requestAnimationFrame(tick); }; tick(); }
/* ══ 瞬閃橫斬（12-18 A.L. 夢魘米夏左閃：「用程式做瞬間閃身消失效果 消失後刃光由左向右掃過畫面」「橫向刃光跟A同模式」）══
   動作片寫 `blinkOut:{ ms, gapMs, slashMs, hold, fade, u:[起,迄高度], se, slashSe }`：片尾那一格原地閃成殘影直接消失（ms，不位移）→ 空一拍（gapMs）
   → riseSlash 同一支刃光轉橫，由左刺到右、張開填白（slashMs，填滿那一刻＝打到）→ 人在全白底下回待機位 → 淡出。時間只在 blinkTimes 算一次（鐵律 7）。 */
function blinkTimes(B){ const out=B.ms||110, gap=B.gapMs!=null?B.gapMs:150, sl=B.slashMs||210; return { out, gap, sl, hit:out+gap+sl, all:out+gap+sl+80 }; }
/* 12-18 A.L.「左閃出屏再快一點 不要平移 七龍珠/幽遊白書瞬移那樣的殘影直接消失」：本體當下就不見，原地只留殘影 —— 橫向切成一條一條左右錯開、跳格閃兩下就沒了。人不移動。 */
function blinkAway(el, B){ const W=$('top').clientWidth, t=blinkTimes(B); if(B.se) SFX.play(asset(B.se), sfxGain(B.se));
  xformAnims.push(el.animate([{opacity:0},{opacity:0}],{duration:t.out,fill:'forwards'}));
  const life=t.out+80, cut=(off,h)=>`repeating-linear-gradient(0deg,transparent 0 ${off}px,#000 ${off}px ${off+h}px,transparent ${off+h}px 12px)`;
  for(const [dir,off,dx] of [[-1,0,.022],[1,6,.022]]){ const g=el.cloneNode(); g.removeAttribute('id'); g.style.maskImage=g.style.webkitMaskImage=cut(off,6); el.after(g); const X=k=>`translateX(${(dir*W*dx*k).toFixed(1)}px)`;
    const a=g.animate([{transform:X(0),opacity:.95,filter:'brightness(1.25)'},{transform:X(1),opacity:.75,filter:'brightness(1.1)',offset:.22},{transform:X(.3),opacity:.2,filter:'brightness(1.3)',offset:.42},{transform:X(1.8),opacity:.55,filter:'brightness(1)',offset:.6},{transform:X(2.6)+' scaleX(.96)',opacity:0,filter:'brightness(1.4)'}],{duration:life,easing:'steps(7,end)',fill:'both'});
    a.onfinish=()=>g.remove(); setTimeout(()=>g.remove(), life+200); } }
/* ══ 點錯＝米夏注視（12-18 夢魘米夏，卡上 `missStare:'<CI 鍵>'`）══ 同劇情 fx:'stare'（安雅感應到米夏那一拍）：半透明臉由小放大一閃＋心跳一聲。罩演出窗；還沒到峰值又點錯就不重來。
   ⚠ 時間只有 STARE_MS 一個數字（鐵律 7）：CSS 讀 `--stare-ms`、峰值固定在 `mishaStare` 的 8% 那一格（改 8% 要改 STARE_PEAK）；
     心跳檔第一下在 STARE_BEAT，從 (BEAT−PEAK) 起播讓它落在峰值上；心跳收尾、拆元素都由 STARE_MS 推。
   12-18 A.L.：「改成放大，不要縮；發動跟持續時間都快一點」—— 1.8s／峰 450ms → 1.1s／峰 275ms；
   再改「快一點 大一點 像心跳一拍的感覺」—— 0.7s；
   再改「注視是展現壓迫感…只要張不要縮 張的同時淡出 並周圍給一圈速度模糊」—— 一出現就最亮（峰 8%≈56ms），之後一路放大、一路淡出；
   外圈疊 STARE_ZB 層越放越大的分身、中間挖空（CSS .zb 的徑向遮罩）＝一圈放射狀速度模糊；
   再改「外圈模糊是速度模糊 所以周圍要有一些不規則波動」—— 每層再乘一張每次重擲的不規則放射條紋（stareSpokes，conic 遮罩），
   各層條紋錯開、中心點微偏 ⇒ 外圈是長短濃淡不一的放射拖影，不是一圈均勻的糊。 */
const STARE_MS=840,   // 12-18 A.L.「威壓跑慢一點點 20%」：700→840
      STARE_PEAK=STARE_MS*0.08, STARE_ZB=8, STARE_BEAT=450;
let stareEl=null, stareAt=0;
function stareSpokes(){ let a=Math.random()*360, out=[]; const end=a+360;   // 一圈不規則條紋：每段 3~13°、濃淡亂數，首尾同色接得起來
  const a0=(0.15+Math.random()*0.85).toFixed(2); out.push(`rgba(0,0,0,${a0}) ${a.toFixed(1)}deg`);
  while((a+=3+Math.random()*10) < end-3) out.push(`rgba(0,0,0,${(Math.random()<0.35 ? Math.random()*0.15 : 0.35+Math.random()*0.65).toFixed(2)}) ${a.toFixed(1)}deg`);
  out.push(`rgba(0,0,0,${a0}) ${end.toFixed(1)}deg`); return `conic-gradient(from 0deg at 50% 42%, ${out.join(',')})`; }
export function missStare(){ const key=(curCard()||{}).missStare, src=key && asset(key), top=$('top'); if(!src || !top) return false;
  const now=performance.now(); if(stareEl && now-stareAt<STARE_PEAK) return true; if(stareEl) stareEl.remove(); stareAt=now;
  const d=document.createElement('div'); d.className='fx-misha-stare'; d.style.setProperty('--stare-ms', STARE_MS+'ms'); d.innerHTML=Array.from({length:STARE_ZB},(_,k)=>`<img class="zb" alt="" style="--k:${k+1};transform-origin:${(50+(Math.random()-0.5)*6).toFixed(1)}% ${(42+(Math.random()-0.5)*6).toFixed(1)}%">`).join('')+`<img class="face" alt="">`; for(const i of d.children){ i.src=src; if(i.classList.contains('zb')) i.style.setProperty('--spokes', stareSpokes()); } top.appendChild(d); stareEl=d;
  const p='resources/audio/se/se_flight_heartbeat.m4a', cue=SFX.playCue ? SFX.playCue(p, sfxGain(p), null, Math.max(0,(STARE_BEAT-STARE_PEAK)/1000)) : null; if(cue && cue.stop) setTimeout(()=>cue.stop(120), Math.round(STARE_MS*0.64));
  setTimeout(()=>{ d.remove(); if(stareEl===d) stareEl=null; }, STARE_MS+50); return true; }
/* ══ 升斬全白（12-17 A.L. 夢魘米夏：「刃光由下往上掃過整個畫面 畫面全白」「刃光應該是銳三角 從演出窗下方往上掃」）══
   動作片的 fx `{ frame, type:'riseSlash', ms, hold, fade, from:[u,u2] }`：從演出窗（#top）下緣刺出一道銳三角刃光，尖端衝到上緣外（from＝底／頂的橫向位置比例），
   最後三成時間往兩側張開把演出窗填白，停 hold 再淡出 fade。「a的刃光跟全屏效果都限演出窗內」⇒ 整層掛在 #top 裡、被它裁掉，數字盤不蓋。片尾回待機就藏在全白底下。自己拆，不看片子有沒有被打斷。
   `line:[x0,y0,x1,y1]`＝改成從 (x0,y0) 劈到 (x1,y1)（演出窗比例，可以出窗外；兩旁細刺往垂直方向錯開）；`tint:{halo,thorn,core,fill}`＝改色（12-30 A.L. 單翼米夏「用劍光改色」）。兩格都沒寫＝原本的金白。 */
let riseEl=null;
/* 槍棺掃過（12-27 A.L.「出一個槍棺掃過畫面的素材 快速模糊不用細節 用程式接上 進入角度同鐵鍊」）：
   `img`＝橫向、頭朝右的模糊槍棺圖；`deg`＝行進方向（畫面角度，負＝往右上）；`size`＝棺長／敵窗寬；`ms`＝掃過整個敵窗的時間。
   從敵窗外左下沿 deg 直線穿到右上窗外，不另放受擊特效（打到那一下由片子的 shake 負責）。 */
/* 程式鐵鍊（12-27 A.L.「鍊條被裁了 改成用程式 斜跨全景」）：片子裡的鍊條在生成框邊緣被切掉，改由程式沿同一條線畫、一路畫出敵窗。
   每一格寫一筆 { frame, type:'chainLines', lines:[[u1,v1,u2,v2,w,full]] }（座標＝這一格畫面上的比例，w＝鍊寬／畫面寬）：
   full＝1 兩端都延伸到敵窗外（前景那條，蓋住片子裡被切的那段）；0＝從 (u1,v1) 經 (u2,v2) 往外延伸的射線（被框切掉的那一頭）。
   同一張畫布跨格沿用，下一筆來就換線；`speed`＝捲動速度（畫面寬／秒，沿 u1→u2 方向）。片子播完（或換片）就收。 */
let chainCv=null;
function chainLines(f, el){ const top=$('top'); if(!top || !el || !f.img) return; const im=fxImg(f.img);
  let cv=chainCv; if(!cv || !cv.isConnected){ cv=document.createElement('canvas'); cv.className='fx-chainlines';
    Object.assign(cv.style,{ position:'absolute', left:'0', top:'0', width:'100%', height:'100%', pointerEvents:'none', zIndex:29 }); top.appendChild(cv); chainCv=cv; cv._t0=performance.now();
    const tick=()=>{ if(chainCv!==cv) return; if(performance.now()>cv._end || state.over || !el.isConnected){ cv.remove(); if(chainCv===cv) chainCv=null; return; } drawChains(cv); requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
  /* 分頁在背景時 rAF 不跑 ⇒ 另用計時器保證收掉 */
  cv._end=performance.now()+(f.ms||1500); clearTimeout(cv._kill); cv._kill=setTimeout(()=>{ cv.remove(); if(chainCv===cv) chainCv=null; }, (f.ms||1500)+50); cv._f=f; cv._im=im; cv._el=el; drawChains(cv); }
function drawChains(cv){ const top=$('top'), f=cv._f, im=cv._im, el=cv._el; if(!top || !f || !im.naturalWidth) return;
  const dpr=Math.min(2, window.devicePixelRatio||1), W=top.clientWidth, H=top.clientHeight; if(cv.width!==Math.round(W*dpr)){ cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); }
  const x=cv.getContext('2d'); x.setTransform(dpr,0,0,dpr,0,0); x.clearRect(0,0,W,H);
  const hr=top.getBoundingClientRect(), r=el.getBoundingClientRect(), P=(u,v)=>[r.left-hr.left+u*r.width, r.top-hr.top+v*r.height];
  const fill=f.fill||0.6, sp=(f.speed!=null?f.speed:5)*r.width, t=(performance.now()-cv._t0)/1000, far=Math.hypot(W,H)*1.2;
  for(const L of f.lines||[]){ const [a,b]=[P(L[0],L[1]), P(L[2],L[3])], dx=b[0]-a[0], dy=b[1]-a[1], n=Math.hypot(dx,dy)||1, ux=dx/n, uy=dy/n;
    const wpx=L[4]*r.width, th=wpx/fill, tw=th*im.naturalWidth/im.naturalHeight;
    const s0=L[5] ? -far : 0, s1=L[5] ? far : far;   // 沿線從 a 起算的距離區間
    x.save(); x.translate(a[0],a[1]); x.rotate(Math.atan2(uy,ux));
    if(!L[5]){ x.beginPath(); x.rect(0,-th,far,th*2); x.clip(); }   // 射線：只畫 a 往外那一側
    const off=((t*sp)%tw+tw)%tw; for(let s=Math.floor((s0-off)/tw)*tw+off; s<s1; s+=tw) x.drawImage(im, s, -th/2, tw+1, th);
    x.restore(); } }
function coffinSweep(f){ const top=$('top'); if(!top || !f.img) return; const im=fxImg(f.img);
  const W=top.clientWidth, H=top.clientHeight, a=(f.deg!=null?f.deg:-31)*Math.PI/180, L=W*(f.size||1.7), asp=(im.naturalWidth&&im.naturalHeight)?im.naturalHeight/im.naturalWidth:0.563, Hh=L*asp;
  const ux=Math.cos(a), uy=Math.sin(a), cx=W/2, cy=H*(f.y!=null?f.y:0.55), reach=(Math.hypot(W,H)+L)/2+20;
  const el=document.createElement('img'); el.src=im.src; el.className='fx-coffinsweep'; el.alt='';
  Object.assign(el.style,{ position:'absolute', left:(cx-L/2)+'px', top:(cy-Hh/2)+'px', width:L+'px', height:Hh+'px', pointerEvents:'none', zIndex:30, willChange:'transform' });
  top.appendChild(el);
  const tf=k=>`translate(${(ux*reach*k).toFixed(1)}px,${(uy*reach*k).toFixed(1)}px) rotate(${(a*180/Math.PI).toFixed(2)}deg)`;
  const an=el.animate([{transform:tf(-1)},{transform:tf(1)}],{duration:f.ms||200,easing:'linear',fill:'forwards'});
  an.onfinish=()=>el.remove(); setTimeout(()=>el.remove(), (f.ms||200)+400); }
function riseSlash(f){ const top=$('top'); if(!top) return; if(riseEl) riseEl.remove();
  const ms=f.ms||210, hold=f.hold!=null?f.hold:150, fade=f.fade||450, R=0.75, W=top.clientWidth*R, H=top.clientHeight*R, side=f.dir==='right';   // side＝由左往右（12-18 A.L.「橫向刃光跟A同模式」）：同一套三角／張開／全白，軸轉成橫的
  const cv=document.createElement('canvas'); cv.className='fx-riseslash'; cv.width=Math.round(W); cv.height=Math.round(H); top.appendChild(cv); riseEl=cv;
  const x=cv.getContext('2d'), L=0, T=0, B=H, u=f.from||[0.30,0.66], ln=f.line, C=Object.assign({ halo:'255,206,112', thorn:'rgba(255,240,205,.9)', core:'#fff', fill:'#fff' }, f.tint);
  const tri=(bx,by,ax,ay,hw)=>{ const dx=ax-bx, dy=ay-by, n=Math.hypot(dx,dy)||1, px=-dy/n*hw, py=dx/n*hw; x.beginPath(); x.moveTo(ax,ay); x.lineTo(bx+px,by+py); x.lineTo(bx-px,by-py); x.closePath(); };
  const t0=performance.now();
  const tick=()=>{ if(riseEl!==cv) return; const t=performance.now()-t0;
    if(t<ms){ const p=t/ms, rise=1-Math.pow(1-Math.min(1,p/0.62),2.4), open=Math.max(0,(p-0.66)/0.34), hw=W*(0.030+0.055*rise+1.5*open*open);
      const bx=ln?W*ln[0]:side?-W*0.12:L+W*u[0], by=ln?H*ln[1]:side?H*u[0]:B+H*0.12, ex=ln?W*ln[2]:side?W*1.55:L+W*u[1], ey=ln?H*ln[3]:side?H*u[1]:T-H*0.55, ax=bx+(ex-bx)*rise, ay=by+(ey-by)*rise;   // 尖端衝出上緣
      x.clearRect(0,0,cv.width,cv.height); x.save(); x.beginPath(); x.rect(L,T,W,H); x.clip();
      for(const [k,a] of [[2.6,0.16],[1.9,0.28],[1.45,0.5]]){ tri(bx,by,ax,ay,hw*k); x.fillStyle=`rgba(${C.halo},${a})`; x.fill(); }   // 金暈
      for(const [d,l,w] of [[-0.13,0.72,0.28],[0.11,0.84,0.34],[0.20,0.55,0.18]]){ if(ln){ const n=Math.hypot(ex-bx,ey-by)||1, nx=-(ey-by)/n*W*d, ny=(ex-bx)/n*W*d; tri(bx+nx,by+ny,bx+nx*0.5+(ax-bx)*l,by+ny*0.5+(ay-by)*l,hw*w); } else if(side) tri(bx,by+H*d,bx+(ax-bx)*l,by+H*d*0.5+(ay-by)*l,hw*w); else tri(bx+W*d,by,bx+W*d*0.5+(ax-bx)*l,by+(ay-by)*l,hw*w); x.fillStyle=C.thorn; x.fill(); }   // 兩旁的細刺
      tri(bx,by,ax,ay,hw); x.fillStyle=C.core; x.fill(); x.restore();
      requestAnimationFrame(tick); return; }
    x.globalAlpha=1; x.fillStyle=C.fill; x.fillRect(0,0,cv.width,cv.height);
    const a=cv.animate([{opacity:1},{opacity:1,offset:hold/(hold+fade)},{opacity:0}],{duration:hold+fade,easing:'linear',fill:'forwards'}); a.onfinish=()=>{ cv.remove(); if(riseEl===cv) riseEl=null; }; };
  tick(); }
let bgNegT=0;
function bgNegOff(){ clearInterval(bgNegT); bgNegT=0; const top=$('top'), d=$('enBgNeg'); if(top) top.classList.remove('bg-neg');
  if(d){ d.id=''; d.style.opacity='0'; setTimeout(()=>d.remove(), 280); } }
function bgNegative(ms){ const top=$('top'); if(!top) return; bgNegOff();
  const d=document.createElement('div'); d.id='enBgNeg'; d.className='en-bgneg'; top.style.isolation='isolate'; top.prepend(d); void d.offsetWidth; d.style.opacity='1'; top.classList.add('bg-neg');
  const end=performance.now()+(ms||1000); bgNegT=setInterval(()=>{ if(!clipT || performance.now()>=end) bgNegOff(); }, 16); }
/* ══ 戰鬥的動態背景（ver -2729，Ray：「戰鬥時要用動態背景」）══
   背景名（例 canyon_bones_day）查 `BG_ANIM`（城鎮舞台用的同一張表），有就在 #top 最底層放一支靜音循環影片，
   靜態圖照舊墊在底下（影片沒載到也不會黑）。換怪換背景就換片、結束戰鬥（combat.stopAll）就收掉，不在背景偷跑（鐵律 10）。 */
let battleVid=null, battleVidName='';
export function resumeBattleBgVideo(){ setBattleBgVideo(battleVidName); }   // startGame 的 stopAll 在換敵之後 ⇒ 開打時再接回來
/* 戰鬥結束的那一刻只「凍住」不收（12-06 Ray「修正擊倒後背景變黑幕的問題」）：-3144 起會動的戰鬥背景底下不墊靜態圖，
   stopAll 當場把影片拆掉 ⇒ 淨化／閉棺那幾秒上半整片黑。改成停在當下那一格（暫停影片、停畫布的 rAF，不吃 CPU），
   真的收掉留給 combat.killBattleFrame／goHome（戰鬥層清空的那一支）與下一場換背景。 */
export function freezeBattleBgVideo(){
  if(battleFx){ cancelAnimationFrame(battleFx.raf); battleFx.frozen=true; if(battleFx.v) try{ battleFx.v.pause(); }catch(_){} }
  if(battleVid){ try{ battleVid.pause(); }catch(_){} }
}
export function stopBattleBgVideo(){ stopBattleBgFx(); if(battleVid){ try{ battleVid.pause(); battleVid.removeAttribute('src'); battleVid.load(); battleVid.remove(); }catch(_){} battleVid=null; } }
/* ══ 戰鬥背景的程式層（ver -2826，索菈娜湖上甲板：Ray「走動水摳雲規則」）══
   背景名查 `BG_FX`（城鎮舞台用的同一張表、同一支 `bgfx.drawFx`，鐵律 8）：有就在 #top 最底層放一張 canvas，
   底圖＝那張靜態背景，照 #top 的 center/cover 貼；每秒最多 30 格（同 story 的 BG_FX_FRAME_MS），分頁藏起來就不畫。
   收場跟影片同一支 stopBattleBgVideo（combat.stopAll）—— 戰鬥結束不在背景偷跑（鐵律 10）。 */
let battleFx=null;
function stopBattleBgFx(){ const o=battleFx; battleFx=null; if(!o) return; cancelAnimationFrame(o.raf); try{ o.cv.remove(); }catch(_){}
  if(o.v){ try{ o.v.pause(); o.v.removeAttribute('src'); o.v.load(); o.v.remove(); }catch(_){} } }
function startBattleBgFx(stem, url){
  const spec=bgFxOf(stem, prog.hasFlag); const top=$('top');
  if(!spec || !top){ stopBattleBgFx(); return false; }
  if(battleFx && battleFx.url===url && battleFx.cv.isConnected){ const o=battleFx;   // 凍住的（freezeBattleBgVideo）接回來
    if(o.frozen){ o.frozen=false; if(o.v){ const p=o.v.play(); if(p && p.catch) p.catch(()=>{}); } if(o.loop) o.raf=requestAnimationFrame(o.loop); }
    return true; }
  stopBattleBgFx();
  const cv=document.createElement('canvas'); cv.className='battle-bgfx';
  cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;opacity:0;transition:opacity .3s';
  top.style.isolation='isolate'; top.prepend(cv);
  const img=new Image(); img.decoding='async'; img.src=url;
  const o={ cv, ctx:cv.getContext('2d'), img, url, fx:prepFx(spec), raf:0, last:0, t0:performance.now() }; battleFx=o;
  /* 底圖可以是影片（spec.video，ver -2832 索菈娜帆微動）：有畫面就用影片的這一格當來源（live），還沒載到先用靜態圖。 */
  if(spec.video){ const v=document.createElement('video'); o.v=v;
    v.muted=true; v.defaultMuted=true; v.playsInline=true; v.loop=true; v.preload='auto';
    v.setAttribute('muted',''); v.setAttribute('playsinline',''); v.setAttribute('webkit-playsinline','');
    v.style.cssText='position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1;';
    document.body.appendChild(v);
    v.onloadeddata=()=>{ if(battleFx!==o) return; const p=v.play(); if(p && p.catch) p.catch(()=>{}); };
    v.onplaying=()=>{ if(battleFx===o) o.playing=true; };   // 真的開播才拿影片當底（12-02，iOS 沒播過的影片畫出來是黑的）
    v.onerror=()=>{ if(battleFx!==o) return; try{ v.remove(); }catch(_){} o.v=null; };
    v.src=spec.video+assetVer(spec.video); }
  const loop=now=>{
    if(battleFx!==o || !cv.isConnected) return;
    o.raf=requestAnimationFrame(loop);
    if(document.hidden || now-o.last<33) return; o.last=now;
    if(o.fx.failed){ stopBattleBgFx(); return; }
    if(!o.fx.ready) return;
    const vd=o.v && o.playing && o.v.videoWidth && o.v.readyState>=2 ? o.v : null;
    if(!vd && (!img.complete || !img.naturalWidth)) return;
    const sw=vd ? vd.videoWidth : img.naturalWidth, sh=vd ? vd.videoHeight : img.naturalHeight, src=drawFx(o.fx, vd||img, sw, sh, (now-o.t0)/1000, !!vd);
    const W=top.clientWidth, H=top.clientHeight; if(!W||!H) return;
    const dpr=Math.min(2, window.devicePixelRatio||1), cw=Math.round(W*dpr), ch=Math.round(H*dpr);
    if(cv.width!==cw || cv.height!==ch){ cv.width=cw; cv.height=ch; }
    const k=Math.max(cw/sw, ch/sh), dw=sw*k, dh=sh*k;
    o.ctx.drawImage(src, (cw-dw)/2, (ch-dh)/2, dw, dh);
    cv.style.opacity='1';
  };
  o.loop=loop; o.raf=requestAnimationFrame(loop);
  return true;
}
/* ══ 平台上升＝後方樹蔓往下捲（12-14 A.L.：「這一戰的背景是平台不斷往上升 所以後方要有樹蔓不斷下降 要分層捲軸」）══
   卡上 `riseVines:{ horizon, layers:[{ src, sec, x, w, bright, op }] }`：
   · horizon＝平台邊緣在背景圖的高度比例（樹蔓只畫在它以上的黑幕裡，地板擋在前面）
   · 每一層一張可上下無縫接的直條（resources/enemy/lift_vines/），x／w＝在背景圖上的左緣與寬（比例），sec＝往下捲一整張要幾秒（近的快）
   ⚠ 對位照 #top 的背景（center/cover）換算，跟背景同一把尺；視窗大小一變就重排。
   ⚠ 樹蔓原本只准在 10 號房的空戰背景出現 —— 這一戰是 A.L. 12-14 親口指定的例外。 */
let riseVinesEn=null;
function layoutRiseVines(){
  const topEl=$('top'), box=$('enRiseVines'), RV=riseVinesEn&&riseVinesEn.riseVines;
  if(!topEl||!box||!RV) return;
  const W=topEl.clientWidth, H=topEl.clientHeight, BW=1536, BH=1024;
  const k=Math.max(W/BW, H/BH), bx=(W-BW*k)/2, by=(H-BH*k)/2;
  box.style.height=Math.max(0, by+(RV.horizon||0.704)*BH*k)+'px';
  [...box.children].forEach((el,i)=>{
    const L=RV.layers[i]; if(!L) return;
    const w=(L.w||1)*BW*k, tile=w*(L.ar||0.5234);
    el.style.left=(bx+(L.x||0)*BW*k)+'px'; el.style.width=w+'px';
    el.style.backgroundSize=w+'px '+tile+'px';
    if(el._anim) el._anim.cancel();
    el._anim=el.animate([{backgroundPositionY:'0px'},{backgroundPositionY:tile+'px'}],{duration:(L.sec||8)*1000, iterations:Infinity, easing:'linear'});
  });
}
function setRiseVines(en){
  const topEl=$('top'); if(!topEl) return;
  let box=$('enRiseVines');
  if(!en || !en.riseVines){ if(box){ [...box.children].forEach(c=>c._anim&&c._anim.cancel()); box.remove(); } riseVinesEn=null; return; }
  riseVinesEn=en;
  if(box) box.remove();
  box=document.createElement('div'); box.id='enRiseVines';
  box.style.cssText='position:absolute;left:0;right:0;top:0;overflow:hidden;pointer-events:none;';
  for(const L of en.riseVines.layers){
    const d=document.createElement('div');
    d.style.cssText='position:absolute;top:0;bottom:0;background-repeat:repeat-y;background-position-x:0;';
    d.style.backgroundImage='url("'+L.src+'")';
    d.style.filter='brightness('+(L.bright==null?1:L.bright)+')'; d.style.opacity=(L.op==null?1:L.op);
    box.appendChild(d);
  }
  topEl.insertBefore(box, topEl.firstChild);
  layoutRiseVines();
  if(!setRiseVines._rs){ setRiseVines._rs=1; addEventListener('resize', ()=>{ if(riseVinesEn) layoutRiseVines(); }); }
}

/* ══ 整格的出場片（12-14 A.L. 樹寄生龍二番戰：從平台下方攀上 → 對鏡頭吼 → 歸位）══
   卡上 `entryFilm:{ dir, hold:{frame,n}, shake }`：片子是**整個敵窗**的畫面（龍＋平台地板；平台後方透明，底下的樹蔓照樣看得到，12-15），蓋在敵窗最上層播，播完淡掉露出真的背景與立繪。
   · hold＝第 frame 格停 n 格（A.L.：「188 loop 20 次」＝輸出的第 33 格）；寫 ms 不寫 n＝停格照片子自己的 holds、只從那一格起震 ms 毫秒，那一段敵窗劇烈震動（shake＝振幅，敵窗寬的比例）
   · 播放期間押住敵人的主動攻擊（enemyAtkSuppressUntil，defense 排程會讓）
   · 一隻怪只播一次（enemySeq）。 */
let entryFilmSeq=-1;
function playEntryFilm(en){
  const old=$('enEntryFilm'); if(old) old.remove(); { const g=$('enGouge'); if(g) g.remove(); } if($('top')) $('top').classList.remove('entry-wait');
  const EF=en && en.entryFilm, topEl=$('top'); if(!EF || !topEl) return; if(entryFilmSeq===enemySeq){ preloadActionClips(en); return; }
  entryFilmSeq=enemySeq;
  /* 動作片等出場片播完才載（12-18 效能副理，樹寄生龍：出場片 113 MB＋待機 46＋A/D/M/倒地 122 同時常駐 ⇒ 開場峰值約 280 MB）。
     播完那一刻才 preloadActionClips；敵人主動攻擊押到動作片都到了（最多再 3 秒）。片子出錯／被換掉也照樣補載。 */
  let late=false; const lateLoad=()=>{ if(late) return; late=true; const was=state.enemyAtkSuppressUntil||0; preloadActionClips(en);
    state.enemyAtkSuppressUntil=Math.max(was, Date.now()+3000); Promise.all(actionClipDirs(en).map(loadClip)).then(()=>{ if(state.enemyAtkSuppressUntil>Math.max(was, Date.now())) state.enemyAtkSuppressUntil=Math.max(was, Date.now()); }); };
  topEl.classList.add('entry-wait');   // 一進場就藏（不等 anim.json 回來，免得龍先閃一下）
  fetch(EF.dir+'anim.json', { cache:'no-cache' }).then(r=>r.json()).then(j=>{
    const N=j.frames|0, fps=j.fps||24, holds=(j.holds||[]).slice(); if(!N) return;
    if(EF.hold && EF.hold.n && EF.hold.frame<N) holds[EF.hold.frame]=EF.hold.n;
    const seq=[]; for(let i=0;i<N;i++) for(let k=0;k<Math.max(1,holds[i]||1);k++) seq.push(i);
    const qv=j.res ? '?r='+j.res+(j.rects ? 'c' : '') : '';   // 瘦過／裁過的片同名覆蓋：網址換新（同 loadFrames）
    const fr=Array.from({length:N},(_,i)=>{ const f=new Image(); f.src=EF.dir+'frame_'+String(i).padStart(2,'0')+'.webp'+qv; return f; });
    const el=document.createElement('img'); el.id='enEntryFilm'; el.alt='';
    el.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 50%;pointer-events:none;';
    let padOK=false;   // 裁邊的格只有「照背景鋪」這一條路放得回去（元素框＝整張原圖的框）
    { const fb=en.fit && en.fit.bg, cv=j.canvas||j.px; if(fb && cv){ padOK=!!(j.rects && j.px); const place=()=>{ const W=topEl.clientWidth, H=topEl.clientHeight, k=fb[1]*Math.max(W/fb[0], H/fb[1])/cv[1], w=cv[0]*k, h=cv[1]*k;   // 片子從背景切出來：跟背景同一套 cover（同 canvasBoxInTop 的 fit.bg，12-18 手機寬度錯位）
        el.style.inset='auto'; el.style.left=((W-w)/2)+'px'; el.style.top=((H-h)/2)+'px'; el.style.width=w+'px'; el.style.height=h+'px'; el.style.objectFit='fill'; }; place(); el._place=place; } }
    const T=seq.length*1000/fps; state.enemyAtkSuppressUntil=Math.max(state.enemyAtkSuppressUntil||0, Date.now()+T+600);
    /* 背景先出（12-14 A.L.）：龍先藏起來，背景（含往下捲的樹蔓）亮著 bgFirst 毫秒，片子才開始 */
    const hideLive=on=>{ topEl.classList.toggle('entry-wait', on); if(!on && idleT && !clipT) runIdle(); };   // 掛 class 不逐個改：待機層是後來才生出來的；放出來那一刻待機從第 0 格起（＝出場片的最後姿勢）
    hideLive(true);
    /* ⚠ bgFirst 從**門全開**起算（12-15 A.L.「先出背景再出怪」）：開戰那一拍門還蓋著、開門要 1.2 秒，從開戰起算的話門開完龍已經在爬了 */
    Promise.all([...fr.map(f=>f.decode ? f.decode().catch(()=>{}) : 0), new Promise(r=>afterGateOpen(()=>setTimeout(r, EF.bgFirst!=null?EF.bgFirst:900)))]).then(()=>{
      if(entryFilmSeq!==enemySeq){ hideLive(false); lateLoad(); return; }
      const vg=$('topVignette'); if(vg) topEl.insertBefore(el, vg); else topEl.appendChild(el);
      state.enemyAtkSuppressUntil=Math.max(state.enemyAtkSuppressUntil||0, Date.now()+T+600);
      let p=0, shook=false, landN=0; const jolts=(EF.jolts||[]).slice(), t0=performance.now();
      const step=()=>{ if(!el.isConnected) return;
        const q=Math.floor((performance.now()-t0)*fps/1000);
        if(q>=seq.length){ hideLive(false); el.animate([{opacity:1},{opacity:0}],{duration:260}).onfinish=()=>{ el.remove(); fr.length=0; lateLoad(); }; return; }   // 片格的參照放掉再載動作片
        if(q!==p || !el.src){ p=q; el.src=fr[seq[q]].src; if(padOK) framePad(el, j, seq[q], { width:el.offsetWidth, height:el.offsetHeight }); }   // 逐格裁邊（12-18 效能，tools/perf/crop_only.py）
        /* 爪子攀上平台的那幾格各震一下（`jolts:[格…]`，12-15 A.L.「每一隻爪攀上時都要震動」）：一記重的、快速收掉 */
        while(jolts.length && seq[q]>=jolts[0]){ jolts.shift(); const LF=EF.landFx; if(LF){ clipFx({ type:'groundDust', ...LF.dust, at:LF.at[landN++] }); if(LF.se) SFX.play(asset(LF.se), sfxGain(LF.se)); }   // 落爪：煙塵＋重擊聲（12-15 A.L.「爪攀上給煙塵給音效」）
          const J=topEl.clientWidth*0.045, kf=[{ translate:'0 0' }];
          for(let k=0;k<10;k++){ const d=1-k/10; kf.push({ translate:`${((k%2?1:-1)*J*0.5*d*Math.random()).toFixed(1)}px ${((k%2?-1:1)*J*d).toFixed(1)}px` }); } kf.push({ translate:'0 0' });
          topEl.animate(kf,{ duration:380, easing:'linear' }); }
        if(EF.hold && seq[q]===EF.hold.frame && !shook){ shook=true;   // 大吼（12-15）：吼聲＋劇烈震＋（hold.wipe）盤面震掉換新盤 —— 走 roarWipe（12-18 抽成 Boss 大招共用那一支）
          roarWipe({ se:EF.hold.se, wipe:!!EF.hold.wipe, ms:EF.hold.ms||(EF.hold.n||1)*1000/fps, shake:EF.shake||0.05 }); }
        requestAnimationFrame(step); };
      el.src=fr[seq[0]].src; if(padOK) framePad(el, j, seq[0], { width:el.offsetWidth, height:el.offsetHeight }); el.animate([{opacity:0},{opacity:1}],{duration:200}); requestAnimationFrame(step);
      if(EF.reload && api.goNextBoard) api.goNextBoard(); });   // reload：片子一開播先跑一次 RELOADING（goNextBoard 同一支，秒數照正常的轉場；12-18 A.L.）
  }).catch(()=>{ topEl.classList.remove('entry-wait'); lateLoad(); });
}
function setBattleBgVideo(nm){
  battleVidName=nm||'';
  const stem=String(nm||'').split('?')[0].replace(/^.*\//,'').replace(/\.\w+$/,'').toLowerCase(), src=stem && BG_ANIM[stem];
  if(!src){ stopBattleBgVideo(); if(stem && bgFxOf(stem, prog.hasFlag)) startBattleBgFx(stem, story.bgUrl(nm)); return; }
  const top=$('top'); if(!top) return;
  if(battleVid && battleVid.dataset.src===src && battleVid.isConnected){ if(battleVid.paused){ const p=battleVid.play(); if(p && p.catch) p.catch(()=>{}); } return; }   // 凍住的接回來
  stopBattleBgVideo();
  const v=document.createElement('video'); battleVid=v; v.dataset.src=src;
  v.muted=true; v.defaultMuted=true; v.playsInline=true; v.loop=true; v.preload='auto';
  v.setAttribute('muted',''); v.setAttribute('playsinline',''); v.setAttribute('webkit-playsinline','');
  v.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;z-index:-1;pointer-events:none;opacity:0;transition:opacity .3s';
  top.style.isolation='isolate';   // 讓 z-index:-1 的影片落在 #top 的底圖之上、所有內容之下
  top.prepend(v);
  /* ⚠ 真的開播（`playing`）才淡入、才算成功（12-02）：iOS 沒播過的影片 loadeddata 照樣來、畫面卻是黑的。 */
  v.onloadeddata=()=>{ if(battleVid!==v) return; const p=v.play(); if(p && p.catch) p.catch(()=>{}); };
  v.onplaying=()=>{ if(battleVid!==v) return; v.style.opacity='1'; v.dataset.ok='1'; };
  /* 播不起來的退路（11-29，同 story 的 vidFail）：-3144 起會動的戰鬥背景不墊靜態圖 —— 影片出不來（iPhone 低耗電擋自動播放、載不到）
     就把靜態背景掛回 #top（只在失敗時；正常能播照舊不墊）。 */
  const fail=()=>{ if(battleVid!==v) return; stopBattleBgVideo(); const t=$('top'); if(t && nm) t.style.backgroundImage='url("'+story.bgUrl(nm)+'")';
    console.warn('[battle-bg] 背景影片播不起來，改掛靜態背景：'+nm); };
  v.onerror=fail;
  const failCheck=()=>{ if(battleVid!==v || v.dataset.ok) return; if(document.hidden){ setTimeout(failCheck, 4000); return; } fail(); };
  setTimeout(failCheck, 4000);
  v.src=src;
}
function windupSe(key, ms, alive, fit){ if(!key) return; const go=()=>{ if(!alive || alive()){ if(fit) SFX.playFit(asset(key), sfxGain(key), fit); else SFX.play(asset(key), sfxGain(key)); } };   // fit＝保持音高的時間伸縮 {from,to,dur}（`windupFit`，ver -2692）
 if(ms>0) setTimeout(go, ms); else go(); }   // ms＝起手後幾毫秒才放（`windupMs`，ver -2659）；alive＝那時這一擊還在演嗎
/* ══ 噴火（ENEMY_ATK／ENEMY_DELAY 的 `flame:{from,to,at:[u,v],tone?}`，ver -2683，Ray：「換成從尾部噴射火燄的特效」）══
   from～to 格之間，從片子上 (u,v)（那一格畫面的比例座標，肋籠獸＝長頸末端的嘴）往鏡頭噴：
   一團團火焰由噴口冒出、邊長大邊往畫面下方（玩家這一側）撲過來、淡掉。掛在 #fxTop 的上層，每一團自己收。 */
function spawnFlame(srcEl, spec, fps, alive){
  const host=$('top'); if(!host || !srcEl) return;
  const n0=(spec.to-spec.from)*1000/fps, step=45, t0=performance.now();
  const emit=()=>{
    if(alive && !alive()) return; if(performance.now()-t0>n0) return;
    const hr=host.getBoundingClientRect(), r=srcEl.getBoundingClientRect(); if(!r.width){ setTimeout(emit, step); return; }
    const x=r.left-hr.left + spec.at[0]*r.width, y=r.top-hr.top + spec.at[1]*r.height;
    /* ver -2684（Ray：「橘紅白煙霧 要像火燄 掃過之處還有黑煙冒起」）：
       火＝一團團不規則的煙霧狀火舌（白熱／橘／紅三種色，拉長、旋轉、邊走邊翻滾），
       每一團燒完的地方冒一縷黑煙，往上飄、慢慢散。 */
    for(let k=0;k<3;k++){
      const b=document.createElement('i'); b.className='fx-flame '+(spec.tone==='purple'?'p':'f')+((Math.random()*3)|0);   // tone:'purple'＝紫黑火（熊骸黑炎，ver -2959）
      const sz=46+Math.random()*40; b.style.cssText=`left:${x-sz/2}px;top:${y-sz/2}px;width:${sz}px;height:${sz*(0.7+Math.random()*0.6)}px;`;
      host.appendChild(b);
      const tx=(Math.random()*2-1)*hr.width*0.32, ty=hr.height*(0.28+Math.random()*0.40), life=520+Math.random()*300;
      const r0=(Math.random()*360)|0, r1=r0+(Math.random()*160-80);
      const a=b.animate([{ transform:`translate(0,0) rotate(${r0}deg) scale(.35,.3)`, opacity:1 },
                         { transform:`translate(${tx*0.5}px,${ty*0.45}px) rotate(${(r0+r1)/2}deg) scale(2.4,1.7)`, opacity:.95, offset:.35 },
                         { transform:`translate(${tx}px,${ty}px) rotate(${r1}deg) scale(4.4,3.4)`, opacity:0 }], { duration:life, easing:'cubic-bezier(.3,.6,.5,1)' });
      a.onfinish=()=>b.remove(); setTimeout(()=>b.remove(), life+200);
      if(Math.random()<0.55) setTimeout(()=>{ smoke.burnSmoke(host, x+tx*0.85, y+ty*0.85); }, life*0.6);   // 燒過的地方冒黑煙（畫布，12-18）
    }
    setTimeout(emit, step);
  };
  emit();
}
function strikeFx(key){ spawnFxNamed(key, Object.assign({}, HITFX[key]||{})); for(const se of [].concat((HITFX[key]||{}).se||[])) SFX.play(asset(se), sfxGain(se)); }   // se 可為陣列（ver -2689）
export function showHitFx(kind){
  if(state.shipBattle && (kind==='assault' || kind==='ult' || ((curCard()||{}).admSame && (kind==='delay' || kind==='wrong')))) playShipCrash();   // admSame：ADM 同一個動作的怪（12-14 A.L.「飛走的暴風聲怎麼一下有一下沒有」），D／M 打到也放撞擊組   // 空戰：主動攻擊撞上船＝空戰撞擊組隨機一支（12-03 Ray：「全部空戰敵都套」）；同一下已放過就不重放（playShipCrash 自己去重）
  if(isAirBio(curCard())) return;   // dragon rule 的空戰生物不演受擊特效（ver -2502，Ray；音效另外找，照舊在 combat）
  { const a=actFxLive(kind); if(a){ actFx=null; if(a.key==='sonic' || (HITFX[a.key]||{}).base==='sonic') sonicHit(a.im); else spawnFxNamed(a.key, Object.assign({}, HITFX[a.key]||{})); rotVoice('assaultVoice'); return; } }
  const hf = state.curEnemyHitFx;
  /* ⚠⚠ **缺 `ult` 就退回 `assault`**（ver -932）：受擊分四格是這一版才加的
     （延時／按錯／攻擊／大絕），六十張既有的卡上只有前三格 —— 沒有退路的話
     門檻波打中會掉回預設的三爪，而那是**沉默的退化**（畫面上看不出是漏寫）。
     ⚠ 只退這一個方向：`assault` 缺了就是真的沒寫，照舊走三爪。 */
  const raw = hf && (hf[kind] || (kind==='ult' ? hf.assault : null));
  if(raw==='none') return;   // 卡上寫 'none'＝不放受擊圖，只留畫面震動（ver -2525）
  if(!raw){ triggerClaw(); return; }
  /* ══⚠⚠ **卡上寫的是一個名字**（ver -951）：`'claw'`／`'bite'`…
     樣子（爪數、位置、大小、閃色）全部查 `config.HITFX`（鐵律 1）——
     卡上不再帶參數，Excel 那四格就是一個下拉選單。
     ⚠ 仍吃得下舊的物件寫法（`{type:'claw',count:4}`）：卡上寫的優先、表上的當底，
       這樣舊資料不會突然變樣；但**新資料一律寫名字**。
     ⚠ `angle` 不再看卡：一律 random（Ray：「已經全默認 random 了根本不用再列」）。 */
  const key = (typeof raw === 'string') ? raw : raw.type;
  const fx  = Object.assign({}, HITFX[key] || {}, (typeof raw === 'string') ? {} : raw);
  spawnFxNamed(key, fx);
  /* 攻擊打中時的語音（卡上 `assaultVoice`，ver -1964 米夏）：只給主動攻擊（assault／ult），
     延時與點錯不出聲。走語音閘，不疊。 */
  if(kind==='assault' || kind==='ult') rotVoice('assaultVoice');
}
/* ══⚠⚠⚠ **依「特效的名字」直接放一個特效**（ver -1455，Ray：「為什麼三轉四型態
   我會看到爪擊特效？我不是說要放光特效嗎？」）══
   ⚠⚠⚠ 真因：`showHitFx(kind)` 吃的是**受擊的種類**（`delay`／`wrong`／`assault`／`ult`）
     —— 它拿那個字去查**敵人卡的 `hitFx`**。而 `combat.maybeMorph` 傳的是
     `m.fx`＝**特效的名字**（`'holyburst'`）⇒ `hf['holyburst']` 查不到
     ⇒ 掉進 `if(!raw){ triggerClaw(); }` 這條退路 ⇒ **變成三爪**。
     卡上宣告的是放光，畫面上放的是爪 —— 而且**沒有任何錯誤訊息**。
   ⇒ 換型態那一條改走這一支（同一份 `switch`，鐵律 8：一個動作一個實作）。
   ⚠ 這兩支的差別要記牢：**`showHitFx` 問「玩家被怎麼打到」，`playFx` 問「放哪一個特效」**。 */
export function playFx(name){
  const key=String(name||'');
  if(!key) return;
  spawnFxNamed(key, Object.assign({}, HITFX[key] || {}));
}
/* 名字打錯只唸一次（同 story.js 的 `missingExpr`：一行 console，不要洗版）。 */
const warnedFx = new Set();
/* 放射速度線（ver -3162）：敵窗（#top）中心往四邊炸散的白線、0.36 秒淡掉。畫法同子彈時間的 btfx（combat.btFxStart 打到那一刻的散開），這裡只要散開那一段。 */
/* 只糊不拉近（ver -3163）：敵窗的背景與怪一起糊、撐 ms 毫秒（吼多長就糊多久），速度線另外疊在上面不被糊到。 */
function roarBlur(ms){ const top=$('top'); if(!top) return; top.classList.remove('roarblur'); void top.offsetWidth; top.classList.add('roarblur');
  clearTimeout(roarBlur._t); roarBlur._t=setTimeout(()=>top.classList.remove('roarblur'), ms); }
/* 放射速度線（ver -3162／-3163）：從敵窗中心往四邊持續流出的白線，撐 ms 毫秒再淡掉。掛在 #top 外層（#top 被糊時線條照樣銳利）。 */
function spawnRushLines(fx){ const top=$('top'), host=top && top.parentElement; if(!top || !host) return; const W=top.clientWidth, H=top.clientHeight, dpr=Math.min(2, devicePixelRatio||1);
  const box=document.createElement('div'); box.className='btfx'; box.style.cssText=`position:absolute;left:${top.offsetLeft}px;top:${top.offsetTop}px;width:${W}px;height:${H}px;pointer-events:none;overflow:hidden;z-index:7;`;
  const cv=document.createElement('canvas'); cv.width=W*dpr; cv.height=H*dpr; cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;'; box.appendChild(cv); host.appendChild(box);
  const cx=cv.getContext('2d'); cx.scale(dpr,dpr); const R=Math.hypot(W,H)/2, ms=(fx && fx.ms)||360, per=420;   // per＝一條線從中心附近衝到框外要幾毫秒
  const LN=Array.from({length:(fx && fx.n)||80},()=>({ a:Math.random()*6.283, ph:Math.random(), len:0.2+Math.random()*0.4, w:0.8+Math.random()*2.6 }));
  const t0=performance.now(); const tick=now=>{ const el=now-t0; if(el>=ms+per){ box.remove(); return; }
    const fade=el<ms ? Math.min(1, el/80) : Math.max(0, 1-(el-ms)/per);
    cx.clearRect(0,0,W,H); cx.strokeStyle='#fff'; cx.lineCap='round';
    for(const l of LN){ const p=(el/per+l.ph)%1, r=(0.1+p*1.0)*R; cx.globalAlpha=0.85*fade*(1-p*0.6); cx.lineWidth=l.w;
      cx.beginPath(); cx.moveTo(W/2+Math.cos(l.a)*r, H/2+Math.sin(l.a)*r); cx.lineTo(W/2+Math.cos(l.a)*(r+l.len*R), H/2+Math.sin(l.a)*(r+l.len*R)); cx.stroke(); }
    requestAnimationFrame(tick); };
  requestAnimationFrame(tick); setTimeout(()=>box.remove(), ms+per+400); }
function spawnFxNamed(key, fx){
  const base = (HITFX[key] && HITFX[key].base) || key;
  switch(base){
    case 'claw':  if(fx.sets) clawSets(fx); else triggerClaw(fx.count||3, true, fx); break;
    case 'blood': spawnBlood(true); break;
    case 'bite':  spawnBite(); break;
    case 'bullet':spawnBullets(fx.count||1, fx.pos==='pair' ? 'pair' : fx.pos==='random', fx.scale); break;
    case 'sonic': sonicHit(lastActIm); break;
    case 'dust':  spawnGroundDust(); break;
    case 'none':  break;   // 只要音效、不要受擊圖（ver -2686，肋籠獸噴火：畫面交給 spawnFlame）   // 地面揚塵（ver -2681，鐵衣苦修者錘砸）   // 聲波（ver -2655）：從剛出手的那一隻身上擴出
    case 'slash': if(fx.alt && !clipFor('atk')){ spawnFxNamed(fx.alt, HITFX[fx.alt]||{}); break; } spawnSlash(fx); break;
    /* 鈍器受擊（ver -375）：不見血的悶擊 —— 一圈迅速擴散的衝擊環＋畫面一沉。
       ⚠ 與 `bullet`（玻璃碎裂）刻意不同：那一隻獵人是拿槍托招呼你，不是開槍。 */
    case 'blunt': spawnBlunt(fx.scale); break;
    /* 迎面衝擊模糊（ver -2846，Ray：地下聖徒「拳頭受擊用 impact 效果 透明那個」→ 選了龍吟那一個）：
       沒有受擊圖，整個鏡頭被撞一下。走 combat 擁有的 `roarBlast`（鐵律 8，同咆哮音波／龍吟）。 */
    case 'blast': if(api.roarBlast) api.roarBlast(); break;
    /* 吼的衝擊（ver -3162，Ray：王座徘徊者追擊型 M＝吼，「效果是模糊速度線 會把當前盤面清空」）：鏡頭被撞一下的模糊（同 blast，combat 的 roarBlast）
       ＋放射速度線從畫面中心往外炸散；`wipe`＝震掉整盤換下一盤（combat 的 wipeBoard，同咆哮那一支，鐵律 8）。 */
    case 'rush': roarBlur(fx.ms||2500); spawnRushLines(fx); if(fx.wipe && !(GAME_CONFIG.tuning||{}).adWipe && api.wipeBoard) setTimeout(()=>api.wipeBoard(), 160); break;   /* -3163 Ray：「不要移近」「速度線跟模糊都要有」→ 不用 roarBlast（那一記會 scale 1.14 拉近），改成只糊不拉近、撐整段吼 */
    /* 墓香爐受擊（ver -2931，Ray：「香爐受擊畫面用透明氣圈 然後畫面有煙霧殘留 會遮攻擊圈」）：
       透明衝擊（同 blast）＋一團香爐煙停在攻擊圈（#redDots z9）之上、幾秒後散掉。煙只擋視線，點擊照樣穿過。 */
    case 'censer': if(api.roarBlast) api.roarBlast(); spawnCenserSmoke(fx); break;
    case 'sakura':spawnSakura(); break;
    /* 米夏的大絕（ver -1957）：殘影脈動彈出＋最後一斬。 */
    case 'afterimage': spawnAfterimage(fx); break;
    case 'bloodspray': if(fx.alt && !clipFor('atk')){ spawnFxNamed(fx.alt, HITFX[fx.alt]||{}); break; } bloodSpray(hitLayer(), fx.at||[0.5,0.6], fx); break;   // alt：這張立繪沒有攻擊片（米夏 NI）就退回舊的演出   // 血珠飛濺（12-17 米夏刺擊）
    /* 王座徘徊者的放光（ver -1351）。⚠ **冷卻中就退回三爪**（ver -1666）：
       那一發照樣打中、照樣扣血，只是不再放光 —— 打中卻什麼都不演比放光太多還糟。 */
    case 'holyburst': if(!spawnHolyBurst(fx)) triggerClaw(); break;
    /* 光波（ver -2759 心魘）：紫黑之爪那一道放光，換色＋換起點；`plunder`＝打中時從盤面抽掉一個數字（ver -2763） */
    case 'wave':  spawnVioletFlash(fx); if(fx.plunder && api.plunderCell) setTimeout(()=>api.plunderCell(), 250); break;
    /* ⚠ 名字打錯時才走到這裡（`HITFX` 沒有它、也不是上面任何一個 base）。
       ⚠ 留一行 console：靜靜變成爪就是 -1455 那個查了很久的 bug。 */
    default:
      if(!warnedFx.has(key)){ warnedFx.add(key);
        console.info('[enemy] 沒有這個特效名，退回三爪：', key); }
      triggerClaw();
  }
  /* 受擊行可加掛**全畫面閃色**（ver -509，空賊船卡：「蓄力攻擊…畫面閃紅」）——
     疊在受擊特效之上、300ms 自己退。目前只有 'red' 一種，要新色再加 class。 */
  if(fx.flash) screenFlash(fx.flash);
}
function screenFlash(color){
  const d=document.createElement('div');
  d.className='fx fx-screenflash fx-screenflash-'+color;
  addFx(d, 340);
}
/* ══ 殘影彈出＋斬（ver -1957，米夏的大絕；Ray：「Misha attack 像殘影一樣脈動彈出＋斬」）══
   `fx.img` 那張攻擊圖（ASSETS 鍵）疊**三層**：前兩層是偏冷的殘影，一拍一拍往外脈動、
   一閃就散；第三層是實體，最後落定一斬（`spawnSlash`，同按錯那一支刀痕，鐵律 8）。
   ⚠ 節奏在 CSS（`.fx-ghost` 的 `--i` 錯開），這裡只負責擺圖與收尾。
   ⚠ 全部掛在受擊層（`addFx`）—— 壽命管理同其他受擊特效，換敵／離場不必另收。 */
const AFTERIMG_LIFE = 900;   // 與 CSS `ghostPulse`（.72s ＋ 最後一層延遲）同一段，改一邊要改另一邊
const AFTERIMG_CUT  = 470;   // 實體那一層落定的時刻 → 斬
export function spawnAfterimage(fx){
  const src = asset((fx && fx.img) || 'misha_attack');
  if(!src){ spawnSlash(); return; }
  const wrap=document.createElement('div');
  wrap.className='fx fx-afterimg';
  for(let i=0;i<3;i++){
    const g=document.createElement('div');
    g.className='fx-ghost'+(i===2?' solid':'');
    g.style.backgroundImage='url("'+src+'")';
    g.style.setProperty('--i', i);
    /* 殘影各自往左右偏一點：疊在同一個位置只會讀成「一張在閃」，不是殘影。 */
    g.style.setProperty('--gx', (i===2 ? 0 : (i ? 7 : -7))+'%');
    wrap.appendChild(g);
  }
  addFx(wrap, AFTERIMG_LIFE);
  setTimeout(spawnSlash, AFTERIMG_CUT);
}
/* ══ 劈落（ver -1957，Ray：「射出的子彈會被銀色刀光擋下，該特效定義為『劈落』」）══
   普攻打到卡上 `parryBasic:1` 的敵人時，命中點不噴槍火，改成一道**銀色刀光**把子彈
   劈下來（斜向弧光＋幾顆白火星）。座標是 `#fxTop` 相對的（與槍火同一個落點，
   由 combat 的 `gunHitOnEnemy` 算好交過來，鐵律 7）。
   ⚠ 浮字 GUARD 由 combat 那一邊打（傷害數字的擁有者是它，`floatDmg`）。
   ⚠ 音效 `se_bulletguard` 會連點連響：節流 90ms，免得機槍般的連點疊成一片白噪。 */
let parrySeAt=0;
/* 刀弧的形狀（Ray 給了三張參考，定案：「用最後兩個，隨機交互，水平翻轉出現」）——
   兩種，每一刀隨機挑一種、隨機左右翻（`--flip`）：
   · **A 橢圓刀弧**（參考二）：斜的橢圓弧，一端細細起刀、另一端粗亮收尾；
     內側一條細副弧、下方一道直的細光。
   · **B 實心刀弧**（參考三）：一道實心白弧，尖細起刀、越揮越粗，收尾內側三根毛刺。
   沿橢圓取點、逐點給厚度，算一次快取成 SVG（每一刀只是 innerHTML 一份字串）。 */
let parrySvgs=null;
/* 沿橢圓 (cx,cy,rx,ry) 從 a0 到 a1 畫一道帶狀；`wOf(t,k)` 給第 k 點的厚度。 */
function bandPath(cx, cy, rx, ry, a0, a1, wOf, squash){
  const N=60, out=[], inn=[];
  for(let k=0;k<=N;k++){
    const t=k/N, th=a0+(a1-a0)*t, c=Math.cos(th), sn=Math.sin(th), w=wOf(t,k);
    out.push((cx+rx*c).toFixed(1)+' '+(cy+ry*sn).toFixed(1));
    inn.push((cx+(rx-w)*c).toFixed(1)+' '+(cy+(ry-w*squash)*sn).toFixed(1));
  }
  return 'M'+out.join(' L')+' L'+inn.reverse().join(' L')+'Z';
}
function parrySvgList(){
  if(parrySvgs) return parrySvgs;
  const D=Math.PI/180;
  /* A：橢圓刀弧 */
  const a = '<svg viewBox="-170 -80 340 160" width="340" height="160">'
    +'<path d="'+bandPath(0,0,150,52,200*D,395*D, swing(22,0.82,1.4,0.6), 0.55)+'" fill="#fff"/>'
    +'<path d="'+bandPath(0,0,124,38,215*D,330*D, swing(3.4,0.6,1.4,0.6), 0.55)+'" fill="#fff" opacity=".85"/>'
    +'<path d="M-95 38 L60 60 L135 66 L60 63 Z" fill="#fff" opacity=".9"/></svg>';
  /* B：實心刀弧。毛刺＝收尾那一段內緣挑三個點往裡多咬一口（單點 ⇒ 尖的三角）。 */
  const SPIKE={ 38:16, 46:20, 54:13 };
  const wB = swing(36, 0.94, 2.2, 0.5);
  const b = '<svg viewBox="-170 -80 340 160" width="340" height="160">'
    +'<path d="'+bandPath(-70,95,210,185,-128*D,-8*D, (t,k)=>wB(t)+(SPIKE[k]||0), 1)
    +'" fill="#fff" transform="translate(30,-30) scale(.72)"/></svg>';
  parrySvgs=[a,b];
  return parrySvgs;
}
export function spawnParry(px, py){
  const host=$('fxTop'); if(!host) return;
  const gS=dodgeSpec(); let own=!!(gS && gS.guard); if(own){ if(gS.guard.shoot) guardShoot(gS.guard.shoot); else guardSlash(gS.guard); } else if(groupCard) own=groupGuard('cut');   // 劈落型：本人揮刀（12-16 米夏），刀光由 guardArc 照刀路畫，這裡不再補隨機角度的那一道
  if(!own){
  const d=document.createElement('div');
  d.className='fx-parry';
  d.style.left=px+'px'; d.style.top=py+'px';
  d.style.setProperty('--deg', (Math.random()*50-25).toFixed(1)+'deg');
  d.style.setProperty('--flip', Math.random()<0.5 ? -1 : 1);   // 隨機水平翻轉（Ray 指定）
  const L=parrySvgList(); d.innerHTML=L[(Math.random()*L.length)|0];
  host.appendChild(d);
  setTimeout(()=>d.remove(), 360);
  }
  for(let i=0;i<5;i++){
    const k=document.createElement('div'); k.className='fx-parry-spark';
    const a=Math.random()*Math.PI*2, r=18+Math.random()*34;
    k.style.left=px+'px'; k.style.top=py+'px';
    k.style.setProperty('--dx',(Math.cos(a)*r).toFixed(0)+'px');
    k.style.setProperty('--dy',(Math.sin(a)*r).toFixed(0)+'px');
    host.appendChild(k);
    setTimeout(()=>k.remove(), 320);
  }
  const now=Date.now();
  if(now-parrySeAt>90){ parrySeAt=now;
    const se=asset('se_bulletguard'); if(se) SFX.play(se, sfxGain('se_bulletguard')); }
  playParryVoice();   // 卡上 `parryVoice` 兩句輪播（語音閘擋重疊）
}
/* ══ 六角護罩（ver -2120，Ray：「被子彈打中的地方會閃六邊型構成的防護罩」）══
   `spawnHexShield(x,y)` ＝命中點閃一片六角格（沒給座標＝隨機落在牠身上：BR／反擊沒有落點）；
   `breakHexShield()` ＝清盤那一刻整片護罩碎掉。全部程式生成（SVG），樣式在 style.css 的 .fx-hex*。 */
let hexSeAt=0;
/* `n` ＝半徑裡排幾格（越大越密）。⚠ ver -2129：原本固定 3.2 ⇒ 整片只有 7 格，讀起來是「幾塊大磚」。 */
function hexCells(r, n){
  const out=[]; const s=r/n, h=s*Math.sqrt(3)/2, m=Math.ceil(n)+1;
  for(let q=-m;q<=m;q++) for(let k=-m;k<=m;k++){
    const x=q*s*1.5, y=(k+(q&1?0.5:0))*h*2;
    if(Math.hypot(x,y)>r-s*0.6) continue;
    out.push([x,y]);
  }
  return { s, cells:out };
}
function hexSvg(r, n){
  const { s, cells:C }=hexCells(r, n||5);
  const cells=C.map(([x,y])=>{
    const pts=[0,1,2,3,4,5].map(i=>{ const a=Math.PI/3*i; return (x+s*0.92*Math.cos(a)).toFixed(1)+','+(y+s*0.92*Math.sin(a)).toFixed(1); }).join(' ');
    return '<polygon points="'+pts+'"/>';
  });
  return '<svg viewBox="'+(-r)+' '+(-r)+' '+(2*r)+' '+(2*r)+'" width="'+(2*r)+'" height="'+(2*r)+'">'+cells.join('')+'</svg>';
}
export function spawnHexShield(px, py){
  const host=$('fxTop'); if(!host) return;
  if(px==null){ const b=host.getBoundingClientRect(); px=b.width*(0.32+Math.random()*0.36); py=b.height*(0.25+Math.random()*0.4); }
  const d=document.createElement('div'); d.className='fx-hex';
  d.style.left=px+'px'; d.style.top=py+'px';
  d.innerHTML=hexSvg(46, 4);
  host.appendChild(d); setTimeout(()=>d.remove(), 420);
  const now=Date.now();
  if(now-hexSeAt>90){ hexSeAt=now; const se=asset('se_bulletguard'); if(se) SFX.play(se, sfxGain('se_bulletguard')); }
}
/* ⚠ ver -2129（Ray：「防壁要真的破碎四散的效果，現在是莫名出現一個大六角磚」）：
   護罩先**整片亮一下**（罩在牠身上的那一圈六角格），隨即**裂成一片片小六角形**往外噴、旋轉、往下掉、淡出。
   每一片是獨立的元素（位置＝蜂巢格的格心），飛行向量由「離中心的方向」＋隨機量決定 —— 讀起來是從牠身上炸開。 */
/* ══ 敵回血特效（ver -2696，Ray：「敵回血要有 rpg 那樣的補血特效」）══
   RPG 的治癒術：敵人腳下升起一道綠色光柱、一圈光環往外擴，十幾顆綠白光點（十字與圓點）從身上往上飄散。
   掛在 #top（只在上半），每一顆自己收；combat 的回血（healEnemyPct／healOnFault）都叫這一支（鐵律 8）。 */
export function spawnHealFx(){
  const host=$('top'); if(!host) return;
  const hr=host.getBoundingClientRect(); const src=(clipEl && clipEl.style.visibility!=='hidden' && clipEl.isConnected ? clipEl : null) || idleEl || $('enemyImg');
  const r=src && src.getBoundingClientRect && src.getBoundingClientRect();
  const cx=r && r.width ? r.left-hr.left+r.width/2 : hr.width/2, top=r && r.height ? Math.max(0,r.top-hr.top) : hr.height*0.1, bot=r && r.height ? Math.min(hr.height, r.bottom-hr.top) : hr.height*0.95;
  const w=Math.min(hr.width*0.7, (r && r.width ? r.width*0.75 : hr.width*0.5));
  const col=document.createElement('i'); col.className='fx-heal-col'; col.style.cssText=`left:${cx-w/2}px;top:${top}px;width:${w}px;height:${bot-top}px;`; host.appendChild(col);
  const ca=col.animate([{opacity:0,transform:'scaleY(.2)'},{opacity:1,transform:'scaleY(1)',offset:.25},{opacity:.85,offset:.6},{opacity:0,transform:'scaleY(1.05)'}],{duration:1100,easing:'ease-out'}); ca.onfinish=()=>col.remove(); setTimeout(()=>col.remove(),1300);
  const ring=document.createElement('i'); ring.className='fx-heal-ring'; const rw=w*1.1; ring.style.cssText=`left:${cx-rw/2}px;top:${bot-rw*0.18}px;width:${rw}px;height:${rw*0.36}px;`; host.appendChild(ring);
  const ra=ring.animate([{opacity:.95,transform:'scale(.3)'},{opacity:0,transform:'scale(1.4)'}],{duration:900,easing:'cubic-bezier(.2,.6,.4,1)'}); ra.onfinish=()=>ring.remove(); setTimeout(()=>ring.remove(),1100);
  for(let k=0;k<16;k++){
    const p=document.createElement('i'); p.className='fx-heal-p'+(k%3===0?' x':''); const sz=k%3===0 ? 16+Math.random()*10 : 6+Math.random()*7;
    const x=cx+(Math.random()*2-1)*w*0.45, y=bot-(bot-top)*(0.05+Math.random()*0.55);
    p.style.cssText=`left:${x-sz/2}px;top:${y-sz/2}px;width:${sz}px;height:${sz}px;`; host.appendChild(p);
    const life=900+Math.random()*700, rise=(bot-top)*(0.35+Math.random()*0.35), dl=Math.random()*350;
    const a=p.animate([{opacity:0,transform:'translateY(0) scale(.4)'},{opacity:1,transform:`translateY(${-rise*0.3}px) scale(1)`,offset:.25},{opacity:0,transform:`translateY(${-rise}px) scale(.7)`}],{duration:life,delay:dl,easing:'ease-out',fill:'both'});
    a.onfinish=()=>p.remove(); setTimeout(()=>p.remove(),life+dl+200);
  }
}
export function breakHexShield(){
  const host=$('fxTop'); if(!host) return;
  const hb=host.getBoundingClientRect();
  /* 罩在立繪上：中心＝#enemyImg 的框（群體沒有這張就退回畫面中央） */
  const ei=$('enemyImg'), er=ei && ei.getBoundingClientRect();
  const cx = er && er.width ? (er.left+er.width/2-hb.left) : hb.width/2;
  const cy = er && er.height ? (er.top+er.height*0.45-hb.top) : hb.height*0.45;
  const R = Math.round(Math.min(hb.width, hb.height)*0.40);
  /* ① 整片亮一下 */
  const flash=document.createElement('div'); flash.className='fx-hexbreak';
  flash.style.left=cx+'px'; flash.style.top=cy+'px'; flash.innerHTML=hexSvg(R, 8);
  host.appendChild(flash); setTimeout(()=>flash.remove(), 220);
  /* ② 碎片：蜂巢格心，逐片飛散 */
  const { s, cells:SH }=hexCells(R, 8);
  setTimeout(()=>{
    for(const [x,y] of SH){
      const a=Math.atan2(y,x)+(Math.random()-0.5)*0.6, sp=R*(0.55+Math.random()*0.9);
      const d=document.createElement('div'); d.className='fx-hexshard';
      d.style.left=(cx+x)+'px'; d.style.top=(cy+y)+'px';
      d.style.setProperty('--dx', (Math.cos(a)*sp).toFixed(0)+'px');
      d.style.setProperty('--dy', (Math.sin(a)*sp + R*(0.35+Math.random()*0.5)).toFixed(0)+'px');   // 往外噴＋往下掉
      d.style.setProperty('--rot', ((Math.random()-0.5)*540).toFixed(0)+'deg');
      d.style.animationDelay=(Math.random()*70).toFixed(0)+'ms';
      d.innerHTML='<svg viewBox="-10 -10 20 20" width="'+Math.round(s*1.85)+'" height="'+Math.round(s*1.85)+'"><polygon points="9.2,0 4.6,8 -4.6,8 -9.2,0 -4.6,-8 4.6,-8"/></svg>';
      host.appendChild(d); setTimeout(()=>d.remove(), 900);
    }
  }, 120);
  const se=asset('se_glasscrack'); if(se) SFX.play(se, sfxGain('se_glasscrack'));
}
// 紅刀痕濺血：一條斜向亮紅刀痕 + 數顆散開的小血滴（按錯懲罰用）。
//   ⚠ 不沿用 spawnBlood（那是延時懲罰的寬血痕，會誤看成兩個特效同時出現）；改自帶小血滴區隔。
export function spawnSlash(fx){
  const d=document.createElement('div');
  d.className='fx fx-slash';
  /* `deg`（HITFX 可帶，ver -2824，Ray：「A的刀痕要跟動畫一致」）＝固定斜角、只抖幾度；沒帶＝照舊隨機 ±(20~55)°。 */
  const deg=(fx && fx.deg!=null) ? fx.deg+(Math.random()*8-4) : (Math.random()<0.5?-1:1)*(20+Math.random()*35);
  d.style.setProperty('--deg', deg.toFixed(1)+'deg');
  addFx(d,480);
  // 濺血：數顆小血滴自中心沿刀痕方向散開，短促淡出
  const n=7+Math.floor(Math.random()*4);
  for(let i=0;i<n;i++){
    const b=document.createElement('div'); b.className='fx fx-drop';
    const ang=deg + (Math.random()*120-60);                   // 大致沿刀痕、帶散射
    const dist=26+Math.random()*74;
    b.style.setProperty('--dx',(Math.cos(ang*Math.PI/180)*dist).toFixed(0)+'px');
    b.style.setProperty('--dy',(Math.sin(ang*Math.PI/180)*dist).toFixed(0)+'px');
    b.style.left=(45+Math.random()*10)+'%';
    b.style.top =(42+Math.random()*8)+'%';
    const sz=(3+Math.random()*5).toFixed(0);
    b.style.width=sz+'px'; b.style.height=sz+'px';
    b.style.animationDelay=(Math.random()*40).toFixed(0)+'ms';
    addFx(b,440);
  }
}
// 既有三爪：可指定 count 與是否隨機整體角度（透過父層旋轉）
/* 多組爪痕（HITFX 的 `sets`，ver -2772，Ray：心魘「爪痕不是單爪 要配合動畫角度」）：
   每一組＝一張三爪圖，擺在敵人畫面上的 `at:[u,v]`（比例座標，以敵人實際畫出來的框為準）、寬 `w`（框寬的比例）、
   轉 `angle` 度（順時針為正）、`flip` 左右翻（原圖是左下→右上，翻了是左上→右下）。每組錯開 `gap` 毫秒，自己收。 */
function clawSets(fx){
  const top=$('top'); if(!top) return;
  const tr=top.getBoundingClientRect(), el0=idleEl || clipEl || $('enemyImg');
  let R={L:0,T:0,W:tr.width,H:tr.height}; if(el0 && !fx.screen){ const r=drawnRect(el0, tr); if(r.W>4) R=r; }   // screen：照整個敵窗擺，不跟怪的框（12-14 掠飛者：打到時牠正飛出畫面，跟框會擺到畫面外 ⇒ 一下有一下沒有）
  fx.sets.forEach((st,k)=>setTimeout(()=>{
    const w=R.W*(st.w||0.4), x=R.L+R.W*st.at[0], y=R.T+R.H*st.at[1];
    const e=document.createElement('div'); e.className='claw-set'+(st.one?' one':'');   // one：只畫一道（ef_claw1）
    e.style.cssText=`left:${x-w/2}px;top:${y-w/2}px;width:${w}px;height:${w}px;transform:rotate(${st.angle||0}deg)${st.flip?' scaleX(-1)':''};`;
    top.appendChild(e); setTimeout(()=>e.remove(), 600);
  }, k*(fx.gap||40)));
}
export function triggerClaw(count, randomAngle, fx){
  const claw=$('claw'), sc=(fx && fx.scale>0) ? fx.scale : 1;
  /* `scale`／`drawMs`（HITFX 的欄位，ver -2669，Ray：「爪痕大一點 要跟揮爪速度一樣」）：
     scale＝整張放大；drawMs＝爪痕由左往右「劃出來」花多久（照那一隻揮爪的格數換算），沒寫＝舊的一閃即現。 */
  /* `angle`／`flip`（ver -2669，Ray：「跟揮爪角度一樣才對」）：寫了就照那一隻的揮爪方向擺，不再隨機。
     原圖的三道是「左下→右上」；flip＝左右翻成「左上→右下」，angle 再微調（度，順時針為正）。 */
  const fixed = fx && fx.angle!=null;
  const rot = fixed ? fx.angle : (randomAngle ? (Math.random()*60)-30 : 0);
  claw.style.transform = 'rotate('+Number(rot).toFixed(1)+'deg)' + (sc!==1 || (fx && fx.flip) ? ' scale('+((fx && fx.flip) ? -sc : sc)+','+sc+')' : '');
  claw.classList.toggle('flip', !!(fx && fx.flip));
  claw.style.setProperty('--claw-draw', (fx && fx.drawMs>0 ? fx.drawMs : 0)+'ms');
  claw.classList.toggle('draw', !!(fx && fx.drawMs>0));
  claw.classList.toggle('one', count===1);   // 單爪（`HITFX.claw1`，ver -2652）：換 ef_claw1（從 ef_claws 裁出中間那一道）；其餘照舊三爪圖
  claw.classList.remove('on'); void claw.offsetWidth; claw.classList.add('on');
}
/* ══ 櫻花狂亂（ver -899，Ray：「鹿主的攻擊特效為櫻花狂亂飛舞，萬幸我們已經有櫻花了，
   把速度調快點，被命中的話是 3hits，音效用 sturm，但是跟櫻花一起播個兩秒就淡出」）══
   花瓣走**既有的** `modules/sakura.js`（出陣過場那一支，鐵律 8）—— 這裡只給它
   「這一次要多快多密」，不另寫一套花瓣。
   ⚠⚠ **一陣風只有一層**：「3 hits」是 `assault:{count:3}` ——同一波三顆光圈、
     每顆各自判定，全沒擋到就挨三下。三下若各生一層 canvas，就是三張全螢幕畫布
     疊著跑（手機直接掉幀），而且讀起來是「三陣風」不是「一陣狂風掃過」。
     所以**還在跑就不再開第二層**，音效也不重播。
   ⚠ 音效**不掛在 `HITFX[type].se` 上**（那張表是給一次性的受擊音用的，
     combat 會直接 `SFX.play` 放到底）—— Ray 要的是「跟櫻花一起播兩秒就淡出」，
     那是**有頭有尾的演出**，長度由這一支決定，所以走 `SFX.playCue` 的把手。
     ⚠ 這不是把音效寫成兩份：`HITFX.sakura` 那一列**刻意沒有 `se`**，
       這一支才是它唯一的聲音（鐵律 7）。 */
const SAKURA_SE_MS = 2000;      // Ray：「播個兩秒」
const SAKURA_SE_FADE = 700;     // 「就淡出」——不是硬切
let sakuraFx=null, sakuraSe=null;
export function spawnSakura(){
  if(sakuraFx) return;                       // 同一陣風不疊第二層（見上）
  sakuraFx = sakuraBurst({
    speed:2.2,        // 「速度調快點」：平移／亂流／翻轉一起放大（見 sakura.js 的 speed）
    density:1.35, emitMs:900, safetyMs:4000,
    /* ⚠⚠ **關在敵人框裡**（ver -899，Ray：「花瓣不要蓋到盤面」）：`#top` 是
       `position:relative; overflow:hidden`，掛進去就自然被裁在上半 ——
       玩家要一直讀數字盤，花瓣飄過去等於在攻擊他的眼睛。
       z-8 ＝與受擊特效層同層（在立繪之上、楣與 HUD 之下）。 */
    mount:$('top'), zIndex:8,
    onDone:()=>{ sakuraFx=null; },
  });
  /* 受擊音（ver -899，Ray：「只在第一 hit 播」）：一波三顆，但這一支「還在跑就
     直接 return」，所以它天生只響一次 —— 不必另外記「這是第幾下」。 */
  { const hit=asset('em_sakura'); if(hit) SFX.play(hit, sfxGain('em_sakura')); }
  const src=asset('se_sturm');
  if(!src) return;
  sakuraSe = SFX.playCue(src, sfxGain('se_sturm'));
  setTimeout(()=>{ if(sakuraSe){ try{ sakuraSe.stop(SAKURA_SE_FADE); }catch(_){} sakuraSe=null; } },
             SAKURA_SE_MS);
}
/* 收乾淨：換敵／離場時把還在飄的那一陣風與它的聲音一起收掉
   （§6.5.4 的檢查表：新增任何蓋在畫面上的層，先回答「換畫面時誰收它？」）。 */
export function stopSakura(){
  if(sakuraFx){ try{ sakuraFx.stop(); }catch(_){} sakuraFx=null; }
  if(sakuraSe){ try{ sakuraSe.stop(200); }catch(_){} sakuraSe=null; }
}
/* ══⚠⚠⚠ 放光（`holyburst`，ver -1351，Ray：「王座徘徊者的攻擊特效是放光，就是首頁
   點擊的那一個特效，範圍全畫面包括盤面，發動時全螢幕快速抖動」「發動點是頭部的光點」
   「音效用 enemy_firebeam」）══════════════════════════════════════════════════
   ⚠⚠ **光暈的配方是 `--holy-glow`**（開機那一頁的聖光綻放、安雅啟動祭壇那一拍
     ver -1185 都是同一份，鐵律 7）—— CSS 在 `#holyBurst`，這裡只負責圓心與大小。
   ⚠⚠ **圓心是「頭部的光點」**，逐張圖不同 ⇒ 寫在**敵人卡**上（`beamFrom:{x,y}`，
     那一張圖的比例，鐵律 1）。沒寫就退回圖框正中偏上（0.5, 0.25）——
     不要讓漏寫變成「從腳底放光」。
   ⚠⚠⚠ **要算 `object-fit:contain` 的留白**：`#enemyImg` 的元素框與**圖真正畫出來
     的那一塊**不一樣（卡上多半是 `fit:{mode:'contain'}`）。拿元素框去乘比例，
     圖越窄偏得越多 —— 這與 §6.5「立繪的錨是臉不是圖框」是同一族的坑。
   ⚠ 蓋滿全畫面的倍率照開機那一頁的算法（光暈實心區佔 30%，所以除以 0.30）。
   ⚠ 音效走 `playCue` 的把手**不是 `HITFX[].se`**：那支 6.7 秒、有頭有尾，
     而那張表是給一次性受擊音用的（combat 會直接播到底，收不掉）。 */
/* ⚠ ver -1418 放慢一半（550→1100／1350→2700）、-1433 再放慢一半（→2200／5400）。
   ⚠⚠⚠ **ver -1449：節奏直接抄首頁那一顆**（Ray：「放光特效速度完全與首頁放光一樣，
     但一滿畫面就要快速淡出」）—— 首頁是 `#alFlash`：
       `transition: transform 2.5s cubic-bezier(.3,.35,.25,1), opacity …`，起始 `scale(.85)`。
     ⇒ 綻放 **2500ms**（連曲線與起始倍率一起照抄，不然「速度一樣」只是數字一樣）；
       淡出**不照首頁的 1.2s**，Ray 要的是「一滿畫面就**快速**淡出」⇒ **400ms**。
   與 CSS `#holyBurst` 的 transition 是同一組數字（鐵律 7 的但書）—— 改一邊要改另一邊。
   ⚠⚠ `modules/combat.js` 的 `HOLY_SWAP_MS`（型態切換等多久才換圖）**也是同一個數字**
     （＝綻放完、光蓋滿畫面的那一刻），三處要一起動。 */
const HOLY_GROW_MS = 2500;    // 與 CSS 的 transform transition 同一個數字（＝首頁那一顆）
const HOLY_LIFE_MS = 2900;    // 綻放 2500 ＋ 快速淡出 400
let holyFx=null, holySe=null;
/* ══⚠⚠ **放光的冷卻**（ver -1666，Ray：「怎麼沒 CD 啊」）══
   秒數在資料上（`config.HITFX.holyburst.cdSec`，卡上可覆寫，鐵律 1）——
   這裡只記「上一發是什麼時候」。
   ⚠ **換敵就歸零**（`stopHolyBurst`）：冷卻是「這一隻剛放過」，不是全域節流。 */
let holyAt=0;
/* 回傳 **true＝真的放了**。呼叫端據此決定要不要退回三爪（冷卻中／已經有一發在演）。 */
/* 只蓋敵窗的放光（12-03，王座徘徊者一般態 A 光束的收尾）：同一份 #holyBurst 樣式與節奏（鐵律 7），
   但掛在 #top 裡面（overflow:hidden ⇒ 只在敵窗）、圓心在敵窗底緣正中、不清攻擊圈（數字盤沒被蓋）。 */
function spawnTopBurst(grow, fade, hold){ grow=grow||HOLY_GROW_MS; fade=fade||(HOLY_LIFE_MS-HOLY_GROW_MS); hold=hold||0;
  const top=$('top'); if(!top) return;
  const W=top.clientWidth, H=top.clientHeight, cx=W/2, cy=H, d=Math.max(90, Math.min(W,H)*0.22), need=2*Math.hypot(W/2, H);
  const el=document.createElement('div'); el.id='holyBurst'; el.innerHTML='<div class="hb-glow"></div>';
  el.style.position='absolute'; el.style.zIndex='30'; el.style.left=cx+'px'; el.style.top=cy+'px'; el.style.width=d+'px'; el.style.height=d+'px';
  el.style.setProperty('--hb-scale', (need/d/0.30).toFixed(2));
  el.style.transition=`transform ${grow}ms cubic-bezier(.3,.35,.25,1), opacity ${fade}ms ease`;   // 曲線同 #holyBurst，只換長度（卡上 topBurst.growMs／fadeMs）
  top.appendChild(el);
  requestAnimationFrame(()=>el.classList.add('grow'));
  setTimeout(()=>el.classList.add('fade'), grow+hold);
  setTimeout(()=>{ if(el.parentNode) el.remove(); }, grow+hold+fade);
}
export function spawnHolyBurst(fx, force){   // force：動作片自己的放光（不吃卡上的放光冷卻，12-03 覺醒態 A 每一發都放）
  if(holyFx) return false;                 // 同一發不疊第二層（同櫻花那一支）
  /* 冷卻幾秒：**卡上的那一欄優先**（`hitFxCd`／Excel「受擊特效／CD秒」，ver -1667
     Ray：「CD 沒有在 enemie.xls 嗎?」）→ 這一拍自己寫的 → `config.HITFX` 的保底。
     ⚠ 表上那一格是**沒填時的保底**，不是「真正在用的值」—— 逐怪要調就填 Excel
       那一欄（鐵律 1：數字歸資料，而且要填得到）。 */
  const cdSec = (state.curEnemyHitFxCd > 0) ? state.curEnemyHitFxCd
              : ((fx && fx.cdSec!=null) ? fx.cdSec : ((HITFX.holyburst||{}).cdSec||0));
  const cdMs = Math.max(0, (cdSec*1000)|0);
  if(!force && cdMs && (Date.now() - holyAt) < cdMs) return false;
  holyAt = Date.now();
  const img=$('enemyImg');
  const card=(GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{};
  const bf=card.beamFrom||{ x:0.5, y:0.25 };
  const W=innerWidth, H=innerHeight;
  let cx=W*0.5, cy=H*0.28;
  const pwh=portraitWH(img);
  if(img && pwh){
    const r=img.getBoundingClientRect();
    /* contain 的實際畫面：等比縮到框內，四周留白。 */
    const k=Math.min(r.width/pwh[0], r.height/pwh[1]);
    const dw=pwh[0]*k, dh=pwh[1]*k;
    /* `fit.pos` 多半是 `center bottom`／`center NN%` —— 橫向一律置中，
       縱向照 CSS 的 object-position 百分比擺（沒寫就當 50%）。 */
    const pos=(card.fit&&card.fit.pos)||'center bottom';
    const m=/(\d+(?:\.\d+)?)%/.exec(pos);
    const py = m ? (+m[1]/100) : (/bottom/.test(pos) ? 1 : /top/.test(pos) ? 0 : 0.5);
    const ox=r.left+(r.width-dw)/2, oy=r.top+(r.height-dh)*py;
    cx=ox+dw*bf.x; cy=oy+dh*bf.y;
  }
  const d=Math.max(90, Math.min(W,H)*0.22);
  const need=2*Math.hypot(Math.max(cx,W-cx), Math.max(cy,H-cy));
  const el=document.createElement('div'); el.id='holyBurst';
  el.innerHTML='<div class="hb-glow"></div>';
  el.style.left=cx+'px'; el.style.top=cy+'px'; el.style.width=d+'px'; el.style.height=d+'px';
  el.style.setProperty('--hb-scale', (need/d/0.30).toFixed(2));
  document.body.appendChild(el);
  holyFx=el;
  requestAnimationFrame(()=>el.classList.add('grow'));
  const HG=(fx && fx.growMs) || HOLY_GROW_MS, HL=HG+((fx && fx.fadeMs) || (HOLY_LIFE_MS-HOLY_GROW_MS));   // 動作片可以自訂長度（12-03 覺醒態 M：Ray「m的光遮太久了」）
  if(fx && (fx.growMs || fx.fadeMs)) el.style.transition=`transform ${HG}ms cubic-bezier(.3,.35,.25,1), opacity ${HL-HG}ms ease`;
  setTimeout(()=>{ el.classList.add('fade'); }, HG);
  setTimeout(()=>{ if(el.parentNode) el.remove(); if(holyFx===el) holyFx=null; }, HL);
  /* 發動那一下的全螢幕快速抖動（Ray 指定）。⚠ 與玩家受擊的 `hitshake` 是兩件事，
     所以另一個 class —— 同時掛的話後宣告的贏，會把這一支吃掉。 */
  { const app=$('app');
    if(app){ app.classList.remove('beamshake'); void app.offsetWidth; app.classList.add('beamshake');
      setTimeout(()=>app.classList.remove('beamshake'), 400); } }
  /* ══⚠⚠⚠ **發動＝清場，而且光退了才重新開始算攻擊**（ver -1449 清圈；
     -1666 補齊，Ray：「光砲應該發動以後清掉所有攻擊圈啊」「應該從特效跑完
     開始重算攻擊」）══
     那一圈光蓋滿整個畫面（連盤面一起），底下的紅點玩家根本看不見 ——
     留著等於「看不到卻還在扣血」。三件事（清畫面上的／取消這一波還沒出的／
     光退了才重排）**全部在 `defense.holdAssaultFor` 一支**（它才擁有 threats
     與排程，鐵律 7/8），這裡只把「光要亮多久」告訴它。
     ⚠ 長度就是這一發的壽命（`HOLY_LIFE_MS` ＝ 2500 綻放 ＋ 400 淡出）。
     ⚠ 劇情裡放光（`playFx`）時那一支自己會判斷「沒有排程就不重排」。 */
  if(api.holdAssault){ try{ api.holdAssault(HL); }catch(_){} }
  /* 音效（ver -1449，Ray 指定 `se_enemy_holyburst`；-1351~-1448 是 `em_firebeam`）。
     ⚠ 走 `playCue` 的把手：它有頭有尾，換型態／換敵時要收得掉（見 stopHolyBurst）。 */
  const src=asset('se_enemy_holyburst') || asset('em_firebeam');
  if(src){ try{ holySe = SFX.playCue(src, sfxGain(src)); }catch(_){ holySe=null; } }
  return true;
}
/* 收乾淨：換敵／離場（§6.5.4 的檢查表：新增任何蓋在畫面上的層，先回答「誰收它」）。 */
export function stopHolyBurst(){
  holyAt=0;                                // 冷卻是「這一隻剛放過」：換敵／離場就歸零
  if(holyFx){ try{ holyFx.remove(); }catch(_){} holyFx=null; }
  if(holySe){ try{ holySe.stop(200); }catch(_){} holySe=null; }
  { const app=$('app'); if(app) app.classList.remove('beamshake'); }
}
export function hitLayer(){ return $('hitFxLayer'); }
export function addFx(el, life){ hitLayer().appendChild(el); setTimeout(()=>{ if(el.parentNode) el.remove(); }, life||650); }
// 血痕：一道，角度隨機
export function spawnBlood(randomAngle){
  const d=document.createElement('div');
  d.className='fx fx-blood';
  const deg = randomAngle ? (Math.random()*140-70) : 20;
  d.style.setProperty('--deg', deg.toFixed(1)+'deg');
  d.style.left=(38+Math.random()*24)+'%';
  d.style.top =(38+Math.random()*20)+'%';
  addFx(d,600);
}
// 齒痕：一組上下咬痕，水平位置隨機
/* 牙印（ver -745 改，Ray：「上下兩道，尖一點」）：上顎＋下顎各一排尖齒，
   同一個中心相對而咬。齒形在 CSS（.fx-bite-up/.fx-bite-dn 的 clip-path 鋸齒）。 */
export function spawnBite(){
  /* ver -761：改用 Ray 交件的 ef_bite（黑底紅光牙）——一個外層帶隨機旋轉縮放，
     裡面上下顎兩半各自閉合（動畫全在 style.css 的 .fx-bitei，變形式）。 */
  /* 落點＝剛剛那顆光圈（ver -766，Ray）：defense 發佈的座標**讀完即清**——
     不經光圈的攻擊（劇情殺三擊那種）拿不到座標，照舊隨機。 */
  const pos = state.lastAssaultPos; state.lastAssaultPos = null;
  const cx = pos ? pos.x : (30+Math.random()*40);
  const cy = pos ? pos.y : (36+Math.random()*24);
  const d=document.createElement('div');
  d.className='fx fx-bitei';
  d.style.left=cx+'%';
  d.style.top =cy+'%';
  d.style.setProperty('--rot', ((Math.random()*24)-12).toFixed(1)+'deg');
  d.style.setProperty('--sc',  (0.9+Math.random()*0.35).toFixed(2));
  d.innerHTML='<i class="up"></i><i class="dn"></i>';
  addFx(d,420);   // 動畫 .3s（ver -764 的 HotD 節奏）＋餘裕
}
// 彈痕（玻璃碎裂）：count 顆，位置隨機。每顆用內嵌 SVG 畫中心孔＋放射裂紋＋環裂。
//   scale＝彈痕放大倍率（config hitFx 可帶，如 Boss 大絕單顆大彈痕 1.6）。
//   ⚠ 放大走 width/height（動畫 keyframe 佔用 transform，不能疊 scale）。
export function spawnBullets(count, randomPos, scale){
  const px = Math.round(120*(scale||1));
  for(let i=0;i<count;i++){
    const d=document.createElement('div');
    d.className='fx fx-bullet';
    const left = randomPos==='pair' ? (24+i*34+Math.random()*18) : randomPos ? (22+Math.random()*56) : 50;   // pair＝左右各一個，不疊在一起（尼莫雙槍）
    const top  = randomPos ? (24+Math.random()*46) : 46;
    d.style.left=left+'%'; d.style.top=top+'%';
    d.style.width=px+'px'; d.style.height=px+'px';
    d.style.margin=(-px/2)+'px 0 0 '+(-px/2)+'px';
    d.style.animationDelay=(i*60)+'ms';
    d.innerHTML = bulletHole();
    addFx(d,600);
  }
}
/* 鈍器受擊：衝擊環（白→暗）＋短促的暗角壓迫。樣式見 style.css 的 .fx-blunt。 */
export function spawnBlunt(scale){
  const px = Math.round(160*(scale||1));
  const d=document.createElement('div');
  d.className='fx fx-blunt';
  d.style.left=(34+Math.random()*32)+'%'; d.style.top=(30+Math.random()*34)+'%';
  d.style.width=px+'px'; d.style.height=px+'px';
  d.style.margin=(-px/2)+'px 0 0 '+(-px/2)+'px';
  addFx(d,520);
}
/* 彈孔（12-22 A.L.「彈孔太粗糙 給gpt生九格 上下左右翻轉就有四倍」）：九格圖隨機一格 × 左右／上下翻轉＝36 種，不連續同一種。大小跟著外層。 */
let holeLast=-1;
export function bulletHole(){ let k; do k=(Math.random()*36)|0; while(k===holeLast); holeLast=k; const t=(k/4)|0;
  return `<i class="bhole" style="background-position:${(t%3)*50}% ${((t/3)|0)*50}%;transform:scale(${k&1?-1:1},${k&2?-1:1})"></i>`; }

/* ---------- 每次點擊的兩個小特效（供 combat.tap 呼叫）---------- */
// 破碎消失：任何被點掉的格子播放破碎動畫
export function shatterCell(cell){ cell.classList.add('shatter'); }
/* 彈殼噴出（ver -808，Ray：「彈殼要有遠近感、飛速旋轉、掉出畫面外，角度幅度轉速隨機」）——
   ⚠ 舊版把彈殼掛在 `.cell`（`overflow:hidden`）上，所以「只在格子裡就消失」。改成掛在
     `document.body`、`position:fixed`（視窗座標，不被任何容器裁）→ 真的飛出畫面。
   遠近感＝飛出瞬間放大（--spop）再縮小（CSS shellEject）；角度/幅度/轉速全隨機。 */
export function ejectShell(cell){
  const r=cell.getBoundingClientRect();
  // side 由「這一格在盤面的哪一邊」決定（左排往左、右排往右，居中隨機）。
  const grid=cell.closest('#grid')||cell.parentNode;
  const gc=grid.getBoundingClientRect();
  const d=(r.left+r.width/2)-(gc.left+gc.width/2);
  const side=Math.abs(d)<4 ? (Math.random()<0.5?-1:1) : (d<0?-1:1);
  shellFrom(r.right-14, r.top+6, side);
}

/* ══ 從**一個點**拋殼（ver -1339，Ray：「BR 的彈殼是要從點擊處飛出，
   不是在盤面飛出」）══ 破防的開火點在敵人身上，殼就從那裡噴。
   ⚠ 左右由「這一點在畫面的哪一半」決定 —— 盤面那一支是拿盤心比，這裡沒有盤面可比。 */
export function ejectShellAt(x, y){
  const vw=window.innerWidth||390;
  const d=x-vw/2;
  shellFrom(x-7, y-7, Math.abs(d)<4 ? (Math.random()<0.5?-1:1) : (d<0?-1:1));
}

/* 拋殼的**唯一**實作（鐵律 8）：位置與左右由呼叫端決定，飛行的樣子只有這一份。 */
function shellFrom(left, top, side){
  const s=document.createElement('div'); s.className='shell';
  s.style.position='fixed'; s.style.left=left+'px'; s.style.top=top+'px';
  // ver -813（Ray：「主武器拋殼直接斜上低角度往兩邊噴就好」）——不再是高拋物線：
  // 直線斜上噴出畫面外。
  const vw=window.innerWidth||390;
  const dx=side*(vw*(0.7+Math.random()*0.5)+150);              // 一定飛出左／右畫面外
  const dy=-(50+Math.random()*140);                            // 斜上「低角度」：只往上一點（相對大 dx）
  const rot=(720+Math.random()*1080)*(Math.random()<0.5?-1:1); // 飛速旋轉（±720~1800°）
  const pop=1.4+Math.random()*0.6;                             // 遠近感：噴出瞬間放大
  s.style.setProperty('--sx', dx.toFixed(0)+'px');
  s.style.setProperty('--sy', dy.toFixed(0)+'px');
  s.style.setProperty('--srot', rot.toFixed(0)+'deg');
  s.style.setProperty('--spop', pop.toFixed(2));
  // 斜上直噴（shellSide）：單調不折返、ease-out 爆發感（不是拋物線，不會回頭往下）。
  s.style.animation='shellSide '+(0.5+Math.random()*0.22).toFixed(2)+'s cubic-bezier(.15,.7,.35,1) forwards';
  document.body.appendChild(s);
  setTimeout(()=>{ if(s.parentNode) s.remove(); }, 950);
}

/* 反擊彈殼（ver -812/-813，Ray）——從**反擊點**(x,y 視窗座標)噴，逐型別大小／顏色
   （opts.sc/sl/shotgun）；兩種軌跡：
     · 船戰（opts.down）＝**直接斜下拋、完全不往上**（直線 shellSide，--sy 正）。
     · 陸戰＝**往旁邊斜上噴、等速不減速、平滑弧線落下**（ver -813，Ray：「不減速不轉折
       畫一個弧落下」）——彈道拋物線由 el.animate 逐格算出、linear 播放：水平等速
       （不減速）、垂直先上後下的重力弧（不轉折）。 */
/* ══ 索菈娜共鬥反擊的飛刀（ver -839，Ray：「發動時從畫面外射出至反擊圈，刀最好能
   做一些變型來做角度變化，每次 3 hits，每 0.2 秒 1 hit」）══
   從畫面外（左右輪替、略低的位置＝索菈娜擲出）直線射向反擊圈：元素 rotate 對齊
   飛行方向（素材刀尖朝下＝方向 +90°），每一刀隨機起點/尺寸/微傾（「變型」），
   走 el.animate（linear＝擲出等速）。**命中那一刻**閃一圈 .dagger-hit 並呼叫
   onHit —— 傷害與命中音的時刻由這裡唯一決定（鐵律 7），呼叫端不自己抓秒數。
   ⚠ 素材是黑底光暈圖，CSS 走 mix-blend-mode:screen（黑自然消失，同星芒那條）。 */
const DAGGER_MS = 150;   // 飛行時間（毫秒）
const KNIFE_MS = 90;     // 索菈娜飛刀（ver -2822，Ray：「飛刀要再快一點」；共鬥那把照舊 DAGGER_MS）
export function throwDagger(x, y, onHit){
  const W=window.innerWidth||390;
  const el=document.createElement('img');
  el.src=asset('vfx_dagger'); el.className='dagger-fly';
  const side=((throwDagger._n=((throwDagger._n||0)+1))%2) ? -1 : 1;   // 左右輪替
  const sx=W/2 + side*(W*0.62+Math.random()*80);
  const sy=y + 260 + Math.random()*160;
  const ang=Math.atan2(y-sy, x-sx)*180/Math.PI;
  const rot=ang-90;                                   // 刀尖朝下＝+90°，轉到飛行方向
  const wob=Math.random()*26-13;                      // 角度變化
  const scl=(0.85+Math.random()*0.35).toFixed(2);
  document.body.appendChild(el);
  try{
    el.animate([
      { transform:'translate('+sx+'px,'+sy+'px) rotate('+(rot+wob)+'deg) scale('+s0+')', opacity:0.85 },
      { transform:'translate('+x+'px,'+y+'px) rotate('+(rot+wob*0.25)+'deg) scale('+scl+')', opacity:1 },
    ], { duration:DAGGER_MS, easing:'linear', fill:'forwards' });
  }catch(_){ el.style.transform='translate('+x+'px,'+y+'px) rotate('+rot+'deg)'; }
  setTimeout(()=>{
    if(el.parentNode) el.remove();
    const hit=document.createElement('div'); hit.className='dagger-hit';
    hit.style.left=x+'px'; hit.style.top=y+'px';
    document.body.appendChild(hit);
    setTimeout(()=>{ if(hit.parentNode) hit.remove(); }, 320);
    { const top=$('top'), t=top && top.getBoundingClientRect(); if(t){ const z=t.width/(top.offsetWidth||t.width)||1; wingHole((x-t.left)/z, (y-t.top)/z); } }   // 飛刀打在火燄翼上也開洞
    if(onHit) onHit();
  }, DAGGER_MS);
}
/* ══⚠⚠⚠ **子彈的火線**（ver -1622，Ray：「點擊方格時有子彈的火線高速射向敵人，
   從點擊方格的位置朝敵人射出，但**圖層在控制面板以下**，所以效果是從控制面板底下
   射出，類似索拉娜飛刀」）══════════════════════════════════════════════════════
   ⚠⚠⚠ **「在控制面板以下」不必動任何 z-index** —— 畫在既有的 `#fxTop` 就是了：
     那一層是 `#top` 的子元素、`overflow:hidden`，而 `#top` 的下緣**就是控制面板的
     上緣**。起點落在盤面（在 `#top` 之外）⇒ 那一段自動被裁掉，看到的正好是
     「從面板底下竄出來」。自己另開一層再去調 z-index，反而會與 `#bottom`
     沒有 `position` 這件事打架（非定位元素永遠畫在定位元素之下）。
   ⚠ 座標一律是 **`#top` 相對**（呼叫端換算好再傳）：這一支不量任何 rect ——
     它每一發都會跑，逐發量 rect 是每一發一次強制重排。
   ⚠ 素材是零：一條帶漸層的細長 div，`mix-blend-mode:screen`（同飛刀與星芒那條）。 */
const TRACER_MS = 90;        // 飛行時間：要「高速」，比飛刀（150）再快一截
const TRACER_LEN = 150;      // streak 的長度（px）；距離不夠時縮短
/* 四支略有變化的飛行聲隨機挑一支（ver -1622，Ray 指定）。
   ⚠⚠ **節流 50ms**：BR（破防彈雨）是連發，不節流會疊成一片白噪音 ——
     而普攻本來就點不到那麼快，所以只有 BR 感覺得到。 */
let bfLast = 0;
/* ══⚠⚠⚠ **飛行音要往後推 0.2 秒**（ver -1626，Ray：「音效前面的飛行音被槍聲吃掉，
   只剩最後的擊中血肉音」）══
   同一拍還有普攻的槍聲，而這一支的**前 0.2 秒正是飛行的咻聲** —— 兩個疊在一起，
   咻聲整段被遮蔽掉，玩家只聽得到後面那一下。往後推就閃開了。
   ⚠⚠ **推的是播放時刻，不是在檔案前面補靜音**：補靜音等於四支檔案都要重做才能改
     這個數字，而且每一發都白解碼 0.2 秒的零。
   ⚠ 節流（下面那 50ms）看的是**發射的時刻**不是播放的時刻 —— 要擋的是「連發疊成
     白噪音」，而那是由發射頻率決定的。 */
const BF_DELAY_MS = 200;
export function bulletsFlySe(){   // export：棺封點棺也要同一支（12-05，鐵律 8）
  const now = (typeof performance!=='undefined' ? performance.now() : Date.now());
  if(now - bfLast < 50) return;
  bfLast = now;
  const k = 'se_bulletsfly' + (1 + ((Math.random()*4)|0));
  setTimeout(()=>{ try{ SFX.play(asset(k), sfxGain(k)); }catch(_){} }, BF_DELAY_MS);
}
/* ══⚠⚠ **怪的中心**（`#top` 相對；ver -1622b，Ray：「火線要有角度，往怪的中心飛」）══
   立繪是 `object-fit:cover` ＋ `object-position:center top` 鋪滿 `#top`，
   身體的重心大約落在**水平正中、垂直四成**的位置。
   ⚠⚠ 火線要射到**同一個點**才會有角度：原本射的是槍火那一點
     （`gunHitOnEnemy` 把格子的相對位置**映射**到敵人身上），而那個映射與格子的
     位置幾乎同相位 ⇒ 每一發都是「從正下方往正上方」，看起來就是沒有角度。
   ⚠ 槍火照舊打在映射那一點（那是**彈著點**，本來就該散開）——
     火線是「從哪裡射出來」，兩件事。 */
const ENEMY_CX = 0.50, ENEMY_CY = 0.40;
/* 立繪在 `#top` 裡大致佔的那一塊（半寬／半高，比例）。
   ⚠ 不逐發去量 `#enemyImg` 的 rect：那是每一發一次強制重排，而立繪的 `fit`
     逐張卡不同（`cover`／`contain`），量到的框也不等於**畫出來的怪**有多大。
     這一組是「怪大概站在哪」的常數，改一個數字就能整體收放。 */
/* ══⚠⚠ **落點：往中心的方向飛，落在立繪範圍內隨機，而且盡量交叉**
   （ver -1624／**-1625 加「交叉」**，Ray：「往怪的中心方向飛，落點在怪的立繪範圍內
   隨機」「**盡量讓火線交叉 大角度**」）══════════════════════════════════════════
   ⚠⚠ **只射正中心是不行的**（-1623 那一版）：每一發都打在同一個點，
     讀起來是雷射筆不是子彈。
   ⚠⚠⚠ **交叉靠「鏡射」不靠亂數**：落點取起點**對中心的另一側**
     （左邊的格子打右半邊、右邊的格子打左半邊）—— 亂數只會讓角度忽大忽小，
     鏡射才保證**每一發都穿過中線**，連著幾發就自然交叉成網。
   ⚠ 再把起點**往外推**（`SPREAD`）：起點在 `#top` 之外、本來就被裁掉，
     所以往外推只會讓**看得見的那一段**更斜，不會露出破綻。
   ⚠ 亂數（三角分佈，中心密）留著當抖動，讓同一格連點不會是同一條線。 */
const ENEMY_RX = 0.26, ENEMY_RY = 0.28;
const MIRROR = 0.95;   // 鏡射的強度（1＝完全對稱）
const SPREAD = 1.45;   // 起點往外推的倍率（只影響看得見那一段的斜度）
/* ══⚠⚠⚠ **落點貼著「畫面上真的那一格圖」**（ver -2500，Ray：「動畫化以後子彈常常打不到影像上，
   看起來像一直沒打中」）══ 上面那組常數是「怪大概站在哪」—— 待機／攻擊動檔、站遠（far）、空戰漂移
   一來，怪就不在那一塊了。現在：
   ① 找出此刻**看得見的那一個元素**（攻擊動檔 → 待機格 → 立繪本體），用它的 rect（含 scale／translate／transform）
   ② 立繪本體要再換算 object-fit／object-position，拿到**圖真正畫在哪**
   ③ 照舊的鏡射＋抖動在那個框裡挑一點，再**吸到最近的不透明像素**（每一張圖縮成 48 格的遮罩，依 src 快取）
   ⚠ 量不到（沒圖、還沒解碼、透明遮罩取不到）就退回舊的常數，行為不變。 */
const impMask=new Map();   // src → { w, h, on:Uint8Array, pts:[[gx,gy]…] }
const IMP_G=48;
function maskOf(img){
  const src=img.currentSrc || img.src; if(!src || !img.naturalWidth) return null;
  let m=impMask.get(src); if(m!==undefined) return m;
  try{
    const ar=img.naturalWidth/img.naturalHeight, gw=ar>=1?IMP_G:Math.max(8,Math.round(IMP_G*ar)), gh=ar>=1?Math.max(8,Math.round(IMP_G/ar)):IMP_G;
    const c=document.createElement('canvas'); c.width=gw; c.height=gh; const x=c.getContext('2d', { willReadFrequently:true });
    x.drawImage(img,0,0,gw,gh); const d=x.getImageData(0,0,gw,gh).data, pts=[];
    for(let i=0;i<gw*gh;i++) if(d[i*4+3]>90) pts.push(i);
    m = pts.length>=6 ? { w:gw, h:gh, pts } : null;
  }catch(_){ m=null; }
  if(impMask.size>400) impMask.clear();
  impMask.set(src, m); return m;
}
function visibleEnemyEl(){
  if(flock){ const a=flockAlive(); return a.length ? a[(Math.random()*a.length)|0].im : null; }   // 空戰編隊：挑一隻還在飛的
  for(const el of [clipEl, idleEl, $('enemyImg')]){
    if(!el || !el.isConnected || !el.naturalWidth) continue;
    const cs=getComputedStyle(el); if(cs.visibility==='hidden' || cs.display==='none' || +cs.opacity<0.2) continue;
    return el;
  }
  return null;
}
/* 圖真正畫在哪（#top 相對）：object-fit 只有立繪本體有；動檔格子的 box 就是圖本身。 */
function drawnRect(el, tr){
  const r=groundShadow.pictureRect(el); let L=r.left-tr.left, T=r.top-tr.top, W=r.width, H=r.height;   // 逐格裁邊的格要扣掉 padding
  const cs=getComputedStyle(el), fit=cs.objectFit, iw=el.naturalWidth, ih=el.naturalHeight;
  if((fit==='cover' || fit==='contain') && iw && ih){
    const s = fit==='cover' ? Math.max(W/iw, H/ih) : Math.min(W/iw, H/ih), dw=iw*s, dh=ih*s;
    const pos=(cs.objectPosition||'50% 50%').split(/\s+/), pc=v=> /%$/.test(v) ? parseFloat(v)/100 : (v==='left'||v==='top') ? 0 : (v==='right'||v==='bottom') ? 1 : 0.5;
    const px=pc(pos[0]||'50%'), py=pc(pos[1]||'50%');
    L+= (W-dw)*px; T+=(H-dh)*py; W=dw; H=dh;
  }
  return { L, T, W, H };
}
/* ══ 只准打某個部位（config 的 ENEMY_AIM；12-29 A.L.「射擊目標是雙翼 不可以射到安雅」）══
   `aimSpot(tx)` → `#top` 相對的一點 {x,y}（給 tx 就在幾個候選裡挑橫向最接近的，保留「由對側射過去」的手感）；沒有這張表的怪回 null。 */
function aimBoxRect(){ const P=!groupCard && ENEMY_AIM[imgStem(curCard()||{})], im=$('enemyImg'); if(!P || !im) return null;
  const c=(idleJ && idleJ.canvas) || [1536,1024], r=idleBox({ canvas:c }); return r && r.width>4 ? { P, r } : null; }
export function aimSpot(tx){
  const A=aimBoxRect(), top=$('top'); if(!A || !top) return null; const W=top.clientWidth, H=top.clientHeight; let best=null, bd=1e18;
  for(let k=0,n=0;k<30 && n<(tx==null?1:4);k++){ const p=A.P[(Math.random()*A.P.length)|0], x=A.r.left+(p[0]+Math.random()*12-6)/1000*A.r.width, y=A.r.top+(p[1]+Math.random()*16-8)/1000*A.r.height;
    if(x<6 || y<6 || x>W-6 || y>H-6) continue; n++; const d=tx==null ? 0 : Math.abs(x-tx); if(d<bd){ bd=d; best={ x, y }; } }
  return best; }
/* 同上，視窗座標（反擊、飛刀用） */
export function aimSpotClient(){ const p=aimSpot(), top=$('top'); if(!p) return null; const t=top.getBoundingClientRect(), z=t.width/(top.offsetWidth||t.width)||1; return { x:t.left+p.x*z, y:t.top+p.y*z, r:3*z }; }
/* ══ 火燄翼被射穿（12-29 A.L.「被射中的翅膀要有彈孔然後又消失 像火燄被射穿」）══
   打在翼上的那一點開一個歪圓的洞（真的看得到背景：怪那一層的 mask 挖掉、邊緣羽化）、洞緣一圈旋渦火絲，撐一下之後邊捲邊補回來。
   座標記在立繪畫布上，換格／換動作片時照樣跟著。同時最多 6 個（再多就收掉最舊的）；沒有洞就不跑、mask 拿掉。 */
const HOLE_OPEN=80, HOLE_HOLD=240, HOLE_END=430, HOLE_STEP=1000/12;   // HOLE_STEP：一秒 12 格的手繪節奏（12-29 A.L.「圓得太規整 幀率也太高」）
let wHoles=[], wHoleRaf=0, wHoleEl=null;
export function wingHole(x, y){
  const A=aimBoxRect(); if(!A) return; const u=(x-A.r.left)/A.r.width*1000, v=(y-A.r.top)/A.r.height*1000;
  if(!A.P.some(p=>Math.abs(p[0]-u)<34 && Math.abs(p[1]-v)<50)) return;                      // 不是打在翼上（點錯打空的那種）就不開洞
  const c=document.createElement('canvas'); c.className='wing-hole';
  wHoles.push({ u, v, R:0.042+Math.random()*0.012, rot:Math.random()*6.28, sp:(Math.random()*SWIRL_N)|0, flip:Math.random()<0.5?-1:1,
    L:Array.from({length:5},(_,n)=>{ if(!n) return [0,0,0.74,0.64]; const a=(n+Math.random()*0.9)/4*6.28, o=0.38+Math.random()*0.42; return [Math.cos(a)*o, Math.sin(a)*o, 0.3+Math.random()*0.42, 0.3+Math.random()*0.42]; }), c, t0:performance.now() }); while(wHoles.length>6) wHoles.shift().c.remove();   // R＝洞的半徑（立繪寬的比例）
  if(!wHoleRaf) wHoleRaf=requestAnimationFrame(wingHoleTick);
}
/* 洞緣的旋渦（12-29 A.L.「應該是圓型 周圍有一點旋渦羽化」）：幾道由外往內捲的紫燄絲，兩端淡掉。畫一次重複用，每個洞只轉它、縮放它。洞的半徑＝SWIRL 的 1/4。 */
const SWIRL=160, SWIRL_N=4, swirlC=[];   // 四張長得不一樣的，每個洞隨機一張
function swirlSprite(i){ if(swirlC[i]) return swirlC[i]; const rj=(a,b)=>a+Math.random()*(b-a), c=swirlC[i]=document.createElement('canvas'); c.width=c.height=SWIRL; const g=c.getContext('2d'), R=SWIRL/4; g.translate(SWIRL/2,SWIRL/2); g.lineCap='round';
  const arm=(a0,r0,r1,sweep,w,col,al)=>{ const N=26; g.strokeStyle=col; for(let n=0;n<N;n++){ const f=n/N, f2=(n+1.2)/N, e=Math.sin(Math.PI*f), p=q=>{ const r=(r0+(r1-r0)*Math.pow(q,1.3))*R, a=a0+sweep*q; return [Math.cos(a)*r,Math.sin(a)*r]; };
    g.globalAlpha=al*e; g.lineWidth=Math.max(0.6,w*R*e); g.beginPath(); g.moveTo(...p(f)); g.lineTo(...p(f2)); g.stroke(); } };
  for(let n=0;n<6;n++){ const a=(n+rj(-0.4,0.4))/6*Math.PI*2, i0=rj(0.45,0.95), o=rj(1.35,1.95), sw=rj(1.0,2.5), w=rj(0.6,1.4);   // 長短、粗細、起點、捲幅各不相同
    arm(a,i0,o,sw,0.24*w,'#8a10e8',0.5); arm(a+0.1,i0+0.06,o*0.93,sw*0.9,0.12*w,'#d25cff',0.8); if(n%3===0) arm(a+0.18,i0+0.12,o*0.82,sw*0.75,0.045*w,'#f3c8ff',0.55); }
  return c; }
function wingHoleTick(){
  wHoleRaf=0; const now=performance.now(), A=aimBoxRect(), top=$('top'), el=A && visibleEnemyEl();
  wHoles=wHoles.filter(h=>{ const live=A && now-h.t0<HOLE_END; if(!live) h.c.remove(); return live; });
  if(wHoleEl && (wHoleEl!==el || !wHoles.length)){ for(const k of ['webkitMaskImage','maskImage','maskComposite']) wHoleEl.style[k]=''; wHoleEl=null; }
  if(!wHoles.length) return; wHoleRaf=requestAnimationFrame(wingHoleTick); if(!el) return;
  const t=top.getBoundingClientRect(), z=t.width/(top.offsetWidth||t.width)||1, r=el.getBoundingClientRect(), kx=el.offsetWidth/(r.width||1), ky=el.offsetHeight/(r.height||1), G=[], BW=Math.min(A.r.width, top.clientWidth*1.05);   // 洞的大小照敵窗寬，不跟著超寬的圖放大（紫黑之翼）
  for(const h of wHoles){
    const st=Math.floor((now-h.t0)/HOLE_STEP), a=st*HOLE_STEP, w=(n,k)=>Math.sin(st*2.4+n*1.9+h.rot*k)*0.07, x=A.r.left+h.u/1000*A.r.width, y=A.r.top+h.v/1000*A.r.height, q=Math.max(0,(a-HOLE_HOLD)/(HOLE_END-HOLE_HOLD));
    const gr=a<HOLE_OPEN ? 0.7 : 1-q*q*(3-2*q), R=h.R*BW*gr, S=Math.ceil(h.R*BW*4), d=Math.min(2, window.devicePixelRatio||1);
    if(R>0.5) h.L.forEach((l,n)=>G.push(`radial-gradient(ellipse ${(R*(l[2]+w(n,1))*1.3*z*kx).toFixed(1)}px ${(R*(l[3]+w(n,2))*1.3*z*ky).toFixed(1)}px at ${((t.left+(x+l[0]*R)*z-r.left)*kx).toFixed(1)}px ${((t.top+(y+l[1]*R)*z-r.top)*ky).toFixed(1)}px, transparent 50%, rgba(0,0,0,.35) 72%, #000 100%)`));   // 五個大小不一、偏心的軟橢圓疊成一個歪的洞，每一格輪廓微微變
    /* 掛在怪那一層正後面 ⇒ 光束那類前景蓋得住它；補回來時越捲越快、跟著洞縮小 */
    const c=h.c, g=c.getContext('2d'); if(c.parentNode!==el.parentNode) el.after(c); c.style.zIndex=getComputedStyle(el).zIndex;
    if(c.width!==S*d){ c.width=c.height=S*d; c.style.width=c.style.height=S+'px'; } c.style.left=(x-S/2)+'px'; c.style.top=(y-S/2)+'px';
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,c.width,c.height); g.translate(c.width/2,c.height/2); g.scale(h.flip*(1+w(7,1)), 1+w(8,2)); g.rotate(h.rot-a/170-q*q*2.4); g.globalAlpha=1-Math.max(0,q-0.55)/0.45; const D=R*4*d; g.drawImage(swirlSprite(h.sp),-D/2,-D/2,D,D);
  }
  if(G.length){ const s=G.join(','); el.style.webkitMaskImage=s; el.style.maskImage=s; el.style.maskComposite='intersect'; }
  wHoleEl=el;
}
export function enemyImpact(sx, w, h){
  const j=()=> (Math.random()+Math.random()-1);              // −1~1，中心密
  { const p=aimSpot(w*(ENEMY_CX - (sx - w*ENEMY_CX)/w*MIRROR)); if(p) return p; }   // 只准打某個部位的怪
  /* 群戰：子彈只往**還站著的人**身上打（ver -3021，Ray：「子彈都要往有敵人的方向打，不要射向沒有敵人的位置」）——
     同 BR 瞄準點那一支（groupBodyPoint，鐵律 7）；取幾個候選點挑最接近鏡射方向的那一個，保留「由對側射過去」的手感。
     ⚠ 點錯（miss）不走這裡：那一發本來就是打空的。 */
  if(groupCard){ const tx=w*(ENEMY_CX + ENEMY_RX*Math.max(-1, Math.min(1, -(sx - w*ENEMY_CX)/w*MIRROR/ENEMY_RX))*0.75);
    let best=null, bd=1e18;
    for(let k=0;k<10 && !(best && k>=4);k++){ const p=groupBodyPoint(); if(!p) continue; const x=p.l/100*w, d=Math.abs(x-tx); if(d<bd){ bd=d; best={ x, y:p.t/100*h }; } }
    if(best) return best; }
  try{
    const el=visibleEnemyEl(), top=$('top');
    const m=el && maskOf(el);
    if(el && m && top){
      const R=drawnRect(el, top.getBoundingClientRect());
      if(R.W>4 && R.H>4){
        /* 鏡射＋抖動，換到「圖」的框（不是整個 #top） */
        const cx=R.L+R.W/2, off=(sx-w*ENEMY_CX)/w, bx=Math.max(-1, Math.min(1, -off*MIRROR/ENEMY_RX));
        const tx=cx+R.W*0.36*(bx*0.75+j()*0.25), ty=R.T+R.H*(0.45+0.30*j());
        /* 吸到最近的不透明格（只在 #top 看得到的範圍內） */
        const fl=parseFloat(String(getComputedStyle(el).scale||'1').split(' ')[0])<0;   // fit.flip／漂移的翻轉：遮罩要鏡射
        const fx=px=> fl ? m.w-1-px : px;
        const gx=(tx-R.L)/R.W*m.w, gy=(ty-R.T)/R.H*m.h, cw=R.W/m.w, ch=R.H/m.h;
        let best=-1, bd=1e18;
        for(const i of m.pts){ const px=fx(i%m.w), py=(i/m.w)|0, X=R.L+(px+0.5)*cw, Y=R.T+(py+0.5)*ch;
          if(X<4 || X>w-4 || Y<4 || Y>h-4) continue;
          const d=(px+0.5-gx)**2+(py+0.5-gy)**2; if(d<bd){ bd=d; best=i; } }
        if(best>=0){ const px=fx(best%m.w), py=(best/m.w)|0;
          return { x:R.L+(px+0.5+j()*0.35)*cw, y:R.T+(py+0.5+j()*0.35)*ch }; }
      }
    }
  }catch(_){}
  const off=(sx - w*ENEMY_CX)/w;                             // 起點離中線多遠（比例）
  const bx=Math.max(-1, Math.min(1, -off*MIRROR/ENEMY_RX));  // 鏡射到另一側，夾在框內
  return { x:w*(ENEMY_CX + ENEMY_RX*(bx*0.75 + j()*0.25)),
           y:h*(ENEMY_CY + ENEMY_RY*j()) };
}
/* 起點往外推（見上）：回傳推過之後的 x。 */
export function tracerOrigin(sx, w){ return w*ENEMY_CX + (sx - w*ENEMY_CX)*SPREAD; }
/* ══⚠⚠⚠ **船戰的副武器會拉煙**（ver -1653，Ray：「船戰用的副武器除了火線，還要拉煙，
   軌跡速度同火線然後往左上或右上飄散，**每一場只會有左上或右上其中一個方向**」）══
   ⚠⚠ **方向是「這一場」的性質，不是每一發各擲一次**：一場之內所有的煙往同一邊飄，
     讀起來才是「風從那一邊吹」；逐發重擲會變成一團亂噴（同鐵律 7 的精神：
     那是一個量，只在一個時刻決定）。
   ⚠ 擲的時刻＝`setEnemy`（「換了一隻怪」的唯一時刻，鐵律 9）——
     船戰本來就是一隻一場，所以「每一場一個方向」是它天生的結果。
   ⚠ 只有**船戰**才拉煙（`state.shipBattle`）：陸戰的副武器沒有這回事。 */
let smokeDir = 1;                       // +1＝往右上　−1＝往左上
export function rollSmokeDir(){ smokeDir = (Math.random()<0.5) ? -1 : 1; }
/* ⚠⚠ ver -1733（Ray：「煙機槍降成三條頭中尾出，霰彈就一條大的就好，blur 拿掉看看效果」）——
   -1732 量到一次機槍反擊半秒內 56 團帶 blur 的煙（8 發 × 7 團），是火線那一組最貴的東西。
   · 機槍／步槍：**三團**，頭、中、尾（f＝0.12／0.5／0.88）
   · 霰彈（`vfx:'burst'`）：**一團大的**在軌跡中段，而且 50ms 節流 —— 六顆彈丸同一個 tick 打出去，
     不節流就是六團疊在同一處
   · blur 在 CSS 拿掉（`.tracer-smoke`／`.muzzle-smoke`），漸層本來就是軟邊。 */
let trailLast = 0;
function trailSmoke(host, sx, sy, tx, ty, vfx){
  if(!state.shipBattle) return;
  const burst = (vfx==='burst');
  if(burst){
    const now = (typeof performance!=='undefined' ? performance.now() : Date.now());
    if(now - trailLast < 50) return;
    trailLast = now;
  }
  const FS = burst ? [0.5] : [0.12, 0.5, 0.88];
  for(let i=0;i<FS.length;i++){
    const f=FS[i];
    const el=document.createElement('i');
    el.className='tracer-smoke';
    el.style.setProperty('--x', (sx+(tx-sx)*f).toFixed(1)+'px');
    el.style.setProperty('--y', (sy+(ty-sy)*f).toFixed(1)+'px');
    el.style.setProperty('--sz', (burst ? (44+Math.random()*30) : (16+Math.random()*22)).toFixed(0)+'px');
    /* 飄散：往左上或右上（這一場固定），再各自加一點抖動。 */
    el.style.setProperty('--dx', (smokeDir*(34+Math.random()*46)).toFixed(0)+'px');
    el.style.setProperty('--dy', (-46-Math.random()*54).toFixed(0)+'px');
    /* ⚠ 出現的時刻**跟著火線走**（Ray：「軌跡速度同火線」）：
       第 i 團在火線飛到那裡的那一刻才冒出來。 */
    el.style.setProperty('--d', (f*TRACER_MS).toFixed(0)+'ms');
    el.style.setProperty('--t', (900+Math.random()*700).toFixed(0)+'ms');
    host.appendChild(el);
    setTimeout(()=>{ if(el.parentNode) el.remove(); }, TRACER_MS+1800);
  }
}
/* 最後一條火線的幾何（ver -1654）：硝煙要冒在**它竄出面板的那一點**，
   而那一點只有射出來的那一支知道。⚠ 只是個把手，不是狀態 —— 用完就被下一發蓋掉。 */
let lastShot = null;
/* ══⚠⚠⚠ **步槍的硝煙**（ver -1654，Ray：「步槍開槍加上硝煙效果」）══
   冒在火線**穿出控制面板上緣的那一點**（＝玩家看得到的第一格），往上慢慢散開。
   ⚠⚠ 與船戰那條「拉煙」是兩件事，不要混：
     · 拉煙（-1653）＝沿著**整條軌跡**撒、往固定的一邊飄、**只有船戰的副武器**
     · 硝煙（這一支）＝只在**槍口那一點**一團、往上散、**只有步槍**（每一場都有）
   ⚠ 步槍是一發一響的爆發型：一發就一團，量要夠大才看得出是硝煙而不是雜訊。 */
let smokeLast = 0;
export function muzzleSmoke(k){
  const host=$('fxTop'); if(!host || !lastShot) return;
  /* ══⚠⚠ **節流 50ms**（ver -1655）══ 機槍逐發、散彈逐顆都會叫這一支 ——
     散彈的六顆在**同一個 tick** 打出去，不節流就是六團疊在同一個地方（而且是
     六倍的 DOM）。節流之後：散彈一團、機槍每五十毫秒一團，讀起來才是「一股煙」。
     ⚠ 鐵律 12：這是每一發都會跑的特效，手機上的成本要壓在這裡，不是事後再調。 */
  const now = (typeof performance!=='undefined' ? performance.now() : Date.now());
  if(now - smokeLast < 50) return;
  smokeLast = now;
  const r=host.getBoundingClientRect();
  const { sx, sy, tx, ty } = lastShot;
  /* 線段與下緣（y=r.height）的交點；起點本來就在下緣之外，所以一定交得到。 */
  const f = (sy===ty) ? 1 : Math.max(0, Math.min(1, (r.height-sy)/(ty-sy)));
  const px = sx+(tx-sx)*f, py = r.height;
  /* ⚠⚠ **`k` ＝這一槍的份量**（ver -1655，Ray：「普攻也加煙，步槍跟高爆砲加大煙」）：
     團數與大小一起乘 —— 只放大不加團會變成「一顆大氣球」，只加團不放大看不出差別。
     · 普攻（雙槍）k≈0.55 ⇒ **1 團**小的（ver -1790 由 3 團減下來）：它**每一下都會響**，份量要壓得住。
     · 爆發型（陸戰萊福槍／船戰高爆砲，同一支 `vfx:'single'`）k≈1.6 ⇒ 7 團大的。
     ⚠ 機槍與散彈**刻意不冒**：逐發／逐顆都冒的話整個畫面都是煙（同 -1654 的理由）。 */
  const kk = (k==null ? 1 : k);
  /* ⚠⚠ ver -1790（Ray：「戰鬥仍然大發熱」）：**普攻（k<1）一下只冒一團** ——
     舊式 round(5×0.55)＝3 團，每點一下三團、每團活 1.1~1.8 秒，整場戰鬥畫面上
     一直維持十幾團在動。爆發型（k≈1.6 ⇒ 8 團）不變：它一發一響，份量要夠。 */
  const n  = kk<1 ? 1 : Math.round(5*kk);
  for(let i=0;i<n;i++){
    const el=document.createElement('i');
    el.className='muzzle-smoke';
    el.style.setProperty('--x', (px+(Math.random()*26-13)).toFixed(1)+'px');
    el.style.setProperty('--y', (py-Math.random()*10).toFixed(1)+'px');
    el.style.setProperty('--sz', ((30+Math.random()*34)*kk).toFixed(0)+'px');
    el.style.setProperty('--dx', ((Math.random()*44-22)*kk).toFixed(0)+'px');
    el.style.setProperty('--dy', ((-52-Math.random()*48)*kk).toFixed(0)+'px');
    el.style.setProperty('--d', (Math.random()*90).toFixed(0)+'ms');
    el.style.setProperty('--t', (1100+Math.random()*700).toFixed(0)+'ms');
    host.appendChild(el);
    setTimeout(()=>{ if(el.parentNode) el.remove(); }, 2100);
  }
}
export function fireTracer(sx, sy, tx, ty, slowMs){   // slowMs：PERFECT CRITICAL 子彈時間的飛行毫秒（ver -3048，外觀照舊、只是飛得慢），沒給＝照常
  const host=$('fxTop'); if(!host) return;
  lastShot = { sx, sy, tx, ty };
  const dx=tx-sx, dy=ty-sy;
  const dist=Math.hypot(dx,dy) || 1;
  const ang=Math.atan2(dy,dx)*180/Math.PI;
  const len=Math.min(TRACER_LEN, dist);
  const ux=dx/dist, uy=dy/dist;
  const el=document.createElement('i');
  el.className='tracer';
  el.style.width=len+'px';
  host.appendChild(el);
  /* 尾端從起點出發、頭端在終點收尾 ⇒ 平移的終點要退掉一個 streak 的長度。 */
  const a='translate('+sx+'px,'+sy+'px) rotate('+ang+'deg)';
  const b='translate('+(tx-ux*len)+'px,'+(ty-uy*len)+'px) rotate('+ang+'deg)';
  try{
    el.animate([{ transform:a, opacity:0.35 },
                { transform:b, opacity:1 }],
               { duration:slowMs||TRACER_MS, easing:slowMs?'linear':'cubic-bezier(.2,.7,.4,1)', fill:'forwards' });
  }catch(_){ el.style.transform=b; }
  setTimeout(()=>{ if(el.parentNode) el.remove(); }, (slowMs||TRACER_MS)+60);
  if(ENEMY_AIM[imgStem(curCard()||{})]) setTimeout(()=>wingHole(tx, ty), slowMs||TRACER_MS);   // 火燄翼被射穿
  bulletsFlySe();
}
/* ══⚠⚠ **朝「視窗上的某一點」射一條火線**（ver -1652，Ray：「機槍反擊按發數射火線，
   散彈槍也是按發數射，但散射一點，步槍就一發」）══
   反擊沒有盤面格子可當起點 —— 起點取**面板底下、對中線鏡射的那一側**（同 -1625
   的作法），所以左右會交叉、而且被 `#fxTop` 的 `overflow:hidden` 裁成「從面板下竄出」。
   ⚠⚠ **「幾發」不在這裡決定**：呼叫端（`weapon.mzHit`）本來就是**一發一次**
     —— 機槍逐發、散彈逐顆、狙擊一發，三種的發數與散佈全部沿用既有那一份
     （鐵律 7：不要在這裡再判一次武器類別）。
   ⚠ 吃**視窗座標**（與 `muzzleAtPoint` 同一組），換算成 `#fxTop` 相對在這裡做。 */
export function fireTracerAt(clientX, clientY, vfx){
  const host=$('fxTop'); if(!host) return;
  const r=host.getBoundingClientRect();
  const tx=clientX-r.left, ty=clientY-r.top;
  const cx=r.width*ENEMY_CX;
  const sx=tracerOrigin(cx + (cx-tx)*MIRROR, r.width);   // 鏡射到另一側
  const sy=r.height*1.55;                                // 起點在面板底下（會被裁掉）
  /* ⚠⚠⚠ **拉煙只掛在這一支**（ver -1653，Ray：「**船戰用的副武器**除了火線，
     還要拉煙」）—— `fireTracer` 是共用入口，普攻與 BR 也在用，而那兩者是
     **主武器**（迦尼米德雙槍）。掛在那裡等於每一發普攻都在冒煙。 */
  trailSmoke(host, sx, sy, tx, ty, vfx);   // vfx：哪一種副武器（決定幾團煙，ver -1733）
  fireTracer(sx, sy, tx, ty);
}
/* ══ BR（破防彈雨）的火線：**從演出畫面兩側隨機高度射出**（ver -1622，Ray 指定）══
   ⚠ 盤面那時沒有格子可點（BR 打的是敵人身上），所以起點不是「哪一格」，
     是畫面兩側 —— 左右隨機、高度隨機，打向被點的那一點。 */
export function fireTracerSide(tx, ty){
  const host=$('fxTop'); if(!host) return;
  const r=host.getBoundingClientRect();
  const left=Math.random()<0.5;
  const sx=left ? -40 : r.width+40;
  const sy=Math.random()*r.height;
  fireTracer(sx, sy, tx, ty);
}
export function ejectCounterShell(x, y, opts){
  opts = opts || {};
  const s=document.createElement('div'); s.className='shell'+(opts.shotgun?' shotgun':'');
  s.style.position='fixed'; s.style.left=(x-8)+'px'; s.style.top=(y-8)+'px';
  if(opts.sc!=null) s.style.setProperty('--sc', String(opts.sc));
  if(opts.sl!=null) s.style.setProperty('--sl', String(opts.sl));   // 只拉長長邊（爆發型 1.3×）
  const H=window.innerHeight||760;
  // 方向：opts.dir 指定就用它（連射型陸戰一律往右＝+1，ver -814），否則隨機。
  const dir=(opts.dir!=null) ? opts.dir : (Math.random()<0.5?-1:1);
  const rot=(540+Math.random()*900)*(Math.random()<0.5?-1:1);
  const pop=1.4+Math.random()*0.6;
  const dyDown=(H-y)+90+Math.random()*180;               // 一路往下落出畫面外

  if(opts.down){
    // 船戰：直接斜下拋，完全不往上——直線 shellSide、--sy 為正。
    s.style.setProperty('--sx', (dir*(100+Math.random()*180)).toFixed(0)+'px');
    s.style.setProperty('--sy', dyDown.toFixed(0)+'px');
    s.style.setProperty('--srot', rot.toFixed(0)+'deg');
    s.style.setProperty('--spop', pop.toFixed(2));
    s.style.animation='shellSide '+(0.55+Math.random()*0.28).toFixed(2)+'s cubic-bezier(.2,.65,.4,1) forwards';
    document.body.appendChild(s);
    setTimeout(()=>{ if(s.parentNode) s.remove(); }, 1250);
    return;
  }

  // 陸戰：彈道拋物線——往旁邊斜上噴（水平等速）＋重力弧落下。
  const sx=dir*(120+Math.random()*150);                  // 往旁邊（水平總位移，等速）
  const apexUp=55+Math.random()*70;                      // 斜上 launch 的頂高
  const fa=0.30;                                         // 頂點落在 30% 行程
  const A=(fa*dyDown + apexUp)/(fa*(1-fa));              // y(f)=A f²+B f 過 (0,0)(fa,-apexUp)(1,dyDown)
  const B=dyDown-A;
  const N=18, frames=[];
  for(let i=0;i<=N;i++){
    const f=i/N;
    const tx=(f*sx).toFixed(1);
    const ty=(A*f*f+B*f).toFixed(1);
    const rz=(f*rot).toFixed(0);
    const sc=(f<0.18 ? 0.8+(pop-0.8)*(f/0.18) : pop+(0.55-pop)*((f-0.18)/0.82)).toFixed(3);
    const op=(f<0.72 ? 1 : 1-(f-0.72)/0.28*0.65).toFixed(2);
    frames.push({transform:`translate(${tx}px,${ty}px) rotate(${rz}deg) scale(${sc})`, opacity:op});
  }
  s.style.animation='none';
  document.body.appendChild(s);
  const anim=s.animate(frames, {duration:(880+Math.random()*260), easing:'linear', fill:'forwards'});
  anim.onfinish=()=>{ if(s.parentNode) s.remove(); };
  setTimeout(()=>{ if(s.parentNode) s.remove(); }, 1400);
}

/* ---------- 立繪載入 ----------
 *  一律走 ASSETS 鑰匙（en.image → resources/*）。
 *  註：舊版（含 reference 原型）會先探測外部目錄 assets/enemy/<imageBase>/portrait.<ext>
 *  四種副檔名，失敗才回退到 ASSETS。本專案圖全在 resources/、無 assets/ 目錄，
 *  那四次探測必然 404（每次換敵各噴四個無效請求），且結果永遠等於 fallback → 已移除。
 *  CLAUDE.md §5 也指定統一走 resources/ 新結構。 */
/* ══ 敵人立繪的**時段差分**（ver -423，Ray：「上午下午用 day、晚上用 night、
   黃昏黎明用 dd」）══════════════════════════════════════════════════════
   卡上的 `image` 可以是字串（一張）或 `{day, dd, night}`（三張）。
   ⚠⚠ **時段 → 槽的對應只有這一處**（鐵律 7）：`clock.band()` 出的是
     `Dawn/Day/Dusk/night/midnight`，這裡把黎明與黃昏併成 `dd`、深夜併進 `night`。
   ⚠ 缺哪一張就往 `day` 退，`day` 也沒有就取物件裡的第一個 —— 不要讓立繪變空白。 */
/* 這一場的時段（ver -2951）：飛行交棒鎖住的那一個優先（state.battleBand，整場不變），沒有才問時鐘。
   ⚠ 戰鬥端凡是「依時段挑圖」一律問這一支，不要直接 `clock.band()`（鐵律 7）。 */
export function battleBand(){ return state.battleBand || clock.band(); }
/* 天空背景照鎖住的時段換差分（ver -2951）：`sky_<名>` 或 `sky_<名>_<時段>` → `sky_<名>_<這一場的時段>`。
   只在有鎖（飛行交棒）時換 —— 沒鎖（RUSH 指定的天空、測試戰）照卡上那一張。三族天空四時段都齊（dawn/day/dusk/night）。 */
const SKY_BAND={ Dawn:'dawn', Day:'day', Dusk:'dusk', night:'night', midnight:'night' };
function skyForBand(nm){
  if(!state.battleBand || !nm) return nm;
  const m=/^(sky_[a-z]+?)(?:_(?:dawn|day|dusk|night))?$/i.exec(nm); if(!m) return nm;
  return m[1]+'_'+(SKY_BAND[state.battleBand]||'day');
}
/* 這一隻的戰鬥背景（檔名）—— 只有這一支在算（鐵律 7）：setEnemy 掛上去、preloadBattleCard 先暖。
   `bb`＝登艦戰帶過來的時段（boardBand）。優先序：戰鬥卡 bg → 卡上 bgLock → 城鎮那一格（state.battleBg）→ bgBand＋時段 → 天空鎖交棒時段。 */
function battleBgNameOf(en, bb){
  /* 卡上 `bgBand`（ver -2576，登艦戰甲板四時段）：基底名＋現在的時段（dawn／day／dusk／night，深夜用 night）。 */
  const bandBg = en.bgBand ? en.bgBand+'_'+(bb || SKY_BAND[battleBand()] || 'day') : '';
  /* 戰鬥卡的 `bg`（ver -2851，夢境戰 cap_dream 的專用背景）：**這一場**一定用它，蓋過敵人卡與城鎮那一格 ——
     寫在戰鬥卡不寫在敵人卡，因為同一張敵人卡（faceless）也是挑戰模式的第一隻，那邊不該跟著換。 */
  const sbC = (state.scriptRun && state.scriptBattleId && (GAME_CONFIG.battles||{})[state.scriptBattleId]) || {};
  const sbBg = (sbC.bgBy && sbC.bgBy[state.currentEnemyKey]) || sbC.bg || '';   // `bgBy:{敵人卡:背景}`＝車輪戰逐隻指定（12-18 Boss 震盤車輪；沒寫的那隻吃自己卡上的 bg）
  return sbBg || (en.bgLock && en.bg) || state.battleBg || bandBg || skyForBand(en.bg) || '';   // 天空背景鎖交棒時段（ver -2951）；卡上 bgLock：這一場一定用自己的背景（ver -2524）
}
export function enemyImage(en){
  if(portraitOverride && en && en===curCard() && portraitOverride.key===state.currentEnemyKey)
    return portraitOverride.src;   // NI 換上的立繪（見 swapPortrait）
  const im = en && en.image;
  if(!im) return '';
  if(typeof im === 'string') return asset(im);
  const b = battleBand();
  const slot = (b==='Day') ? 'day' : (b==='night'||b==='midnight') ? 'night' : 'dd';
  const key = im[slot] || im.day || im[Object.keys(im)[0]];
  return asset(key);
}
/* ══⚠⚠ 顯形：**背景先出，怪才從背景裡解析出來**（ver -588，Ray：「戰鬥中讓背景
   先出，怪快速淡入」）══════════════════════════════════════════════════════
   `setEnemy` 已經先把 `#top` 的底圖擺好了（那一段在這一支之前），所以這裡只要
   讓立繪**晚一拍**再起 —— 演出本身在 CSS 的 `enemy-rise`（失焦去彩 → 收斂成焦）。
   ⚠ 要等**圖真的載到**才起（`onload`）：沒載到就播動畫，前半段是在演一張空圖。
     已經在快取裡時 `complete` 是真的，直接起。
   ⚠ 每次都要先把 class 拿掉再重加（`offsetWidth` 強制重排），不然連戰換第二隻時
     class 已經在身上、動畫不會重播。
   ⚠ `enemy-purge`（上一隻的淨化）也要一起清 —— 不清的話新的一隻會頂著
     「被抹掉一半」的遮罩出場。 */
/* ══⚠⚠ **降臨與淨化只給「禍魘」**（ver -657，Ray：「只有分類為禍魘的敵人會有
   降臨跟擊敗淨化特效」）══════════════════════════════════════════════════
   兩個演出**共用這一份名單**（鐵律 7）：它們是同一件事的兩端 —— 從惡夢裡
   降下來、被淨化之後散成白光。人類（賞金獵人／魔女）、靶、船、獸各有各的
   出場與死法，不該共用這一套。
   ⚠ 判定看**敵人卡的 `kind`**（ver -423 就有的那一格，結算副標讀的也是它）——
     不要另立一個「要不要播特效」的欄位，那是同一件事的第二個真相。
   ⚠ 其餘 kind 目前**沒有專屬演出**：立繪載到就直接在那裡（維持原本的行為）。
     Ray 給了再照這裡加一支。 */
/* ⚠⚠ **聖徒系列（`slay`）效果上等同禍魘**（ver -658，Ray 指定）——
   牠們不是禍魘，但**降臨與淨化這兩個演出**用同一套。
   ⚠ 這與**結算副標**的 `kind` 是兩回事：那邊 `slay` 仍是「已擊殺」、`harm` 是
     「已淨化」（`i18n` 的 `result.winSubBy`）—— 同一格 `kind` 兩種用途，
     各查各的表，不要為了對齊演出而去改副標。 */
/* ⚠ `aerial`＝飛行敵人（ver -869，Ray：「不要跑 harm，擊敗一樣寫淨化」）——
   羽蛇/蜈蚣分類獨立出來，但降臨與淨化**兩個演出都照禍魘那一套**（牠們本來就是
   空中的禍魘，只是不再擠 harm 這一格）。 */
const PURIFY_KINDS = { harm:1, slay:1, aerial:1 };
/* ⚠⚠ **登場特效比淨化死法多一類：船（ver -787，Ray：「每一個船戰的敵人都會有出場
   特效，每次都要播」）**。降臨（rise＋震動＋衝擊波）與淨化（死亡散白光）本來共用
   `PURIFY_KINDS`，但 Ray 要**所有船戰敵人**都有登場震動衝擊波 —— 空賊船 `kind:'ship'`
   不是禍魘（死掉不該散白光），所以只把它加進**登場**這一類，**淨化死法維持
   harm/slay**。羽蛇／蜈蚣是 `harm`，本來就在登場類裡（＝「每次都播」已成立）。 */
/* 登場音的**唯一**播放點（ver -948）：路徑在 `/vo/` 底下就走語音那一軌
   （`playVoice` 會過 `voiceChain`、吃 VO 的分層音量），否則走 SE。
   ⚠ 判**路徑**不判鑰匙前綴：鑰匙的命名不是每一個都守規約（`sfx_saint` 就不是
     `se_` 開頭），而路徑是實際檔案住哪一層 —— 那才是「它是不是語音」的事實。 */
/* ══⚠⚠ 登場音在戰鬥結束時淡出（ver -1881，Ray：「怪的登場音效在戰鬥結束後就淡出」）══
   長的吼聲（龍吟、詠唱）會一路響進結算頁 —— 所以 SE 走 `playCue` 拿一個把手，
   `stopEntranceSe` 由 combat 的 `stopAll`（所有結束路徑的匯流點）收掉（鐵律 8）。
   ⚠ 語音照舊一次播完：那是台詞，短，而且 `playVoice` 走語音鏈沒有把手。 */
let entranceCues = [];
/* ══ 敵人立繪的取景：**唯一的套用點**（ver -1883 由 setEnemy 抽出，鐵律 8）══
   `fit` ＝卡上的 `{ mode, pos, scale, shiftY }`。setEnemy 與管理人的「敵立繪」編輯面板
   （main.js，即時預覽）都走這一支 —— 兩邊各寫一份，預覽與實戰就會對不上。 */
export function applyEnemyFit(fit){
  const eImg = $('enemyImg'); if(!eImg) return;
    eImg.style.objectPosition = (fit && fit.pos) || '';
    /* `fit.flip`（ver -2131，Ray：「戰鬥中的敵繪修改也要有翻轉選項」）＝水平翻轉。
       ⚠ 用獨立的 `scale` 屬性，**不可以用 transform**（下面那段說明的同一個理由：transform 被受擊／降臨演出佔走了）。 */
    eImg.style.scale = (fit && fit.flip) ? '-1 1' : '';
    /* ══⚠⚠ **`fit.scale`／`fit.shiftY` ＝把他擺遠一點**（ver -1565，Ray：「尼莫戰
       讓他站稍遠一點，應該是圖稍縮 上移 全身入鏡但不要太上面」）══
       · `scale`  ＝畫面上佔多大（1 ＝滿框；0.86 ＝縮到 86%）
       · `shiftY` ＝往上／下挪，單位是**框高的比例**（負數往上）
       ⚠⚠⚠ **不可以用 `transform`**：`#enemyImg` 的 `transform` 已經被**受擊演出**
         佔走了（`.hit` 那一串位移與縮放，ver -598）—— 一個元素只有一份 transform，
         寫上去會在挨打那一瞬整個被蓋掉，而且不會報錯（同 §6.5.4.4 淨化那一條的坑）。
       ⇒ 改成**縮元素框自己**（`inset`）：它是 `position:absolute;inset:0`，
         而 `object-fit:contain` 會跟著框縮 —— 等於把人擺遠。
       ⚠ 沒寫這兩格的怪**一個像素都不會動**（`inset` 歸零回預設）。 */
    { const f=fit||{}, k=(+f.scale||1), dy=(+f.shiftY||0);
      if(k!==1 || dy!==0){
        const h=(1-k)/2*100, v=(1-k)/2*100;
        eImg.style.left=h+'%'; eImg.style.right=h+'%';
        eImg.style.top=(v+dy*100)+'%'; eImg.style.bottom=(v-dy*100)+'%';
        /* ⚠⚠⚠ **寬高也要一起給**（ver -1702 修）：CSS 的 `#enemyImg` 寫死了
           `width:100%;height:100%` —— 有明寫寬高時 `right`／`bottom` 是**被忽略的**，
           於是 -1565 起這一條從來沒有縮放過，只是把整張圖往左上（或右下）平移。
           （尼莫的 0.86 其實只往右下挪了 7%；墓主的 1.4 只往左上挪、根本沒變大。） */
        eImg.style.width=(k*100)+'%'; eImg.style.height=(k*100)+'%';
      }else{ eImg.style.left=eImg.style.right=eImg.style.top=eImg.style.bottom='';
             eImg.style.width=eImg.style.height=''; } }
    /* ⚠ `fit.mode:'contain'`（ver -375）：**去背立繪**用的。滿版插圖走 cover（預設），
       但把對話立繪借來當戰鬥立繪時，cover 會把頭裁掉 —— 那種要 contain ＋ 背景。 */
    eImg.style.objectFit = (fit && fit.mode) || '';
    placeIdle();   // 待機層跟著新的取景重新對位（ver -2075）
    /* 群體敵人（ver -2043，Ray：「縮放要讓我縮敵人，那個是戰鬥用背景」）：取景套在**人那一組**上 ——
       框（inset／寬高）照抄 #enemyImg，每一層的 object-position／object-fit 也照抄。 */
    { const g=$('enemyGroup');
      if(g){ for(const k of ['left','right','top','bottom','width','height']) g.style[k]=eImg.style[k];
             for(const im of g.querySelectorAll('.eg-guard,.eg-cover')){ im.style.objectPosition=eImg.style.objectPosition; im.style.objectFit=eImg.style.objectFit; if(im.classList.contains('eg-guard')){ syncMemberFit(im); placeMember(im); } }
             placeGroupShadows(); } }
}
export function stopEntranceSe(ms){
  for(const h of entranceCues){ try{ h.stop(ms==null ? 700 : ms); }catch(_){} }
  entranceCues = [];
}
/* ══ 敵人語音不疊（ver -1964，Ray：「語音注意不要重疊，播放中就不要播下一個語音」）══
   這一隻的語音只有一條聲道：上一句還在播，下一句**直接不播**（不排隊 —— 排隊的話
   連點劈落會積一長串，播到後面早就不對拍了）。長度問 `SFX.duration`（音檔本身，鐵律 7），
   還沒解碼就保守當 1.5 秒。⚠ 所有敵人卡的語音（登場／受擊／戰敗戰勝／劈落／NI／斬）
   都走這一支，所以這條閘門一處就管全部（鐵律 8）。 */
let voBusyUntil = 0;
function playEntranceSe(key, force){
  if(!key) return false;
  const p = asset(key);
  if(!p) return false;
  try{
    if(/\/vo\//.test(p)){
      const now = performance.now();
      /* `force` ＝必播（Ray：「NI 語音必播」）：不看閘門，播完照樣佔住聲道。 */
      if(!force && now < voBusyUntil) return false;
      SFX.playVoice(p, sfxGain(key));
      voBusyUntil = now + (SFX.duration(p) || 1500) + 80;
    }
    else entranceCues.push(SFX.playCue(p, sfxGain(key)));
  }catch(_){ return false; }
  return true;
}
/* 給 combat 用的同一支（米夏的 NI 發動／斬殺語音）。 */
export function playCardVoice(key, force){ return playEntranceSe(key, force); }
/* ══ 卡上語音的輪播（ver -1967，米夏第二批：攻擊／受創／劈落各一串）══
   卡上欄位寫一個鍵或一串鍵；一串就輪播。`rate` ＝出聲機率（`<欄位>Rate`）。
   ⚠ 被語音閘擋掉的那一次**不推進輪播**，下一次還是輪到同一句 ——
     不然連點時各句的出現比例會被閘門的節奏打亂。
   ⚠ 換一隻怪輪播從頭來。 */
const rotIdx = {};   // 欄位 → 下一句
let rotKey = null;
function rotVoice(field){
  const en = curCard(); if(!en) return;
  let list = en[field]; if(!list) return;
  if(!Array.isArray(list)) list=[list];
  if(!list.length) return;
  if(rotKey !== state.currentEnemyKey){ rotKey = state.currentEnemyKey; for(const k in rotIdx) delete rotIdx[k]; for(const k in rotLeft) delete rotLeft[k]; }
  /* `<欄位>Every:[min,max]` ＝每 min~max 次才出一句（間隔逐次重擲；ver -2005，Ray：「米夏防禦語音太密，防 7~9 次出一次」）。
     語音閘擋掉時計數不歸零 —— 下一次再試。有寫它就不看 `Rate`。 */
  const every = en[field+'Every'];
  if(every){
    if(rotLeft[field] == null) rotLeft[field] = rollEvery(every);   // 這隻怪第一次：先擲間隔
    if(--rotLeft[field] > 0) return;
  } else {
    const rate = (en[field+'Rate'] != null) ? en[field+'Rate'] : 1;
    if(Math.random() >= rate) return;
  }
  const i = rotIdx[field] || 0;
  if(playEntranceSe(list[i % list.length])){ rotIdx[field] = i + 1; if(every) rotLeft[field] = rollEvery(every); }
}
const rotLeft = {};
function rollEvery(e){ const [a,b] = Array.isArray(e) ? e : [e,e]; return a + Math.floor(Math.random()*(b-a+1)); }
/* 劈落（卡上 `parryVoice`；頻率走 `parryVoiceEvery`，ver -2005 起取代 `parryVoiceRate`）。 */
function playParryVoice(){ rotVoice('parryVoice'); }
/* 玩家**有效攻擊**打中牠（卡上 `damageVoice`，Ray：「countered 為被玩家有效攻擊，tag 改成 damage」）。
   ⚠ 「有效」＝真的扣到血；被劈落擋掉的普攻不算（那一下 combat 根本不叫這一支）。 */
export function playDamageVoice(){ rotVoice('damageVoice'); }
/* 血量門檻語音（卡上 `hpVoice:{50:'…', 20:'…'}`，Ray：「50 為 hp50% 以下、20 為 hp20% 以下」）——
   每一個門檻一隻怪只講一次；一擊跨過兩條只講最低那一條。**必播**（劇情性的一句，不給閘門吃掉）。 */
const hpVoSaid = new Set(); let hpVoKey = null;
export function checkHpVoice(pct){
  const en = curCard(); const map = en && en.hpVoice; if(!map) return;
  if(hpVoKey !== state.currentEnemyKey){ hpVoKey = state.currentEnemyKey; hpVoSaid.clear(); }
  const due = Object.keys(map).map(Number).filter(t => pct <= t && !hpVoSaid.has(t)).sort((a,b)=>a-b);
  if(!due.length) return;
  due.forEach(t => hpVoSaid.add(t));
  playEntranceSe(map[due[0]], true);
}
/* 換這一隻的立繪（不重演降臨、不動數值）：米夏 NI 那一刻換成 `enemy_misha_ni`。
   ⚠ 先解碼再換：直接設 `src` 的話新圖解碼完之前會閃一格空白。 */
/* ⚠ 換上之後**鎖住**（Ray：「NI 後把戰鬥立繪改成 NI 版」）：記進 `portraitOverride`，
   `enemyImage()` 對這一隻一律回它 —— 之後任何重掛立繪的路（門放行、重載）都拿到 NI 版，
   不會被換回去。換敵（`setEnemy`）時清掉。 */
let portraitOverride=null;   // { key:這一隻的卡鍵, src }
export function swapPortrait(assetKey, opts){
  const el=$('enemyImg'); const u=asset(assetKey);
  if(!el || !u) return;
  opts=opts||{};
  /* 換上之前先記下舊立繪用的動檔（12-18 效能副理，米夏戰負載評估：NI 後一般態再也不出場，以前整套 ≈165 MB 解碼點陣一路留到戰鬥結束，
     疊上夢魘態 ≈155 MB ⇒ 峰值 ≈330 MB）。imgStem 跟著 portraitOverride 走，所以一定要在下一行之前算。 */
  const en0=curCard(), was=en0 ? [...actionClipDirs(en0), ...dodgeDirs(en0), ...idleDirsOf(en0)] : [];
  portraitOverride={ key:state.currentEnemyKey, src:u };
  const im=new Image(); im.src=u;
  /* 換上的那張可以有**自己的取景**與**待機循環**（ver -2068，米夏 NI 重畫：人縮小、四周留白給光效）——
     卡上 `lastStand.fit`／`lastStand.idle`。沒寫＝照舊沿用卡的取景、靜態圖。 */
  const go=()=>{ stopIdleLoop(); el.src=u; if(opts.fit) applyEnemyFit(opts.fit); if(opts.idle) startIdleLoop(opts.idle); preloadActionClips(curCard()); preloadDodge(curCard());
    { const en1=curCard(), keep=new Set([...actionClipDirs(en1), ...dodgeDirs(en1), ...idleDirsOf(en1), opts.idle, state.enterClipOverride]);
      for(const d of was) if(!keep.has(d)) delete clipCache[d]; } };   // 舊立繪的動檔放掉（只拿掉快取參照；正在播的那一支自己握著參照播完才被回收。blob 不在這裡 revoke —— 播到一半的格會變空白 —— 照舊閉棺 releaseBattleMemory 整批清）   // 劈落／接彈也要換成 NI 那一套（12-18：dodgeSpec 跟著換上的立繪走，沒預載＝cutL/R 播不出來）
  (im.decode ? im.decode() : Promise.resolve()).then(go, go);
}
/* 立繪畫布上的一塊（anim.json 的 canvas／box）→ `#top` 座標：照 #enemyImg 現在的框與 object-fit／object-position。
   單人倒地（playKillFall）與待機循環（startIdleLoop）共用（鐵律 7）。 */
function canvasBoxInTop(eImg, j){
  const top=$('top'); if(!eImg || !top) return null;
  const cw=(j.canvas||[eImg.naturalWidth||1024, eImg.naturalHeight||1536])[0], ch=(j.canvas||[eImg.naturalWidth||1024, eImg.naturalHeight||1536])[1], b=j.box||[0,0,cw,ch];
  /* 片子是從背景切出來的（卡上 `fit.bg:[背景寬,背景高]`，12-18 A.L.「手機上看是錯的 遮身體那一塊因為手機寬度縮放變了」）：
     背景照 center/cover 鋪在 #top，片子＝背景依高度縮成片高、置中裁出來的那一段 ⇒ 片子的縮放與位置一律跟背景走，
     不照片子自己的比例鋪（那樣只有敵窗比例剛好等於片子時才對得上，手機一變就跟背景、前景切塊錯開）。 */
  { const en=curCard(), fb=en && en.fit && en.fit.bg; if(fb){ const W=top.clientWidth, H=top.clientHeight, s=Math.max(W/fb[0], H/fb[1]), k=fb[1]*s/ch, ox=(W-cw*k)/2, oy=(H-ch*k)/2;
    return { left:ox+b[0]*k, top:oy+b[1]*k, width:b[2]*k, height:b[3]*k }; } }
  const cs=getComputedStyle(eImg);
  /* 底圖的框要用「沒變形」的版面框（12-04，Ray：「放完光球以後大小會跳一下」）：以前量 getBoundingClientRect，
     空戰漂移（startAirDrift）把 scale／translate 一直寫在底圖上 ⇒ 每次換片（攻擊片→待機）量到的是那一刻漂到的大小，再被漂移縮放一次 —— 換片那一下就跳。
     現在量 offset 版面框，只把靜態的遠近（farOf，原點 FAR_ORIGIN）照舊乘回去（＝舊行為去掉漂移那一份）。 */
  let x=0, y=0, n=eImg; while(n && n!==top){ x+=n.offsetLeft; y+=n.offsetTop; n=n.offsetParent; }
  let er; if(n===top){ const kf=farOf(), W0=eImg.offsetWidth, H0=eImg.offsetHeight, fo=FAR_ORIGIN.split(' ').map(v=>parseFloat(v)/100), px=x+W0*fo[0], py=y+H0*fo[1]; er={ left:px+(x-px)*kf, top:py+(y-py)*kf, width:W0*kf, height:H0*kf }; }
  else { const a=eImg.getBoundingClientRect(), tr=top.getBoundingClientRect(); er={ left:a.left-tr.left, top:a.top-tr.top, width:a.width, height:a.height }; }
  const W=er.width, H=er.height, k = cs.objectFit==='contain' ? Math.min(W/cw, H/ch) : Math.max(W/cw, H/ch);
  const dw=cw*k, dh=ch*k, p=String(cs.objectPosition||'50% 0%').split(/\s+/).map(x=>parseFloat(x)/100);
  const ox=er.left+(W-dw)*(isNaN(p[0])?0.5:p[0]), oy=er.top+(H-dh)*(isNaN(p[1])?0:p[1]);
  return { left:ox+b[0]*k, top:oy+b[1]*k, width:b[2]*k, height:b[3]*k };
}
/* ══ 待機循環（ver -2068，動畫 dc7527d8：米夏夢魘化待機 24 格 3 秒）══ 資料夾裡 anim.json（canvas／box／frames／fps／loop）＋ frame_NN。
   全部載好才換上（沒好就照舊靜態圖）；換怪／換立繪時收掉（stopIdleLoop）。
   ⚠ 格子是縮成六成的版本（_s60，解碼約 22 MB；原尺寸 64 MB），照 box 拉回原大小 —— 畫面上看不出差別。 */
let idleT=0, idleEl=null, idleJ=null;
/* 視窗尺寸／取景變了：待機層照立繪現在的框重新對位。 */
/* `pinBottom`（12-03，Ray 王座徘徊者一般態：Kling 片的下緣把龍切平、切線落在敵窗中間 ⇒「放大攻擊片蓋過切線」→「idle的大小沒接上」）：
   ENEMY_ATK 那一支寫了 pinBottom ⇒ 以它的片框上緣正中為軸，算出讓片框下緣落到敵窗底緣的倍率；寫了 pinBottom 的動作片都套這個放大。
   待機維持原大小（Ray：「idle遠一點沒關係 發動攻擊時位移到可以接動畫的大小」）——播之前先把待機那一格放大位移到這個倍率（approach），再開播。 */
function pinZoom(){ const en=curCard(); if(!en || en.group) return null; const c=ENEMY_ATK[imgStem(en)]; if(!(c && c.pinBottom)) return null;
  const L=clipCache[c.dir], top=$('top'); if(!(L && L.j) || !top) return null; const r=canvasBoxInTop($('enemyImg'), L.j); if(!r) return null;
  const hh=top.clientHeight; if(r.top+r.height>=hh) return null;
  if(r.top<=0) return { k:(hh-r.top)/r.height, px:r.left+r.width/2, py:r.top };   // 上緣已在敵窗外：以上緣為軸、只推下緣
  const k=hh/r.height; return { k, px:r.left+r.width/2, py:r.top*k/(k-1) }; }   // 上下切邊都貼到敵窗邊緣（12-03 Ray：「上緣還是切到」）：倍率＝敵窗高／片框高，軸心讓上緣落在 0
/* 待機也拉近一部分（12-03 Ray：「idle不要那麼遠」）：ENEMY_ATK 那一支的 `idleNear`（0＝原大小、1＝跟攻擊片一樣大），同一個軸心 */
function idleZoom(){ const en=curCard(); if(!en || en.group) return null; const c=ENEMY_ATK[imgStem(en)], z=pinZoom(); if(!(z && c && c.idleNear>0)) return null;
  let k=1+(z.k-1)*Math.min(1,c.idleNear);
  /* 待機的片框（＝振翅最高最低那一格的範圍）不可以被推出敵窗上下緣 ⇒ 倍率夾住（12-03：上下都貼邊之後軸心變了，待機翅膀會被切） */
  const top=$('top'), r=idleJ && canvasBoxInTop($('enemyImg'), idleJ);
  if(r && top){ const hh=top.clientHeight; if(r.top<z.py && r.top>=0) k=Math.min(k, z.py/(z.py-r.top)); const b=r.top+r.height; if(b>z.py && b<=hh) k=Math.min(k, (hh-z.py)/(b-z.py)); }
  return k>1 ? { ...z, k } : null; }
function zoomBox(r, z){ return { left:z.px+(r.left-z.px)*z.k, top:z.py+(r.top-z.py)*z.k, width:r.width*z.k, height:r.height*z.k }; }
/* `pinFrame` 的貼框（12-04 王座徘徊者）：片框上下緣貼齊敵窗上下緣、各多拉 4%（至少 6px），左右置中（比敵窗寬就夾住不露邊）。一處算，飛離／飛入／倒地／低血貼近都讀它（鐵律 7） */
function pinFrameBox(r, zoom){ const tp=$('top'), hw=tp ? tp.clientWidth : r.width, hh0=tp ? tp.clientHeight : r.height, pad=Math.max(6, hh0*0.04), hh=hh0+pad*2, k=hh/r.height, w=r.width*k;
  let lf=r.left+r.width/2-w/2; if(w>=hw){ lf=Math.min(0, Math.max(hw-w, lf)); } const P={ left:lf, top:-pad, width:w, height:hh };
  /* zoom＞1（ENEMY_DOWN 的 nearZoom）：再以敵窗中心往鏡頭推近一點，片框四邊都推得更出去（12-04 Ray：「貼近一點準備」） */
  if(!(zoom>1)) return P; const cx=hw/2, cy=hh0/2; return { left:cx+(P.left-cx)*zoom, top:cy+(P.top-cy)*zoom, width:P.width*zoom, height:P.height*zoom }; }
/* 低血貼近（12-04 Ray 王座徘徊者擊墜：「要貼底啊 下切線露餡了 hp見底的時候就開始貼近一點準備」）：
   ENEMY_DOWN 那一支寫了 pinFrame＋nearAt ⇒ 敵血比例 ≤ nearAt 時，整個畫布（待機與動作片）由自然框慢慢推到「倒地片貼框」那一組倍率（nearMs）；
   倒地片開播時已經在同一個框上，不跳，片子的下切線推出敵窗。回血到門檻以上就退回。換怪歸零（stopIdleLoop）。 */
let downNear=false, nearAnim=null;
function nearMap(r){ if(!downNear || !r) return r; const b=clipFor('down'), L=b && clipCache[b.dir]; if(!(L && L.j)) return r;
  const rd=canvasBoxInTop($('enemyImg'), L.j); if(!(rd && rd.height>0)) return r; const P=pinFrameBox(rd, b.nearZoom), k=P.height/rd.height;
  return { left:P.left+(r.left-rd.left)*k, top:P.top+(r.top-rd.top)*k, width:r.width*k, height:r.height*k }; }
/* 12-04 Ray：「怎麼打掉以後反而先往後退了? 一進ovk就要往前壓」⇒ 血歸零（overkill）一律算貼近（以前要 enemyHp>0，打死那一刻反而判成「回血了」退回去） */
function nearWant(){ const b=clipFor('down'); if(!(b && b.pinFrame && b.nearAt>0)) return false; if(state.enemyHp<=0) return true; return state.enemyMax>0 && state.enemyHp/state.enemyMax<=b.nearAt; }
function nearTick(){ const b=clipFor('down'); if(!(b && b.pinFrame && b.nearAt>0) || far || clipT || !idleEl) return;
  const want=nearWant(); if(want===downNear) return;
  /* 先不動框：從目前的框往前推（transform），推完那一刻才換成新框並拔掉 transform（同一個 task，畫面不會閃）。
     12-04 Ray：「重點就是不要跳」—— 反過來寫（先換新框、再從舊框補間回來）在補間生效前會先閃一格新框。 */
  const el=idleEl, o={ l:parseFloat(el.style.left)||0, t:parseFloat(el.style.top)||0, w:parseFloat(el.style.width)||1 };
  nearCommit(); downNear=want; driftPin=want; if(want) for(const m of motionTargets()) if(m){ m.style.scale=''; m.style.translate=''; }   // 貼近期間漂移停手（漂移會把框推回窗內）
  let r=canvasBoxInTop($('enemyImg'), idleJ); if(!r) return; { const z=idleZoom(); if(z) r=zoomBox(r, z); } const n=nearMap(r);
  const og=el.style.transformOrigin; el.style.transformOrigin='0 0';
  const a=el.animate([{ transform:'none' },{ transform:`translate(${(n.left-o.l).toFixed(1)}px, ${(n.top-o.t).toFixed(1)}px) scale(${(n.width/o.w).toFixed(4)})` }],
    { duration:state.enemyHp<=0 ? (b.ovkMs||450) : (b.nearMs||1200), easing:'cubic-bezier(.4,0,.2,1)', fill:'forwards' });   // 一進 overkill 就一口氣壓上來（ovkMs）
  a._el=el; a._og=og; nearAnim=a; a.onfinish=()=>{ if(nearAnim===a) nearCommit(); }; }
/* 推近補間收尾：拔掉 transform、框換成新的（placeIdle 讀 downNear）。動作片開播前也先叫它（不然片子會疊在補間的 transform 上）。 */
function nearCommit(){ const a=nearAnim; if(!a) return; nearAnim=null; try{ a.cancel(); }catch(_){} if(a._el) a._el.style.transformOrigin=a._og||''; placeIdle(); }
/* 跟待機同一個框（縮放＋低血貼近）：待機與站在原地接著播的片（劈落／接彈／閃避）都問它，換片時才不會大小位置跳一下（12-18 A.L.「看起來有跳動」）。 */
function idleBox(j){ let r=canvasBoxInTop($('enemyImg'), j); if(!r) return null; { const z=idleZoom(); if(z) r=zoomBox(r, z); } return nearMap(r); }
function placeIdle(){ if(!idleEl || !idleJ) return; const r=idleBox(idleJ); if(!r) return;
  idleEl.style.left=r.left+'px'; idleEl.style.top=r.top+'px'; idleEl.style.width=r.width+'px'; idleEl.style.height=r.height+'px'; }
/* 窗大小變了：動作片播到一半（掐脖那種一直循環的尤其）照片子自己的框重擺，不是塞進待機的框（12-30 A.L.「吸血放太大了 赤眼都對不上了」）；掐住的紫燄／眼光停手後照新大小重生 */
let clipRefit=null, refitT=0; function refit(){ if(!(clipRefit && clipRefit())) placeIdle(); }
try{ window.addEventListener('resize', ()=>{ refit(); clearTimeout(refitT); refitT=setTimeout(()=>{ refit(); if(suckFlame && suckCfg){ suckFlame(); suckFlame=null; suckFlameOn(suckCfg); } }, 150); }); }catch(_){}
/* 這張卡的待機動檔資料夾：卡上 `idle` 明寫優先（false＝關），否則照立繪檔名查 config 的 ENEMY_IDLE（ver -2075）。群體敵人不吃。 */
/* ══ 有待機動畫就不載底圖（ver -3129，Ray：「跑動畫跟 cut in 之前都先跑一次底圖 白瞎效能 把底圖給撤了」「接著撤」）══
   以前每一隻怪都先掛靜態立繪（`#enemyImg`）：解碼一張 1024×1536、在它上面演降臨，演完才換成待機動畫 —— 那張圖一出場就被蓋掉。
   現在：待機動檔**已經載好**的單隻怪，`#enemyImg` 不掛圖（元素留著當定位框與演出 class 的掛點），降臨／淨化／震碎／換敵的動畫
   由 CSS 的 `#enemyImg.<class> ~ .en-idle` 轉給待機層演。判準只有 baseIdleDir 一支（鐵律 7）。
   ver -3135 起連「動檔還沒載好」「空中生物／船」「有出場動畫」也不放底圖：空中的飛入改演在待機層上（airEnter），
   出場動畫本來就演在動檔上。只剩群戰（分層要量命中輪廓）與 NI 換圖（portraitOverride）照舊掛底圖。 */
function baseIdleDir(en){
  if(!en || en.group || portraitOverride) return null;
  return idleDirFor(en) || null;   // ver -3135（Ray：「所有會動的都不放底圖」）：有待機動畫就不放底圖，沒載好也不退回 —— 先黑著，載到就出來
}
/* 底圖的像素尺寸：沒掛底圖時讀待機動檔的立繪畫布（同一個座標系）。 */
function portraitWH(img){ return (img && img.naturalWidth) ? [img.naturalWidth, img.naturalHeight] : (idleJ && idleJ.canvas) ? idleJ.canvas : null; }
/* 死亡／換敵的演出要停在最後那一格：有底圖就照舊收掉待機（演在底圖上）；沒底圖就把待機凍住（演在待機層上）。 */
function freezeOrStopIdle(){
  const e=$('enemyImg');
  if(e && e.getAttribute('src')){ stopIdleLoop(); return; }
  phantomKill(); clearInterval(idleT); idleT=0; clearTimeout(clipT); clipT=0; clipKind=null; dropActQ();
  if(clipEl && clipEl!==idleEl){ clipEl.remove(); clipEl=null; }
}
/* NI 換上立繪期間（swapPortrait），動作片／閃避照**換上的那張**查表 —— 不然夢魘米夏出手會變回一般米夏（12-17）。 */
function imgStem(en){ const ov=portraitOverride && en && en===curCard() && portraitOverride.key===state.currentEnemyKey;
  const p=String((ov ? portraitOverride.src : asset(en && en.image))||'').split('?')[0]; return p.slice(p.lastIndexOf('/')+1).replace(/\.\w+$/,''); }
function idleDirFor(en){
  if(!en || en.group || en.idle===false) return null;
  if(typeof en.idle==='string') return en.idle;
  return idleDirOf(ENEMY_IDLE[imgStem(en)]);
}
/* 待機表的值可以是**陣列**（ver -2859，空賊船 4／5 號 Ray：「兩版都要」）＝每次登場隨機抽一版。讀 ENEMY_IDLE 一律過這一支（鐵律 8）。 */
export function idleDirOf(v){ return Array.isArray(v) ? (v.length ? v[(Math.random()*v.length)|0] : null) : (v || null); }
function startCardIdle(en, dir){ applyFar(en); if(portraitOverride) return; const d=dir||idleDirFor(en); if(d) startIdleLoop(d); if(!en.entryFilm) preloadActionClips(en); preloadDodge(en); }   // 有出場片的動作片由 playEntryFilm 播完才載（12-18）
/* ══ 攻擊／延時動畫（ver -2472）══ 一次性的動檔：從待機切進來、播完切回待機（Ray：「所有攻擊都要回到原本的中立動畫」）。
   動檔在換上這隻怪的那一刻預載（戰鬥內，鐵律 13）；還沒載好就不演（照舊只有受擊特效）。 */
const clipCache={};
/* 回傳 Promise（ver -3064 預載計畫）：載完（或失敗）就 resolve 成那一筆 `{j,fr}`。
   待機（startIdleLoop）與戰前預載（preloadBattleCard）都走這一支 —— 同一個資料夾只抓一次、只解碼一次（鐵律 8）。 */
/* 片上 fx 用到的貼圖（`imgs`，12-25 重裝尼莫 gunBlast 的 GPT 槍火）：片子開始載的那一刻一起預熱，打到那一格才畫得出來 */
const fxImgCache={};
function fxImg(src){ let im=fxImgCache[src]; if(!im){ im=new Image(); im.decoding='async'; im.src=src+assetVer(src); fxImgCache[src]=im; } return im; }
function warmFxImgs(dir){ for(const T of [ENEMY_ATK, ENEMY_DELAY, ENEMY_MISS]) for(const k in T){ const c=T[k]; if(c && c.dir===dir && c.fx) for(const f of c.fx){ if(f.imgs) f.imgs.forEach(fxImg); if(f.img) fxImg(f.img); } } }
function loadClip(dir){
  if(clipCache[dir]) return clipCache[dir].p; const c={}; clipCache[dir]=c; warmFxImgs(dir);
  c.blobs=[];   // 這一支自己縮出來的 blob（12-04 換卡放片 dropCardClips 用；閉棺照舊整批 revoke frameBlobs）
  c.p = fetch(dir+'anim.json', { cache:'no-cache' }).then(r=>r.ok?r.json():null).then(j=>{ if(!j) return c;   // no-cache：anim.json 常被同名覆蓋（重剪、裁透明邊），每次向伺服器驗一次（沒變只回 304），不吃舊快取
    return loadFrames(dir, j, frameScale(j, soloCssPerPx(j)), c.blobs).then(fr=>{ if(fr){ if(j.seq){ fr=j.seq.map(i=>fr[i]); if(j.rects) j.rects=j.seq.map(i=>j.rects[i]); j.frames=fr.length; delete j.seq; } /* 動作片的 seq（第幾拍播第幾格，停格共用同一張圖）在這裡攤平成一拍一格，播放端的格號一律＝拍（待機也是，12-30） */ c.j=j; c.fr=fr; } return c; });
  }).catch(()=>c);
  return c.p;
}
/* ══ 動畫格只解到螢幕上看得到的解析度（ver -3127 效能副理；係數 config.tuning.frameRes）══
   以前每一格一律原圖解碼、整支常駐（卡耶爾群戰一組 240～550 MB 點陣）。現在載入時先算「這一支在螢幕上一格像素佔幾個裝置像素」，
   比 1 小就把每一格重取樣成那個大小再放（blob 網址換掉 `f.src`）—— 播放端照舊只換 `src`，位置大小全由 anim.json 的 box 決定，一行都不必改。
   · 倍率只有 frameScale 一支在算（鐵律 7）；低階機（device.lowSpec）再乘 lowSpec 那一格。
   · 重取樣一格一格做（不先把整支原圖解進記憶體），尖峰只有一兩格原圖。
   · blob 網址記在 frameBlobs，閉棺 releaseBattleMemory 一併 revoke（鐵律 13）。 */
const FR = () => (GAME_CONFIG.tuning && GAME_CONFIG.tuning.frameRes) || { headroom:1.15, minGain:0.85, lowSpec:0.6 };
let frameBlobs=[];
function areaWH(){ const t=$('top'), r=t && t.getBoundingClientRect(); return (r && r.width>0 && r.height>0) ? [r.width, r.height] : [innerWidth, innerHeight*0.5]; }
/* 單隻怪：動檔座標＝立繪畫布，整張鋪進 #top（取大的那一邊，寧可估大不要估小） */
function soloCssPerPx(j){ const cv=j.canvas||[1024,1536], [W,H]=areaWH(); return Math.max(W/cv[0], H/cv[1]); }
/* 群戰：立繪畫布 →（成員的 k）→ 群戰畫布 1536×1024 → #top */
function groupCssPerPx(k){ const [W,H]=areaWH(); return k>0 ? k*Math.max(W/1536, H/1024) : 0; }
export function frameScale(j, cssPerPx){
  const P=FR(), low=lowSpec() ? P.lowSpec : 1, px=j && j.px, b=j && j.box;
  let s=1;
  if(px && px[0] && b && b[2] && cssPerPx>0){ const dpr=Math.min(3, devicePixelRatio||1); s=Math.min(1, (b[2]/px[0])*cssPerPx*dpr*P.headroom); }
  if(P.bigPx && px && j.cap!==0 && px[0]*px[1]>P.bigPx) s=Math.min(s, P.bigCap||1);
  if(j && j.resCap>0) s=Math.min(s, j.resCap);   // 逐支封頂（12-07 效能副理：守墓者待機 0.8 —— 原檔已壓得很狠、重存只會更大更糊，改成載入時縮）   // 大片封頂（12-04，Ray：「解析度太高的話可以降」）
  s*=low;
  s=Math.min(1, s/((j && j.res) || 1));   // 檔案已經瘦過（anim.json 的 res，tools/perf/slim_clip.py）：上面算的是相對原圖的倍率，扣掉檔案本身已縮的那一份
  return s>=P.minGain ? 1 : s;
}
/* ══ 逐格裁邊的格放回原位（12-07 效能副理，tools/perf/slim_clip.py --crop）══
   anim.json 的 `rects[k]`＝第 k 格在原圖像素座標裡的 [x,y,w,h]；元素的框照舊是整張原圖的框（r），用 padding 把圖縮進那一塊。
   框不變 ⇒ 所有掛在元素上的位移／縮放／transform-origin 都不受影響。沒有 rects 的片清掉 padding（共用的待機元素會輪流播兩種片）。 */
function framePad(el, j, k, r){
  const q=j && j.rects && j.rects[k];
  if(!q || !r || !(j.px && j.px[0])){ if(el.style.padding) el.style.padding=''; return; }
  const sx=r.width/j.px[0], sy=r.height/j.px[1];
  el.style.padding=`${(q[1]*sy).toFixed(2)}px ${((j.px[0]-q[0]-q[2])*sx).toFixed(2)}px ${((j.px[1]-q[1]-q[3])*sy).toFixed(2)}px ${(q[0]*sx).toFixed(2)}px`;
}
/* 同一件事，給 `object-fit:contain` 的框（分離怪／幼體／趴窗小蜂／遠影）：原圖 px 先置中縮進 w×h，再把裁過的那一塊放回原位。rc＝[裁切框, 原圖尺寸]，沒有就清掉。 */
function padFit(el, rc, w, h){
  if(!rc || !rc[0] || !rc[1] || !(w>0) || !(h>0)){ if(el.style.padding) el.style.padding=''; return; }
  const [q,px]=rc, k=Math.min(w/px[0], h/px[1]), ox=(w-px[0]*k)/2, oy=(h-px[1]*k)/2, n=v=>Math.max(0,v).toFixed(2)+'px';
  el.style.padding=`${n(oy+q[1]*k)} ${n(ox+(px[0]-q[0]-q[2])*k)} ${n(oy+(px[1]-q[1]-q[3])*k)} ${n(ox+q[0]*k)}`;
}
const rcOf=(j,i)=> j && j.rects && j.px && j.rects[i] ? [j.rects[i], j.px] : null;
/* 不走 loadClip 的小片（幼體、趴窗小蜂）：先回 n 拍的空殼，anim.json 到了再填每一拍的 { src, _rc }（認 seq／rects）；src 還是空的那一拍不要換圖。 */
function beatFrames(dir, n){ const out=Array.from({length:n}, ()=>({ src:'', _rc:null }));
  fetch(dir+'anim.json', { cache:'no-cache' }).then(r=>r.ok?r.json():null).then(j=>{ if(!j) return;
    out.keep=Array.from({length:j.frames||0}, (_,i)=>{ const f=new Image(); f.src=dir+'frame_'+String(i).padStart(2,'0')+'.webp'; return f; });
    out.forEach((o,i)=>{ const k=j.seq ? j.seq[i] : i, f=out.keep[k]; if(f){ o.src=f.src; o._rc=rcOf(j,k); } }); }).catch(()=>{});
  return out; }
function shrinkTo(f, s, own){ return new Promise(res=>{
  const w=Math.max(1, Math.round(f.naturalWidth*s)), h=Math.max(1, Math.round(f.naturalHeight*s));
  const cv=document.createElement('canvas'); cv.width=w; cv.height=h; const x=cv.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(f, 0, 0, w, h);
  cv.toBlob(bl=>{ if(!bl) return res(f); const u=URL.createObjectURL(bl); frameBlobs.push(u); if(own) own.push(u); const g=new Image(); g.onload=()=>{ (g.decode ? g.decode().catch(()=>{}) : Promise.resolve()).then(()=>res(g)); }; g.onerror=()=>res(f); g.src=u; }, 'image/webp', 0.9);
}); }
/* 一支動檔的所有格：s≥1 照舊（並行抓＋decode）；s<1 一次兩格：抓原圖 → 縮 → 換成縮好的那一張（原圖立刻放掉）。回傳格陣列或 null。 */
function loadFrames(dir, j, s, own){
  const n=j.frames||0, qv=j.res ? '?r='+j.res+(j.rects ? 'c' : '') : j.slim>1 ? '?s='+j.slim : '', url=i=>dir+'frame_'+String(i).padStart(2,'0')+'.webp'+qv;   // 瘦過的格是同名覆蓋：網址換新，不吃手機快取裡的舊整張格（舊格配新 rects 會擺錯位）
  if(!n) return Promise.resolve(null);
  if(s>=1){ const fr=Array.from({length:n},(_,i)=>{ const f=new Image(); f.src=url(i); return f; });
    return Promise.all(fr.map(f=>f.decode ? f.decode().catch(()=>{}) : 0)).then(()=> fr.every(f=>f.naturalWidth) ? fr : null); }
  const out=new Array(n); let next=0;
  /* ⚠ 換上縮好的那一張之後，先拔掉原圖的處理器再放掉它：清 src 會觸發 onerror，把縮好的那一格蓋成 null。 */
  const one=i=>new Promise(res=>{ const f=new Image(); f.onload=()=>shrinkTo(f, s, own).then(g=>{ out[i]=g; f.onload=f.onerror=null; if(g!==f) f.removeAttribute('src'); res(); }); f.onerror=()=>{ out[i]=null; res(); }; f.src=url(i); });
  const lane=()=> next<n ? one(next++).then(lane) : null;
  return Promise.all([lane(), lane()]).then(()=> out.every(f=>f && f.naturalWidth) ? out : null);
}
function clipFor(kind, en){ en=en||curCard(); if(!en || en.group) return null; const s=imgStem(en);
  { const o=en[{ atk:'atkClip', delay:'delayClip', miss:'missClip', down:'downClip' }[kind]]; if(o && !(en.adSwap && state.adSwap)) return o; }   // 卡上直接寫 A／D／M 片（12-15：同一張立繪的另一張卡要不同的動作）
  if(kind==='miss'){ if(ENEMY_MISS[s]) return ENEMY_MISS[s]; const d=ENEMY_DELAY[s]; return (d && !d.noMiss) ? d : null; }   // 延時片寫 noMiss＝點錯不借它（只扣秒，ver -2801）
  if(kind==='enter') return (state.enterClipOverride && { dir:state.enterClipOverride }) || ENEMY_ENTER[s] || null;   // 戰鬥卡 enterClip（12-08）：這一場的出場片蓋過卡上的
  if(kind==='hurt') return ENEMY_HURT[s] || null;   // 受擊（ver -2895）
  if(kind==='down') return ENEMY_DOWN[s] || null;   // 倒地（ver -2858）   // 點錯：有 M 用 M，沒有就借延時那一支（ver -2524）
  if(en.adSwap && state.adSwap && (kind==='atk' || kind==='delay')) kind = kind==='atk' ? 'delay' : 'atk';   // A／D 互換模式（12-06）：片子對調
  /* `coffinVeil.upMiss`（12-06，Ray 數不清：「上棺存在的時候攻擊動畫必播光束」→「不論上下棺落下都是A擊地發動 無上棺狀態的M歸M」）：
     上棺**已經落地蓋著**的時候，不落棺的那一下（換過片之後的 D 槽＝會落上棺的那一支，上棺已在就不再落）改播 M 那一支（光束，在棺後面）；
     落下棺的那一下（換過片之後的 A 槽）照舊爪擊地。⚠ 判「蓋著」看敵窗上真的有棺（.coffin-veil），不看 coffinVeilUp —— 那個旗在 D 一出手就插了，
     看它的話「叫上棺下來的那一下」自己就會變成光束。 */
  if(kind==='delay' && en.coffinVeil && en.coffinVeil.upMiss && document.querySelector('#top > .coffin-veil')){ const m=clipFor('miss', en); if(m) return m; }
  return ((kind==='atk'?ENEMY_ATK:ENEMY_DELAY)[s])||null; }
/* ══ 一張卡會用到的動檔資料夾（12-04 效能副理）══ 動作片（A／D／M／出場／倒地／受擊＋前置／出口／掃擊）＋遠影 D 的飛離／飛回片。
   預載（preloadActionClips）與換卡放片（dropCardClips）都讀這一份 —— 清單只在這裡列（鐵律 7）。待機與閃避各有自己的那一支（idleDirsOf／preloadDodge）。 */
function actionClipDirs(en){ const out=[]; if(!en) return out; const add=d=>{ if(d && !out.includes(d)) out.push(d); };
  { const fu=en.farD && en.farD.upClip, fb=en.farD && en.farD.backClip; [].concat(fu||[]).forEach(c=>{ if(c && c.dir) add(c.dir); }); if(fb) add(fb.dir); if(en.farD) add(farSilDir(en.farD)); }   // 遠影 D 的飛離片＋遠方黑影（12-04）
  for(const k of ['atk','delay','miss','enter','down','hurt']){ const c=clipFor(k,en); if(!c) continue; add(c.dir); if(c.loopDir) add(c.loopDir); if((c.fx||[]).some(f=>f.type==='groundBurst')) warmGroundBurst(); if((c.fx||[]).some(f=>f.type==='flameBarrage')) warmFlameBarrage(); if(c.phantom){ add(c.phantom.front); add(c.phantom.pre); if(c.phantom.self){ add(c.phantom.self.dir); if((c.phantom.self.fx||[]).some(f=>f.type==='groundBurst')) warmGroundBurst(); } } if(c.brt){ add(c.brt.dir); if(c.brt.join) add(c.brt.join.dir); } if(c.pre) add(c.pre.dir); if(c.lead) add(c.lead.dir); if(c.crit) add(c.crit.dir); if(c.exits) Object.values(c.exits).forEach(x=>{ if(x){ add(x.dir); if(x.pre) add(x.pre.dir); } }); add(c.sweep); }
  return out; }
function dodgeDirs(en){ const S=dodgeSpec(en), out=[]; if(!S) return out; for(const seg of [...Object.values(S.dodge||{}), S.parry]) if(seg){ out.push(seg.out); if(seg.back) out.push(seg.back); } if(S.guard) out.push(...(S.guard.cuts||[]).map(c=>c.dir)); if(S.catchGun) out.push(S.catchGun.dir); if(S.guard && S.guard.shoot) out.push(S.guard.shoot.dir); if(S.guard && S.guard.heavy){ out.push(S.guard.heavy.dir); if(S.guard.heavy.join) out.push(S.guard.heavy.join.dir); } return out; }
function idleDirsOf(en){ if(!en || en.group || en.idle===false) return []; const v=(typeof en.idle==='string') ? en.idle : ENEMY_IDLE[imgStem(en)]; return [].concat(v||[]).map(d=>typeof d==='string' ? d : d && d.dir).filter(Boolean); }
function preloadActionClips(en){ for(const d of actionClipDirs(en)) loadClip(d);
  if(en && en.larvae) for(const k of en.larvae.kinds||[1,2,3,4]){ larvaFrames('idle',k); larvaFrames('pop',k); }   // 幼體先抓好（12-30）
  if(en && en.bwNest) for(const D of en.bwNest.dirs||[]) clingFrames(D[0], D[1]||2);
  for(const k of ['atk','delay','miss','down']){ const c=clipFor(k,en); for(const f of (c && c.fx)||[]) if(f.src) (new Image()).src=f.src; }   // 片子用到的單張圖（爪痕）
  { const c=clipFor('atk',en); if(c && c.dir && c.idleNear) loadClip(c.dir).then(()=>{ if(curCard()===en && !clipT) placeIdle(); }); }
  for(const k of ['atk','delay','miss','enter','down','hurt']){ const c=clipFor(k,en); if(c && c.sweepImg) (new Image()).src=c.sweepImg; if(c && c.exitDive && c.exitDive.sweepImgs) c.exitDive.sweepImgs.forEach(k=>{ (new Image()).src=asset(k); }); } }
function preloadDodge(en){ for(const d of dodgeDirs(en)) loadClip(d); }   // sweep＝A 本體（準備動作之後那一支，-2550）
/* ══ 換卡就放掉上一張卡的動檔（12-04 效能副理，王座徘徊者空戰：一般態 ≈212 MB 解碼點陣一路留到覺醒態打完）══
   同一場裡換卡（型態切換 morph、連戰換下一隻）時，上一張卡用過、新卡用不到的資料夾從 clipCache 拿掉、它自己縮出來的 blob 一併 revoke。
   ⚠ 新卡也用得到的（共用待機、共用動作片）不放。正在畫面上的那一格照樣顯示：放的是快取的參照，不是 DOM。閉棺 releaseBattleMemory 照舊整批清。 */
function dropCardClips(prev, en){ if(!prev || prev===en || prev.group) return;
  const keep=new Set([...actionClipDirs(en), ...dodgeDirs(en), ...idleDirsOf(en)]);
  for(const d of [...actionClipDirs(prev), ...dodgeDirs(prev), ...idleDirsOf(prev)]){ if(keep.has(d)) continue; const c=clipCache[d]; if(!c) continue;
    for(const u of (c.blobs||[])){ URL.revokeObjectURL(u); const i=frameBlobs.indexOf(u); if(i>=0) frameBlobs.splice(i,1); }
    delete clipCache[d]; } }
/* ══ 守墓者三態換態全清（12-08 Ray：「在手機上越跑效能越差」「進入祭壇就全清 三態只要其中一態出了 前一態就全清掉」）══
   dropCardClips 只放「上一張」；這一支放**快取裡所有這張卡用不到的**（車輪戰／劇情連著三態，前兩態都還掛著），
   連群戰逐人片與戰前預載的參照一起。卡上 formPurge:1。 */
function purgeOtherForms(en){
  const keep=new Set([...actionClipDirs(en), ...dodgeDirs(en), ...idleDirsOf(en), state.enterClipOverride]);   // 戰鬥卡 enterClip 已先抓好，別放掉
  for(const d of Object.keys(clipCache)){ if(keep.has(d)) continue; const c=clipCache[d];
    for(const u of ((c && c.blobs)||[])){ URL.revokeObjectURL(u); const i=frameBlobs.indexOf(u); if(i>=0) frameBlobs.splice(i,1); }
    delete clipCache[d]; }
  memberClips.clear(); memberHeld.clear(); warmImgs=[];
}
/* 這隻怪有沒有 M（點錯）動作：點錯播的是延時那一支（ENEMY_DELAY），有它就算有 M（ver -2523）。 */
/* ══ 只有一支攻擊動畫的怪：延時／點錯一律照攻擊的受擊特效與音效（ver -2678，Ray：「蠕蟲全攻擊受擊跟音效都一樣」「都要一樣」「只有單一攻擊動畫的怪一體適用」）══
   單隻：有 ENEMY_ATK、沒有延時片（點錯沒有自己的片時借的也是延時片）⇒ combat 的 fxKind 把 delay／wrong 讀成 assault（判定只有這一支）。
   群戰：那一隻拿攻擊片代演 D／M 時，memberActOnce 記的 actFx 用牠攻擊那一套（片上 hitFx，沒寫就是群戰卡的 assault）。 */
export function singleAttackAnim(kind){ return !groupCard && !!clipFor('atk') && !clipFor('delay') && !(kind==='wrong' && ENEMY_MISS[imgStem(curCard()||{})]); }   // 有自己的 M 片（ENEMY_MISS）時點錯照卡上的 wrong（ver -3162，王座徘徊者的吼）
function cardAssaultKey(){ const h=groupCard && groupCard.hitFx && groupCard.hitFx.assault; return typeof h==='string' ? h : (h && h.type) || null; }
export function hasMissClip(){ return groupCard ? groupHas('miss') : (!!clipFor('miss') || !!(curCard()||{}).featherBlock || !!(curCard()||{}).missStare); }   // 羽蛇的 M＝羽毛封窗（程式特效，沒有動檔，ver -2792）
export function hasActionClips(){ return groupCard ? (groupHas('atk') || groupHas('delay')) : !!(clipFor('atk') || clipFor('delay')); }   // 這隻怪有攻擊／延時動畫嗎（ver -2496）
/* ══ A／D／M 重疊＝排隊（12-03，Ray：「已播的動畫不會中斷 排隊播完」→ 同日改「先到者優先」）══
   正在播 A／D／M 時又來一支 A／D／M ⇒ 不打斷，排進 actQ；播完一支取下一支，**照到達順序**（D 先到就先播完 D 再播 A）。
   A 開播那一刻叫 opts.onStart（defense：清圈＋D 倒數重算，Ray：「A 一播就清圈清 D」）。
   同一筆欠著的 M 不重複排（combat 的 owedMiss 併帳），所以 M 不管點錯幾次只播一次。
   扣血跟著那一支真的播到打到那一格（呼叫端傳 opts.onHit，排隊時由這裡在開播後的 tHit 叫）。
   換怪／倒地／收待機（dropActQ）一律清掉隊伍，還沒播的那幾下不扣血。 */
const ACT_Q_KINDS={ atk:1, delay:1, miss:1 };
let clipKind=null, actQ=[], clipEndAt=0, adClipSeq=0;
export function adSeq(){ return adClipSeq; }   // 第幾支 A／D 片（12-06：combat 判「同一段 A／D 裡被吸收的 M 只翻一次面」）
function dropActQ(){ actQ=[]; }
/* 還有一支 M 在播（還沒播完）或排著嗎 —— combat 的欠帳（owedMiss）只在這時有效；怪被打死／換怪隊伍清掉就作廢（12-03 Ray：「打死就作廢」） */
export function missPlaying(){ return !!clipT && clipKind==='miss'; }   // M 正在播（12-05：播放中再點錯不重播）
export function missPending(){ return (!!clipT && clipKind==='miss') || actQ.some(q=>q.kind==='miss'); }
/* A 或 D 正在播或排著嗎 —— 這時點錯不另排 M，當下結算（12-03 Ray 過的第 2 條：M 被 A／D 吸收） */
export function adBusy(){ return (!!clipT && (clipDuel || clipKind==='atk' || clipKind==='delay' || clipKind==='retract')) || actQ.some(q=>q.kind==='atk' || q.kind==='delay'); }   // 12-06：光束破棺片／R（retract）播放中也算 —— 光束算 A，期間點錯當下結算、不另排 M（12-03 規則第 2 條）
/* 盤面效果在觸發當下發生、不跟著動畫的打到格（12-03 Ray 過的第 1 條：晚到的 M 不准碎到下一盤）。
   這張表列的 fx 由 boardFxNow 當場跑，動作片播放時跳過（opts.boardDone）。要加新的盤面效果就加進來。 */
const BOARD_NOW={ shatterHalf:1 };
export function boardFxNow(kind){ const c=clipFor(kind); if(!c) return; (c.fx||[]).forEach(f=>{ if(BOARD_NOW[f.type]) clipFx(f, null); }); }
function nextActQ(){ if(!actQ.length || state.over || state.enemyHp<=0){ actQ=[]; return false; }
  const q=actQ.shift();
  if(ACT_Q_KINDS[q.kind] && api.admBeam && api.admBeam(q.kind)) return true;   // 12-06 Ray（數不清）：排著的 A／D／M 輪到時上棺在場 ⇒ 改成光束破棺（這一支作廢，光束片接手）
  playActionClip(q.kind, q.onDone, q.opts); return true; }
let downEndAt=0, clipT=0, clipEl=null, downFor=null;   // downFor：這一隻的倒地片已經播了（purgeEnemy 冪等用）
/* 平時站遠（ENEMY_ATK 的 `far`，ver -2473）：用 CSS 的獨立 `scale` 屬性縮 —— 不碰 transform，受擊動畫照常疊上去。
   立繪本體、待機層、攻擊層三個都套（誰在畫面上就是誰）。 */
const FAR_ORIGIN='50% 78%';
function farOf(en){ en=en||curCard(); const c=clipFor('atk',en); return (c && c.far) || 1; }
function applyFar(en){ const k=farOf(en); for(const el of [$('enemyImg'), idleEl, clipEl]) if(el){ el.style.transformOrigin=FAR_ORIGIN; el.style.scale = k===1 ? '' : String(k); } }
/* 演一次；回傳「還要幾毫秒才打到玩家」（扣血延到那一格），沒演就回 0。 */
/* 飛回待機（12-03 Ray：「不一定從右邊飛回 可能從任何地方飛回 速度也不一定要快 遠近最好是由近到遠歸位」）：
   隨機方向從敵窗外、放大（近）飛進來，邊飛邊縮回原大小（遠）；長度在 base 的 0.9～1.6 倍之間隨機。回傳實際毫秒（呼叫端照它收尾）。 */
/* 衝撞劃過（12-03，王座徘徊者一般態 M）：俯視圖（頭朝左）兩張每 swapMs 換一張＝飄帶鐵鍊快飄；隨機角度從敵窗外劃到對面敵窗外，
   頭轉向行進方向；整隻寬約敵窗寬 × sweepSize。只在 #top 裡（overflow:hidden）。 */
function topRamSweep(ED){ const top=$('top'); if(!top) return; const W=top.clientWidth, H=top.clientHeight;
  const srcs=ED.sweepImgs.map(asset), ms=ED.sweepMs||500, w=W*(ED.sweepSize||1.3), h=w*2/3, a=Math.random()*Math.PI*2, ux=Math.cos(a), uy=Math.sin(a);
  const L=Math.hypot(W,H)/2+Math.hypot(w,h)/2+10, cx=W/2, cy=H/2, rot=(a*180/Math.PI)-180;   // 圖的頭朝左（−x）⇒ 轉到行進方向
  const im=document.createElement('img'); im.alt=''; im.src=srcs[0];
  im.style.cssText=`position:absolute;left:${(cx-w/2).toFixed(0)}px;top:${(cy-h/2).toFixed(0)}px;width:${w.toFixed(0)}px;height:${h.toFixed(0)}px;pointer-events:none;z-index:7;`;
  top.appendChild(im); if(ED.sweepSe) playEntranceSe(ED.sweepSe, true);   // 衝撞那一下的音（12-03 Ray：「衝擊用的是龍吟音效」）
  let k=0; const sw=setInterval(()=>{ k=(k+1)%srcs.length; im.src=srcs[k]; }, ED.swapMs||60);
  const an=im.animate([{transform:`translate(${(-ux*L).toFixed(0)}px, ${(-uy*L).toFixed(0)}px) rotate(${rot.toFixed(1)}deg)`},{transform:`translate(${(ux*L).toFixed(0)}px, ${(uy*L).toFixed(0)}px) rotate(${rot.toFixed(1)}deg)`}],{duration:ms,easing:'linear',fill:'forwards'});
  const end=()=>{ clearInterval(sw); im.remove(); }; an.onfinish=end; an.oncancel=end; setTimeout(end, ms+200); }
let crashAt=0;
/* ══ 光點攻擊（卡上 orbAssault，12-03 Ray 王座徘徊者空戰覺醒態：「A用M的前段縮緊的那一段 不會馬上攻擊 會從頭上光點飛出四個光點在畫面隨機處
   分散一點 每一個光點都有一個攻擊圈 沒點掉那個光點就會朝玩家射出光束」）══
   defense 出圈前問 orbWave（演收翅、回傳收到最緊要幾毫秒）；每出一顆圈叫 orbThreat（頭上光點飛到那顆圈、回傳光點元素）；
   圈沒點掉落下時叫 orbBeam（光點朝鏡頭射光束、回傳打到要幾毫秒）；圈被點掉／收掉叫 orbGone。 */
function headPoint(){ const img=$('enemyImg'), card=(GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}, bf=card.beamFrom||{ x:0.5, y:0.25 }, pwh=portraitWH(img);
  if(!img || !pwh){ const t=$('top'), r=t && t.getBoundingClientRect(); return r ? { x:r.left+r.width/2, y:r.top+r.height*0.3 } : { x:innerWidth/2, y:innerHeight*0.25 }; }
  const r=img.getBoundingClientRect(), k=Math.min(r.width/pwh[0], r.height/pwh[1]), dw=pwh[0]*k, dh=pwh[1]*k, pos=(card.fit&&card.fit.pos)||'center bottom',
        m=/(\d+(?:\.\d+)?)%/.exec(pos), py=m ? (+m[1]/100) : (/bottom/.test(pos) ? 1 : /top/.test(pos) ? 0 : 0.5);
  return { x:r.left+(r.width-dw)/2+dw*bf.x, y:r.top+(r.height-dh)*py+dh*bf.y }; }
export function orbWave(){ const en=curCard(); if(!(en && en.orbAssault)) return 0; const c=clipFor('atk', en); if(!c) return 0;
  playActionClip('atk'); return c.orbAt>0 ? Math.round(c.orbAt*1000/((clipCache[c.dir] && clipCache[c.dir].j && clipCache[c.dir].j.fps)||24)) : 800; }
/* ══ 毒氣（卡上 gasAssault:{at,col}，12-14 Ray 骨蕨懸刺者 A：「毒氣是用張嘴動畫向下噴出大量毒氣 遮擋演出窗 點不到反擊」「毒氣用程式」
   「清毒氣的條件是清盤 向左右散去 清盤一樣播uglake_spider_mouth_cut 但是不噴毒氣 加入以嘴為中心的動態模糊 吼叫效果」）══
   · 攻擊圈一冒出來（defense 生圈時呼叫 orbThreat）：牠張嘴（A 片 6 格循環、不回待機）、嘴裡往下一直噴毒氣團；
     毒霧（左右兩半）罩在演出窗最上面（z 10，在攻擊圈 #redDots z9 之上、吃掉點擊）⇒ 圈點不到、不能反擊。
   · 圈全沒了（落下／被 D 清掉）：停噴、閉回待機，但毒霧留著 —— 之後的圈照樣被罩住。
   · **清盤**（combat.clearBoard → gasClear）：毒霧被吼散（從嘴往外一衝就淡掉，不往左右散）；牠再播一次張嘴片、不噴毒氣，改在嘴上放吼叫（roar：聲波＋迎面動態模糊）。 */
let gasOn=false, gasVeil=null, gasT=0, gasW=0, gasVeilFresh=false, gasHoldUntil=0;   // gasHoldUntil：噴毒期間爬牆停腳（跟牆一起捲，startWallCrawl 讀）
/* 嘴在畫面上的哪一點（12-14 A.L.：噴出點與吼叫中心要跟著爬牆的蜘蛛走）：取「現在看得見的那一層」（片子層可見就用它，否則待機層）的實際外框（含爬牆的 scale／translate）× at */
function gasMouth(el, at){ const top=$('top'); if(!top) return null; const A=at||[0.5,0.5], vis=e=>e && e.isConnected && e.style.visibility!=='hidden' && getComputedStyle(e).display!=='none';
  const e=(vis(el) && el) || (vis(clipEl) && clipEl) || (vis(idleEl) && idleEl) || $('enemyImg'); if(!e) return null;
  const hr=top.getBoundingClientRect(), r=e.getBoundingClientRect(); if(!r.width) return null;
  return { x:r.left-hr.left+r.width*A[0], y:r.top-hr.top+r.height*A[1], W:top.clientWidth, H:top.clientHeight }; }
function gasPuffs(el, at, col, n, dim){ const op=dim>0 ? dim : 1; const top=$('top'); if(!top) return; const W=top.clientWidth, H=top.clientHeight, C=(col||[132,178,70]).join(','), A=at||[0.5,0.5];
  let ox=W/2, oy=H*0.45; { const m=gasMouth(el, A); if(m){ ox=m.x; oy=m.y; } }
  smoke.gasPuffs(top, ox, oy, col, n, op); }   // 畫布（12-18）
function gasVeilOn(G){ if(gasVeil) return; const top=$('top'); if(!top) return; const C=(G.col||[132,178,70]).join(',');
  const v=document.createElement('div'); v.className='gas-veil'; v.style.cssText='position:absolute;inset:0;z-index:10;pointer-events:auto;';
  const eat=e=>{ e.preventDefault(); e.stopPropagation(); }; v.addEventListener('touchstart', eat, { passive:false }); v.addEventListener('click', eat);
  v.style.background=`linear-gradient(to bottom,rgba(${C},.62) 0%,rgba(${C},.84) 45%,rgba(${C},.93) 100%)`;   // 整片一層（12-14 Ray：「中間那條線怎麼還在」—— 原本左右兩半拼、接縫有一條線）
  top.appendChild(v); v.animate([{opacity:0},{opacity:1}],{duration:450,easing:'ease-out',fill:'forwards'}); gasVeil=v; gasVeilFresh=true; setTimeout(()=>{ gasVeilFresh=false; }, 900); }   // 毒氣團只在起霧那一段噴（霧滿了就不再往上疊）
function gasStart(en){ const G=en.gasAssault||{}, fresh=!gasVeil; gasVeilOn(G); if(gasOn) return; gasOn=true;   // 已經起霧了又噴（12-14 Ray：「就算霧了又噴 畫面也不要疊加」）：只張嘴、不再加毒氣團
  const c=clipFor('atk', en), mouth=c ? { dir:c.dir, hit:0, inPlace:true } : null;
  /* 別的動作片正在播（D 撲襲／踉蹌…）就不插嘴：等它播完再張嘴（12-14：插進去會把 D 的甩出打斷、蜘蛛停在畫面外） */
  /* D／M 到了就讓位（12-14 Ray：「撲襲是D攻擊 為什麼D沒滿就撲上來了?」—— 以前張嘴循環一直佔著，D 只能排隊，排到圈收掉才播，那時 D 條早已重算，看起來像 D 沒滿就撲）：
     有東西在排隊 ⇒ 停噴（霧留著）、立刻放排隊的那一支（張嘴片是 hold，播完不會自己接排隊，排著的一律在這裡放） */
  const loop=()=>{ if(actQ.length){ gasSprayEnd(); if(!nextActQ() && !clipT) idleBack(); return; } if(!gasOn){ if(!clipT) idleBack(); return; } if(clipT && clipKind && clipKind!=='atk'){ setTimeout(loop, 120); return; } if(mouth && clipCache[mouth.dir]) playActionClip('atk', loop, { clip:mouth, hold:true }); };
  /* 每一次都照樣噴（12-14 Ray：「不疊加但是還是要噴出」）：噴一陣（約 0.9 秒）就停 —— 不再整段圈期間一直往上堆；霧已經在的話毒氣團淡一點，畫面不會越噴越濃 */
  gasVeilFresh=true; clearTimeout(gasStart._t); gasStart._t=setTimeout(()=>{ gasVeilFresh=false; }, 900);
  if(G.se){ const k=G.se; SFX.play(asset(k), sfxGain(k)); }   // 噴毒聲（卡上 gasAssault.se）
  const dim=fresh ? 1 : 0.55; loop(); gasPuffs(null, G.at, G.col, 14, dim); gasT=setInterval(()=>{ if(gasOn && gasVeilFresh) gasPuffs(null, G.at, G.col, 5, dim); }, 160);
  gasW=setInterval(()=>{ if(state.over || !state.threats || !state.threats.length) gasSprayEnd(); }, 120); }
/* A 落下那一刻噴毒（12-14 Ray：「攻擊圈沒縮完為什麼就噴毒?」—— 取代出圈就噴）：起霧（霧在了就不加濃）＋毒氣團噴一陣＋噴毒聲；霧罩著之後新出的圈就點不到，留到清盤 */
function gasLand(en, el){ const G=en.gasAssault||{}, fresh=!gasVeil; gasVeilOn(G); gasHoldUntil=performance.now()+1000; if(G.se){ const k=G.se; SFX.play(asset(k), sfxGain(k)); }
  const dim=fresh ? 1 : 0.55; gasPuffs(el, G.at, G.col, 14, dim); let n=0; const t=setInterval(()=>{ if(++n>4 || state.over){ clearInterval(t); return; } gasPuffs(null, G.at, G.col, 5, dim); }, 160); }
function gasSprayEnd(){ gasOn=false; clearInterval(gasT); clearInterval(gasW); gasT=gasW=0; }
/* 清盤：毒霧左右散、張嘴片再播一次（不噴毒），嘴上吼叫＋動態模糊 */
export function gasClear(){ const en=curCard(), G=en && en.gasAssault; if(!G || !gasVeil) return false; gasSprayEnd();
  const v=gasVeil; gasVeil=null; v.style.pointerEvents='none';
  /* 被吼散（12-14 Ray：「不要往兩邊散開了 就被吼散就好」）：吼叫那一刻整片霧從嘴往外一衝就散（放大＋糊開＋淡出） */
  setTimeout(()=>{ const m=gasMouth(null, G.at); v.style.transformOrigin=m ? `${m.x.toFixed(0)}px ${m.y.toFixed(0)}px` : `${((G.at||[0.5,0.5])[0]*100).toFixed(0)}% ${((G.at||[0.5,0.5])[1]*100).toFixed(0)}%`;   /* 從嘴（蜘蛛現在的位置）往外一衝 */ v.animate([{transform:'scale(1)',filter:'blur(0px)',opacity:1},{transform:'scale(1.6)',filter:'blur(14px)',opacity:0}],{duration:420,easing:'cubic-bezier(.2,.7,.4,1)',fill:'forwards'}); }, 40);
  setTimeout(()=>v.remove(), 600);
  const c=clipFor('atk', en), busy=clipT && clipKind && clipKind!=='atk';
  if(!busy && G.roarSe){ const k=G.roarSe; SFX.play(asset(k), sfxGain(k)); }   // 吼散毒霧的叫聲（卡上 gasAssault.roarSe）   // 同一次清盤正在放踉蹌（D 爪擊循環被打退）：不搶那支片，只吼散霧
  if(c && !busy) playActionClip('atk', null, { clip:{ dir:c.dir, hit:0, inPlace:true, fx:[{ frame:1, type:'roar', at:G.at||[0.5,0.5] }] } });
  /* 12-14 Ray：「被擊落不要有音波效果」—— 清盤同時在放踉蹌（被擊落）就只散霧、不出聲波 */
  return true; }
function gasKill(){ gasSprayEnd(); if(gasVeil){ gasVeil.remove(); gasVeil=null; } }
export function orbThreat(th){ const en=curCard(); if(!(en && en.orbAssault) || !th || !th.el) return null;
  const h=headPoint(), tr=th.el.getBoundingClientRect(), tx=tr.left+tr.width/2, ty=tr.top+tr.height/2, R=Math.max(10, Math.min(innerWidth,innerHeight)*0.035);
  { const L=[].concat(en.orbSe||[]); if(L.length){ const k=L[Math.floor(Math.random()*L.length)]; SFX.play(asset(k), sfxGain(k)); } }   // 光點分出來的聲音（卡上 orbSe，每顆隨機一支；12-03）
  const o=document.createElement('div'); o.className='dragon-orb';
  o.style.cssText=`position:fixed;left:${(tx-R).toFixed(0)}px;top:${(ty-R).toFixed(0)}px;width:${(2*R).toFixed(0)}px;height:${(2*R).toFixed(0)}px;border-radius:50%;pointer-events:none;z-index:8990;`+
    'background:radial-gradient(circle,#fff 0%,#fff6d0 35%,rgba(255,214,120,.55) 60%,rgba(255,200,80,0) 72%);box-shadow:0 0 18px 6px rgba(255,230,160,.7);';
  document.body.appendChild(o);
  o.animate([{ transform:`translate(${(h.x-tx).toFixed(0)}px, ${(h.y-ty).toFixed(0)}px) scale(.4)`, opacity:.9 },{ transform:'none', opacity:1 }], { duration:420, easing:'cubic-bezier(.2,.7,.3,1)' });
  /* 光點在圈裡脈動：以前是 filter:brightness 無限動畫（filter 不走合成器 ⇒ 每顆每幀重繪，12-04 效能副理）。
     改成疊一層白光、只動 opacity（合成器做），看起來同樣是「亮一下」。 */
  { const p=document.createElement('i'); p.style.cssText='position:absolute;inset:0;border-radius:50%;pointer-events:none;opacity:0;background:radial-gradient(circle,#fff 0%,rgba(255,250,225,.9) 45%,rgba(255,236,170,0) 72%);';
    o.appendChild(p); p.animate([{ opacity:0 },{ opacity:.6 },{ opacity:0 }], { duration:700, iterations:Infinity, delay:420 }); }
  { const A=R*0.6, ph=Math.random()*Math.PI*2, k=[]; for(let i=0;i<=8;i++){ const a=ph+i*Math.PI/4; k.push({ translate:`${(Math.cos(a)*A).toFixed(1)}px ${(Math.sin(a*1.7)*A*0.7).toFixed(1)}px` }); }
    o.animate(k, { duration:2200+Math.random()*900, iterations:Infinity, delay:420, easing:'ease-in-out' }); }   // 小幅飄動（12-03 Ray：「光點也要小幅飄動」）
  return o; }
export function orbGone(o){ if(!o) return; o.getAnimations().forEach(a=>{ try{ a.cancel(); }catch(_){} });
  /* 被打掉：光點往右飛散（12-03 Ray：「打掉要光點往右飛散」）—— 本體往右甩出縮小淡掉，另外撒幾顆碎光往右上右下散開 */
  const r=o.getBoundingClientRect(), W=innerWidth, d=r.width;
  o.animate([{ transform:'none', opacity:1 },{ transform:`translate(${(W*0.35).toFixed(0)}px, ${((Math.random()-0.5)*d*2).toFixed(0)}px) scale(.3)`, opacity:0 }], { duration:380, easing:'cubic-bezier(.2,.6,.4,1)', fill:'forwards' }).onfinish=()=>o.remove();
  for(let k=0;k<6;k++){ const p=document.createElement('div'), sz=Math.max(4, d*(0.18+Math.random()*0.2));
    p.style.cssText=`position:fixed;left:${r.left+r.width/2-sz/2}px;top:${r.top+r.height/2-sz/2}px;width:${sz}px;height:${sz}px;border-radius:50%;pointer-events:none;z-index:8990;background:radial-gradient(circle,#fff 0%,#ffe9a8 50%,rgba(255,210,120,0) 75%);`;
    document.body.appendChild(p); const ang=(Math.random()-0.5)*1.3, dist=W*(0.18+Math.random()*0.3);
    p.animate([{ transform:'none', opacity:1 },{ transform:`translate(${(Math.cos(ang)*dist).toFixed(0)}px, ${(Math.sin(ang)*dist).toFixed(0)}px) scale(.4)`, opacity:0 }], { duration:420+Math.random()*200, easing:'cubic-bezier(.2,.7,.4,1)', fill:'forwards' }).onfinish=()=>p.remove();
    setTimeout(()=>p.remove(), 900); }
  setTimeout(()=>o.remove(), 600); }
/* 光束（12-03 Ray：「要射出光束由下往上掃過」「現在怎麼看都像是順逆時針轉 沒有往臉上掃過來的感覺」）：
   把光束當成 3D：方向由「朝下」經「正對鏡頭」轉到「朝上」（φ 0→π）。投影到畫面上：
     · 光束長度 ∝ |cosφ|（正對鏡頭時縮成一點）、末端寬度隨「靠近鏡頭」(sinφ) 放大
     · 正對鏡頭那一瞬＝從光點炸開蓋滿畫面的光（打到）
   ⚠ 12-04 效能副理：以前**每一發各開一張全畫面 DPR 畫布＋各自一支 rAF**（D 齊射實測同時 8 張，一張 750×1624 ≈4.9 MB）。
     現在所有還在射的光束畫在**同一張**畫布、同一支 rAF；畫法與時序照舊，最後一發射完畫布才收。 */
let beamCv=null, beamG=null, beams=[], beamRaf=0, beamGeo=null;
function beamTick(now){ beamRaf=0; if(!beamCv) return; const { W, H }=beamGeo; beamG.clearRect(0,0,W,H);
  beams=beams.filter(b=>now-b.t0 < b.ms);
  for(const b of beams){ const g=beamG, { ox, oy, ms, L, wb }=b, t=Math.min(1,(now-b.t0)/ms), ph=t*Math.PI, sn=Math.sin(ph), cs=Math.cos(ph);
    const ex=ox, ey=oy+cs*L, we=wb*(1+5*sn*sn), a=t<0.85 ? 1 : (1-t)/0.15;
    if(Math.abs(cs)>0.02){   // 錐形光束：光點端細、末端寬（越近鏡頭越寬）
      const gr=g.createLinearGradient(ox,oy,ex,ey); gr.addColorStop(0,`rgba(255,255,255,${a})`); gr.addColorStop(0.5,`rgba(255,240,190,${0.9*a})`); gr.addColorStop(1,`rgba(255,210,120,${0.35*a})`);
      g.fillStyle=gr; g.beginPath(); g.moveTo(ox-3,oy); g.lineTo(ox+3,oy); g.lineTo(ex+we/2,ey); g.lineTo(ex-we/2,ey); g.closePath(); g.fill();
      g.fillStyle=`rgba(255,255,255,${0.8*a})`; g.beginPath(); g.moveTo(ox-1,oy); g.lineTo(ox+1,oy); g.lineTo(ex+we/6,ey); g.lineTo(ex-we/6,ey); g.closePath(); g.fill(); }
    const R=Math.max(W,H)*(0.06+1.3*Math.pow(sn,4)), rg=g.createRadialGradient(ox,oy,0,ox,oy,R);   // 光點的光暈：正對鏡頭時炸開蓋滿畫面
    rg.addColorStop(0,`rgba(255,255,255,${a})`); rg.addColorStop(0.35,`rgba(255,246,210,${0.85*a*sn+0.15*a})`); rg.addColorStop(1,'rgba(255,220,140,0)');
    g.fillStyle=rg; g.beginPath(); g.arc(ox,oy,R,0,Math.PI*2); g.fill(); }
  if(beams.length) beamRaf=requestAnimationFrame(beamTick); else beamDone(); }
function beamDone(){ cancelAnimationFrame(beamRaf); beamRaf=0; beams=[]; if(beamCv) beamCv.remove(); beamCv=null; beamG=null; }
export function orbBeam(o){ if(!o) return 0; const r=o.getBoundingClientRect(); o.getAnimations().forEach(a=>{ try{ a.cancel(); }catch(_){} }); o.remove();
  const app=$('app')||document.body, ar=app.getBoundingClientRect(), W=ar.width, H=ar.height;
  if(!beamCv || !beamCv.isConnected){ beamDone(); const dpr=Math.min(2, devicePixelRatio||1);
    beamCv=document.createElement('canvas'); beamCv.width=Math.round(W*dpr); beamCv.height=Math.round(H*dpr);
    beamCv.style.cssText=`position:fixed;left:${ar.left}px;top:${ar.top}px;width:${W}px;height:${H}px;pointer-events:none;z-index:8995;`;
    document.body.appendChild(beamCv); beamG=beamCv.getContext('2d'); beamG.scale(dpr,dpr); beamGeo={ W, H, left:ar.left, top:ar.top }; }
  const ms=520, t0=performance.now();
  beams.push({ ox:r.left+r.width/2-beamGeo.left, oy:r.top+r.height/2-beamGeo.top, ms, L:beamGeo.H*1.15, wb:beamGeo.W*0.22, t0 });
  if(!beamRaf) beamRaf=requestAnimationFrame(beamTick);
  setTimeout(()=>{ if(beamCv && !beams.some(b=>performance.now()-b.t0 < b.ms)) beamDone(); }, ms+300);   // 背景分頁 rAF 停了也要收
  return Math.round(ms*0.5); }
/* ══ 遠影 D（12-03，Ray 王座徘徊者空戰覺醒態）══
   combat 判定、這裡只演：farStart＝振翅向上飛出畫面 → 極遠方的純黑小影子（一般態的側飛待機、鏡射成往右飛）在天際線附近由左往右慢飛、
   小幅漂移、尾巴拉一條白色飛機雲；farBeam＝從頭部橫掃光線（打到那一刻叫 api.farHit 扣血清盤、光遮住身體時撤掉遠景）→ 待機飛回；
   farEscape＝完美清盤：加速往左飛出畫面 → 待機飛回（防禦成功）。參數全在卡上的 farD（鐵律 1）。 */
let far=null;
const farSilDir=C=>(C && C.sil) || 'resources/enemy/anim/mon_dragon_v1_flight_side_idle_v1_slim/';   // 遠影黑影用哪一支側飛片（farSil 與 actionClipDirs 共用，鐵律 7）
const TRAIL_STEP_MS=40, TRAIL_BANDS=16;   // 飛機雲的取樣間隔與透明度分桶（12-04 效能副理）
const farCfg=()=>{ const c=((GAME_CONFIG.enemies||{})[state.currentEnemyKey]||{}).farD; return (c && typeof c==='object') ? c : {}; };
function farKill(){ if(!far) return; if(far.up){ driftPin=false; clearTimeout(clipT); clipT=0; clipKind=null; const e=far.upEl; if(e) e.getAnimations().forEach(a=>{ try{ a.cancel(); }catch(_){} }); }   // 飛離片還在播就一起收（12-04）
  cancelAnimationFrame(far.raf); clearInterval(far.ft); (far.timers||[]).forEach(clearTimeout); far.host && far.host.remove(); far=null; }
export function farActive(){ return !!far; }
export function farStart(){ farKill(); killSettle(); const C=farCfg(), host0=$('top'); if(!host0) return;
  clearTimeout(clipT); clipT=0; clipKind=null; dropActQ(); if(clipEl){ clipEl.remove(); clipEl=null; }
  const eImg=$('enemyImg'), el=idleEl || eImg, hr=host0.getBoundingClientRect(), er=el.getBoundingClientRect();
  far={ timers:[], host:null, raf:0, ft:0, mode:'idle' };
  /* 飛離畫面（12-04 Ray：「飛離畫面用這個 最後留尾保持原幀數移出畫面」）：卡上 farD.upClip ＝ Kling 翻滾片（idle→側飛→翻滾→俯視），
     片尾（anim.json 的 tailFrom 起）由 slideOut 推出敵窗；播完才換遠影。片子沒載好就退回下面的「往上拉出」。 */
  /* 12-04 Ray：「hitfall_cut 也可以用 跟飛離一起進輪播」「我剛剪的是飛離不是受擊」⇒ 那支 cut 是另一支飛離片；upClip 可以是陣列，每次從載好的那幾支隨機挑一支 */
  const UCs=[].concat(C.upClip||[]).filter(c=>c && c.dir && clipCache[c.dir] && clipCache[c.dir].fr), UC=UCs[(Math.random()*UCs.length)|0], UL=UC && clipCache[UC.dir];
  if(UL && UL.fr){ far.up=true; SFX.play(asset('se_dragon_flapgust'), sfxGain('se_dragon_flapgust'));
    playActionClip('farup', e=>{ driftPin=false; if(!far) return; far.up=false; far.upEl=null; clearInterval(idleT); idleT=0;
      if(idleEl) idleEl.style.visibility='hidden'; if(clipEl){ clipEl.remove(); clipEl=null; } eImg.style.visibility='hidden';
      if(e) e.getAnimations().forEach(a=>{ try{ a.cancel(); }catch(_){} }); farSil(C); }, { clip:UC, hold:true });
    far.upEl=idleEl || clipEl; return; }
  /* 振翅向上飛出畫面：待機照播，整隻往上拉出敵窗 */
  const up=er.bottom-hr.top+20, ms=C.upMs||800;
  el.animate([{ transform:'none' },{ transform:`translateY(${(-up*0.15).toFixed(0)}px)`, offset:0.25 },{ transform:`translateY(${(-up).toFixed(0)}px) scale(.85)` }], { duration:ms, easing:'cubic-bezier(.5,0,.8,.4)' });
  SFX.play(asset('se_dragon_flapgust'), sfxGain('se_dragon_flapgust'));
  far.timers.push(setTimeout(()=>{ if(!far) return; clearInterval(idleT); idleT=0; if(idleEl) idleEl.style.visibility='hidden'; eImg.style.visibility='hidden'; farSil(C); }, ms));
}
function farSil(C){ const top=$('top'); if(!top || !far) return; const r=top.getBoundingClientRect(), W=r.width, H=r.height;
  const host=document.createElement('div'); host.className='far-sky'; host.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:4;overflow:hidden;'; top.appendChild(host); far.host=host;
  const dpr=Math.min(2, devicePixelRatio||1), cv=document.createElement('canvas'); cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); cv.style.cssText=`position:absolute;left:0;top:0;width:${W}px;height:${H}px;`; host.appendChild(cv);
  const g=cv.getContext('2d'); g.scale(dpr,dpr);
  const sil=document.createElement('img'); sil.alt=''; const sh=H*(C.h||0.09); let sw=sh*1.5;
  sil.style.cssText=`position:absolute;left:0;top:0;height:${sh.toFixed(1)}px;filter:brightness(0);transform-origin:50% 50%;`; host.appendChild(sil);
  far.g=g; far.W=W; far.H=H; far.sw=sw; far.sh=sh; far.sil=sil; far.cv=cv; far.trail=[]; far.mode='fly';
  const dir=farSilDir(C);
  loadClip(dir).then(L=>{ if(!far || !L || !L.fr) return; let i=0; const fr=L.fr, px=L.j.px||[fr[0].naturalWidth, fr[0].naturalHeight]; sw=sh*px[0]/px[1]; far.sw=sw; sil.style.width=sw.toFixed(1)+'px';
    const put=()=>{ sil.src=fr[i].src; padFit(sil, rcOf(L.j,i), sw, sh); }; put();
    far.ft=setInterval(()=>{ i=(i+1)%fr.length; put(); }, 1000/((L.j.fps||24)*(C.flapRate||0.6))); });   // 遠方：振翅放慢一點
  const y0=H*(C.y||0.34), cross=C.crossMs||18000, t0=performance.now(); far.x=W+sw; far.y=y0; far.vx=(W+2*sw)/cross; far.last=t0;
  const ph1=Math.random()*6, ph2=Math.random()*6;
  const step=now=>{ if(!far) return; const dt=Math.min(64, now-far.last); far.last=now; const t=(now-t0)/1000;
    if(far.mode==='fly'){ const tE=now-t0, eMs=C.enterMs||900, xm=W*(C.enterX||0.55), x0=W+far.sw;   // 12-03 Ray：「快速進到畫面偏中間」「由右往左飛才對」⇒ 從右邊快速切進到偏中間（減速），之後才慢慢往左
      if(tE<eMs){ const u=tE/eMs; far.x=x0-(x0-xm)*(1-Math.pow(1-u,3)); } else far.x=Math.max(far.sw*0.6, xm-(tE-eMs)*W/(C.cruiseMs||40000)); }
    else if(far.mode==='escape'){ far.vx-=dt*W/180000; far.x+=far.vx*dt*Math.min(3, 1+(now-far.escT)/400); }   // 防禦成功：照原方向往左加速飛出畫面
    far.y=y0; const tilt=0;   // 12-03 Ray：「遠方要飛直線」「飛機雲保持水平不要斜」⇒ 不漂移、不傾斜
    const mir=1;   // 素材本來就朝左＝由右往左飛，不鏡射（12-03 Ray）
    sil.style.transform=`translate(${(far.x-far.sw/2).toFixed(1)}px, ${(far.y-far.sh/2).toFixed(1)}px) scaleX(${mir}) rotate(${tilt.toFixed(1)}deg)`;
    const tx=far.x - mir*(-1)*0.0 + (mir<0 ? -far.sw*0.30 : far.sw*0.30), ty=far.y+far.sh*0.22;   // 尾巴（飄帶那一端）
    /* 飛機雲（12-04 效能副理）：以前每幀記一點、每一段各 stroke 一次（壽命 4.2 秒 ⇒ 60 Hz 約 250 段、120 Hz 約 500 段，巡航十幾秒每幀都這樣畫）。
       現在每 TRAIL_STEP_MS 才記一點（頭那一段另外從最後一點連到現在的尾巴，不會斷）、依年齡分 TRAIL_BANDS 桶，每桶一條 path 一次 stroke。
       透明度與粗細照舊隨年齡變（量化成 16 階，肉眼分不出）。 */
    if(far.mode!=='gone' && (!far.trail.length || now-far.trail[far.trail.length-1].t>=TRAIL_STEP_MS)) far.trail.push({ x:tx, y:ty, t:now });
    const life=C.trailMs||4200; while(far.trail.length && now-far.trail[0].t>life) far.trail.shift();
    g.clearRect(0,0,W,H); const tr=far.trail.slice(); if(far.mode!=='gone' && tr.length) tr.push({ x:tx, y:ty, t:now });
    g.lineCap='round'; let band=-1;
    for(let k=1;k<tr.length;k++){ const p=tr[k-1], q=tr[k]; if(Math.abs(q.x-p.x)>W*0.5) continue;
      const bk=Math.min(TRAIL_BANDS-1, Math.floor(Math.max(0,(now-q.t)/life)*TRAIL_BANDS));
      if(bk!==band){ if(band>=0) g.stroke(); band=bk; const age=(bk+0.5)/TRAIL_BANDS;
        g.strokeStyle=`rgba(255,255,255,${((1-age)*0.85).toFixed(3)})`; g.lineWidth=far.sh*(0.06+0.22*age); g.beginPath(); g.moveTo(p.x, p.y); }
      g.lineTo(q.x, q.y); }
    if(band>=0) g.stroke();
    if((far.mode==='escape' || far.mode==='gone') && C.boom!==false) farBoom(g, now);
    if(far.mode==='escape' && far.x<-far.sw*1.5 && !far.escDone){ far.escDone=true; far.mode='gone'; }
    far.raf=requestAnimationFrame(step); };
  far.raf=requestAnimationFrame(step); }
/* 音爆（12-04 Ray：「遠景加速給他一個戰鬥機音爆效果」「不用有聲音 側面應該是扇型」「太簡陋了 去參考一下別人怎麼做的」）：
   照戰機破音障的側面構成（動畫畫法）——加速那一刻：
   ① 起點閃光＋一道水平光痕
   ② 蒸氣錐：側面看是扇／鐘形的雲殼，尖端黏在機頭、往後張開；殼內有幾條放射紋，後緣（張口）最亮，跟著黑影走、邊張邊散
   ③ 震波盤：側面看是立起來的細長橢圓環，三圈接連從起點往外擴（留在起點）
   ④ 剝落的蒸氣團：從錐的上下緣甩出去、往後飄、淡掉（一團團軟圓，雲的質感靠它）
   ⑤ 速度線：機身後方幾條水平細線拉長淡出。畫在飛機雲那張畫布上。
   12-04 Ray：「音爆扇形跟環狀雲就好」⇒ 只留 ② 蒸氣錐（扇形）與 ③ 震波盤（環狀雲）；①④⑤ 拿掉。「音效配個遠方龍吟」⇒ 音爆起點放卡上 farD.boomSe（王座徘徊者＝se_dragon_farroar；寫在卡上開戰預載才掃得到）。 */
const BOOM_MS=900, BOOM_HALF=0.52, FILTER_OK=(()=>{ try{ const c=document.createElement('canvas').getContext('2d'); c.filter='blur(2px)'; return c.filter==='blur(2px)'; }catch(_){ return false; } })();
/* 羽化（12-04 Ray：「蒸氣錐跟環狀雲 要羽化」）：錐與環整層模糊；不支援 ctx.filter 的（Safari 18 以前）改用白色 shadowBlur 暈邊 */
function feather(g, px){ if(FILTER_OK) g.filter=`blur(${px.toFixed(1)}px)`; else { g.shadowColor='rgba(255,255,255,0.9)'; g.shadowBlur=px*2.2; } }
function farBoom(g, now){ const sh=far.sh, sw=far.sw;
  if(!far.boom){ const B={ x:far.x-sw*0.42, y:far.y, t:far.escT||now };
    { const bs=farCfg().boomSe; if(bs) SFX.play(asset(bs), sfxGain(bs)); }   // 遠方龍吟（12-04 Ray）：音爆那一刻放一次
    far.boom=B; }
  const B=far.boom, bt=now-B.t; if(bt<0 || bt>BOOM_MS) return; const th=BOOM_HALF, W8=a=>`rgba(255,255,255,${Math.max(0,Math.min(1,a)).toFixed(3)})`;
  g.save(); g.lineCap='round';
  g.save(); feather(g, sh*0.22);
  [0,75,150].forEach((d,k)=>{ const v=(bt-d)/(BOOM_MS*0.75-d); if(v<0 || v>1) return; const e=1-Math.pow(1-v,2.4), ry=sh*(0.5+3.4*e)*(1-k*0.12), rx=ry*0.2, cx=B.x+sw*0.35+e*sh*0.9*(k+1);
    g.strokeStyle=W8((1-v)*0.28*(1-k*0.25)); g.lineWidth=Math.max(2, sh*0.4*(1-v)); g.beginPath(); g.ellipse(cx,B.y,rx,ry,0,0,Math.PI*2); g.stroke();
    g.strokeStyle=W8((1-v)*0.95*(1-k*0.3)); g.lineWidth=Math.max(1, sh*0.09*(1-v)); g.beginPath(); g.ellipse(cx,B.y,rx,ry,0,-Math.PI/2,Math.PI/2); g.stroke();
    g.strokeStyle=W8((1-v)*0.45*(1-k*0.3)); g.beginPath(); g.ellipse(cx,B.y,rx,ry,0,Math.PI/2,Math.PI*1.5); g.stroke(); });
  g.restore();
  { const cu=Math.min(1, bt/480); if(cu<1){ g.save(); feather(g, sh*0.3); const a=1-cu, nx=far.x-sw*0.42, ny=far.y, R=sh*(1.1+2.0*Math.sqrt(cu))+sw*0.55, bx=nx+R*Math.cos(th), Ry=R*Math.sin(th);
      const shell=()=>{ g.beginPath(); g.moveTo(nx,ny); g.quadraticCurveTo(nx+(bx-nx)*0.35, ny-Ry*0.9, bx, ny-Ry); g.ellipse(bx,ny,Ry*0.24,Ry,0,-Math.PI/2,Math.PI/2); g.quadraticCurveTo(nx+(bx-nx)*0.35, ny+Ry*0.9, nx, ny); };
      let gr=g.createLinearGradient(nx,0,bx+Ry*0.24,0); gr.addColorStop(0,W8(0.05*a)); gr.addColorStop(0.55,W8(0.35*a)); gr.addColorStop(0.88,W8(0.8*a)); gr.addColorStop(1,W8(0.2*a));
      g.fillStyle=gr; shell(); g.fill();
      g.save(); shell(); g.clip(); for(let i=-4;i<=4;i++){ const f=i/4.6; g.strokeStyle=W8(a*0.35*(1-Math.abs(f)*0.5)); g.lineWidth=Math.max(1, sh*0.04); g.beginPath(); g.moveTo(nx+sw*0.05,ny); g.quadraticCurveTo(nx+(bx-nx)*0.5, ny+Ry*f*0.75, bx, ny+Ry*f); g.stroke(); } g.restore();
      g.strokeStyle=W8(a*0.95); g.lineWidth=Math.max(1.2, sh*0.1*a); g.beginPath(); g.ellipse(bx,ny,Ry*0.24,Ry,0,-Math.PI/2,Math.PI/2); g.stroke();
      g.strokeStyle=W8(a*0.4); g.lineWidth=Math.max(1, sh*0.05); g.beginPath(); g.ellipse(bx,ny,Ry*0.24,Ry,0,Math.PI/2,Math.PI*1.5); g.stroke(); g.restore(); } }
  g.restore(); }
function farHead(){ if(!far || !far.host) return null; const r=$('top').getBoundingClientRect(); return { x:r.left+far.x-far.sw*0.42, y:r.top+far.y+far.sh*0.05 }; }   // 頭在左（朝飛行方向）
/* 遠景黑影開場（12-04 Ray：「覺醒入場用遠景黑影開場 然後再飛入」）：出場片的 `farIntro:{ms}` ⇒ 先演遠影 D 那一套黑影（右邊快速切進到偏中間，farSil），
   撐 ms 之後照防禦成功那條往左加速飛出畫面，飛走才播出場片（右側畫面外飛進來）。期間 clipT 佔著、A／D／M 排隊（introQ）。 */
function farIntro(en, ms, then){ farKill(); killSettle(); const C=farCfg(); if(!$('top')){ then(); return; }
  far={ timers:[], host:null, raf:0, ft:0, mode:'idle' }; introQ=true; clearTimeout(clipT); clipKind='intro'; clipT=setTimeout(()=>{}, ms+(C.escMs||900)+4000);
  farSil(C);
  far.timers.push(setTimeout(()=>{ if(!far || curCard()!==en) return; far.mode='escape'; far.escT=performance.now(); far.vx=-(far.W/(C.escMs||900))*0.6;
    far.timers.push(setTimeout(()=>{ farKill(); clearTimeout(clipT); clipT=0; clipKind=null; if(curCard()===en) then(); else introQ=false; }, (C.escMs||900)+300)); }, ms)); }
function farReturn(){ farKill(); const eImg=$('enemyImg');
  /* 飛回＝Kling 飛入片（12-04 Ray：「登場跟遠影飛回」用 dragon_air_spin_flyin_kling40_v1_cut）：卡上 farD.backClip 載好了就播它（右側畫面外飛進來→轉成懸停），播完回待機；沒載好退回下面的程式飛回 */
  { const BC=farCfg().backClip, BL=BC && BC.dir && clipCache[BC.dir]; if(BL && BL.fr){ if(idleEl) idleEl.style.visibility=''; playActionClip('farback', null, { clip:BC }); if(api.farDone) api.farDone(); return; } }
  if(idleEl && idleFr){ idleEl.style.visibility=''; placeIdle(); runIdle(); } else if(eImg) eImg.style.visibility=''; flyBackIn(idleEl || eImg, farCfg().backMs||1300); if(api.farDone) api.farDone(); }
export function farBeam(dmg, kind){ if(!far){ if(api.farHit) api.farHit(dmg, kind); if(api.farDone) api.farDone(); return; }
  const C=farCfg(), h=farHead() || { x:innerWidth/2, y:innerHeight*0.2 }; far.mode='hold'; far.vx=0;
  const app=$('app')||document.body, ar=app.getBoundingClientRect(), W=ar.width, H=ar.height, dpr=Math.min(2, devicePixelRatio||1);
  const cv=document.createElement('canvas'); cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr);
  cv.style.cssText=`position:fixed;left:${ar.left}px;top:${ar.top}px;width:${W}px;height:${H}px;pointer-events:none;z-index:8995;`;
  document.body.appendChild(cv); const g=cv.getContext('2d'); g.scale(dpr,dpr);
  /* 橫掃：光線當 3D，方向由「朝左（前方）」經「正對鏡頭」轉到「朝右」（φ 0→π）；正對鏡頭那一瞬炸開蓋滿畫面＝打到。同 orbBeam 的投影，軸換成水平 */
  /* 12-03 Ray：「光束掃到正面致盲以後就不要再掃下去了 致盲+1秒」⇒ 只掃前半（朝前方 → 正對鏡頭），到正面那一刻打到、整片白（致盲）撐 blindMs，再淡出 */
  const ox=h.x-ar.left, oy=h.y-ar.top, sweep=(C.beamMs||900)/2, hold=C.blindMs||1000, fade=C.blindFadeMs||300, L=W*1.4, wb=H*0.06, t0=performance.now(); let hit=false;
  SFX.play(asset('se_dragon_beam'), sfxGain('se_dragon_beam'));
  const frame=now=>{ const e=now-t0; g.clearRect(0,0,W,H);
    if(e<sweep){ const t=e/sweep, ph=t*Math.PI/2, sn=Math.sin(ph), cs=Math.cos(ph);
      const ex=ox-cs*L, ey=oy+sn*H*0.25, we=wb*(1+7*sn*sn);
      if(cs>0.02){ const gr=g.createLinearGradient(ox,oy,ex,ey); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(0.5,'rgba(255,240,190,.9)'); gr.addColorStop(1,'rgba(255,210,120,.35)');
        g.fillStyle=gr; g.beginPath(); g.moveTo(ox,oy-2); g.lineTo(ox,oy+2); g.lineTo(ex,ey+we/2); g.lineTo(ex,ey-we/2); g.closePath(); g.fill();
        g.fillStyle='rgba(255,255,255,.8)'; g.beginPath(); g.moveTo(ox,oy-1); g.lineTo(ox,oy+1); g.lineTo(ex,ey+we/6); g.lineTo(ex,ey-we/6); g.closePath(); g.fill(); }
      const R=Math.max(W,H)*(0.05+1.4*Math.pow(sn,4)), rg=g.createRadialGradient(ox,oy,0,ox,oy,R);
      rg.addColorStop(0,'rgba(255,255,255,1)'); rg.addColorStop(0.35,`rgba(255,246,210,${0.85*sn+0.15})`); rg.addColorStop(1,'rgba(255,220,140,0)');
      g.fillStyle=rg; g.beginPath(); g.arc(ox,oy,R,0,Math.PI*2); g.fill(); }
    else { doHit(); const a=e<sweep+hold ? 1 : Math.max(0, 1-(e-sweep-hold)/fade); g.fillStyle=`rgba(255,255,255,${a})`; g.fillRect(0,0,W,H); }   // 致盲：整片白
    if(e<sweep+hold+fade) requestAnimationFrame(frame); else doEnd(); };
  /* 打到與收尾另掛計時器保底：分頁在背景時 rAF 會停，結算不能跟著停 */
  const doHit=()=>{ if(hit) return; hit=true; if(far && far.host) far.host.style.visibility='hidden';   // 光遮住身體的那一刻撤掉遠景
    if(api.farHit) api.farHit(dmg, kind); };
  let ended=false; const doEnd=()=>{ if(ended) return; ended=true; doHit(); cv.remove(); farReturn(); };
  requestAnimationFrame(frame); setTimeout(doHit, sweep+60); setTimeout(doEnd, sweep+hold+fade+400); }
export function farEscape(){ if(!far || !far.host){ farReturn(); return; } const C=farCfg();
  far.mode='escape'; far.escT=performance.now(); far.vx=-(far.W/(C.escMs||900))*0.6;
  far.timers.push(setTimeout(()=>{ if(far) farReturn(); }, (C.escMs||900)+500)); }
function playShipCrash(){ const now=performance.now(); if(now-crashAt<350) return; crashAt=now; const k=SHIP_CRASH_SE[(Math.random()*SHIP_CRASH_SE.length)|0]; if(k) SFX.play(asset(k), sfxGain(k)); }   // 空戰撞擊組隨機輪播（12-03 Ray）；350ms 內同一下（片子的 shipCrash 格＋combat 的受擊）只放一次   // 空戰撞擊組隨機輪播（12-03 Ray）
function flyBackIn(el, base){ if(!el) return 0; const host=$('top'), hr=host && host.getBoundingClientRect(), er=el.getBoundingClientRect(); if(!hr) return 0;
  const ms=Math.round((base||1100)*(0.9+Math.random()*0.7)), s0=1.5+Math.random()*0.7, a=Math.random()*Math.PI*2;
  const ecx=er.left+er.width/2-hr.left, ecy=er.top+er.height/2-hr.top;
  { const en=curCard(); if(en && (en.reenter==='crawl' || (en.drift && en.drift.wall))){   // 爬牆的怪重新進場一律用爬的、不縮放（12-18 A.L.「spider 重新進入都用爬行的 不要縮放」）：從左／右／下其中一邊畫面外，原尺寸爬回定位（I 本身就是原地爬）
    const side=[0,1,2][Math.random()*3|0], tx=side===0 ? -(ecx+er.width/2+20) : side===1 ? (hr.width-ecx+er.width/2+20) : 0, ty=side===2 ? (hr.height-ecy+er.height/2+20) : 0;
    el.style.transformOrigin='50% 50%';
    el.animate([{transform:`translate(${tx.toFixed(0)}px, ${ty.toFixed(0)}px)`},{transform:'none'}],{duration:ms, easing:'linear'});
    crawlInUntil=performance.now()+ms;   // 爬牆的停腳凍格（idleFreeze）在爬回期間不算數：I 一路爬
    return ms; } }
  const ux=Math.cos(a), uy=Math.sin(a), hw=hr.width/2, hh=hr.height/2;
  const dist=Math.hypot(hw,hh)+Math.max(er.width,er.height)*s0/2+20;      // 夠遠：放大後的整隻也在敵窗外
  const tx=hw+ux*dist-ecx, ty=hh+uy*dist-ecy;
  el.style.transformOrigin='50% 50%';
  el.animate([{transform:`translate(${tx.toFixed(0)}px, ${ty.toFixed(0)}px) scale(${s0.toFixed(2)})`,easing:'cubic-bezier(.25,.6,.3,1)'},{transform:'none'}],{duration:ms});
  return ms; }
/* ══ 吸血（12-12，吸根蚊；Ray：「A 是到 120 為止 然後一直 loop 118 119 120 直到清盤觸發 R」
     「R 播完一秒後再從畫面外飛入」「在蚊子被擊退前會一直吸取玩家HP並轉成自己HP」）══
   卡上 `suck:{ loop:[a,b], from, perSec, lockFloor, r, waitMs, flyMs, se:{…} }`：
   · A 開播：停 I 的嗡嗡聲、放 dive；打到那一格放 stab；第 `from` 格起吸血（suck 音循環＋每秒吸 perSec）
   · A 播完在 loop[a..b] 循環（playActionClip 的 step 裡），期間 `state.suckHold` 擋住新的攻擊圈（defense 排程那一支）
   · **清盤**（combat.clearBoard → suckRelease）：停吸、放 R（hit／fall 音），R 播完藏 waitMs → 從畫面外飛回（flyin 音）→ 接回 I
   ⚠ 清盤只有在**已經開始吸**之後才算擊退（A 還在撲的途中清盤不觸發 R）。
   ⚠ 所有計時器／循環音收在 suckStop 一支（stopAll／換怪都叫它，鐵律 8）。 */
/* 對射（動作片上的 `duel`，12-22 A.L. 尼莫雙射：「改成不清盤 但是會一直跟玩家對射到清盤才停」）：借吸血那一套的「循環到清盤」。
   loop:[a,b]＝射擊段一直繞；清盤（或被打死）⇒ 在 exits 的下一格收手，跳到 tail 收槍回待機。claws＝第二輪起扣血的那一格（每輪一次 clawDmg）。
   這一支不清盤、期間不出新圈、延時不另跑、玩家的普攻不會被閃掉（真的在對射）。A／D／M 輪替時不管哪一種觸發，看的都是**那一支片**。 */
let clipDuel=false;
/* ══ BRT 對射（12-22 A.L.）══ 借牠自己 A 片的 duel 那一段：循環到 brtStop；不扣玩家血、不留彈孔 —— 每一槍都在半路跟玩家的子彈相撞（combat.brtClash）。 */
function brtClip(){ const c=ENEMY_ATK[imgStem(curCard()||{})]; return c && c.duel ? c : null; }
let brtCutAt=-1e9;   // 收尾爆擊剛切掉對射片：同一拍的硬接從交叉雙槍的過渡片接（guardHit）
export function duelFx(){ const c=brtClip(); return c ? c.duel.clawFx : null; }
export function brtLoop(){ const a=brtClip(), c=a && (a.brt||a); if(!c) return;   // `brt`＝這隻有專用的對射片（尼莫交叉雙槍）；沒有就借 A 的射擊段
  if(!clipCache[c.dir] || !clipCache[c.dir].fr){ loadClip(c.dir); return; }
  const shots=[...new Set(a.brt ? c.fx.filter(f=>f.type==='muzzle').map(f=>f.frame) : [c.hit, ...(c.fx||[]).filter(f=>f.type==='strike').map(f=>f.frame)])];
  dropActQ();
  playActionClip('brt', null, { clip:{ ...c, duel:{ ...c.duel, claws:[], noGuard:1, maxShots:0, join:c.join },
    fx:[...(c.fx||[]).filter(f=>f.type==='muzzle'), ...shots.map(frame=>({ frame, type:'brtShot', se:(HITFX[c.duel.clawFx]||{}).se }))] } }); }
/* 收：不帶＝打完手上這一槍照片子收槍；'freeze'＝定在當下那一格（收尾爆擊的子彈時間）；'cut'＝直接回待機 */
export function brtStop(how){ if(clipKind!=='brt' || !clipT) return;
  if(how==='freeze'){ clearTimeout(clipT); return; }   // clipT 留著＝還佔著位子，別的片不會插進來
  if(how==='cut'){ brtCutAt=performance.now(); clearTimeout(clipT); clipT=0; clipKind=null; clipDuel=false; duelEnd(); idleBack(); return; }
  duelEnd(); }
export function duelOn(){ return clipDuel && suckLooping(); }
function duelEnd(){ suckOn=false; suckPushFn=null; suckClear(); state.suckHold=false; }
let suckFlame=null, suckOn=false, suckCfg=null, suckTimers=[], suckSnd=null, suckIdleSnd=null, suckDrainT=0, suckPushFn=null;
/* D 爪擊循環（suck.on==='delay'，骨蕨懸刺者）正在跑：期間延時不另外跑 D（combat 延時計時器問它，12-14 A.L.） */
export function suckLooping(){ if(duelGuard && dodgeBusy && suckOn) return true; return !!(suckOn && suckCfg && clipT && clipKind===(suckCfg.on||'atk')); }   // 12-18 骨蕨懸刺者 A／D 對調後循環在 A：一樣擋住延時另跑一支
/* 不防禦（卡上 `suck.open`，12-30 A.L. 單翼米夏掐脖：「這個狀態的米夏不會防禦 所以被子彈打到會一直濺血」）：從撲上來到放手歸位，劈落整個關掉（combat.parryOpen 問它），每一發都在彈著點噴血（hitBlood） */
export function openHold(){ return !!(suckCfg && suckCfg.open && state.suckHold); }
export function suckPush(){ return suckLooping() && suckPushFn ? suckPushFn() : false; }
function suckSe(k){ return (suckCfg && suckCfg.se && suckCfg.se[k]) || null; }
function suckPlay(k){ const key=suckSe(k); if(key) SFX.play(asset(key), sfxGain(key)); }
function suckSound(){ const key=suckSe('suck'); if(key) suckSnd=SFX.playLoop(asset(key), sfxGain(key), null, suckCfg.se.range); }
export function grabbing(){ return !!(suckOn && suckCfg && !suckCfg.tail); }   // 抓住型正抓著玩家：新盤等鬆手才出（2027-01-01 A.L.「一被抓就要清盤」）
export function suckCrit(){ return suckLooping() && !!suckCfg.crit; }   // 打掉抓住的那一槍必爆（原本是清盤那一擊，2027-01-01 改）
export function suckMul(){ return suckLooping() ? (suckCfg.adMul||0) : 0; }   // 吸血期間 D／M 打到玩家的倍率（0＝沒寫，照舊）
function suckIdle(on){
  if(suckIdleSnd){ try{ suckIdleSnd.stop(200); }catch(_){} suckIdleSnd=null; }
  const key=on && suckSe('idle'); if(key && !state.over) suckIdleSnd=SFX.playLoop(asset(key), sfxGain(key)); }
function suckClear(){ if(api.grabEnd) api.grabEnd(); suckTimers.forEach(clearTimeout); suckTimers=[]; clearInterval(suckDrainT); suckDrainT=0; if(suckFlame){ suckFlame(); suckFlame=null; }
  if(suckSnd){ try{ suckSnd.stop(150); }catch(_){} suckSnd=null; } }
export function suckStop(){ suckPushFn=null; if(suckCfg && driftPin) driftPin=downNear; suckClear(); suckIdle(false); suckOn=false; suckCfg=null; state.suckHold=false; }
/* 換怪那一刻：這一隻有 suck 就開 I 的嗡嗡聲 */
function suckArm(en){ suckStop(); if(en && en.suck){ suckCfg=en.suck; suckIdle(true); } }
/* 被吸那一下的手感：整個畫面抖一下＋紅暈一閃（每扣一次血一次） */
function suckFeel(){ screenShakeLite(); const rf=$('redFlash'); if(rf){ rf.style.opacity='.3'; clearTimeout(suckFeel.t); suckFeel.t=setTimeout(()=>{ rf.style.opacity='0'; }, 110); } }
/* 左右爪循環的每一爪（12-14 Ray：「每一爪都要配單爪受擊與演出窗震動」）：敵窗（#top）震一下；dmg＝這一爪要不要扣血（扣血走 combat 的 A 命中＝單爪受擊特效＋受擊音） */
function suckClaw(SU, dmg){ topShake(SU.shake||0.012, 260); if(dmg && api.clawHit) api.clawHit(SU.clawDmg||5, SU.clawFx); }
function topShake(amp, ms){ const t=$('top'); if(!t) return; const A=t.clientWidth*amp, n=Math.max(4, Math.round(ms/40)), kf=[];
  for(let k=0;k<n;k++){ const f=1-k/n; kf.push({ translate:`${((Math.random()*2-1)*A*f).toFixed(1)}px ${((Math.random()*2-1)*A*f).toFixed(1)}px` }); } kf.push({ translate:'0 0' });
  t.animate(kf, { duration:ms, easing:'linear' }); }
/* 掐住期間的紫燄與眼光（放手 suckClear 收；窗大小變了重生） */
function suckFlameOn(SU){if(SU.flame){ const top=$('top'), f=clipEl||idleEl||$('enemyImg'); if(top && f){ const L=clipCache[(clipFor(SU.on||'atk')||{}).dir], q=L && L.j && canvasBoxInTop($('enemyImg'), L.j);   // eyes＝片子畫面裡的比例座標
      suckFlame=risingFlame({ top, front:f, low:lowSpec(), eyes:q && SU.eyes ? SU.eyes.map(e=>[q.left+e[0]*q.width, q.top+e[1]*q.height]) : null }); } } }   // 掐住期間紫燄一直往上竄，放手（suckClear）就收
function suckBegin(SU, tHit, tFrom){
  if(!duelResume) duelShots=0; duelResume=false;
  suckCfg=SU; suckClear(); suckIdle(false); state.suckHold=true; suckPlay('dive'); if(SU.se && SU.se.early) suckSound();   // early：撲出那一刻就放（12-31）
  suckTimers.push(setTimeout(()=>suckPlay('stab'), tHit));
  if(SU.abort || !SU.tail){ const w=()=>{ if((state.saintMode||state.niMode||state.dualWield||state.coopMode) && suckOn){ suckRelease(); return; } suckTimers.push(setTimeout(w, 40)); }; w(); }   // 聖徒化／夢魘化／共鬥／BR 一開就鬆手（12-31 A.L.）；還在撲的話，抓到那一刻就放
  suckTimers.push(setTimeout(()=>{ if(state.over) return; suckOn=true;
    if(!SU.tail && api.grabStart) api.grabStart(SU.hits);   // 抓住了：點演出窗打滿次數才鬆手（2027-01-01 A.L.，modules/atkshoot.js；`hits`＝這隻自己的次數）
    if(!(SU.se && SU.se.early)) suckSound();
    suckFlameOn(SU);
    if(SU.perSec===0) return;   // 不吸血、只循環（12-14 骨蕨懸刺者左右爪）
    let acc=0, shown=0, lastShow=performance.now(); const TICK=250;
    suckDrainT=setInterval(()=>{ if(!suckOn || state.over || !(state.enemyHp>0)){ clearInterval(suckDrainT); suckDrainT=0; return; }
      acc+=(SU.perSec||4)*TICK/1000; const n=Math.floor(acc); if(n<1) return; acc-=n;
      const got=api.lifeSteal ? api.lifeSteal(n, SU.lockFloor) : 0; shown+=got;
      if(got>0) suckFeel();   // 12-12 Ray：「吸血時玩家畫面要有被吸血的效果 每扣一次血抖一下」
      if(shown>0 && performance.now()-lastShow>=1000){ if(api.stealFloat) api.stealFloat(shown); shown=0; lastShow=performance.now(); } }, TICK);
  }, tFrom)); }
/* 清盤：只收「對射／掃射」那種循環（tail）與已經打死的；抓住型（吸血、連砍）清盤不鬆手，改由點演出窗打掉（2027-01-01 A.L.） */
export function suckBoardClear(){ return (suckCfg && suckCfg.tail) || !(state.enemyHp>0) ? suckRelease() : false; }
export function suckRelease(){
  if(!suckOn || !suckCfg) return false;
  if(suckCfg.tail){ duelEnd(); dropActQ(); return true; }   // 對射（duel）：放開循環，片子自己接到收槍那一段
  /* D 途中被打死（12-14 A.L.：「d途中打死就不用回待機 掉下去就結束」）：不放踉蹌／不飛回，片子照舊循環到收尾（purgeEnemy 的 drop 接手：停在當下那一格直接掉下去） */
  if(!(state.enemyHp>0)){ suckOn=false; suckPushFn=null; suckClear(); return true; }
  const SU=suckCfg; suckOn=false; suckPushFn=null; suckClear();
  clearTimeout(clipT); clipT=0; clipKind=null;
  dropActQ();   // 循環期間又到期的 D／A 排著的全作廢（12-14 Ray：「D沒滿就撲上來」—— 以前踉蹌播完立刻補播排隊的 D，D 條根本沒滿）
  if(SU.r && clipCache[SU.r] && clipCache[SU.r].fr){
    const fps=(clipCache[SU.r].j && clipCache[SU.r].j.fps)||24, se=SU.se||{};
    suckPlay('hit'); if(se.fall) suckTimers.push(setTimeout(()=>suckPlay('fall'), (se.fallAt||0)*1000/fps));
    if(SU.rClip){ playActionClip('retract', ()=>{ state.suckHold=false; }, { clip:{ dir:SU.r, hit:0, ...SU.rClip } }); return true; }   // 吃片子自己的框、原地播完回待機（12-31 單翼米夏：額頭挨重擊→後跳）
    if(SU.rStay){ playActionClip('retract', ()=>{ state.suckHold=false; if(driftPin && airDrift){ driftPin=downNear; airDrift.t0=performance.now(); } }, { clip:{ dir:SU.r, hit:0, cover:{ from:0 }, spinOut:SU.rSpin||null, flyBack:SU.rBack||null } }); return true; }   // 踉蹌（12-14 骨蕨懸刺者）：原地播完回待機，不飛走
    playActionClip('retract', ()=>{ state.suckHold=false; suckIdle(true); },
      { clip:{ dir:SU.r, hit:0, cover:{ from:0 }, flyBack:{ ms:SU.flyMs||1100, waitMs:SU.waitMs||0, se:se.flyin||null } } });
  } else { state.suckHold=false; if(idleEl && idleFr){ idleTakeover(); placeIdle(); runIdle(); } suckIdle(true); }
  return true; }
/* 蓋滿敵窗的片框（`cover`，12-12）：畫面（px 的比例）取大的那一邊鋪滿 #top、置中，多 15%（受擊震動／漂移會晃十幾 px，邊緣不能退進敵窗） */
function coverBox(j, m){ const t=$('top'); if(!t) return null; const W=t.clientWidth, H=t.clientHeight, px=(j && j.px) || (j && j.canvas) || [16,9], ar=px[0]/px[1];
  const w=Math.max(W, H*ar)*(m||1.15), h=w/ar; return { left:(W-w)/2, top:(H-h)/2, width:w, height:h }; }
function clipHitMs(c, L){ if(c.phantom) return phantomHitMs(c, L); const fps=L.j.fps||24, N=L.fr.length, hitF=Math.min(N-1, (c.strikes && c.strikes.length) ? Math.max(...c.strikes) : (c.hit!=null) ? c.hit : Math.floor(N*0.4)), pm=c.preMul||1; if(c.blinkOut) return (hitF/pm+N-hitF)*1000/fps+blinkTimes(c.blinkOut).hit; return hitF*1000/(fps*pm); }   // 與 playActionClip 的 tHit 同一條式子（靠近那段先回報用）
let leapTurnG=null; const xformAnims=[];   // 蓄力下跳的轉向動畫（見 playActionClip 的 leap）
/* A／D／M 輪著出（卡上 `admCycle`，12-21 A.L. 尼莫夢境戰：「DMA不固定 輪著出」）：不管哪一種觸發，都照 A→D→M 的順序拿下一支有片子的來演；
   傷害、受擊特效照原本的觸發算，只有動作輪替。還沒有片子的那一格自動跳過（補上 A 就會自己加進來）。 */
let admTurn=0;
function admIn(en, kind){ const a=en && en.admCycle; return !!(a && ACT_Q_KINDS[kind] && (!Array.isArray(a) || a.includes(kind))); }   // admCycle 寫成陣列＝只有這幾種輪播（12-30 單翼米夏：['delay','miss']，A 固定）
/* ══ 幻影攻擊（ENEMY_ATK 等的 `phantom:{ inMs, to, outMs, h, y, fade }`，12-29 A.L. 暴走安雅 A：「背後幻化出守墓者 數不清形態的光束攻擊然後消失」）══
   本尊的待機照播不停；`dir` 那一支（別隻怪的動作片）墊在她背後（立繪之前插入一層）演；`front`＝同框同格的光束層，疊在她前面（tools/anim/beam_front.py 拆的，A.L.「光束應該要在安雅圖層之上」）；
   `pre`＝先播完再接本片的前段（守墓者抬頭），有它就邊動邊淡入、不停在第 0 格；兩支各照自己 anim.json 的 box 擺：
   停在第 0 格淡入 inMs → 播到第 to 格，最後 outMs 邊播邊淡出 → 收掉。`hit`＝打到那一格，`stepSe` 照舊對格。
   片框不用原怪的落點：高＝敵窗高 × h、左右置中、上緣在敵窗高 × y。
   ⚠ 現在沒有卡在用，A.L. 12-29「幻影不要清掉 之後用得到」⇒ 程式與素材（many_beam_front_v1、many_headup_v1）都留著。原本暴走安雅 A 的寫法：
     { dir:'…/mon_gravekeeper_many_beam_v1/', hit:26, phantom:{ front:'…/mon_gravekeeper_many_beam_front_v1/', pre:'…/mon_gravekeeper_many_headup_v1/', inMs:300, to:47, outMs:450, h:1.12, y:-0.12, fade:[0.50,0.70] }, stepSe:{ se:'se_dragon_beam', at:[1] } }
   ⚠ 整段佔著 clipT（A／D／M 照排隊）；換怪／擊敗／閉棺由 phantomKill 收（stopIdleLoop、freezeOrStopIdle）。 */
let phantomEl=null, phantomEls=[], phantomSelfT=0; const phantomStops=[];   // phantomStops＝跟著收的程式特效（地面爆炸）
function phantomSelfOf(P){ const l=P.self && clipCache[P.self.dir]; return l && l.fr ? l : null; }
function phantomKill(){ clearTimeout(phantomSelfT); phantomSelfT=0; phantomStops.splice(0).forEach(f=>f()); for(const e of phantomEls.splice(0)){ e.getAnimations().forEach(a=>{ try{ a.cancel(); }catch(_){} }); e.remove(); } phantomEl=null; }
function phantomPre(P){ const l=P.pre && clipCache[P.pre]; return l && l.fr ? l : null; }
function phantomWait(P){ return phantomSelfOf(P) ? P.self.lead||0 : 0; }
function phantomLead(c, L){ const p=phantomPre(c.phantom); return phantomWait(c.phantom)+(p ? p.fr.length*1000/(L.j.fps||24) : (c.phantom.inMs||0)); }   // 本片第 0 格開始的時間
function phantomHitMs(c, L){ return phantomLead(c, L)+(c.hit||0)*1000/(L.j.fps||24); }
function phantomAct(c, L, kind, onDone, opts){
  const P=c.phantom, top=$('top'), eImg=$('enemyImg'); if(!top || !eImg) return 0;
  phantomKill(); clearTimeout(clipT);
  const fps=L.j.fps||24, last=Math.min(L.fr.length-1, P.to!=null ? P.to : L.fr.length-1), PL=phantomPre(P), NP=PL ? PL.fr.length : 0, FI=P.inMs||0, IN=phantomLead(c, L), OUT=P.outMs||400, T=IN+(last+1)*1000/fps, tHit=phantomHitMs(c, L), WT=phantomWait(P), SL=phantomSelfOf(P), E=Math.max(T, SL ? SL.fr.length*1000/(SL.j.fps||24) : 0);
  const px=L.j.px, H=top.clientHeight*(P.h||1), W=H*px[0]/px[1], r={ left:(top.clientWidth-W)/2, top:top.clientHeight*(P.y||0), width:W, height:H };
  const FL=P.front && clipCache[P.front], lays=[L].concat(FL && FL.fr ? [FL] : []);
  const els=phantomEls=lays.map((l,n)=>{ const e=document.createElement('img'); e.alt=''; e.className='en-phantom';
    e.style.cssText=`position:absolute;pointer-events:none;box-sizing:border-box;max-width:none;left:${r.left}px;top:${r.top}px;width:${W}px;height:${H}px`;
    if(!n && P.fade){ const m=`linear-gradient(to bottom, #000 ${P.fade[0]*100}%, transparent ${P.fade[1]*100}%)`; e.style.webkitMaskImage=m; e.style.maskImage=m; }   // 下半身羽化（12-29 A.L.「龍的爪羽化掉 下半身都羽化」）：只淡身體這一層，前面的光束層照樣噴到底
    if(n) (clipEl||idleEl||eImg).after(e); else eImg.before(e);
    e.animate([{opacity:0},{opacity:0,offset:WT/T},{opacity:1,offset:(WT+FI)/T},{opacity:1,offset:Math.max((WT+FI)/T,(T-OUT)/T)},{opacity:0}],{duration:T,fill:'forwards'}); return e; });
  const pr=PL && (()=>{ const a=PL.j.box, b=L.j.box, s=W/b[2]; return { left:r.left+(a[0]-b[0])*s, top:r.top+(a[1]-b[1])*s, width:a[2]*s, height:a[3]*s }; })();
  const put=(e, l, q, x)=>{ e.style.left=x.left+'px'; e.style.top=x.top+'px'; e.style.width=x.width+'px'; e.style.height=x.height+'px'; e.src=l.fr[q].src; framePad(e, l.j, q, x); };
  const el=phantomEl=els[0], show=k=>els.forEach((e,n)=>{ if(k<0){ e.style.visibility=n ? 'hidden' : ''; if(!n) put(e, PL, k+NP, pr); return; }   // k＜0＝前段
    const l=lays[n]; e.style.visibility=''; put(e, l, Math.min(k, l.fr.length-1), r); });
  show(-NP);
  clipDuel=false; clipKind=kind; if(kind==='atk'||kind==='delay') adClipSeq++;
  const t0=performance.now(); clipEndAt=t0+E;
  if(SL && idleEl) phantomSelf(P.self, SL, el, t0);
  if(opts && opts.onHit) setTimeout(opts.onHit, tHit);
  if(opts && opts.onStart) opts.onStart();
  setTimeout(()=>{ if(phantomEl===el) stepSes(c, fps, ()=>phantomEl===el); }, IN);
  (c.fx||[]).forEach(f=>setTimeout(()=>{ if(phantomEl===el) clipFx(f, el); }, IN+f.frame*1000/fps));   // 程式特效（震動等）照本片的格號
  let i=-NP; const step=()=>{ i=Math.max(i+1, Math.floor((performance.now()-t0-IN+2)*fps/1000));   // 卡頓時跳格，聲音與打到的時間不走鐘
    if(i<=last){ show(i); clipT=setTimeout(step, Math.max(0, t0+IN+(i+1)*1000/fps-performance.now())); return; }
    const fin=()=>{ phantomKill(); clipT=0; clipKind=null; if(SL) idleBack(); if(onDone) onDone(); nextActQ(); }, rest=t0+E-performance.now();
    if(rest>5){ els.forEach(e=>{ e.style.visibility='hidden'; }); clipT=setTimeout(fin, rest); } else fin(); };   // 本尊自己那支比較長：幻影先走，等她演完
  clipT=setTimeout(step, NP ? 1000/fps : IN+1000/fps);
  return Math.max(1, Math.round(tHit)); }
/* `phantom.self:{ dir, lead, fx }`（12-29 A.L. 暴走安雅 D「接入d」：振翅張翼那支跟背後的光束一起演）：本尊同時播自己的動作片（借待機那一層、同位同大），
   幻影晚 `lead` 毫秒才出現；`fx` 的格號照她自己這支。演完（phantomAct 的 fin）回待機。 */
function phantomSelf(S, SL, tag, t0){
  const el=idleEl, r=canvasBoxInTop($('enemyImg'), SL.j); if(!el || !r) return; const fps=SL.j.fps||24;
  clearInterval(idleT); idleT=0; el.style.left=r.left+'px'; el.style.top=r.top+'px'; el.style.width=r.width+'px'; el.style.height=r.height+'px';
  const step=()=>{ if(phantomEl!==tag) return; const k=Math.min(SL.fr.length-1, Math.floor((performance.now()-t0+2)*fps/1000)); el.src=SL.fr[k].src; framePad(el, SL.j, k, r);
    if(k<SL.fr.length-1) phantomSelfT=setTimeout(step, Math.max(0, t0+(k+1)*1000/fps-performance.now())); };
  step(); (S.fx||[]).forEach(f=>setTimeout(()=>{ if(phantomEl===tag) clipFx(f, el); }, f.frame*1000/fps)); }
function cycleClip(kind, ahead){ const en=curCard(); if(!en || !admIn(en, kind)) return null; const K=Array.isArray(en.admCycle) ? en.admCycle : ['atk','delay','miss'];
  const L=K.map(k=>clipFor(k,en)).filter((c,i,a)=>c && clipCache[c.dir] && clipCache[c.dir].fr && a.findIndex(x=>x && x.dir===c.dir)===i);
  return L.length ? L[(admTurn+(ahead|0))%L.length] : null; }
export function playActionClip(kind, onDone, opts){   // opts.hold：播完停在最後一格、不回待機（交給 onDone 收，ver -2546 蜈蚣的 A 準備動作）
  if((kind==='delay'||kind==='miss') && !(opts && opts.clip) && bwCling && (curCard()||{}).bwNest) kind='atk';   // 樹皮巢蜂：被小蜂纏住的期間 D／M 一律播 A（12-13 Ray）
  if(flock && (kind==='delay' || kind==='miss') && !(opts && opts.clip) && !clipFor(kind)){ const w=airAssault(curCard()); if(w>0 && opts && opts.onHit) setTimeout(opts.onHit, w); return w; }   // 空戰編隊（群飛蟲，12-14 A.L.「adm 全部用同一個攻擊動作」）：D／M 也是隨機一隻快速飛出再劃過
  if(groupCard && groupCard.group && (kind==='delay' || kind==='miss')){ const w=groupAction(kind); if(w>0 && opts && opts.onHit) setTimeout(opts.onHit, w); return w; }   // 群戰：逐人的 D／M（ver -2623）
  const c=(opts && opts.clip) || cycleClip(kind) || clipFor(kind), L=c && clipCache[c.dir]; if(!L || !L.fr) return 0;   // opts.clip：指定播哪一支（ver -3167，倒地片的 pre／依方向的 exits）
  if(dodgePlaying==='parry') return 0;   // 格擋播完之前不切別的動畫（傷害照常、不演）
  if(ACT_Q_KINDS[kind] && !(opts && opts.clip) && ((clipT && (ACT_Q_KINDS[clipKind] || clipKind==='retract' || introQ)) || (dodgeBusy && performance.now()<guardLockUntil))){   // 反擊硬接播放中（guardLockUntil）也排隊：硬接要完整播（12-25 A.L.）   // A／D／M 正在播：排隊，不打斷；R（含光束破棺片）播完才接（12-06 Ray：爪不准插進破棺的 R）
    actQ.push({ kind, onDone, opts }); if(window.__actDbg) window.__actDbg('排隊', kind, actQ.length);
    const est=Math.max(1, clipEndAt-performance.now()) + 400*actQ.length; return Math.round(est); }   // 回傳只是估計（真正扣血由 opts.onHit 在開播時排）
  if(!ACT_Q_KINDS[kind] && kind!=='retract' && !introQ) dropActQ();
  if(c.phantom) return phantomAct(c, L, kind, onDone, opts);   // 幻影攻擊：本尊待機照播，另一隻怪的片墊在背後（12-29 暴走安雅）
  /* `lead`（12-14 Ray 骨蕨懸刺者：「那是D的第一個動作」）：這支片之前先播另一支（停在最後一格、不回待機），播完才接本片；打到的時間＝前導長度＋本片的 */
  if(c.lead && !(opts && (opts.leadDone || opts.clip))){ const LL=clipCache[c.lead.dir]; if(!LL || !LL.fr) loadClip(c.lead.dir); else {
    const rest={ ...(opts||{}), leadDone:true }, fl=LL.j.fps||24, tLead=(c.lead.leap ? c.lead.leap.from*1000/fl + (c.lead.leap.ms||240) : LL.fr.length*1000/fl) + 40;
    /* `lead.ownHit`（12-30 單翼米夏：橫斬接掐脖）：扣血落在前導片自己打到的那一格，後面那支只演 */
    const own=c.lead.ownHit; if(own){ delete rest.onHit; delete rest.onStart; }
    playActionClip(kind, ()=>playActionClip(kind, onDone, rest), { clip:c.lead, hold:true, ...(own && opts ? { onHit:opts.onHit, onStart:opts.onStart } : {}) });
    return Math.round(own ? clipHitMs(c.lead, LL) : tLead + clipHitMs(c, L)); } }   // R／光束破棺片不作廢隊伍：排著的 A／D／M 等它播完再接（12-06）   // 倒地／登場等其他片接手 ⇒ 隊伍作廢
  /* 先靠近再播（12-03，Ray 王座徘徊者一般態：「攻擊發動時靠近先畫面再播動畫 這樣就可以把動畫裁到不露邊」「idle遠一點沒關係 發動攻擊時位移到可以接動畫的大小」）：
     寫了 pinBottom 的片子 ⇒ 待機那一格先以放大軸心放大到片子的倍率（approachMs），到位才真的開播；這段期間佔著 clipT，A／D／M 照排隊。 */
  if(c.pinBottom && !(opts && opts.approached) && idleEl && idleFr && !clipT){ const z=pinZoom(); if(z){
    const ms=c.approachMs||260, el=idleEl, er=el.getBoundingClientRect(), tr=$('top').getBoundingClientRect();
    /* 分兩段吃掉放大（12-03 Ray：「放大率太高不自然 … 位移吃一點 動畫播的時候吃一點 分兩段把邊貼掉」「位移以後不要停直接播攻擊動畫」）：
       待機（zi）→ 位移到中間倍率 kMid（加速、不減速）→ 一到就開播，播的頭 zoomInMs 再從 kMid 放到滿（減速）＝一路不停 */
    const zi=idleZoom(), k0=(zi && zi.k)||1, kMid=k0+(z.k-k0)*(c.approachShare!=null?c.approachShare:0.5), kk=kMid/k0;   // 位移時待機照播（Ray：「位移時不要停播idle」）
    el.style.transformOrigin=`${(z.px-(er.left-tr.left)).toFixed(1)}px ${(z.py-(er.top-tr.top)).toFixed(1)}px`;
    const ap=el.animate([{transform:'none'},{transform:`scale(${kk.toFixed(4)})`}],{duration:ms,easing:'cubic-bezier(.45,0,.9,.6)',fill:'forwards'});   // 起步柔、尾段不減速，直接交給片子的放大（不停頓）
    clipKind=kind; if(kind==='atk'||kind==='delay') adClipSeq++; clipEndAt=performance.now()+ms+clipHitMs(c,L);
    clipT=setTimeout(()=>{ try{ ap.cancel(); }catch(_){} el.style.transformOrigin=''; clipT=0; playActionClip(kind, onDone, { ...(opts||{}), approached:true, fromRatio:kMid/z.k }); }, ms);
    return (opts && opts.onHit) ? Math.max(1, Math.round(ms+clipHitMs(c,L))) : Math.round(ms+clipHitMs(c,L)); } }
  if(dodgePlaying||dodgeCur||[idleEl,clipEl].some(e=>e && e.style.translate)) resetShift(); dodgeCur=null;   // 12-25 重裝尼莫：歸位（back）途中被攻擊片接手時 dodgeCur 已清，位移要照樣收回
  dodgeBusy=false; dodgeHold=null; dodgePend=null; dodgePlaying=null; catchClear(); niBlind=false; niOn=false;   // 攻擊片接手：閃避狀態作廢（從待機重新起）
  if(!(opts && opts.clip) && admIn(curCard(), kind)) admTurn++;   // 真的開播才輪到下一支（排隊的不算）
  nearCommit();   // 低血貼近還在推：直接到位再開播（12-04）
  const eImg=$('enemyImg'); let r=canvasBoxInTop(eImg, L.j); if(!r) return 0; let nat=r;
  if(!c.pinFrame) r=nearMap(r);   // 低血貼近中：動作片跟待機同一個框（12-04）
  /* `pinTop`（ver -3173，Ray 王座徘徊者往右走：「讓他最後上緣貼螢幕上緣不要漏餡」）：片子的頭被 Wan 畫面上緣切平過 ⇒ 片子上緣若落在敵窗裡，以底邊為軸放大到上緣貼齊敵窗上緣，切線就不會露出來 */
  if(c.pinBottom){ const z=pinZoom(); if(z) r=zoomBox(r, z); }
  /* `pinFrame`（12-04，Ray 王座徘徊者飛離：「飛出畫面要貼框 不要有切線」）：片框上下緣貼齊敵窗上下緣（倍率＝敵窗高／片框高），左右緣推到敵窗外 ⇒ Kling 畫面的切邊一條都不會落在敵窗裡 */
  /* 飛入片收回（settle）的落點：低血時直接收到貼近的框（12-04 Ray：「飛入的時候就要拉近了 不然會跳」）—— 先照血量同步貼近狀態，再拿貼近後的框當 r0 */
  if(c.pinFrame && c.settle){ const w=nearWant(); if(w!==downNear){ downNear=w; } if(w) driftPin=true; }
  const r0=c.pinFrame ? nearMap(r) : r;   // pinFrame 之前的自然位置（＝待機的框）：settle 收回用
  if(c.pinFrame){ r=pinFrameBox(r, kind==='down' ? c.nearZoom : 0);   // 12-04 Ray：「飛走下方裁邊了 拉到不會裁」⇒ 上下各多拉 4%（至少 6px），切邊推到敵窗外（敵窗的邊框那 2px 會透出背景）
    driftPin=true; for(const m of motionTargets()) if(m){ m.style.scale=''; m.style.translate=''; } }
  if(c.pinTop && r.top>0){ const k=(r.top+r.height)/r.height; r={ left:r.left-r.width*(k-1)/2, top:0, width:r.width*k, height:r.height*k }; }
  if(suckCfg && suckCfg.tail) suckStop();   // 對射途中被別的片接手：循環作廢
  clearTimeout(clipT); clearInterval(idleT); idleT=0; killSettle();
  if(leapTurnG){ try{ leapTurnG.cancel(); }catch(_){} leapTurnG=null; }
  /* 甩出／轉出被別的片打斷（12-14 Ray：「蜘蛛在戰鬥中不見了」）：leap／spinOut 的位移是 fill:forwards，不收的話那張圖一直停在畫面外 —— 之後每一支片都在畫面外播 */
  for(const a of xformAnims.splice(0)){ try{ a.cancel(); }catch(_){} }
  for(const e of [idleEl, clipEl]) if(e){ e.style.transformOrigin=''; if(e.style.visibility==='hidden' && e===clipEl) e.style.visibility=''; }   // 蓄力轉向被別的片打斷：轉向不准留在待機上（12-14）
  let el=idleEl; if(!el){ if(!clipEl){ clipEl=document.createElement('img'); clipEl.className='en-idle'; clipEl.alt=''; eImg.after(clipEl); } el=clipEl; }
  eImg.style.visibility='hidden';
  if(c.cover && c.cover.rampMs>0 && !(c.cover.from>0) && el===idleEl){   // cover 從第 0 格放大：從待機當下的框起算，不先跳到片子自己的框（12-12 吸根蚊）
    /* `cover.match:[x,y,w,h]`（12-12 Ray：「I跟A的接點不對」）＝片子第 0 格的整張畫面，相對待機框的比例位置 —— 讓 A 第 0 格的蚊子正好疊在待機那隻上，再從那裡放大到滿版 */
    const m=c.cover.match; if(m){ const L0=parseFloat(el.style.left)||0, T0=parseFloat(el.style.top)||0, W0=parseFloat(el.style.width)||r.width, H0=parseFloat(el.style.height)||r.height;
      el.style.left=(L0+m[0]*W0)+'px'; el.style.top=(T0+m[1]*H0)+'px'; el.style.width=(m[2]*W0)+'px'; el.style.height=(m[3]*H0)+'px'; } }
  else { el.style.left=r.left+'px'; el.style.top=r.top+'px'; el.style.width=r.width+'px'; el.style.height=r.height+'px'; }
  /* `from`（12-06）：從第 from 格開播（前面那段不播） */
  /* `cover:{from, rampMs}`（12-12 吸根蚊，Ray：「吸血畫面不要切邊 縮放到全畫面」「A整個動作都不能裁框」「全畫面怎麼又跑掉了」）：
     從第 from 格起片框蓋滿整個敵窗（取大的那一邊，多出去的推到敵窗外）⇒ Kling 畫面的切邊一條都不會落在敵窗裡。
     rampMs＞0＝從原本的框（＝待機的框）花這麼久放大到滿版，不跳一下（A 開頭蚊子正撲向鏡頭）。下一支片／回待機各自重擺框。 */
  const CR=c.cover ? coverBox(L.j, c.cover.over) : null, cvFrom=CR ? (c.cover.from|0) : -1;
  let cvBack=null; const uncover=()=>{ if(cvBack){ const [k,r0]=cvBack; cvBack=null; ['left','top','width','height'].forEach((p,n)=>el.style[p]=k[n]); r=r0; driftPin=false; } };   // `cover.to`＝從這一格起放回片子自己的框（12-17 夢魘米夏：衝臉放滿窗，後面接的血振不放）
  const applyCover=()=>{ cvBack=[[el.style.left,el.style.top,el.style.width,el.style.height],r]; const ms=c.cover.rampMs|0, set=()=>{ el.style.left=CR.left+'px'; el.style.top=CR.top+'px'; el.style.width=CR.width+'px'; el.style.height=CR.height+'px'; if(airDrift){ driftPin=true; for(const m of motionTargets()) if(m){ m.style.scale=''; m.style.translate=''; } } };   // 滿版期間漂移歸零凍住（漂移一縮，切邊就退進敵窗）；回待機飛回時 goBack 再淡入
    if(ms>0){ el.style.transition=`left ${ms}ms ease-in, top ${ms}ms ease-in, width ${ms}ms ease-in, height ${ms}ms ease-in, scale ${ms}ms ease-in, translate ${ms}ms ease-in`; void el.offsetWidth; set(); setTimeout(()=>{ el.style.transition=''; }, ms+30); } else set();
    r=CR; };
  const F0=(c.from>0 && c.from<L.fr.length) ? c.from : 0; let i=F0; el.src=L.fr[i].src; if(CR && i>=cvFrom) applyCover(); framePad(el, L.j, i, r); if(el===clipEl) applyFar();   // 裁邊照「放大之後」的框算
  clipRefit=()=>{ if(!el.src.includes(c.dir)) return false; const n=canvasBoxInTop(eImg, L.j); if(!n || !(nat.width>0)) return true;   // 從舊的自然框等比搬到新的自然框（貼近／滿版的倍率照帶）
    const kx=n.width/nat.width, ky=n.height/nat.height, m=b=>({ left:n.left+(b.left-nat.left)*kx, top:n.top+(b.top-nat.top)*ky, width:b.width*kx, height:b.height*ky });
    if(cvBack){ const v=cvBack[0].map(parseFloat), o=m({ left:v[0], top:v[1], width:v[2], height:v[3] }); cvBack=[[o.left,o.top,o.width,o.height].map(x=>x+'px'), m(cvBack[1])]; }
    r=m(r); nat=n; for(const q of ['left','top','width','height']) el.style[q]=r[q]+'px'; framePad(el, L.j, i, r); return true; };
  if(c.pinBottom && opts && opts.fromRatio>0 && opts.fromRatio<1){ const z=pinZoom(); if(z){   // 第二段：從中間倍率放到滿，片框切邊貼到敵窗邊緣
    el.style.transformOrigin=`${(z.px-r.left).toFixed(1)}px ${(z.py-r.top).toFixed(1)}px`;
    const za=el.animate([{transform:`scale(${opts.fromRatio.toFixed(4)})`},{transform:'none'}],{duration:c.zoomInMs||300,easing:'cubic-bezier(.1,.4,.4,1)'});
    za.onfinish=za.oncancel=()=>{ el.style.transformOrigin=''; }; } }
  const fps=L.j.fps||24, N=L.fr.length;
  const hitF=Math.min(N-1, (c.strikes && c.strikes.length) ? Math.max(...c.strikes) : (c.hit!=null) ? c.hit : Math.floor(N*0.4));   // `strikes` 的最後一下＝扣血（同群戰成員，ver -2663）
  /* 收回加速（`retMul`，-2486 Ray「撲咬收回再快一點」）：打到那一格之後的格子以 fps×retMul 播 */
  /* 前撲加速（`preMul`，-2512 Ray「收回加速 前撲也加速」）：打到那一格之前（含）以 fps×preMul 播 */
  const rm=c.retMul||1, pm=c.preMul||1, tAt=f=> f<=hitF ? f*1000/(fps*pm) : (hitF*1000/(fps*pm) + (f-hitF)*1000/(fps*rm));
  const ED=(c.exitDive && !(opts && opts.hold)) ? c.exitDive : null;   // 衝出畫面再撞回來（12-03 王座徘徊者一般態 M）
  /* `skipTo:{after,to}`（12-06，Ray 數不清破上棺：「上棺碎的那一瞬間從53格開始播」）：播完第 after 格直接跳到第 to 格（中間那段不播），總長跟著扣掉 */
  const SK=(c.skipTo && c.skipTo.to>c.skipTo.after+1 && c.skipTo.to<N) ? c.skipTo : null, skMs=SK ? tAt(SK.to)-tAt(SK.after+1) : 0;
  const BK=(c.blinkOut && !(opts && opts.hold)) ? c.blinkOut : null;   // 瞬閃橫斬（12-18）
  const T=tAt(N)-skMs-tAt(F0), tHit=ED ? T+(ED.ramMs||250) : BK ? T+blinkTimes(BK).hit : Math.max(0, tAt(hitF)-tAt(F0));   // from>0：打到的時間從開播那一格算（12-06）
  clipDuel=!!c.duel; clipKind=kind; clipEndAt=performance.now()+T+(BK ? blinkTimes(BK).all : ED ? (ED.ramMs||250)+(ED.gapMs||200)+(ED.backMs||1100) : (c.flyBack && !(opts && opts.hold)) ? (c.flyBack.ms||1100) : (c.topBurst && !(opts && opts.hold)) ? (Math.max(c.topBurst.growMs||HOLY_GROW_MS, c.topBurst.totalMs||0)+(c.topBurst.fadeMs||(HOLY_LIFE_MS-HOLY_GROW_MS))+(c.topBurst.emptyMs!=null?c.topBurst.emptyMs:300)+(c.topBurst.backMs||1100)) : 0);
  if(window.__actDbg) window.__actDbg('開播', kind, actQ.length, c.dir, c.from||0);   // 除錯掛鉤（測 ADM 排隊用；沒掛就不做事）
  if(kind==='atk' && !(opts && opts.clip)){ const BW=(curCard()||{}).bigWipe; if(BW && BW.on==='atk') roarWipe({ ...BW, hold:true }); }   // 卡上 bigWipe.on:'atk'＝這隻的 A 就是大招：一開播先震盤，新盤等 A 播完（12-18 A.L. 夢魘米夏衝臉斬）
  if(opts && opts.onHit) setTimeout(opts.onHit, tHit);
  { const LV=(curCard()||{}).larvae; if(LV && (kind==='atk'||kind==='delay'||kind==='miss') && !(opts && opts.clip)){ const tStart=performance.now(); setTimeout(()=>larvaeBurstAll(LV, tStart), tHit); } }   // 12-13 Ray「幼體被噴以後自爆增傷怎麼沒有」：任何一口 A／D／M 噴血都炸場上幼體 —— 但只炸這一口開噴之前就在場的（反擊引發的那口 M 不會炸到它自己放出來的幼體）   // 12-13 Ray「這一段你是當屁嗎」：只有幼體圈縮完引發的那一口噴血才炸全場幼體 —— 原本 A／D／M 每一口都炸，反擊引發的 M 一噴就把剛飄進來（圈還沒出）的幼體全炸掉
  { const FQ=(curCard()||{}).fqGlow; if(FQ && !(opts && opts.clip)){   // 螢光蟲后（12-13 Ray）：M/A＝尾部閃光致盲；D＝無數光點高速襲擊（全程式）
    if(kind==='miss') setTimeout(()=>fqBlind(el, FQ), Math.max(0, tHit-(FQ.flashLead||120)));   // 12-14 A.L.「AD 都是光點攻擊」：只剩 M 是尾部閃光致盲
    else if(kind==='atk'||kind==='delay'){ const SW=FQ.swarm||{}, tF=(kind==='delay' && SW.from!=null) ? Math.min(tHit, SW.from*1000/fps) : 0, FQd=SW.tail ? { ...FQ, tail:SW.tail } : FQ;   // 12-13 Ray「女王發動光點攻擊要展翅震動張開手腳鳴叫再歸位」：D 播展翅鳴叫片，第 swarm.from 格（鳴叫）起才放光點；片子框不同，尾巴位置用 swarm.tail
      setTimeout(()=>fqSwarm(el, FQd, tHit-tF), tF); } } }   // 囊冠飛魘：轉頭噴血打到那一格，場上幼體全部一起爆（12-13 Ray）   // 囊冠飛魘：A／D 噴卵後放幼體（12-13）
  { const BN=(curCard()||{}).bwNest; if(BN && !(opts && opts.clip)){ if(kind==='atk') bwDash(el, BN, tHit, T); else if(kind==='delay'||kind==='miss') bwSpawn(el, BN, tHit); } }   // 樹皮巢蜂（12-13 Ray）：D／M 放小蜂纏窗、A 離開畫面衝刺劃過
  if(opts && opts.onStart) opts.onStart();
  /* `overVeil`（12-06，Ray 數不清破上棺：「破棺根本沒有放噴光動畫」）：這一支疊在上棺（.coffin-veil z5）上面播 —— 光束從棺前打出來，播完退回原層 */
  if(c.overVeil){ el.style.zIndex='6'; setTimeout(()=>{ if(el.style.zIndex==='6') el.style.zIndex=''; }, T+80); }
  /* `slideIn`（出場片用，ver -2970，Ray：節制者分離怪「從畫面底部平移出鏡，結尾回拉一下」）：從敵人區底緣外往上平移到定位，最後衝過頭一點再拉回。只動 `translate`，不碰撲近用的 `scale`。 */
  if(c.slideIn){ const host=$('top'), hh=host ? host.getBoundingClientRect().height : 0, D=Math.max(r.height*0.6, hh-r.top), ov=-r.height*(c.slideIn.over!=null?c.slideIn.over:0.04);
    el.animate([{translate:`0 ${D}px`,easing:'cubic-bezier(.2,.7,.3,1)'},{translate:`0 ${ov}px`,offset:0.8,easing:'ease-in-out'},{translate:'0 0'}],{duration:T}); }
  /* `exitDive:{scale,ramMs,gapMs,backMs,fx}`（12-03，Ray 王座徘徊者空戰一般態 M：「播放同時放大並往左下角位移出畫面 然後用畫面外的衝撞攻擊」）：
     整段播放期間放大＋往左下滑出敵窗；播完隔 ramMs＝畫面外撞上來（重震＋fx，打到就是這一刻）；再隔 gapMs 從右側畫面外飛回定位（backMs）接待機。 */
  let exitA=null;
  if(ED){ const host=$('top'), hw=host ? host.clientWidth : 800, hh=host ? host.clientHeight : 400, sc=ED.scale||2.4;
    const cx=r.left+r.width/2, cy=r.top+r.height/2, dx=-(cx+r.width*sc/2)-hw*0.35, dy=(hh-cy)+r.height*sc/2+hh*0.15;   // 多推一段：片框四周有留白，主體要整隻出框
    el.style.transformOrigin='50% 50%';
    exitA=el.animate([{translate:'0 0',scale:'1',easing:'cubic-bezier(.5,0,.85,.6)'},{translate:`${dx.toFixed(0)}px ${dy.toFixed(0)}px`,scale:String(sc)}],{duration:T,fill:'forwards'}); }
  /* `pan:[[拍,比例]…]`（12-31 單翼米夏）：片子跟著鏡頭上下移（比例＝片框高的幾成，正＝畫面往下讓、看得到更上面），兩點之間直線；只動 translate */
  if(c.pan) xformAnims.push(el.animate(c.pan.map(([q,v])=>({ translate:`0 ${(v*r.height).toFixed(1)}px`, offset:Math.min(1,tAt(q)/T) })), { duration:T }));
  if(!ED){ const k=farOf(); if(k!==1 || c.near){   // 攻擊時撲近：打到那一格到最大，收回的路上退回遠處（ver -2529：平時不站遠也能撲近）；ver -2846：任何一支寫了 `near` 的動作片都吃（地下聖徒的 D／M 揮拳）
      el.style.transformOrigin=c.nearOrigin||FAR_ORIGIN;   /* `nearOrigin`＝拉近時以哪一點為軸（ver -2943，Ray：「管風琴位移要貼地不要浮空」→ 軸放在腳底那一線，放大時腳不離地） */
      const off=t=>Math.max(0,Math.min(1,t/T)), hold=Math.min(T, tHit+(c.nearHold>0?c.nearHold:60)),   /* `nearHold`＝撲到最近停多久（ms，預設 60；ver -2915） */ back=Math.min(T, c.nearOut>0 ? hold+c.nearOut : tHit+Math.max(120,(T-tHit)*0.7));   // `nearOut`＝打到停留之後幾毫秒退回原位（ver -2846，Ray：「位移不要太多幀」）；不寫＝照舊跟著收回段慢慢退
      const n=String(c.near || 1), kf = (kind==='atk' || c.near) ? [{scale:String(k),offset:0}, ...(c.nearIn>0 && tHit>c.nearIn ? [{scale:String(k),offset:off(tHit-c.nearIn)}] : []), {scale:n,offset:off(tHit)},{scale:n,offset:off(hold)},{scale:String(k),offset:off(back)},{scale:String(k),offset:1}] : [{scale:String(k)},{scale:String(k)}];
      const na=el.animate(kf.map(q=>({...q, easing: c.nearSteps>0 ? `steps(${c.nearSteps},end)` : 'ease-in-out'})),{duration:T}); if(c.nearOrigin) na.onfinish=()=>{ el.style.transformOrigin=FAR_ORIGIN; }; } }   /* `nearSteps`＝位移每一段只跳這幾格（ver -2913，Ray：「位移少幀」——像手繪抽格，不平滑補間） */   /* ease 逐段套，峰值才準準落在 hit 那一格（-2485） */
  let t0=performance.now()-tAt(F0); const tHitAbs=t0+tHit;
  const SU0=(curCard()||{}).suck, SU=c.duel ? { ...c.duel, on:kind } : (SU0 && kind===(SU0.on||'atk') && !(opts && opts.clip) && !(opts && opts.hold)) ? SU0 : null; let suckPass=0;   // suck.on：哪一種動作接手循環（吸根蚊 A；骨蕨懸刺者 D＝撲襲，12-14）   // 吸血（12-12，吸根蚊）：A 接手吸血流程
  if(SU) suckBegin(SU, tHit, Math.max(0, tAt(Math.min(N-1, SU.from||hitF+1))-tAt(F0)));
  /* D 爪擊循環期間點錯（M）＝推一爪（12-14 A.L.：「在d播放的期間m的話加速攻擊 每m一次推一次」）：
     片子直接跳到下一個爪格、當場出那一爪（受擊＋扣 clawDmg），之後照原節奏往下播；combat 的點錯那一支先問 suckPush() */
  if(SU && !SU.tail && SU.claws && SU.claws.length){ const CL=SU.claws.slice().sort((a,b)=>a-b);
    suckPushFn=()=>{ if(!suckOn || !clipT || clipKind!==kind || state.over) return false;
      let tg=CL.find(f=>f>i); if(tg==null || tg>=N){ tg=CL[0]; suckPass++; }
      clearTimeout(clipT); i=tg-1; t0=performance.now()-tAt(tg); step(); return true; }; }   // t0 可平移：`loopSeg` 循環時把時間軸往後推（ver -3163）
  /* 出場片的起手音一隻怪只放一次（ver -3002，Ray 訓練用聖徒：「出場音跑一次就好」）—— 出場片可能被重叫（立繪重載、門開），音不跟著重來 */
  if(kind!=='enter' || enterSeDone!==enemySeq){ if(kind==='enter') enterSeDone=enemySeq; windupSe(c.windupSe, c.windupMs, ()=>clipT || i<N, c.windupFit); }
  stepSes(c, fps, ()=>!!clipT);
  if(c.retractSe && c.retractAt!=null) windupSe(c.retractSe, c.retractAt*1000/fps, ()=>clipT && i<N);   // 單隻：收回音（ver -2720）
  const fxAt=new Map(); (c.fx||[]).forEach(f=>{ if(!fxAt.has(f.frame)) fxAt.set(f.frame,[]); fxAt.get(f.frame).push(f); });   // 動作段的程式特效（ver -2524：光翼下拍噴瓦礫）；-2922：同一格可掛多個（寡婦 M＝射布＋纏布）
  let slid=false, burstAt=0, leapt=false, spunMs=0, spinA=null;
  /* leap 的方向開播就定（12-14 Ray：「蓄力下跳頭要在蓄力時先轉向要跳的方向」）：第 turnFrom 格起到起跳那一格，身體以 at 為軸慢慢轉到行進方向，起跳時直接甩出 */
  let leapAng=0, leapTurn=null;
  if(c.leap){ const LP=c.leap, AG=LP.ang||[-60,60], at=LP.at||[0.5,0.5]; leapAng=(AG[0]+Math.random()*(AG[1]-AG[0]))*Math.PI/180;
    el.style.transformOrigin=`${(at[0]*100).toFixed(1)}% ${(at[1]*100).toFixed(1)}%`;
    const tf=LP.turnFrom|0, t1=tAt(tf)-tAt(F0), t2=tAt(LP.from)-tAt(F0);
    leapTurn=leapTurnG=el.animate([{transform:'none'},{transform:`rotate(${(-leapAng*180/Math.PI).toFixed(1)}deg)`}],{delay:Math.max(0,t1),duration:Math.max(60,t2-t1),easing:'ease-in-out',fill:'forwards'}); }
  /* `spinOut:{at,deg,ms,dir}`（12-14 Ray 骨蕨懸刺者踉蹌：「播放同時以左胸那朵花為圓心 逆時針轉 並向左下移出」）：開播起整支以 at（片框比例）為軸轉 deg（負＝逆時針）、同時往 dir 方向移出敵窗，共 ms；片子比較短就停在最後一格等轉完 */
  if(c.spinOut){ const SP=c.spinOut, host=$('top'), D=Math.hypot(host?host.clientWidth:800, host?host.clientHeight:400)+Math.max(r.width,r.height)*0.7, dv=SP.dir||[-0.7,1], dl=Math.hypot(dv[0],dv[1])||1;
    el.style.transformOrigin=`${(SP.at[0]*100).toFixed(1)}% ${(SP.at[1]*100).toFixed(1)}%`; spunMs=Math.max(0, (SP.ms||900)-T);
    spinA=el.animate([{transform:'none'},{transform:`translate(${(dv[0]/dl*D).toFixed(0)}px, ${(dv[1]/dl*D).toFixed(0)}px) rotate(${SP.deg||-150}deg)`}],{duration:SP.ms||900,easing:'cubic-bezier(.4,0,.8,.6)',fill:'forwards'}); xformAnims.push(spinA); } const TBL=(c.topBurst && typeof c.topBurst==='object' && c.topBurst.leadFrames>0 && !(opts && opts.hold)) ? c.topBurst.leadFrames : 0;   // 光圈提早幾格發動（12-03 Ray：「光圈發動再早一點」）
  const step=()=>{ i++;
    if(SU && SU.tail){ const full=SU.maxShots>0 && duelShots>=SU.maxShots, go=!state.suckHold || !(state.enemyHp>0) || full, end=i===SU.loop[1]+1;   // maxShots：打滿就自己收槍（12-22 A.L.「A連射最多16發」）   // 對射：排在槍火之前，繞回第一格才會照樣開火
      if(go && (end || SU.exits.indexOf(i)>=0 || (!SU.noGuard && !full && (curCard()||{}).clearGuard && i>SU.exits[0]-4))){ duelEnd();   // 清盤要硬接：不等這一槍收完，馬上接
        if(SU.join && state.enemyHp>0 && !state.over){ clipT=0; clipKind=null; clipDuel=false; guardJoin(SU.join); if(dodgeBusy) return; clipKind=kind; }   // BRT 沒贏到爆擊：交叉雙槍直接收成架槍
        if(!SU.noGuard && !full && (curCard()||{}).clearGuard && state.enemyHp>0 && !state.over){ clipT=0; clipKind=null; clipDuel=false; guardJoin(); if(dodgeBusy) return; clipKind=kind; }
        t0-=tAt(SU.tail)-tAt(i); i=SU.tail; }
      else if(end){ t0+=tAt(i)-tAt(SU.loop[0]); i=SU.loop[0]; suckPass++; }
      if(i===SU.loop[0] || SU.exits.indexOf(i)>=0) duelShots++; }
    /* `leap:{from,ms,at,ang,scale}`（12-14 Ray：「往下跑的時候角度隨機在4~8點鐘方向」）：播到第 from 格起不再播片，停在上一格、由程式朝隨機方向（6 點鐘＝0°，ang 範圍，正＝往 4 點鐘）甩出敵窗，身體轉向行進方向；甩完跳到片尾 */
    if(c.leap && i===c.leap.from && !leapt){ leapt=true; if(c.leap.se){ const k=c.leap.se; SFX.play(asset(k), sfxGain(k)); } const LP=c.leap, host=$('top'), hw=host?host.clientWidth:800, hh=host?host.clientHeight:400;
      const a=leapAng, D=Math.hypot(hw,hh)+Math.max(r.width,r.height)*0.6, ms=LP.ms||240, rot=(-a*180/Math.PI).toFixed(1);
      if(leapTurn){ try{ leapTurn.cancel(); }catch(_){} leapTurn=null; leapTurnG=null; }
      const la=el.animate([{transform:`rotate(${rot}deg)`},{transform:`translate(${(Math.sin(a)*D).toFixed(0)}px, ${(Math.cos(a)*D).toFixed(0)}px) rotate(${rot}deg) scale(${LP.scale||1.4})`}],{duration:ms,easing:'cubic-bezier(.5,0,.9,.5)',fill:'forwards'}); xformAnims.push(la);
      clipT=setTimeout(()=>{ el.src=L.fr[N-1].src; framePad(el, L.j, N-1, r); try{ la.cancel(); }catch(_){} el.style.transformOrigin=''; i=N-1; step(); }, ms); return; }
    if(TBL && i===Math.max(1,N-TBL) && !burstAt){ const tb=c.topBurst; burstAt=performance.now(); if(tb.se) playEntranceSe(tb.se, true); spawnTopBurst(tb.growMs||HOLY_GROW_MS, tb.fadeMs||(HOLY_LIFE_MS-HOLY_GROW_MS), Math.max(tb.growMs||HOLY_GROW_MS, tb.totalMs||0)-(tb.growMs||HOLY_GROW_MS)); }
    if(fxAt.has(i)) fxAt.get(i).forEach(f=>{ if(opts && opts.boardDone && BOARD_NOW[f.type]) return; clipFx(f, el); });   // boardDone：盤面效果已在觸發當下跑過
    if(c.flame && i===c.flame.from) spawnFlame(el, c.flame, fps, ()=>!!clipT);
    if(c.flyOut && c.flyOut.from===i) flyOutUp(el, c.flyOut);
    if(c.slideOut && L.j.tailFrom>0 && i===L.j.tailFrom) slideOutOf(el, c.slideOut, T-tAt(i));
    /* `settle:{from}`（12-04 王座徘徊者飛入片）：pinFrame 片從第 from 格起，片框由「貼敵窗」縮回待機的自然框，播完剛好與待機同大同位，接回待機不跳 */
    if(c.settle && c.pinFrame && i===c.settle.from && r0 && r.height>0){ const k=r0.height/r.height, dx=r0.left-r.left, dy=r0.top-r.top;
      el.style.transformOrigin='0 0'; const sa=el.animate([{transform:'none'},{transform:`translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${k.toFixed(4)})`}],{duration:Math.max(1,T-tAt(i)),easing:'cubic-bezier(.3,0,.3,1)',fill:'forwards'});
      const sEnd=()=>{ try{ sa.cancel(); }catch(_){} el.style.transformOrigin=''; }; settleEnd=sEnd; }   // 片尾推出敵窗（12-04 王座徘徊者飛離；有尾巴的片＝尾巴那段邊播邊推）
    /* `loopSeg:{from,to,ms}`（ver -3163，Ray 王座徘徊者的吼：「42~48格要loop到音效播完」）：播到 to 之後跳回 from 重播，直到打到那一刻起算過了 ms（＝音效長度）才往下 */
    if(SK && i===SK.after+1){ t0 -= skMs; i=SK.to; }
    if(c.loopSeg && i===c.loopSeg.to+1 && performance.now()-tHitAbs < c.loopSeg.ms){ t0 += tAt(c.loopSeg.to+1)-tAt(c.loopSeg.from); i=c.loopSeg.from; }   // 撤離：中途那一格就起飛（ver -3159，Ray：「第二下振翅時上飛」）
    if(c.hitFx && c.strikes && i<hitF && c.strikes.indexOf(i)>=0) strikeFx(c.hitFx);   // 前面幾下各補一道特效＋音效（單隻也跟著片子的打擊節奏，ver -2663）
    if(SU && !SU.tail && i===N && state.suckHold && SU.loop && SU.loop[0]<N){ t0 += tAt(N)-tAt(SU.loop[0]); i=SU.loop[0]; suckPass++; }
    if(SU && SU.claws && SU.claws.indexOf(i)>=0 && !state.over && state.enemyHp>0) suckClaw(SU, !(suckPass===0 && i===hitF));   // 每一爪：敵窗震動＋單爪受擊（第一輪打到那一格的傷害由 A 自己結算，12-14）   // 吸血循環：播完回 loop[0]，直到清盤（suckRelease 收掉這支）
    if(CR && i===cvFrom) applyCover(); if(CR && c.cover.to>0 && i===c.cover.to) uncover();
    if(i<N){ niOn=c.niFrom>0 && i>=c.niFrom; el.src=L.fr[i].src; framePad(el, L.j, i, r); clipT=setTimeout(step, Math.max(0, t0+tAt(i+1)-performance.now())); return; }
    if(spinA){ if(spunMs>0 && i===N){ clipT=setTimeout(step, spunMs); spunMs=0; return; } el.style.visibility='hidden'; try{ spinA.cancel(); }catch(_){} spinA=null; el.style.transformOrigin=''; }   // 轉出完：藏起來、拆動畫（接 flyBack 或回待機）
    if(c.topBurst && !ED && !(opts && opts.hold)){   // `topBurst`（12-03，Ray 王座徘徊者一般態 A：「白光用holyburst接 … 圓心在畫面底部 不要遮到數字盤 僅限敵窗」）
      /* 光長滿 → 撐到 totalMs（Ray：「白光持續久一點 1.5秒」）→ 淡出 → 空畫面 emptyMs → 待機從右側重新飛入（Ray：「光退了以後空畫面 重新idle飛入」） */
      const tb=(typeof c.topBurst==='object') ? c.topBurst : {}, TG=tb.growMs||HOLY_GROW_MS, TF=tb.fadeMs||(HOLY_LIFE_MS-HOLY_GROW_MS), TT=Math.max(TG, tb.totalMs||TG), TE=tb.emptyMs!=null ? tb.emptyMs : 300, TB=tb.backMs||1100;
      const pre=burstAt ? performance.now()-burstAt : 0; if(!burstAt){ if(tb.se) playEntranceSe(tb.se, true); spawnTopBurst(TG, TF, TT-TG); }   // 白光的音（12-03 Ray：「白光用的是陸戰同音效」＝se_dragon_beam）   // 放光只蓋敵窗，數字盤看得到 ⇒ 不清攻擊圈；已提早發動的就不再放
      clipT=setTimeout(()=>{                             // 光長滿：龍在光底下消失
        if(clipEl){ clipEl.remove(); clipEl=null; } if(idleEl){ clearInterval(idleT); idleT=0; idleEl.style.visibility='hidden'; } eImg.style.visibility='hidden';
        clipT=setTimeout(()=>{                           // 光退完、空畫面一下 → 待機從右側飛入
          if(idleEl && idleFr){ idleEl.style.visibility=''; placeIdle(); runIdle(); } else eImg.style.visibility='';
          const fbMs=flyBackIn(idleEl || eImg, TB);   // 從任意方向、由近到遠飛回（12-03 Ray）
          clipT=setTimeout(()=>{ clipT=0; clipKind=null; if(onDone) onDone(); nextActQ(); }, fbMs);
        }, (TT-TG)+TF+TE);
      }, Math.max(0, TG-pre));
      return; }
    if(c.flyBack && !ED && !(opts && opts.hold)){   // `flyBack:{ms}`（12-03 一般態 D：片尾龍已飛出畫面）：回待機時從右側畫面外飛回定位，演完才算結束
      /* `waitMs`＝片尾空畫面先停多久才飛回、`se`＝飛回那一刻的音（12-12 吸根蚊：「R 播完一秒後再從畫面外飛入」） */
      const goBack=()=>{ if(c.flyBack.se) SFX.play(asset(c.flyBack.se), sfxGain(c.flyBack.se));
        if(c.cover && driftPin && airDrift){ driftPin=downNear; airDrift.t0=performance.now(); }   // 滿版凍住的漂移：飛回時從 0 重新淡入（不跳）
        if(idleEl && idleFr){ idleEl.style.visibility=''; idleTakeover(); placeIdle(); runIdle(); } else { if(clipEl){ clipEl.remove(); clipEl=null; } eImg.style.visibility=''; }
        const fbMs=flyBackIn(idleEl || eImg, c.flyBack.ms||1100);   // 從任意方向、由近到遠飛回（12-03 Ray）
        clipT=setTimeout(()=>{ clipT=0; clipKind=null; if(onDone) onDone(); nextActQ(); }, fbMs); };
      if(c.flyBack.waitMs>0){ el.style.visibility='hidden'; clipT=setTimeout(goBack, c.flyBack.waitMs); } else goBack();
      return; }
    if(ED){   // 衝出畫面之後：撞 → 從右側飛回 → 才算演完（clipT 一路佔著，A／D／M 照排隊）
      if(ED.sweepImgs && ED.sweepImgs.length) topRamSweep(ED);   // 畫面外撞回來：俯視圖兩張輪播、隨機角度劃過敵窗（12-03 Ray：「把他做成輪播 然後衝撞時用那個 角度隨機」）；劃到一半＝ramMs＝打到
      clipT=setTimeout(()=>{ if(api.screenShake) api.screenShake('heavy'); if(ED.fx) [].concat(ED.fx).forEach(k=> ED.crash ? spawnFxNamed(k, Object.assign({}, HITFX[k]||{})) : strikeFx(k)); if(ED.crash) playShipCrash();   // crash：特效照放、音改用空戰撞擊組（不疊鈍擊原本的音）
        clipT=setTimeout(()=>{ if(exitA){ try{ exitA.cancel(); }catch(_){} } el.style.transformOrigin='';
          if(idleEl && idleFr){ idleTakeover(); placeIdle(); runIdle(); } else { if(clipEl){ clipEl.remove(); clipEl=null; } eImg.style.visibility=''; }
          const fbMs=flyBackIn(idleEl || eImg, ED.backMs||1100);   // 從任意方向、由近到遠飛回（12-03 Ray）
          clipT=setTimeout(()=>{ clipT=0; clipKind=null; if(onDone) onDone(); nextActQ(); }, fbMs);
        }, ED.gapMs||200);
      }, ED.ramMs||250);
      return; }
    if(BK){ const t=blinkTimes(BK); blinkAway(el, BK);
      clipT=setTimeout(()=>{ riseSlash({ dir:'right', ms:t.sl, hold:BK.hold!=null?BK.hold:120, fade:BK.fade||300, from:BK.u||[0.60,0.40] }); if(BK.slashSe) SFX.play(asset(BK.slashSe), sfxGain(BK.slashSe));
        clipT=setTimeout(()=>{ if(api.screenShake) api.screenShake('heavy');   // 全白那一刻：人已經回到站位（藏在白光底下）
          for(const a of xformAnims.splice(0)){ try{ a.cancel(); }catch(_){} } el.style.transformOrigin='';
          if(idleEl && idleFr){ idleTakeover(); placeIdle(); runIdle(); } else { if(clipEl){ clipEl.remove(); clipEl=null; } eImg.style.visibility=''; }
          clipT=setTimeout(()=>{ clipT=0; clipKind=null; if(onDone) onDone(); nextActQ(); }, 80);
        }, t.sl);
      }, t.out+t.gap);
      return; }
    /* 沒有尾巴的片（12-04 Ray：「不要接尾巴」）：播完停在最後一格，由程式推出敵窗（slideOut.ms），推完才算演完 */
    if(c.slideOut && !(L.j.tailFrom>0) && !slid){ slid=true; const ms=c.slideOut.ms||800; slideOutOf(el, c.slideOut, ms); clipT=setTimeout(step, ms); return; }
    clipT=0; clipKind=null; if(kind==='enter') introQ=false;
    if(settleEnd){ settleEnd(); settleEnd=null; }   // 收回動畫交棒給待機的定位（placeIdle 擺的就是同一個框）
    if(c.pinFrame && !(opts && opts.hold)) driftPin=downNear;   // pinFrame 片播完回待機：漂移恢復（12-04 飛入片）；低血貼近中照舊停手
    if(opts && opts.hold){ if(onDone) onDone(el); return; }
    if(onDone) onDone();
    if(nextActQ()) return;                                          // 隊伍裡還有 A／D／M：直接接下一支，不先回待機
    if(idleEl && idleFr){ idleTakeover(); placeIdle(); runIdle(); }   // 回待機 loop
    else { if(clipEl){ clipEl.remove(); clipEl=null; } eImg.style.visibility=''; }
  };
  clipT=setTimeout(step, tAt(1));
  return (opts && opts.onHit) ? Math.max(1, Math.round(tHit)) : Math.round(tHit);   // 有 onHit＝扣血交給這裡排，回傳一定 >0（呼叫端據此不再自己扣）
}
/* 受擊（ver -2895）：玩家的傷害真的扣到血時由 combat.enemyDamage 叫（唯一入口）。
   有任何動作片在播（clipT：攻擊／延時／點錯／登場／受擊自己）就不演 —— 受擊不打斷別人、也不重播；
   攻擊片接手時 playActionClip 自己會蓋掉受擊。閃避型（索菈娜）有自己那一套，不吃。 */
/* 指定資料夾的一支動作片（12-05 守墓者敵窗石棺：打爆那一刻播 R 段）。warm＝先載、play＝載好就播（沒載好不等，回 0）。 */
export function warmClipDir(dir){ return dir ? loadClip(dir) : null; }
export function warmCardIdle(key){ const d=idleDirFor((GAME_CONFIG.enemies||{})[key]); return d ? loadClip(d) : null; }   // 換卡前先把下一張卡的待機動檔載好（12-08 變身：片子播完就接得上）
export function playClipDir(dir, kind){ if(!dir) return 0; const clip=(typeof dir==='object') ? dir : { dir }; const L=clipCache[clip.dir]; if(!L || !L.fr){ loadClip(clip.dir); return 0; } return playActionClip(kind||'retract', null, { clip }); }   // dir 可以是 {dir, from}（12-06 數不清：玩家擊破上棺接光束片第 53 格起的 R）
/* D（延時）片上的兩格旗標（12-17 A.L. 米夏）：`invuln`＝這支 D 從開播到播完敵人不吃傷害（combat.enemyDamage 問這裡）；`wipe`＝打到那一格碎掉整盤（combat 的 hitNow 問）。點錯借 D 片播的不算。 */
export function delayInvuln(){ if(!clipT || clipKind!=='delay') return false; const c=clipFor('delay'); return !!(c && c.invuln); }
/* ══ 震盤：Boss 大招發招前把盤面震掉（12-18 A.L.「Boss 級的大招發招前，一律先把盤面震掉，再放招」）══
   **唯一的一支**（鐵律 8）：樹寄生龍出場吼（entryFilm.hold）、卡上 `bigWipe` 的大招（defense 的血量門檻波／上面 playActionClip 的 A）都走這裡。
   做三件事：吼聲（se，可省）＋敵窗劇烈等幅震（ms、shake＝振幅佔敵窗寬）＋盤面震掉換新盤（combat.wipeBoard，碎裂那段也停碼表）。
   `hold`：true＝新盤等 A 片播完；函式＝撐到它回 false（defense 的大招波）；不給＝照常 RELOADING。`wipe:false`＝只吼只震。
   ⚠ 震掉不扣東西：combo 不斷、碼表與延時倒數停著（goNextBoard 的轉場本來就停）、被跳過的那一盤不算失誤。
   回傳 true＝盤面真的震掉了（聖徒化／惡夢化／轉場中 combat 會拒絕 ⇒ false，呼叫端照常放招）。 */
export function roarWipe(o){
  o=o||{}; const topEl=$('top');
  if(o.se) SFX.play(asset(o.se), sfxGain(o.se));
  const wiped = (o.wipe!==false && api.wipeBoard) ? !!api.wipeBoard(o.hold, { pause:true, se:o.wipeSe }) : false;   // 破碎音由 wipeBoard 自己放（12-18 收成一處）
  if(topEl){ const ms=o.ms||700, A=topEl.clientWidth*(o.shake||0.04), kf=[];   // 劇烈：整段等幅，不衰減（同樹寄生龍那一吼）
    for(let k=0;k<Math.round(ms/35);k++) kf.push({ translate:`${((Math.random()*2-1)*A).toFixed(1)}px ${((Math.random()*2-1)*A).toFixed(1)}px` }); kf.push({ translate:'0 0' });
    topEl.animate(kf,{ duration:ms, easing:'linear' }); }
  return wiped;
}
export function atkPlaying(){ return !!clipT && clipKind==='atk'; }   // A 片還在播（12-17 米夏威壓：新盤等他斬完復位）
export function adPlaying(){ return (!!clipT && (clipKind==='atk' || clipKind==='delay')) || actQ.some(q=>q.kind==='atk' || q.kind==='delay'); }   // A／D 片在播或排著（12-19 A／D 清盤：新盤等它演完）
/* 這一下 A／D 不清盤的（12-19）：招式本身就是「對這一盤做事」—— 清掉就等於那一招沒效果。卡上 `adWipe:false` 也算。
   落棺／墓穴突襲（照殘格扣血）／光點攻擊／遠影 D（自己會清）／毒液污盤／寄生種子 A・D／片上有綑盤、數字消失、半盤碎的。 */
const BOARD_FX={ shroudBind:1, boardBlank:1, shatterHalf:1, silkShot:1, seedHit:1 };   // seedHit＝寄生種子 A：藤蔓靠點掉這一盤的格子長，清盤換新盤會讓它一長出來就枯（12-19）
export function adWipeSkip(kind){ const en=curCard(); if(!en || en.adWipe===false) return true;
  if(en.coffinSeal || en.coffinVeil || en.cryptRush || en.orbAssault) return true;
  if(kind==='atk' && en.atkSweep) return true;   // 掃射逐格計傷的 A 不清盤（12-25 A.L.，由 combat.sweepAssault 一格一格打掉）
  if(kind==='delay' && (en.farD || en.delayVenom || en.seedDM)) return true;
  if(clipDuel && (clipT || kind==='atk')) return true;   // 對射那一支不清盤（A 是開播那一刻才問，clipDuel 已經是這一支）
  if(en.admCycle && kind!=='atk' && !(kind==='wrong' && (adBusy() || missPending()))){ const n=cycleClip(kind==='wrong' ? 'miss' : kind, clipT ? actQ.length : 0); if(n && n.duel) return true; }   // D／M：問接下來輪到的是不是對射
  const c=clipFor(kind); return !!(c && [c, c.lead].some(x=>x && (x.fx||[]).some(f=>BOARD_FX[f.type]))); }
export function delayWipes(){ const c=clipFor('delay'); return !!(c && c.wipe); }
export function playHurt(){ if(clipT || state.enemyHp<=0 || hasEvade() || !clipFor('hurt')) return; playActionClip('hurt'); }
/* ══ 閃避／格擋（ver -2805，Ray 11-19 索菈娜：「閃避圖是玩家開槍時播放 打中時則是用刀防禦」
   「如果玩家沒有持續攻擊就歸位 有持續攻擊就換另一個閃避動作」）══
   表在 config.ENEMY_DODGE（鑰匙＝立繪檔名）：每個動作兩段 out（站姿→過渡格→姿勢，停在姿勢）＋ back（姿勢→站姿）。
   · 閃出播完立刻接：途中有開槍 → 下一個閃避，沒有 → 歸位（ver -2806 取消停留）。
   · 還停在某個閃避姿勢時又開槍 → 換另一個閃避，從它的過渡格（`chainFrom`，跳過開頭的站姿格）直接接上，不先歸位。
   · 攻擊／延時片接手時（playActionClip）整個狀態作廢。 */
let dodgeCur=null, dodgeBusy=false, dodgePlaying=null;
function dodgeSpec(en){ en=en||curCard(); return (en && !en.group) ? (ENEMY_DODGE[imgStem(en)]||null) : null; }
let dodgeHold=null;   // 雙手硬擋的架刀區間 {a,b,until,i}（guardHeavy）
function playDodgeDir(dir, from, hold, onDone, shift){   // shift：這一段播完時人要在的橫向位移（#top 寬的比例；左負右正，0＝回原位）
  const L=clipCache[dir]; if(!L || !L.fr) return false;
  const eImg=$('enemyImg'), r=idleBox(L.j); if(!r) return false;
  clearTimeout(clipT); clearInterval(idleT); idleT=0;
  let el=idleEl; if(!el){ if(!clipEl){ clipEl=document.createElement('img'); clipEl.className='en-idle'; clipEl.alt=''; eImg.after(clipEl); } el=clipEl; }
  eImg.style.visibility='hidden';
  el.style.left=r.left+'px'; el.style.top=r.top+'px'; el.style.width=r.width+'px'; el.style.height=r.height+'px';
  const N=L.fr.length, dt=1000/(L.j.fps||24); let i=Math.min(from|0, N-1); el.src=L.fr[i].src; framePad(el, L.j, i, r); if(el===clipEl) applyFar();
  if(shift && typeof shift==='object'){   // 一段到底的左右閃（ver -2812）：第 peak 格滑到最遠、播完回原位
    const top=$('top'), px=(top ? top.clientWidth : 0)*shift.to, n=Math.max(1,N-i), pk=Math.max(1,Math.min(n-1,(shift.peak|0)-i));
    el.style.transition=''; el.style.translate='';
    el.animate([{translate:'0px 0px'},{translate:px.toFixed(1)+'px 0px',offset:pk/n,easing:'ease-in-out'},{translate:'0px 0px'}],{duration:n*dt,easing:'linear'});
  } else if(shift==null && el.style.translate){ resetShift();   // 硬接／劈落插進左右閃（有位移）時：收回原位（12-25 重裝尼莫）
  } else if(shift!=null){   // 左右閃的位移（ver -2811，Ray：「左右閃要有位移」）：整段播放期間平滑滑到目標位置
    const top=$('top'), px=(top ? top.clientWidth : 0)*shift, dur=Math.max(1,(N-i))*dt;
    el.style.transition='translate '+Math.round(dur)+'ms cubic-bezier(.2,.8,.3,1)'; el.style.translate=px.toFixed(1)+'px 0'; }
  dodgeBusy=true; dodgeHold=null; clipKind='dodge'; niOn=true;   // 人還站在原位：法環／氣浪留著（12-18 夢魘米夏）
  const step=()=>{ i++;
    if(dodgeHold && dodgeHold.onFrame) i=dodgeHold.onFrame(i);
    if(dodgeHold){ if(i>dodgeHold.b && i===dodgeHold.i+1 && performance.now()<dodgeHold.until-(dodgeHold.slack||0)) i=dodgeHold.a; dodgeHold.i=i; }   // 雙手硬擋：還沒到時間就繞著架刀那幾格
    if(i<N){ el.src=L.fr[i].src; framePad(el, L.j, i, r); clipT=setTimeout(step, dt); return; }
    clipT=0; dodgeBusy=false; dodgeHold=null;
    if(!hold){ if(idleEl && idleFr){ placeIdle(); runIdle(); } else { if(clipEl){ clipEl.remove(); clipEl=null; } eImg.style.visibility=''; } }
    if(onDone) onDone(); };
  clipT=setTimeout(step, dt);
  return true;
}
/* ver -2806（Ray：「閃完不要停 立刻歸位或換下一個動作」）：閃出播完**不停在姿勢**——
   閃出途中又開了槍 → 立刻接下一個閃避（從它的過渡格接）；沒有 → 立刻播歸位。 */
let dodgePend=null;
function dodgeNext(S){
  const k=dodgePend; dodgePend=null;
  if(k){ if(startEvade(S, k)) return; }
  const seg=dodgeCur==='parry' ? S.parry : (S.dodge||{})[dodgeCur]; dodgeCur=null;
  if(seg && seg.back) playDodgeDir(seg.back, 0, false, ()=>{ if(dodgePend){ const k=dodgePend; dodgePend=null; startEvade(S, k); } }, 0);   // 歸位途中又開槍：歸位播完立刻再閃
  else { idleBack(); resetShift(); }   // 這個動作沒有 back（一段到底，例：格擋 v2）：直接回待機
}
function resetShift(){ for(const e of [idleEl, clipEl]) if(e){ e.style.transition='translate 200ms ease-out'; e.style.translate=''; } }
function idleBack(){ const eImg=$('enemyImg'); if(idleEl && idleFr){ placeIdle(); runIdle(); } else { if(clipEl){ clipEl.remove(); clipEl=null; } if(eImg) eImg.style.visibility=''; } }
function startEvade(S, kind){
  let key, seg;
  if(kind==='parry'){ key='parry'; seg=S.parry; }
  else { const ks=Object.keys(S.dodge||{}).filter(k=>k!==dodgeCur); if(!ks.length) return false; key=ks[(Math.random()*ks.length)|0]; seg=S.dodge[key]; }
  if(!seg) return false;
  dodgePlaying=key;
  const ok=playDodgeDir(seg.out, dodgeCur ? (seg.chainFrom!=null ? seg.chainFrom : (S.chainFrom||3)) : 0, true, ()=>{ dodgePlaying=null; dodgeCur=key; dodgeNext(S); }, (seg.shift && !seg.back) ? { to:seg.shift, peak:seg.shiftPeak||1 } : (seg.shift||0));
  if(!ok) dodgePlaying=null;
  else if(key==='parry'){ const se=asset(S.parrySe||'se_bulletguard'); if(se) SFX.play(se, sfxGain(S.parrySe||'se_bulletguard')); }   // 格擋音＝米夏的劈落音（ver -2827，Ray：「防禦用米夏的劈落音」）
  return ok;
}
/* 這隻怪有沒有閃避／格擋表（combat 用來決定「被擋下的那一發」演閃避而不是刀光）。 */
/* 閃避型又有硬接（12-21 尼莫，A.L.：「副武都用這個檔 檔的時間視連擊時間而定」）：反擊一律硬接、不閃；普攻照 parryBasic 閃。 */
export function hasHeavyGuard(){ const S=dodgeSpec(); return !!(S && S.guard && S.guard.heavy); }
export function guarding(){ return !!(dodgeBusy && dodgeHold); }
export function hasEvade(){ const S=dodgeSpec(); return !!(S && (S.dodge||S.parry)); }
/* 劈落型（12-16 米夏，A.L.：「走索拉娜閃避那一套」）：表上寫 `guard:{ cuts:[{dir,f,arc}…], minMs }`＝每劈落一發播下一支（待機→劈完→待機，A.L. 剪的一段到底），輪流。
   播到一半又開槍：這一支播超過 minMs 就立刻換下一支（連發武器不會每幾毫秒換一支）。規則照卡上 parryBasic（GUARD、反擊全效、BR 打穿），不算閃避型。
   唯一入口是 spawnParry（刀光那一支）。攻擊／延時片在播（clipT 有、dodgeBusy 沒有）就不搶。 */
let guardN=0, guardFree=0, guardCut=0;   // guardCut＝輪到第幾支劈落（硬擋也會推 guardN，共用的話會跳過一支）
function guardSlash(g){ if(!g.cuts) return;
  if(state.over || (clipT && !dodgeBusy)) return;
  const now=performance.now(); if(dodgeBusy && (dodgeHold || now<guardFree)) return;
  const c=g.cuts[guardCut%g.cuts.length], L=clipCache[c.dir]; if(!playDodgeDir(c.dir, 0, true, idleBack)) return;
  const dt=1000/(L.j.fps||24), n=++guardN; guardCut++; guardFree=now+Math.max(g.minMs||120, (c.f+1)*dt+20);   // 還沒劈中之前不換下一支
  if(c.arc) setTimeout(()=>{ if(guardN===n && dodgeBusy && !state.over) guardArc(c.arc, L.j); }, c.f*dt);
}
/* 擊落型（12-27 聖徒尼莫，A.L.「他的效果不是劈落 是擊落 所以是槍火 動畫是雙手射擊那一個」）：表上 `guard:{ shoot:{ dir, hold:[a,b], guns:[[x,y]…], holdMs, se } }`。
   被擋下的每一發（打得進去的那一發也擺同一個架勢，見 shootStance）：還沒在開火就播 X（I→B→交叉開火循環→R，A.L. 剪的三段接成一支），已在循環裡就把循環延長 holdMs；在循環那幾格時兩把槍口各噴一團槍火（他開槍把子彈打下來）。
   收槍那幾格又被擋＝從循環頭重新架起來。攻擊／延時片在播（clipT 有、dodgeBusy 沒有）就不搶，只剩命中點的槍火（combat 那邊照噴）。擋不擋得住照卡上 parryBasic（12-27 A.L.「擊落率是66%」）。 */
function shootMuzzles(g){ const L=clipCache[g.dir], r=L && L.j && idleBox(L.j), top=$('top'); if(!r || !top || !api.muzzleAtPoint) return;
  const t=top.getBoundingClientRect(), z=t.width/(top.offsetWidth||t.width)||1, k=r.width/L.j.px[0];
  for(const p of g.guns||[]) api.muzzleAtPoint(t.left+(r.left+p[0]*k)*z, t.top+(r.top+p[1]*k)*z, g.muzzleK||0.9);
  const se=g.se && asset(g.se); if(se) SFX.play(se, sfxGain(g.se)); }
/* 掃射逐格計傷的那一槍（combat.sweepAssault 每打掉一格叫一次，12-28 聖徒尼莫 BR）：動作片上的 `sweepGuns` 左右輪流噴槍火；槍聲由受擊特效出 */
export function sweepShot(n){ const c=ENEMY_ATK[imgStem(curCard()||{})], G=c && c.sweepGuns; if(!G || clipKind!=='atk') return; shootMuzzles({ dir:c.dir, guns:[G[n%G.length]], muzzleK:c.sweepK||1.4 }); }
function guardShoot(g, fire){ if(fire===undefined) fire=true;
  if(state.over || state.enemyHp<=0 || (clipT && !dodgeBusy)) return;
  const [a,b]=g.hold, f0=g.from||0, until=performance.now()+(g.holdMs||420), H=dodgeBusy && dodgeHold && dodgeHold.shoot ? dodgeHold : null;
  if(H && H.i<=b){ H.until=Math.max(H.until, until); if(fire){ if(H.i>=a) shootMuzzles(g); else H.pend=1; } return; }
  if(!playDodgeDir(g.dir, H ? a : f0, true, idleBack)) return; dodgePlaying=null; dodgeCur=null; dodgePend=null;
  dodgeHold={ a, b, until, i:H ? a : f0, shoot:1, pend:(!H && fire) ? 1 : 0, onFrame:i=>{ if(i>=a && i<=b && dodgeHold && dodgeHold.pend){ dodgeHold.pend=0; shootMuzzles(g); } return i; } };
  if(H && fire) shootMuzzles(g); }
/* 打得進去的普攻也擺射擊架勢、照樣交叉開火（12-27 A.L.「不管有沒命中都是用射擊架勢」「玩家開火尼莫也要交叉開火」）：同一支 guardShoot。破防彈雨（dualShot）也叫它。 */
export function shootStance(){ const S=dodgeSpec(), g=S && S.guard && S.guard.shoot; if(g) guardShoot(g, true); }
/* 命中濺血（12-27 聖徒尼莫，A.L.「命中的話會在角色邊緣飛濺少許血」）：卡上 `hitBlood:1`。普攻真的打進去的那一發，在命中那一高度、身體靠近落點的那一側邊緣噴一小團（bloodSpray 縮小版）。 */
export function hitBlood(x, y){ if(openHold() && state.enemyHp>0){ const h=$('fxTop'); if(h && h.clientWidth) bloodSpray(h, [x/h.clientWidth, y/h.clientHeight], { n:26, life:620, k:0.5 }); return; }
  const c=curCard(); if(!c || !c.hitBlood || state.enemyHp<=0) return; const host=$('fxTop'), el=$('enemyImg'), top=$('top'); if(!host || !top) return;
  const W=host.clientWidth, H=host.clientHeight; if(!W || !H) return;
  const j=idleJ, r=(j && idleBox(j)) || (el && el.getBoundingClientRect()); if(!r) return;
  const cx=r.left+r.width/2, half=r.width*(c.hitBlood.edge||0.2), ex=cx+(x<cx ? -half : half)*(0.8+Math.random()*0.3);
  bloodSpray(host, [ex/W, y/H], { n:c.hitBlood.n||16, life:c.hitBlood.life||520, k:c.hitBlood.k||0.32 }); }
/* 雙手硬擋（12-16 A.L. 剪的 misha_guard2h_full_cut）：劈落擋不掉、真的扣到血時播 `guard.heavy`。傷害不變，只是演出。
   「一次反擊只放一次防禦動畫 依秒數延長防禦幀」：ms＝這次攻擊從第一發到最後一發的長度（weapon 算好交過來），架著刀的那幾格（`hold:[起,迄]`）撐到那時候才收刀。
   架著刀時又挨一發（連續暴擊／BR）＝只把架刀延長，不重播；已經在收刀才重新架起來。播的期間劈落不插進來。 */
const GUARD_TAIL=90;
/* 連射 → 硬接的過渡（`guard.heavy.join`，12-22 A.L.「連射到硬接沒接上」：兩邊前後腳相反）：先播過渡片換腳，播完直接進架槍循環頭。過渡片還沒載到就直接架槍。 */
function guardJoin(j){ const S=dodgeSpec(), h=S && S.guard && S.guard.heavy, J=j || (h && h.join);
  if(J && !groupCard && playDodgeDir(J.dir, 0, true, ()=>{ if(state.over || state.enemyHp<=0){ idleBack(); return; } guardHeavy(0); if(dodgeBusy) guardSparks(); else idleBack(); })){ dodgePlaying=null; dodgeCur=null; dodgePend=null; return; }
  guardHeavy(0); }
/* 玩家清盤 ⇒ 放一次硬接（卡上 `clearGuard`，12-22 A.L. 尼莫：「清盤要放一次硬接」）。對射中由片子自己接（step 的 duel 那一段：打完手上這一槍直接架槍，不走收槍）。 */
export function clearGuard(){ if((curCard()||{}).clearGuard) guardHit(); }
/* 硬接一次＋槍上火花：清盤、BRT 收尾爆擊（12-22 A.L.「尼莫被暴擊要用硬接」）共用 */
let duelShots=0, duelResume=false;   // 這一次連射打了幾發；硬接完接回來的不重算
let duelKind='atk';   // 輪著出（admCycle）時對射可能是 D／M 觸發的
let duelGuard=false;   // 連射對射中被暴擊、正在硬接（接完接回連射）
export function critGuard(){ if(!(curCard()||{}).clearGuard) return guardHeavy(0);
  if(duelOn() && clipKind!=='brt' && !duelGuard){ duelKind=clipKind; clearTimeout(clipT); clipT=0; clipKind=null; clipDuel=false; duelGuard=true; guardJoin(); if(!dodgeBusy){ duelGuard=false; guardBack(true); } return; }
  guardHit(); }
/* 硬接播完：連射還沒結束就重新架槍接回連射，不然回待機 */
let guardLockUntil=0;   // 反擊放的硬接要完整播（12-25 A.L.「反擊要完整播」）：播完之前 A／D／M 排隊，播完才接；自己會過期，漏收也不會卡死
function guardBack(force){ const locked=guardLockUntil>0; guardLockUntil=0; if(locked && actQ.length && state.enemyHp>0 && !state.over && nextActQ()) return;
  const d=duelGuard||force===true; duelGuard=false; const c=brtClip();
  if(d && c && state.suckHold && state.enemyHp>0 && !state.over){ duelResume=true; playActionClip(duelKind, null, { clip:c }); duelResume=false; return; }
  idleBack(); }
export function guardHit(){ const J=performance.now()-brtCutAt<60 && ((brtClip()||{}).brt||{}).join; if(J){ brtCutAt=-1e9; return guardJoin(J); } const n=guardN; guardHeavy(0); if(guardN!==n) guardSparks(); }
export function guardHeavy(ms, counter){
  if(groupCard){ groupGuard('heavy', ms); return; }
  const S=dodgeSpec(), g=S && S.guard; if(counter && S && S.catchGun){ catchGun(S.catchGun, +ms||0); return; }
  /* 反擊一律硬接（12-25 A.L. 尼莫「反擊也放硬接」）：卡上 clearGuard 的怪，反擊打中時 A／D／M 片還在播就切掉改架槍（同 critGuard 切對射的作法）；傷害照舊 */
  if(counter && g && g.heavy && (curCard()||{}).clearGuard && clipT && !dodgeBusy && clipKind!=='brt' && clipKind!=='down' && state.enemyHp>0 && !state.over){
    if(duelOn() && !duelGuard){ critGuard(); if(dodgeHold) dodgeHold.until=Math.max(dodgeHold.until, performance.now()+(+ms||0)+GUARD_TAIL); return; }
    clearTimeout(clipT); clipT=0; clipKind=null; clipDuel=false; }
  if(!g || !g.heavy || state.over || state.enemyHp<=0 || (clipT && !dodgeBusy)) return;
  const until=performance.now()+(+ms||0)+GUARD_TAIL, on=dodgeBusy && dodgeHold, [a,b]=g.heavy.hold;
  if(on && dodgeHold.i<=b){ dodgeHold.until=Math.max(dodgeHold.until, until); return; }
  const full=counter && !on && (curCard()||{}).clearGuard;   // 反擊：從第 0 格完整播（12-25 A.L.）
  const from=on ? a : full ? 0 : g.heavy.from!=null ? g.heavy.from : (S.dodge && dodgeBusy ? 2 : 0);   /* `from`（12-22 A.L.「前置幀太長就刪」）＝直接從架好的那一格起，跟子彈同一拍 */   // 閃到一半改硬接（尼莫）：跳過開頭的待機格
  if(!playDodgeDir(g.heavy.dir, from, true, guardBack)) return; dodgePlaying=null; dodgeCur=null; dodgePend=null;
  dodgeHold={ a, b, until, i:from }; guardN++;
  if(full){ const L=clipCache[g.heavy.dir], fps=(L && L.j && L.j.fps)||24, n=(L && L.fr && L.fr.length)||30; guardLockUntil=performance.now()+n*1000/fps+(+ms||0)+GUARD_TAIL+600; }
  for(const k of ['se_bulletguard', g.heavy.se]){ const se=k && asset(k); if(se) SFX.play(se, sfxGain(k)); }   // heavy.se＝架刀硬擋再疊一聲金屬（12-17 米夏）
}
/* ══ 接彈（12-18 夢魘米夏，A.L.：「伸手掌擋彈播多久取決於反擊武器的持續時間　機槍連射的話就繼續播　甩手同時將碎彈片灑向viewer」「反擊子彈會全往他手上打 有火花就好 甩出彈片用火線就好」）══
   反擊打中時伸掌擋彈，一次反擊只接一次。表＝ENEMY_DODGE 的 `catchGun`：hold:[a,b]＝張掌循環（b 的下一格接回 a）、fist＝握拳起、toss＝甩手灑出那一格、
   palm／hand＝掌心／甩手時手的位置（片子像素座標）。單發：抬手一到循環頭就直接握拳；連發：掃完之前一直繞；接到一半又開槍＝延長。傷害不變，只是演出。 */
let catchBox=null;
function catchGun(c, ms){
  if(state.over || state.enemyHp<=0 || (clipT && !dodgeBusy)) return;
  const L=clipCache[c.dir]; if(!L || !L.fr) return;
  const w=GAME_CONFIG.weapons[state.equippedWeapon]||{}, on=dodgeBusy && dodgeHold && dodgeHold.onFrame, [a,b]=c.hold, inHold=on && dodgeHold.i<=b;
  const until=performance.now()+(inHold ? 0 : (c.lead||110))+ms;
  if(inHold) dodgeHold.until=Math.max(dodgeHold.until, until);
  else {
    if(!playDodgeDir(c.dir, c.from||0, true, ()=>{ niBlind=false; catchClear(); idleBack(); })) return;
    catchBox={ n:0, burst:true }; niOn=true; niBlind=true; let first=true;
    dodgeHold={ a, b, until, i:c.from||0, slack:160, onFrame:i=>{
      if(i===a && first){ first=false; if(performance.now()>=dodgeHold.until-60) i=c.fist; }   // 單發／散彈：不繞張掌，直接握住
      if(i>=c.toss && catchBox && !catchBox.tossed){ catchBox.tossed=1; niBlind=false; const h=catchSpot(c.hand); if(h) tossTracers(h, catchBox.n, catchBox.burst); }
      return i; } };
    const se=asset('se_bulletguard'); if(se) SFX.play(se, sfxGain('se_bulletguard')); }
  if(catchBox){ catchBox.n=Math.min(14, catchBox.n+(w.hits||1)); if(ms>0) catchBox.burst=false; }
}
function catchClear(){ catchBox=null; }
/* 片子像素座標 → 視窗座標 */
function catchSpot(p){ const S=dodgeSpec(), c=S && S.catchGun, L=c && clipCache[c.dir], r=L && L.j && idleBox(L.j), top=$('top'); if(!r || !top) return null;
  const t=top.getBoundingClientRect(), z=t.width/(top.offsetWidth||t.width)||1, k=r.width/L.j.px[0]; return { x:t.left+(r.left+p[0]*k)*z, y:t.top+(r.top+p[1]*k)*z, r:26*k*z }; }
/* 硬擋的彈著點（`guard.heavy.guns`＝片子像素座標的折線：左槍口→交叉點→右槍口；12-22 A.L.「火花落在他的槍上 而且火花要跟射擊同一拍」）：
   反擊（counterAim）與打得進去的普攻／破防（combat.gunHitOnEnemy）每一發都問一次，隨機落在兩把槍上。出招中（沒在擋）回 null。 */
export function guardPoint(){ const S=dodgeSpec(), h=S && S.guard && S.guard.heavy, P=h && h.guns, L=P && clipCache[h.dir];
  if(!P || !L || !L.j || (clipT && !dodgeBusy)) return null; const r=idleBox(L.j), top=$('top'); if(!r || !top) return null;
  const n=(Math.random()*(P.length-1))|0, u=Math.random(), x=P[n][0]+(P[n+1][0]-P[n][0])*u, y=P[n][1]+(P[n+1][1]-P[n][1])*u, t=top.getBoundingClientRect(), z=t.width/(top.offsetWidth||t.width)||1, k=r.width/L.j.px[0];
  return { x:t.left+(r.left+x*k)*z, y:t.top+(r.top+y*k)*z, r:6*k*z }; }
/* 清盤那一次硬擋沒有子彈帶火花 ⇒ 架上的那一刻自己迸 */
function guardSparks(){ for(let k=0;k<2;k++){ const p=guardPoint(); if(p && api.muzzleAtPoint) api.muzzleAtPoint(p.x, p.y, 0.8); } }
/* 反擊的彈著點（weapon 問）：「反擊子彈會全往他手上打 有火花就好」—— 火線與槍火一律打在掌心。出招中沒在接就回 null，照舊打在玩家點的圈裡。 */
export function counterAim(){ const ap=aimSpotClient(); if(ap) return ap; const gp=guardPoint(); if(gp) return gp; const S=dodgeSpec(); if(!S || !S.catchGun || (clipT && !dodgeBusy)) return null; return catchSpot(S.catchGun.palm); }
/* 甩回來的彈片（12-18 Ray：「不要太整齊 且要往pov飛去的感覺 擊中給彈孔特效」「要扣血但不多 機槍跟散彈回擲都一樣同時 再快倍點
   方向不是隨機 要偏畫面右側飛 要吻合甩手的方向 顏色改黑鐵色」）：接了幾發就甩幾片，一起甩出。
   甩手是往畫面右邊甩 ⇒ 落點集中在畫面右半（略帶上下散開）；依透視走——離手時細短慢、逼近時粗長快；到位開彈孔（bulletHole，與受擊彈孔同一支）。
   多發時有幾片擦過右緣飛出畫面、不留孔。扣血：一次結算在最後一片打到時（單發 3、多發最多 6）。 */
function tossTracers(h, n, burst){
  const ar=($('app')||$('top')).getBoundingClientRect(), x0=h.x-ar.left, y0=h.y-ar.top, W=ar.width, H=ar.height, R=(a,b)=>a+Math.random()*(b-a);
  const box=document.createElement('div'); box.className='fx-shards'; box.style.cssText=`left:${ar.left}px;top:${ar.top}px;width:${W}px;height:${H}px`; document.body.appendChild(box);
  const P=t=>t<=0 ? 0 : t/(5.5-4.5*t), hit=[]; let end=0, last=null; n=Math.max(1, n);
  const dmg=n===1 ? 3 : Math.min(6, 3+Math.ceil(n/4));
  for(let k=0;k<n;k++){
    const out=n>3 && k%4===3; let x1, y1, q=0;
    if(out){ x1=W*R(1.05,1.3); y1=H*R(.05,.75); }
    else { do { x1=W*(n===1 ? R(.6,.75) : R(.5,.95)); y1=H*(n===1 ? R(.24,.4) : R(.08,.6)); } while(++q<14 && hit.some(p=>Math.hypot(p[0]-x1,p[1]-y1)<W*.14)); hit.push([x1,y1]); }
    const dx=x1-x0, dy=y1-y0, D=Math.hypot(dx,dy)||1, g=Math.atan2(dy,dx)*180/Math.PI, dur=R(115,170), delay=R(0,35), tail=R(.12,.24), fat=R(16,30);
    const e=document.createElement('i'); e.className='fx-tosstracer'; box.appendChild(e);
    const a=e.animate(Array.from({length:11},(_,m)=>{ const t=m/10, p=P(t), L=Math.max(5, D*(p-P(t-tail))); return { transform:`translate(${x0+dx*p-100}px,${y0+dy*p}px) rotate(${g}deg) scale(${L/100},${(1.6+fat*p)/10})`, opacity:t<.05?.5:1 }; }), { duration:dur, delay, fill:'backwards' });
    a.onfinish=()=>{ e.remove(); if(out) return;
      const px=Math.round(R(n===1?150:78, n===1?170:150)), b=document.createElement('div'); b.className='fx-bullet fx-tosshole'; b.style.cssText=`left:${x1}px;top:${y1}px;width:${px}px;height:${px}px;margin:${-px/2}px 0 0 ${-px/2}px;rotate:${R(0,360)|0}deg`; b.innerHTML=bulletHole(); box.appendChild(b); topShake(.006, 110);
      if(a===last){ bfLast=0; bulletsFlySe(); if(api.tossHit) api.tossHit(dmg); } };
    e.style.opacity=0; if(!out && delay+dur>=end){ end=delay+dur; last=a; } }
  bulletsFlySe(); const se=asset('se_sword_swing'); if(se) SFX.play(se, sfxGain('se_sword_swing')*.6);
  setTimeout(()=>box.remove(), end+900);
}
/* 刀光：沿刀尖掃過的弧（二次曲線）畫一道銀色月牙，起刀尖細、收尾粗；先沿刀路掃出來再淡掉。位置大小跟著立繪走（canvasBoxInTop）。 */
function guardArc(q, j){
  const host=$('fxTop'), r=canvasBoxInTop($('enemyImg'), { canvas:j.canvas, box:[-500,-500,2000,2000] }); if(!host || !r) return;
  const d=document.createElement('div'); d.className='fx-guardarc'; d.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  d.innerHTML=guardArcSvg(q, 'ga'+guardN);
  host.appendChild(d);
  d.querySelector('mask path').animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:ARC_SWEEP,easing:'ease-out',fill:'forwards'});
  d.animate([{opacity:1},{opacity:1,offset:.35},{opacity:0}],{duration:ARC_LIFE,easing:'ease-out',fill:'forwards'});
  setTimeout(()=>d.remove(), ARC_LIFE+20);
}
/* 格擋正在播嗎（ver -2810，Ray：「格擋動畫要播完期間不觸發其他動畫且攻擊有效」）——combat 讀它讓這段期間每一發都有效。 */
export function parryPlaying(){ return dodgePlaying==='parry'; }
/* kind：'dodge'（三種閃避擇一，不重複上一個）／'parry'（格擋）。回傳有沒有演。 */
export function enemyEvade(kind){
  const S=dodgeSpec(); if(!S || state.over) return false;
  if(dodgePlaying==='parry') return false;                       // 格擋播完之前不觸發任何其他動畫（ver -2810）
  if(kind==='dodge' && dodgeHold && dodgeHold.i>dodgeHold.b){ dodgeCur='guard'; dodgePend=null; return startEvade(S, kind); }   // 擋完在探頭／收槍時又被打：直接閃
  if(dodgeBusy){ dodgePend=kind; return false; }                 // 閃出／歸位途中：記一筆，播完立刻接
  if(clipT) return false;                                        // 攻擊／延時片正在播：不搶
  dodgeCur=null; dodgePend=null;
  return startEvade(S, kind);
}
/* 飛刀（ver -2820，Ray：「飛刀用共鬥的那個效果」）：同索菈娜共鬥的那把（`vfx_dagger`＋`.dagger-fly`，screen 混合），
   從這一格的手朝鏡頭擲出 n 把 —— 由小變大、扇形散開，命中點閃一圈 `.dagger-hit`（同共鬥）。座標一律換成視窗座標（.dagger-fly 是 fixed）。 */
function spawnKnives(o, n){
  const top=$('top'); if(!top) return; const tr=top.getBoundingClientRect();
  const x0=tr.left+(o ? o.x : tr.width*0.7), y0=tr.top+(o ? o.y : tr.height*0.2);
  try{ SFX.play(asset('se_soranacounter'), sfxGain('se_soranacounter')); }catch(_){}   // 音效同共鬥那版（ver -2825，Ray）：擲出一聲、每把命中各一聲
  for(let k=0;k<n;k++){
    const spread=k-(n-1)/2, x1=tr.left+tr.width*(0.5+spread*0.34), y1=y0+tr.height*(0.03+Math.abs(spread)*0.02);   // 平飛（ver -2823，Ray：「角度還是太低 要平飛」）：落點與出手同高   // 朝 viewer 飛來（ver -2822，Ray：「刀要往viewer飛來 不是往地上掉」）：落點在畫面中段、由小變大
    const rot=Math.atan2(y1-y0, x1-x0)*180/Math.PI-90, wob=Math.random()*16-8;
    const el=document.createElement('img'); el.src=asset('vfx_dagger'); el.className='dagger-fly'; el.alt='';
    document.body.appendChild(el);
    const dur=KNIFE_MS, delay=k*35, s0=(0.3+Math.random()*0.1).toFixed(2), scl=(2.2+Math.random()*0.6).toFixed(2);   // 直線等速一閃；起手小、到眼前放大＝朝鏡頭飛來
    try{ el.animate([
      { transform:'translate('+x0+'px,'+y0+'px) rotate('+(rot+wob)+'deg) scale('+s0+')', opacity:0.85 },
      { transform:'translate('+x1+'px,'+y1+'px) rotate('+(rot+wob*0.25)+'deg) scale('+scl+')', opacity:1 },
    ], { duration:dur, delay, easing:'linear', fill:'both' }); }catch(_){}
    setTimeout(()=>{ if(el.parentNode) el.remove();
      try{ SFX.play(asset('se_soranacounterhit'), sfxGain('se_soranacounterhit')); }catch(_){}
      const hit=document.createElement('div'); hit.className='dagger-hit'; hit.style.left=x1+'px'; hit.style.top=y1+'px';
      document.body.appendChild(hit); setTimeout(()=>{ if(hit.parentNode) hit.remove(); }, 320); }, dur+delay);
  }
}
/* 裹屍布蓋數字盤＝「纏布」（ver -2917；-2922 Ray：「m 會附加纏布效果」→ 點錯（ENEMY_MISS）的 fx `shroudCover`）：
   從 `o` 射出一條布、由小變大飛到數字盤上，落成一條隨機角度的布蓋住幾個數字。
   布掛在 #grid 裡：換盤（buildGrid 的 innerHTML=''）自然清掉；pointer-events:none ＝ 只遮視線、點擊照樣穿過去。 */
export function coverBoardShroud(o){
  /* -2923 Ray：「遮布要頭尾貫穿數字盤 要有綁的緊繃感」→ 布條一律貫穿整盤（兩端超出盤緣、裁在盤內，看起來是綁在盤上），
     落下時先被拉長、回彈繃緊（緊繃感）。素材＝GPT 九宮格的 9 條繃緊布（vfx_bind_00～08，隨機挑一條，整條拉長貼）。 */
  const top=$('top'), grid=$('grid'); if(!top || !grid) return;
  const tr=top.getBoundingClientRect(), gr=grid.getBoundingClientRect(); if(!gr.width) return;
  const x0=tr.left+(o ? o.x : tr.width*0.5), y0=tr.top+(o ? o.y : tr.height*0.45);
  const ang=(Math.random()<0.5?-1:1)*(8+Math.random()*37), cx=gr.width*(0.3+Math.random()*0.4), cy=gr.height*(0.3+Math.random()*0.4);
  const L=Math.hypot(gr.width,gr.height)*1.3, H=gr.height*0.24, key='vfx_bind_'+String(Math.floor(Math.random()*BIND_N)).padStart(2,'0');
  const src=asset(key) || asset('vfx_shroud_strip'), bg=`url("${src}") no-repeat 0 0/100% 100%`;   // 整條拉長貼滿（兩端毛邊落在盤外、被裁掉）
  const fly=document.createElement('div'); fly.className='shroud-fly';
  fly.style.cssText=`position:fixed;left:0;top:0;width:${L*0.5}px;height:${H}px;background:${bg};pointer-events:none;z-index:60;`;
  document.body.appendChild(fly);
  const gx=gr.left+cx, gy=gr.top+cy, T=(x,y,r,s)=>`translate(${x-L*0.25}px,${y-H/2}px) rotate(${r}deg) scale(${s})`;
  try{ fly.animate([{transform:T(x0,y0,ang*0.3,0.2)},{transform:T(gx,gy,ang,1.2)}],{duration:200, easing:'ease-in', fill:'both'}); }catch(_){}
  setTimeout(()=>{ fly.remove(); if(!grid.isConnected) return;
    let wrap=grid.querySelector('.shroud-wrap');
    if(!wrap){ wrap=document.createElement('div'); wrap.className='shroud-wrap'; wrap.style.cssText='position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:5;'; grid.appendChild(wrap); }
    const b=document.createElement('div'); b.className='shroud-strip';
    b.style.cssText=`position:absolute;left:${cx-L/2}px;top:${cy-H/2}px;width:${L}px;height:${H}px;background:${bg};transform:rotate(${ang}deg);`;
    wrap.appendChild(b);
    const R=s=>`rotate(${ang}deg) scale(${s})`;
    try{ b.animate([{transform:R('1.12,0.82')},{transform:R('0.97,1.06'),offset:0.45},{transform:R('1.01,0.98'),offset:0.75},{transform:R('1,1')}],{duration:260, easing:'ease-out'}); }catch(_){}
  }, 200);
}
/* ══ 噴絲（12-13 骨蕨懸刺者）══
   Ray：「朝viewer扇型放射噴出 纏住數字盤 邏輯同裹屍布」→ 改（同日）：「噴絲的點錯了 是伸出來的尾器噴出」
   「絲要粗一點像雷射一樣不斷噴出」「數字盤效果…裹屍布」（＝守墓者的綑盤 shroudBind：綁滿、吃點擊、點 10 下才散）。
   `silkShot`：從尾器尖端（`o`）朝鏡頭扇形放射幾道粗絲束，**像雷射一樣持續噴**（同袖口射布的連續布流：一瞬間伸到畫面外、
   絲面不停往鏡頭流、噴完由粗收細消失）。只畫在遊戲畫面（#app）裡。纏盤走 `bindBoardShroud({silk:true})`。全程式畫，沒有素材。 */
const SVGNS='http://www.w3.org/2000/svg';
function silkShot(o, f){
  const top=$('top'); if(!top) return; const tr=top.getBoundingClientRect();
  const app=$('app'), ar=(app && app.getBoundingClientRect().width) ? app.getBoundingClientRect() : { left:0, top:0, width:innerWidth, height:innerHeight }, W=ar.width, H=ar.height;   // 只畫在遊戲畫面裡（寬螢幕兩側的黑邊不准有絲）
  const x0=tr.left-ar.left+(o ? o.x : tr.width*0.5), y0=tr.top-ar.top+(o ? o.y : tr.height*0.6);
  const svg=document.createElementNS(SVGNS,'svg'); svg.setAttribute('width',W); svg.setAttribute('height',H);
  svg.style.cssText=`position:fixed;left:${ar.left}px;top:${ar.top}px;width:${W}px;height:${H}px;pointer-events:none;z-index:60;overflow:hidden;`;
  const N=(f && f.n)||7, R=Math.hypot(W,H)*1.15, D=(f && f.ms)||900, wMax=W*0.11;   // 遠端半寬（Ray：「絲要粗一點」）
  const el=(tag,at)=>{ const e=document.createElementNS(SVGNS,tag); for(const k in at) e.setAttribute(k,at[k]); return e; };
  const defs=el('defs',{}); svg.appendChild(defs);
  for(let i=0;i<N;i++){
    const a=Math.PI/2+((i+0.5)/N-0.5)*2.4+(Math.random()-0.5)*0.1, c=Math.cos(a), s=Math.sin(a), nx=-s, ny=c;
    const w=wMax*(0.75+Math.random()*0.5), x1=x0+c*R, y1=y0+s*R;
    const g=el('g',{}); g.style.transformOrigin=`${x0}px ${y0}px`; svg.appendChild(g);
    const gid='silkg'+i+'_'+Math.random().toString(36).slice(2,7);   // 絲束橫截面：中間亮、兩側半透明（一束粗絲，不是一條硬邊光柱）
    const lg=el('linearGradient',{id:gid, gradientUnits:'userSpaceOnUse', x1:x1-nx*w, y1:y1-ny*w, x2:x1+nx*w, y2:y1+ny*w});
    [[0,0.15],[0.3,0.75],[0.5,0.95],[0.7,0.75],[1,0.15]].forEach(([o2,op])=>lg.appendChild(el('stop',{offset:o2, 'stop-color':'#f4f2ea', 'stop-opacity':op}))); defs.appendChild(lg);
    g.appendChild(el('path',{d:`M${x0-nx*1.5},${y0-ny*1.5} L${x1-nx*w},${y1-ny*w} L${x1+nx*w},${y1+ny*w} L${x0+nx*1.5},${y0+ny*1.5} Z`, fill:`url(#${gid})`}));
    for(let k=-1;k<=1;k++){   // 絲面往鏡頭流：三股亮絲的虛線一直往外跑（＝噴不完）
      const ln=el('line',{x1:x0, y1:y0, x2:x1+nx*w*0.45*k, y2:y1+ny*w*0.45*k, stroke:'#ffffff', 'stroke-width':1.2+Math.abs(k)*0.6, 'stroke-opacity':0.85, 'stroke-dasharray':`${60+k*15} ${35}`, 'stroke-linecap':'round'});
      g.appendChild(ln);
      try{ ln.animate([{strokeDashoffset:'0'},{strokeDashoffset:String(-(95+k*15)*3)}],{duration:260,iterations:Infinity}); }catch(_){}
    }
    const d=i*25+Math.random()*30, T=D-d;   // 伸出（一瞬間）→ 撐著噴 → 由粗收細消失
    try{ g.animate([{transform:'scale(0,0.4)'},{transform:'scale(1,1)',offset:0.12},{transform:'scale(1,1)',offset:0.8},{transform:'scale(1,0)',opacity:0.6}],{duration:T,delay:d,easing:'linear',fill:'both'}); }catch(_){}
  }
  document.body.appendChild(svg); setTimeout(()=>svg.remove(), D+60);
}
/* 一條蛛絲束的底（綑盤的絲皮）：縱向是幾十股細絲（亮暗交錯的細條紋），上下兩緣羽化成半透明 —— 看起來是一束黏稠的白絲，不是一塊布 */
function silkStripBg(){
  /* 沿著絲束長邊跑的纖維：幾股亮的粗絲（帶一條高光）＋之間半透明的細絲，股與股之間有暗縫 —— 一束黏稠的絲，不是一塊布 */
  const st=[], y=[0]; let k=0;
  while(y[y.length-1]<100){ const w=3+Math.random()*9, bright=Math.random()<0.55;
    const a0=y[y.length-1], a1=a0+w;
    st.push(`rgba(${bright?'252,251,246':'226,223,210'},${bright?(0.82+Math.random()*0.15).toFixed(2):(0.35+Math.random()*0.25).toFixed(2)}) ${a0.toFixed(1)}% ${a1.toFixed(1)}%`);
    if(Math.random()<0.5){ const g=1+Math.random()*3; st.push(`rgba(160,156,142,.18) ${a1.toFixed(1)}% ${(a1+g).toFixed(1)}%`); y.push(a1+g); } else y.push(a1);
    if(++k>40) break; }
  const shine='linear-gradient(0deg, rgba(255,255,255,0) 30%, rgba(255,255,255,.55) 46%, rgba(255,255,255,0) 58%)';
  return `${shine}, linear-gradient(0deg, ${st.join(', ')})`;
}
const BIND_N=9;
/* ══ 寄生種子的流程（12-15 A.L.；畫面在 modules/seedbloom.js）══ 命中 → 每點掉一格長一些 → 清盤全開（擋攻擊圈）→ 換上新盤就枯掉（12-30 起不綁數字盤） */
function seedHit(){ if(seed.blooming()) return;
  if(state.over || state.saintMode || state.niMode || state.enemyHp<=0) return;
  const top=$('top'); if(top) bindFeatherGuard(top); seedAcc=0; seedSe(5,5); seed.infect((state.cells||[]).filter(c=>!c.classList.contains('done')).length); }
/* 蔓生傷害（12-15 A.L.「蔓生基本一格給玩家2hp傷害 9格跟16格按比例給傷」「A命中的狀況下adm都會一次跳兩格蔓生且帶額外傷害」）：
   九宮格一格 2 HP，其他大小照 9÷格數 折 ⇒ 長滿一盤都是 18。小數累積，湊滿 1 才扣。 */
let seedAcc=0;
const seedStep=()=>2*9/Math.max(1,state.N||9);
function seedWhole(v){ seedAcc+=v; const n=Math.floor(seedAcc+1e-6); seedAcc-=n; return n; }
function seedSe(a,b){ const k='se_vinegrow_'+(a+((Math.random()*(b-a+1))|0)); try{ SFX.play(asset(k), sfxGain(k)); }catch(_){} }
/* 回傳這一格要扣玩家多少（combat 去扣，留 1 HP：點對數字不該把自己點死） */
export function seedTap(){ if(!seed.tap()) return 0; seedSe(1,4); return seedWhole(seedStep()); }
/* 寄生中又被 A／D／M 打中：跳兩格，回傳要加在這一擊上的傷害 */
export function seedSurge(){ if(!seed.surge(state.N||9)) return 0; seedSe(5,5); return seedWhole(2*seedStep()); }
export function seedCleared(){ if(state.enemyHp<=0) seedWither(); else if(seed.cleared()) seedSe(5,5); }
function seedWither(){ if(!seed.active()) return; try{ SFX.play(asset('se_vinewither'), sfxGain('se_vinewither')); }catch(_){} seed.wither(); seedWaitGone(); }
/* ══ D／M（12-15 A.L.）══
   蔓生期間（花還沒枯）：「蔓生期間如果D值滿了 在花枯掉瞬間龍就會突襲」「若發生ＤＭ會在龍襲總結傷害一次給予 無失誤則單純花枯回i」
     ⇒ 不當場演、不扣血，藤照樣跳兩格，傷害（含跳格的額外傷害）記在 seedOwe；花枯掉、整個撤出畫面之後龍突襲，打到一次扣完。
   平時：D＝突襲；M＝仰天吼 → 天外射下種子 → 地上長一株帶圈的花（modules/seedflower.js），沒點掉就噴花粉。
   回傳 true＝這一下由這裡接手（combat.enemyAttack 不再往下走）。 */
let seedOwe=0;
export function seedIntercept(kind, dmg, land){
  const en=curCard()||{}; if(!en.seedDM || state.saintMode || state.niMode || state.coopMode || state.over) return false;
  if(seed.holding() || (seedOwe>0 && seed.active())){ const v=dmg+seedSurge();   // 枯藤還沒撤完、結算還在等：一併記帳
    seedOwe+=v; seedLand=land; if(api.floatDmg) api.floatDmg('+'+v,'14%','80%',false,'vinedmg'); return true; }
  if(kind==='delay'){ if(api.clearThreat) api.clearThreat(); return playActionClip('delay', null, { onHit:()=>land(dmg) })>0; }
  if(missPending()) return true;   // 正在對天吼：同一次只下一場雨
  seedRainHit=()=>land(dmg,'wrong'); return playActionClip('miss')>0; }
let seedLand=null, seedRainHit=null;
/* 12-15 A.L.：「蔓生散去以後的結算突襲要等花撤掉才出」⇒ 枯藤整個縮回畫面外才撲；途中又被寄生就留到下一次枯掉再算 */
let seedGoneT=0;
function seedWaitGone(){ clearTimeout(seedGoneT); if(seed.holding()) return; if(seed.active()){ seedGoneT=setTimeout(seedWaitGone,40); return; } seedSettle(); }
function seedSettle(){ const d=seedOwe, f=seedLand; seedOwe=0; seedLand=null; if(!(d>0) || !f || state.over || state.enemyHp<=0 || state.saintMode || state.niMode) return;
  if(api.clearThreat) api.clearThreat(); if(!(playActionClip('delay', null, { onHit:()=>f(d) })>0)) f(d); }
/* 無數子彈掠過的聲音（12-15 A.L.「龍吼＋無數子彈掠音」「花射下也要子彈音效」）：n 聲撒在 from～from+ms 之間 */
function flyBy(n, from, ms){ const WH=(curCard()||{}).rainSe||[]; for(let i=0;i<n && WH.length;i++){ const k=WH[(Math.random()*WH.length)|0]; setTimeout(()=>{ if(state.over) return; try{ SFX.playRate(asset(k), sfxGain(k)*0.6, 0.75+Math.random()*0.65); }catch(_){} }, from+i/n*ms+Math.random()*30); } }
/* M：背上往天上噴一大片種子 → 像下雨一樣落下 → 其中一顆長成花；地上已經兩株就只有雨的傷害（12-15 A.L.） */
function seedRain(f){ const key=state.currentEnemyKey, T=flower.rain({}); if(!T) return; const ok=()=>!state.over && state.enemyHp>0 && state.currentEnemyKey===key, hit=seedRainHit; seedRainHit=null;
  flyBy(18,0,T.up+120); flyBy(44,T.rain,T.end-T.rain);
  setTimeout(()=>{ if(ok() && !flower.full() && !state.saintMode && !state.niMode) flowerPlant(); }, T.plant);
  setTimeout(()=>{ if(ok() && hit) hit(); }, T.hit); }
function flowerPlant(){ const en=curCard()||{}, SE=en.flowerSe||{}, key=state.currentEnemyKey; if(state.over || state.enemyHp<=0) return;
  flower.plant({ ringMs:en.flowerRing, alive:()=>!state.over && state.enemyHp>0 && state.currentEnemyKey===key && !state.saintMode && !state.niMode,
    paused:()=>!!(state.threats && state.threats.length && !state.threatTick) || !!state.cutinPlaying,
    /* 12-15 A.L.：「小花要被反擊才會枯掉 黃圈要打三次 橘圈兩次 紅圈一次」——要真的開火才算；回傳這一下打掉幾成 */
    onTap:(el,k)=>{ const r=api.extRing && api.extRing(el,k,true); return r && r.fired ? { block:1/3, perfect:1/2, counter:1 }[r.grade]||0 : 0; }, band:k=>api.extBand ? api.extBand(k) : 0,
    onHit:()=>{ if(api.larvaHit && !state.over && state.enemyHp>0) api.larvaHit(en.attack||10); },
    se:k=>{ const n=SE[k]; if(n) try{ SFX.play(asset(n), sfxGain(n)); }catch(_){} } }); }
/* 清盤花全開 → 換上新盤那一刻就枯（12-30 A.L.「籐纏數字盤拿掉 太雜還掉fps」：以前新盤會被藤綁住、點 10 下才散） */
export function seedBoardBuilt(){ if(!seed.active() || (seed.blooming() && (state.saintMode || state.niMode))) return; seedWither(); }
/* ══ 綑盤（12-07 守墓者墓穴突襲型 D，Ray：「擊中特效跟裹屍寡婦一樣 但是是好幾條把數字盤全覆蓋 要點10下才散開
   子彈打在布上要有相應特效」）══ D 片 fx `shroudBind`：先由袖口那套射布（shroudShot），打到那一格好幾條繃緊布交叉綁滿整個數字盤 ——
   布在格子之上、**吃掉點擊**（點不到數字），每點一下＝一槍打在布上（槍聲、彈孔、布屑噴出、布被打得一震），打滿 `taps`（預設 10）下布才散開。
   布掛在 #grid 裡：換盤（buildGrid 清空）自然清掉。 */
let bindSeTurn=0;
export function bindBoardShroud(fx){
  const grid=$('grid'); if(!grid) return; const gr=grid.getBoundingClientRect(); if(!gr.width) return;
  const need=(fx && fx.taps) || 10;
  const SILK=!!(fx && fx.silk);   // 12-13 骨蕨懸刺者：同一套綑盤，換成蛛絲（Ray：「數字盤效果…裹屍布」）
  let wrap=grid.querySelector('.shroud-bind');
  if(fx && fx.se){ const list=Array.isArray(fx.se) ? fx.se : [fx.se], k=list[(bindSeTurn++)%list.length]; try{ SFX.play(asset(k), sfxGain(k)); }catch(_){} }   // 綁布勒緊音（12-07 Ray「音效也沒有綁的感覺」），名單輪著用
  if(wrap){ wrap.dataset.left=String(need); return; }   // 已經綁著：再中一次＝重新算 10 下
  wrap=document.createElement('div'); wrap.className='shroud-bind'; wrap.dataset.left=String(need);
  if(SILK) wrap.dataset.skin='silk';
  wrap.style.cssText='position:absolute;inset:0;overflow:hidden;z-index:7;pointer-events:auto;touch-action:none;';
  grid.appendChild(wrap);
  const W=gr.width, H=gr.height, a0=(Math.random()<0.5?-1:1)*(18+Math.random()*14), strips=[], binds=[];
  (SILK ? [a0, -a0*0.85, (Math.random()-0.5)*8] : [a0, -a0*0.85]).forEach((ang,set)=>{   // 絲：三組（兩組交叉＋一組橫向）密綑整盤（12-14 Ray：「絲鎖數盤密一點 整個遮住」）   // 兩組交叉，每組 5 條平行布，間距算到蓋滿整盤
    const r=Math.abs(ang)*Math.PI/180, D=W*Math.sin(r)+H*Math.cos(r), n=SILK?12:4, gap=D/n, T=gap*(SILK?2.6:1.8), L=Math.hypot(W,H)*1.3;   // 絲皮：一束束分開的絲（束間留縫、兩組交叉成網），不是蓋滿的布
    for(let i=0;i<n;i++){
      const off=(i+0.5-n/2)*gap, nx=-Math.sin(ang*Math.PI/180), ny=Math.cos(ang*Math.PI/180);
      const cx=W/2+nx*off+(Math.random()-0.5)*gap*0.15, cy=H/2+ny*off+(Math.random()-0.5)*gap*0.15, a=ang+(Math.random()-0.5)*6;
      const key='vfx_bind_'+String(Math.floor(Math.random()*BIND_N)).padStart(2,'0'), src=asset(key) || asset('vfx_shroud_strip');
      const b=document.createElement('div'); b.className='shroud-strip';
      const sk=SILK && asset('vfx_silk_'+String(Math.floor(Math.random()*9)).padStart(2,'0'));
      const BG=SILK ? (sk ? `url("${sk}") no-repeat 0 0/100% 100%` : silkStripBg()) : `url("${src}") no-repeat 0 0/100% 100%`;   // 絲皮：Gemini 出的蛛絲束元件（Ray：「gem出元件組上去」）   // 絲皮（12-13 骨蕨懸刺者）：程式畫的蛛絲束，不用布圖
      b.style.cssText=`position:absolute;left:${cx-L/2}px;top:${cy-T/2}px;width:${L}px;height:${T}px;background:${BG};transform:rotate(${a}deg);`;   /* 12-08 Ray「布的負載有點高」：拿掉 drop-shadow —— 斜放的長條每一格動畫都要重算整條的濾鏡 */
      wrap.appendChild(b); strips.push(b);
      /* 12-07 Ray「布只有飄的感覺 沒有綁起來的感覺」：① 從上方（敵人那一側）甩下來壓到盤上 ② 壓上去那一刻被勒緊——
         布變細、拉直（scaleY 收、scaleX 撐），再回到原寬；大小終點＝原本那一條（不再有尺寸對不上的跳）。 */
      const d=SILK ? set*60+i*14 : set*70+i*28, R=(x,y,sx,sy)=>`translate(${x}px,${y}px) rotate(${a}deg) scale(${sx},${sy})`;
      try{ b.animate([{transform:R(0,-H*0.9,1,1.15),opacity:0},
                      {transform:R(0,0,1,1.15),opacity:1,offset:0.45},
                      {transform:R(0,0,1.04,0.72),offset:0.7},
                      {transform:R(0,0,1,1)}],
                     {duration:300, delay:d, easing:'cubic-bezier(.5,0,.3,1)', fill:'backwards'}); }catch(_){}
      binds.push(d+300);
    }
  });
  /* 全部綁上那一刻：整個數字盤被勒得往內一縮、震一下（格子跟著被壓） */
  const tAll=Math.max(...binds);
  setTimeout(()=>{ if(!wrap.isConnected) return;
    try{ grid.animate([{transform:'scale(1)'},{transform:'scale(.95,.93)',offset:0.35},{transform:'scale(1.01)',offset:0.7},{transform:'scale(1)'}],{duration:260,easing:'ease-out',composite:'add'}); }catch(_){}
    for(const b of strips){ try{ b.animate([{scale:'1 1'},{scale:'1.02 .85'},{scale:'1 1'}],{duration:220,easing:'ease-out'}); }catch(_){} }
  }, tAll-40);
  const shoot=e=>{ e.preventDefault(); e.stopPropagation();
    const left=(+wrap.dataset.left||0)-1; wrap.dataset.left=String(left);
    const wr=wrap.getBoundingClientRect(), x=e.clientX-wr.left, y=e.clientY-wr.top;
    try{ SFX.gunshot(); }catch(_){}
    shotOnCloth(wrap, x, y, strips);
    if(left<=0){ wrap.style.pointerEvents='none'; tearBind(wrap, strips); if(fx && fx.onDone) fx.onDone(); }
  };
  wrap.addEventListener('pointerdown', shoot);
  for(const t of ['click','touchstart','mousedown']) wrap.addEventListener(t, e=>{ e.stopPropagation(); if(e.cancelable) e.preventDefault(); }, { passive:false });
}
/* 一槍打在布上：彈孔（留著）＋布屑往外噴＋整片布一震 */
function shotOnCloth(wrap, x, y, strips){
  const hole=document.createElement('div'); hole.className='bind-hole'; const sz=14+Math.random()*8;
  hole.style.cssText=`position:absolute;left:${x-sz/2}px;top:${y-sz/2}px;width:${sz}px;height:${sz}px;border-radius:46% 54% 50% 50%;pointer-events:none;z-index:2;`
    +`background:radial-gradient(circle,#0d0907 0 34%,#3a2a1c 46%,rgba(120,96,70,.85) 58%,rgba(216,203,176,0) 72%);transform:rotate(${Math.random()*360}deg);`;
  wrap.appendChild(hole);
  try{ hole.animate([{transform:'scale(.2)'},{transform:'scale(1.15)',offset:.5},{transform:'scale(1)'}],{duration:120}); }catch(_){}
  const fl=document.createElement('div'); fl.style.cssText=`position:absolute;left:${x-24}px;top:${y-24}px;width:48px;height:48px;border-radius:50%;pointer-events:none;z-index:3;background:radial-gradient(circle,rgba(255,240,200,.95),rgba(255,200,120,.4) 40%,rgba(255,200,120,0) 70%);`;
  wrap.appendChild(fl); try{ fl.animate([{opacity:1,transform:'scale(.4)'},{opacity:0,transform:'scale(1.3)'}],{duration:110,fill:'forwards'}).onfinish=()=>fl.remove(); }catch(_){ fl.remove(); }
  for(let k=0;k<5;k++){   // 布屑：細長的亞麻色碎片（12-08 減負載 9→5），邊轉邊往外噴、往下掉
    const p=document.createElement('div'), w=2+Math.random()*3, h=6+Math.random()*12, a=Math.random()*Math.PI*2, d=26+Math.random()*46;
    p.style.cssText=`position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${wrap.dataset.skin==='silk' ? (Math.random()<0.7?'#f6f4ec':'#cfccc0') : (Math.random()<0.7?'#d8cbb0':'#9c8768')};pointer-events:none;z-index:3;border-radius:1px;`;
    wrap.appendChild(p);
    try{ p.animate([{transform:`translate(-50%,-50%) rotate(0deg)`,opacity:1},{transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d+30}px) rotate(${(Math.random()-0.5)*540}deg)`,opacity:0}],{duration:360+Math.random()*220,easing:'cubic-bezier(.2,.7,.4,1)',fill:'forwards'}).onfinish=()=>p.remove(); }catch(_){ p.remove(); }
  }
  try{ wrap.animate([{translate:'0 0'},{translate:`${(Math.random()-0.5)*5}px ${(Math.random()-0.5)*5}px`},{translate:'0 0'}],{duration:120}); }catch(_){}   // 12-08 減負載：整片一起震，不再逐條各跑一支動畫
}
/* 第 10 槍：布被風掀起、一條條飄開（12-07 Ray「布散開的效果不好」「要飄開」）：CSS 3D（perspective＋rotateX 翻飛）——
   只動 transform／opacity，交給 GPU 合成，十條布跟原本的 2D 動畫一樣便宜（真 3D 布料模擬要多一張 WebGL 畫布＋每幀算頂點，反而貴）。
   每條往它離盤心那一側（垂直布的方向）飄出去、略往上揚、邊飄邊翻、淡出（0.28～0.37 秒）；依序 14ms 一條，像一陣風從一邊掃過。 */
function tearBind(wrap, strips){
  wrap.style.perspective='600px';
  wrap.querySelectorAll('.bind-hole').forEach(h=>{ try{ h.animate([{opacity:1},{opacity:0}],{duration:200,fill:'forwards'}); }catch(_){} });
  const wr=wrap.getBoundingClientRect(), W=wr.width, H=wr.height;
  let last=0;
  strips.forEach((b,i)=>{
    const m=/rotate\((-?[\d.]+)deg\)/.exec(b.style.transform), deg=m ? +m[1] : 0, a=deg*Math.PI/180;
    const r=b.getBoundingClientRect(), ox=r.left+r.width/2-wr.left-W/2, oy=r.top+r.height/2-wr.top-H/2;
    const side=(-ox*Math.sin(a)+oy*Math.cos(a))>=0 ? 1 : -1;   // 布離盤心在法線哪一側，就往那一側飄
    const dy=side*H*(0.55+Math.random()*0.35), dx=(Math.random()-0.5)*W*0.4, z=60+Math.random()*120, lift=-H*0.12;
    const fx=(Math.random()<0.5?-1:1), D=280+Math.random()*90, delay=i*14;   // 12-07 Ray「布飄開不要飄太慢」「布應該是撤太慢所以效果不好」
    const T=(k,x,y,zz,rx,rz)=>`rotate(${deg}deg) translate3d(${(x*k).toFixed(0)}px,${(y*k).toFixed(0)}px,${(zz*k).toFixed(0)}px) rotateX(${rx}deg) rotateZ(${rz}deg)`;
    try{ b.animate([{transform:T(0,dx,dy,z,0,0),opacity:1},
                    {transform:T(0.25,dx,dy+lift,z,fx*35,fx*3),opacity:1,offset:0.2},
                    {transform:T(0.55,dx,dy+lift,z,-fx*20,fx*7),opacity:0.85,offset:0.5},
                    {transform:T(0.8,dx,dy+lift*0.5,z,fx*55,fx*11),opacity:0.45,offset:0.78},
                    {transform:T(1,dx,dy,z,fx*30,fx*14),opacity:0}],
                   {duration:D,delay,easing:'cubic-bezier(.25,.6,.4,1)',fill:'forwards'}); }catch(_){}
    last=Math.max(last, delay+D);
  });
  for(let k=0;k<2;k++) shredBurst(wrap, W*(0.3+Math.random()*0.4), H*(0.3+Math.random()*0.4));
  setTimeout(()=>wrap.remove(), last+80);
}
function shredBurst(wrap, x, y){
  for(let k=0;k<5;k++){ const p=document.createElement('div'), w=2+Math.random()*3, h=8+Math.random()*14, a=Math.random()*Math.PI*2, d=30+Math.random()*60;
    p.style.cssText=`position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${wrap.dataset.skin==='silk' ? (Math.random()<0.7?'#f6f4ec':'#cfccc0') : (Math.random()<0.7?'#d8cbb0':'#9c8768')};pointer-events:none;z-index:3;border-radius:1px;`;
    wrap.appendChild(p);
    try{ p.animate([{transform:'translate(-50%,-50%) rotate(0deg)',opacity:1},{transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d+50}px) rotate(${(Math.random()-0.5)*540}deg)`,opacity:0}],{duration:420+Math.random()*200,easing:'cubic-bezier(.2,.7,.4,1)',fill:'forwards'}).onfinish=()=>p.remove(); }catch(_){ p.remove(); } }
}

/* 袖口射布（ver -2919，Ray 裹屍寡婦：「攻擊效果是從袖子射出兩束布」）。
   -2921 Ray：「不要像子彈射出 要像雷射射不完的樣子」→ 一道從袖口接出去的**連續布流**：袖口那端一直接著，
   一瞬間伸到畫面外（近鏡頭那端較寬＝透視），布面不停往鏡頭流（背景捲動），射完由粗收細消失 —— 尾端從頭到尾都在畫面外。 */
const SHROUD_BEAM_MS=360, FEATHER='linear-gradient(90deg,transparent 0,#000 9%,#000 88%,transparent 100%)';   // -2922 Ray：「速度快一點」
function spawnShroudShot(pts){
  const top=$('top'); if(!top) return; const tr=top.getBoundingClientRect(), vh=innerHeight, cxTop=tr.left+tr.width/2, src=asset('vfx_shroud_strip');
  (pts||[null]).forEach((o,k)=>{
    const x0=tr.left+(o ? o.x : tr.width*0.5), y0=tr.top+(o ? o.y : tr.height*0.45);
    const x1=x0+(x0-cxTop)*1.6+(x0<cxTop?-1:1)*tr.width*0.15, y1=vh*1.05;
    const L=Math.hypot(x1-x0,y1-y0)*1.35, H=tr.width*0.42, ang=Math.atan2(y1-y0,x1-x0)*180/Math.PI, tile=H*2172/433;
    const el=document.createElement('div'); el.className='shroud-shot';
    el.style.cssText=`position:fixed;left:0;top:0;width:${L}px;height:${H}px;transform-origin:0 50%;pointer-events:none;z-index:60;`
      +`background:url("${src}") repeat-x 0 50%/${tile}px ${H}px;clip-path:polygon(0 44%,100% 0,100% 100%,0 56%);`
      +`-webkit-mask-image:${FEATHER};mask-image:${FEATHER};`   /* -2922 Ray：「頭尾不要切平裁切線 做點羽化」 */
      +`transform:translate(${x0}px,${y0-H/2}px) rotate(${ang}deg) scale(0,1);`;
    document.body.appendChild(el);
    const T=(sx,sy)=>`translate(${x0}px,${y0-H/2}px) rotate(${ang}deg) scale(${sx},${sy})`, D=SHROUD_BEAM_MS, d=k*30;
    try{ el.animate([{transform:T(0,0.6)},{transform:T(1,1),offset:0.15},{transform:T(1,1),offset:0.82},{transform:T(1,0)}],
      {duration:D, delay:d, easing:'linear', fill:'both'});
      el.animate([{backgroundPositionX:'0px'},{backgroundPositionX:(tile*2.4)+'px'}], {duration:D, delay:d, easing:'linear', fill:'both'}); }catch(_){}
    setTimeout(()=>el.remove(), D+d+20);
  });
}
/* 蒼白唱詩者的詠唱（ver -2939，Ray：「音波攻擊 數字淡出後慢慢淡入」）：從嘴（`o`）放音波，盤面上的數字很快淡掉、再慢慢淡回來（只動數字，格子框照舊、點擊照舊）。
   `fx.ms`＝整段長（預設 3600）。 */
function choirChant(o, fx){
  spawnSoundwave(o, (fx && fx.n) || 4);
  const T=(fx && fx.ms) || 3600;
  document.querySelectorAll('#grid .cell > span').forEach(sp=>{
    try{ sp.animate([{opacity:1},{opacity:0,offset:.08},{opacity:0,offset:.25},{opacity:1}],{duration:T, easing:'ease-in'}); }catch(_){}
  });
}
/* 鐵處女的血濺（ver -2939，Ray：「程式血濺敵窗遮住攻擊圈 慢慢滑下 清盤解除」）：一片血濺蓋在敵窗（攻擊圈之上 z10），
   濺上去後整片慢慢往下滑、血滴拉長；**換盤（#grid 重建）才拿掉**。只擋視線，點擊照樣穿過。 */
function bloodVeil(){
  /* -2940 Ray：「血也太粗糙了 給 gpt 畫 16 格血跡」「流下來要有痕」→ 素材換 GPT 的血濺（vfx_bsplat_0～7）＋流痕（vfx_brun_0～7）：
     每團血濺在敵窗上慢慢往下滑，滑過的地方由流痕從上往下「長」出來（clip 跟著血團走），換盤才整片拿掉。 */
  const dots=$('redDots'), host=dots && dots.parentNode, grid=$('grid'); if(!host) return;
  const hr=host.getBoundingClientRect(); if(!hr.width) return;
  const wrap=document.createElement('div'); wrap.className='blood-veil';
  wrap.style.cssText='position:absolute;inset:0;z-index:10;pointer-events:none;overflow:hidden;opacity:.8;';   /* -2941 Ray：「血要有一點透明度」 */
  host.appendChild(wrap);
  const pick=n=>[...Array(8).keys()].sort(()=>Math.random()-0.5).slice(0,n);
  const sp=pick(5), rn=pick(5);
  sp.forEach((si,k)=>{
    const w=hr.width*(0.26+Math.random()*0.14), h=w*1.35, x=hr.width*(0.06+Math.random()*0.7), y0=hr.height*(0.04+Math.random()*0.35);
    const fall=hr.height*(0.22+Math.random()*0.3), T=11000+Math.random()*6000, d=k*60;
    const tw=w*0.32, trail=document.createElement('img'); trail.src=asset('vfx_brun_'+rn[k]); trail.alt='';
    trail.style.cssText=`position:absolute;left:${x+w*0.5-tw/2}px;top:${y0+h*0.45}px;width:${tw}px;height:${fall+h*0.2}px;clip-path:inset(0 0 100% 0);`;
    const s=document.createElement('img'); s.src=asset('vfx_bsplat_'+si); s.alt='';
    s.style.cssText=`position:absolute;left:${x}px;top:${y0}px;width:${w}px;height:${h}px;`;
    wrap.appendChild(trail); wrap.appendChild(s);
    try{ s.animate([{transform:'scale(.3)',opacity:0},{transform:'scale(1.08)',opacity:1,offset:.6},{transform:'scale(1)',opacity:1}],{duration:160,delay:d,easing:'ease-out',fill:'backwards'});
      s.style.transformOrigin='50% 100%';
      s.animate([{translate:'0 0',scale:'1 1'},{translate:`0 ${fall*0.5}px`,scale:'.86 1.3',offset:.5},{translate:`0 ${fall}px`,scale:'.68 1.65'}],{duration:T,delay:d+300,easing:'cubic-bezier(.3,0,.6,1)',fill:'forwards'});   /* -2941 Ray：「血往下流的時候要變型」→ 越往下越被拉長變窄 */
      trail.animate([{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0 0 0% 0)'}],{duration:T,delay:d+300,easing:'cubic-bezier(.3,0,.6,1)',fill:'forwards'}); }catch(_){}
  });
  if(grid){ const mo=new MutationObserver(()=>{ wrap.remove(); mo.disconnect(); }); mo.observe(grid,{childList:true}); }   // 換盤（buildGrid 清空重建）＝清盤解除
}
/* ══ 囊冠飛魘的幼體（12-13 Ray：「噴射出無數透明膜紅卵 然後飄入四到五隻幼體有遠有近 點了就爆炸並有血污損演出窗且對玩家造成傷害
   反擊圈有效 但不會對敵造成傷害 會觸發幼體自爆 要清盤幼體才會快速飄走」）══ 卡上 `larvae:{ at, n:[lo,hi], max, kinds, tapDmg, counterDmg, se }`。
   · A／D 打到後第 `at` 格（playActionClip 排）從嘴飛出 n 隻，有遠有近（遠的小、暗、在後面、漂得慢），一直漂
   · 點到 ⇒ 脹破（pop 第 4 格破開）＋血污敵窗＋玩家扣 tapDmg　· 反擊（defense）⇒ 挑一隻自爆（扣 counterDmg，0＝不扣）
   · 換盤（#grid 重建＝清盤）⇒ 剩下的快速飄走、血污一起清掉　· 層：#redDots 最底下（攻擊圈蓋在上面，點圈不會點到幼體） */
const LARVA_DIR=k=>`resources/enemy/anim/mon_uglake_larva${k}_`;
const larvaImgs={};   // { 'idle1':[Image...], 'pop1':[...] }
function larvaFrames(kind, k){ const key=kind+k; if(larvaImgs[key]) return larvaImgs[key];
  return (larvaImgs[key]=beatFrames(LARVA_DIR(k)+(kind==='idle' ? 'idle_v1_slim/' : 'pop_v1_slim/'), kind==='idle' ? 25 : 9)); }
function larvaPut(L, f){ if(f.src && L.img.src!==f.src){ L.img.src=f.src; padFit(L.img, f._rc, L.w, L.h); } }
let larvae=[], larvaRaf=0, larvaMo=null;
/* 一團血污：潑上去＋慢慢往下流（larvaSmear／boardSmear 共用）。12-18 效能：流痕原本是 clip-path 動畫（每一幀重畫），改成 transform 由上往下拉長；
   畫面上最多留 SMEAR_MAX 團，再潑就把最舊的淡掉移除（原本清盤前一直累加）。 */
const SMEAR_MAX=8;
function smearDrop(wrap, cx, cy, sw, fall, T, d, ki, kr){
  const sh=sw*1.35, old=wrap.querySelectorAll(':scope > .smear-drop');
  for(let i=0;i<=old.length-SMEAR_MAX;i++){ const o=old[i]; o.classList.remove('smear-drop'); try{ o.animate([{opacity:1},{opacity:0}],{duration:400,fill:'forwards'}).onfinish=()=>o.remove(); }catch(_){ o.remove(); } }
  const g=document.createElement('div'); g.className='smear-drop'; g.style.cssText='position:absolute;inset:0;';
  const sp=document.createElement('img'); sp.src=asset('vfx_bsplat_'+ki); sp.alt='';
  sp.style.cssText=`position:absolute;left:${cx-sw/2}px;top:${cy-sh/2}px;width:${sw}px;height:${sh}px;transform-origin:50% 100%;`;
  const tw=sw*0.32, tr=document.createElement('img'); tr.src=asset('vfx_brun_'+kr); tr.alt='';
  tr.style.cssText=`position:absolute;left:${cx-tw/2}px;top:${cy}px;width:${tw}px;height:${fall+sh*0.2}px;transform-origin:50% 0;transform:scaleY(0);`;
  g.appendChild(tr); g.appendChild(sp); wrap.appendChild(g);
  try{ sp.animate([{transform:'scale(.2)',opacity:0},{transform:'scale(1.1)',opacity:1,offset:.6},{transform:'scale(1)',opacity:1}],{duration:150,delay:d,easing:'ease-out',fill:'backwards'});
    sp.animate([{translate:'0 0',scale:'1 1'},{translate:`0 ${fall}px`,scale:'.7 1.6'}],{duration:T,delay:d+250,easing:'cubic-bezier(.3,0,.6,1)',fill:'forwards'});
    tr.animate([{transform:'scaleY(0)'},{transform:'scaleY(1)'}],{duration:T,delay:d+250,easing:'cubic-bezier(.3,0,.6,1)',fill:'forwards'}); }catch(_){}
}
function larvaSmear(x, y, w, area){   // area＝'board'：只潑在數字盤（12-13 Ray「血濺數字窗」）
  if(area==='board') return boardSmear(x);   // 12-13 Ray「噴血要全頻」：整個畫面（敵窗＋數字盤）潑上血、慢慢往下流；換盤才拿掉。只擋視線，點擊照樣穿過
  const app=$('app') || document.body, ar=app.getBoundingClientRect(); if(!ar.width) return;
  let wrap=app.querySelector(':scope > .larva-smear');
  if(!wrap){ wrap=document.createElement('div'); wrap.className='larva-smear'; wrap.style.cssText='position:absolute;inset:0;z-index:40;pointer-events:none;overflow:hidden;opacity:.85;'; app.appendChild(wrap); }
  const lr=$('redDots') && $('redDots').getBoundingClientRect(), ox=(lr ? lr.left-ar.left : 0)+x, oy=(lr ? lr.top-ar.top : 0)+y;
  const pick=[...Array(8).keys()].sort(()=>Math.random()-0.5);
  /* 第一團蓋在幼體爆開的地方（最大），其餘散在整個畫面 */
  for(let k=0;k<4;k++){
    const sw=ar.width*(k ? 0.4+Math.random()*0.3 : 0.75+Math.random()*0.2), sh=sw*1.35;
    const cx=k ? ar.width*(0.1+Math.random()*0.8) : ox, cy=k ? ar.height*(0.08+Math.random()*0.8) : oy;
    smearDrop(wrap, cx, cy, sw, ar.height*(0.12+Math.random()*0.2), 9000+Math.random()*6000, k*40, pick[k], pick[k+4]);
  }
}
/* 幼體的點擊判定（12-13 Ray「幼體hitbox精確一點」）：只算這一格圖不透明的地方（alpha>60），點到透明處＝沒點到 */
const larvaAlpha=new Map();
function larvaOpaqueAt(L, clientX, clientY){
  const im=L.img; if(!im.naturalWidth) return true;
  const r=groundShadow.pictureRect(im), s=Math.min(r.width/im.naturalWidth, r.height/im.naturalHeight);
  const dw=im.naturalWidth*s, dh=im.naturalHeight*s, px=(clientX-r.left-(r.width-dw)/2)/s, py=(clientY-r.top-(r.height-dh)/2)/s;
  if(px<0 || py<0 || px>=im.naturalWidth || py>=im.naturalHeight) return false;
  let a=larvaAlpha.get(im.src);
  if(!a){ try{ const c=document.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0);
      a={ w:c.width, d:x.getImageData(0,0,c.width,c.height).data }; larvaAlpha.set(im.src, a); }catch(_){ return true; } }
  /* 手指不是一個點：周圍 6px（畫面）內有不透明就算 */
  const R=Math.max(1, Math.round(6/s));
  for(let dy=-R; dy<=R; dy+=R) for(let dx=-R; dx<=R; dx+=R){ const xx=Math.round(px+dx), yy=Math.round(py+dy);
    if(xx<0||yy<0||xx>=a.w||yy>=a.d.length/4/a.w) continue; if(a.d[(yy*a.w+xx)*4+3]>60) return true; }
  return false;
}
function larvaWatchBoard(){}   // 12-13 Ray「怎麼沒有幼體攻擊了」「血跡要清盤才會清掉」：原本盯 #grid 子節點一變就當清盤（幼體逃走＋擦血）—— 但盤面重排不只清盤，幼體一出來就被趕走。改由 combat.clearBoard 呼叫 larvaeBoardClear
/* 清盤（combat.clearBoard 呼叫）：場上幼體逃走、數字盤上的血跡擦掉 —— 只有真正清盤才做 */
export function larvaeBoardClear(){ if(larvae.length) larvaeFlee(); const w=document.querySelector('.larva-smear'); if(w) w.remove(); }
function larvaTick(now){
  larvaRaf=0; const en=curCard();
  if(!larvae.length) return;
  if(state.over || !en || !en.larvae || state.enemyHp<=0){ larvaeClear(); return; }
  const layer=$('redDots'), W=layer ? layer.clientWidth : 360, H=layer ? layer.clientHeight : 360;
  for(const L of larvae){ if(L.dead) continue;
    const t=Math.max(0,now-L.t0)/1000, k=Math.max(0,Math.min(1,(now-L.t0)/L.inMs)), e=1-Math.pow(1-k,3);
    const tx=L.x*W+Math.sin(t*L.f1+L.p1)*W*0.035*(0.5+L.z)+Math.sin(t*0.23+L.p2)*W*0.05, ty=L.y*H+Math.sin(t*L.f2+L.p2)*H*0.03*(0.5+L.z);
    const cx0=Math.max(L.w/2, Math.min(W-L.w/2, tx)), cy0=Math.max(L.h/2, Math.min(H-L.h/2, ty));   // 整隻都在敵窗裡，不出框
    const x=L.sx+(cx0-L.sx)*e, y=L.sy+(cy0-L.sy)*e, sc=L.fromLeft ? 1 : 0.25+0.75*e;   // 從左邊飄進來的不用由小變大（從畫面外進來）
    L.el.style.transform=`translate(${x-L.w/2}px,${y-L.h/2}px) scale(${sc})`; L.el.style.opacity=k>0 ? '' : '0';
    L.cx=x; L.cy=y;
    if(L.ring && !L.popping){ larvaRingTick(L, now, x, y); }
    if(!L.popping){ const fr=L.idle, i=(Math.max(0,now-L.t0)/1000*24|0)%fr.length; larvaPut(L, fr[i]); } }   // max(0,…)：還沒輪到出場（t0 在未來）時 i 會變負的 → 整個 tick 拋錯、全部幼體定住（12-13 修）
  larvaRaf=requestAnimationFrame(larvaTick);
}
/* 噴卵（12-13 Ray「噴卵是用i往畫面左方噴出去」）：I 照播，程式從嘴往畫面左方噴出一大把透明膜包著的紅卵，飛出敵窗左緣 */
function larvaSpray(el, SP){
  const top=$('top'), src=el || idleEl; if(!top || !src) return;
  const tr=top.getBoundingClientRect(), r=src.getBoundingClientRect(); if(!r.width) return;
  const m=SP.from||SP.mouth||[0.06,0.5], mx=r.left-tr.left+r.width*m[0], my=r.top-tr.top+r.height*m[1], H=tr.height, W=tr.width, R=SP.dir==='right';
  const host=document.createElement('div'); host.style.cssText='position:absolute;inset:0;z-index:6;pointer-events:none;overflow:hidden;'; top.appendChild(host);
  const n=SP.n||40, ms=SP.ms||600;
  if(SP.se){ const L=[].concat(SP.se), k=SP.seN||6; for(let j=0;j<k;j++){ const key=L[j%L.length]; setTimeout(()=>SFX.play(asset(key), sfxGain(key)*(SP.seVol||1)), (j/k)*ms*0.9 + Math.random()*ms*0.08); } }   // 一顆一顆射出（12-14 A.L.「噴卵應該是像一顆顆射出 生單音 然後連播」）：噴卵期間連播 seN 次、幾支輪流、間隔微亂
  for(let k=0;k<n;k++){
    const sz=W*(0.025+Math.random()*0.045), d=Math.random()*ms, dur=420+Math.random()*420;
    const ang=(R ? 0 : Math.PI)+(Math.random()-0.5)*1.1, dist=(R ? W-mx : mx)+W*(0.15+Math.random()*0.35), dx=Math.cos(ang)*dist, dy=Math.sin(ang)*dist*0.9+H*0.05*Math.random();
    const e=document.createElement('i');
    e.style.cssText=`position:absolute;left:${mx-sz/2}px;top:${my-sz/2}px;width:${sz}px;height:${sz*1.12}px;border-radius:50%;`+
      `background:radial-gradient(circle at 38% 34%,rgba(255,255,255,.75) 0 7%,rgba(215,25,45,.95) 18% 42%,rgba(150,0,20,.7) 52%,rgba(255,140,150,.28) 66%,rgba(255,205,215,.14) 100%);`+
      `box-shadow:0 0 ${sz*0.15}px rgba(255,190,200,.35) inset;border:1px solid rgba(255,215,225,.35);`;
    host.appendChild(e);
    try{ e.animate([{transform:'translate(0,0) scale(.35) rotate(0deg)',opacity:0},{opacity:1,offset:.08},{transform:`translate(${dx}px,${dy}px) scale(${(1+Math.random()*0.6).toFixed(2)}) rotate(${(Math.random()*240-120)|0}deg)`,opacity:1}],
      {duration:dur, delay:d, easing:'cubic-bezier(.15,.6,.4,1)', fill:'both'}); }catch(_){}
  }
  setTimeout(()=>host.remove(), ms+900);
}
export function larvaeSpawn(LV){
  const en=curCard(); if(!LV || !en || en.larvae!==LV || state.over || state.enemyHp<=0){ larvaLog('spawn-skip', !!en, en && en.larvae===LV, state.over, state.enemyHp); return; }
  const layer=$('redDots'); if(!layer) return;
  const W=layer.clientWidth||360, H=layer.clientHeight||360, alive=larvae.filter(L=>!L.dead).length; larvaLog('spawn', alive);
  const want=(LV.n ? LV.n[0]+Math.floor(Math.random()*(LV.n[1]-LV.n[0]+1)) : 4), n=Math.max(0, Math.min(want, (LV.max||5)-alive));
  const kinds=(LV.kinds||[1,2,3,4]).slice().sort(()=>Math.random()-0.5);
  /* 落點：橫向分散開（每隻一欄、欄內亂數），遠近交錯 */
  const cols=[...Array(n).keys()].sort(()=>Math.random()-0.5);
  for(let j=0;j<n;j++){
    const kk=kinds[j%kinds.length], z=(j%2 ? 0.15+Math.random()*0.35 : 0.6+Math.random()*0.4);   // z 0＝遠、1＝近
    const h=H*(0.2+0.3*z), w=h*0.72;
    const el=document.createElement('div'); el.className='larva';
    el.style.cssText=`position:absolute;left:0;top:0;width:${w}px;height:${h}px;z-index:${1+Math.round(z*4)};pointer-events:auto;cursor:pointer;touch-action:none;filter:brightness(${(0.6+0.4*z).toFixed(2)}) saturate(${(0.75+0.25*z).toFixed(2)});`;
    const img=document.createElement('img'); img.alt=''; img.draggable=false; img.style.cssText='width:100%;height:100%;object-fit:contain;pointer-events:none;';
    el.appendChild(img);
    const L={ el, img, k:kk, z, w, h, idle:larvaFrames('idle',kk), pop:larvaFrames('pop',kk), t0:performance.now()+j*(LV.from ? 260 : 120), inMs:(LV.from ? 1500+Math.random()*700 : 900+Math.random()*400),
      sx:(LV.from==='left' ? -W*0.25 : LV.from==='right' ? W*1.25 : W*0.5), sy:(LV.from ? H*(0.25+Math.random()*0.5) : H*0.45), x:(cols[j]+0.25+Math.random()*0.5)/Math.max(1,n)*0.84+0.08, y:0.22+Math.random()*0.5,
      f1:0.5+Math.random()*0.5, ringMs:(LV.ringMs ? LV.ringMs[0]+Math.random()*(LV.ringMs[1]-LV.ringMs[0]) : 0), f2:0.7+Math.random()*0.6, p1:Math.random()*6.28, p2:Math.random()*6.28, cx:W/2, cy:H/2 };
    L.fromLeft=!!LV.from; larvaPut(L, L.idle[0]);
    const tap=e=>{ if(!larvaOpaqueAt(L, e.clientX, e.clientY)) return; e.preventDefault(); e.stopPropagation(); larvaPop(L, LV.tapDmg||0, false); };
    el.addEventListener('pointerdown', tap);
    if(L.ringMs) larvaRing(L, layer);
    layer.insertBefore(el, layer.firstChild);   // 最底下：攻擊圈蓋在上面
    L.born=performance.now(); larvae.push(L);
  }
  larvaWatchBoard();
  if(!larvaRaf) larvaRaf=requestAnimationFrame(larvaTick);
}
/* 脹破的血霧（12-13 Ray「脹破也要加入程式血霧」→「霧要有爆開感 從中間爆出一圈然後從中間先散掉」）：
   ① 中心一閃（最快消失）② 一圈霧團從中心往外炸開（很快衝出去、外圈停留較久才淡）③ 一個中空的血霧環往外擴（中空越來越大＝從中間先散）④ 細血點噴落 */
function larvaMist(x, y, w){
  const layer=$('redDots'), top=$('top'); if(!layer || !top) return;
  const tr=top.getBoundingClientRect(), lr=layer.getBoundingClientRect(), ox=lr.left-tr.left+x, oy=lr.top-tr.top+y;
  const host=document.createElement('div'); host.style.cssText='position:absolute;inset:0;z-index:7;pointer-events:none;overflow:hidden;'; top.appendChild(host);
  const mk=(sz, css)=>{ const e=document.createElement('i'); e.style.cssText=`position:absolute;left:${ox-sz/2}px;top:${oy-sz/2}px;width:${sz}px;height:${sz}px;border-radius:50%;`+css; host.appendChild(e); return e; };
  const go=(e, kf, o)=>{ try{ e.animate(kf, { fill:'both', ...o }); }catch(_){} };
  /* ① 中心一閃：最先散掉 */
  /* ⚠ 12-18 效能（A.L.「小水母跟噴血一起出現時太吃效能 我懷疑是血霧在吃」）：拿掉每一團的 filter:blur（一次爆四五隻＝八十個模糊層同時動畫），柔邊改由漸層自己收；霧團 14→9、血點 16→10 */
  go(mk(w*1.1, `background:radial-gradient(circle,rgba(255,90,90,.95) 0%,rgba(200,10,30,.75) 30%,rgba(170,5,22,.3) 52%,rgba(150,0,15,0) 72%);`),
     [{transform:'scale(.2)',opacity:1},{transform:'scale(1.2)',opacity:.9,offset:.35},{transform:'scale(1.4)',opacity:0}], { duration:260, easing:'ease-out' });
  /* ③ 中空的霧環：一開始幾乎實心，往外擴時中空跟著變大 */
  go(mk(w*1.2, `background:radial-gradient(circle,rgba(170,0,20,0) 26%,rgba(185,10,30,.35) 38%,rgba(190,10,30,.7) 48%,rgba(150,0,15,.4) 60%,rgba(120,0,10,0) 74%);`),
     [{transform:'scale(.25)',opacity:.9},{transform:'scale(1.6)',opacity:.85,offset:.3},{transform:`translate(0,${w*0.2}px) scale(2.6)`,opacity:0}], { duration:950, easing:'cubic-bezier(.1,.8,.3,1)' });
  /* ② 一圈霧團從中心炸出去：先快衝到圈上，停一下再淡（外圈比中心晚散） */
  const N=9;
  for(let k=0;k<N;k++){ const a=k/N*Math.PI*2+Math.random()*0.3, r=w*(0.75+Math.random()*0.35), sz=w*(0.45+Math.random()*0.3);
    const dx=Math.cos(a)*r, dy=Math.sin(a)*r*0.85;
    go(mk(sz, `background:radial-gradient(circle,rgba(${Math.random()<0.5?'200,15,30':'225,40,50'},.8) 0%,rgba(165,4,20,.5) 34%,rgba(130,0,12,.2) 54%,rgba(110,0,10,0) 72%);`),
       [{transform:'translate(0,0) scale(.3)',opacity:0},{transform:`translate(${dx*0.85}px,${dy*0.85}px) scale(1)`,opacity:.95,offset:.22},
        {transform:`translate(${dx}px,${dy}px) scale(1.25)`,opacity:.7,offset:.5},{transform:`translate(${dx*1.15}px,${dy*1.15+w*0.3}px) scale(1.6)`,opacity:0}],
       { duration:1000+Math.random()*350, easing:'cubic-bezier(.15,.8,.35,1)' }); }
  /* ④ 細血點：往外噴、受重力往下掉 */
  for(let k=0;k<10;k++){ const a=Math.random()*Math.PI*2, r=w*(0.7+Math.random()*0.9), sz=2+Math.random()*4;
    go(mk(sz, 'background:rgba(170,0,20,.9);'), [{transform:'translate(0,0)',opacity:1},{transform:`translate(${Math.cos(a)*r}px,${Math.sin(a)*r*0.7+w*0.6}px)`,opacity:0}],
       { duration:500+Math.random()*400, easing:'cubic-bezier(.2,.6,.6,1)' }); }
  setTimeout(()=>host.remove(), 1600);
}
function larvaPop(L, dmg, smear=true){   // 12-13 Ray：玩家點爆＝扣少、不噴演出窗；自己爆掉＝扣多、血噴演出窗（反擊觸發的照舊：噴血、不扣）
  if(!L || L.dead || L.popping) return; L.popping=true; L.el.style.pointerEvents='none'; if(L.ring){ L.ring.remove(); L.ring=null; }
  const LV=(curCard()||{}).larvae||{}, t0=performance.now();
  if(LV.se) SFX.play(asset(LV.se), sfxGain(LV.se));
  const step=()=>{ const i=((performance.now()-t0)/1000*24)|0;
    if(i>=L.pop.length){ L.dead=true; L.el.remove(); larvae=larvae.filter(o=>o!==L); return; }
    larvaPut(L, L.pop[i]);
    if(i>=4 && !L.burst){ L.burst=true; larvaMist(L.cx, L.cy, L.w); if(smear) larvaSmear(L.cx, L.cy, L.w);
      if(dmg>0 && api.larvaHit && !state.over) api.larvaHit(dmg); else screenShakeLite(); }
    requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
/* ══ 螢光蟲后（12-13 Ray：「M A 從尾部用閃光致盲 數字消失 再依序慢慢出現 D是召喚無數光點高速襲擊 都用程式跑」）══
   卡上 `fqGlow:{ tail:[x,y]（I 畫格裡尾燈的比例位置）, flashLead, holdMs, revealMs, swarm:{ n, ms } }`
   · M/A：尾燈先亮起 → 全畫面白黃閃光（從尾燈炸開）→ 數字盤上的數字全部消失（格子還在、照樣可點）→ 停 holdMs → 依格子位置（左上→右下）一個個慢慢浮回來
   · D：尾燈閃一下（召喚），無數光點從畫面外左上高速掠向右下（越飛越大＝朝鏡頭撲），打到那一格前全部掠過 */
let fqRevealT=[];
function fqTailPt(el, FQ){
  const app=$('app')||document.body, ar=app.getBoundingClientRect(), src=el||idleEl;
  const r=src ? src.getBoundingClientRect() : null, t=FQ.tail||[0.85,0.8];
  if(!r || !r.width) return { x:ar.width*0.6, y:ar.height*0.25, ar };
  return { x:r.left-ar.left+r.width*t[0], y:r.top-ar.top+r.height*t[1], ar, w:r.width };
}
function fqTailGlow(app, x, y, sz, ms){
  const g=document.createElement('div');
  g.style.cssText=`position:absolute;left:${x-sz/2}px;top:${y-sz/2}px;width:${sz}px;height:${sz}px;border-radius:50%;pointer-events:none;z-index:46;mix-blend-mode:screen;`+
    `background:radial-gradient(circle,rgba(255,255,235,1) 0 12%,rgba(255,220,90,.85) 30%,rgba(255,170,30,.35) 55%,rgba(255,170,30,0) 72%);`;
  app.appendChild(g);
  try{ g.animate([{transform:'scale(.2)',opacity:0},{transform:'scale(1)',opacity:1,offset:.7},{transform:'scale(1.3)',opacity:0}],{duration:ms,easing:'ease-out',fill:'forwards'}); }catch(_){}
  setTimeout(()=>g.remove(), ms+50);
}
function fqUnblind(){ for(const t of fqRevealT) clearTimeout(t); fqRevealT=[];
  document.querySelectorAll('#grid .cell > span').forEach(sp=>{ sp.style.transition=''; sp.style.opacity=''; }); }
function fqBlind(el, FQ){
  if(state.over || state.enemyHp<=0) return;
  const app=$('app')||document.body, P=fqTailPt(el, FQ), W=P.ar.width, H=P.ar.height;
  fqTailGlow(app, P.x, P.y, (P.w||W*0.5)*0.5, 260);
  setTimeout(()=>{ if(state.over) return;
    const f=document.createElement('div'); f.className='fq-flash';
    f.style.cssText=`position:absolute;inset:0;z-index:60;pointer-events:none;`+
      `background:radial-gradient(circle at ${P.x}px ${P.y}px,rgba(255,255,245,1) 0,rgba(255,250,215,1) ${Math.round(Math.max(W,H)*0.35)}px,rgba(255,225,120,.92) ${Math.round(Math.max(W,H)*0.9)}px);`;
    app.appendChild(f);
    try{ f.animate([{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.35},{opacity:0}],{duration:FQ.flashMs||1100,easing:'ease-out',fill:'forwards'}); }catch(_){}
    setTimeout(()=>f.remove(), (FQ.flashMs||1100)+50);
    /* 數字消失 → 依序浮回來（格子照樣可以點：只藏數字） */
    fqUnblind();
    const cells=[...document.querySelectorAll('#grid .cell')];
    cells.forEach(c=>{ const sp=c.querySelector(':scope > span'); if(sp){ sp.style.transition='none'; sp.style.opacity='0'; } });
    const n=Math.max(1,cells.length), step=(FQ.revealMs||3200)/n, hold=FQ.holdMs||900;
    cells.slice().sort(()=>Math.random()-0.5).forEach((c,k)=>{ fqRevealT.push(setTimeout(()=>{ const sp=c.querySelector(':scope > span'); if(!sp) return;   // 12-13 Ray「依續出現是隨機的」：浮回的順序打亂
      sp.style.transition=`opacity ${Math.round(Math.max(350,step*2.2))}ms ease-in`; sp.style.opacity=''; }, hold+k*step)); });
  }, 160);
}
function fqSwarm(el, FQ, tHit){
  if(state.over || state.enemyHp<=0) return;
  const app=$('app')||document.body, P=fqTailPt(el, FQ), W=P.ar.width, H=P.ar.height, grid=$('grid');
  const gr=grid ? grid.getBoundingClientRect() : null, ox=P.ar.left, oy=P.ar.top;
  const SW=FQ.swarm||{}, span=Math.max(200, tHit-120, SW.spanMs||0), n=Math.round((SW.n||70)*Math.max(1, span/(SW.baseMs||700)));   // n＝每 baseMs 幾顆（舊版 D 約 700ms 70 顆），時長拉長就照比例加，密度不變   // spanMs：光點掃過的總時長下限（12-14 A.L.「持續時間長一點」），顆數照比例加，密度不變
  fqTailGlow(app, P.x, P.y, (P.w||W*0.5)*0.45, Math.min(500, span));
  const tr=($('top')||app).getBoundingClientRect(), TH=tr.height||H*0.5;
  const host=document.createElement('div'); host.style.cssText=`position:absolute;left:0;right:0;top:${tr.top-oy}px;height:${TH}px;z-index:47;pointer-events:none;overflow:hidden;`; app.appendChild(host);   // 裁在敵窗內，不蓋數字盤
  /* 12-13 Ray：「光點攻擊慢一點點 由左至右由大到小有快有慢整個掃過畫面」
     起點：畫面外左邊（整個畫面高度撒開）；終點：畫面外右邊；近大→遠小；每顆速度不同（快慢混著），整體比上一版慢一點 */
  for(let k=0;k<n;k++){
    const DU=SW.dur||[260,420], d=Math.pow(Math.random(), SW.tail2||1)*Math.max(300, span*0.8), dur=DU[0]+Math.random()*DU[1];   // dur：每顆飛過的毫秒（12-14 A.L.「速度快一點」由卡上 swarm.dur 調）；tail2>1＝出發時間往前集中、結束段越來越稀（12-14 A.L.「結束段稀落一點」）   // 12-13 Ray「再快一點」
    const sz=W*(0.012+Math.random()*0.014), big=3+Math.random()*4, small=0.25+Math.random()*0.35;
    const sx=-W*(0.08+Math.random()*0.25), sy=TH*(Math.random()*1.05-0.02);   // 12-13 Ray「掃演出窗就好 不要掃到數字窗」：只在敵窗（#top）高度內
    const ex=W*(1.08+Math.random()*0.25), ey=sy+(Math.random()-0.5)*TH*0.25;
    const e=document.createElement('i');
    e.style.cssText=`position:absolute;left:${sx-sz/2}px;top:${sy-sz/2}px;width:${sz}px;height:${sz}px;border-radius:50%;mix-blend-mode:screen;`+
      `background:radial-gradient(circle,rgba(255,255,240,1) 0 25%,rgba(255,215,80,.95) 45%,rgba(255,170,30,0) 70%);box-shadow:0 0 ${sz*1.5}px ${sz*0.5}px rgba(255,200,60,.7);`;
    host.appendChild(e);
    const my=sy+(ey-sy)*0.5+(Math.random()-0.5)*TH*0.06;
    try{ e.animate([{transform:`translate(0,0) scale(${big.toFixed(2)})`,opacity:0},{transform:`translate(${(ex-sx)*0.12}px,${(my-sy)*0.24}px) scale(${(big*0.9).toFixed(2)})`,opacity:1,offset:.1},{transform:`translate(${(ex-sx)*0.5}px,${my-sy}px) scale(${((big+small)/2).toFixed(2)})`,opacity:1,offset:.5},{transform:`translate(${ex-sx}px,${ey-sy}px) scale(${small.toFixed(2)})`,opacity:.6}],
      {duration:dur, delay:d, easing:'cubic-bezier(.35,.1,.65,.9)', fill:'both'}); }catch(_){}
  }
  setTimeout(()=>host.remove(), Math.max(300, span*0.8)+800);
}
/* ══ 樹皮巢蜂（12-13 Ray）══
   「這是DM 蜷縮側面的蜂縮小 從主蜂後方的洞向後射出 然後從各個方向飛入畫面演出窗 大一倍」
   「清盤或者被攻擊才會飛走」「被纏住的期間dma發動都會走a」「a是離開畫面然後快速衝刺劃過」
   卡上 `bwNest:{ from:[x,y]（I 畫格裡尾洞的比例位置）, curl:[蜷縮小蜂圖…], curlSize, n:[lo,hi], size:[lo,hi], rot, dirs:[[趴窗動檔, 格數]…], dash, exitSlide }`
   · D／M（沒被纏住時）：蜷縮小蜂從尾洞往後（右）射出畫面 → 從四面八方飛回來、邊飛邊變大，打到那一刻趴上演出窗、開始振翅
   · 被纏住＝小蜂還在窗上（含飛行途中）：D／M 一律改播 A（playActionClip 開頭換 kind）
   · A：主蜂離開畫面（exitSlide＝Wan 片交件前先用程式往下滑出代替）→ 打到那一刻側身快速衝刺劃過演出窗；之後 flyBack 從畫面外飛回
   · 小蜂飛走：A 打到那一刻（＝玩家被攻擊）／清盤（combat.clearBoard → bwBoardClear）；換怪／戰鬥結束直接撤（bwClingClear） */
let bwCling=null;
export function bwEntangled(){ return !!bwCling; }
/* 音效（12-13 Ray「先都用 #1」）：主蜂振翅＝這一隻在場就一直循環（換怪／結束／擊敗收）；小蜂振翅＝有小蜂趴在窗上才循環（全滅／飛走／清掉收） */
let bwIdleSnd=null, bwSwarmSnd=null;
function bwSe(k){ const BN=(curCard()||{}).bwNest; return (BN && BN.se && BN.se[k]) || null; }
function bwLoopStop(h){ if(h){ try{ h.stop(250); }catch(_){} } return null; }
function bwSwarm(on){ bwSwarmSnd=bwLoopStop(bwSwarmSnd); const key=on && bwSe('swarm'); if(key && !state.over) bwSwarmSnd=SFX.playLoop(asset(key), sfxGain(key)); }
export function bwSndStop(){ bwIdleSnd=bwLoopStop(bwIdleSnd); bwSwarmSnd=bwLoopStop(bwSwarmSnd); }
function bwArm(en){ bwSndStop(); const key=en && en.bwNest && en.bwNest.se && en.bwNest.se.idle; if(key && !state.over) bwIdleSnd=SFX.playLoop(asset(key), sfxGain(key)); }
/* 開場重起循環音：startGame 的 stopAll 在 setEnemy 之後跑，會把剛開的振翅／嗡嗡聲收掉（同 restoreSkyBattle 那一族）⇒ 照這一隻的卡再開一次（吸根蚊的 I 嗡嗡聲同病，一起修） */
export function restoreEnemyLoops(){ const en=GAME_CONFIG.enemies[state.currentEnemyKey]; bwArm(en); if(en && en.suck) suckArm(en); }
export function bwClingClear(){ bwSwarm(false); if(!bwCling) return; clearInterval(bwCling.t); bwCling.host.remove(); bwCling=null; }
export function bwBoardClear(){ if(!bwCling) return; for(const o of bwCling.list) bwShootDown(o, true); }   // 清盤＝窗上的小蜂全部打掉（12-13 Ray）
/* 點小蜂（或牠的攻擊圈）＝開槍打掉（12-13 Ray「被點掉的小蜂破碎 碎片往右快速飛走 碎片拆頭翅身」）：
   拆成 頭／左翅／右翅／身 四塊（同一格圖套 clip-path），各自往右高速飛走、邊轉邊淡；全部打光＝解除纏住 */
const BW_PIECES=[ ['head','polygon(35% 0,65% 0,65% 42%,35% 42%)'], ['wingL','polygon(0 0,35% 0,35% 55%,0 55%)'], ['wingR','polygon(65% 0,100% 0,100% 55%,65% 55%)'],
  ['body','polygon(0 55%,35% 55%,35% 42%,65% 42%,65% 55%,100% 55%,100% 100%,0 100%)'] ];
function bwShootDown(o, quiet){ const B=bwCling; if(!B || o.dead) return; o.dead=true; o.on=false; const r=o.im; r.style.pointerEvents='none';
  if(o.ring){ o.ring.remove(); o.ring=null; }
  if(!quiet){ try{ SFX.gunshot(); }catch(_){} }
  const W=B.host.clientWidth||360, base=r.style.transform||'';
  /* 12-13 Ray「碎得不夠明顯」：各塊往自己的方向彈開、閃白；外加白色衝擊閃光＋小碎片。12-14 A.L.：不停在原地 —— 碎開的同時就往右高速飛散 */
  const L=parseFloat(r.style.left)||0, T=parseFloat(r.style.top)||0, w=o.w, cx=L+w/2, cy=T+w/2;
  const SPLIT={ head:[0,-0.32], wingL:[-0.42,-0.22], wingR:[0.42,-0.22], body:[0,0.30] };
  { const f=document.createElement('div'); f.style.cssText=`position:absolute;left:${cx-w*0.45}px;top:${cy-w*0.45}px;width:${w*0.9}px;height:${w*0.9}px;border-radius:50%;pointer-events:none;background:radial-gradient(circle,rgba(255,255,255,.95),rgba(255,236,190,.55) 35%,rgba(255,220,150,0) 70%);mix-blend-mode:screen;`;
    B.host.appendChild(f); try{ f.animate([{transform:'scale(.3)',opacity:1},{transform:'scale(1.25)',opacity:.85,offset:.35},{transform:'scale(1.6)',opacity:0}],{duration:280,easing:'ease-out',fill:'forwards'}); }catch(_){} setTimeout(()=>f.remove(), 320); }
  for(const [nm,cp] of BW_PIECES){ const pc=document.createElement('img'); pc.alt=''; pc.src=r.src;
    pc.style.cssText=`position:absolute;left:${r.style.left};top:${r.style.top};width:${r.style.width};height:${r.style.height};object-fit:contain;clip-path:${cp};pointer-events:none;`;
    B.host.appendChild(pc);
    const sp=SPLIT[nm], sx=sp[0]*w, sy=sp[1]*w, r1=(Math.random()<.5?-1:1)*(25+Math.random()*35);
    const dx=W*(1.1+Math.random()*0.4)+w, dy=sy*1.6+(Math.random()-0.5)*0.4*w, rot=r1+(r1<0?-1:1)*(200+Math.random()*240), ms=760+Math.random()*120;
    try{ pc.animate([
      {transform:`translate(0,0) ${base}`,filter:'brightness(3)',opacity:1},
      {transform:`translate(${(sx+dx*0.22).toFixed(0)}px,${(sy+dy*0.22).toFixed(0)}px) ${base} rotate(${(r1*1.4).toFixed(0)}deg) scale(1.08)`,filter:'brightness(1.4)',opacity:1,offset:.18},   /* 12-14 A.L.「碎掉瞬間就要往右邊飛散 不要停在原地散開再飛走」：拆開的同時就往右飛，不再原地停半拍 */
      {transform:`translate(${(sx+dx).toFixed(0)}px,${(sy+dy).toFixed(0)}px) ${base} rotate(${rot.toFixed(0)}deg) scale(.95)`,filter:'brightness(.85)',opacity:.3}],{duration:ms,easing:'cubic-bezier(.25,.8,.6,1)',fill:'forwards'}); }catch(_){}
    setTimeout(()=>pc.remove(), ms+40); }
  for(let i=0;i<9;i++){ const c=document.createElement('i'), sz=w*(0.04+Math.random()*0.05), ang=Math.random()*6.283, d0=w*(0.35+Math.random()*0.35);
    c.style.cssText=`position:absolute;left:${cx}px;top:${cy}px;width:${sz}px;height:${sz*0.6}px;background:${Math.random()<.5?'#5b4632':'#d9c9a4'};clip-path:polygon(0 0,100% 30%,60% 100%);pointer-events:none;`;
    B.host.appendChild(c); const ex=Math.cos(ang)*d0, ey=Math.sin(ang)*d0, ms=600+Math.random()*250;
    try{ c.animate([{transform:'translate(0,0) rotate(0deg)',opacity:1},{transform:`translate(${(ex+W*0.25).toFixed(0)}px,${ey.toFixed(0)}px) rotate(${(Math.random()*360).toFixed(0)}deg)`,opacity:1,offset:.25},{transform:`translate(${(ex+W*0.9).toFixed(0)}px,${(ey+w*0.3).toFixed(0)}px) rotate(${(400+Math.random()*400).toFixed(0)}deg)`,opacity:0}],{duration:ms,easing:'cubic-bezier(.25,.8,.6,1)',fill:'forwards'}); }catch(_){}
    setTimeout(()=>c.remove(), ms+40); }
  r.remove();
  if(B.list.every(q=>q.dead)){ clearInterval(B.t); bwCling=null; bwSwarm(false); setTimeout(()=>B.host.remove(), 950); } }
/* 每隻小蜂帶一顆攻擊圈（12-13 Ray「小蜂改成每隻都帶攻擊圈 沒點掉就觸發A」）：趴上窗才出圈，黃→橘→紅縮完 ⇒ 主蜂發動 A（打到＝扣卡上攻擊力、小蜂飛走） */
function bwRing(o, host){ const D=o.w*(o.BN.ringD||0.7), r=document.createElement('div');
  r.style.cssText=`position:absolute;left:0;top:0;width:${D}px;height:${D}px;border-radius:50%;pointer-events:auto;cursor:crosshair;touch-action:none;z-index:2;`;
  const v=document.createElement('i'); v.style.cssText='position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:block;border-radius:50%;pointer-events:none;';
  r.appendChild(v); host.appendChild(r);
  r.addEventListener('pointerdown', e=>{ e.preventDefault(); e.stopPropagation(); bwTap(o); });
  for(const ty of ['click','touchstart','mousedown']) r.addEventListener(ty, e=>{ e.stopPropagation(); if(e.cancelable) e.preventDefault(); }, { passive:false });
  const RM=o.BN.ringMs||[3800,5200]; o.ring=r; o.ringV=v; o.ringD=D; o.ringT0=performance.now(); o.ringMs=RM[0]+Math.random()*(RM[1]-RM[0]); }
function bwRingTick(o, now){ const x=parseFloat(o.im.style.left)+o.w/2, y=parseFloat(o.im.style.top)+o.w/2;
  const k=Math.min(1,(now-o.ringT0)/o.ringMs), d=o.ringD*(1-0.55*k);
  o.ring.style.transform=`translate(${(x-o.ringD/2).toFixed(1)}px,${(y-o.ringD/2).toFixed(1)}px)`;
  const c=k<0.5 ? [255,215,60] : k<0.8 ? [240,140,40] : [255,60,60], v=o.ringV.style; v.width=v.height=d+'px';
  v.background=`radial-gradient(circle,rgba(${c},.35),rgba(${c},.12) 60%,rgba(${c},0) 72%)`; v.border=`2px solid rgba(${c},.9)`; v.boxShadow=`0 0 18px rgba(${c},.8),inset 0 0 10px rgba(${c},.5)`;
  return k>=1; }
/* 點小蜂／牠的圈＝點一顆攻擊圈：走 defense 的同一支判定（黃橘紅分帶、反擊武器開火；裝填中點不掉＝圈留著、蜂不掉）。判掉了才碎 */
function bwTap(o){ if(!o.ring || o.dead) return; const k=Math.min(1,(performance.now()-o.ringT0)/o.ringMs);
  const ok=api.extRing ? api.extRing(o.ring, k) : true; if(!ok) return; o.ring=null; bwShootDown(o, true); }
function bwRingFire(){ const B=bwCling; if(!B || B.firing) return; B.firing=true;
  for(const o of B.list) if(o.ring){ o.ring.remove(); o.ring=null; }
  const dmg=(curCard()||{}).attack||10;
  if(!playActionClip('atk', null, { onHit:()=>{ if(api.larvaHit && !state.over) api.larvaHit(dmg); } })){ if(api.larvaHit && !state.over) api.larvaHit(dmg); bwClingLeave(); } }
function bwClingLeave(){ const B=bwCling; if(!B) return; bwCling=null; clearInterval(B.t); bwSwarm(false);
  const W=B.host.clientWidth||360, H=B.host.clientHeight||360;
  for(const o of B.list){ if(o.dead) continue; if(o.ring){ o.ring.remove(); o.ring=null; } o.im.style.pointerEvents='none'; const r=o.im, x=parseFloat(r.style.left)+o.w/2, y=parseFloat(r.style.top)+o.w/2;
    let dx=x-W/2, dy=y-H/2; const L=Math.hypot(dx,dy)||1; dx=dx/L*(W*0.9+o.w); dy=dy/L*(H*0.9+o.w);
    try{ r.animate([{transform:r.style.transform,opacity:1},{transform:`translate(${dx.toFixed(0)}px,${dy.toFixed(0)}px) ${r.style.transform} scale(.45)`,opacity:0}],{duration:240+Math.random()*100,easing:'cubic-bezier(.4,0,.8,.5)',fill:'forwards'}); }catch(_){} }
  setTimeout(()=>B.host.remove(), 400); }
function bwTailPt(el, BN, tr){ const src=el||idleEl, r=src ? src.getBoundingClientRect() : null, f=BN.from||[0.8,0.68];
  if(!r || !r.width) return { x:tr.width*0.7, y:tr.height*0.45 };
  return { x:r.left-tr.left+r.width*f[0], y:r.top-tr.top+r.height*f[1] }; }
const clingImgs={}; function clingFrames(dir, n){ return clingImgs[dir] || (clingImgs[dir]=beatFrames(dir, n)); }
function clingPut(o, i){ const f=o.srcs[i]; if(!f || !f.src) return false; o.im.src=f.src; padFit(o.im, f._rc, o.w, o.w); return true; }
function bwSpawn(el, BN, tHit){
  if(state.over || state.enemyHp<=0 || bwCling) return;
  const top=$('top'); if(!top) return; const key=state.currentEnemyKey;
  const tr=top.getBoundingClientRect(), W=tr.width||360, H=tr.height||360;
  const host=document.createElement('div'); host.className='bw-cling'; host.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:30;overflow:hidden;'; top.appendChild(host);
  const nn=BN.n||[3,5], n=nn[0]+Math.floor(Math.random()*(nn[1]-nn[0]+1)), sz=BN.size||[0.32,0.48];
  const dirs=(BN.dirs||[]).slice().sort(()=>Math.random()-0.5), curls=(BN.curl||[]).slice().sort(()=>Math.random()-0.5);
  const P=bwTailPt(el, BN, tr), cw=W*(BN.curlSize||0.07), list=[], placed=[];
  const shootGap=70, shootMs=380, flyMs=Math.max(380, Math.min(620, tHit-(n-1)*shootGap-shootMs-80));
  for(let k=0;k<n;k++){
    const D=dirs[k%dirs.length], fr=D[1]||2, w=W*(sz[0]+Math.random()*(sz[1]-sz[0]));
    let x=0,y=0; for(let t=0;t<30;t++){ x=-w*0.05+Math.random()*(W-w*0.9); y=-w*0.05+Math.random()*(H-w*0.95); if(placed.every(q=>Math.hypot(q.x-x,q.y-y)>(q.w+w)*0.32)) break; }
    placed.push({x,y,w});
    const rot=(Math.random()*2-1)*(BN.rot!=null?BN.rot:25), curl=asset(curls[k%curls.length]);
    /* ① 從尾洞往後（右）射出畫面：蜷縮小蜂、邊轉邊飛 */
    const sh=document.createElement('img'); sh.alt=''; sh.draggable=false; sh.src=curl;
    sh.style.cssText=`position:absolute;left:${P.x-cw/2}px;top:${P.y-cw/2}px;width:${cw}px;height:${cw}px;object-fit:contain;opacity:0;`;
    host.appendChild(sh);
    const d0=k*shootGap, ex=W+cw-P.x+Math.random()*40, ey=(Math.random()-0.5)*H*0.25;
    try{ sh.animate([{transform:'translate(0,0) rotate(0deg) scale(.75)',opacity:1},{transform:`translate(${ex.toFixed(0)}px,${ey.toFixed(0)}px) rotate(${(220+Math.random()*160).toFixed(0)}deg) scale(1)`,opacity:1}],{duration:shootMs,delay:d0,easing:'cubic-bezier(.2,.7,.6,1)',fill:'both'}); }catch(_){}
    setTimeout(()=>sh.remove(), d0+shootMs+20);
    /* ② 從四面八方飛回來、邊飛邊變大（大一倍＝趴窗尺寸），打到那一刻趴上演出窗 */
    const im=document.createElement('img'); im.alt=''; im.draggable=false; im.src=curl;
    im.style.cssText=`position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${w}px;object-fit:contain;transform:rotate(${rot.toFixed(1)}deg);filter:drop-shadow(0 ${w*0.03}px ${w*0.04}px rgba(0,0,0,.45));visibility:hidden;`;
    host.appendChild(im);
    const srcs=clingFrames(D[0], fr);
    const o={ im, srcs, fps:BN.fps||24, ph:Math.random()*fr, w, on:false, BN }; list.push(o);
    const a=Math.random()*Math.PI*2, R=Math.hypot(W,H)*0.75+w, cx=x+w/2, cy=y+w/2;
    const sx=W/2+Math.cos(a)*R-cx, sy=H/2+Math.sin(a)*R-cy, s0=cw/w;
    const tArr=Math.max(d0+shootMs+60+flyMs, tHit-(n-1-k)*40), tGo=tArr-flyMs;
    setTimeout(()=>{ if(!host.isConnected) return; im.style.visibility='';
      try{ im.animate([{transform:`translate(${sx.toFixed(0)}px,${sy.toFixed(0)}px) rotate(${(rot-360).toFixed(0)}deg) scale(${s0.toFixed(3)})`},{transform:`rotate(${rot.toFixed(1)}deg)`}],{duration:flyMs,easing:'cubic-bezier(.3,.1,.5,1)'}); }catch(_){} }, tGo);
    im.addEventListener('pointerdown', e=>{ if(!o.on) return; e.preventDefault(); e.stopPropagation(); bwTap(o); });
    for(const ty of ['click','touchstart','mousedown']) im.addEventListener(ty, e=>{ e.stopPropagation(); if(e.cancelable) e.preventDefault(); }, { passive:false });
    setTimeout(()=>{ if(!host.isConnected || o.dead) return; o.on=true; if(!bwSwarmSnd && bwCling && bwCling.host===host) bwSwarm(true); im.style.pointerEvents='auto'; im.style.cursor='crosshair'; im.style.touchAction='none'; clingPut(o, 0); bwRing(o, host);
      try{ im.animate([{transform:`rotate(${rot.toFixed(1)}deg) scale(1.08,.9)`},{transform:`rotate(${rot.toFixed(1)}deg)`}],{duration:160,easing:'ease-out'}); }catch(_){} }, tArr);
  }
  const t0=performance.now(); let B0=null;
  const t=setInterval(()=>{
    if(!B0) return;
    if(!host.isConnected || state.over || state.currentEnemyKey!==key){ if(bwCling && bwCling.host===host) bwClingClear(); else host.remove(); clearInterval(t); return; }
    const now=performance.now(), s=(now-t0)/1000, paused=!!(state.threats && state.threats.length && !state.threatTick), dtp=now-(B0.last||now); B0.last=now;
    let fire=false;
    for(const o of list){ if(!o.on) continue; const i=Math.floor(s*o.fps+o.ph)%o.srcs.length; if(o.cur!==i && clingPut(o, i)) o.cur=i;
      if(o.ring){ if(paused) o.ringT0+=dtp; if(bwRingTick(o, now) && !state.over && state.enemyHp>0) fire=true; } }
    if(fire) bwRingFire();
  }, 1000/24);
  B0={ host, list, t }; bwCling=B0;
}
function bwDash(el, BN, tHit, T){
  const top=$('top'); if(!top || state.over) return; const tr=top.getBoundingClientRect(), W=tr.width||360, H=tr.height||360;
  /* 離開畫面：Wan 片交件前用程式往下滑出代替（exitSlide） */
  if(BN.exitSlide && el){ const er=el.getBoundingClientRect(), dy=tr.bottom-er.top+20;
    let ex=null; try{ ex=el.animate([{transform:'translateY(0)'},{transform:`translateY(${dy.toFixed(0)}px)`}],{duration:Math.max(200,tHit-200),easing:'cubic-bezier(.5,0,.9,.5)',fill:'forwards'}); }catch(_){}
    setTimeout(()=>{ if(ex){ try{ ex.cancel(); }catch(_){} } }, T+30); }
  /* 側身快速衝刺劃過演出窗：中點＝打到 */
  const DS=BN.dash||{}, ms=DS.ms||260, er=(el||idleEl) ? (el||idleEl).getBoundingClientRect() : null, w=Math.max(W*0.55, (er && er.width)||W*0.7)*(DS.scale||1.1);
  const y=H*(0.25+Math.random()*0.4), src=asset(DS.img||'enemy_uglake_barkwasp_side');
  { const sk=bwSe('dash'); if(sk) setTimeout(()=>{ if(!state.over) SFX.play(asset(sk), sfxGain(sk)); }, Math.max(0, tHit-((BN.se&&BN.se.dashPeakMs)||0))); }   // 衝刺音：峰值對上打到
  setTimeout(()=>{ if(state.over) return;
    const host=document.createElement('div'); host.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:31;overflow:hidden;'; top.appendChild(host);
    for(let g=3; g>=0; g--){ const im=document.createElement('img'); im.alt=''; im.src=src;
      im.style.cssText=`position:absolute;left:${W}px;top:${y-w*0.33}px;width:${w}px;opacity:${g?(0.45-g*0.12).toFixed(2):1};filter:${g?'blur(2px)':'none'};`;
      host.appendChild(im);
      try{ im.animate([{transform:'translateX(0)'},{transform:`translateX(${(-W-w*1.2).toFixed(0)}px)`}],{duration:ms,delay:g*22,easing:'linear',fill:'both'}); }catch(_){} }
    setTimeout(()=>host.remove(), ms+120);
  }, Math.max(0, tHit-ms/2));
  setTimeout(bwClingLeave, tHit);   // 玩家被攻擊 ⇒ 小蜂飛走
}
/* ══ 12-13 Ray 改戰法：「ADM都是轉頭噴血 但是玩家反擊他就會從背後往後噴出卵 然後幼體進入 每一個幼體都帶攻擊圈 點掉就爆掉不扣血
   沒點掉就出轉頭噴血 噴的時候還留存的幼體每一隻都會同時爆掉 每多一隻玩家受的傷害越多 且血濺數字窗」══
   · 反擊（defense.resolveOne → larvaeCounter）⇒ 從背後（`spray.from`）往右噴卵 → 幼體從右邊飄進來，每隻帶一顆自己的圈（ringMs 內縮完）
   · 點圈（或點幼體本體）⇒ 那隻爆掉、不扣血、不噴數字盤
   · 任一顆圈縮完沒點 ⇒ 轉頭噴血（播 A），打到那一格場上幼體全部一起爆：扣 burstDmg × 隻數，血濺數字盤 */
function larvaRing(L, layer){
  const D=Math.max(L.w, L.h)*1.15, r=document.createElement('div'); r.className='larva-ring';
  r.style.cssText=`position:absolute;left:0;top:0;width:${D}px;height:${D}px;border-radius:50%;pointer-events:auto;cursor:pointer;touch-action:none;z-index:8;`;
  const v=document.createElement('i'); v.style.cssText=`position:absolute;left:0;top:0;width:${D}px;height:${D}px;display:block;border-radius:50%;pointer-events:none;will-change:transform;`;   // 縮圈用 transform（12-18 效能：原本每一幀改寬高＋陰影）
  r.appendChild(v); layer.appendChild(r);
  r.addEventListener('pointerdown', e=>{ e.preventDefault(); e.stopPropagation(); larvaPop(L, 0, false); });
  L.ring=r; L.ringV=v; L.ringD=D; L.ringT0=0;
}
function larvaRingTick(L, now, x, y){
  if(!L.ringT0){ if(now<L.t0+L.inMs) { L.ring.style.opacity='0'; L.ring.style.pointerEvents='none'; return; } L.ringT0=now; L.ring.style.opacity=''; L.ring.style.pointerEvents='auto'; }   // 飄到定點才出圈
  const k=Math.min(1,(now-L.ringT0)/L.ringMs), d=L.ringD*(1-0.55*k);
  L.ring.style.transform=`translate(${x-L.ringD/2}px,${y-L.ringD/2}px)`;
  const c=k<0.5 ? [255,215,60] : k<0.8 ? [240,140,40] : [255,60,60];   // 黃 → 橘 → 紅（同攻擊圈的三帶）
  const v=L.ringV.style; v.transform=`scale(${(d/L.ringD).toFixed(4)})`;
  if(L.ringC!==c){ L.ringC=c;   // 顏色只在換段（黃→橘→紅）時改
    v.background=`radial-gradient(circle,rgba(${c},.45),rgba(${c},.18) 60%,rgba(${c},0) 72%)`; v.border=`2px solid rgba(${c},.9)`; v.boxShadow=`0 0 18px rgba(${c},.8),inset 0 0 10px rgba(${c},.5)`; }
  if(k>=1 && !larvaSpitting){ larvaSpitting=true; const LV=(curCard()||{}).larvae;   // 沒點掉 ⇒ 轉頭噴血
    for(const o of larvae) if(o.ring){ o.ring.remove(); o.ring=null; }
    if(!playActionClip('atk', ()=>{ larvaSpitting=false; })){ larvaSpitting=false; larvaeBurstAll(LV); } }
}
let larvaSpitting=false;
/* 轉頭噴血打到那一格：場上幼體全部一起爆 —— 扣 burstDmg × 隻數、血濺數字盤（每隻一團） */
function larvaeBurstAll(LV, before){
  const live=larvae.filter(L=>!L.dead && !L.popping && !(before && L.born>before)); larvaLog('burstAll', live.length); if(!live.length || !LV) return;
  live.forEach((L,k)=>{ if(L.ring){ L.ring.remove(); L.ring=null; } setTimeout(()=>larvaPop(L, 0, false), k*45); });
  setTimeout(()=>{ if(state.over) return; for(let k=0;k<live.length;k++) larvaSmear(0,0,0,'board');
    if(api.larvaHit) api.larvaHit((LV.burstDmg||8)*live.length); }, 200+live.length*45);
}
/* 血濺數字盤：一團血潑在數字盤上、慢慢往下流；換盤才拿掉 */
function boardSmear(){
  const app=$('app') || document.body, grid=$('grid'); if(!grid) return; const ar=app.getBoundingClientRect(), gr=grid.getBoundingClientRect(); if(!gr.width) return;
  let wrap=app.querySelector(':scope > .larva-smear');
  if(!wrap){ wrap=document.createElement('div'); wrap.className='larva-smear'; wrap.style.cssText='position:absolute;inset:0;z-index:40;pointer-events:none;overflow:hidden;opacity:.85;'; app.appendChild(wrap); }
  const sw=gr.width*(0.45+Math.random()*0.35), sh=sw*1.35, cx=gr.left-ar.left+gr.width*(0.12+Math.random()*0.76), cy=gr.top-ar.top+gr.height*(0.1+Math.random()*0.7);
  smearDrop(wrap, cx, cy, sw, gr.height*(0.15+Math.random()*0.25), 9000+Math.random()*6000, 0, (Math.random()*8)|0, (Math.random()*8)|0);
}
/* 反擊打到（defense.resolveOne）：從背後往右噴卵，接著幼體從右邊飄進來（場上滿了就不再放） */
export function larvaeDebug(){ return larvae.map(L=>({dead:!!L.dead, popping:!!L.popping, inDom:L.el.isConnected})); }   // 除錯：場上幼體清單
const larvaLog=(...a)=>{ const g=window.__larvaLog||(window.__larvaLog=[]); g.push([Math.round(performance.now()), ...a]); if(g.length>80) g.shift(); };   // 除錯：幼體流程紀錄（window.__larvaLog）
export function larvaeCounter(){
  const en=curCard(), LV=en && en.larvae; if(!LV || state.over || state.enemyHp<=0){ larvaLog('counter-skip', !!LV, state.over, state.enemyHp); return false; }
  if(larvae.filter(L=>!L.dead).length >= (LV.max||5)){ larvaLog('counter-full'); return true; }
  larvaLog('counter');
  if(LV.spray) larvaSpray(idleEl, LV.spray);
  setTimeout(()=>larvaeSpawn(LV), LV.spawnMs||450);
  return true;
}
/* 清盤：剩下的幼體往最近的一邊快速飄走 */
export function larvaeFlee(){ larvaLog('flee', larvae.length);
  const layer=$('redDots'), W=layer ? layer.clientWidth : 360;
  for(const L of larvae){ if(L.ring){ L.ring.remove(); L.ring=null; } if(L.dead || L.popping) continue; L.dead=true; L.el.style.pointerEvents='none';
    const dx=(L.cx<W/2 ? -1 : 1)*(W*0.7+L.w), dy=-(60+Math.random()*80);
    try{ L.el.animate([{translate:'0 0',opacity:1},{translate:`${dx}px ${dy}px`,opacity:0}],{duration:520+Math.random()*200,easing:'cubic-bezier(.5,0,.9,.6)',fill:'forwards'}); }catch(_){}
    setTimeout(()=>L.el.remove(), 800); }
  larvae=larvae.filter(L=>!L.dead || L.popping);
}
export function larvaeClear(){ larvaLog('clear', larvae.length); for(const L of larvae){ L.el.remove(); if(L.ring) L.ring.remove(); } larvae=[]; larvaSpitting=false; if(larvaRaf){ cancelAnimationFrame(larvaRaf); larvaRaf=0; }
  if(larvaMo){ larvaMo.disconnect(); larvaMo=null; } const w=document.querySelector('.larva-smear'); if(w) w.remove(); }
/* 散骨（ver -2917，Ray 骷髏塚：「攻擊時是散骨高速飛向 VIEWER」；素材＝GPT 同畫風 17 個骨頭 vfx_bone_00～16）：
   從身上（`o`）噴出 n 個，邊轉邊由小變大、朝四周散開飛出畫面 —— 讀起來是朝鏡頭砸過來。 */
function spawnBones(o, n){
  const top=$('top'); if(!top) return; const tr=top.getBoundingClientRect(), vw=innerWidth, vh=innerHeight;
  const x0=tr.left+(o ? o.x : tr.width*0.5), y0=tr.top+(o ? o.y : tr.height*0.45);
  const pool=[...Array(17).keys()].sort(()=>Math.random()-0.5);
  for(let k=0;k<n;k++){
    const a=Math.random()*Math.PI*2, R=Math.hypot(vw,vh)*(0.55+Math.random()*0.25);
    const x1=x0+Math.cos(a)*R, y1=y0+Math.sin(a)*R*0.8, sz=tr.width*(0.16+Math.random()*0.08);
    const el=document.createElement('img'); el.src=asset('vfx_bone_'+String(pool[k%17]).padStart(2,'0')); el.alt='';
    el.style.cssText=`position:fixed;left:0;top:0;width:${sz}px;height:auto;pointer-events:none;z-index:60;`;
    document.body.appendChild(el);
    const r0=Math.random()*360, r1=r0+(Math.random()<0.5?-1:1)*(360+Math.random()*360), dur=240+Math.random()*90, delay=k*12;   /* -2918 Ray：「骨飛快一點」 */
    try{ el.animate([{transform:`translate(${x0-sz/2}px,${y0-sz/2}px) rotate(${r0}deg) scale(0.25)`,opacity:1},
                     {transform:`translate(${x1-sz/2}px,${y1-sz/2}px) rotate(${r1}deg) scale(${(2.4+Math.random()*1.2).toFixed(2)})`,opacity:1}],
                    {duration:dur, delay, easing:'cubic-bezier(.5,0,1,1)', fill:'both'}); }catch(_){}
    setTimeout(()=>el.remove(), dur+delay+30);
  }
}
/* ══ 刮地火花（12-07 Ray 守墓者墓穴突襲型 D：「噴完布往後撤的時候地上要刮出火花」「噴布時也要」）══
   fx `sparks`：`at`＝這一格爪子碰地的位置（片子框的比例座標，可多點），每一把噴 `n` 顆：
   亮白黃的拖尾火花，貼地往兩側＋往鏡頭（畫面下方）噴出，受重力落下、0.25～0.45 秒燒完。
   一張共用的畫布（#top 裡、攻擊圈之下），火花燒完就拆，不常駐（鐵律 10）。 */
let sparkCv=null, sparkP=[], sparkRaf=0;
function groundSparks(pts, n, k){ k=k||1;   // k＝火花放大（粗細、速度、壽命；12-27 聖徒尼莫上彈火花）
  const top=$('top'); if(!top || !pts.length) return;
  const W=top.clientWidth, H=top.clientHeight;
  if(!sparkCv){ sparkCv=document.createElement('canvas'); sparkCv.className='ground-sparks';
    sparkCv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:8;mix-blend-mode:screen;'; top.appendChild(sparkCv); }
  const dpr=Math.min(2, window.devicePixelRatio||1); if(sparkCv.width!==Math.round(W*dpr)){ sparkCv.width=Math.round(W*dpr); sparkCv.height=Math.round(H*dpr); }
  const now=performance.now();
  for(const o of pts) for(let i=0;i<n;i++){
    const side=Math.random()<0.5?-1:1, sp=k*W*(0.6+Math.random()*1.4)/1000;   // 每毫秒移動
    sparkP.push({ x:o.x+(Math.random()-0.5)*W*0.03, y:o.y, vx:side*sp*(0.5+Math.random()*0.8), vy:sp*(0.1+Math.random()*0.6)*(Math.random()<0.7?1:-0.6),
                  t0:now+Math.random()*60, life:(250+Math.random()*200)*Math.sqrt(k), w:(1+Math.random()*1.6)*k });
  }
  if(sparkRaf) return;
  const g=sparkCv.getContext('2d');
  const draw=t=>{
    if(!sparkCv || !sparkCv.isConnected){ sparkP=[]; sparkRaf=0; sparkCv=null; return; }
    g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,W,H); g.lineCap='round';
    sparkP=sparkP.filter(p=>t-p.t0<p.life);
    for(const p of sparkP){ const u=t-p.t0; if(u<0) continue; const k=u/p.life;
      const x=p.x+p.vx*u, y=p.y+p.vy*u+0.0009*H*u*u/1000*1.2, tx=x-p.vx*28, ty=y-(p.vy+0.0018*H*u/1000)*28;
      g.strokeStyle=k<0.2 ? `rgba(255,245,200,${1-k})` : `rgba(255,${Math.round(200-160*k)},${Math.round(90-80*k)},${1-k})`;
      g.shadowColor='rgba(255,150,40,.9)'; g.shadowBlur=6;   // 橘色光暈（白線太冷）
      g.lineWidth=p.w*(1-k*0.5); g.beginPath(); g.moveTo(tx,ty); g.lineTo(x,y); g.stroke(); }
    if(sparkP.length){ sparkRaf=requestAnimationFrame(draw); } else { sparkRaf=0; sparkCv.remove(); sparkCv=null; }
  };
  sparkRaf=requestAnimationFrame(draw);
}
/* ══ 動作段掛的程式特效（ver -2524）══ `fx:[{frame,type}]`，播到那一格觸發。
   · `rubble` ＝ 瓦礫噴襲（Ray：「振翅下拍到底，碎石從瓦礫堆往鏡頭噴」）：畫面下方中央（瓦礫堆）噴出一把碎石，
     由小變大、往四周散開飛出畫面 —— 讀起來是朝鏡頭砸過來。一張 canvas，約 0.9 秒拆掉。 */
/* 空中旋轉的彈匣（`magSpin:{from, ats, to, imgs, size, thin, ms, upMs, hangMs, stepMs, dropMs}`，12-26 A.L.「第4f接入高速轉動的彈匣」「細一點 要有上拋 滯空 落下的位移」）：
   GPT 四格（0/90/180/270°＋旋轉模糊）每 stepMs 換一格＝高速旋轉；位置都是這支片框的比例：
   from（手上）→ 上拋 upMs（減速）到 ats（頂點）→ 滯空 hangMs（微浮）→ 落下（加速）到 to（甩回的手），ms＝落到手上那一刻；之後 dropMs 淡掉。
   thin＝彈匣橫向變細（直的那兩格壓寬、橫的那兩格壓高）。兩顆錯開半圈。 */
function magSpin(f, el){ const top=$('top'); if(!top || !el) return;
  const IM=(f.imgs||[]).map(fxImg), ats=f.ats||[f.at], from=f.from||ats, to=f.to||ats, ms=f.ms||1000, up=f.upMs||ms*0.3, hang=f.hangMs||ms*0.35,
    step=f.stepMs||35, dropMs=f.dropMs||60, sz=f.size||0.25, thin=f.thin||1, t0=performance.now();
  const lerp=(p,q,u)=>[p[0]+(q[0]-p[0])*u, p[1]+(q[1]-p[1])*u];
  const nodes=ats.map(()=>{ const d=document.createElement('img'); d.className='eg-magspin'; d.alt=''; top.appendChild(d); return d; });
  const tick=()=>{ const t=performance.now()-t0;
    if(t>=ms+dropMs || state.over || !el.isConnected){ nodes.forEach(n=>n.remove()); return; }
    const hr=top.getBoundingClientRect(), r=el.getBoundingClientRect(), s=r.width*sz;
    nodes.forEach((d,k)=>{ const fi=(Math.floor(t/step)+k*2)%IM.length, im=IM[fi]; if(im && d.src!==im.src) d.src=im.src;
      let a;
      if(t<up){ const u=t/up; a=lerp(from[k], ats[k], 1-(1-u)*(1-u)); }
      else if(t<up+hang){ const u=(t-up)/hang; a=[ats[k][0], ats[k][1]-0.012*Math.sin(Math.PI*u)]; }
      else { const u=Math.min(1,(t-up-hang)/Math.max(1,ms-up-hang)); a=lerp(ats[k], to[k], u*u); }
      d.style.opacity=t>ms ? (1-(t-ms)/dropMs).toFixed(2) : '1';
      d.style.transform=fi%2 ? `scale(1,${thin})` : `scale(${thin},1)`;
      d.style.width=d.style.height=s.toFixed(1)+'px'; d.style.left=(r.left-hr.left+a[0]*r.width-s/2).toFixed(1)+'px'; d.style.top=(r.top-hr.top+a[1]*r.height-s/2).toFixed(1)+'px'; });
    requestAnimationFrame(tick); };
  tick(); }
function clipFx(f, el){
  if(!f) return;
  if(f.se) SFX.play(asset(f.se), sfxGain(f.se)*(f.vol>0 ? f.vol : 1));   // vol：這一格的音量倍率（12-14 囊冠飛魘撞上畫面的小聲連播）   // 這一格順手放一支音效（ver -2700，巨像飛石：石塊音）
  /* `at:[u,v]`＝噴口在這一格畫面上的比例座標（ver -2700，巨像正拳：飛石從拳頭朝鏡頭飛來）；沒寫＝畫面下方中央的瓦礫堆（-2524 原行為） */
  if(f.type==='brtShot'){ if(state.suckHold && api.brtClash) api.brtClash(); return; }   // BRT：牠這一槍跟玩家的子彈相撞
  if(f.type==='quake'){ if(api.coffinQuake) api.coffinQuake(f.on ? 'clip' : 'clipEnd'); return; }   // 動作全程連震（12-05 守墓者射棺：on 起手、off 收成大餘震）
  if(f.type==='rubble'){ let o=null;
    if(f.at && el){ const top=$('top'), hr=top && top.getBoundingClientRect(), r=el.getBoundingClientRect();
      if(hr && r.width) o={ x:r.left-hr.left+f.at[0]*r.width, y:r.top-hr.top+f.at[1]*r.height }; }
    return spawnRubble(o, f.n, f.speed); }
  /* 地面爆炸衝擊波（12-29 暴走安雅 D）：`foot:[x,y]`＝爆心在立繪畫布上的點、`canvas`＝立繪畫布大小、`size`＝大小倍率、`storm:{ms}`＝半球圓頂一口氣炸到窗外、碎石沿球面上捲 */
  if(f.type==='groundBurst'){ const top=$('top'), eImg=$('enemyImg'), p=eImg && canvasBoxInTop(eImg, { canvas:f.canvas, box:[f.foot[0],f.foot[1],0,0] }); if(top && p) phantomStops.push(groundBurst({ top, back:eImg, front:clipEl||idleEl||eImg, x:p.left, y:p.top, size:f.size||1, storm:f.storm ? { ...f.storm, rocks:lowSpec() ? 240 : 520 } : null })); return; }
  /* 無數紫炎彈（12-29 暴走安雅 A）：`wings:[[x,y]…]`＝兩片翅膀上的發射點（立繪畫布座標）、`n`＝顆數、`ms`＝射多久、`fly`＝飛到鏡頭前要多久 */
  if(f.type==='flameBarrage'){ const top=$('top'), eImg=$('enemyImg'); if(!top || !eImg) return; const w=f.wings.map(q=>canvasBoxInTop(eImg, { canvas:f.canvas, box:[q[0],q[1],0,0] })).filter(Boolean).map(b=>[b.left,b.top]);
    if(w.length) phantomStops.push(flameBarrage({ top, front:clipEl||idleEl||eImg, wings:w, n:Math.round((f.n||260)*(lowSpec() ? 0.5 : 1)), ms:f.ms, fly:f.fly })); return; }
  if(f.type==='violetFlash') return spawnVioletFlash();
  /* 振翅揚塵（ver -3159，Ray：「兩次振翅下方都有塵 塵是由中心往兩側吹飛」）：在牠腳下那條地面線（立繪底緣）從中心炸開、貼地往左右兩邊吹，邊飛邊變大變淡。
     `n`＝團數、`spread`＝往兩側吹多遠（敵人區寬的比例）、`col`＝[r,g,b]、`ms`＝壽命。 */
  if(f.type==='groundDust'){ const top=$('top'), eImg=$('enemyImg'); if(!top) return; const W=top.clientWidth, H=top.clientHeight, hr=top.getBoundingClientRect();
    let ox=W/2, gy=H*0.92; const pr=eImg && eImg.getBoundingClientRect(); if(pr && pr.width){ ox=pr.left-hr.left+pr.width/2; gy=Math.min(H-4, pr.bottom-hr.top-pr.height*0.03); } if(f.at){ ox=W*f.at[0]; gy=H*f.at[1]; }   // at＝直接指定落點（敵窗寬高的比例；出場片落爪）
    const C=(f.col||[176,160,138]).join(','), N=f.n||22, ms=f.ms||1100, sp=f.spread||0.55, SZ=f.size||1, RI=f.rise!=null?f.rise:1;   // size＝團的大小倍率、rise＝往上揚的倍率（12-06 守墓者爪擊地：「煙太大片 只有底部」）
    smoke.groundDust(top, ox, gy, f);   // 畫布（12-18 效能：以前每團一個 blur(7px) 的 DOM，樹寄生龍擊敗一次 94 團 ⇒ 手機卡）
    return; }
  /* 上緣落石（12-03，Ray 王座徘徊者飛走：「上方煙之外還要落碎石」）：敵人區上緣（`x` 附近）掉下一把碎石，受重力往下、邊轉邊掉出畫面。
     `n`＝顆數、`spread`＝左右攤多寬（敵人區寬的比例）、`ms`＝最長演多久。石頭的畫法同 spawnRubble（多邊形＋深描邊）。 */
  if(f.type==='topRubble'){ const top=$('top'); if(!top) return; const W=top.clientWidth, H=top.clientHeight, cv=document.createElement('canvas');
    cv.width=W; cv.height=H; cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:7'; top.appendChild(cv); const cx=cv.getContext('2d');
    const ox=f.x!=null ? f.x : W/2, sp=f.spread||0.9, END=f.ms||3400, rnd=(a,b)=>a+Math.random()*(b-a), rocks=[];
    /* 12-03 Ray：「太假了 稀落掉下 有大有小 有先有後」⇒ 顆數少；大小偏小、偶爾一顆大的（次方分佈）；
       落下時間拉開、越後面越稀（次方分佈的延遲，最晚的拖到 1.6 秒）；大顆掉得快一點、轉得慢一點 */
    for(let i=0;i<(f.n||11);i++){ const big=Math.pow(Math.random(),2.2), r=(2+big*12)*W/390;
      rocks.push({ x:ox+rnd(-0.5,0.5)*W*sp, y:-r*2, vx:rnd(-0.03,0.03)*W/390, vy:rnd(0,0.06)*H/400, g:(0.0015+big*0.0009+rnd(0,0.0004))*H/400,
        r, rot:rnd(0,6.28), vr:rnd(-0.012,0.012)*(1.2-big), c:(70+Math.random()*50)|0, sides:(4+Math.random()*3)|0, d:Math.pow(Math.random(),1.8)*1600 }); }
    const t0=performance.now();
    const tick=now=>{ const t=now-t0; cx.clearRect(0,0,W,H); let alive=0;
      for(const k of rocks){ const a=t-k.d; if(a<0){ alive++; continue; }
        const x=k.x+k.vx*a, y=k.y+k.vy*a+0.5*k.g*a*a; if(y>H+k.r*2) continue; alive++;
        cx.save(); cx.translate(x,y); cx.rotate(k.rot+k.vr*a);
        cx.fillStyle=`rgb(${k.c},${k.c-6},${k.c-12})`; cx.strokeStyle='rgba(20,16,14,.85)'; cx.lineWidth=Math.max(1,k.r*0.14);
        cx.beginPath(); for(let s2=0;s2<k.sides;s2++){ const an=s2/k.sides*6.283, rr=k.r*(0.7+0.3*((s2*37+k.c)%10)/10); s2?cx.lineTo(Math.cos(an)*rr,Math.sin(an)*rr):cx.moveTo(Math.cos(an)*rr,Math.sin(an)*rr); }
        cx.closePath(); cx.fill(); cx.stroke(); cx.restore(); }
      if(alive && t<END) requestAnimationFrame(tick); else cv.remove(); };
    requestAnimationFrame(tick); return; }
  /* 上緣落煙（12-03，Ray 王座徘徊者飛走：「飛出畫面後…上方特效煙」）：敵人區上緣（`x` 那一點附近，沒給就正中）噴出一排煙往下垂、邊散邊淡 ——
     像牠撞上畫面外上方的東西、灰塵從上面落下來。`n`＝團數、`spread`＝左右攤多寬（敵人區寬的比例）、`col`＝[r,g,b]、`ms`＝壽命。 */
  if(f.type==='topSmoke'){ const top=$('top'); if(!top) return; const W=top.clientWidth, H=top.clientHeight;
    const ox=f.x!=null ? f.x : W/2, C=(f.col||[150,140,128]).join(','), N=f.n||24, ms=f.ms||1600, sp=f.spread||0.7;
    smoke.topSmoke(top, ox, f);   // 畫布（12-18）
    return; }
  /* 爆煙（ver -2976，Ray 裂肉獸：「蓄力 然後接程式爆煙遮住敵人區」）：`col`＝[r,g,b]，`n`＝幾團，`ms`＝撐多久；從牠身上炸開、整個敵人區被罩住再慢慢散。 */
  if(f.type==='gasSpray'){ gasLand(curCard()||{}, el); return; }   // A 落下（攻擊圈縮完）才噴毒起霧（12-14 Ray：「攻擊圈沒縮完為什麼就噴毒?」）   // 毒氣噴一口（骨蕨懸刺者 A 落下那一下，12-14）
  if(f.type==='smokeBurst'){ const top=$('top'); if(!top) return; const W=top.clientWidth, H=top.clientHeight, C=(f.col||[214,222,214]).join(','), N=f.n||34, ms=f.ms||2600;
    let ox=W/2, oy=H*0.55; if(el){ const hr=top.getBoundingClientRect(), r=el.getBoundingClientRect(); if(r.width){ ox=r.left-hr.left+r.width*(f.at?f.at[0]:0.5); oy=r.top-hr.top+r.height*(f.at?f.at[1]:0.45); } }
    smoke.smokeBurst(top, ox, oy, f);   // 畫布（12-18）
    return; }
  /* 襲向鏡頭的煙塵風暴（12-03，Ray 王座徘徊者 M 振翅：「振翅應該要風暴特效 現在怎麼是霧？用襲向 viewer 的煙塵」）：
     從牠身上（`at`，預設胸口）往四周噴出土色煙塵團＋細長的風痕，**越飛越快、越飛越大**、衝出畫面邊緣 —— 讀起來是一陣沙塵迎面撲來，
     不是 smokeBurst 那種原地罩住再慢慢散的霧。`n`＝煙塵團數、`streaks`＝風痕數、`col`＝[r,g,b]、`ms`＝單團壽命。 */
  if(f.type==='dustRush'){ const top=$('top'); if(!top) return; const W=top.clientWidth, H=top.clientHeight, C=(f.col||[168,146,116]).join(','), N=f.n||26, S=f.streaks||16, ms=f.ms||520;   // 12-03 Ray：「速度再快點」900→520
    let ox=W/2, oy=H*0.5; if(el){ const hr=top.getBoundingClientRect(), r=el.getBoundingClientRect(); if(r.width){ ox=r.left-hr.left+r.width*(f.at?f.at[0]:0.5); oy=r.top-hr.top+r.height*(f.at?f.at[1]:0.45); } }
    const R=Math.hypot(W,H);
    smoke.dustRush(top, ox, oy, f);   // 畫布（12-18）
    return; }
  /* 槍口火光（ver -2854，賞金獵人：片子沒畫火光，Ray 交代程式補）：`at`＝這一格畫面上槍口的比例座標，`r`＝半徑（框寬的比例）。
     樣子沿用空賊群戰那一顆（`.eg-muzzle`，鐵律 7：火光只有一份配方）。 */
  /* 槍火爆出（12-25 A.L. 重裝尼莫 M「踏步散彈會一次清盤 加入特效槍火爆出覆蓋整個演出窗」）：從槍口（`at`）爆開一團白黃火光，0.12 秒漲滿整個演出區（#top）再淡掉；
     `wipe:true`＝同一拍一口氣清掉整盤（這一支是明寫的例外：M 平常不清盤，12-19 那條照舊）。 */
  if(f.type==='gunBlast'){ const top=$('top'); if(!top) return; const hr=top.getBoundingClientRect(), r=el && el.getBoundingClientRect();
    /* 12-25 A.L.「槍火要有散彈的感覺 短暫致盲這樣就不用R」→「改成槍火跟無數彈孔」：① 槍火＝GPT 的兩張槍火圖（`imgs`，A.L. 挑九宮格第 2、9 張）：第一張在槍口爆開、第二張接著脹大罩住演出區，兩張交替閃（沒載到才退回程式畫的多瓣焰）
       ② 幾十顆彈丸拉成光痕朝鏡頭噴散 ③ 彈丸打到鏡頭：整個演出區冒出無數彈孔（`holes` 個，預畫 4 種存成小畫布再貼，手機不逐顆重畫），撐住再一起褪掉 —— 致盲＝槍火＋滿畫面彈孔（M 片尾回待機藏在後面） */
    const W=hr.width, H=hr.height, at2=pt=>(r && r.width && pt) ? [r.left-hr.left+pt[0]*r.width, r.top-hr.top+pt[1]*r.height] : [W/2, H*0.45];
    const M=(f.ats||[f.at]).map(at2), x=M.reduce((s,m)=>s+m[0],0)/M.length, y=M.reduce((s,m)=>s+m[1],0)/M.length;
    const dpr=Math.min(2, window.devicePixelRatio||1), cv=document.createElement('canvas'); cv.width=W*dpr; cv.height=H*dpr;
    cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:6;'; top.appendChild(cv);
    const cx=cv.getContext('2d'); cx.scale(dpr,dpr); const D=Math.hypot(W,H), N=f.n||46, P=[];
    for(let k=0;k<N;k++){ const a=Math.random()*6.283, sp=0.35+Math.random()*0.9; P.push({ a, sp, w:1.2+Math.random()*2.2, d:Math.random()*25 }); }
    const T0=performance.now(), FLY=f.flyMs||170, HOLD=f.holdMs||420, FADE=f.fadeMs||480, END=FLY+HOLD+FADE, PET=11;
    const flame=(mx,my,R,al,heat)=>{ const g=cx.createRadialGradient(mx,my,0,mx,my,R);   // 一團多瓣槍口焰：火舌長短每幀亂數＝會抖
      g.addColorStop(0,`rgba(255,248,205,${al})`); g.addColorStop(0.1,`rgba(255,222,105,${al})`); g.addColorStop(0.45,`rgba(255,${(130+40*heat)|0},35,${(al*0.95).toFixed(3)})`); g.addColorStop(1,`rgba(210,${(50+30*heat)|0},10,0)`);
      cx.fillStyle=g; cx.beginPath(); const o=Math.random()*6.283;
      for(let i=0;i<PET*2;i++){ const a=o+i*Math.PI/PET, L=i%2 ? R*(0.3+Math.random()*0.15) : R*(0.7+Math.random()*0.3); i ? cx.lineTo(mx+Math.cos(a)*L, my+Math.sin(a)*L) : cx.moveTo(mx+Math.cos(a)*L, my+Math.sin(a)*L); }
      cx.closePath(); cx.fill(); };
    const hole=sd=>{ const S=64, c=document.createElement('canvas'); c.width=c.height=S; const h=c.getContext('2d'), m=S/2;   // 一顆彈孔（中心黑洞＋破口亮緣＋放射裂痕＋一圈蛛網）
      h.lineCap='round'; h.strokeStyle='rgba(235,240,250,.85)'; const K=5+(sd%4);
      for(let i=0;i<K;i++){ const a=sd*1.7+i*6.283/K+Math.random()*0.5, L=m*(0.55+Math.random()*0.45); h.lineWidth=1.2; h.beginPath(); h.moveTo(m,m);
        h.lineTo(m+Math.cos(a+0.15)*L*0.5, m+Math.sin(a+0.15)*L*0.5); h.lineTo(m+Math.cos(a)*L, m+Math.sin(a)*L); h.stroke(); }
      h.lineWidth=0.9; h.beginPath(); for(let i=0;i<=K;i++){ const a=sd*1.7+i*6.283/K, L=m*0.38; i ? h.lineTo(m+Math.cos(a)*L, m+Math.sin(a)*L) : h.moveTo(m+Math.cos(a)*L, m+Math.sin(a)*L); } h.stroke();
      h.fillStyle='rgba(230,235,245,.95)'; h.beginPath(); h.arc(m,m,m*0.2,0,6.283); h.fill();
      h.fillStyle='#120c0a'; h.beginPath(); h.arc(m+0.8,m+0.8,m*0.14,0,6.283); h.fill(); return c; };
    const HS=[0,1,2,3].map(hole), NH=f.holes||150, HL=[];
    for(let k=0;k<NH;k++) HL.push({ x:Math.random()*W, y:Math.random()*H, s:10+Math.random()*Math.random()*44, i:k&3, r:Math.random()*6.283, t:FLY*0.55+Math.random()*FLY*0.9 });
    const tick=now=>{ const t=now-T0; cx.clearRect(0,0,W,H); cx.globalCompositeOperation='source-over';
      const cover = t<FLY+HOLD ? 1 : Math.max(0, 1-(t-FLY-HOLD)/FADE);   // 彈孔撐住再褪
      const F1=f.imgMs||42, fi=(t/F1)|0;   // 12-25 A.L.「槍火各一F就好 直接消失」：兩張槍火各閃一格（24fps 一格＝42ms），之後直接沒有，不淡出
      if(fi<2){ const IM=(f.imgs||[]).map(fxImg).filter(im=>im.complete && im.naturalWidth);
        if(IM.length){ const im=IM[Math.min(fi, IM.length-1)], w=W*(fi ? 1.6 : 1.0), h=w*im.naturalHeight/im.naturalWidth;
          cx.drawImage(im, x-w/2, y-h/2, w, h); }
        else for(const m of M) flame(m[0], m[1], D*(fi ? 0.48 : 0.3), 1, 1); }
      if(t<FLY+60){ cx.globalCompositeOperation='lighter'; cx.lineCap='round';   // 彈丸
        for(const p of P){ const s=Math.max(0,(t-p.d)/FLY); if(s<=0) continue; const e=s*s, r1=D*p.sp*e, r0=r1*0.55, c=Math.cos(p.a), n=Math.sin(p.a);
          cx.strokeStyle=`rgba(255,${200+((p.w*20)|0)},140,${(0.95-0.4*s).toFixed(2)})`; cx.lineWidth=p.w*(1+4*e);
          cx.beginPath(); cx.moveTo(x+c*r0, y+n*r0); cx.lineTo(x+c*r1, y+n*r1); cx.stroke(); } }
      cx.globalCompositeOperation='source-over';   // 彈孔：一顆顆打上來，撐住，再跟著褪
      const ha = t<FLY+HOLD ? 1 : cover;
      if(ha>0.02){ cx.globalAlpha=ha; for(const q of HL){ if(t<q.t) continue; const s=q.s*(t-q.t<40 ? 1.25 : 1); cx.save(); cx.translate(q.x,q.y); cx.rotate(q.r); cx.drawImage(HS[q.i], -s/2, -s/2, s, s); cx.restore(); } cx.globalAlpha=1; }
      if(t<END) requestAnimationFrame(tick); else cv.remove(); };
    requestAnimationFrame(tick);
    if(api.screenShake) api.screenShake('heavy');
    if(f.wipe && api.wipeBoard) setTimeout(()=>api.wipeBoard(undefined, { pause:true }), 40);
    return; }
  if(f.type==='actFx'){ setActFx(f.key); return; }   // 指定「這支片打到那一下」的受擊特效與音效（寫在打到前一格；12-21 尼莫輪射）
  if(f.type==='strike'){ if(!state.over) strikeFx(f.key); return; }   // 打到之後再補一下受擊特效＋音效，不另外扣血（12-21 尼莫輪射後五槍）
  /* 爆頭（12-31 A.L. 單翼米夏退回片：「命中瞬間在額頭噴血花及槍火 慢動作」）：玩家同款槍火＋血花，整組放慢 slow 倍 */
  if(f.type==='headshot'){ const top=$('top'), h=$('fxTop'); if(!top || !h || !el) return; const hr=top.getBoundingClientRect(), r=el.getBoundingClientRect(), z=hr.width/(top.offsetWidth||hr.width)||1; if(!r.width) return;
    const x=r.left+f.at[0]*r.width, y=r.top+f.at[1]*r.height; if(f.gun!==0 && api.muzzleAtPoint) api.muzzleAtPoint(x, y, f.k||2, f.gunSlow||f.slow||1);
    bloodSpray(h, [(x-hr.left)/z/h.clientWidth, (y-hr.top)/z/h.clientHeight], { n:f.n||90, k:f.blood||1, life:f.life||620, slow:f.slow||1 }); return; }
  if(f.type==='muzzle'){ const top=$('top'); if(!top || !el || !f.at) return;
    const hr=top.getBoundingClientRect(), r=el.getBoundingClientRect(); if(!r.width) return;
    const x=r.left-hr.left+f.at[0]*r.width, y=r.top-hr.top+f.at[1]*r.height, R=Math.max(18, r.width*(f.r||0.13));
    if(f.gun==='player'){ if(api.muzzleAtPoint) api.muzzleAtPoint(x+hr.left, y+hr.top, f.k||1); return; }   // 玩家普攻同一份槍火（combat.muzzleBurst）：尼莫雙槍（12-21 A.L.「用玩家同款槍火」）
    const d=document.createElement('div'); d.className='eg-muzzle';
    d.style.cssText=`left:${x-R}px;top:${y-R}px;width:${R*2}px;height:${R*2}px;z-index:6;`;
    top.appendChild(d); setTimeout(()=>d.remove(), 220); return; }
  /* 飛刀（ver -2819，Ray 索菈娜 DM：「飛刀用程式畫」）：從這一格的手（`at`）朝鏡頭擲出 n 把，由小變大、扇形散開、飛出畫面。 */
  if(f.type==='knives'){ let o=null;
    if(f.at && el){ const top=$('top'), hr=top && top.getBoundingClientRect(), r=el.getBoundingClientRect();
      if(hr && r.width) o={ x:r.left-hr.left+f.at[0]*r.width, y:r.top-hr.top+f.at[1]*r.height }; }
    return spawnKnives(o, f.n||3); }
  /* 扣破防值（ver -2925，Ray 顱石堆：「攻擊會減 15% 破防值 HP 也會扣」）：`pct`＝扣掉滿表的幾 %；HP 照一般攻擊扣（不在這裡）。破防值的擁有者是 combat，走它的 setEnergy。 */
  if(f.type==='shatterHalf'){ if(api.shatterHalf) api.shatterHalf(); return; }   // 隨機碎掉一半的格子（12-03 王座徘徊者覺醒態 M）
  if(f.type==='drainBR'){ if(api.setEnergy) api.setEnergy((state.energy||0) - (f.pct||15)); return; }
  /* 貼圖爆光（`burstImg:{img, at:[[u,v]…], flip:[0|1…], size, pivot:[u,v], ms}`，12-27 A.L.「火花的方式不對 換一版更有動漫感」「9號 水平鏡像左右相對」）：
     GPT 畫的硬邊星爆貼在片框比例位置（pivot＝爆心在圖上的位置），flip 的那一顆水平鏡像；彈出放大再淡掉。 */
  if(f.type==='burstImg'){ const top=$('top'); if(!top || !el || !f.img) return; const im=fxImg(f.img), hr=top.getBoundingClientRect(), r=el.getBoundingClientRect(); if(!r.width) return;
    const pv=f.pivot||[0.5,0.5], ms=f.ms||240, w=r.width*(f.size||0.3), h=w*(im.naturalWidth ? im.naturalHeight/im.naturalWidth : (f.aspect||1));
    (f.at||[]).forEach((a,k)=>{ const fl=f.flip && f.flip[k], d=document.createElement('img'); d.className='eg-magspin'; d.alt=''; d.src=im.src;
      const px=fl ? 1-pv[0] : pv[0];
      d.style.cssText=`width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;left:${(r.left-hr.left+a[0]*r.width-px*w).toFixed(1)}px;top:${(r.top-hr.top+a[1]*r.height-pv[1]*h).toFixed(1)}px;transform-origin:${(px*100).toFixed(1)}% ${(pv[1]*100).toFixed(1)}%;`;
      top.appendChild(d); const sx=fl ? -1 : 1;
      d.animate([{transform:`scale(${0.45*sx},0.45)`,opacity:1},{transform:`scale(${1.15*sx},1.15)`,opacity:1,offset:0.3},{transform:`scale(${1.05*sx},1.05)`,opacity:0}],{duration:ms,easing:'ease-out',fill:'forwards'});
      setTimeout(()=>d.remove(), ms+30); }); return; }
  if(f.type==='magSpin') return magSpin(f, el);   // 聖徒尼莫換彈 D：空中高速旋轉的彈匣（12-26 A.L.）
  if(f.type==='reloadSnap'){ if(clipKind==='miss') return;   // 甩回上彈那一格：清盤＋破防值歸零（M 借這支時不清，同 M 不清盤的通則）
    if(api.setEnergy) api.setEnergy(0); if(api.wipeBoard) setTimeout(()=>api.wipeBoard(undefined, { pause:true }), 40); return; }
  if(f.type==='choirChant'){ let o=null;   // 詠唱：音波＋數字淡出慢淡入（ver -2939）
    if(f.at && el){ const top=$('top'), hr=top && top.getBoundingClientRect(), r=el.getBoundingClientRect();
      if(hr && r.width) o={ x:r.left-hr.left+f.at[0]*r.width, y:r.top-hr.top+f.at[1]*r.height }; }
    return choirChant(o, f); }
  if(f.type==='shipCrash') return playShipCrash();
  if(f.type==='boardBlank'){ const cells=[...document.querySelectorAll('#grid .cell')], ms=f.ms||3000, wait=f.delayMs||0;   // 數字盤數字全消失、光退了以後 ms 內逐個隨機淡入恢復（12-03 Ray：「數字恢復要在光退去以後 淡入恢復」）
    cells.forEach(c=>{ c.style.transition='none'; c.style.color='transparent'; c.style.textShadow='none';
      setTimeout(()=>{ c.style.transition='color .45s ease, text-shadow .45s ease'; c.style.color=''; c.style.textShadow=''; setTimeout(()=>{ c.style.transition=''; }, 600); }, wait+Math.random()*ms); }); return; }
  if(f.type==='holyburst') return spawnHolyBurst(Object.assign({}, HITFX.holyburst||{}, f.growMs ? { growMs:f.growMs } : {}, f.fadeMs ? { fadeMs:f.fadeMs } : {}), true);   // 從頭部放光（圓心＝卡上 beamFrom，12-03 覺醒態 A）
  if(f.type==='enemyShake'){ if(!el) return; const top=$('top'), W=top ? top.clientWidth : 300, A=W*(f.amp||0.01), ms=f.ms||400, n=Math.max(4, Math.round(ms/40)), kf=[];   // 敵人自己快速震動（12-03 Ray：「最後一格敵人快速震動」）
    for(let k=0;k<n;k++){ kf.push({ translate:`${((Math.random()*2-1)*A).toFixed(1)}px ${((Math.random()*2-1)*A).toFixed(1)}px` }); } kf.push({ translate:'0 0' });
    el.animate(kf, { duration:ms, easing:'linear', composite:'add' }); return; }   // 船被撞（12-03 空戰撞擊組，隨機一支）
  if(f.type==='sparks'){ const top=$('top'), hr=top && top.getBoundingClientRect(), r=el && el.getBoundingClientRect();   // 刮地火花（12-07）
    const pts=(f.at||[]).map(a=> (hr && r && r.width) ? { x:r.left-hr.left+a[0]*r.width, y:r.top-hr.top+a[1]*r.height } : null).filter(Boolean);
    return groundSparks(pts, f.n||10, f.k); }
  if(f.type==='bloodHand') return stickHand();   // 血手印（12-07 守墓者墓穴突襲型 M）
  if(f.type==='bloodVeil') return bloodVeil();   // 鐵處女血濺（ver -2939）
  if(f.type==='bones'){ let o=null;   // 散骨（ver -2917）
    if(f.at && el){ const top=$('top'), hr=top && top.getBoundingClientRect(), r=el.getBoundingClientRect();
      if(hr && r.width) o={ x:r.left-hr.left+f.at[0]*r.width, y:r.top-hr.top+f.at[1]*r.height }; }
    return spawnBones(o, f.n||12); }
  if(f.type==='shroudCover'){ let o=null;   // 纏布：蓋數字盤（ver -2922，Ray：「m 會附加纏布效果」）
    if(f.at && el){ const top=$('top'), hr=top && top.getBoundingClientRect(), r=el.getBoundingClientRect();
      if(hr && r.width) o={ x:r.left-hr.left+f.at[0]*r.width, y:r.top-hr.top+f.at[1]*r.height }; }
    return coverBoardShroud(o); }
  if(f.type==='silkShot'){ let o=null;   // 噴絲（12-13 骨蕨懸刺者）：`at`＝這一格畫面上腹部尖端的比例座標
    if(f.at && el){ const top=$('top'), hr=top && top.getBoundingClientRect(), r=el.getBoundingClientRect();
      if(hr && r.width) o={ x:r.left-hr.left+f.at[0]*r.width, y:r.top-hr.top+f.at[1]*r.height }; }
    return silkShot(o, f); }
  if(f.type==='seedShot'){ const top=$('top'), hr=top && top.getBoundingClientRect(), r=el && el.getBoundingClientRect(); if(!hr) return;   // 寄生種子（12-15）：從嘴裡朝鏡頭掃射
    flyBy(f.fly||0, 40, f.ms||500);
    return seed.shoot(r && r.width ? [(r.left+f.at[0]*r.width-hr.left)/hr.width, (r.top+f.at[1]*r.height-hr.top)/hr.height] : f.at, f.ms); }
  if(f.type==='seedHit') return seedHit();
  if(f.type==='seedRain') return seedRain(f);
  if(f.type==='figNeg'){ const t=el; if(t){ t.classList.add('fig-neg'); const end=performance.now()+(f.ms||42), iv=setInterval(()=>{ if(!clipT || performance.now()>=end){ clearInterval(iv); t.classList.remove('fig-neg'); } }, 16); } return; }   // 人物也翻負片（12-17 A.L.「斬中那一瞬人物也都負片 直到88格」）；片子被打斷就一起收
  if(f.type==='chainLines') return chainLines(f, el);   // 程式畫的鐵鍊（斜跨全景、捲動；12-27 A.L.「鍊條被裁了 改成用程式 斜跨全景」）
  if(f.type==='coffinSweep') return coffinSweep(f);   // 槍棺沿鐵鍊角度高速掃過敵窗（12-27 A.L. 聖徒尼莫甩鍊 D）
  if(f.type==='riseSlash') return riseSlash(f);   // 刃光由下往上掃過整個畫面 → 全白（12-17 A.L. 夢魘米夏衝臉）
  if(f.type==='bgNeg') return bgNegative(f.ms);   // 敵窗背景紫紅負片（12-17 A.L. 米夏袈裟斬）
  if(f.type==='biteShock') return biteShock.play(f);   // 咬合的水平衝擊（12-15 A.L.，樹寄生龍突襲）
  /* 地上的爪痕（12-15 A.L.「補上爪痕」）：一張與敵窗同框的透明圖，墊在怪後面、地板前面，由近往遠刮出來（ms）；換怪時 playEntryFilm 收掉 */
  if(f.type==='gouge'){ const top=$('top'), im=$('enemyImg'); if(!top || !im) return; const old=$('enGouge'); if(old) old.remove();
    const d=document.createElement('div'); d.id='enGouge'; d.style.cssText=`position:absolute;inset:0;pointer-events:none;background:url("${f.src}") center/cover no-repeat;`; im.parentNode.insertBefore(d, im);
    d.animate([{ clipPath:'inset(98% 0 0 0)' },{ clipPath:`inset(${((f.to!=null?f.to:0.7)*100).toFixed(1)}% 0 0 0)` }],{ duration:f.ms||330, easing:'ease-out', fill:'forwards' }); return; }
  if(f.type==='fgOff'){ const fg=$('enFgCut'); if(fg){ fg.style.visibility='hidden'; setTimeout(()=>{ fg.style.visibility=''; }, f.ms||120); } return; }   // 這一格有東西伸到前景地板前面（嘴尖插地）：前景先收，片子自己裁過
  if(f.type==='shroudBind') return bindBoardShroud(f);   // 綑盤：好幾條布綁滿數字盤、點 10 下才散（12-07 守墓者墓穴突襲型 D）
  if(f.type==='shroudShot'){   // 袖口射布（ver -2919）：`at`＝[[u,v],…] 每個袖口一條
    const top=$('top'), hr=top && top.getBoundingClientRect(), r=el && el.getBoundingClientRect();
    const pts=(f.at||[]).map(a=> (hr && r && r.width) ? { x:r.left-hr.left+a[0]*r.width, y:r.top-hr.top+a[1]*r.height } : null);
    return spawnShroudShot(pts.length ? pts : null); }
  if(f.type==='dust'){ const n=f.n||1; for(let k=0;k<n;k++) setTimeout(()=>spawnGroundDust(f.rate), k*120); return; }   // rate＝散得多快（1＝照舊；尼莫甩鍊用 3，近景撲來前要散掉）   // 地面煙塵（ver -2782，Ray：「用特效加煙塵遮」攻擊接回待機那一下）
  /* 咆哮音波（ver -2784，Ray：背負祭壇者吼叫「要有音波效果，震掉所有格子不計傷」）：從嘴（`at`＝這一格畫面上的比例座標）放出一圈圈音波＋龍吟的衝擊模糊；`wipe`＝震掉整盤換下一盤（同崩岩巨像，不傷敵）。 */
  if(f.type==='roar'){ let o=null;
    if(f.at && el){ const top=$('top'), hr=top && top.getBoundingClientRect(), r=el.getBoundingClientRect();
      if(hr && r.width) o={ x:r.left-hr.left+f.at[0]*r.width, y:r.top-hr.top+f.at[1]*r.height }; }
    spawnSoundwave(o, f.n||4); if(api.roarBlast) api.roarBlast();
    if(f.wipe && clipKind!=='miss' && api.wipeBoard) setTimeout(()=>api.wipeBoard(f.wipe==='hold'), 160); return; }   // wipe:'hold'＝新盤等這支 A 播完才出（12-17 米夏威壓）
  if(f.type==='pressure'){ pressureBlur(f, el); if(f.wipe && clipKind!=='miss' && api.wipeBoard) setTimeout(()=>api.wipeBoard(f.wipe==='hold'), 60); return; }
  if(f.type==='heal'){ if(f.pct>0 && api.healEnemyPct) api.healEnemyPct(f.pct); return; }   // 純回血（不震畫面；12-05 Ray 聖印失效 M＝放 R 回血 10%）
  if(f.type==='shake'){ if(api.screenShake) api.screenShake(f.level); /* level：'heavy'＝重震（12-03 Ray：「撞擊系的攻擊畫面震動都要大一點」） */ if(f.heal>0 && api.healEnemyPct) api.healEnemyPct(f.heal); if(f.wipe && clipKind!=='miss' /* M 不清盤（12-19 A.L.） */ && api.wipeBoard) api.wipeBoard(f.wipe==='hold'); return; }   // wipe＝震掉整盤（'hold'＝新盤等這支 A 播完才出）換下一盤（ver -2694）   // 震畫面＋（可選）敵回血 heal＝最大 HP 比例（ver -2692 崩岩巨像咆哮）
}
/* 紫白光芒（ver -2525，Ray：「暴炎時從中心發出紫白光芒快速籠罩畫面後快速淡出，用首頁的光圈特效來改，外圈改紫色」）：
   首頁那一顆聖光綻放的配方（白核心＋多層羽化），外圈換紫（CSS `--violet-glow`）；從敵人圖的中心發出，
   1 秒蓋滿上半、0.6 秒淡出（只在 #top 裡，不蓋數字面板）。純演出：不清攻擊圈、不擋排程（傷害照動作段的打到那一格）。 */
/* ══ 蓄力（下一發加倍）的特效與提示（ver -2525，Ray：「下一發攻擊會 200% 傷害要有能力提升特效跟提示」）══
   `setEmpowered(n)`：n>1＝上 buff（敵人身上紫色脈動光暈＋一行「下一擊威力 ×n」浮字、名牌旁常駐標記）；0＝收掉。
   擁有者是 combat（state.enemyNextAtkMul），這裡只演。換怪時 setEnemy 收掉。 */
export function setEmpowered(n){
  const top=$('top'); if(!top) return;
  let tag=document.getElementById('enEmpowerTag');
  if(!(n>1)){ top.classList.remove('en-empowered'); if(tag) tag.remove(); return; }
  top.classList.add('en-empowered');
  if(!tag){ tag=document.createElement('div'); tag.id='enEmpowerTag'; top.appendChild(tag); }
  tag.textContent=i18nT('▲ 下一擊威力 ×')+n;
  const pop=document.createElement('div'); pop.className='en-empower-pop'; pop.textContent=i18nT('威力提升！下一擊 ×')+n;
  top.appendChild(pop); setTimeout(()=>pop.remove(), 1500);
}
const VF_GROW_MS=1000, VF_FADE_MS=600;   // ＝ CSS #violetFlash 的 transition（兩邊互指）；ver -2526 Ray「光圈太快了」由 350/400 放慢
function spawnVioletFlash(o){   // o.tone＝色調 class（'orange'）、o.at＝起點在立繪上的比例座標（ver -2759 心魘：從心臟發出）
  const old=document.getElementById('violetFlash'); if(old) old.remove();
  /* ver -2526 Ray「不要遮到數字面板」：關在 #top（上半）裡，座標換成 #top 相對 */
  const top=$('top'); if(!top) return;
  const tr=top.getBoundingClientRect(), el0=idleEl || clipEl || $('enemyImg'), W=tr.width, H=tr.height;
  let cx=W*0.5, cy=H*0.55;
  const at=(o&&o.at)||[0.5,0.55];
  if(el0){ const R=drawnRect(el0, tr); if(R.W>4){ cx=R.L+R.W*at[0]; cy=R.T+R.H*at[1]; } }
  const d=Math.max(90, Math.min(W,H)*0.22), need=2*Math.hypot(Math.max(cx,W-cx), Math.max(cy,H-cy));
  const el=document.createElement('div'); el.id='violetFlash'; el.innerHTML='<div class="vf-glow"></div>';
  if(o && o.tone) el.classList.add(o.tone);
  el.style.left=cx+'px'; el.style.top=cy+'px'; el.style.width=d+'px'; el.style.height=d+'px';
  el.style.setProperty('--vf-scale', (need/d/0.30).toFixed(2));
  top.appendChild(el);
  requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add('grow')));
  setTimeout(()=>el.classList.add('fade'), VF_GROW_MS);
  setTimeout(()=>{ if(el.parentNode) el.remove(); }, VF_GROW_MS+VF_FADE_MS+50);
}
/* ══ 地面揚塵（HITFX base 'dust'，ver -2681，Ray：「受擊效果是地面揚塵」）══
   沿敵人區底緣揚起一叢土灰（樣子借劇情揚煙那一顆 `.dustpuff`，同一份漸層與動畫）。每一顆自己收。 */
function spawnSoundwave(o, n){
  const top=$('top'); if(!top) return;
  const x=o?o.x:top.clientWidth*0.5, y=o?o.y:top.clientHeight*0.3;
  for(let i=0;i<n;i++){
    const el=document.createElement('i'); el.className='soundwave';
    el.style.left=x+'px'; el.style.top=y+'px'; el.style.animationDelay=(i*110)+'ms';
    top.appendChild(el); setTimeout(()=>el.remove(), 1000+i*110);
  }
}
/* 香爐煙（ver -2931）：疊在攻擊圈之上（z10），淡入→停留→慢慢擴散淡出；`fx.ms`＝總長（預設 5000）、`fx.n`＝幾團。 */
function spawnCenserSmoke(fx){
  const dots=$('redDots'), host=dots && dots.parentNode; if(!host) return;
  smoke.censer(host, fx);   // 畫布（12-18）
}
/* ══ 地面揚塵畫在一張畫布上（12-02，Ray：「負祭壇者的 A 跟夢二的鐵甲怪的巨錘都會大 lag 查」）══
   以前每一叢生 14 顆 `.dustpuff` DOM（徑向漸層＋blur 濾鏡＋位移縮放淡出）：背負祭壇者一次 A 有 10 叢＝**140 個帶模糊、在動的圖層**，
   手機的合成器扛不住（鐵衣苦修者巨錘 42 顆、巨像 14 顆）。改成全部畫進 #hitFxLayer 的一張畫布、共用一張預烘的漸層貼圖 ——
   **外觀照抄** style.css 的 `.dustpuff`／`@keyframes dustRise`（同一份漸層色、2px 模糊、0.35→1.55 縮放、0→.95→0 透明、
   cubic-bezier(.22,.7,.35,1) 分段套用、底緣 -10%），亂數與時長也照舊。劇情的揚煙（story.js #storyDust）數量少，照舊用 DOM。 */
const DUST_SPRITE_PX=256;
let dustSprite=null, dustCv=null, dustCtx=null, dustList=[], dustRaf=0;
function dustSpriteGet(){
  if(dustSprite) return dustSprite;
  const S=DUST_SPRITE_PX, c=document.createElement('canvas'); c.width=c.height=S;
  const g=c.getContext('2d');
  /* circle at 50% 55%（大小＝最遠角，CSS 預設）＋ border-radius:50% 的圓形裁切＋ blur(2px)（元素 70～200 px ⇒ 貼圖 256 上約 3.5 px） */
  const cx=S*0.5, cy=S*0.55, R=Math.hypot(0.5, 0.55)*S;
  try{ g.filter='blur(3.5px)'; }catch(_){}
  g.save(); g.beginPath(); g.arc(S/2, S/2, S/2-4, 0, 6.2832); g.clip();
  const gr=g.createRadialGradient(cx, cy, 0, cx, cy, R);
  gr.addColorStop(0,    'rgba(214,199,172,.55)');
  gr.addColorStop(0.45, 'rgba(176,160,136,.34)');
  gr.addColorStop(0.72, 'rgba(150,136,116,0)');
  gr.addColorStop(1,    'rgba(150,136,116,0)');
  g.fillStyle=gr; g.fillRect(0, 0, S, S); g.restore();
  return (dustSprite=c);
}
/* CSS cubic-bezier(.22,.7,.35,1)：給 x 解 t（牛頓法），回 y。 */
function dustEase(x){
  const x1=.22, y1=.7, x2=.35, y2=1;
  const bx=t=>3*(1-t)*(1-t)*t*x1+3*(1-t)*t*t*x2+t*t*t, by=t=>3*(1-t)*(1-t)*t*y1+3*(1-t)*t*t*y2+t*t*t;
  let t=x; for(let i=0;i<6;i++){ const d=(bx(t+1e-4)-bx(t))/1e-4 || 1; t-=(bx(t)-x)/d; t=Math.min(1,Math.max(0,t)); }
  return by(t);
}
function dustTick(now){
  dustRaf=0;
  const host=hitLayer();
  if(!host || !dustCv || !dustCv.isConnected){ dustList=[]; return; }
  const W=host.clientWidth, H=host.clientHeight, dpr=Math.min(2, window.devicePixelRatio||1);
  const cw=Math.round(W*dpr), ch=Math.round(H*dpr);
  if(dustCv.width!==cw || dustCv.height!==ch){ dustCv.width=cw; dustCv.height=ch; }
  dustCtx.setTransform(1,0,0,1,0,0); dustCtx.clearRect(0,0,cw,ch); dustCtx.setTransform(dpr,0,0,dpr,0,0);
  const spr=dustSpriteGet();
  dustList=dustList.filter(p=>now < p.t0+p.d+p.t);
  for(const p of dustList){
    const a=now-p.t0-p.d; if(a<0) continue;
    const u=Math.min(1, a/p.t);
    /* 透明度：0%→18% 由 0 到 .95、18%→100% 回到 0，每一段各套一次曲線（CSS 關鍵影格的計時函式是逐段的） */
    const op = u<0.18 ? 0.95*dustEase(u/0.18) : 0.95*(1-dustEase((u-0.18)/0.82));
    const e=dustEase(u), sc=0.35+(1.55-0.35)*e;
    const cx=p.x*W + p.dx*e, cy=H*1.10 - p.sz/2 + p.dy*e, sz=p.sz*sc;
    dustCtx.globalAlpha=Math.max(0, Math.min(1, op));
    dustCtx.drawImage(spr, cx-sz/2, cy-sz/2, sz, sz);
  }
  dustCtx.globalAlpha=1;
  if(dustList.length) dustRaf=requestAnimationFrame(dustTick);
  else { dustCv.remove(); dustCv=null; dustCtx=null; }
}
function spawnGroundDust(rate){ const q=1/(rate||1);
  const host=hitLayer(); if(!host) return;
  if(!dustCv || !dustCv.isConnected){
    dustCv=document.createElement('canvas'); dustCv.className='dust-cv';
    dustCv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
    host.appendChild(dustCv); dustCtx=dustCv.getContext('2d');
  }
  const now=performance.now();
  for(let i=0;i<14;i++){
    dustList.push({ t0:now, x:(18 + Math.random()*64)/100, sz:70 + Math.random()*130,
      dx:Math.random()*120-60, dy:-60 - Math.random()*140, d:Math.random()*160*q, t:(900 + Math.random()*700)*q });
  }
  if(!dustRaf) dustRaf=requestAnimationFrame(dustTick);
}
function spawnRubble(o, n, speed){
  const top=$('top'); if(!top) return;
  const W=top.clientWidth, H=top.clientHeight, cv=document.createElement('canvas');
  cv.width=W; cv.height=H; cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5';
  top.appendChild(cv); const cx=cv.getContext('2d');
  const ox=o?o.x:W*0.5, oy=o?o.y:H*0.82, rnd=(a,b)=>a+Math.random()*(b-a), rocks=[];
  for(let i=0;i<(n||26);i++){ const ang=o ? rnd(-Math.PI,Math.PI) : rnd(-Math.PI*0.95,-Math.PI*0.05), sp=rnd(0.35,1.1);   // 有噴口＝四面散開（拳頭朝鏡頭撞來，碎石往四周炸開）
    rocks.push({ x:ox+rnd(-W*0.08,W*0.08), y:oy+rnd(-H*0.04,H*0.04), vx:Math.cos(ang)*sp*W/900, vy:Math.sin(ang)*sp*H/900,
      r:rnd(3,9)*W/390, rot:rnd(0,6.28), vr:rnd(-0.02,0.02), g:(60+Math.random()*50)|0, sides:(4+Math.random()*3)|0, d:rnd(0,80) }); }
  const t0=performance.now(), END=900;
  const tick=now=>{ const t=(now-t0)*(speed||1); cx.clearRect(0,0,W,H);   // speed＝整段加速（ver -2701，巨像飛石 Ray：「快一點」）
    /* 一團塵爆墊底 */
    if(t<500){ const q=t/500, rr=W*(0.12+q*0.35), gr=cx.createRadialGradient(ox,oy,0,ox,oy,rr);
      gr.addColorStop(0,`rgba(120,105,95,${(0.55*(1-q)).toFixed(3)})`); gr.addColorStop(1,'rgba(120,105,95,0)');
      cx.fillStyle=gr; cx.beginPath(); cx.arc(ox,oy,rr,0,6.283); cx.fill(); }
    for(const k of rocks){ const a=t-k.d; if(a<0) continue;
      const z=1+a/260;                                   // 往鏡頭飛：越飛越大、越散越開
      const x=ox+(k.x-ox+k.vx*a)*z, y=oy+(k.y-oy+k.vy*a)*z, r=k.r*z*z*0.7;
      if(x<-r*2||x>W+r*2||y<-r*2||y>H+r*2) continue;
      cx.save(); cx.translate(x,y); cx.rotate(k.rot+k.vr*a);
      cx.fillStyle=`rgb(${k.g},${k.g-6},${k.g-12})`; cx.strokeStyle='rgba(20,16,14,.85)'; cx.lineWidth=Math.max(1,r*0.12);
      cx.beginPath(); for(let s=0;s<k.sides;s++){ const an=s/k.sides*6.283, rr=r*(0.7+0.3*((s*37+k.g)%10)/10); s?cx.lineTo(Math.cos(an)*rr,Math.sin(an)*rr):cx.moveTo(Math.cos(an)*rr,Math.sin(an)*rr); }
      cx.closePath(); cx.fill(); cx.stroke(); cx.restore(); }
    if(t<END) requestAnimationFrame(tick); else cv.remove(); };
  requestAnimationFrame(tick);
}
let idleFr=null;
let idleRate=1, idleI=0, idleFreeze=false, idleMul=1, crawlInUntil=0;   // crawlInUntil：爬回進場期間 I 照樣播（12-18 A.L.「爬回要用idle動畫啊」）
   // idleFreeze／idleMul：爬牆的（startWallCrawl）停著凍在第 0 格、爬的時候照爬速加快   // idleRate：子彈時間放慢待機影格（ver -3048，combat.bulletTime 叫 setIdleRate）
/* 待機也可以逐格裁邊（12-16 樹寄生龍；tools/perf/slim_clip.py --crop）：第 idleI 拍＝anim.json 的第 seq[idleI] 格。
   ⚠ 會把待機那一格的 src 抄到別的元素上的怪（編隊 flock、遠影、程式投影）不要裁待機 —— 那幾處只抄圖、不抄 padding。 */
function idlePad(){ if(!idleEl || !idleFr) return; const j=idleJ, i=idleI%idleFr.length;
  framePad(idleEl, j, j && j.seq ? j.seq[i] : i, { width:parseFloat(idleEl.style.width)||0, height:parseFloat(idleEl.style.height)||0 }); }
function runIdle(keep){ clearInterval(idleT); if(!idleEl || !idleFr) return; if(!keep) idleI=0; idleEl.src=idleFr[idleI%idleFr.length].src; idlePad();   // 動作片的裁邊 padding 收掉／換成待機這一格自己的
  idleT=setInterval(()=>{ if(idleFreeze && performance.now()>=crawlInUntil) return; idleI=(idleI+1)%idleFr.length; idleEl.src=idleFr[idleI].src; idlePad(); nearTick(); }, 1000/(((idleJ&&idleJ.fps)||8)*idleRate*idleMul)); }
export function setIdleRate(r){ idleRate=r>0 ? r : 1; if(idleT && !clipT) runIdle(true); }
/* 給 niaura.js：待機片框現在在演出窗的哪裡（含受擊晃動、貼近的縮放）＋這一格的頭。正在播別的片（還是自帶氣浪的舊片）回 null ⇒ 程式那一層淡掉 */
let niOn=false, niLast=null, niBlind=false;   // niBlind＝手擋著臉（接彈），眼光先收   // 動作片登記表寫 `niFrom`＝從第幾拍起法環／氣浪回來（收刀段已站在待機位）；位置用最後一次待機的
function niPose(){ const el=idleEl, t=$('top'); if((clipT||downFor) && niLast && idleJ && idleJ.aura && idleJ.aura.keep) return { ...niLast, op:el ? +getComputedStyle(el).opacity : 0 }; if(clipT && niOn && niLast) return niBlind ? { ...niLast, aura:{ ...(niLast.aura||{}), eyes:[] } } : niLast; if(!clipT) niOn=false; if(!el || !idleJ || !t || clipT || !el.isConnected) return null; const cs=getComputedStyle(el); if(cs.visibility==='hidden') return null;
  const a=el.getBoundingClientRect(), b=t.getBoundingClientRect(), z=b.width/(t.offsetWidth||b.width)||1, H=idleJ.head; const q={ l:(a.left-b.left)/z-t.clientLeft, t:(a.top-b.top)/z-t.clientTop, w:a.width/z, h:a.height/z, op:+cs.opacity, head:H && H[idleI%H.length] }; const U=idleJ.aura, bx=idleJ.box;
  if(U && U.frame && bx){ const F=U.frame, kx=q.w/bx[2], ky=q.h/bx[3]; q.l+=(F[0]-bx[0])*kx; q.t+=(F[1]-bx[1])*ky; q.w=F[2]*kx; q.h=F[3]*ky; q.aura=U; }   // 片框跟調整頁那個不同：換算回去（12-18 新站姿）
  niLast={ ...q, head:H && H[0] }; return q; }
function stopIdleLoop(){ phantomKill(); niAura.stop(); catchClear(); niBlind=false; farKill(); downFor=null; downNear=false; if(nearAnim){ try{ nearAnim.cancel(); }catch(_){} nearAnim=null; } clearInterval(idleT); idleT=0; clearTimeout(clipT); clipT=0; clipKind=null; dropActQ(); if(clipEl){ clipEl.remove(); clipEl=null; } idleFr=null; if(idleEl){ idleEl.remove(); idleEl=null; }
  const e=$('enemyImg'); if(e && e.style.visibility==='hidden' && !document.querySelector('#top .en-fall')) e.style.visibility=''; }
/* 片子播完回待機（12-08）：片子若是播在 clipEl 上（開播時待機層還沒建好），回待機那一刻收掉它，並把藏著等的待機層亮出來 —— 不收的話 clipEl 停在最後一格＝靜態殘圖。 */
function idleTakeover(){ if(clipEl && clipEl!==idleEl){ clipEl.remove(); clipEl=null; } if(idleEl && idleEl.dataset.waitClip){ delete idleEl.dataset.waitClip; idleEl.style.visibility=''; } }
let idleTok=0;   // 12-05：startIdleLoop 連叫兩次時，兩個 loadClip 都會回來各生一張 .en-idle ⇒ 舊的那張沒人收、停在畫面上（守墓者・聖印失效 實測）。只認最後一次。
function startIdleLoop(dir){
  stopIdleLoop();
  const key=state.currentEnemyKey, tok=++idleTok;
  /* 走 loadClip（ver -3064）：戰前預載過的話這裡直接命中，門一開待機就在動。 */
  loadClip(dir).then(c=>{
    const j=c && c.j, fr=c && c.fr && (j.seq ? j.seq.map(i=>c.fr[i]) : c.fr);   // anim.json 的 `seq`＝第幾拍播第幾格（停格用同一張圖，不重複存也不重複解碼；tools/anim/deliver_idle_seq.py，12-15）
    if(!j || !fr || state.currentEnemyKey!==key || tok!==idleTok) return;
    {
      const eImg=$('enemyImg'), r=canvasBoxInTop(eImg, j); if(!r) return;
      if(idleEl){ idleEl.remove(); idleEl=null; }
      const el=document.createElement('img'); el.className='en-idle'; el.alt='';
      el.style.left=r.left+'px'; el.style.top=r.top+'px'; el.style.width=r.width+'px'; el.style.height=r.height+'px';
      el.src=fr[0].src; eImg.after(el); idleEl=el; idleJ=j; idleFr=fr; eImg.style.visibility='hidden'; applyFar();
      if(j.fx==='niAura') niAura.start($('top'), eImg, niPose, lowSpec());   // 法環／氣浪由程式畫、跟著頭（anim.json 的 `head`）；stopIdleLoop 收
      if(clipT && clipEl && clipEl!==el){ el.style.visibility='hidden'; el.dataset.waitClip='1'; }   // 12-08 Ray「變身以後靜態殘圖留在畫面」：片子先開了自己的 clipEl 在播（待機層那時還沒建好）⇒ 新待機層先藏著，片子播完由 idleTakeover 接手並收掉 clipEl
      if(!clipT) runIdle();   // 攻擊動畫正在演就等它演完再接（它收尾會叫 runIdle）
    }
  }).catch(()=>{});
}
/* ══ 浪花雲浪（ver -2859～-2862）已撤（ver -2863，Ray：「浪花太密 造成程式雲一直出」「浪可以有 但是不能有裁切線」）══
   改成素材端處理：空賊船 4／5 號待機的浪花底部（生成畫框切出的水平直線）只在浪花遮罩上羽化 14px，交 `…_idle_*_fade/`。
   splash.json／splash_mask.webp 留在原資料夾（動畫線的資料），程式不再讀。 */

/* ══ 空戰的視差背景（ver -2444，Ray：「我想做出機戰那樣的背景效果」）══════════════════════════════
   敵卡寫 `sky:'<鍵>'` ⇒ #top 裡鋪 `tuning.skyBattle[鍵]` 的四層（由底至上）：
     base（不透明、水平無縫、最慢）→ mid（alpha、無縫、較快）→【敵人】→ 近景樹（單根，每 10~12 秒從右往左一閃而過，蓋在敵人之上）
     ＋程式跑的落葉／綠光點（Ray：「葉子另外用程式跑」）。世界往左捲＝龍往右飛（龍頭朝右）。
   ⚠ 一個 rAF 推全部（捲動、近景樹、落葉），換敵／結束一律走 stopSkyBattle（鐵律 8；combat.stopAll 也叫）。 */
/* ══ 戶外空戰的天空：分層橫向 loop 緩平移（ver -2467／-2468，Ray：「把空戰的背景改成橫軸 loop 緩平移」
   「戶外空戰，古城站不用改」「要分層平移，像古城戰那樣」）══
   卡上的 `bg` 是 `sky_*` 那一族、而且卡上沒有 `sky`（古城走自己那一套四層視差＋龍的攻擊演出，不吃這一條）：
   · `tuning.skyPan[bg名]` 有寫 ⇒ 照它的 `layers`（由底至上；每層 `src`／`sec`＝捲過一張圖幾秒／`fixed`＝不捲（月亮）／`mirror`＝圖本身不無縫時用「原圖＋鏡像」接）
     分層捲動，**最底一層在敵人後面、`front:true` 的層蓋在敵人前面**。
   · 沒寫（分層圖還沒交）⇒ 退回整張圖「原圖／鏡像」交替、90 秒一輪（-2467）。
   每一層是一條四張的長條往左走一半＝一輪（無縫）。⚠ 每次 setEnemy 都明確設一次（null＝拆掉）。 */
/* 分層天空有哪幾層（setSkyPan 鋪、preloadBattleCard 先暖，同一支）。 */
function skyPanLayers(nm, url){
  const cfg=((GAME_CONFIG.tuning||{}).skyPan||{})[String(nm).toLowerCase()];
  return cfg ? cfg.layers.map(L=>({ ...L, src:L.src+assetVer(L.src) })) : [{ src:url, sec:45, mirror:true }];
}
function setSkyPan(nm, url){
  const top=$('top'); if(!top) return;
  const old=[...top.querySelectorAll(':scope > .sky-pan')], key=nm ? nm+'|'+url : '';
  if(old.length && old[0].dataset.key===key) return;
  old.forEach(e=>e.remove());
  if(!nm) return;
  const layers=skyPanLayers(nm, url);
  const eImg=$('enemyImg'), vig=$('topVignette');
  layers.forEach((L,li)=>{
    const el=document.createElement('div'); el.className='sky-pan'+(L.front?' front':'')+(L.fixed?' fixed':''); el.dataset.key=key;
    el.style.animationDuration=((L.sec||45)*2)+'s';   // sec＝捲過一張圖的秒數；長條一輪走兩張
    if(L.fixed){ const im=document.createElement('img'); im.alt=''; im.src=L.src; el.appendChild(im); }   // 不捲的層（月亮：世界觀固定不動）；對位同原圖的 center/cover
    else for(let i=0;i<4;i++){ const im=document.createElement('img'); im.alt=''; im.src=L.src; if(L.mirror && i%2) im.className='mir'; el.appendChild(im); }
    if(L.front) top.insertBefore(el, vig||null);
    else top.insertBefore(el, li===0 ? top.firstChild : ($('enemyShadow')||eImg));
  });
}
let sky=null;
/* 擊敗之後捲動背景照捲、調色照舊、不換回卡上的圖（12-15 A.L.：「飛行敵被擊敗也不要停止地圖捲動 更不要拿掉調色 也不要換成其他圖」）：
   倒下那一刻只記一筆 dying，打贏的 stopAll 就不拆它；真的收掉在 combat.killBattleFrame（交還畫面／閉棺後）與下一場換背景。 */
export function skyHold(){ if(sky) sky.dying=true; }
export function stopSkyBattle(force){
  if(!sky) return;
  /* 龍正在斜墜（deathFx:'skyfall'）時，打贏的 stopAll 不要當場拆背景（ver -2459，Ray：「背景不要黑掉」）——
     視差背景陪牠一起演到閉棺蓋上才收；換怪／重開（setSkyBattle）一律 force 立刻收。 */
  if(!force && sky.dying) return;
  cancelAnimationFrame(sky.raf);
  if(!force && sky.still){ const t=$('top'), u=sky.still(); if(t && u) t.style.backgroundImage=`url("${u}")`+(sky.C.water ? `,url("${sky.C.water.src}")` : ''); }   // 戰敗：捲動層收掉後，上半留當下那一段（空戰時 #top 不掛底圖，12-16）
  for(const el of sky.els) el.remove();
  clearTimeout(sky.showT);
  const top=$('top'); if(top) top.classList.remove('sky-on');
  const eImg=$('enemyImg'); if(eImg) eImg.style.opacity = sky.defeated ? '0' : '';   // 戰敗收掉時龍維持藏著（ver -2460）
  sky=null;
}
/* 空戰玩家戰敗（ver -2460，Ray：「被龍攻擊敗，畫面上不要留龍」）：龍本體藏起來，衝出去的那條照舊飛出畫面，攻擊演出收尾也不再把牠淡回來。
   combat.lose 呼叫；不是空戰（沒有 sky）就什麼都不做。 */
export function skyDefeatHide(){
  if(!sky) return;
  sky.defeated=true;
  for(const el of [idleEl, $('enemyImg')]) if(el){ el.style.transition='opacity .3s'; el.style.opacity='0'; }
}
/* 這一隻用哪一套視差背景：卡上的 `sky` 優先；從地下古城交棒來的（state.ucRoom）一律用 undercity 那一套（換成那一間的底圖，-3423） */
/* 固定遭遇的怪（卡上 `ucHome`：螢光蟲后 13、骨蕨懸刺者 6）戰鬥背景一律用自己那一間（12-14 Ray：「為什麼星孔間有樹蔓」——
   追擊途中被追到別的腔室／通道才撞上，交棒帶的腔室號就不是牠那一間，沒有底圖的號碼會退回最終腔室那張有樹蔓的）。 */
/* ══ 長捲軸切段（12-16 效能副理，Ray「背景也要瘦」）══ 整條約 9400×1024＝解碼 37 MB，畫面上同時只看得到約一成。
   config 的 rooms 那一間寫 `tiles:{ n, w }` ⇒ 檔案是 tiles/uc_room_<間>_t<k>.webp（tools/perf/tile_strip.py 切的，每段右邊多帶 4 欄墊接縫），
   只把畫面上的那幾段＋捲動方向的下一段掛在 DOM，捲過去就拆。段界一律 floor(k*w/n)，與切圖工具同一條式子。 */
const STRIP_PAD=4;
function stripTile(R, k){ const n=R.tiles.n, w=R.tiles.w, i=((k%n)+n)%n, x0=Math.floor(i*w/n), x1=Math.floor((i+1)*w/n);
  const src=R.src.split('?')[0].replace(/([^/]+)\.webp$/, 'tiles/$1_t'+i+'.webp');
  return { src:src+assetVer(src), left:Math.floor(k/n)+x0/w, width:(x1-x0+STRIP_PAD)/w }; }   // left／width 的單位＝整條的寬
function stripLayer(host, R, dir){   // 回傳 (offset, bw, H, W)：offset＝捲過的像素（一直累加，帶正負）
  const live=new Map(); host.style.willChange='transform';
  return (off, bw, H, W)=>{ const tw=bw/R.tiles.n, a=Math.floor(off/tw), b=Math.floor((off+W)/tw), lo=dir<0 ? a-1 : a, hi=dir<0 ? b : b+1;
    for(const [k,im] of live) if(k<lo || k>hi){ im.remove(); live.delete(k); }
    for(let k=lo;k<=hi;k++){ let im=live.get(k); const T=stripTile(R,k);
      if(!im){ im=document.createElement('img'); im.alt=''; im.decoding='async'; im.src=T.src; im.style.cssText='position:absolute;top:0;max-width:none;pointer-events:none;'; host.appendChild(im); live.set(k,im); im._bw=0; }
      if(im._bw!==bw || im._h!==H){ im._bw=bw; im._h=H; im.style.left=(T.left*bw)+'px'; im.style.width=(T.width*bw)+'px'; im.style.height=H+'px'; } }
    host.style.transform=`translateX(${-off}px)`; }; }
/* 開門那一刻要看得到的那幾段（preloadBattleCard 先暖）：卡上／交棒的那一間；不是切段的那一套回 null。 */
function stripFirst(en){ const C=((GAME_CONFIG.tuning||{}).skyBattle||{}).undercity, m=String((en && en.bg)||'').match(/uc_room_(\d+)/), R=C && C.rooms && (C.rooms[ucRoomOf(en)] || (m && C.rooms[m[1]]));
  return R ? (R.tiles ? (en.skyDir===-1 ? [0,-1] : [0,1]).map(k=>stripTile(R,k).src).concat(R.water ? [R.water.src] : []) : []) : null; }
function ucRoomOf(en){ return (en && en.ucHome) || state.ucRoom || 0; }
function skyKeyOf(en){ return en ? (en.sky || (ucRoomOf(en) ? 'undercity' : null)) : null; }
export function restoreSkyBattle(){ const en=(GAME_CONFIG.enemies||{})[state.currentEnemyKey]; setSkyBattle(skyKeyOf(en)); }
function setSkyBattle(key){
  stopSkyBattle(true);
  { const e0=$('enemyImg'); if(e0) e0.style.opacity=''; }   // 上一場空戰戰敗藏起來的龍（skyDefeatHide，ver -2460）；這一場是空戰的話下面會再藏
  let C=key && ((GAME_CONFIG.tuning||{}).skyBattle||{})[key]; if(!C) return;
  /* 卡上 `skyDir:-1`（12-12 Ray 吸根蚊：「背景的捲動方向錯了 要跟怪的頭朝向相反」）：頭朝左的怪＝世界往右捲（底圖／中景／近景樹／落葉／光點全部反向）；不寫＝往左捲（龍頭朝右） */
  const DIR=((curCard()||{}).skyDir===-1) ? -1 : 1;
  /* 地下古城：底圖換成「最後進過的那一間」（-3423，Ray：「把各腔室都生空戰背景然後接上」）——
     飛行頁交棒時帶來（state.ucRoom，腔室編號）；C.rooms 有那一間的圖就換底圖，中景樹／近景樹照舊（龍的攻擊演出靠近景樹遮）。
     沒有那一間（地下都市、還沒生的）＝原本那張 */
  let ucR=ucRoomOf(curCard());
  /* ⚠ 樹蔓只准出現在最終腔室 10 地下都市（Ray 講過多次：「只有最後的地下都市腔室有樹蔓」）。
     其他號碼沒有自己的空戰底圖（1 入口、15 出口、沒帶到號碼…）一律不准退回那張有樹蔓的：改用敵卡 bg 那一間（uc_room_N），再沒有就 16。 */
  if(C.rooms && ucR!==10 && !C.rooms[ucR]){ const m=String((curCard()||{}).bg||'').match(/uc_room_(\d+)/), n=m ? (m[1]|0) : 0; ucR=(n && n!==10 && C.rooms[n]) ? n : 16; }
  let U=null;   // 那一間的調整值（預設 ＋ script/uc_sky_tune.js，編輯頁 tools/uc_sky_edit.html；畫法在 modules/ucsky.js）
  if(C.rooms && ucR && C.rooms[ucR]){ const R=C.rooms[ucR]; U=ucTune(C.props, R, UC_SKY_TUNE[ucR]);
    /* 長條（-3424，Ray：「單張接圖不行 要好幾張接一起 不然重復太快」）：{src, aspect}＝好幾張接成一條；
       捲動速度不變（一張的寬走 baseSec 秒），所以一圈的秒數照長條比例拉長 */
    if(typeof R==='string') C={ ...C, base:R };
    else if(R.black) C={ ...C, base:null, black:true, bugs:R.bugs||{} };   // 黑幕＋發光蟲（13 星孔廳，見 config 的 rooms 註解）
    else C={ ...C, base:R.src, baseAspect:R.aspect, baseSec:C.baseSec*R.aspect/(C.aspect||1.5)/U.bs, strip:R.tiles ? R : null };
    /* 樹蔓只在最終腔室（12-13 Ray：「只有最終腔室的空戰背景有樹蔓」「不要有樹蔓」）：換了腔室底圖的每一間都不放中景樹／近景樹／落葉 ——
       只捲那一間的底圖。最終腔室（10 地下都市）沒有自己的底圖，照舊走上面那一套（含樹蔓）。 */
    C={ ...C, wall:true };
    /* 前後景件（12-14 Ray：「其他腔室要視3D狀況放石柱之類的前後景」）：那一間寫了 `props` ⇒ 中景改捲那一間的三件（畫在 sky-props 畫布上），
       近景剪影改用同三件（照件的長寬比、壓成剪影），近景的節奏與龍的攻擊演出照舊。件與數值在 config 的 `skyBattle.undercity.props` */
    if(R.props && C.props){ const P=C.props, urls=['a','b','c'].map(k=>`${P.dir}uc_prop_${ucR}_${k}.webp`);
      C={ ...C, prop:{ full:R.props==='full', urls }, near:urls, nearScale:U.near.s, nearEvery:[U.near.e*0.9,U.near.e*1.1], nearSweep:U.near.w, nearOn:U.near.on }; }
    if(U.br<1) C={ ...C, dim:U.br };            // 底圖壓暗
    if(U.fog.on) C={ ...C, miasma:U.fog };      // 底部的霧（6 瘴氣、8 黑霧）
    if(R.fall) C={ ...C, fall:R.fall };
    if(R.water) C={ ...C, water:R.water };
    if((U.cv>0 || U.far<1) && R.tiles) C={ ...C, curve:U.cv||0.01, far:U.far }; }       // 置中不捲的瀑布（12）
  const top=$('top'), eImg=$('enemyImg'), vig=$('topVignette'); if(!top || !eImg) return;
  const mk=(cls,before)=>{ const d=document.createElement('div'); d.className='sky-l '+cls; top.insertBefore(d,before); return d; };
  const base=mk('sky-base', top.firstChild), mid=mk('sky-mid', $('enemyShadow')||eImg);
  if(C.black){ base.style.background='#000'; mid.style.display='none'; }
  else { if(!C.strip) base.style.backgroundImage=`url("${C.base}")`; if(!C.wall) mid.style.backgroundImage=`url("${C.mid}")`; }
  /* 水面不捲（12 裂光側室，12-16 Ray）：長條的水那一塊是透明的，靜止的水墊在捲動層底下（tools/uc_water_still.py） */
  const wat=C.water ? mk('sky-base', base) : null; if(wat) wat.style.background=`url("${C.water.src}") center bottom / auto ${C.water.h*100}% repeat-x`;
  let strip=null;
  if(C.strip && C.curve){ const cv=document.createElement('canvas'); cv.style.cssText='position:absolute;inset:0;width:100%;height:100%'; base.appendChild(cv);   // 有弧度的底圖（12）
    const draw=curveLayer(i=>stripTile(C.strip,i).src, C.strip.tiles.n, C.strip.tiles.w);
    let half=0; strip=(off,bw,H,W)=>{ const D=Math.min(1.5,window.devicePixelRatio||1), w=Math.round(W*D), h=Math.round(H*D), re=cv.width!==w || cv.height!==h; if(re){ cv.width=w; cv.height=h; } else if((half^=1)) return;   // 12-18 效能（A.L.「瀑布戰鬥背景太吃效能」）：弧面底圖 30fps、解析度上限 1.5 倍
      const g=cv.getContext('2d'); g.setTransform(D,0,0,D,0,0); g.clearRect(0,0,W,H); draw(g,W,H,off,bw,C.curve,DIR,C.far); }; }
  else if(C.strip) strip=stripLayer(base, C.strip, DIR);
  if(strip) top.style.backgroundImage='';   // 上一次收掉時留的那一段（stopSkyBattle）：捲動層接手就放掉
  /* 壓暗改蓋一片黑（12-16）：brightness(k)＝蓋 1−k 的黑，顏色相同；濾鏡掛在捲動層上手機每一禎都要重算 */
  let dimEl=null; if(C.dim){ dimEl=mk('sky-base', base.nextSibling); dimEl.style.background=`rgba(0,0,0,${1-C.dim})`; }
  if(C.wall) mid.style.display='none';   // 腔室底圖那幾間：只捲底圖，不放中景樹蔓
  /* 前後景件的中景：一張畫布（同中景的層次：在怪的影子之下），三件原色壓暗，隨機間距往同一方向捲 */
  let pcv=null, qcv=null, pill={}, fall=null, fcv=null;
  if(C.prop){ pcv=document.createElement('canvas'); pcv.className='sky-l sky-mid sky-props'; top.insertBefore(pcv, $('enemyShadow')||eImg);
    const im=C.prop.urls.map(u=>{ const i=new Image(); i.src=u; return i; });
    for(const k of ['back','mid','front']) if(U[k].on) pill[k]=pillarLayer(im, C.prop.full);
    if(C.fall){ fall=fallLayer(); fcv=document.createElement('canvas'); fcv.className='sky-l sky-mid'; top.insertBefore(fcv, pcv.nextSibling); } }
  const near=document.createElement('img'); near.className='sky-near'; near.alt=''; top.insertBefore(near, vig||null);
  if(pill.front){ qcv=document.createElement('canvas'); qcv.className='sky-leaves'; top.insertBefore(qcv, near); }
  if(C.prop) near.style.filter=`brightness(${U.near.b})`;   // 近景＝剪影
  const lv=document.createElement('canvas'); lv.className='sky-leaves'; top.insertBefore(lv, vig||null);
  top.classList.add('sky-on');
  /* 靜態立繪不露面（ver -2445，Ray：「為什麼你是用靜態圖？有動圖啊」）：待機動畫 48 格要約一秒才載齊，
     那一秒畫面上站的是靜態圖 ⇒ 空戰時先藏著，待機層一上來就是它（startIdleLoop 自己會把靜態圖 visibility 收掉）；
     4 秒還沒載到（抓不到動檔）才把靜態圖放出來，不然畫面上就沒有龍了。 */
  eImg.style.opacity='0';
  const showT=setTimeout(()=>{ if(!idleEl && eImg) eImg.style.opacity=''; }, 4000);
  const nearImgs=C.near.map(u=>{ const im=new Image(); im.src=u; return im; });
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const leaves=Array.from({length:C.wall ? 0 : (C.leaves||40)},()=>({ x:Math.random(), y:Math.random(), z:rnd(0.3,1), r:Math.random()*6.28, w:rnd(-1,1), g:Math.random()<0.25 }));
  /* 發光蟲（黑幕那幾間）：三層視差（z 越大越近：越大、越亮、捲得越快），大小不一、各自慢慢明滅；偏黃。
     光暈先畫成一張小圖（徑向漸層一次），每一隻只是縮放貼上 —— 手機上一禎一百多隻也不必逐隻建漸層。 */
  let bugs=null, glow=null;
  if(C.bugs){ glow=document.createElement('canvas'); glow.width=glow.height=64; const g=glow.getContext('2d'), gr=g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,246,200,1)'); gr.addColorStop(0.12,'rgba(255,226,120,0.95)'); gr.addColorStop(0.35,'rgba(255,196,70,0.35)'); gr.addColorStop(1,'rgba(255,170,40,0)');
    g.fillStyle=gr; g.fillRect(0,0,64,64);
    bugs=Array.from({length:C.bugs.n||150},()=>{ const z=Math.random()<0.6?rnd(0.15,0.4):Math.random()<0.75?rnd(0.4,0.75):rnd(0.75,1);
      return { x:Math.random(), y:Math.pow(Math.random(),1.5)*0.95, z, s:rnd(0.7,1.4)*(Math.random()<0.08?1.8:1), ph:Math.random()*6.283, f:rnd(0.4,1.2) }; }); }
  for(const c of [pcv,qcv,fcv]) if(c){ c.style.width='100%'; c.style.height='100%'; }   // 畫布開到裝置像素，顯示大小＝框
  sky={ C, showT, els:[base,mid,near,lv].concat([pcv,qcv,fcv,wat].filter(Boolean), dimEl ? [dimEl] : []), raf:0, t0:performance.now(), last:performance.now(), nearAt:(C.wall && !(C.prop && U.near.on)) ? Infinity : performance.now()+rnd(3,6)*1000, nearT:-1, nearPause:false, lunge:null };
  sky.still=()=>{ if(!C.strip) return C.base; const H=top.clientHeight, bw=H*C.baseAspect, off=DIR*(performance.now()-sky.t0)/1000/C.baseSec*bw; return stripTile(C.strip, Math.floor((off+top.clientWidth/2)/(bw/C.strip.tiles.n))).src; };
  const tick=now=>{
    if(!sky) return;
    let dt=Math.min(now-sky.last,60); sky.last=now;
    const H=top.clientHeight, W=top.clientWidth, tw=H*(C.aspect||1.5), t=(now-sky.t0)/1000;
    const bw=H*(C.baseAspect||C.aspect||1.5);   // 底圖一圈的寬（長條＝好幾張接起來）
    if(strip) strip(DIR*t/C.baseSec*bw, bw, H, W);
    else { base.style.backgroundSize=`${bw}px ${H}px`; base.style.backgroundPositionX=`${-DIR*((t/C.baseSec)%1)*bw}px`; }
    if(!C.wall){ mid.style.backgroundSize=`${tw}px ${H}px`; mid.style.backgroundPositionX=`${-DIR*((t/C.midSec)%1)*tw}px`; }
    if(pcv){ const DPR=Math.min(2, window.devicePixelRatio||1);
      if(pcv.width!==Math.round(W*DPR) || pcv.height!==Math.round(H*DPR)){ pcv.width=Math.round(W*DPR); pcv.height=Math.round(H*DPR); }
      const g=pcv.getContext('2d'); g.setTransform(DPR,0,0,DPR,0,0); g.clearRect(0,0,W,H);
      const v=bw/C.baseSec;   // 底圖每秒幾像素
      for(const k of ['back','mid']) if(U[k].on && pill[k]) pill[k](g, W, H, DPR, U[k], v, dt/1000, DIR);
      if(fall){ sky.fallDt=(sky.fallDt||0)+dt; const FD=Math.min(1.5,DPR), fw=Math.round(W*FD), fh=Math.round(H*FD), re=fcv.width!==fw || fcv.height!==fh;   // 12-18 效能：瀑布 30fps、上限 1.5 倍、畫布只在尺寸變時重配（原本每一幀 width= 重配一次）
        if(re){ fcv.width=fw; fcv.height=fh; } if(re || (sky.fallTick^=1)){ const f=fcv.getContext('2d'); f.setTransform(FD,0,0,FD,0,0); f.clearRect(0,0,W,H); fall(f, W, H, sky.fallDt/1000, U.fall.b, U.fall); sky.fallDt=0; } } }
    if(qcv){ const DPR=Math.min(2, window.devicePixelRatio||1);   // 怪前面那一層石柱
      if(qcv.width!==Math.round(W*DPR) || qcv.height!==Math.round(H*DPR)){ qcv.width=Math.round(W*DPR); qcv.height=Math.round(H*DPR); }
      const g=qcv.getContext('2d'); g.setTransform(DPR,0,0,DPR,0,0); g.clearRect(0,0,W,H); pill.front(g, W, H, DPR, U.front, bw/C.baseSec, dt/1000, DIR); }
    /* 近景樹：每 nearEvery 秒挑一根，從右往左掃過（攻擊演出期間暫停，結束後重新排） */
    /* （攻擊演出那一根由 onAssaultLand 直接刷） */
    if(!sky.nearPause && sky.nearT<0 && now>=sky.nearAt){ const im=nearImgs[(Math.random()*nearImgs.length)|0]; near.src=im.src; sky.nearT=now; }
    if(sky.nearT>=0){ const k=(now-sky.nearT)/(C.nearSweep*1000), ns=C.nearScale||1, nh=H*ns, nw=nh*((C.prop && near.naturalWidth) ? near.naturalWidth/near.naturalHeight : (C.nearAspect||0.36));   // 前後景件：照那一件自己的長寬比   // 粗一點＝整根放大（ver -2446），上下超出畫面
      near.style.height=nh+'px'; near.style.width=nw+'px'; near.style.top=(-(nh-H)/2)+'px'; near.style.opacity='1';
      const nx0=W+nw*0.2-(W+nw*1.4)*k, nx=((C.fall && !sky.vanishEl) ? -DIR : DIR)<0 ? W-nw-nx0 : nx0; near.style.transform=`translateX(${nx}px)`;
      /* 攻擊演出那一根：龍「被樹幹掃掉」—— 樹幹中線以右的龍一律不畫（樹幹本身蓋著中線以左那半根），
         樹幹掃過去的地方龍就不見了，不會露出「龍突然消失」那一瞬（-2448 Ray：「不要露餡」） */
      if(sky.vanishEl){ const el=sky.vanishEl, tr=top.getBoundingClientRect(), r=el.getBoundingClientRect();
        const cut=Math.max(0, (r.right-tr.left)-(nx+nw*0.5)); el.style.clipPath=`inset(0 ${Math.min(r.width,cut)}px 0 0)`; }
      if(k>=1){ sky.nearT=-1; near.style.opacity='0'; sky.nearAt=now+rnd(C.nearEvery[0],C.nearEvery[1])*1000;
        if(sky.vanishEl){ sky.vanishEl.style.opacity='0'; sky.vanishEl.style.clipPath=''; sky.vanishEl=null; } } }
    /* 落葉／光點：往左下飄（世界往左捲）、慢慢翻 */
    if(lv.width!==W || lv.height!==H){ lv.width=W; lv.height=H; }
    const cx=lv.getContext('2d'); cx.clearRect(0,0,W,H);
    if(C.miasma) (sky.fog||(sky.fog=fogLayer()))(cx, W, H, t, DIR*((t/C.baseSec)%1)*bw, C.miasma);   // 霧（跟著牆捲、近層捲快）
    if(bugs){ const bs=Math.min(W,H)/360;
      for(const b of bugs){ b.x-=DIR*dt*0.000018*(0.3+b.z*1.7); if(b.x<-0.03 || b.x>1.03){ b.x=DIR>0 ? 1.03 : -0.03; b.y=Math.pow(Math.random(),1.5)*0.95; }
        const px=b.x*W, py=b.y*H+Math.sin(now*0.0004*b.f+b.ph)*4*b.z, a=0.35+0.65*Math.pow(0.5+0.5*Math.sin(now*0.0011*b.f+b.ph),2);
        const r=(2.5+b.z*9)*b.s*bs; cx.globalAlpha=a*(0.45+0.55*b.z); cx.drawImage(glow,px-r,py-r,r*2,r*2); }
      cx.globalAlpha=1; }
    else for(const l of leaves){ l.x-=DIR*dt*0.00010*(0.6+l.z*1.6); l.y+=dt*0.000035*(0.4+l.z); l.r+=DIR*dt*0.003*l.w;
      if(l.x<-0.05 || l.x>1.05){ l.x=DIR>0 ? 1.05 : -0.05; l.y=Math.random()*0.9; } if(l.y>1.05) l.y=-0.05;
      const px=l.x*W, py=l.y*H+Math.sin(now*0.001+l.r*3)*6;
      if(l.g){ const a=0.35+0.35*Math.sin(now*0.003+l.r*5); cx.fillStyle=`rgba(170,255,150,${a.toFixed(2)})`; cx.beginPath(); cx.arc(px,py,1.2+l.z*1.6,0,6.283); cx.fill(); }
      else { cx.save(); cx.translate(px,py); cx.rotate(l.r); cx.fillStyle=`rgba(${(90+40*l.z)|0},${(120+30*l.z)|0},${(40+15*l.z)|0},${(0.55+0.35*l.z).toFixed(2)})`;
        cx.beginPath(); cx.ellipse(0,0,2+l.z*4,(1+l.z*2)*Math.abs(Math.cos(now*0.004+l.r)),0,0,6.283); cx.fill(); cx.restore(); } }
    sky.raf=requestAnimationFrame(tick);
  };
  sky.raf=requestAnimationFrame(tick);
}
/* ══ 空戰怪的攻擊演出（ver -2444，Ray：「讓牠在前景掃過時消失在畫面 → 極近距離竄出：用同一支待機 loop 拉到極近，
   快速由左下往右上平移 → 然後再近景樹復歸」）══ **收圈那一刻**（攻擊落下；defense 的 releaseAssault → combat 轉交，ver -2445 Ray：「龍的攻擊是收圈才會發動」）演一次：
     ① 龍（待機層）往右滑出畫面 ② 同一支動畫放大到幾乎遮滿，從左下往右上快速掠過 ③ 回到原位淡入；
     演出期間近景樹暫停、結束後重新排它的節奏。⚠ 只在有 `sky` 的怪上演（其餘怪照舊）。 */
/* ══ 側舷齊射（ver -2489，卡上 assaultFx.type:'broadside'）══ 砲口火光＋往船尾快速飛走的煙。
   一張蓋在 #top 上的畫布，跑完自己拆；位置照立繪畫布換算（canvasBoxInTop，同待機層），所以船怎麼取景都對得上。 */
let broadsideCv=null;
/* ══ 受損冒黑煙（ver -2490，Ray：「空賊船被擊敗跟樹寄生龍一樣向斜下沉沒，但是要冒黑煙，從半血就開始冒煙」）══
   卡上 `damageSmoke:{ hp:0.5, canvas, pts }`：敵血 ≤ hp 起，從 pts（立繪畫布座標）持續噴黑煙，往船尾（右）與上方拖走；
   血越少噴越密。煙源跟著立繪現在的位置走（斜墜時煙一路拖著）。換怪收掉；打贏後跟著墜落再噴 3 秒自己收（不留在背景跑）。 */
/* ══ 戶外空戰的生物型敵人：接舷空戰的漂移（ver -2499，Ray：「空中戰的生物型敵人入場都是從近到遠進入畫面，
   並且會緩近緩遠（不能太遠），戰鬥期間會微幅往八向放大／縮小平移，像真的接舷空戰一樣」）══
   · 判定只有 `isAirBio` 一支：`aerial` ＋ 天空背景（`sky_*`）＋ 沒有 `sky`（古城那一套四層視差另有自己的演出）。
     ⚠ 船（`ship`）不吃 —— Ray 說的是「生物型」。
   · 空中怪都不走降臨（`isRise` 擋掉 aerial／ship）；生物型的入場＝從畫面外由近（大）到遠（小）飛進來（`airEnter`，門開那一刻演），演完才起待機、漂移才淡入振幅。
   · ⚠ 用 CSS 的**獨立 `translate`／`scale` 屬性**，不碰 `transform`（受擊、降臨、斜墜都在 transform 上）；
     `scale` 要乘回卡上的翻轉與站遠（`baseScale`），不然一動就把它們洗掉。
   · 收：換怪（setEnemy）／死亡（purgeEnemy，停在當下那一格不歸位）／stopAll。 */
function isAirBio(en){ return !!(en && en.kind==='aerial' && !skyKeyOf(en) && /^sky_/i.test(en.bg||'')); }
function isAirShip(en){ return !!(en && en.kind==='ship' && !skyKeyOf(en) && /^sky_/i.test(en.bg||'')); }
/* 機頭朝哪邊：側面飛行圖一律畫成朝左（天空往右捲，-2488）；卡上 fit.flip 就是朝右。−1＝往左飛。 */
function fwdOf(en){ return (en && en.fit && en.fit.flip) ? 1 : -1; }
let airDrift=null, airInAnim=null, driftPin=false, introQ=false;
/* settle 收回動畫（fill:forwards）掛在待機層上：片子中途被別支片／遠影打斷時一定要收，不然那個縮放會黏在待機層上，之後每一支片都跟著縮（12-04 Ray：「大小常常會跳」）。 */
let settleEnd=null; function killSettle(){ if(settleEnd){ const f=settleEnd; settleEnd=null; f(); } }   // introQ：遠景黑影開場＋出場片期間，A／D／M 一律排隊不打斷（12-04 覺醒態入場）   // driftPin：pinFrame 片播放中漂移停手、縮放位移歸零（12-04 飛離貼框：漂移會把片框推離敵窗上下緣，Kling 的切邊就露出來）
/* ══ 爬牆游走（12-14 Ray 在 _undercity_skybattle/base/spider_test.html 調的，地圖副理交接；卡上 `drift:{ wall:{…} }`）══
   待機＝在牆上往隨機目標慢慢爬（每秒 0.05×spd 個畫面寬高），到了停 wait 秒；停著＝凍在待機第 0 格、跟著牆一起捲。
   大小：整隻（待機格就是裁好的蜘蛛）高＝畫面高×size×1024/994（試看頁量的是外框 BOX 高）；上緣不准碰洞頂 ceil。
   出招（非待機片）期間也停著跟牆捲；滿版片（cover，driftPin）期間全部歸零，收招後 0.6 秒從原位滑回牆上。
   影子：drop-shadow 往下略偏右（試看頁那一組）。三層（底圖／待機層／片子層）共用同一個縮放原點（待機層中心），所以換片不跳。 */
function wallOff(el){ const top=$('top'); let x=0, y=0, n=el; while(n && n!==top){ x+=n.offsetLeft; y+=n.offsetTop; n=n.offsetParent; } return n===top ? { x, y } : null; }
function startWallCrawl(en, WC){
  const spd=WC.spd??1.4, size=WC.size??0.35, ceil=WC.ceil??0.16, yMax=WC.yMax??0.72, xr=WC.x||[0.15,0.85], wr=WC.wait||[1.5,4.5];
  const sha=WC.shadow??0.8, sho=WC.shadowOff??0.035;
  const minY=()=>ceil+size/2+0.02;
  const pick=o=>{ const lo=minY(), hi=Math.max(lo,yMax); o.tx=xr[0]+Math.random()*(xr[1]-xr[0]); o.ty=lo+Math.random()*(hi-lo); };
  const S={ raf:0, t0:performance.now(), wall:true, x:0.5, y:Math.max(minY(),0.45), tx:0.5, ty:0.5, wait:0, last:performance.now(), pinned:false, ease:0 };
  pick(S); airDrift=S; idleMul=Math.max(0.4,spd);
  const tick=now=>{ if(airDrift!==S) return;
    const dt=Math.min(60, now-S.last)/1000; S.last=now;
    const top=$('top'), W=top?top.clientWidth:390, H=top?top.clientHeight:400;
    const busy=(!!clipT && clipKind && clipKind!=='idle') || gasOn || now<gasHoldUntil;   // 噴毒／吼叫期間腳不動、跟牆一起捲（12-14 A.L.）
    if(driftPin || flock){ S.pinned=true; for(const el of [idleEl, clipEl]) if(el && /drop-shadow/.test(el.style.filter)) el.style.filter='';
      S.raf=requestAnimationFrame(tick); return; }
    if(S.pinned){ S.pinned=false; S.ease=now; }
    /* 牆的捲速（同 setSkyBattle 的底圖）：停著／出招時照它往捲動方向走 */
    let wsp=0; if(sky && sky.C){ const C2=sky.C, dir=((curCard()||{}).skyDir===-1)?-1:1; wsp=-dir*H*(C2.baseAspect||C2.aspect||1.5)/C2.baseSec/W; }
    if(busy || S.wait>0){ if(!busy) S.wait-=dt; S.x+=wsp*dt; }
    else { const dx=S.tx-S.x, dy=S.ty-S.y, d=Math.hypot(dx,dy), st=0.05*spd*dt;
      if(d<=st){ S.x=S.tx; S.y=S.ty; S.wait=wr[0]+Math.random()*(wr[1]-wr[0]); pick(S); } else { S.x+=dx/d*st; S.y+=dy/d*st; } }
    S.x=Math.max(0.08, Math.min(0.92, S.x)); { const lo=minY(); if(S.y<lo) S.y=lo; if(S.ty<lo) S.ty=lo; }
    idleFreeze = busy || S.wait>0;
    /* 縮放原點＝待機層（沒有就底圖）在版面上的中心 */
    const ref=idleEl || $('enemyImg'), ro=ref && wallOff(ref);
    if(ro && ref.offsetHeight){ const ox=ro.x+ref.offsetWidth/2, oy=ro.y+ref.offsetHeight/2;
      let sc=H*size*(1024/994)/ref.offsetHeight, tx=S.x*W-ox, ty=S.y*H-oy;
      if(S.ease){ const a=Math.min(1,(now-S.ease)/600), e=a*a*(3-2*a); sc=1+(sc-1)*e; tx*=e; ty*=e; if(a>=1) S.ease=0; }
      const so=sho*H/sc, shadow=sha>0 ? `drop-shadow(${(so*0.35).toFixed(1)}px ${so.toFixed(1)}px ${Math.max(2,so*0.6).toFixed(1)}px rgba(8,10,4,${sha}))` : '';
      for(const el of motionTargets()){ if(!el) continue; const o=wallOff(el); if(!o) continue;
        el.style.transformOrigin=`${(ox-o.x).toFixed(1)}px ${(oy-o.y).toFixed(1)}px`; el.style.scale=sc.toFixed(4); el.style.translate=`${tx.toFixed(1)}px ${ty.toFixed(1)}px`;
        if(el!==$('enemyImg') && (!el.style.filter || /drop-shadow/.test(el.style.filter))) el.style.filter=shadow; } }
    S.raf=requestAnimationFrame(tick); };
  S.raf=requestAnimationFrame(tick);
}
function stopAirDrift(reset){
  if(airDrift && airDrift.wall){ idleFreeze=false; idleMul=1; for(const el of [$('enemyImg'), idleEl, clipEl]) if(el){ el.style.scale=''; el.style.translate=''; el.style.transformOrigin=''; if(/drop-shadow/.test(el.style.filter)) el.style.filter=''; } }
  driftPin=false; if(airDrift){ cancelAnimationFrame(airDrift.raf); airDrift=null; }
  if(airAtk){ const a=airAtk; airAtk=null; try{ a.cancel(); }catch(_){} }   // 攻擊途中被打死／換怪：歸回原位
  if(reset && airInAnim){ const a=airInAnim; airInAnim=null; try{ a.cancel(); }catch(_){} }   // 換怪：上一隻還在飛進來
  if(reset) for(const el of [$('enemyImg'), idleEl, clipEl]) if(el){ el.style.translate=''; }
}
/* 飄浮系（卡上 `float`，ver -2506，Ray：「飄浮系的敵人要微幅上下飄動」）：只上下浮，不縮放。
   `float:1`＝預設（振幅畫面高 1.6%、約 3.4 秒一輪）；寫成數字以外的物件 `{amp, sec}` 可逐隻調。
   ⚠ 用獨立 `translate`（同漂移），不碰 transform；收的路同 stopAirDrift。 */
function startFloatBob(en){
  const f=en.float, amp=(f && f.amp!=null) ? f.amp : 0.016, sec=(f && f.sec) ? f.sec : 3.4, ph=Math.random()*6.283;
  const S={ raf:0, t0:performance.now() }; airDrift=S;
  const tick=now=>{ if(airDrift!==S) return;
    const top=$('top'), H=top?top.clientHeight:400, t=(now-S.t0)/1000, e=Math.min(1,t/1.2);
    const dy=e*H*amp*(Math.sin(t*6.283/sec+ph) + 0.25*Math.sin(t*6.283/sec*2.3+ph*1.7))/1.25;
    const tr='0px '+dy.toFixed(1)+'px';
    for(const el of [$('enemyImg'), idleEl, clipEl]) if(el) el.style.translate=tr;
    S.raf=requestAnimationFrame(tick); };
  S.raf=requestAnimationFrame(tick);
}
/* ══ 空戰群體（卡上 `flock:{min,max}`，ver -2516，Ray：「骨脊長帶 3~4 隻一組、面具長幡 2~3 隻一組，擊落順序跟群戰一樣」）══
   同一張側面圖（含待機動檔）複製成 n 隻排成編隊（n 在 min～max 之間每場擲一次）；本尊 `#enemyImg`／待機層藏起來只當來源。
   · 血量照卡上的總血，平均分給每一隻；每掉一份擊落一隻 ——**擊落誰照群戰**：最後一發子彈落點壓在誰身上 → 離落點最近 → 最前排。
   · 入場、接舷漂移、攻擊劃過都改套在整個編隊容器上（`motionTargets`）；每一隻另有自己的小幅上下浮。
   · 被擊落＝往機頭斜下方墜出畫面、淡出（同樹寄生龍的斜墜）。 */
const FLOCK_SLOTS=[ [0.00, 0.06, 0.74], [-0.28,-0.08, 0.58], [0.29,-0.12, 0.54], [0.02,-0.22, 0.44] ];   // [橫, 縱（畫面比例）, 大小]，前→後
let flock=null;   // { el, ms:[{im,slot,ph,down}], each, t }
function stopFlock(){
  if(!flock) return; clearInterval(flock.t); flock.el.remove(); flock=null;
  const top=$('top'); if(top) top.classList.remove('flock-on');
}
function startFlock(en){
  stopFlock(); lastReleased=false; if(!en || !en.flock || !(isAirBio(en) || (en.kind==='aerial' && ucRoomOf(en)))) return;   // 12-14 A.L.「群飛蟲一次出三隻」：地下古城的空戰捲動背景也排編隊
  const top=$('top'), eImg=$('enemyImg'); if(!top || !eImg) return;
  const lo=en.flock.min||2, hi=Math.max(lo, en.flock.max||lo), n=Math.min(FLOCK_SLOTS.length, lo+Math.floor(Math.random()*(hi-lo+1)));
  const el=document.createElement('div'); el.id='airFlock';
  el.style.cssText='position:absolute;inset:0;pointer-events:none;transform-origin:50% 50%;';
  (idleEl||eImg).after(el);
  const ms=[];
  for(let i=n-1;i>=0;i--){   // 後排先放（疊在下面）
    const im=document.createElement('img'); im.alt=''; im.className='af-m'; im.style.cssText='position:absolute;transform-origin:50% 50%;';
    el.appendChild(im); ms.push({ im, slot:FLOCK_SLOTS[i], ph:Math.random()*6.283, dph:Math.random()*100, down:false, front:i, off:0 });
  }
  ms.sort((a,b)=>b.front-a.front);   // ms：後→前（同群戰的 order）
  ms.forEach((m,j)=>{ m.off = j ? Math.round(j*7 + Math.random()*5) : 0; });   // 振翅錯開（Ray：「空中群戰時振翅頻率要錯開」）：每隻差幾格
  top.classList.add('flock-on');
  const fl=fwdOf(en), sf=(en.fit && en.fit.flip) ? -1 : 1;   // fl＝機頭朝向（擊落往那邊墜）；sf＝圖要不要水平翻
  flock={ el, ms, n, fl };
  const sync=()=>{ if(!flock || flock.el!==el) return;
    const src=(idleEl && idleEl.isConnected && idleEl.getAttribute('src')) ? idleEl : eImg; if(!src.getAttribute('src')) return;
    const cs=getComputedStyle(src), W=top.clientWidth, H=top.clientHeight, t=performance.now()/1000;
    const fr=(src===idleEl) ? idleFr : null, fi=fr ? fr.findIndex(f=>f.src===src.src) : -1;
    for(const m of ms){ const im=m.im;
      const want=(fi>=0) ? fr[(fi+m.off)%fr.length].src : src.src;
      if(im.src!==want) im.src=want;
      if(src===idleEl){ im.style.left=src.style.left; im.style.top=src.style.top; im.style.width=src.style.width; im.style.height=src.style.height; im.style.objectFit='';
        framePad(im, idleJ, fi>=0 ? (fi+m.off)%fr.length : -1, { width:parseFloat(src.style.width)||0, height:parseFloat(src.style.height)||0 }); }   // 裁邊的格逐隻放回原位（每隻差幾格，rects 也各看各的）
      else { im.style.padding=''; im.style.left='0'; im.style.top='0'; im.style.width='100%'; im.style.height='100%'; im.style.objectFit=cs.objectFit; im.style.objectPosition=cs.objectPosition; }
      if(m.down) continue;
      /* 每一隻各自的接舷漂移（-2545）：同一條 driftAt、各自的相位（m.dph），振幅同一個淡入 */
      const dd=driftAt(t+m.dph, driftEnv(performance.now()));
      const s=m.slot[2]*dd.k, bob=Math.sin(t*1.7+m.ph)*H*0.012;
      im.style.translate=(m.slot[0]*W+dd.x*W).toFixed(1)+'px '+(m.slot[1]*H+bob+dd.y*H).toFixed(1)+'px';
      im.style.scale=(sf*s).toFixed(3)+' '+s.toFixed(3);
    } };
  sync(); flock.t=setInterval(sync, 40);
}
function flockAlive(){ return flock ? flock.ms.filter(m=>!m.down && m.im.naturalWidth) : []; }
function flockVictim(){
  const alive=flock.ms.filter(m=>!m.down); if(!alive.length) return null;
  const top=$('top');
  if(lastImpact && top){ const tr=top.getBoundingClientRect(), x=tr.left+lastImpact.x, y=tr.top+lastImpact.y;
    for(let i=alive.length-1;i>=0;i--){ const r=alive[i].im.getBoundingClientRect(); if(x>=r.left && x<=r.right && y>=r.top && y<=r.bottom) return alive[i]; }
    let best=null, bd=1e18; for(const m of alive){ const r=m.im.getBoundingClientRect(), d=((r.left+r.right)/2-x)**2+((r.top+r.bottom)/2-y)**2; if(d<bd){ bd=d; best=m; } }
    if(best) return best; }
  return alive[alive.length-1];
}
function shootDown(m){
  m.down=true; const top=$('top'), W=top?top.clientWidth:390, H=top?top.clientHeight:400, f=flock?flock.fl:-1;
  m.im.animate([{ transform:'none', opacity:1 }, { transform:`translate(${f*W*0.35}px, ${H*0.95}px) rotate(${f*-25}deg)`, opacity:0 }],
    { duration:1800, easing:'cubic-bezier(.45,.05,.55,.95)', fill:'forwards' });
}
/* ══ 群戰的 overkill：留最後一隻吃子彈（ver -3021，Ray：「清場時要留最後一隻在畫面上吃子彈」）══
   血歸零之後（overkill 那一段）最後一隻還站著，overkill 的子彈都打在牠身上；
   「這一隻怪倒下」的匯流點（combat.finishEnemyOrAdvance）叫 releaseGroupLast 才放牠倒。
   ⚠ 換一組（群戰重建／換怪）就重新扣住（groupHoldReset）。 */
let lastReleased=false;
function holdLast(){ return (state.enemyHp<=0 && !lastReleased) ? 1 : 0; }
export function groupHoldReset(){ lastReleased=false; }
export function releaseGroupLast(){
  if(lastReleased || !(groupCard || flock)) return 0;
  lastReleased=true;
  if(flock){ const before=flockAlive().length; syncFlock(); return before ? 900 : 0; }
  syncGroup(); return fallPendingMs();
}
function syncFlock(){
  if(!flock) return;
  const each=Math.max(1, state.enemyMax/flock.n);
  const stand=Math.max(holdLast(), Math.min(flock.n, Math.ceil(Math.max(0,state.enemyHp)/each)));
  let alive=flock.ms.filter(m=>!m.down).length;
  while(alive>stand){ const v=flockVictim(); if(!v) break; shootDown(v); alive--; }
}
/* 入場／漂移／攻擊要動的那一個（有編隊＝整個編隊容器）。 */
function motionTargets(){ return flock ? [flock.el] : [$('enemyImg'), idleEl, clipEl]; }
/* ══ 空賊船的勾索（卡上 `grapple:{hp,sec,to}`，ver -2545，Ray：「空賊船 hp 50 以下會射出勾鎖，勾在數字盤上方，
   中間有程式畫的繩索連結；勾索射出後沒戰勝就進登艦戰：敵船往上飛出畫面外、敵人從鉤索滑下、閉棺再開棺、背景是甲板」）══
   這裡只管畫面：砲響＋煙、鉤子飛出去勾住、繩子每一幀從船身（跟著漂移）連到鉤子、船飛走。
   何時射、何時登艦、換卡由 combat 決定（maybeGrapple／boardShip）。
   卡上 `grapple.hookImg` 有寫就用圖（美術交件 491ab6e0），沒寫用程式畫的暫代。-2556 起不演船員滑索（Ray「人滑過來就不用了」）。 */
const GRAPPLE_FLY_MS=0;   // -2569 Ray「鉤爪射出直接出現帶煙霧，不要飛行」：0＝射出那一刻就扣在盤緣
function screenShakeLite(){ const app=$('app'); if(!app) return; app.classList.remove('hitshake'); void app.offsetWidth; app.classList.add('hitshake'); setTimeout(()=>app.classList.remove('hitshake'), 280); }   // 砲響那一下震一下（同受擊的 #app.hitshake）
/* 鉤子圖的對位（美術交件單 491ab6e0）：螢幕寬 HOOK_W；盤面上緣對在圖高 HOOK_LINE；繫繩環在圖的 HOOK_RING（寬、高比例） */
const HOOK_W=60, HOOK_LINE=0.607, HOOK_RING=[0.5, 20/265];
let grapple=null;   // { cv, raf, hook:{x,y}, t0, sec, g, puffs, fire, anims }
/* 繩子在船上的那一端（-2556 Ray「船索頭要索好船身不要跑掉」）：卡上 `grapple.anchor`＝立繪畫布上的一點（同側舷齊射砲口那一套對位），
   每一幀照 #enemyImg 現在的框換算 —— 漂移、飛走都跟著（getBoundingClientRect 含 translate／scale／WAAPI）。回傳 #app 座標。 */
function shipAnchor(g){
  const app=$('app'), top=$('top'), eImg=$('enemyImg'); if(!app || !top || !eImg) return null;
  const cv=(g && g.canvas) || [1536,1024], an=(g && g.anchor) || [cv[0]*0.33, cv[1]*0.78];
  const r=canvasBoxInTop(eImg, { canvas:cv, box:[0,0,cv[0],cv[1]] }); if(!r) return null;
  const ar=app.getBoundingClientRect(), tr=top.getBoundingClientRect(), k=r.width/cv[0];
  return { x:tr.left-ar.left+r.left+an[0]*k, y:tr.top-ar.top+r.top+an[1]*k, k };
}
export function fireGrapple(g){
  clearGrapple();
  const app=$('app'), gw=$('gridWrap')||$('grid'); if(!app || !gw) return;
  const ar=app.getBoundingClientRect(), gr=gw.getBoundingClientRect();
  const W=ar.width, H=ar.height, dpr=Math.min(2, window.devicePixelRatio||1);
  const cv=document.createElement('canvas'); cv.className='grapple-fx'; cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); app.appendChild(cv);
  const cx=cv.getContext('2d'); cx.setTransform(dpr,0,0,dpr,0,0);
  const hook={ x:gr.left-ar.left+gr.width*(0.35+Math.random()*0.3), y:gr.top-ar.top };   // 扣在數字盤上緣的那一點
  let hookImg=null; if(g && g.hookImg){ hookImg=new Image(); hookImg.src=g.hookImg; }
  const hookRing=(x,y)=>{ if(hookImg && hookImg.naturalWidth){ const h=HOOK_W*hookImg.naturalHeight/hookImg.naturalWidth; return { x:x-HOOK_W/2+HOOK_W*HOOK_RING[0], y:y-h*HOOK_LINE+h*HOOK_RING[1] }; } return { x, y:y-10 }; };
  const a0=shipAnchor(g)||{x:W*0.5,y:H*0.2,k:0.25}, rnd=(p,q)=>p+Math.random()*(q-p);
  /* 射出那一下：砲口火光＋煙往船尾拖走（-2556 Ray「登船索射出時要有砲響跟煙」；畫法同側舷齊射） */
  const hp=[]; for(let j=0;j<8;j++) hp.push({ t:j*18, vx:rnd(-0.35,0.35)*W/390, vy:rnd(-0.32,-0.06)*W/390, r0:rnd(5,9)*a0.k*3, life:rnd(600,950), g:rnd(170,215)|0 });   // 鉤子落點的煙（-2569）
  const puffs=[]; for(let j=0;j<9;j++) puffs.push({ dx:0, dy:0, t:20+j*22, vx:rnd(0.35,0.9)*W/390*(fwdOf(curCard())<0?1:-1), vy:rnd(-0.08,0.03)*W/390, r0:rnd(6,11)*a0.k*3, life:rnd(800,1300), g:rnd(150,205)|0 });
  const G={ cv, raf:0, hook, t0:performance.now(), sec:(g && g.sec)||10, from:a0, gone:null, hookImg, g, puffs, hookPuffs:hp, fire:{ x:a0.x, y:a0.y, k:a0.k } }; grapple=G;
  /* 登艦時落下的人影動畫（卡上 `shadowAnims`，-2565 美術交件：黑色剪影、衣服頭髮往上飄，4 格 12fps loop）：
     射勾索這一刻就隨機挑一支先載好（登艦在 sec 秒後，來得及）；沒載好就退回靜態的 shadowImg。 */
  if(g && g.shadowAnims && g.shadowAnims.length){
    const dir=g.shadowAnims[(Math.random()*g.shadowAnims.length)|0], SH={ dir, fr:null, fps:12 }; G.shadow=SH;
    const vq=g.shadowVer ? '?v='+g.shadowVer : '';   // 同名覆蓋的快取（檔名都叫 frame_NN，ASSET_VER 的檔名表會撞，所以版本寫在卡上）
    fetch(dir+'anim.json'+vq).then(r=>r.ok?r.json():null).then(j=>{ if(!j) return;
      const fr=Array.from({length:j.frames||0},(_,i)=>{ const f=new Image(); f.src=dir+'frame_'+String(i).padStart(2,'0')+'.webp'+vq; return f; });
      return Promise.all(fr.map(f=>f.decode ? f.decode().catch(()=>{}) : 0)).then(()=>{ if(fr.length && fr.every(f=>f.naturalWidth)){ SH.fr=fr; SH.fps=j.fps||12; } });
    }).catch(()=>{});
  }
  const drawHook=(x,y)=>{
    if(hookImg && hookImg.naturalWidth){ const w=HOOK_W, h=w*hookImg.naturalHeight/hookImg.naturalWidth; cx.drawImage(hookImg, x-w/2, y-h*HOOK_LINE, w, h); return; }   // 盤緣對在圖高 HOOK_LINE 那條線
    cx.save(); cx.translate(x,y); cx.strokeStyle='#3a3530'; cx.fillStyle='#8a8378'; cx.lineWidth=2;   // 暫代：環＋鉤身＋三支鉤爪
    cx.beginPath(); cx.arc(0,-10,4,0,6.283); cx.stroke();
    cx.beginPath(); cx.rect(-2.5,-6,5,16); cx.fill(); cx.stroke();
    for(const s of [-1,0,1]){ cx.beginPath(); cx.moveTo(0,9); cx.quadraticCurveTo(s*14,10,s*12+ (s===0?0:0),24); cx.lineWidth=3.2; cx.strokeStyle='#5a544c'; cx.stroke(); }
    cx.restore(); };
  const draw=now=>{ if(grapple!==G) return;
    cx.clearRect(0,0,W,H);
    const t=now-G.t0, k=GRAPPLE_FLY_MS>0 ? Math.min(1,t/GRAPPLE_FLY_MS) : 1;
    let a=shipAnchor(G.g)||G.from;   // 繩頭釘在船身上（船飛走時跟著一起上去）
    const hx=a.x+(hook.x-a.x)*k, hy=a.y+(hook.y-a.y)*k - Math.sin(k*3.1416)*40;   // 鉤子飛出去：一道弧線
    const rg=hookRing(hx,hy), rx=rg.x, ry=rg.y;   // 繩子接在鉤子頂端的環
    for(const p of G.puffs){ const u=t-p.t; if(u<0 || u>p.life) continue; const q=u/p.life;   // 煙：從砲口往船尾拖走、越飄越大越淡
      const x=G.fire.x+p.vx*u, y=G.fire.y+p.vy*u-q*8, rr=p.r0*(1+q*3.2);
      const gr=cx.createRadialGradient(x,y,0,x,y,rr); gr.addColorStop(0,`rgba(${p.g},${p.g},${p.g-8},${(0.6*(1-q)).toFixed(3)})`); gr.addColorStop(1,`rgba(${p.g},${p.g},${p.g-8},0)`);
      cx.fillStyle=gr; cx.beginPath(); cx.arc(x,y,rr,0,6.283); cx.fill(); }
    for(const p of G.hookPuffs){ const u=t-p.t; if(u<0 || u>p.life) continue; const q=u/p.life;   // 鉤子扣上那一下，盤緣冒一團煙往上散
      const x=G.hook.x+p.vx*u, y=G.hook.y+p.vy*u, rr=p.r0*(1+q*2.6);
      const gr=cx.createRadialGradient(x,y,0,x,y,rr); gr.addColorStop(0,`rgba(${p.g},${p.g},${p.g-6},${(0.65*(1-q)).toFixed(3)})`); gr.addColorStop(1,`rgba(${p.g},${p.g},${p.g-6},0)`);
      cx.fillStyle=gr; cx.beginPath(); cx.arc(x,y,rr,0,6.283); cx.fill(); }
    if(t<200){ const q=t/200, rr=(20+46*q)*G.fire.k*3*(1-q*0.3);   // 砲口火光
      cx.globalCompositeOperation='lighter';
      const gr=cx.createRadialGradient(G.fire.x,G.fire.y,0,G.fire.x,G.fire.y,rr); gr.addColorStop(0,`rgba(255,250,220,${(1-q).toFixed(3)})`); gr.addColorStop(0.35,`rgba(255,190,80,${(0.85*(1-q)).toFixed(3)})`); gr.addColorStop(1,'rgba(255,90,20,0)');
      cx.fillStyle=gr; cx.beginPath(); cx.arc(G.fire.x,G.fire.y,rr,0,6.283); cx.fill();
      cx.globalCompositeOperation='source-over'; }
    /* 繩子：船 → 鉤子，中間微微下垂（飛行中拉直） */
    /* 鬆緊跟著船的遠近（-2571 Ray「船遠時緊、船近時鬆」）：遠近＝船身此刻的縮放比射出那一刻（G.fire.k）。
       比射出時小（遠了）＝拉直；比射出時大（近了）＝往下垂，越近垂越多。 */
    const near=(a.k && G.fire.k) ? a.k/G.fire.k : 1, sag=k<1 ? 0 : Math.max(0, Math.min(90, (near-0.97)*420));
    cx.lineCap='round';
    for(const [w,c] of [[3.6,'rgba(8,8,10,.95)'],[1.2,'rgba(60,60,66,.8)']]){   // 黑繩，中間一道暗灰讓它有一點厚度（-2571 Ray「繩子換成黑色的」）
      cx.strokeStyle=c; cx.lineWidth=w; cx.beginPath(); cx.moveTo(a.x,a.y); cx.quadraticCurveTo((a.x+rx)/2,(a.y+ry)/2+sag,rx,ry); cx.stroke(); }
    drawHook(hx,hy);
    /* -2557 Ray「不用倒數」：鉤子旁邊不顯示秒數（時限照舊由 combat 計） */
    G.raf=requestAnimationFrame(draw); };
  G.raf=requestAnimationFrame(draw);
  try{ SFX.play(asset('se_weapon_cannon'), sfxGain('se_weapon_cannon')); }catch(_){}   // 砲響（全音量）
  screenShakeLite();
}
export function grappleFlyMs(){ return GRAPPLE_FLY_MS; }
export function clearGrapple(){ if(!grapple) return; cancelAnimationFrame(grapple.raf); grapple.cv.remove(); (grapple.anims||[]).forEach(a=>{ try{ a.cancel(); }catch(_){} }); grapple=null; }   // 船飛走那一段的 forwards 也要收，不然換上的船員還停在畫面外
/* 登艦：船往上飛出畫面 → 船員沿繩滑下 → 回呼（combat 接著閉棺、換卡、開棺）。回傳整段長度。 */
/* 登艦：船往上飛出畫面（繩頭跟著上去）→ 一個人影的剪影全景從上往下劃過 → 劃過畫面正中那一刻換成甲板戰（onSwap）→ 劃完（onDone）。
   -2559 Ray「不用閉棺了，船升上去以後一個人影全景落下，剪影就好，剪影劃過就換成甲板戰」。
   剪影＝卡上 `shadowImg`（預先壓黑的單人空賊），沒寫就拿登艦那張卡的立繪壓黑；蓋滿 #app（上下兩半一起），所以換卡那一下被它擋住。 */
const BOARD_FLY_MS=900, BOARD_DROP_MS=220;   // -2868 Ray「落下的人影速度再快一點」：520 → 330；-2875「再快 1.5」：330 → 220
/* 對艦戰那張天空是哪個時段（登艦戰的甲板跟著它，-2868）：檔名尾巴 _dawn/_day/_dusk/_night；沒有尾巴的那幾張照表（sky_towers 原圖＝夜，量過與 _night 同色）。 */
let boardBand=null;
const PLAIN_SKY_BAND={ sky_towers:'night' };
function skyBandNow(){ const top=$('top'), m=/\/([^\/"?]+?)\.(?:webp|png|jpe?g)/i.exec(((top && top.style.backgroundImage)||'')+' '+((top && top.dataset.bg)||'')); if(!m) return null;
  const t=/_(dawn|day|dusk|night)$/i.exec(m[1]); return t ? t[1].toLowerCase() : (PLAIN_SKY_BAND[m[1].toLowerCase()] || null); }
export function boardingRun(g, onSwap, onDone){
  if(!grapple){ onSwap&&onSwap(); onDone&&onDone(); return 0; }
  stopAirDrift(false);
  const app=$('app'), top=$('top'), H=top ? top.clientHeight : 400;
  grapple.anims=[]; for(const el of motionTargets()) if(el) grapple.anims.push(el.animate([{ transform:'none' },{ transform:`translateY(${-H*1.4}px)` }], { duration:BOARD_FLY_MS, easing:'cubic-bezier(.5,0,.85,.4)', fill:'forwards' }));
  boardBand=skyBandNow();   // 換卡前記下對艦戰的天色（setEnemy 的 bandBg 讀它）
  const SH=grapple.shadow && grapple.shadow.fr ? grapple.shadow : null;   // 會動的人影（載好了才用）
  const src=SH ? SH.fr[0].src : ((g && g.shadowImg) || asset(((GAME_CONFIG.enemies||{})[g && g.to]||{}).image));   // 卡上 shadowImg＝單人空賊的剪影（-2560 Ray「人影先找個落單的空賊圖」）；沒寫退回登艦那張卡的立繪
  setTimeout(()=>{
    if(!app || !src){ onSwap&&onSwap(); onDone&&onDone(); return; }
    const AH=top.clientHeight, AW=top.clientWidth, h=AH*1.35;   // 以演出區（#top）的高為準
    /* -2570 Ray「剪影的圖層在數字盤之下」「影子還是蓋到盤面了」：人影只在上半的演出區（#top）裡落下，裁在 #top 內，
       不蓋到數字盤（-2564 我讀反了，把它抬到最上層蓋過盤面；已改回）。 */
    const box=document.createElement('div'); box.style.cssText='position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:6;';
    const im=document.createElement('img'); im.className='board-shadow'; im.alt=''; im.src=src;
    im.style.cssText=`position:absolute;left:50%;top:0;height:${h}px;width:auto;pointer-events:none;`+((SH || (g && g.shadowImg)) ? '' : 'filter:brightness(0);');   // 交件的人影本來就是黑的，不必再壓
    box.appendChild(im); top.appendChild(box);
    const a=im.animate([{ transform:`translate(-50%, ${-h}px) rotate(-4deg)` },{ transform:`translate(-50%, ${AH}px) rotate(3deg)` }], { duration:BOARD_DROP_MS, easing:'linear' });   // 等速：時間的一半＝剪影中心落在畫面正中（換卡藏在它後面）
    setTimeout(()=>{ onSwap&&onSwap(); }, BOARD_DROP_MS*0.5);   // 剪影蓋住畫面正中那一刻換
    let ft=0; if(SH){ const t0=performance.now(); ft=setInterval(()=>{ im.src=SH.fr[Math.floor((performance.now()-t0)*SH.fps/1000)%SH.fr.length].src; }, 1000/SH.fps); }
    a.onfinish=()=>{ clearInterval(ft); box.remove(); if(api.screenShake) api.screenShake();
      /* 落地音（ver -3018，Ray：「空賊登艦時畫面震動，並找資源裡有無落地音可用」）：卡上 `grapple.landSe`（空賊船＝se_land，湖上甲板的著岸那支）；
         路徑走 story.seSrc（劇情那張音效表，鐵律 7），進戰鬥那道門會從卡上的 landSe 預載。 */
      if(g && g.landSe){ const p=story.seSrc(g.landSe); if(p) try{ SFX.play(p, sfxGain(g.landSe)); }catch(_){} }
      onDone&&onDone(); };   // 落地＝震一下（-2868 Ray「落地時畫面震動」；鏡頭震動走 combat 的那一支，鐵律 8）
  }, BOARD_FLY_MS);
  return BOARD_FLY_MS+BOARD_DROP_MS;
}
/* 接舷漂移的形狀（唯一一份，鐵律 7）：u＝秒（各自加相位）、e＝振幅淡入 0～1 ⇒ { k 縮放倍率, x, y 佔畫面寬高的比例 }。
   緩近緩遠：主週期約 9 秒；八向平移＝兩軸各兩組不可公約的正弦。
   -2544 Ray：「幅度加倍」⇒ 縮放 0.80～1.12、橫向約 ±8%、縱向約 ±6%（-2499 原值的兩倍） */
function driftAt(u, e){
  return { k: 1 + e*(0.12*Math.sin(u*0.70) - 0.08*(1-Math.cos(u*0.31)) + 0.024*Math.sin(u*1.9)),
           x: e*(0.060*Math.sin(u*0.53) + 0.024*Math.sin(u*1.37+1.1)),
           y: e*(0.044*Math.sin(u*0.61+2.0) + 0.018*Math.sin(u*1.61+0.4)) };
}
/* 振幅淡入：入場演完（airDrift.t0）後 1.8 秒淡入；還沒演完＝0。編隊每一隻也讀這一支。 */
function driftEnv(now){ if(!airDrift) return 0; const t=(now-airDrift.t0)/1000, a=Math.max(0,Math.min(1,t/1.8)); return a*a*(3-2*a); }
function startAirDrift(en){
  stopAirDrift(true);
  if(en && en.float && !isAirBio(en)) return startFloatBob(en);
  /* -2545 Ray：「船也要走同一套，空戰怎麼可能是站著對射」⇒ 空賊船（isAirShip）也漂 */
  /* 卡上 `drift:{amp}`（12-12 Ray：「飛行怪都要有遠近上下左右飄移感」）：地下古城捲動背景裡的飛行怪（isAirBio 不算它）也漂；amp＝幅度倍率（滿版接 A 的吸根蚊 0.5，不出框）。
     這種卡沒有 airEnter ⇒ 一開始就從 0 淡入。 */
  const DR=en && en.drift;
  if(DR && DR.wall) return startWallCrawl(en, DR.wall);
  if(!isAirBio(en) && !isAirShip(en) && !DR) return;
  const fl=en.fit && en.fit.flip ? -1 : 1, ph=Math.random()*100, amp=(DR && DR.amp>0) ? DR.amp : 1;
  const S={ raf:0, t0:DR ? performance.now() : Infinity }; airDrift=S;   // t0＝入場演完那一刻（airEnter 的 done 設），之前振幅 0
  const tick=now=>{ if(airDrift!==S) return;
    /* -2545 Ray：「3 4 成群的要分別移動，不要一起移動」⇒ 有編隊時整個容器不動，每一隻在 startFlock 的 sync 裡各自漂（各自的相位）
       A 的準備動作期間（airAtk.freeze）凍在當下那一格：下潛的位置是對著操作盤線量好的，漂移會把它帶走（-2548） */
    if(!flock && !(airAtk && airAtk.freeze) && !driftPin){
      const top=$('top'), W=top?top.clientWidth:390, H=top?top.clientHeight:400;
      const d=driftAt((now-S.t0)/1000+ph, driftEnv(now)*amp), far=farOf(en);
      if(DR && DR.flat) d.k=1;   // `drift:{flat:true}`（12-13 骨蕨懸刺者，Ray：「蜘蛛要上下左右平移」）：爬牆的只平移，不做遠近縮放
      /* 爬牆的（flat）出招時停下不動、黏在牆上跟著地圖一起捲（12-13 Ray：「停下不動 射絲的時候要跟著地圖一起捲」）：
         出招那一刻凍住漂移的位置，之後只照底圖的捲速往捲動方向走；收招後 0.6 秒滑回正常漂移。 */
      if(DR && DR.flat){ const busy=!!clipT && clipKind && clipKind!=='idle', dt=Math.min(60, now-(S.last||now)); S.last=now;
        if(busy){ if(!S.hold) S.hold={ x:d.x, y:d.y, wx:0 };
          if(sky && sky.C){ const C2=sky.C, sp=H*(C2.baseAspect||C2.aspect||1.5)/C2.baseSec, dir=((curCard()||{}).skyDir===-1)?-1:1; S.hold.wx-=dir*sp*dt/1000; }
          d.x=S.hold.x+S.hold.wx/W; d.y=S.hold.y; S.rel=0; }
        else if(S.hold){ if(!S.rel) S.rel=now; const a=Math.min(1,(now-S.rel)/600), e=a*a*(3-2*a), hx=S.hold.x+S.hold.wx/W;
          d.x=hx+(d.x-hx)*e; d.y=S.hold.y+(d.y-S.hold.y)*e; if(a>=1){ S.hold=null; S.rel=0; } } }
      const sc=(fl*far*d.k).toFixed(4)+' '+(far*d.k).toFixed(4), tr=(d.x*W).toFixed(1)+'px '+(d.y*H).toFixed(1)+'px';
      for(const el of motionTargets()) if(el){ el.style.scale=sc; el.style.translate=tr; }
    }
    S.raf=requestAnimationFrame(tick); };
  S.raf=requestAnimationFrame(tick);
}
export function stopAirMotion(){ stopAirDrift(false); }
/* 開場重起漂移（ver -2532，Ray：「怎麼沒有遠近及平面游移？」）：startGame 的 setEnemy 在 stopAll 之前就起了漂移，stopAll 會把它收掉
   ⇒ 照這一隻的卡重起一次（同 restoreSkyBattle）。入場（airEnter）在門開那一刻才演，t0 照舊由它設。 */
export function restoreAirMotion(){ startAirDrift(curCard()); }
/* 入場：門開那一刻演；演完才起待機與漂移。被 suppressRiseOnce 壓掉的那一場直接站好。
   · 生物型＝從畫面外由近（大）到遠（小）飛進來定位
   · 空賊船＝從後方追上來、追過頭一點再停下（ver -2500，Ray） */
function airEnter(en, eImg, play){
  const done=()=>{ if(airInAnim){ airInAnim=null; } if(curCard()!==en) return;   // 入場途中換了怪：上一隻的收尾不准掛回來
    eImg.classList.remove('enemy-airin','en-held'); eImg.style.opacity=''; if(!idleEl) startCardIdle(en); if(airDrift) airDrift.t0=performance.now(); };
  if(!play) return done();
  /* 沒放底圖（ver -3135）：飛進來的是待機層本身 —— 它還沒建好就等一下（最多 2.5 秒，等不到就直接站好）。 */
  if(!eImg.getAttribute('src') && !idleEl){ const t0=performance.now();
    (function wait(){ if(curCard()!==en) return; if(idleEl) airEnter(en, eImg, true); else if(performance.now()-t0>2500) done(); else setTimeout(wait, 50); })(); return; }
  const body = eImg.getAttribute('src') ? eImg : idleEl;
  eImg.classList.remove('en-held');
  if(isAirShip(en)){
    const top=$('top'), W=top.clientWidth, tr=top.getBoundingClientRect(), er=body.getBoundingClientRect(), f=fwdOf(en);
    const off = f<0 ? (tr.right-er.left)+20 : -(er.right-tr.left)-20;   // 從機尾那一側的畫面外
    eImg.style.opacity='';
    const a=body.animate([
      { transform:`translate(${off}px,0px)`, offset:0, easing:'cubic-bezier(.2,.55,.35,1)' },
      { transform:`translate(${f*W*0.06}px,${-W*0.005}px)`, offset:0.72, easing:'cubic-bezier(.45,0,.55,1)' },
      { transform:'translate(0px,0px)', offset:1 }], { duration:2600 });
    airInAnim=a; a.onfinish=done; a.oncancel=done; return;
  }
  /* 生物型（ver -2501，Ray：「牠是從畫面外進來的，不是淡入進去的，由近（大）到遠（小）然後定位開戰」）：
     不淡入 —— 從機尾那側的畫面外、斜下方、放大三倍（貼著鏡頭）飛進來，一路縮回原尺寸，越過一點再定位。 */
  { const top=$('top'), W=top.clientWidth, H=top.clientHeight, f=fwdOf(en), K=3, mv=flock ? flock.el : body;
    eImg.style.opacity=''; mv.style.transformOrigin='50% 50%';
    const a=mv.animate([
      { transform:`translate(${-f*W*1.15}px, ${H*0.9}px) scale(${K})`, offset:0, easing:'cubic-bezier(.22,.6,.35,1)' },
      { transform:`translate(${f*W*0.04}px, ${-H*0.025}px) scale(.97)`, offset:0.8, easing:'cubic-bezier(.45,0,.55,1)' },
      { transform:'none', offset:1 }], { duration:1900 });
    airInAnim=a; a.onfinish=done; a.oncancel=done; }
}
/* ══ 點錯生怪（`missSpawn`，ver -2980，Ray 節制者：「點錯是 SPAWN 怪…就是增加一個怪在畫面上，變群戰，HP+100，100 打完以後先死 SPAWN 怪」）══
   卡上寫 `missSpawn:{ card:'<卡>'|['<卡>',…], hp:100, max:2, slots:[{x,y,size},{x,y,size}] }`。
   · 點錯的動畫打到那一格（combat 的點錯分支）→ `summonSpawn()`：敵人總血量 +hp、空著的那個站位冒出分離怪（出場片＝從底部平移入鏡），之後放待機。
   · `card` 是名單＝每次隨機挑一隻（ver -2989）；場上最多 `max` 隻（ver -2990，Ray：「場上最多兩隻分離怪，每個分離怪有各自站位」）。
   · 打出去的傷害**先算在分離怪身上**（`spawnAbsorb`，掛在 combat 唯一的扣血點），先出來的先扣；扣完就倒（淡出、往下縮）。
   · 換怪／打完一律收（`clearSpawn`，setEnemy 裡呼叫）。 */
let spawns=[], spawnSeq=0;
/* 站位：`size`＝高度佔敵人區幾成、`x`＝左緣在敵人區的比例、`y`＝離底緣往上幾成（敵圖面板「分離怪」分頁調，ver -2982）。
   舊卡只寫 x／y／size ＝第 1 個站位；第 2 個沒寫就放右邊。 */
export function spawnSlot(ms, i){ const sl=ms && ms.slots; if(sl && sl[i]) return sl[i];
  if(i===0) return { x: ms.x!=null ? ms.x : 0.02, y: ms.y||0, size: ms.size||0.62 };
  const s0=spawnSlot(ms,0); return { x: i===1 ? 0.58 : 0.3, y: s0.y, size: s0.size }; }
function spawnPlace(el, p){ const top=$('top'); if(!top||!el) return; const H=top.clientHeight, W=top.clientWidth, px=el._px||[1,1.4];
  const h=H*(p.size||0.62), w=h*px[0]/px[1], left=W*(p.x||0), tp=H-h-H*(p.y||0);
  el.style.left=left+'px'; el.style.top=tp+'px'; el.style.width=w+'px'; el.style.height=h+'px';
  /* 圖層（12-18 A.L.「圖層也要讓我選」）：站位的 `z`＝0 起在本體前面（數字大的蓋小的）；負＝站在本體後面（插到本體立繪之前，負得越多越後） */
  const z=p.z|0; el.dataset.z=z; el.style.zIndex = z>=0 ? String(4+z) : '0';
  const boss=$('enemyCastClip')||$('enemyImg'); if(el.parentNode!==top || !boss) return;
  if(z>=0){ if(el.compareDocumentPosition(boss)&4) top.appendChild(el); return; }   // 前面：排到本體之後
  /* 後面：全部後排的分離怪依 z 由小到大插在本體前面（z 越小越先畫＝越後面） */
  [...top.querySelectorAll('.en-spawn')].filter(o=>(o.dataset.z|0)<0).sort((a,b)=>(a.dataset.z|0)-(b.dataset.z|0)).forEach(o=>top.insertBefore(o, boss)); }
export function setSpawnPlace(i, p){ const en=curCard(), ms=en && en.missSpawn; if(!ms) return;
  ms.slots=Array.from({length:Math.max(ms.max||2, i+1)},(_,k)=>Object.assign({}, spawnSlot(ms,k))); Object.assign(ms.slots[i], p);
  spawns.forEach(S=>{ if(S.slot===i) spawnPlace(S.el, ms.slots[i]); }); }
export function spawnAlive(id){ return id==null ? spawns.length>0 : spawns.some(S=>S.id===id && S.hp>0); }
export function spawnCount(){ return spawns.length; }
export function spawnInfo(id){ const S=spawns.find(x=>x.id===id); return S ? { card:S.card, slot:S.slot } : null; }
export function clearSpawn(){ spawns.forEach(S=>{ clearTimeout(S.t); S.el.remove(); }); spawns=[]; }
const spawnCards=ms=>[].concat(ms && ms.card || []);
export function preloadSpawn(en){ const ms=en && en.missSpawn; spawnCards(ms).forEach(k=>{ const c=GAME_CONFIG.enemies[k]; if(!c) return; const st=imgStem(c);
  [ENEMY_ENTER[st], ENEMY_IDLE[st], ENEMY_ATK[st]].forEach(x=>{ const d=x && (x.dir||x); if(typeof d==='string') loadClip(d); }); }); }
/* 回傳 { id, hp, card }；站位滿了回 null */
export function summonSpawn(){
  const en=curCard(), ms=en && en.missSpawn; if(!ms) return null;
  const max=ms.max||2; if(spawns.length>=max) return null;
  /* 三隻各有固定站位（12-18 A.L.「三隻子機都有固定站位」）：名單第 i 隻＝站位 i；空著的站位隨機挑一個，生的就是那個站位的那一隻（名單比站位短才退回隨機挑卡） */
  const cl=spawnCards(ms), free=[0,1,2,3].filter(k=>k<max && !spawns.some(S=>S.slot===k)); if(!free.length) return null;
  const slot=free[(Math.random()*free.length)|0], ck=cl.length>slot ? cl[slot] : cl[(Math.random()*cl.length)|0], c=GAME_CONFIG.enemies[ck], top=$('top'); if(!c || !top) return null;
  const st=imgStem(c), E=ENEMY_ENTER[st], I=ENEMY_IDLE[st], Ld=E && clipCache[E.dir], Li=I && clipCache[typeof I==='string'?I:I.dir];
  const el=document.createElement('img'); el.className='en-spawn'; el.alt='';
  const px=(Li&&Li.j&&Li.j.px)||(Ld&&Ld.j&&Ld.j.px)||[1,1.4];
  el.style.cssText='position:absolute;pointer-events:none;z-index:4;object-fit:contain;'; el._px=px; spawnPlace(el, spawnSlot(ms, slot)); const h=parseFloat(el.style.height);
  el.src=asset(c.image)||''; if(c.spawnTone) el.style.filter=c.spawnTone; top.appendChild(el); spawnPlace(el, spawnSlot(ms, slot));   // 再擺一次：進了 DOM 才排得了圖層
  const S={ id:++spawnSeq, el, hp:ms.hp||100, t:0, card:ck, slot }; spawns.push(S);
  const play=(L, loop, fps, after)=>{ if(!L||!L.fr){ if(after) after(); return; } let i=0; const N=L.fr.length, dt=1000/(fps||L.j.fps||24);
    const step=()=>{ if(spawns.indexOf(S)<0 || S.hp<=0) return; el.src=L.fr[i].src; padFit(el, rcOf(L.j,i), parseFloat(el.style.width)||0, parseFloat(el.style.height)||0); i++; if(i>=N){ if(loop) i=0; else { if(after) after(); return; } } S.t=setTimeout(step, dt); }; step(); };
  const idle=()=>play(Li, true); S.idle=idle; S.play=play;
  if(Ld && Ld.fr){ const T=Ld.fr.length*1000/(Ld.j.fps||24); el.animate([{translate:`0 ${h}px`,easing:'cubic-bezier(.2,.7,.3,1)'},{translate:`0 ${-h*0.04}px`,offset:0.8,easing:'ease-in-out'},{translate:'0 0'}],{duration:T}); play(Ld, false, 0, idle); }
  else idle();
  return { id:S.id, hp:S.hp, card:ck };
}
/* 分離怪自己出手（12-18 A.L.「節制者的子機怎麼不會攻了」）：牠的圈落下 ⇒ 在牠的站位上播牠卡上的攻擊片（ENEMY_ATK，-2970／-2985 交件的撲抓），
   播完回待機；回傳「還要幾毫秒才打到」（片的 hit 格），defense 照它延後扣血。沒有片／牠已倒下回 0（當場算）。 */
export function spawnStrike(id){ const S=spawns.find(x=>x.id===id); if(!S || S.hp<=0 || !S.play) return 0;
  const c=GAME_CONFIG.enemies[S.card], A=c && ENEMY_ATK[imgStem(c)], L=A && clipCache[A.dir]; if(!L || !L.fr) return 0;
  clearTimeout(S.t); const fps=L.j.fps||24; S.play(L, false, fps, S.idle);
  return Math.round((A.hit!=null ? A.hit : L.fr.length-1)*1000/fps); }
/* 傷害先吃分離怪的那一份（先出來的先扣）；本體的血本來就含這幾份，所以這裡只記帳、不改 enemyHp */
export function spawnAbsorb(d){ let rem=d; for(const S of spawns){ if(!(rem>0)) break; if(S.hp<=0) continue; const t=Math.min(S.hp, rem); S.hp-=t; rem-=t;
  if(S.hp>0) continue; clearTimeout(S.t); const el=S.el; el.style.transformOrigin='50% 100%';
  const a=el.animate([{ transform:'scale(1,1)', opacity:1, filter:'brightness(1)' },{ transform:'scale(1.06,.55)', opacity:.7, filter:'brightness(1.6)', offset:.4 },{ transform:'scale(1.2,.05)', opacity:0, filter:'brightness(2)' }],{ duration:700, easing:'ease-in', fill:'forwards' });
  a.onfinish=()=>{ el.remove(); spawns=spawns.filter(x=>x!==S); }; } }
/* ══ 細煙帶（`wisps`，ver -2976，Ray 裂肉獸：「要加程式煙，不要用現成的，參考 GPT 去煙之前的樣子」）══
   原圖的煙＝**一條條有描邊的淡色煙帶**，從管頂冒出、一邊往上飄一邊左右捲（不是一團團的霧）。
   作法：每一縷是一個往上走、左右擺動（振幅越往上越大）的「頭」，煙帶＝頭走過的最近 N 個點；
   兩趟描線（外層灰邊、內層淡色），寬度兩端細中間粗，整縷隨年齡淡出。座標寫在立繪畫布（`canvas`）上，跟著立繪的框走。
   收：換怪（setEnemy 重叫）／打完（state.over）。 */
let wispFx=null;
function stopWisps(){ if(!wispFx) return; cancelAnimationFrame(wispFx.raf); wispFx.cv.remove(); wispFx=null; }
function startWisps(cfg){
  stopWisps(); if(!cfg) return;
  const top=$('top'); if(!top) return;
  const cv=document.createElement('canvas'); cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3';
  top.appendChild(cv); const cx=cv.getContext('2d'), ws=[], rnd=(a,b)=>a+Math.random()*(b-a), dpr=Math.min(2, window.devicePixelRatio||1);
  const S={ cv, raf:0, last:performance.now(), acc:0 }; wispFx=S;
  const tick=now=>{ if(wispFx!==S) return; const dt=Math.min(now-S.last,50); S.last=now;
    const W=top.clientWidth, H=top.clientHeight; if(cv.width!==Math.round(W*dpr)){ cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); }
    if(state.over && !ws.length){ stopWisps(); return; }
    const eImg=$('enemyImg'); const r=eImg && canvasBoxInTop(eImg, { canvas:cfg.canvas, box:[0,0,cfg.canvas[0],cfg.canvas[1]] });
    if(r && !state.over){ const k=r.width/cfg.canvas[0]; S.acc+=dt*(cfg.rate||1.6)/1000;
      while(S.acc>=1){ S.acc-=1; const [px,py]=cfg.pts[(Math.random()*cfg.pts.length)|0];
        ws.push({ x0:r.left+px*k, y0:r.top+py*k, k, t:0, life:rnd(3800,5200), v:rnd(0.010,0.022)*(cfg.rise||1), f:rnd(0.0012,0.0022), ph:rnd(0,6.28), amp:rnd(26,46), sw:Math.random()<0.5?-1:1, pts:[] }); } }
    cx.setTransform(dpr,0,0,dpr,0,0); cx.clearRect(0,0,W,H); cx.lineCap='round'; cx.lineJoin='round';
    const len=cfg.len||22, wid=(cfg.width||9);
    for(let i=ws.length-1;i>=0;i--){ const w=ws[i]; w.t+=dt; if(w.t>w.life){ ws.splice(i,1); continue; }
      /* 一整條煙帶＝一段往上走的波：尾端在 y0−up，頭在更上面 L；沿長度做正弦擺動（越往上擺越大），波隨時間往上傳 */
      const K=w.k*3, up=w.v*w.t*K, L=(cfg.lenPx||90)*K*Math.min(1,w.t/900), N=26; w.pts.length=0;
      for(let m=0;m<N;m++){ const u=m/(N-1), sy=w.y0-up-u*L, A=w.amp*K*(0.15+0.85*u)*Math.min(1,0.4+w.t/1600);
        w.pts.push([ w.x0 + w.sw*A*Math.sin(w.ph + u*4.2 - w.t*w.f*2.2) + w.sw*up*0.25*u, sy ]); }
      const q=w.t/w.life, al=(q<0.12?q/0.12:1)*(1-q*q)*(cfg.alpha||0.9), n=w.pts.length; if(n<3) continue;
      for(const pass of [0,1]){ cx.strokeStyle=pass? (cfg.col||'rgba(226,234,226,1)') : (cfg.edge||'rgba(120,132,126,1)'); cx.globalAlpha=al*(pass?1:0.8);
        for(let j=1;j<n;j++){ const u=j/(n-1), prof=Math.sin(Math.PI*u)**0.8, lw=Math.max(0.6, wid*w.k*3*prof*(1+q*0.6)) + (pass?0:2.2);
          cx.lineWidth=lw; cx.beginPath(); cx.moveTo(w.pts[j-1][0],w.pts[j-1][1]); cx.lineTo(w.pts[j][0],w.pts[j][1]); cx.stroke(); } } }
    cx.globalAlpha=1; S.raf=requestAnimationFrame(tick); };
  S.raf=requestAnimationFrame(tick);
}
let dmgSmoke=null;
function stopDamageSmoke(){ if(!dmgSmoke) return; cancelAnimationFrame(dmgSmoke.raf); dmgSmoke.cv.remove(); dmgSmoke=null; }
function startDamageSmoke(cfg){
  stopDamageSmoke(); if(!cfg) return;
  const top=$('top'); if(!top) return;
  const cv=document.createElement('canvas'); cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3';
  top.appendChild(cv); const cx=cv.getContext('2d'), puffs=[], rnd=(a,b)=>a+Math.random()*(b-a);
  const S={ cv, raf:0, last:performance.now(), acc:0, fallAt:0 }; dmgSmoke=S;
  const tick=now=>{ if(dmgSmoke!==S) return; const dt=Math.min(now-S.last,60); S.last=now;
    const W=top.clientWidth, H=top.clientHeight; if(cv.width!==W||cv.height!==H){ cv.width=W; cv.height=H; }
    const eImg=$('enemyImg'), el=(idleEl && idleEl.isConnected) ? idleEl : eImg;
    const ratio=state.enemyMax ? state.enemyHp/state.enemyMax : 1, falling=!!(el && el._falling);
    if(falling && !S.fallAt) S.fallAt=now;
    if(state.over && !falling && !puffs.length){ stopDamageSmoke(); return; }
    if(S.fallAt && now-S.fallAt>3000 && !puffs.length){ stopDamageSmoke(); return; }
    const emit = (ratio<=(cfg.hp||0.5) || falling) && !(S.fallAt && now-S.fallAt>2600);
    if(emit && eImg){ const r=canvasBoxInTop(eImg, { canvas:cfg.canvas, box:[0,0,cfg.canvas[0],cfg.canvas[1]] });
      if(r){ const tr=top.getBoundingClientRect(), br=el.getBoundingClientRect();   // 立繪被 transform 推走多少（斜墜／受擊抖）
        const dx=br.left-tr.left-el.offsetLeft, dy=br.top-tr.top-el.offsetTop, k=r.width/cfg.canvas[0];
        const rate=(cfg.rate||14)*(1+1.6*Math.max(0,(cfg.hp||0.5)-ratio)/(cfg.hp||0.5));   // 每秒幾團，血越少越密
        S.acc+=dt*rate/1000;
        while(S.acc>=1){ S.acc-=1; const [px,py]=cfg.pts[(Math.random()*cfg.pts.length)|0];
          const vm=cfg.rise||1, sm=cfg.size||1;   /* `rise`＝往上飄的倍率、`size`＝煙團大小倍率、`col`＝[r,g,b]（裂肉獸的管頂白煙，ver -2976） */
          puffs.push({ x:r.left+px*k+dx+rnd(-8,8)*k*3, y:r.top+py*k+dy, vx:(cfg.col?rnd(-0.03,0.03):rnd(0.04,0.09))*W/390, vy:-rnd(0.05,0.11)*vm*W/390, r0:rnd(12,20)*k*3*sm, life:rnd(1800,2600), a:0, g:rnd(30,55)|0, c:cfg.col||null });   /* -2490b：深灰、大團、慢一點 —— 純黑在夜空與暗色船身上看不見 */ } } }
    cx.clearRect(0,0,W,H);
    for(let i=puffs.length-1;i>=0;i--){ const p=puffs[i]; p.a+=dt; if(p.a>p.life){ puffs.splice(i,1); continue; }
      const q=p.a/p.life, x=p.x+p.vx*p.a, y=p.y+p.vy*p.a, rr=p.r0*(1+q*3.5), al=0.92*(q<0.1?q/0.1:1)*(1-q*q);
      const C=p.c ? p.c.join(',') : `${p.g},${p.g},${p.g}`, A=p.c ? al*(cfg.alpha||0.55) : al; const gr=cx.createRadialGradient(x,y,0,x,y,rr); gr.addColorStop(0,`rgba(${C},${A.toFixed(3)})`); gr.addColorStop(1,`rgba(${C},0)`);
      cx.fillStyle=gr; cx.beginPath(); cx.arc(x,y,rr,0,6.283); cx.fill(); }
    S.raf=requestAnimationFrame(tick); };
  S.raf=requestAnimationFrame(tick);
}
/* ══ 空賊船的雲與煙（ver -2865／-2866，空戰副理；Ray 11-21：「前景要有雲霧飄過」「用程式給船拉兩條細煙尾巴」）══
   一張畫布兩件事，只在空戰的船（isAirShip）上跑：
   ⓪ 船尾兩條細煙＋船首下緣一條雲線（`SHIP_TRAIL[立繪名]`，config）：跟著待機層的框走（漂移／縮放／翻轉），往船尾流走變淡。
   ② 前景雲霧：每隔幾秒一大片半透明的霧從機頭那一側的畫面外飄進來、橫過船前、往船尾出去（世界往船尾流）。
   顏色一律取**這一場的戰鬥背景**（亮部＋暗部兩色）⇒ 清晨／白天／黃昏／夜晚自然各一版。
   ⚠ -2865 的「船底雲浪＋墊原圖船底」（補浪花羽化掉的船首下緣）已撤（-2866）：4、5 號改用「飛空船」提示詞重跑，本來就沒有浪。
   收：換怪（setEnemy 重叫）／打完（state.over：不再噴，剩下的散完自己拆）。 */
let shipAir=null;
const skyToneCache={};
function skyTone(url){
  if(!url) return Promise.resolve(null);
  if(skyToneCache[url]) return skyToneCache[url];
  return skyToneCache[url]=new Promise(res=>{ const im=new Image();
    im.onload=()=>{ try{ const c=document.createElement('canvas'); c.width=24; c.height=24; const x=c.getContext('2d'); x.drawImage(im,0,0,24,24);
      const d=x.getImageData(0,0,24,24).data, px=[]; for(let i=0;i<d.length;i+=4) px.push([d[i],d[i+1],d[i+2], d[i]*0.3+d[i+1]*0.59+d[i+2]*0.11]);
      px.sort((a,b)=>b[3]-a[3]); const avg=(a,b)=>{ const s=[0,0,0]; for(let i=a;i<b;i++) for(let k=0;k<3;k++) s[k]+=px[i][k]; return s.map(v=>v/(b-a)); };
      res({ hi:avg(0, Math.ceil(px.length*0.12)), mid:avg(Math.floor(px.length*0.35), Math.floor(px.length*0.65)) }); }catch(_){ res(null); } };
    im.onerror=()=>res(null); im.src=url; });
}
function stopShipAir(){ if(!shipAir) return; cancelAnimationFrame(shipAir.raf); shipAir.cv.remove(); if(shipAir.pitch) for(const t of [idleEl, $('enemyImg')]) if(t) t.style.rotate=''; shipAir=null; }
function startShipAir(en){
  stopShipAir(); if(!isAirShip(en)) return;
  const top=$('top'); if(!top) return;
  const cv=document.createElement('canvas'); cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3';
  top.appendChild(cv); const cx=cv.getContext('2d'), rnd=(a,b)=>a+Math.random()*(b-a);
  const mixc=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  /* 預設色（背景還沒取到）：灰白 */
  const S={ cv, raf:0, last:performance.now(), mists:[], nextMist:performance.now()+rnd(1200,2600),
            lit:[236,240,246], sh:[170,182,200], fwd:fwdOf(en) }; shipAir=S;
  { const T=SHIP_TRAIL[imgStem(en)] || {}, c=T.prop || [1336,715], bw=T.bow || [417,810]; S.pitch=T.pitch||0;
    /* 螺旋槳中心兩條＝遠（細淡、略高）／近（粗亮、略低）——前後關係不是上下關係（-2867）；
       船首下緣一條雲線（-2870，Ray「船首下緣也拉雲線」）：較粗、較淡、往下微沉，沿船底往後拖。 */
    S.trailPts=[[c[0],c[1]-9],[c[0],c[1]+9],bw];
    S.trailSty=[{ al:0.30, w:0.55, ph:0 },{ al:0.60, w:1, ph:2.1 },{ al:0.42, w:2.4, ph:4.2, sink:0.012 }];
    S.trails=S.trailPts.map(()=>[]); }
  skyTone(battleBgName() || null).then(t=>{ if(shipAir!==S || !t) return;
    S.lit=mixc(t.hi,[255,255,255],0.35); S.sh=mixc(t.mid,t.hi,0.45); });
  /* 一團雲：三顆重疊的軟球（亮部在上、暗部壓底），比單一漸層圓像雲 */
  const puff=(x,y,r,al,k)=>{ if(al<=0.004) return;
    const L=S.lit, D=S.sh;
    for(const [ox,oy,s,c] of [[0,0.18,1,D],[-0.35,-0.05,0.72,L],[0.32,0.02,0.66,L]]){
      const px=x+ox*r*k, py=y+oy*r, rr=r*s, g=cx.createRadialGradient(px,py,0,px,py,rr);
      g.addColorStop(0,`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${al.toFixed(3)})`); g.addColorStop(0.55,`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${(al*0.6).toFixed(3)})`); g.addColorStop(1,`rgba(${c[0]|0},${c[1]|0},${c[2]|0},0)`);
      cx.fillStyle=g; cx.beginPath(); cx.arc(px,py,rr,0,6.283); cx.fill(); } };
  const tick=now=>{ if(shipAir!==S) return;
    if(curCard()!==en || !cv.isConnected){ stopShipAir(); return; }
    const dt=Math.min(now-S.last,60); S.last=now;
    const W=top.clientWidth, H=top.clientHeight, dpr=Math.min(2, window.devicePixelRatio||1);
    if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){ cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); }
    cx.setTransform(dpr,0,0,dpr,0,0); cx.clearRect(0,0,W,H);
    const el=(idleEl && idleEl.isConnected) ? idleEl : null, falling=!!((el||$('enemyImg'))||{})._falling;
    const live=!state.over && !falling, back=-S.fwd;   // back＝船尾方向（畫面 x 的正負）
    /* 船首起伏（SHIP_TRAIL.pitch 度，-2871）：獨立 `rotate` 屬性（不碰 transform／scale／translate），船頭朝左 ⇒ 正角＝船首往下點 */
    if(S.pitch){ const d=live ? (S.pitch*(Math.sin(now/1100*Math.PI)*0.8+Math.sin(now/470)*0.2)*-S.fwd).toFixed(3)+'deg' : '';
      for(const t of [idleEl, $('enemyImg')]) if(t) t.style.rotate=d; }
    /* ⓪ 船尾兩條細煙（ver -2866，Ray：「用程式給船拉兩條細煙尾巴」）：SHIP_TRAIL[立繪名]＝兩個畫布點（沒寫＝船尾預設兩點）。
       每幀在點上落一個節點，節點往船尾流走、變淡、略變粗 ⇒ 船漂移時尾巴自然拉出弧線。 */
    { const tr=top.getBoundingClientRect(); let m=null;
      if(el && idleJ){ const br=el.getBoundingClientRect(), b=idleJ.box, kx=br.width/b[2], ky=br.height/b[3];
        m={ x:c=> br.left-tr.left + (S.fwd>0 ? (b[0]+b[2]-c) : (c-b[0]))*kx, y:c=> br.top-tr.top + (c-b[1])*ky, k:kx }; }
      else { const eI=$('enemyImg'), r=eI && eI.getAttribute('src') && canvasBoxInTop(eI, { canvas:[1536,1024], box:[0,0,1536,1024] });
        if(r){ const k=r.width/1536; m={ x:c=> r.left+(S.fwd>0 ? 1536-c : c)*k, y:c=> r.top+c*k, k }; } }
      if(m && live) S.trailPts.forEach((p,i)=>S.trails[i].push({ x:m.x(p[0]), x0:m.x(p[0]), y:m.y(p[1]), a:0, w:m.k }));
      const sp=back*0.16*W/390;
      S.trails.forEach((tl,ti)=>{ const st=S.trailSty[ti];
        for(const q of tl){ q.a+=dt; q.x+=sp*dt; q.y+=(Math.sin((q.a+q.x)/260+st.ph)*0.02+(st.sink||0))*dt*W/390; }
        /* -2871 Ray「雲線要一路拉到畫面外」：不再按時間收，節點流出畫面才丟；f＝從噴口到畫面邊走了幾成（淡化與變粗跟著它） */
        while(tl.length && (back>0 ? tl[0].x>W+40 : tl[0].x<-40)) tl.shift();
        for(let i=1;i<tl.length;i++){ const q0=tl[i-1], q1=tl[i], span=Math.max(40, back>0 ? W-q1.x0 : q1.x0), f=Math.min(1, Math.abs(q1.x-q1.x0)/span)*0.85;
          cx.strokeStyle=`rgba(${S.lit[0]|0},${S.lit[1]|0},${S.lit[2]|0},${(st.al*(1-f)*(1-f)).toFixed(3)})`;
          cx.lineWidth=Math.max(0.6, (4+10*f)*q1.w*st.w); cx.lineCap='round';
          cx.beginPath(); cx.moveTo(q0.x,q0.y); cx.lineTo(q1.x,q1.y); cx.stroke(); } }); }
    /* ② 前景雲霧：機頭那一側的畫面外進、船尾那一側出；一片＝一串軟團，橫跨 0.6~1.1 個畫面寬 */
    if(live && now>=S.nextMist){ S.nextMist=now+rnd(5200,9000);
      const span=W*rnd(0.6,1.1), n=7+((Math.random()*4)|0), y0=H*rnd(0.18,0.85), lobes=[];
      for(let k=0;k<n;k++) lobes.push({ dx:(k/(n-1)-0.5)*span, dy:rnd(-0.07,0.07)*H, r:H*rnd(0.16,0.28), ph:Math.random()*6.283 });
      const dur=rnd(3600,5200);
      S.mists.push({ lobes, y0, span, dur, t:0, peak:rnd(0.42,0.62) }); }
    for(let i=S.mists.length-1;i>=0;i--){ const m=S.mists[i]; m.t+=dt; const q=m.t/m.dur; if(q>=1){ S.mists.splice(i,1); continue; }
      const from=-back*(W/2+m.span/2+H*0.3), to=back*(W/2+m.span/2+H*0.3), cxm=W/2+from+(to-from)*q;   // 機頭側 → 船尾側
      const al=m.peak*Math.sin(Math.PI*Math.min(1,Math.max(0,q)));
      for(const l of m.lobes) puff(cxm+l.dx, m.y0+l.dy+Math.sin(m.t/900+l.ph)*H*0.01, l.r*(1+0.08*Math.sin(m.t/700+l.ph)), al*0.55, 1.2); }
    if(!live && !S.mists.length && !S.trails.some(t=>t.length)){ stopShipAir(); return; }
    S.raf=requestAnimationFrame(tick); };
  S.raf=requestAnimationFrame(tick);
}
function playBroadside(fx){
  const top=$('top'), eImg=$('enemyImg'); if(!top || !eImg || !fx || !fx.ports) return;
  const r=canvasBoxInTop(eImg, { canvas:fx.canvas, box:[0,0,fx.canvas[0],fx.canvas[1]] }); if(!r) return;
  if(broadsideCv) broadsideCv.remove();
  const W=top.clientWidth, H=top.clientHeight, cv=document.createElement('canvas'); broadsideCv=cv;
  cv.width=W; cv.height=H; cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4';
  top.appendChild(cv); const cx=cv.getContext('2d');
  const k=r.width/fx.canvas[0], gap=fx.gap||55, rnd=(a,b)=>a+Math.random()*(b-a);
  const shots=fx.ports.map(([x,y],i)=>({ x:r.left+x*k, y:r.top+y*k, t:i*gap }));
  const puffs=[]; shots.forEach(s=>{ for(let j=0;j<5;j++) puffs.push({ x:s.x, y:s.y, t:s.t+30+j*25, vx:rnd(0.55,1.1)*W/390, vy:rnd(-0.06,0.03)*W/390, r0:rnd(5,9)*k*3, life:rnd(700,1100), g:rnd(150,200)|0 }); });
  const t0=performance.now(), END=shots[shots.length-1].t+1300;
  const tick=now=>{ if(broadsideCv!==cv) return; const t=now-t0; cx.clearRect(0,0,W,H);
    cx.globalCompositeOperation='source-over';
    for(const p of puffs){ const a=t-p.t; if(a<0||a>p.life) continue; const q=a/p.life;   // 煙：往右（船尾）快速拖走、越飄越大越淡
      const x=p.x+p.vx*a, y=p.y+p.vy*a-q*8, rr=p.r0*(1+q*3.2);
      const gr=cx.createRadialGradient(x,y,0,x,y,rr); gr.addColorStop(0,`rgba(${p.g},${p.g},${p.g-8},${(0.55*(1-q)).toFixed(3)})`); gr.addColorStop(1,`rgba(${p.g},${p.g},${p.g-8},0)`);
      cx.fillStyle=gr; cx.beginPath(); cx.arc(x,y,rr,0,6.283); cx.fill(); }
    cx.globalCompositeOperation='lighter';
    for(const s of shots){ const a=t-s.t; if(a<0||a>170) continue; const q=a/170, rr=(18+40*q)*k*3*(1-q*0.3);   // 火光：朝鏡頭爆開的一團白黃光＋幾道放射焰
      const gr=cx.createRadialGradient(s.x,s.y,0,s.x,s.y,rr); gr.addColorStop(0,`rgba(255,250,220,${(1-q).toFixed(3)})`); gr.addColorStop(0.35,`rgba(255,190,80,${(0.85*(1-q)).toFixed(3)})`); gr.addColorStop(1,'rgba(255,90,20,0)');
      cx.fillStyle=gr; cx.beginPath(); cx.arc(s.x,s.y,rr,0,6.283); cx.fill();
      cx.strokeStyle=`rgba(255,220,140,${(0.9*(1-q)).toFixed(3)})`; cx.lineWidth=Math.max(1,2.2*k*3*(1-q));
      for(let j=0;j<6;j++){ const ang=j*1.047+s.t, L=rr*1.5; cx.beginPath(); cx.moveTo(s.x,s.y); cx.lineTo(s.x+Math.cos(ang)*L, s.y+Math.sin(ang)*L); cx.stroke(); } }
    if(t<END) requestAnimationFrame(tick); else { cv.remove(); if(broadsideCv===cv) broadsideCv=null; } };
  requestAnimationFrame(tick);
}
/* ══ 戶外空戰生物型的主動攻擊（ver -2500，Ray：「大部份的空中戰生物都是快速下潛（斜前），像樹生龍一樣
   從下方往上劃過再從畫面外飛進畫面；或者快速上飛（斜後），然後從斜上方俯衝劃過再從畫面外飛進畫面」）══
   兩型每一發隨機一種：① 斜前下潛出畫面 → 放大從下方往上劃過（撞到玩家在正中）→ 從機尾那側畫面外飛回、追過頭一點再停
   ② 斜後上飛出畫面 → 放大從斜上方俯衝劃過 → 同上飛回。
   ⚠ 全程一支 el.animate（transform）—— 漂移用的是獨立 translate／scale，兩者疊加不打架；
     受擊的 CSS 動畫蓋不過 WAAPI（-2457 斜墜踩過的同一件事）。回傳撞到玩家的那一刻（defense 照它延後扣血）。 */
let airAtk=null;
/* ══ A 的準備動作（ENEMY_ATK 的 `prep:true`，ver -2546，Ray：「centipi_dive_joined_v2_cut 蜈蚣用這個，動畫跑完就平移出畫面」
   「那是 A 的準備動作，A 等等給你」）══ 有準備動作的空戰生物：先播那一支（側面轉正、下潛），播完停在最後一格往下平移出畫面，
   再接劃過（A 的動畫還沒到之前沿用程式的劃過）→ 從畫面外飛回。回傳撞到玩家的那一刻（含準備動作的長度）。 */
const PREP_SLIDE_TAIL_MS=140;   // 動畫播完之後還要再滑多久才完全出畫面
const PREP_PULL_MS=200;         // 下潛前「快速拉到定位」的長度
/* -2547 Ray「怎麼留了個尾巴在那裡」：只剩尾巴的那幾格（slideFrom 之後）就邊播邊往下滑出去，不等播完才開始滑。
   -2548 Ray「下潛動作的消失點一定要在操作盤線以下才不會穿幫，所以在下潛前一定要快速拉到定位再放動畫」：
   先把牠往下拉，讓動畫畫布的下緣（頭衝出去的那條線）落到 #top 的下緣（＝操作盤線）以下一點（#top 會裁掉），再播。 */
function airPrepAssault(en, c, L){
  const top=$('top'), el0=idleEl || $('enemyImg'); if(!top || !el0) return 0;
  const N=L.fr.length, fps=L.j.fps||24, Tclip=Math.round(N*1000/fps), H=top.clientHeight;
  const tail=(c.slide && c.slide.tail!=null) ? c.slide.tail : PREP_SLIDE_TAIL_MS;
  const from=Math.max(0, Math.min(N-1, c.slideFrom!=null ? c.slideFrom : N-4)), tSlide=Math.round(from*1000/fps), slideMs=Tclip-tSlide+tail;
  /* 拉多少：動畫畫布在畫面上的下緣 → 操作盤線以下 4%（多一點餘裕給漂移的上下浮動） */
  /* 量法：在動畫畫布會擺的那個框放一個看不見的量尺，套上同一組漂移的 translate／scale，直接量它的下緣（不用推算，-2548 推算差了 36px） */
  const tr=top.getBoundingClientRect(), box=canvasBoxInTop($('enemyImg'), L.j);
  let boxBottom=el0.getBoundingClientRect().bottom;
  if(box){ const pr=document.createElement('div');
    pr.style.cssText=`position:absolute;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;visibility:hidden;pointer-events:none;`;
    pr.style.translate=el0.style.translate; pr.style.scale=el0.style.scale; pr.style.transformOrigin=getComputedStyle(el0).transformOrigin;
    el0.after(pr); boxBottom=pr.getBoundingClientRect().bottom; pr.remove(); }
  const sl=c.slide;   /* `slide:{dx,dy,scale,ms}`（ver -2786，羽蛇 rollinB：「平移出畫面外 往斜下移動 要有一點拉近」）：不先往下拉定位，從 slideFrom 起往機頭那側斜下平移出畫面、同時放大；dx/dy＝上半畫面寬／高的倍數 */
  const dy=sl ? 0 : Math.max(0, Math.round(tr.bottom - boxBottom + H*0.04));
  [].concat(en.assaultSe || 'se_enemy_dragonroar').forEach(k=>playEntranceSe(k));   // assaultSe 可寫陣列（ver -2768，羽蛇：叫聲＋劃破空氣）
  const busy={ dead:false, freeze:true, a:[], cancel(){ this.dead=true; this.a.forEach(x=>{ try{ x.cancel(); }catch(_){} }); } }; airAtk=busy;   // 準備動作期間佔住 airAtk（換怪／打死時 stopAirDrift 會 cancel）
  /* 上浮方向＝下潛的反方向（ver -2788，Ray：「上拉要跟下降反方向」）：沿下潛向量倒退 H×rise 的距離 */
  const dvx=sl ? fwdOf(en)*top.clientWidth*(sl.dx||0.6) : 0, dvy=sl ? H*(sl.dy||1.1) : 1, dl=Math.hypot(dvx,dvy)||1;
  const rr=sl && sl.rise ? H*sl.rise : 0, rx=-Math.round(dvx/dl*rr), ry=-Math.round(dvy/dl*rr), pullMs=sl && sl.rise ? (sl.riseMs||320) : PREP_PULL_MS;   /* `slide.rise`（ver -2787，Ray：「先往上升一點點再轉身下潛」）：先往上浮 H×rise 再播 */
  busy.a.push(el0.animate([{ transform:'none' },{ transform:`translate(${rx}px, ${dy+ry}px)` }], { duration:pullMs, easing:'cubic-bezier(.2,.7,.3,1)', fill:'forwards' }));
  setTimeout(()=>{ if(busy.dead || airAtk!==busy) return;
    setTimeout(()=>{ if(busy.dead || airAtk!==busy) return; const e2=idleEl || clipEl; if(!e2) return;
      if(sl){ const f=fwdOf(en), W=top.clientWidth; e2.style.transformOrigin='50% 50%';
        busy.a.push(e2.animate([{ transform:`translate(${rx}px, ${ry}px)` },{ transform:`translate(${rx+f*W*(sl.dx||0.6)}px, ${ry+H*(sl.dy||1.1)}px) scale(${sl.scale||1.3})` }], { duration:slideMs, easing:'cubic-bezier(.4,0,.85,.6)', fill:'forwards' })); return; }
      busy.a.push(e2.animate([{ transform:`translateY(${dy}px)` },{ transform:`translateY(${dy+H*1.25}px)` }], { duration:slideMs, easing:'cubic-bezier(.35,0,.9,.55)', fill:'forwards' })); }, tSlide);
    const toSweep=()=>{ if(busy.dead || airAtk!==busy) return;
      const e2=idleEl || clipEl; if(e2) e2.style.opacity='0';
      busy.a.forEach(x=>{ try{ x.cancel(); }catch(_){} }); busy.a=[];
      if(idleEl && idleFr){ placeIdle(); runIdle(); } else { if(clipEl){ clipEl.remove(); clipEl=null; } $('enemyImg').style.visibility=''; }
      airAtk=null; if(e2) e2.style.opacity='';
      const S2=c.sweep && clipCache[c.sweep]; if(c.sweepImg) airTopSweep(en, c.sweepImg); else if(S2 && S2.fr) airBellySweep(en, S2); else airAssault(en, { noOut:true }); };
    playActionClip('atk', ()=>{ setTimeout(toSweep, tail); }, { hold:true });
  }, pullMs);
  /* 撞到的時間＝拉到定位＋準備動作＋滑完＋A 本體撞到的那一刻（有 A 動畫＝腹面上衝的一半；沒有＝程式劃過的一半） */
  const S2=c.sweep && clipCache[c.sweep] && clipCache[c.sweep].fr;
  return Math.round(pullMs+Tclip+tail+(c.sweepImg ? TOP_SWEEP_MS*0.5 : S2 ? BELLY_SWEEP_MS*BELLY_HIT : AIR_SWEEP_MS*0.5));
}
/* ══ A 本體：俯視圖快速劃過（ENEMY_ATK 的 `sweepImg`，ver -2787／-2788，Ray：「攻擊用 topdown view 那張快速劃過 用程式給點殘影」）══
   一張靜態俯視圖（頭朝機頭那側＝跟側面立繪同向）從操作盤線底下、機尾那側斜衝到畫面另一側上方出去，圖轉到頭對準行進方向；
   後面拖幾張同路徑、延遲幾十毫秒、越來越淡的分身＝殘影。衝到一半撞到玩家，衝出去之後待機那一隻從畫面外飛回（同腹面上衝）。 */
const TOP_SWEEP_MS=420, TOP_SIZE=1.25, TOP_GHOSTS=[[40,.5],[80,.32],[120,.2],[165,.11]];   // SIZE＝圖寬佔上半畫面寬的倍數；GHOSTS＝[延遲 ms, 不透明度]
/* `opts.ang`／`opts.final`（ver -3066，羽蛇的擊敗演出 deathFx:'dive'）：指定行進方向（度，90＝由上往下）；
   final＝最後一擊：劃完就沒了 —— 不飛回、原位那一隻一直藏著，回傳整段毫秒數（給 combat 延後閉棺）。 */
function airTopSweep(en, src, opts){
  opts=opts||{};
  const top=$('top'), eImg=$('enemyImg'); if(!top || !eImg) return 0;
  const W=top.clientWidth, H=top.clientHeight, w=W*TOP_SIZE;
  const idle=idleEl || eImg; idle.style.opacity='0';
  const ang=opts.ang!=null ? opts.ang : Math.random()*360, rad=ang*Math.PI/180, ux=Math.cos(rad), uy=Math.sin(rad);   // -2791 Ray：「劃過的角度隨機」—— 每一次隨機一個行進方向（全 360°）
  const D=Math.hypot(W,H)+w*1.3, sx=W/2-ux*D/2, sy=H/2-uy*D/2+H*0.15, ex=W/2+ux*D/2, ey=H/2+uy*D/2+H*0.15;
  const rot=ang-180, flip=1;   // 原圖頭朝左（＝180°）：轉到頭對準行進方向；俯視圖左右對稱，不必鏡射
  const pos=(x,y)=>`translate(${x-W/2}px, ${y-H/2}px) rotate(${rot}deg) scaleX(${flip})`;
  const kf=[{ transform:pos(sx,sy) },{ transform:pos(ex,ey) }];
  const mk=(op)=>{ const im=document.createElement('img'); im.className='en-belly'; im.alt=''; im.src=src;
    im.style.cssText=`position:absolute;left:${(W-w)/2}px;top:0;width:${w}px;height:auto;translate:0 ${H/2}px;margin-top:${-w*0.32}px;pointer-events:none;z-index:${op<1?2:3};opacity:${op};`; eImg.after(im); return im; };
  const ims=[], as=[], ease='cubic-bezier(.3,.05,.7,.95)';
  TOP_GHOSTS.slice().reverse().forEach(([d,op])=>{ const g=mk(op); g.style.filter='blur(1.5px)'; ims.push(g); as.push(g.animate(kf, { duration:TOP_SWEEP_MS, delay:d, easing:ease, fill:'both' })); });
  const im=mk(1); ims.push(im); as.push(im.animate(kf, { duration:TOP_SWEEP_MS, easing:ease, fill:'both' }));
  const clean=()=>{ ims.forEach(x=>x.remove()); };
  const hold={ cancel(){ clean(); idle.style.opacity=''; as.forEach(x=>{ try{ x.cancel(); }catch(_){} }); } }; airAtk=hold;
  const last=TOP_GHOSTS[TOP_GHOSTS.length-1][0];
  if(opts.final){ airAtk=null; setTimeout(clean, TOP_SWEEP_MS+last); return TOP_SWEEP_MS+last; }
  setTimeout(()=>{ if(airAtk!==hold) return; clean(); airAtk=null; airReturn(en); }, TOP_SWEEP_MS+last);
  return 0;
}
const AIR_SWEEP_MS=620;   // 程式劃過（airAssault）的劃過段長度；-2789 誤刪定義、-3137 補回原值（唯一一處，airPrepAssault 的撞到時間也讀它）
/* ══ A 本體：腹面上衝（ENEMY_ATK 的 `sweep`，ver -2550，Ray：「A 動畫出了 mon_centipi_belly_even2_wave_cut，
   讓蜈蚣從畫面下方、放大、快速上平移、略斜」）══ 腹面 loop（腳一波一波抽）照 fps 播，同時整張放大從操作盤線底下
   往上衝出畫面頂端、略往機頭那側斜；衝到 BELLY_HIT 那一刻撞到玩家。衝出去之後待機的那一隻從機尾那側畫面外飛回定位。 */
const BELLY_SWEEP_MS=640, BELLY_HIT=0.5, BELLY_SIZE=4.65;   // SIZE＝圖高佔上半畫面高的倍數（-2552 Ray「A 要大一點，大三倍」1.55→4.65）
function airBellySweep(en, S){
  const top=$('top'), eImg=$('enemyImg'); if(!top || !eImg) return;
  const W=top.clientWidth, H=top.clientHeight, f=fwdOf(en);
  const h=H*BELLY_SIZE, w=h*S.j.canvas[0]/S.j.canvas[1];
  const im=document.createElement('img'); im.className='en-belly'; im.alt='';
  im.style.cssText=`position:absolute;left:${(W-w)/2}px;top:${(H-h)/2}px;width:${w}px;height:${h}px;pointer-events:none;z-index:2;`;
  const put=k=>{ im.src=S.fr[k].src; framePad(im, S.j, k, { width:w, height:h }); }; put(0); eImg.after(im);
  const idle=idleEl || eImg; idle.style.opacity='0';   // 上衝期間原位那一隻藏起來（牠已經下潛出去了），飛回時才現身
  const fps=S.j.fps||24, N=S.fr.length, t0=performance.now();
  const tick=setInterval(()=>{ put(Math.floor((performance.now()-t0)*fps/1000)%N); }, 1000/fps);
  /* 略斜：身體傾 tilt，**平移方向＝頭朝的方向**（-2553 Ray「平移角度要跟頭同一角度」）——
     沿傾角走 D（整隻從操作盤線下走到畫面頂外），路徑中點在畫面正中。 */
  const tilt=f*14, rad=tilt*Math.PI/180, D=(H+h)/Math.cos(rad)+8, vx=Math.sin(rad)*D/2, vy=Math.cos(rad)*D/2;
  const a=im.animate([
    { transform:`translate(${-vx}px, ${vy}px) rotate(${tilt}deg)` },
    { transform:`translate(${vx}px, ${-vy}px) rotate(${tilt}deg)` }], { duration:BELLY_SWEEP_MS, easing:'cubic-bezier(.3,.05,.7,.95)' });
  const hold={ cancel(){ clearInterval(tick); im.remove(); idle.style.opacity=''; try{ a.cancel(); }catch(_){} } }; airAtk=hold;
  a.onfinish=()=>{ clearInterval(tick); im.remove(); if(airAtk!==hold) return; airAtk=null; airReturn(en); };
}
/* 衝出去之後飛回定位（同 airAssault 最後那一段）：從機尾那側畫面外、放大一點飛進來，追過頭一點再停 */
function airReturn(en){
  const el=idleEl || $('enemyImg'), top=$('top'); if(!el || !top) return;
  const W=top.clientWidth, H=top.clientHeight, tr=top.getBoundingClientRect(), er=el.getBoundingClientRect(), f=fwdOf(en);
  const back = f<0 ? (tr.right-er.left)+er.width*0.15+20 : -(er.right-tr.left)-er.width*0.15-20;
  el.style.transformOrigin='50% 50%';
  el.style.opacity='';
  const a=el.animate([
    { transform:`translate(${back}px, ${H*0.06}px) scale(1.25)`, opacity:1, offset:0, easing:'cubic-bezier(.2,.55,.35,1)' },
    { transform:`translate(${f*W*0.05}px, ${-H*0.02}px) scale(.98)`, opacity:1, offset:0.72, easing:'cubic-bezier(.45,0,.55,1)' },
    { transform:'none', opacity:1, offset:1 }], { duration:1700 });
  airAtk=a; const end=()=>{ if(airAtk===a) airAtk=null; }; a.onfinish=end; a.oncancel=end;
}
function airAssault(en, opts){
  if(airAtk) return 0;
  if(!(opts && opts.noOut) && !flock){ const c=clipFor('atk',en), L=c && c.prep && clipCache[c.dir]; if(L && L.fr) return airPrepAssault(en, c, L); }
  /* 編隊（ver -2516，Ray：「群體的話攻擊只有其中一隻發動，輪流隨機」）：隨機挑一隻還在飛的去劃過，其他照常漂 */
  const fa=flock ? flock.ms.filter(m=>!m.down) : null;
  const el=(fa && fa.length) ? fa[(Math.random()*fa.length)|0].im : (idleEl || $('enemyImg')), top=$('top'); if(!el || !top) return 0;
  const W=top.clientWidth, H=top.clientHeight, tr=top.getBoundingClientRect(), er=el.getBoundingClientRect();
  if(!er.width) return 0;
  const f=fwdOf(en), dive=Math.random()<0.5, K=3.4;
  const cx=er.left-tr.left+er.width/2, cy=er.top-tr.top+er.height/2, bw=er.width*K, bh=er.height*K;
  const noOut=!!(opts && opts.noOut);   // 準備動作已經把牠帶出畫面了：直接從劃過開始
  const T={ out:noOut?0:(en.airOutMs||380), gap:noOut?0:140, sweep:en.airSweepMs||AIR_SWEEP_MS, gap2:260, ret:1700 };   // 卡上 airOutMs／airSweepMs：逐怪調快（12-14 A.L. 群飛蟲「掃過畫面不夠快」）
  const tot=T.out+T.gap+T.sweep+T.gap2+T.ret, o=ms=>ms/tot;
  const exit = dive ? `translate(${f*W*0.35}px, ${(tr.bottom-er.top)+10}px) scale(.9) rotate(${f*20}deg)`
                    : `translate(${-f*W*0.3}px, ${-(er.bottom-tr.top)-10}px) scale(.85) rotate(${-f*20}deg)`;
  const p=(x,y,rot)=>`translate(${x-cx}px, ${y-cy}px) scale(${K}) rotate(${rot}deg)`;
  const s0 = dive ? p(W/2-f*W*0.3, H+bh/2, -f*28) : p(W/2-f*W*0.3, -bh/2, f*28);
  const s1 = dive ? p(W/2+f*W*0.3, -bh/2, -f*28) : p(W/2+f*W*0.3, H+bh/2, f*28);
  const back = f<0 ? (tr.right-er.left)+er.width*0.15+20 : -(er.right-tr.left)-er.width*0.15-20;
  let t=0; const kf=[];
  if(noOut) kf.push({ transform:s0, opacity:0, offset:0 }, { transform:s0, opacity:1, offset:0.0001, easing:'cubic-bezier(.3,.1,.7,.9)' });
  else {
    kf.push({ transform:'none', opacity:1, offset:0, easing:'cubic-bezier(.5,0,.9,.6)' });
    t+=T.out; kf.push({ transform:exit, opacity:1, offset:o(t) }); kf.push({ transform:exit, opacity:0, offset:o(t)+0.0001 });
    t+=T.gap; kf.push({ transform:s0, opacity:0, offset:o(t) }); kf.push({ transform:s0, opacity:1, offset:o(t)+0.0001, easing:'cubic-bezier(.3,.1,.7,.9)' }); }
  const hitAt=t+T.sweep*0.5;
  t+=T.sweep; kf.push({ transform:s1, opacity:1, offset:o(t) }); kf.push({ transform:s1, opacity:0, offset:o(t)+0.0001 });
  t+=T.gap2; kf.push({ transform:`translate(${back}px, ${H*0.06}px) scale(1.25)`, opacity:0, offset:o(t) });
  kf.push({ transform:`translate(${back}px, ${H*0.06}px) scale(1.25)`, opacity:1, offset:o(t)+0.0001, easing:'cubic-bezier(.2,.55,.35,1)' });
  kf.push({ transform:`translate(${f*W*0.05}px, ${-H*0.02}px) scale(.98)`, opacity:1, offset:o(t+T.ret*0.72), easing:'cubic-bezier(.45,0,.55,1)' });
  kf.push({ transform:'none', opacity:1, offset:1 });
  el.style.transformOrigin='50% 50%';
  if(!noOut) [].concat(en.assaultSe || 'se_enemy_dragonroar').forEach(k=>playEntranceSe(k));   // 發動攻擊那一刻吼一聲（ver -2502，Ray）；有準備動作的在準備動作開頭吼過了
  const a=el.animate(kf, { duration:tot }); airAtk=a;
  const end=()=>{ if(airAtk===a) airAtk=null; };
  a.onfinish=end; a.oncancel=end;
  return Math.round(hitAt);
}
/* onHit（12-03 ADM 排隊）：A 可能要排在正在播的 D／M 後面 ⇒ 扣血交給真的開播那一刻排；
   不是單隻動作片的路（空戰、群戰、天空）照舊回傳毫秒，這裡替它排 onHit。回傳 >0 ＝扣血已排好，呼叫端不要再扣。 */
let _landHit=null, _landUsed=false;
let _landStart=null;
export function onAssaultLand(onHit, onStart){ _landHit=onHit||null; _landStart=onStart||null; _landUsed=false;
  const w=onAssaultLand0(); const used=_landUsed; _landHit=null; _landStart=null; _landUsed=false;
  if((!used || !(w>0)) && onStart) onStart();   // 不是單隻動作片／片沒播成（空戰／群戰／沒有 A 片）：當場就算「A 開播」
  if(w>0 && onHit && !used) setTimeout(onHit, w);
  return w; }
function onAssaultLand0(){
  if(!sky){ const en=curCard(); if(isAirBio(en)){ const ca=clipFor('atk', en); if(ca && ca.inPlace) return playActionClip('atk'); return airAssault(en); }   // inPlace：空中生物也原地播攻擊片、不走程式劃過（12-03 王座徘徊者覺醒態）
    if(groupCard && groupCard.group) return groupAttack();   // 群戰：隨機一人開槍（-2581）／照原立繪生成的逐人動作（-2623）
    if(en && en.assaultFx && en.assaultFx.type==='broadside') playBroadside(en.assaultFx); _landUsed=!!_landHit; return playActionClip('atk', null, _landHit ? { onHit:_landHit, onStart:_landStart } : undefined); }   // 一般怪：有攻擊動畫就演（ver -2472），回傳打到玩家的那一刻
  { const ca=clipFor('atk', curCard()); if(ca && ca.inPlace){ _landUsed=!!_landHit; return playActionClip('atk', null, _landHit ? { onHit:_landHit, onStart:_landStart } : undefined); } }   // inPlace：地下古城捲動背景裡也原地播攻擊片、不演竄過（12-12 吸根蚊，Ray：「飛行戰要套用的是空戰捲動背景」）
  if(flock || (sky.C.wall && !sky.C.prop)) return airAssault(curCard());   // ⚠⚠ 樹蔓只准在 10 地下都市：換了腔室底圖、又沒有自己前後景件的那幾間（wall 無 prop），C.near 還是樹蔓那兩張 —— 下面的近樹掃過會把樹蔓刷出來（12-14 A.L.「樹蔓是哪來的」）⇒ 一律改走快速移出再劃過   // 地下古城的編隊（12-14 A.L.：群飛蟲「攻擊是羽蛇那種快速移出 然後迅速畫過畫面」）：不走近樹掃過，照空戰群體隨機一隻快速移出再劃過
  if(sky.lunge) return 0;
  const el=idleEl || $('enemyImg'); if(!el) return 0;
  const top=$('top'), W=top.clientWidth, H=top.clientHeight, C=sky.C;
  /* ① 近樹：馬上刷一根，從右往左掃過；樹幹掃到龍的那一刻龍就不見（龍站在畫面中央 ⇒ 掃過一半的時候） */
  sky.nearPause=true; sky.nearT=performance.now(); const nimg=sky.els[2]; nimg.src=C.near[(Math.random()*C.near.length)|0];
  /* -2448（Ray：「要大到花了 1 秒才把整條龍跑完」）：衝過畫面整整 1 秒（頭進來到尾巴出去），撞到玩家在正中那一刻 */
  const SW=C.nearSweep*1000, LUNGE=1000, hitAt=SW+LUNGE*0.5;
  const ghost=el.cloneNode(); ghost.className='sky-lunge'; ghost.style.cssText=''; ghost.style.opacity='0'; top.insertBefore(ghost, sky.els[2]);
  if(idleEl){ ghost._sync=setInterval(()=>{ if(!idleEl||!ghost.isConnected){ clearInterval(ghost._sync); return; } ghost.src=idleEl.src; padFit(ghost, rcOf(idleJ, idleFr ? idleI%idleFr.length : 0), parseFloat(ghost.style.width)||0, parseFloat(ghost.style.height)||0); }, 50); }
  sky.lunge=ghost;
  el.style.transition='none'; sky.vanishEl=el;   // 龍被這一根樹幹掃掉（逐禎裁，見 tick）
  { const en=curCard(); if(en && en.assaultSe) setTimeout(()=>[].concat(en.assaultSe).forEach(k=>playEntranceSe(k)), SW); }   // 衝出那一刻吼一聲（卡上 assaultSe；-2450 Ray：「龍主動攻擊時放 dragonroar」）
  /* ② 從左下往右上衝出，放大到幾乎遮滿畫面（同一支待機 loop）；衝到一半撞到玩家 ⇒ 扣血與震畫面在那一刻（defense 照回傳值延後） */
  /* -2447（Ray：「龍攻擊時要再放大，龍頭要往上 45 度，同飛的角度」）：寬 4.2 個畫面寬；整條龍轉 −45°（頭朝右上），
     沿著穿過畫面中心的 45° 斜線從左下飛到右上 —— 頭的方向＝飛的方向。中心對位用 translate（圖心先挪到 #top 的左上角）。 */
  const bw=W*14, ar=   /* -2455 Ray：「龍攻再大一點」10.5→14 */ (el===idleEl && idleJ && idleJ.px) ? idleJ.px[1]/idleJ.px[0] : (el.naturalHeight||180)/(el.naturalWidth||640), bh=bw*ar, reach=W*0.9+bw*0.5;
  ghost.style.width=bw+'px'; ghost.style.height=bh+'px'; ghost.style.left=(-bw/2)+'px'; ghost.style.top=(-bh/2)+'px';
  const at=t=>`translate(${W/2-t}px, ${H/2+t}px) rotate(-45deg)`;   // t＞0 左下、t＜0 右上
  ghost.style.transform=at(reach);
  setTimeout(()=>{ ghost.style.opacity='1'; ghost.style.transition=`transform ${LUNGE}ms cubic-bezier(.35,.05,.65,1)`;
    ghost.style.transform=at(-reach); }, SW);
  /* ③ 復歸（-2462 Ray：「龍攻完後從畫面左側飛回原位，要飛過頭一點點再定回原位，從畫面出現時較大，然後再縮回原尺寸」）：
     從畫面左緣外、放大 1.35 倍飛進來 → 衝過原位一點（約 6% 畫面寬）→ 拉回定位、縮回原尺寸。近樹恢復平常的節奏。
     ⚠ 用 el.animate 不用 CSS transition：受擊的 `#enemyImg.hit + .en-idle{animation}` 會蓋過 transform（-2457 斜墜踩過）。 */
  const RET=2300;   /* -2463 Ray：「要從斜下進入，由大到小，不用那麼快，悠揚感」1100→2300 */
  setTimeout(()=>{ clearInterval(ghost._sync); ghost.remove(); if(sky) sky.lunge=null;
    if(sky) sky.vanishEl=null; el.style.clipPath='';
    if(!sky || sky.defeated) return;   // 玩家被這一擊打倒了（skyDefeatHide）⇒ 龍不回來
    const tr=top.getBoundingClientRect(), er=el.getBoundingClientRect(), K=1.6;
    const offL=-(er.right-tr.left) - er.width*(K-1)/2 - 20;   // 放大之後整條都在畫面左緣外
    const offD=(tr.bottom-er.top) + er.height*(K-1)/2;         // 從左下角斜著滑進來：起點在畫面下緣外
    el.style.animation='none'; el.style.transition='none'; el.style.transformOrigin='50% 50%'; el.style.opacity='1';
    const a=el.animate([
      { transform:`translate(${offL}px, ${offD}px) scale(${K})`, offset:0, easing:'cubic-bezier(.25,.1,.3,1)' },
      { transform:`translate(${W*0.04}px, ${-H*0.03}px) scale(0.98)`, offset:0.78, easing:'cubic-bezier(.45,0,.55,1)' },
      { transform:'translate(0px, 0px) scale(1)', offset:1 }],
      { duration:RET });   // 悠揚：前段一路緩緩減速滑進、由大縮小；末段輕輕越過一點再沉回原位
    a.onfinish=()=>{ el.style.animation=''; };
    setTimeout(()=>{ el.style.transition=''; if(sky){ sky.nearPause=false; sky.nearAt=(sky.C && sky.C.wall && !(sky.C.prop && sky.C.nearOn)) ? Infinity : performance.now()+(C.nearEvery[0]*1000); } }, RET); }, SW+LUNGE+80);
  return Math.round(hitAt);
}
/* ══ 點錯／延時的懲罰演出（ver -2449，Ray：「點錯或延時龍會往後噴鱗片，然後鱗片雨刮過受擊，畫面抖動」）══
   ① 龍身往後（龍頭朝右 ⇒ 往左）噴出一把鱗片 ② 鱗片雨從右上斜刮過整個畫面。畫在 #top 的一張畫布上，跑完就拆。
   ⚠ 只給有 `sky` 的怪（hitPlain 的那幾隻）；扣血與畫面抖動照舊在 combat.enemyAttack 那一刻。 */
let scaleRainCv=null;
const SCALE_RAIN_AT=1150;   /* -2451 Ray：「時間差再多一點」750→1150：噴完到鱗雨中間空約半秒 */   // 鱗片雨刮到玩家那一刻（毫秒；噴鱗在 0～500，中間空一拍）—— combat 照這個回傳值延後扣血
export function skyScaleRain(){
  /* 龍正在衝出（主動攻擊演出中）就不噴（-2452，Ray：「龍攻不用噴鱗，噴鱗只有延時跟點錯會噴」）——
     演出那一秒多玩家多半沒在點，延時懲罰常常剛好落在裡面；那一擊照樣扣、照樣震，只是不另外噴鱗 */
  if(!sky || sky.lunge) return 0;
  const top=$('top'), W=top.clientWidth, H=top.clientHeight;
  const cv=document.createElement('canvas'); cv.className='sky-scales'; cv.width=W; cv.height=H; top.appendChild(cv);
  if(scaleRainCv) scaleRainCv.remove(); scaleRainCv=cv;
  const cx=cv.getContext('2d'), tr=top.getBoundingClientRect();
  const el=idleEl || $('enemyImg'), r=el ? el.getBoundingClientRect() : { left:tr.left+W*0.2, right:tr.left+W*0.8, top:tr.top+H*0.35, bottom:tr.top+H*0.6 };
  const bx0=r.left-tr.left, bx1=r.right-tr.left, by0=r.top-tr.top, by1=r.bottom-tr.top, P=[], rnd=(a,b)=>a+Math.random()*(b-a);
  for(let i=0;i<70;i++) P.push({ x:rnd(bx0+(bx1-bx0)*0.2, bx1-(bx1-bx0)*0.1), y:rnd(by0+(by1-by0)*0.3, by1-(by1-by0)*0.2),   // ① 噴：從龍身往左後方
    vx:rnd(-1.2,-0.45), vy:rnd(-0.35,0.25), rot:rnd(0,6.28), vr:rnd(-0.02,0.02), s:rnd(4,9), t0:0, life:rnd(300,480) });
  /* ② 鱗片雨（-2453，Ray：「鱗雨要尖銳快速，但不要一整片，是依序落下，有快有慢」）：一片一片陸續落（散在約 0.55 秒裡），
     每一片自己的速度、尖長的碎片順著飛的方向（不轉），從右上斜刮向左下 */
  /* -2454 Ray：「雨再快一點，像子彈一樣」：速度 ×3（1.4～3.2 → 4.5～8 px/ms）、從畫面右上外面射進來、一閃就穿過畫面，拖一條長曳光 */
  for(let i=0;i<64;i++){ const sp=rnd(4.5,8), ang=rnd(2.05,2.35);   // 往左下（約 120～135°）
    P.push({ shard:true, x:rnd(W*0.35, W*1.45), y:rnd(-H*0.45, -H*0.05), vx:Math.cos(ang)*sp, vy:Math.sin(ang)*sp, rot:ang, vr:0,
      s:rnd(9,18), t0:SCALE_RAIN_AT-180+Math.pow(Math.random(),0.8)*560, life:rnd(170,280) }); }
  const t0=performance.now();
  const draw=now=>{ if(!cv.isConnected) return;
    const t=now-t0; cx.clearRect(0,0,W,H); let alive=false;
    for(const p of P){ const u=t-p.t0; if(u<0 || u>p.life){ if(u<0) alive=true; continue; } alive=true;
      const x=p.x+p.vx*u, y=p.y+p.vy*u, a=p.shard ? Math.min(1,u/20)*Math.min(1,(p.life-u)/60) : Math.min(1,u/80)*Math.min(1,(p.life-u)/200);   // 雨像子彈：瞬間出現、瞬間沒
      cx.save(); cx.translate(x,y); cx.rotate(p.rot+p.vr*u); cx.globalAlpha=a;
      if(p.shard){   // 雨：尖長的碎片（順著飛的方向），後面拖一小段殘影
        cx.fillStyle='rgba(225,218,204,.35)'; cx.beginPath(); cx.moveTo(-p.s*4.5,-1); cx.lineTo(-p.s*0.4,0); cx.lineTo(-p.s*4.5,1); cx.closePath(); cx.fill();
        cx.fillStyle='#ddd3c2'; cx.beginPath(); cx.moveTo(p.s*0.6,0); cx.lineTo(-p.s*0.4,-p.s*0.13); cx.lineTo(-p.s*0.55,0); cx.lineTo(-p.s*0.4,p.s*0.13); cx.closePath(); cx.fill();
      } else {
      cx.fillStyle='#c9bfae'; cx.beginPath(); cx.moveTo(0,-p.s); cx.lineTo(p.s*0.55,0); cx.lineTo(0,p.s*0.8); cx.lineTo(-p.s*0.55,0); cx.closePath(); cx.fill();   // 一片鱗：菱形、灰白骨色
      cx.fillStyle='rgba(90,78,64,.8)'; cx.beginPath(); cx.moveTo(0,-p.s*0.35); cx.lineTo(p.s*0.2,0.1*p.s); cx.lineTo(0,p.s*0.5); cx.closePath(); cx.fill(); }
      cx.restore(); }
    if(alive) requestAnimationFrame(draw); else { cv.remove(); if(scaleRainCv===cv) scaleRainCv=null; } };
  requestAnimationFrame(draw);
  /* 鱗片擊中：一串子彈飛行音，一聲聲錯開、高低不一（-2453，Ray：「噴鱗擊中時用無數的子彈飛行音，做一點高低音變化」） */
  const WH=(curCard()||{}).rainSe || ['se_bulletsfly1','se_bulletsfly2','se_bulletsfly3','se_bulletsfly4'];   // 卡上 rainSe（戰鬥的音效預載掃得到它）
  for(let i=0;i<14;i++){ const k=WH[(Math.random()*WH.length)|0], at=SCALE_RAIN_AT-120+Math.pow(Math.random(),0.9)*520;
    setTimeout(()=>{ try{ SFX.playRate(asset(k), sfxGain(k)*0.55, 0.78+Math.random()*0.6); }catch(_){} }, at); }
  return SCALE_RAIN_AT;
}
/* ══ 延時／點錯＝羽毛封窗（卡上 `featherBlock`，ver -2792，Ray：「給羽蛇一個特效攻擊 快速向後噴出大量羽毛 然後數個羽毛擋住敵人窗
   清盤或被攻擊才會被吹走 檔住的部份看不到攻擊圈也點不到 用來做D跟m」）══
   ① 0～520ms 從身體往後（機頭的反方向）噴出一大把羽毛（畫布，跑完就拆）
   ② FEATHER_STICK_AT 起 n 根大羽毛「啪」地貼上上半畫面（DOM，z 在攻擊圈之上、吃掉點擊）—— combat 照回傳值延後扣血
   ③ 清盤（combat.clearBoard）或玩家被主動攻擊打到（assault／block）→ clearFeathers() 吹走；換怪／收場直接拆。
   ⚠ 擋點擊兩條路都要擋：攻擊圈自己的 DOM 監聽（羽毛蓋在上面自然吃掉）＋聖徒化手勢層的座標判定（main.hitThreatAt 問 featherAt）。 */
const FEATHER_STICK_AT=640, FEATHER_MAX=6;
let featherCv=null, featherTok=0, featherSet=null, featherDir='';
const featherEls=[];
/* 羽毛圖（ver -2792 第二版，Ray：「羽毛太醜了 給gpt畫16格不同樣子的羽毛 同色系」）：卡上 featherBlock.dir 底下 feather_00..NN.webp。
   每張另存一份 alpha（點擊判定照羽毛的實際形狀，不是整個方框）。 */
function loadFeathers(card){
  const fb=(card||curCard()||{}).featherBlock; if(!fb || !fb.dir) return null;
  if(featherSet && featherDir===fb.dir) return featherSet;
  featherDir=fb.dir; featherSet=[];
  for(let i=0;i<(fb.count||16);i++){ if(fb.skip && fb.skip.indexOf(i)>=0) continue;   // skip＝不用的那幾根（ver -2795，Ray：「破洞的黑色不要用」）
    const im=new Image(); const o={ im, a:null };
    im.onload=()=>{ try{ const c=document.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight; const x=c.getContext('2d'); x.drawImage(im,0,0); o.a=x.getImageData(0,0,c.width,c.height).data; }catch(_){} };
    im.src=fb.dir+'feather_'+String(i).padStart(2,'0')+'.webp'+(fb.v ? '?v='+fb.v : ''); featherSet.push(o); }   // v＝同名覆蓋時跳號（快取）
  return featherSet;
}
function readyFeathers(){ const S=loadFeathers(); return S ? S.filter(o=>o.im.complete && o.im.naturalWidth) : []; }
export function featherBurst(){
  const top=$('top'); if(!top) return 0;
  const S=readyFeathers(); if(!S.length) return 0;
  const W=top.clientWidth, H=top.clientHeight, tr=top.getBoundingClientRect();
  const cv=document.createElement('canvas'); cv.className='feather-burst';
  const dpr=Math.min(2, window.devicePixelRatio||1); cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); top.appendChild(cv);
  if(featherCv) featherCv.remove(); featherCv=cv;
  const cx=cv.getContext('2d'); cx.setTransform(dpr,0,0,dpr,0,0);
  const f=fwdOf(curCard()), rnd=(a,b)=>a+Math.random()*(b-a);
  const el=(idleEl && idleEl.isConnected) ? idleEl : $('enemyImg'), r=el ? el.getBoundingClientRect() : null;
  const bx=r && r.width ? r.left-tr.left+r.width*0.5 : W*0.5, by=r && r.height ? r.top-tr.top+r.height*0.5 : H*0.45, bw=r && r.width ? r.width*0.3 : W*0.2;
  const P=[];
  for(let i=0;i<80;i++){ const sp=rnd(0.9,2.4), ang=rnd(-0.65,0.65);   // 往後（-f）噴，扇形散開
    P.push({ img:S[(Math.random()*S.length)|0].im, x:bx+rnd(-bw,bw), y:by+rnd(-bw*0.5,bw*0.5), vx:-f*Math.cos(ang)*sp, vy:Math.sin(ang)*sp-0.15, rot:rnd(0,6.28), vr:rnd(-0.03,0.03),
      s:H*rnd(0.07,0.17), t0:Math.pow(Math.random(),1.6)*260, life:rnd(380,620) }); }
  const t0=performance.now();
  const draw=now=>{ if(!cv.isConnected) return;
    const t=now-t0; cx.clearRect(0,0,W,H); let alive=false;
    for(const p of P){ const u=t-p.t0; if(u<0){ alive=true; continue; } if(u>p.life) continue; alive=true;
      const k=1-Math.exp(-u/260), x=p.x+p.vx*260*k, y=p.y+p.vy*260*k+0.00018*u*u;   // 噴出去之後被空氣拖慢、略往下飄
      const iw=p.img.naturalWidth, ih=p.img.naturalHeight, sc=p.s/Math.max(iw,ih);
      cx.save(); cx.translate(x,y); cx.rotate(p.rot+p.vr*u); cx.globalAlpha=Math.min(1,u/40)*Math.min(1,(p.life-u)/160);
      cx.drawImage(p.img, -iw*sc/2, -ih*sc/2, iw*sc, ih*sc); cx.restore(); }
    if(alive) requestAnimationFrame(draw); else { cv.remove(); if(featherCv===cv) featherCv=null; } };
  requestAnimationFrame(draw);
  const n=Math.max(1, (((curCard()||{}).featherBlock||{}).n|0) || 3+((Math.random()*2)|0));
  const tok=++featherTok; setTimeout(()=>{ if(tok===featherTok && !state.over) stickFeathers(n); }, FEATHER_STICK_AT-160);
  return FEATHER_STICK_AT;
}
function stickFeathers(n){
  const top=$('top'); if(!top) return;
  const W=top.clientWidth, H=top.clientHeight, rnd=(a,b)=>a+Math.random()*(b-a);
  const S=readyFeathers().slice().sort(()=>Math.random()-0.5); if(!S.length) return;
  const cols=Array.from({length:n},(_,i)=>(i+0.5)/n).sort(()=>Math.random()-0.5);   // 橫向大致分散，不全疊在同一處
  cols.forEach((u,i)=>{
    while(featherEls.length>=FEATHER_MAX){ const o=featherEls.shift(); o.el.remove(); }
    const F=S[i%S.length], iw=F.im.naturalWidth, ih=F.im.naturalHeight, d=H*rnd(0.62,0.85), sc=d/Math.max(iw,ih), w=iw*sc, h=ih*sc;
    const cxp=W*(0.1+u*0.8)+rnd(-W*0.06,W*0.06), cyp=H*rnd(0.3,0.66), rot=rnd(-80,80);
    const im=document.createElement('img'); im.className='feather-block'; im.alt=''; im.src=F.im.src; im.draggable=false;
    im.style.cssText=`left:${(cxp-w/2).toFixed(1)}px;top:${(cyp-h/2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;--fr:${rot.toFixed(1)}deg;`;
    top.appendChild(im); featherEls.push({ el:im, F, cx:cxp, cy:cyp, w, h, rot });
    /* 從左邊刮進畫面（ver -2795，Ray：「羽毛從左到右刮到畫面上」）：由畫面左外側高速掃到落點，邊掃邊轉正，到位時略過衝再收 */
    const dx=-(cxp+w*0.9), r0=rot-35;
    im.animate([{ transform:`translate(${dx.toFixed(0)}px, ${(H*0.06).toFixed(0)}px) rotate(${r0}deg)`, opacity:0.9 },
                { transform:`translate(${(w*0.06).toFixed(0)}px, 0px) rotate(${rot+4}deg)`, opacity:1, offset:0.82 },
                { transform:`translate(0px, 0px) rotate(${rot}deg)`, opacity:1 }],
      { duration:260, delay:i*80, easing:'cubic-bezier(.15,.75,.3,1)', fill:'backwards' });
  });
  bindFeatherGuard(top);
}
/* 座標（client）上有沒有羽毛擋著 —— 照羽毛圖的 alpha 判（方框的透明角落不擋）。
   兩條點擊路都問它：#top 上的 capture 監聽（攻擊圈自己的 DOM 點擊）＋聖徒化手勢層（main.hitThreatAt 之前）。 */
export function featherAt(x,y){
  { const t0=$('top'); if(t0){ const r0=t0.getBoundingClientRect(); if(seed.blocks(x-r0.left,y-r0.top)) return true; } }   // 盛開的花藤（12-15）
  if(!featherEls.length) return false;
  const top=$('top'); if(!top) return false; const tr=top.getBoundingClientRect(), px=x-tr.left, py=y-tr.top;
  for(const o of featherEls){
    const rad=-o.rot*Math.PI/180, dx=px-o.cx, dy=py-o.cy, lx=dx*Math.cos(rad)-dy*Math.sin(rad)+o.w/2, ly=dx*Math.sin(rad)+dy*Math.cos(rad)+o.h/2;
    if(lx<0||ly<0||lx>=o.w||ly>=o.h) continue;
    const A=o.F.a; if(!A) return true;
    const iw=o.F.im.naturalWidth, ix=Math.floor(lx/o.w*iw), iy=Math.floor(ly/o.h*o.F.im.naturalHeight);
    if(A[(iy*iw+ix)*4+3]>40) return true;
  }
  return false;
}
let featherGuard=false;
function bindFeatherGuard(top){
  if(featherGuard) return; featherGuard=true;
  const eat=e=>{ if(!featherEls.length && !seed.active()) return; if(e.target && e.target.closest && e.target.closest('button')) return;   // 暫停等鈕永遠點得到
    const t=(e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
    if(featherAt(t.clientX, t.clientY)){ e.stopPropagation(); if(e.cancelable) e.preventDefault(); } };   // 點到羽毛＝什麼都沒點到（不穿透給攻擊圈）
  for(const t of ['pointerdown','pointerup','click','touchstart','touchend','mousedown','mouseup']) top.addEventListener(t, eat, { capture:true, passive:false });
}
/* ══ 血手印（12-07 守墓者・墓穴突襲型 M，Ray：「鬼魂撲擊沒有傷害 但是按F有多段判定每一個判定會留下大小不一的血手印,
   遮擋畫面點不了反擊 要清除血手印只有兩個方式: 清盤 或者被下一個攻擊打中 清除方式是快速依序淡出」）══
   M 片的 fx `bloodHand`（每個判定格一個）：拍一張大小不一的血手印到敵窗。借羽毛封窗那一套（featherEls）：
   擋點擊（featherAt 照圖的 alpha）、清盤／被 A 打到才清（clearFeathers 裡 hand 那一支＝依序淡出）。
   素材＝GPT 九宮格裁 9 張＋鏡射＝18 張（resources/fx/blood_hand/hand_00..17.webp）。 */
const HAND_DIR='resources/fx/blood_hand/', HAND_N=18, HAND_MAX=12;
let handSet=null;
export function loadHands(){
  if(handSet) return handSet; handSet=[];
  for(let i=0;i<HAND_N;i++){ const im=new Image(); const o={ im, a:null };
    im.onload=()=>{ try{ const c=document.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight; const x=c.getContext('2d'); x.drawImage(im,0,0); o.a=x.getImageData(0,0,c.width,c.height).data; }catch(_){} };
    { const u=HAND_DIR+'hand_'+String(i).padStart(2,'0')+'.webp'; im.src=u+assetVer(u); } handSet.push(o); }
  return handSet;
}
function stickHand(){
  if(state.cryptRush) return;   // 12-07 Ray「血手印在被吸進去以後一定要清掉」：突襲期間（含 M 還沒播完）不再拍新的
  const top=$('top'); if(!top) return;
  const S=loadHands().filter(o=>o.im.complete && o.im.naturalWidth); if(!S.length) return;
  const W=top.clientWidth, H=top.clientHeight, rnd=(a,b)=>a+Math.random()*(b-a);
  let hands=featherEls.filter(o=>o.hand);
  while(hands.length>=HAND_MAX){ const o=hands.shift(); featherEls.splice(featherEls.indexOf(o),1); o.el.remove(); }
  const F=S[(Math.random()*S.length)|0], iw=F.im.naturalWidth, ih=F.im.naturalHeight;
  const d=Math.min(W,H)*rnd(0.5,0.95), sc=d/Math.max(iw,ih), w=iw*sc, h=ih*sc;   // 大小不一（12-07 Ray「血手印大一點」「超出畫面也沒關係」）
  const cxp=W*rnd(0.02,0.98), cyp=H*rnd(0.05,0.95), rot=rnd(-35,35);
  const im=document.createElement('img'); im.className='feather-block blood-hand'; im.alt=''; im.src=F.im.src; im.draggable=false;
  im.style.cssText=`left:${(cxp-w/2).toFixed(1)}px;top:${(cyp-h/2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;--fr:${rot.toFixed(1)}deg;opacity:.75;`;   // 透明度 75%（12-07 Ray）
  top.appendChild(im); featherEls.push({ el:im, F, cx:cxp, cy:cyp, w, h, rot, hand:true });
  im.animate([{ transform:`rotate(${rot}deg) scale(1.35)`, opacity:0 },{ transform:`rotate(${rot}deg) scale(.96)`, opacity:.75, offset:.6 },{ transform:`rotate(${rot}deg) scale(1)`, opacity:.75 }],
    { duration:110, easing:'ease-out', fill:'backwards' });   // 「啪」地拍上去
  bindFeatherGuard(top);
}
/* 這隻怪的 M 不扣血（ENEMY_MISS 的 noDmg，12-07 守墓者墓穴突襲型） */
export function handsOn(){ return featherEls.some(o=>o.hand); }   // 畫面上有血手印＝M 已打到（ADM 輪換：再 M 就 D）
export function missNoDmg(){ const c=ENEMY_MISS[imgStem(curCard()||{})]; return !!(c && c.noDmg); }
/* 吹走（清盤／被主動攻擊打到）；instant＝換怪／收場直接拆 */
export function clearFeathers(instant){
  if(instant){ seed.clear(); flower.clear(); biteShock.clear(); seedOwe=0; seedLand=null; featherTok++; if(featherCv){ featherCv.remove(); featherCv=null; } }
  const list=featherEls.splice(0); let hk=0;
  for(const o of list){ const im=o.el;
    if(instant){ im.remove(); continue; }
    if(o.hand){ const an=im.animate([{ opacity:.75 },{ opacity:0 }], { duration:150, delay:(hk++)*55, easing:'ease-in', fill:'forwards' });   // 血手印：快速依序淡出（12-07 Ray）
      an.onfinish=()=>im.remove(); setTimeout(()=>im.remove(), 160+hk*55+300); continue; }
    const rot=o.rot, a=Math.random()*Math.PI*2, d=(im.parentNode ? im.parentNode.clientWidth : 400)*1.2;
    const an=im.animate([{ transform:`rotate(${rot}deg)`, opacity:1 },{ transform:`translate(${(Math.cos(a)*d).toFixed(0)}px, ${(Math.sin(a)*d-80).toFixed(0)}px) rotate(${(rot+(Math.random()<0.5?-1:1)*(180+Math.random()*200)).toFixed(0)}deg)`, opacity:0 }],
      { duration:420+Math.random()*160, easing:'cubic-bezier(.5,0,.8,.6)', fill:'forwards' });
    an.onfinish=()=>im.remove(); setTimeout(()=>im.remove(), 900);
  }
}
/* ══ 延時＝噴毒（卡上 `delayVenom:true`，ver -2533，Ray：「蜈蚣的延時是往前噴綠色毒液 一秒後綠色毒液由左向右襲向全畫面
   並污損數字盤使數字部份被遮住 清盤才解除」）══
   ① 0～600ms 從頭部往機頭方向噴出一股毒液（出畫面）② VENOM_WAVE_AT 起毒液由左往右刷過整個 #app（含控制區）
   回傳「刷到玩家那一刻」—— combat 照它延後扣血、再污損數字盤（combat.venomBoard）。同 skyScaleRain 的延後法。 */
const VENOM_WAVE_AT=1000, VENOM_SWEEP_MS=520, VENOM_HIT_AT=VENOM_WAVE_AT+Math.round(VENOM_SWEEP_MS*0.55);
export function venomSpit(){
  const app=$('app'), top=$('top'); if(!app || !top) return 0;
  const ar=app.getBoundingClientRect(), W=ar.width, H=ar.height;
  const cv=document.createElement('canvas'); cv.className='venom-fx';
  const dpr=Math.min(2, window.devicePixelRatio||1); cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr);
  app.appendChild(cv);
  const cx=cv.getContext('2d'); cx.setTransform(dpr,0,0,dpr,0,0);
  const en=curCard(), f=fwdOf(en), rnd=(a,b)=>a+Math.random()*(b-a);
  const el=(idleEl && idleEl.isConnected) ? idleEl : $('enemyImg'), r=el.getBoundingClientRect();
  const hx=(f<0 ? r.left+r.width*0.12 : r.right-r.width*0.12)-ar.left, hy=r.top+r.height*0.6-ar.top;   // 頭：機頭那一端、身體中段偏下
  const P=[];
  for(let i=0;i<46;i++){ const sp=rnd(0.9,1.9), ang=rnd(-0.32,0.22);   // ① 噴：一股往前（機頭方向）的毒液，略往下墜
    P.push({ x:hx, y:hy, vx:f*Math.cos(ang)*sp, vy:Math.sin(ang)*sp, g:0.0012, s:rnd(3,8), t0:i*11, life:rnd(420,640) }); }
  /* ② 毒雨（-2535，Ray：「太卡通了，參考樹寄龍的鱗雨，綠色毒雨」）：同鱗雨那一套 —— 一滴一滴陸續射進來（散在約 0.55 秒裡）、
     有快有慢、像子彈，只是方向由左往右、形狀是拉長的黏液滴（半透明，頭亮尾淡） */
  for(let i=0;i<95;i++){ const sp=rnd(4.2,7.5), ang=rnd(0.12,0.42);   // 往右略下
    P.push({ rain:true, x:rnd(-W*0.45, -W*0.02), y:rnd(-H*0.15, H*0.95), vx:Math.cos(ang)*sp, vy:Math.sin(ang)*sp, rot:ang,
      s:rnd(10,22), t0:VENOM_WAVE_AT-160+Math.pow(Math.random(),0.8)*VENOM_SWEEP_MS, life:rnd(200,330) }); }
  const t0=performance.now();
  const draw=now=>{ if(!cv.isConnected) return;
    const t=now-t0; cx.clearRect(0,0,W,H); let alive=false;
    for(const p of P){ const u=t-p.t0; if(u<0 || u>p.life){ if(u<0) alive=true; continue; } alive=true;
      if(p.rain){ const x=p.x+p.vx*u, y=p.y+p.vy*u, a=Math.min(1,u/20)*Math.min(1,(p.life-u)/70);
        cx.save(); cx.translate(x,y); cx.rotate(p.rot); cx.globalAlpha=a;
        cx.fillStyle='rgba(120,205,70,.34)'; cx.beginPath(); cx.moveTo(-p.s*4.2,0); cx.quadraticCurveTo(-p.s*1.4,-p.s*0.34,0,-p.s*0.3); cx.lineTo(0,p.s*0.3); cx.quadraticCurveTo(-p.s*1.4,p.s*0.34,-p.s*4.2,0); cx.closePath(); cx.fill();   // 曳尾：由滴的寬度收成尖
        cx.fillStyle='rgba(118,214,64,.72)'; cx.beginPath(); cx.ellipse(0,0,p.s*0.7,p.s*0.32,0,0,6.283); cx.fill();   // 黏液滴
        cx.fillStyle='rgba(225,255,200,.7)'; cx.beginPath(); cx.ellipse(p.s*0.2,-p.s*0.1,p.s*0.24,p.s*0.08,0,0,6.283); cx.fill();   // 反光
        cx.restore(); continue; }
      const x=p.x+p.vx*u, y=p.y+p.vy*u+p.g*u*u, a=Math.min(1,u/60)*Math.min(1,(p.life-u)/160)*0.8;   // 噴：半透明的黏液滴，順著飛的方向拉長
      cx.save(); cx.translate(x,y); cx.rotate(Math.atan2(p.vy+2*p.g*u, p.vx)); cx.globalAlpha=a;
      cx.fillStyle='rgba(96,186,52,.75)'; cx.beginPath(); cx.ellipse(0,0,p.s*1.3,p.s*0.5,0,0,6.283); cx.fill();
      cx.fillStyle='rgba(225,255,200,.55)'; cx.beginPath(); cx.ellipse(p.s*0.35,-p.s*0.15,p.s*0.35,p.s*0.12,0,0,6.283); cx.fill();
      cx.restore(); }
    if(alive) requestAnimationFrame(draw); else cv.remove(); };
  requestAnimationFrame(draw);
  try{ SFX.play(asset('se_enemy_centipi'), sfxGain('se_enemy_centipi')*0.7); }catch(_){}
  /* 毒雨擊中：同鱗雨的一串子彈飛行音，壓低一點音高（黏液比鱗片鈍） */
  const WH=(en||{}).rainSe || [];   // 卡上 rainSe（戰鬥的音效預載掃得到它）
  if(WH.length) for(let i=0;i<14;i++){ const k=WH[(Math.random()*WH.length)|0], at=VENOM_WAVE_AT-100+Math.pow(Math.random(),0.9)*VENOM_SWEEP_MS;
    setTimeout(()=>{ try{ SFX.playRate(asset(k), sfxGain(k)*0.5, 0.62+Math.random()*0.4); }catch(_){} }, at); }
  return VENOM_HIT_AT;
}
/* ══ 敵人的台詞語音（ver -1920，Ray：尼莫「玩家受擊用 slow1／slow2／feint 輪播、玩家戰敗播 bulletrain、戰勝播 win」）══
   卡上三格（開戰那一聲照舊走 `entrance`）：
     `hitVoice:[…]`  玩家**被打到**時輪播（同一隻怪換一句；上一句還在講就不疊，至少隔 `HIT_VO_GAP_MS`）
     `loseVoice`     玩家**戰敗**那一刻
     `winVoice`      玩家**戰勝**那一刻
   ⚠ 一律走 `playEntranceSe`（路徑在 /vo/ ⇒ playVoice、過 voiceChain），唯一的播法（鐵律 8）。 */
const HIT_VO_GAP_MS = 2600;
let hitVoAt = 0, hitVoIdx = 0, hitVoKey = null;
function curCard(){ return (GAME_CONFIG.enemies||{})[state.currentEnemyKey] || null; }
export function playHitVoice(){
  const en = curCard(); const list = en && en.hitVoice;
  if(!list || !list.length) return;
  if(hitVoKey !== state.currentEnemyKey){ hitVoKey = state.currentEnemyKey; hitVoIdx = 0; hitVoAt = 0; }
  const now = performance.now();
  if(now - hitVoAt < HIT_VO_GAP_MS) return;
  hitVoAt = now;
  playEntranceSe(list[hitVoIdx++ % list.length]);
}
export function playEndVoice(won){
  const en = curCard(); if(!en) return;
  playEntranceSe(won ? en.winVoice : en.loseVoice);
}
/* ⚠⚠⚠ `multi`＝**多型態 BOSS 的中間型態**（ver -1413，Ray：「王座徘徊者前兩型態的
   kind 定為 multi，戰勝後綴為王座徘徊者已擊退」）——
   **有降臨、沒有淨化**，而且那是刻意的：
     · **降臨** —— 牠每一型態都是從天而降的（照樣要震、要衝擊波）。
     · **淨化** —— 淨化是「散成白光消失」＝死了。這兩型態是**被打退**的，腳本下一句
       就是索菈娜的「喔，逃了！」—— 散白光等於把後面那一場的戲先講完。
   ⚠ 最後一型態（`bl_dragon_sky`）仍是 `aerial` —— 那一場才是真的擊墜。

   ⚠⚠⚠ **ver -1414 更正（Ray：「戰鬥中不播降臨，劇情出場時播」）**：
     `multi` **兩張表都不進**。-1413 我把它放進登場那一類是錯的 ——
     牠在劇情裡已經轟轟烈烈降下來過一次了（祭壇那一拍：`cgBackRise` ＋ 龍犼 ＋ 震動），
     開打再降一次等於同一件事演兩遍，而且第二遍沒有戲劇理由。
     · **降臨** → 搬到劇情那一側（`story.js` 的 `cgBackRise`，**同一組 CSS keyframes**）
     · **淨化** → 還是不給（牠是被打退的，不是被打死的）
   ⚠ 判準因此變成一句話：**「牠是在劇情裡出場的嗎？」**——
     是的話降臨歸劇情，戰鬥只負責打。野怪沒有劇情出場，照舊在戰鬥裡降。 */
const ENTRANCE_KINDS = { harm:1, slay:1, ship:1, aerial:1 };
/* ⚠⚠⚠ **`riseFx:1` ＝卡上的明寫例外：這一隻要降臨，不管它是什麼 kind**
   （ver -1615，Ray：「**每一次守墓者戰都要有降臨特效**」）。
   與 `purgeFx` 是同一族的旋鈕，方向相反 —— 那一格是「分類不給淨化、但我要淨化」，
   這一格是「分類不給降臨、但我要降臨」。
   ⚠⚠ **為什麼守墓者不能改 `kind`**：牠是 `kind:'multi'`，而那一格同時擋著
     **淨化**與結算副標的「已淨化」—— 而「沒有淨化反應，那東西沒有死」正是
     那一段戲的台詞（§gk_* 四張卡的註解）。改 kind 會把台詞打臉，
     所以降臨要另外一格開，不能共用 kind。
   ⚠ 能不寫就不寫：kind 仍然是預設判定，這一格只給「分類與演出要分家」的個案用。 */
/* ══⚠⚠⚠ **一次性的「這一場不降臨」**（ver -1650，Ray：「推棺以後那一隻墓主直接
   在原地就好，不用再跑降臨」）══
   走**完整推棺**的那一場，劇情層在門推上去之前已經演過一次降臨（`cgBackRise`），
   而門一開又降一次就是同一件事演兩遍 —— 而且 -1414 的規格本來就是
   「**槍棺開的時候就在那裡了**」。
   ⚠⚠ 做成**一次性**（用完就清）不是卡上的欄位：同一張卡（`tomb_gk1`）在登場戲要
     「已經站好」、在追擊戰要降臨 —— 那是**這一場**的性質，不是這一隻的性質。
   ⚠ 由 `main` 在交棒那一刻依 `line.kerbRise` 設；沒設就照 `riseFx`／`kind` 走。 */
/* 降臨用哪一組動畫（ver -1704）：卡上 `riseStyle:'unpurge'` ＝淨化倒放，其餘照舊。
   ⚠ 劇情層的中景降臨（`story` 的 `cgBackRise`＋`cgBackAs`）也問這一支，兩邊同一個答案。 */
export function riseClass(en){ return (en && en.riseStyle==='unpurge') ? 'enemy-unpurge' : 'enemy-rise'; }
let riseOff = false, riseOffMute = true;
/* `mute`（ver -1926）＝連登場音／衝擊一起壓。只有**劇情層真的降臨過**（`storyRose`）才壓聲音 ——
   完整推棺（`kerbRise`）只代表「門一開牠已經站好」，劇情裡沒降臨過的（尼莫）那一聲 `entrance` 要照播
   （Ray：「開棺以後沒播 play」）。 */
export function suppressRiseOnce(mute){ riseOff = true; riseOffMute = (mute !== false); }
/* ⚠⚠ 「這一次被壓掉了」要讓 `loadEnemyPortrait` 知道（ver -1715）：`isRise` 回 false 之後
   走的是**不降臨那一條**，而那一條會在圖出現時發登場音＋衝擊（`arrive`）——
   於是「不再降臨」變成「畫面不降，鐘聲與咆哮照樣再響一遍」（Ray 回報的正是這個）。
   壓掉降臨＝連它的聲音與衝擊一起壓（那些是同一件事的三個面），所以留一個旗給下面讀。 */
let riseSuppressedNow = false;
function isRise(en){
  riseSuppressedNow = false;
  if(riseOff){ riseOff=false; riseSuppressedNow=riseOffMute; return false; }
  if(en && (en.kind==='aerial' || en.kind==='ship')) return false;   // 空中怪都不走降臨（ver -2499，Ray）
  if(en && !en.group && (ENEMY_ENTER[imgStem(en)] || state.enterClipOverride)) return false;   // 有出場動畫的怪：出場取代降臨（ver -2527）；戰鬥卡 enterClip 同（12-08）
  return !!(en && (ENTRANCE_KINDS[en.kind] || en.riseFx));
}
function isPurify(){
  const en = GAME_CONFIG.enemies[state.currentEnemyKey];
  /* `purgeFx:1`＝卡上的**明寫例外**（ver -874，Ray：「鹿主被消滅走禍魘拉長特效」）
     —— 樹靈鹿主是 beast（副標「已獵殺」），只有死法借禍魘那一套。
     ⚠ 這不是「要不要播特效」的第二個真相：kind 仍是預設判定，這一格只給
       「分類與演出要分家」的個案用（同 aerial 分家的精神），能不寫就不寫。 */
  return !!(en && (PURIFY_KINDS[en.kind] || en.purgeFx));
}
const RISE_DELAY_MS = 120;      // 背景先出的那一拍（讓玩家看得到「那裡本來就有個地方」）
/* 落地的時刻（毫秒）。⚠ **必須對上 CSS `enemyRise` 的 78% 那一格**
   （0.9s × 0.78 = 702ms）—— 改一邊要改另一邊（ver -640）。 */
const LAND_AT = 702;
/* ⚠⚠ 著地的計時器要**掛在模組上**不是掛在 `rise` 那個閉包上（ver -640）：
   `loadEnemyPortrait` 每次呼叫都會做一個新的 `rise`，掛閉包等於每一次都是新的
   計時器，前一次的取消不掉 —— 實測換一次敵人就疊出**兩圈**落地光。 */
let landT = 0;
/* ⚠⚠⚠ **上一隻還在路上的降臨要取消掉**（ver -659（-893 前用詞），Ray：「我現在打靶還是有降臨特效」）。
   降臨是**延後**執行的（`setTimeout(rise, RISE_DELAY_MS)`，圖還沒載到時再等 `onload`）——
   而 `startGame` 會先擺一隻預設的怪、再換成這一場真正的那一隻。於是：
     ① setEnemy(聖徒) → 排了一個 rise ② setEnemy(靶) → 清掉 class、依 kind 不排 rise
     ③ ①那個 timeout 到期 → **把 `enemy-rise` 加到靶身上**
   `kind` 的守門完全正確，錯的是「沒有取消上一次的延後」——
   這與 §6.5「上場是延後執行的，所以撤場一定要把那個延後取消掉」是同一條。
   ⚠ 三樣都要收：`setTimeout` 的握把、`onload` 的回呼、著地的計時器。 */
let riseT = 0;
/* ══⚠⚠ 降臨的「等門開」（ver -875（-893 前用詞），Ray：「鹿主在進入戰鬥前開門瞬間不存在，
   要 harm 出來」）══ 走 Kerberos 之門的場次，battleHandler 在門**開到縫**（onGap）
   就開戰——降臨 0.9 秒在門還蓋著時演完，玩家看到的是「門一開怪已經站好」。
   門路徑開戰前 holdRise()（main 的 battleHandler／bootBattleGate），門全開
   releaseRise()（story 的 gateOpened 掛鉤）才起演——**押的是圖也押演出**：
   held 期間立繪先不掛 src（門開前那一格不能已經站著），release 那一刻掛圖＋降臨。
   ⚠ 沒被 hold 的路徑（出陣／亂入／連戰換敵）行為不變。
   ⚠ release 沒來的保險：hold 起 10 秒自動放行（圖照樣出，只是降臨晚了）。 */
let riseHeld=false, risePending=null, riseHoldT=0;
export function holdRise(){
  riseHeld=true; risePending=null; gateWait=[];
  /* 押住那一刻把場上的圖清空（ver -875 實測：門開瞬間殘著開機預設的舊敵圖）——
     「開門瞬間不存在」是這一整套的目的，殘影等於沒押。 */
  const eImg=$('enemyImg');
  if(eImg){ eImg.onload=null; eImg.removeAttribute('src');
            eImg.classList.remove('enemy-rise','enemy-unpurge','enemy-purge','enemy-quake','enemy-airin'); }
  clearTimeout(riseHoldT);
  riseHoldT=setTimeout(()=>{ if(riseHeld) releaseRise(); }, 10000);
}
export function releaseRise(){
  riseHeld=false; clearTimeout(riseHoldT); riseHoldT=0;
  if(risePending){ const f=risePending; risePending=null; f(); }
  if(gateWait.length){ const q=gateWait; gateWait=[]; q.forEach(f=>{ try{ f(); }catch(_){} }); }
}
/* 等門全開才做（12-08 Ray「第二場數不清安雅劇情 NI 介入時沒跑 CI」：niStart 在 startGame 當下就發動，
   那時門還蓋著、#app 還藏在劇情層底下 ⇒ CI 演完了沒人看得到）。沒被押住＝當場做。 */
let gateWait=[];
export function afterGateOpen(fn){ if(riseHeld) gateWait.push(fn); else fn(); }
/* ══ 接地陰影（ver -1702，Ray：「怪跟背景間加入適當陰影，所有怪都要」）══
   量腳、換算、擺位全在 `groundShadow.place`；這裡只決定**這一隻要不要**：
   · 飛在天上的（`aerial`）與船（`ship`）沒有地面可以投影 ⇒ 不畫
   · 卡上 `noShadow:1` ＝個案關掉（鐵律 1）
   · 空戰（`state.shipBattle`，從船上打的那幾場）一律不畫（12-03 Ray）
   · 沒有 alpha 的整張插畫 → `place` 自己量不出腳，不畫
   觸發：立繪每一次 `load`（換圖）、`setEnemy` 收尾（同一張圖不會再 load，但框可能變了）、
   視窗尺寸變了。 */
const NO_SHADOW_KINDS = { aerial:1, ship:1 };
let shadowCard = null;
export function placeEnemyShadow(){
  const sh=$('enemyShadow'), eImg=$('enemyImg');
  if(!sh || !eImg) return;
  const en=shadowCard;
  if(!en || en.noShadow || NO_SHADOW_KINDS[en.kind] || state.shipBattle || !eImg.getAttribute('src')){ groundShadow.hide(sh); return; }   // state.shipBattle：空戰（從船上打的）一律不畫影子（12-03 Ray：「空戰都不要有影子」——王座徘徊者一般態是 multi，原本會畫）
  if(castMode(en)){ groundShadow.hide(sh); startShadowFollow(); shadowFollowSrc=''; return; }   // 程式投影接手（ver -2841 起全體預設）
  groundShadow.place(eImg, sh);
}
/* 卡上 `shadowFollow:1`（ver -2837，索菈娜）：影子跟著**畫面上那一格動畫**走（待機／攻擊／閃避／格擋都是 .en-idle 那一層換 src），
   腳寬與位置逐格量（groundShadow.placeOnFrame）—— 姿勢一變影子就跟著大小變、閃避與撲近的位移也跟著走。
   每一幀只在那一格的 src 換掉時才擺一次（rAF 裡比對 src，沒換就什麼都不做）；換怪／收場時 shadowCard 沒有這一格就停。 */
let shadowFollowRaf=0, shadowFollowSrc='', shadowBase=null;
/* ⚠⚠ **敵影預設＝程式投影**（ver -2841，Ray：「很好 以後敵影都這樣做」）：剪影塗黑、壓扁斜倒在地上、腳底接著原圖，跟著每一格動畫走。
   例外照舊走腳底橢圓／不畫：卡上 `noShadow`、飛行與船（NO_SHADOW_KINDS）、群體敵人（各人自己的影子）、卡上 `shadowFollow:0`（明寫不要投影）或 `shadowFollow:1`（腳底橢圓跟格）。
   卡上 `castShadow:{squash, skew}` 調壓扁幾成與斜的角度（預設 0.3／-38°）。 */
function castMode(en){ return !!en && !en.noShadow && !NO_SHADOW_KINDS[en.kind] && !state.shipBattle && !en.group && en.shadowFollow!==0 && en.shadowFollow!==1; }   // shipBattle：空戰不投影（12-03 Ray）
let shadowFollowLast=0;
function shadowFollowTick(now){
  shadowFollowRaf=0;
  const en=shadowCard; if(!en || !(castMode(en) || en.shadowFollow===1) || state.over) { shadowFollowSrc=''; const s0=$('enemyShadow'); if(s0){ s0.style.transition=''; s0.style.transform=''; } const c0=$('enemyCast'); if(c0) c0.remove(); return; }
  shadowFollowRaf=requestAnimationFrame(shadowFollowTick);
  if(document.hidden || (now||0)-shadowFollowLast<33) return; shadowFollowLast=now||0;   // 上限每秒 30 次（手機發熱，鐵律 12）
  shadowUpdate(en);
}
/* 換格的當下就同步影子（ver -3003，Ray：「敵影閃爍」）：實測訓練用聖徒攻擊 151 幀裡有 31 幀影子還是上一格的剪影 ——
   上面那個每秒 30 次的節流跟 24fps 的換格錯開，影子晚一拍就是抖。動畫格的 src 一換（MutationObserver），在下一次繪製之前就把影子換成同一格。 */
/* ══ 影子只打在地上（ver -3004，Ray：「影子只會打在地上，其他地方不要有」）══
   投影放進一個蓋滿敵人區的容器（#enemyCastClip），容器用 clip-path 把「地面上緣」以上裁掉 —— 在畫面座標裁，投影本身的斜倒／壓扁不受影響。
   地面上緣記在 config 的 FLOOR_TOP（背景圖高度的比例，鑰匙＝背景檔名）；背景是 center/cover 鋪的，換算成敵人區的像素。沒記＝不裁。 */
function castClipBox(top){ let w=$('enemyCastClip'); if(!w){ w=document.createElement('div'); w.id='enemyCastClip';
  w.style.cssText='position:absolute;inset:0;pointer-events:none;'; const e0=$('enemyImg'); if(e0 && e0.parentNode===top) top.insertBefore(w, e0); else top.prepend(w); }
  return w; }
const bgSize={};
export function battleBgName(){ const top=$('top'); const m=/url\("?([^")]+)"?\)/.exec((top && top.style.backgroundImage)||''); return m ? m[1] : ((top && top.dataset.bg) || ''); }   // 會動的背景沒掛底圖：讀 data-bg（ver -3135）
/* 地面上緣在敵人區的 y（px）；ratio 不給就查表。背景尺寸還沒量到時先量、量好再套一次。 */
export function floorScreenY(ratio){ const top=$('top'), url=battleBgName(); if(!top || !url) return null;
  if(ratio==null) ratio=floorTop(url); if(ratio==null) return null;
  const sz=bgSize[url]; if(!sz){ if(sz===undefined){ bgSize[url]=null; const im=new Image(); im.onload=()=>{ bgSize[url]=[im.naturalWidth, im.naturalHeight]; applyFloorClip(); }; im.src=url; } return null; }
  const W=top.clientWidth, H=top.clientHeight, k=Math.max(W/sz[0], H/sz[1]), ih=sz[1]*k;
  return (H-ih)/2 + ratio*ih; }
/* ══ 地面遮罩（12-06 Ray「影子不要打到牆上 影子只能在地上」／背景副理交 312 張 `<背景基底名>_floor.webp`）══
   遮罩與背景同資料夾、同尺寸，地面 alpha 255、其餘透明；路徑由**當下戰鬥背景網址**推：同目錄、檔名小寫、
   先試去掉時段尾巴的基底名，再試原名（只有一張夜景的地點，基底名本身就帶 _night）。沒有遮罩（天空背景、新圖還沒切）＝退回 FLOOR_TOP 的水平裁切。
   遮罩掛在 #enemyCastClip（蓋滿 #top）上、同背景一樣 center/cover —— 在畫面座標裁，投影的斜倒／壓扁不受影響。 */
const floorMask={};   // 背景網址 → 遮罩網址｜null（沒有）｜undefined（還沒查）｜false（查詢中）
function floorMaskCands(url){ const q=url.split('?')[0], i=q.lastIndexOf('/'), dir=q.slice(0,i+1), stem=q.slice(i+1).replace(/\.[^.]+$/,'').toLowerCase();
  const base=stem.replace(/_(day|dawn|dusk|night|midnight|dd)$/,''); return [...new Set([base, stem])].map(b=>dir+b+'_floor.webp'); }
export function floorMaskOf(url){ if(!url) return null; const m=floorMask[url]; if(m!==undefined) return m || null;
  floorMask[url]=false; const cands=floorMaskCands(url);
  const tryAt=k=>{ if(k>=cands.length){ floorMask[url]=null; return; } const im=new Image();
    im.onload=()=>{ floorMask[url]=cands[k]; applyFloorClip(); shadowFollowSrc=''; }; im.onerror=()=>tryAt(k+1); im.src=cands[k]; };
  tryAt(0); return null; }
export function applyFloorClip(){ const w=$('enemyCastClip'); if(!w) return; const mk=floorMaskOf(battleBgName());
  if(mk){ w.style.clipPath=''; const v='url("'+mk+'")'; if(w.style.maskImage!==v && w.style.webkitMaskImage!==v){
      w.style.maskImage=v; w.style.webkitMaskImage=v; w.style.maskSize=w.style.webkitMaskSize='cover';
      w.style.maskPosition=w.style.webkitMaskPosition='center'; w.style.maskRepeat=w.style.webkitMaskRepeat='no-repeat'; } return; }
  w.style.maskImage=''; w.style.webkitMaskImage='';
  const y=floorScreenY(); w.style.clipPath = y==null ? '' : 'inset('+Math.max(0,y).toFixed(1)+'px 0 0 0)'; }
/* 敵圖面板預覽：先改記憶體裡那一格、重套裁切（存檔才寫回 config.js） */
export function setFloorPreview(ratio){ const url=battleBgName(); if(!url) return; const n=url.split('/').pop().split('?')[0].replace(/\.[^.]+$/,'').toLowerCase();
  if(ratio==null) delete FLOOR_TOP[n]; else FLOOR_TOP[n]=ratio; applyFloorClip(); return n; }
let shadowObs=null;
function watchShadowFrames(){ const top=$('top'); if(shadowObs || !top || typeof MutationObserver==='undefined') return;
  shadowObs=new MutationObserver(ms=>{ const en=shadowCard; if(!en || !castMode(en) || state.over) return;
    if(ms.some(m=>m.target.tagName==='IMG' && m.target.classList.contains('en-idle'))) shadowUpdate(en); });
  shadowObs.observe(top, { subtree:true, attributes:true, attributeFilter:['src'] }); }
function shadowUpdate(en){
  const top=$('top'), sh=$('enemyShadow'); if(!top || !sh) return;
  let im=[...top.querySelectorAll(':scope > img.en-idle')].reverse().find(x=>x.offsetWidth && x.getAttribute('src') && getComputedStyle(x).visibility!=='hidden' && +getComputedStyle(x).opacity>0.05);
  if(!im && castMode(en)){ const e0=$('enemyImg'); if(e0 && e0.offsetWidth && e0.getAttribute('src') && getComputedStyle(e0).visibility!=='hidden') im=e0; }   // 沒有動畫格（靜態立繪）就投 #enemyImg
  if(!im){ const c0=$('enemyCast'); if(c0) c0.classList.remove('on'); return; }
  const b0=im.getBoundingClientRect(), key=im.getAttribute('src')+'|'+Math.round(b0.left)+'|'+Math.round(b0.top)+'|'+Math.round(b0.width)+'|'+Math.round(b0.height)+'|'+getComputedStyle(im).opacity;   // 外框（含降臨／撲近的 transform）與透明度變了也要重擺
  if(key===shadowFollowSrc) return;
  if(castMode(en)){   // 程式投影（ver -2840）：塗黑的剪影倒在地上、腳底接著原圖；橢圓影子收起來
    let ce=$('enemyCast'); if(!ce){ ce=document.createElement('img'); ce.id='enemyCast'; ce.className='enemy-cast'; ce.alt=''; castClipBox(top).appendChild(ce); }
    applyFloorClip();
    groundShadow.hide(sh);
    const cs0 = floorMaskOf(battleBgName()) && en.castShadow && en.castShadow.floor!=null ? { ...en.castShadow, floor:null } : en.castShadow;   // 有地面遮罩就不用卡上的 floor 暫用值
    if(groundShadow.castOnFrame(im, ce, top, cs0)) shadowFollowSrc=key;
    return;
  }
  const w=groundShadow.placeOnFrame(im, sh, top, shadowBase || undefined);
  if(w){ shadowFollowSrc=key; if(!shadowBase) shadowBase={ base:w, vary:0.15 }; }   // 第一格（站姿）的腳掌大小當基準，之後只准 ±15%   // 第一格（站姿）的寬當基準；撲近時外框變大，影子照比例一起變大
  sh.style.transition='left .08s linear, top .08s linear, width .08s linear, height .08s linear, transform .08s linear';
}
export function startShadowFollow(){ shadowBase=null; watchShadowFrames(); if(!shadowFollowRaf){ shadowFollowSrc=''; shadowFollowRaf=requestAnimationFrame(shadowFollowTick); } }
try{
  const eImg0=document.getElementById('enemyImg');
  if(eImg0) eImg0.addEventListener('load', ()=>placeEnemyShadow());
  window.addEventListener('resize', ()=>placeEnemyShadow());
}catch(_){}
/* ══ 群體敵人（ver -2043，Ray：「一個人 100 血，每打掉 100 血倒一個」，帝都教廷衛士戰）══════════
   卡上 `group:{ dir, order, hpEach | hp, plate?, cover?, prefix?, shadow? }`（cover／prefix／hp／shadow 見 buildGroup，ver -2061）：
     · `image` ＝**去人背景**（plate），照舊進 `#enemyImg`（cover）；
     · 每個人一層透明圖（`<dir>guard_<n>.webp`，與 plate 同尺寸，疊上去就對位），
       依 `order`（後→前，美術給的）疊在 `#enemyGroup` 裡 —— 版型與 `#enemyImg` 同一套；
     · 血量＝人數 × `hpEach`（`groupHp`，combat.startGame 只算這一次，鐵律 7）；
     · 每掉 `hpEach` 倒一個。**倒哪一個**（Ray：「倒的會是 hp 達標時被子彈打到的那一個」）：
       ① 最後一發子彈的落點（`noteImpact`，combat 的 gunHitOnEnemy 記）壓在誰身上（逐人 alpha 判定，前排優先）
       ② 落在背景上 ⇒ 離落點最近的那一個（各人輪廓的重心）
       ③ 沒有落點（反擊、聖徒化之類）⇒ 最前排還站著的那一個
   ⚠ 倒下只有 `fallGuard()` 一支（Ray：「之後會有倒地動畫，記得預留」）——
     現在演「下沉淡出」（style.css 的 `.eg-down`）；換成逐格動畫時只改這一支。
   ⚠ 命中的閃縮：只抖被打中的那一個（`groupHitFlash`，ver -2154；以前整組一起抖）。 */
let groupCard=null, groupMasks={}, lastImpact=null, groupWaitT=0;
/* ══ 閉棺就清一次記憶體（ver -2595，Ray：「背景跟敵人都改為動畫，內存量佔變高，讓每一次閉棺都清一次內存」）══
   門完全關上那一刻由 combat 叫（每一條閉棺路徑都經過它：結算前關門／城鎮戰中間場原地閉棺／挑戰敗北關門）。
   放掉的是**持有解碼後圖像的參照**：攻擊／延時／點錯／出場動畫格（clipCache）、群戰逐人 I／A／E（memberClips）、
   待機格、單人倒地格、群戰分層與疊在上面的動畫層。參照一斷，瀏覽器就能回收；下一場 setEnemy 會照需要重新載。
   ⚠ 只在門關上之後叫：門還開著時底下的戰鬥畫面還看得到。 */
export function releaseBattleMemory(){ stopSkyBattle(true); gasKill();
  for(const k of Object.keys(clipCache)) delete clipCache[k];
  memberClips.clear(); memberHeld.clear();
  for(const u of frameBlobs) URL.revokeObjectURL(u); frameBlobs=[];   // 縮過的動畫格（frameScale）
  larvaeClear(); for(const k of Object.keys(larvaImgs)) delete larvaImgs[k];   // 囊冠飛魘的幼體 68 格（12-16：以前打過一次就一直留著，約 75 MB）
  warmImgs=[];   // 戰前預載的參照（ver -3064）
  for(const k of Object.keys(fxImgCache)) delete fxImgCache[k];   // 片上 fx 的貼圖（槍棺、彈匣、槍火；12-29：以前打過一次就一直留著）—— 下一場 loadClip 會重新暖
  stopIdleLoop();
  clearInterval(groupAnimT); groupAnimT=0;
  singleFall=null;
  stopFlock();
  const g=$('enemyGroup'); if(g){ for(const im of g.querySelectorAll('img')) im.removeAttribute('src'); g.innerHTML=''; }
  groupCard=null; groupMasks={}; lastImpact=null;
}
/* 現在握著幾支動畫格（ver -2945，效能副理）：過門／閉棺之後應該是 0。驗鐵律 13 用（量出來，不是讀程式推論）。 */
export function heldStats(){ let n=0, fr=0, mb=0, ld=0;
  for(const k of Object.keys(clipCache)){ const c=clipCache[k]; n++; if(!c.fr) ld++; for(const f of new Set(c.fr||[])){ fr++; mb+=(f.naturalWidth*f.naturalHeight*4)/1048576; } }   // 停格共用同一張圖（seq）只算一次；loading＝還在載的支數
  let mmb=0; for(const c of memberHeld.values()) for(const f of new Set(c.fr)) mmb+=(f.naturalWidth*f.naturalHeight*4)/1048576;
  return { clips:n, dirs:Object.keys(clipCache), loading:ld, fx:Object.keys(fxImgCache).length, frames:fr, mb:Math.round(mb), members:memberClips.size, memberMb:Math.round(mmb), idle:(idleFr||[]).length, lowSpec:lowSpec() }; }
const MASK_W=192;
function groupEl(){
  let g=$('enemyGroup');
  if(!g){ const eImg=$('enemyImg'); if(!eImg) return null;
    g=document.createElement('div'); g.id='enemyGroup'; eImg.after(g); }
  return g;
}
/* 每個人的輪廓（縮小的 alpha 遮罩＋重心）：落點判定用。圖載到才建。 */
function buildMask(im){
  try{
    const w=MASK_W, h=Math.round(MASK_W*im.naturalHeight/im.naturalWidth);
    const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
    const cx=cv.getContext('2d'); cx.drawImage(im,0,0,w,h);
    const d=cx.getImageData(0,0,w,h).data, a=new Uint8Array(w*h);
    let sx=0, sy=0, cnt=0;
    const pts=[];
    for(let k=0;k<w*h;k++){ const v=d[k*4+3]; a[k]=v; if(v>96){ sx+=k%w; sy+=(k/w)|0; cnt++; if(!(k%3)) pts.push(k); } }
    groupMasks[im.dataset.n]={ w, h, a, pts, cx:cnt?sx/cnt/w:0.5, cy:cnt?sy/cnt/h:0.5 };
  }catch(_){}
}
/* ══ 群戰編組（卡上 `group:{ comp:'<鑰匙>' }`，ver -2635，Ray：「做一個編輯器 可以點選放山谷的所有怪進去 然後調整大小跟位置」）══
   資料在 `script/group_comps.js`：每一隻＝一張**原立繪**（resources/enemy/<stem>.webp）＋它在畫布上的縮放與位置（＋翻面／飛行）。
   跟分層圖那一套（`group.dir`＋guard_N）並存：分層圖是「美術排好的整張」，這一套是「照編輯器擺的立繪」——
   每一隻的圖框直接擺成那個矩形（layerMap 一支算，鐵律 7），命中、影子、待機／攻擊動畫全部讀同一份；
   動畫用的就是立繪座標（box 不必再換算）。翻面的那一隻先鏡成一張圖（遮罩跟著鏡），動畫層用 scale -1 1。 */
/* `comp:'@bg'` ＝照**現在這一格的背景**取編組（ver -2639，Ray：「換一個背景應該是空的 直到我把該背景的怪存入」）：
   鑰匙 `bg_<背景基底名>`（去掉時段，例 bg_canyon_corridor）。背景讀 #storyBg（戰鬥中舞台藏著，但那一張還在）。 */
export function bgCompKey(){
  const e=$('storyBg'), p=String(story.shownName(e)).split('?')[0];   // 會動的背景沒有 src，讀 shownName（ver -3135）
  const f=p.slice(p.lastIndexOf('/')+1).replace(/\.\w+$/,'').toLowerCase().replace(/_(dawn|day|dusk|night|midnight)$/,'');
  return f ? 'bg_'+f : '';
}
function compOf(G){ if(!G || !G.comp) return null; return GROUP_COMPS[G.comp==='@bg' ? bgCompKey() : G.comp] || null; }
export function groupOrder(G){ const c=compOf(G); return c ? c.members.map((_,i)=>i+1) : (G && G.order) || []; }
/* 群戰會用到哪幾隻的立繪檔名（戰鬥音效預載用）；隨機編組（@bg）開打才定 ⇒ null。 */
export function groupStems(G){ if(G.comp==='@bg') return null; const c=compOf(G); return c ? c.members.map(m=>m.stem) : Object.values(GROUP_MEMBERS[G.dir]||{}).map(m=>m.stem); }
function compSrc(m){ const u='resources/enemy/'+m.stem+'.webp'; return u+assetVer(u); }
export function groupWarmSrcs(G){ const c=compOf(G); return c ? c.members.map(compSrc) : groupOrder(G).map(n=>G.dir+(G.prefix||'guard_')+n+'.webp'); }
const mirrorCache=new Map();
function mirroredSrc(url){
  if(mirrorCache.has(url)) return mirrorCache.get(url);
  const p=new Promise(res=>{ const i=new Image(); i.onload=()=>{ try{ const c=document.createElement('canvas'); c.width=i.naturalWidth; c.height=i.naturalHeight;
      const x=c.getContext('2d'); x.translate(c.width,0); x.scale(-1,1); x.drawImage(i,0,0); c.toBlob(b=>res(b?URL.createObjectURL(b):url), 'image/webp', 0.92); }catch(_){ res(url); } };
    i.onerror=()=>res(url); i.src=url; });
  mirrorCache.set(url, p); return p;
}
function portraitClip(c, flip){
  const j=c.j, cv=j.canvas||[1024,1536], b=j.box||[0,0,cv[0],cv[1]], x=flip ? cv[0]-(b[0]+b[2]) : b[0];
  return { fr:c.fr, flip:!!flip, body:[(cv[0]/2-x)/b[2], (cv[1]/2-b[1])/b[3]], j:Object.assign({}, j, { box:[x, b[1], b[2], b[3]] }) };
}
function buildGroup(en){
  const g=groupEl(); if(!g) return;
  groupCard = (en && en.group) ? en : null;
  groupMasks={}; lastImpact=null; g.innerHTML=''; lastReleased=false;
  if(!groupCard) return;
  const G=en.group;
  /* 整組一起出場（ver -2047）：冷快取時一個一個冒出來很難看 —— 全部載到才掀（保險 4 秒）。 */
  g.classList.add('eg-wait'); lastAtkIm=null;   // 換一組：不連抽／先攻重新算
  const comp=compOf(G), order=groupOrder(G);
  let left=order.length+(G.cover?1:0); const done=()=>{ if(--left<=0) g.classList.remove('eg-wait'); };
  clearTimeout(groupWaitT); groupWaitT=setTimeout(()=>g.classList.remove('eg-wait'), 4000);
  /* 掩體（ver -2061，聖索菲亞惡棍群戰）：`group.cover` ＝一層**最底下**的掩體（木桶／石柱／馬車…），
     不算人頭、打不到、不會倒；戰鬥背景照舊是城鎮那一張。人層已依原圖剪掉被擋的部分，疊在它上面。 */
  if(G.cover){ const cv=document.createElement('img'); cv.className='eg-cover'; cv.alt='';
    cv.onload=cv.onerror=done; cv.src=G.cover; g.appendChild(cv); }
  const pre=G.prefix||'guard_', shadow=G.shadow!==false;
  for(const n of order){
    const im=document.createElement('img'); im.className='eg-guard'; im.dataset.n=n; im.alt='';
    const cm=comp && comp.members[n-1];
    if(cm){ im._pm={ k:cm.k, ox:cm.x, oy:cm.y, cv:comp.canvas||[1536,1024], focus:!!cm.focus }; im._flip=!!cm.flip;
      if(cm.air || ENEMY_FLY.includes(cm.stem)) bobOn(im); }
    /* 接地陰影：每個人一顆（ver -2045，Ray：「他們是不是沒給影子啊」）——
       美術的人物層是去背的、不帶影子；量腳與擺位照舊走 `groundShadow.place`（鐵律 8）。
       影子全部排在人之前（DOM 序＝圖層）：後排的人也該站在前排的影子之上。 */
    /* ⚠ `group.shadow:false` ＝不畫（人站在掩體後面、腳被剪掉了：量到的「腳」是掩體頂端，影子會浮在木桶上）。 */
    /* `group.noShadow:[n…]` ＝這幾層不畫接地影子（飛在空中的，ver -2164：卡耶爾的骨鴉）。 */
    if(shadow && !(cm ? cm.air : (G.noShadow && G.noShadow.includes(n)))){ const sh=document.createElement('div'); sh.className='ground-shadow eg-shadow';
      g.insertBefore(sh, g.querySelector('.eg-guard')); im._sh=sh; }
    im.onload=()=>{ syncMemberFit(im); placeMember(im); buildMask(im); if(im._sh) groundShadow.place(im, im._sh); done(); };
    im.onerror=done;
    if(cm){ const u=compSrc(cm); if(cm.flip) mirroredSrc(u).then(v=>{ if(groupCard===en) im.src=v; }); else im.src=u;
      /* 動畫照立繪檔名查 ENEMY_* 表（同單隻怪，鐵律 7），box 本來就是立繪座標 */
      im._mem={ stem:cm.stem };
      const kOf=compClipK(comp);
      const di=idleDirOf(ENEMY_IDLE[cm.stem]); if(di) loadMemberClip(di, kOf(di)).then(c=>{ if(c && groupCard===en){ im._idle=portraitClip(c, cm.flip); showMemberAnim(im); } });
      for(const [key, tab] of MEMBER_ACTS){ const a=tab[cm.stem]; if(a && a.dir) loadMemberClip(a.dir, kOf(a.dir)).then(c=>{ if(c && groupCard===en) im[key]=Object.assign(portraitClip(c, cm.flip), { spec:a }); }); }
      g.appendChild(im); continue; }
    im.src=G.dir+pre+n+'.webp';
    /* 中槍倒下（ver -2062，動畫交件 56d17af4）：`group.fall` ＝倒地動畫的資料夾，每人一組 `<prefix><n>/frame_00..` ＋ anim.json
       （canvas＝分層畫布、box＝這人 5 格在畫布上的位置、kind＝back／forward／prone）。開場就抓（每場只有幾個人、一人 5 格）。 */
    if(G.fall){ const base=G.fall+pre+n+'/';
      fetch(base+'anim.json').then(r=>r.ok?r.json():null).then(j=>{
        if(!j || groupCard!==en) return;
        im._fall={ j, frames:Array.from({length:j.frames||0},(_,i)=>{ const f=new Image(); f.src=base+'frame_'+String(i).padStart(2,'0')+'.webp'+(j.slim>1 ? '?s='+j.slim : ''); return f; }) };
        tagRects(im._fall.frames, j); if(j.seq) im._fall.frames=j.seq.map(i=>im._fall.frames[i]);   // 裁過邊／併過停格的倒地片（12-29）
      }).catch(()=>{}); }
    if(G.idle) loadMemberClip(G.idle+pre+n+'/').then(c=>{ if(c && groupCard===en){ im._idle=c; showMemberAnim(im); } });
    if(G.atk)  loadMemberClip(G.atk+pre+n+'/').then(c=>{ if(c && groupCard===en) im._atk=c; });
    /* 受擊播倒地前兩格（ver -2620，見 memberHitFx）：只有疊了待機層的人用得到，同一份快取（preloadGroupCard 已暖過）。 */
    if(G.fall && G.idle) loadMemberClip(G.fall+pre+n+'/').then(c=>{ if(c && groupCard===en) im._fallc=c; });
    /* 照原立繪生成的逐人動畫（ver -2623，見 memberOf）：待機／攻擊／延時／點錯照 stem 查 config 的 ENEMY_* 表（鐵律 7：同一張表）。 */
    const M=memberOf(G, n);
    if(M){ im._mem=M;
      const di=idleDirOf(ENEMY_IDLE[M.stem]); if(di) loadMemberClip(di).then(c=>{ if(c && groupCard===en){ im._idle=mapClip(c, M); showMemberAnim(im); } });
      for(const [key, tab] of MEMBER_ACTS){ const a=tab[M.stem]; if(a && a.dir) loadMemberClip(a.dir).then(c=>{ if(c && groupCard===en) im[key]=Object.assign(mapClip(c, M), { spec:a }); }); }
      const gd=guardOf(M.stem); if(gd){ im._grd={ spec:gd, n:0 }; for(const d of guardDirs(M.stem)) loadMemberClip(d).then(c=>{ if(c && groupCard===en) im._grd[d]=mapClip(c, M); }); }
    }
    g.appendChild(im);
  }
  startGroupAnim();
}
/* ══ 群戰逐人的待機／攻擊（卡上 `group.idle`／`group.atk`，ver -2581，空賊 8 組 28 人）══
   每個人一組 `<prefix><n>/frame_XX.webp＋anim.json`（box 是分層畫布座標，同倒地）。
   畫在分層上面的一張 `.eg-anim`（分層本身留著、只是看不見：落點判定、影子、倒地都照舊用它）。
   · 待機：一支 setInterval 推全部人（各自的 fps，每人錯開幾格）。
   · 攻擊（onAssaultLand）：隨機挑一個還站著的人，順放 A（槍口火光由程式畫在 `group.flashFrame` 那一格），
     再倒放回去（R＝A 倒放，Ray），回待機。回傳開槍那一刻（扣血照它延後）。 */
const memberClips=new Map(), memberHeld=new Map();   // memberHeld：已載好的那幾支（heldStats 量記憶體用）   // 資料夾 → Promise（同一組預載過就不再抓第二次）
function loadMemberClip(dir, k){   // k：這一支在群戰畫布上的縮放（成員的 k，同一支取最大的；不知道就不給＝只吃低階機那一檔）
  if(memberClips.has(dir)) return memberClips.get(dir);
  const p=loadMemberClipRaw(dir, k); memberClips.set(dir, p); p.then(c=>{ if(!c) memberClips.delete(dir); else memberHeld.set(dir, c); }); return p;
}
/* 先把一張群戰卡的逐人 I／A／E 抓下來（ver -2589：空賊船射勾索那一刻就預載要登艦的那一組，10 秒後換卡時多半已經載好） */
/* 回傳「開場就要看到的那幾樣」（逐人立繪＋待機）的 Promise（ver -3064 預載計畫）；攻擊／倒地照舊背景抓、不等。 */
/* 同一支動檔可能有好幾個成員用（同種怪、不同大小）：取最大的 k，最大的那一隻才不會糊。待機的多版本陣列全算進去。 */
function compClipK(comp){ const K={};
  for(const m of comp.members){ const ds=[].concat(ENEMY_IDLE[m.stem]||[]).map(d=>typeof d==='string'?d:(d&&d.dir));
    for(const [, tab] of MEMBER_ACTS){ const a=tab[m.stem]; if(a && a.dir) ds.push(a.dir); }
    for(const d of ds) if(d) K[d]=Math.max(K[d]||0, m.k||0); }
  return d=>K[d]||0; }
export function preloadGroupCard(key){
  const en=(GAME_CONFIG.enemies||{})[key], G=en && en.group; if(!G) return Promise.resolve();
  const pre=G.prefix||'guard_';
  const comp=compOf(G);
  const need=[];
  if(comp){ const kOf=compClipK(comp);
    for(const m of comp.members){ const u=compSrc(m); if(m.flip) mirroredSrc(u); else need.push(warmImg(u));
      const di=idleDirOf(ENEMY_IDLE[m.stem]); if(di) need.push(loadMemberClip(di, kOf(di))); for(const [, tab] of MEMBER_ACTS){ const a=tab[m.stem]; if(a && a.dir) loadMemberClip(a.dir, kOf(a.dir)); } }
    return Promise.all(need); }
  for(const n of G.order){
    if(G.idle) need.push(loadMemberClip(G.idle+pre+n+'/'));
    if(G.atk)  loadMemberClip(G.atk+pre+n+'/');
    if(G.fall) loadMemberClip(G.fall+pre+n+'/');   // 倒地走 buildGroup 自己的讀法，這裡只是把圖暖進快取
    { const M=memberOf(G, n); if(M){ const di=idleDirOf(ENEMY_IDLE[M.stem]); if(di) loadMemberClip(di); for(const [, tab] of MEMBER_ACTS){ const a=tab[M.stem]; if(a && a.dir) loadMemberClip(a.dir); } for(const d of guardDirs(M.stem)) loadMemberClip(d); } }
    need.push(warmImg(G.dir+pre+n+'.webp'));
  }
  return Promise.all(need);
}
/* ══ 戰前預載（ver -3064，docs/PRELOAD_PLAN_BATTLE.md）══════════════════════════════
   「這一隻開打要什麼」**只有這一支在收**（鐵律 7／8）：立繪、群戰逐人、待機動檔 ＝ 開場就要看到的（回傳的 Promise 等它們）；
   攻擊／延時／點錯／出場／倒地／閃避動檔、NI 換圖、分離怪 ＝ 背景抓、不等。
   載到的東西都住在既有的快取（clipCache／memberClips／warmImgs），閉棺 `releaseBattleMemory` 一併放掉（鐵律 13）。 */
let warmImgs=[];
function warmImg(u){ return new Promise(r=>{ if(!u) return r(); const im=new Image(); warmImgs.push(im);
  im.onload=()=>{ (im.decode ? im.decode().catch(()=>{}) : Promise.resolve()).then(r); }; im.onerror=()=>r(); im.src=u; }); }
export function preloadBattleCard(en){
  if(!en) return Promise.resolve();
  /* 有待機動畫的單隻怪不暖底圖（ver -3129）：開場由待機層演。判準同 baseIdleDir，只差「動檔載好了沒」（這裡正是去載它的地方）。 */
  const idleOnly = !en.group && en.idle!==false && !!idleDirFor(en);   // ver -3135：空中／出場動畫的也不暖底圖
  const need=[idleOnly ? Promise.resolve() : warmImg(enemyImage(en))];
  /* 戰鬥背景（ver -3088）：開門那一刻就要看到；空戰的分層天空逐層暖（plate 群戰在下面那段）。
     ⚠ 時段／城鎮那一格是「現在」猜的 —— 飛行怪一生出就預載，交棒時才定時段，猜錯只是多抓一張，開門那一刻 setEnemy 照樣掛對的。 */
  if(!(en.group && en.group.plate)){ const nm=battleBgNameOf(en, boardBand);
    if(nm && story.bgVideoOf(nm)){ /* 會動的戰鬥背景不暖靜態圖（ver -3135） */ }
    else if(nm && stripFirst(en)){ for(const u of stripFirst(en)) need.push(warmImg(u)); }   // 空戰長捲軸：只暖開門看得到的那兩段（12-16）
    else if(nm){ const url=story.bgUrl(nm); need.push(warmImg(url));
      if(!skyKeyOf(en) && /^sky_/i.test(nm)) for(const L of skyPanLayers(nm, url)) if(L.src!==url) need.push(warmImg(L.src)); } }
  if(en.group){ const G=en.group;
    if(G.plate) need.push(warmImg(G.plate));
    if(G.cover) need.push(warmImg(G.cover));
    const key=Object.keys(GAME_CONFIG.enemies||{}).find(k=>GAME_CONFIG.enemies[k]===en);
    if(key) need.push(preloadGroupCard(key));
  } else if(en.idle!==false){
    const v = (typeof en.idle==='string') ? en.idle : ENEMY_IDLE[imgStem(en)];
    for(const d of [].concat(v||[])) if(d) need.push(loadClip(typeof d==='string' ? d : d.dir));   // 陣列（多版本待機）全收：開打那一刻才抽哪一版
  }
  try{ if(!en.entryFilm) preloadActionClips(en); preloadDodge(en); preloadSpawn(en); }catch(_){}   // 有出場片的：動作片等片子播完才載（playEntryFilm 的 lateLoad，12-18）
  if(en.riseVines) for(const L of en.riseVines.layers) need.push(warmImg(L.src));   // 平台戰後方的樹蔓：門一開就要在（12-15 A.L.）
  if(en.suck && en.suck.r) need.push(loadClip(en.suck.r));   // 吸血的 R（12-12 吸根蚊）：清盤那一刻要接得上
  const ls=en.lastStand; if(ls) [ls.image, ls.ci].forEach(k=>{ const p=k && asset(k); if(p) warmImg(p); });
  return Promise.all(need);
}
/* 群戰的逐格裁邊（12-29，卡耶爾谷／空賊）：`anim.json` 的 rects 掛在那一格圖上（`_rc`＝[裁切框, 原圖尺寸]），換格一律走 putFrame、擺框走 placeOnLayer，
   兩邊都補一次 padding（同 framePad，框不變）。沒裁過的格沒有 `_rc` ⇒ padding 清空。 */
function tagRects(fr, j){ if(j.rects && j.px) fr.forEach((f,i)=>{ if(f) f._rc=[j.rects[i], j.px]; }); return fr; }
function padMember(el){ const c=el._f && el._f._rc; framePad(el, c ? { rects:[c[0]], px:c[1] } : null, 0, c ? { width:parseFloat(el.style.width)||0, height:parseFloat(el.style.height)||0 } : null); }
function putFrame(el, f){ el._f=f; el.src=f.src; padMember(el); }
function loadMemberClipRaw(dir, k){
  return fetch(dir+'anim.json').then(r=>r.ok?r.json():null).then(j=>{ if(!j) return null;
    return loadFrames(dir, j, frameScale(j, groupCssPerPx(k))).then(fr=>{ if(!fr) return null; tagRects(fr, j);
      if(j.seq){ fr=j.seq.map(i=>fr[i]); j.frames=fr.length; delete j.seq; }   // 停格用同一張圖（同 loadClip，12-20 教廷衛士劈落）
      return { j, fr }; });
  }).catch(()=>null);
}
/* 飛行怪上下晃（ver -2647）：分層與疊在上面的動畫層（`_ov`）都掛 `.eg-bob`、同一個相位 —— 用 CSS 的獨立 `translate` 屬性晃，
   不碰 transform（攻擊拉到中間、一閃的歸位都用 transform，疊得起來）。每隻相位錯開。 */
/* ⚠ 相位走 CSS 變數 `--bob-d`，不寫 inline 的 animation-delay —— 那會一起套到受擊抖動／淨化消失（.eg-hit／.eg-purge）上，負的 delay 會讓它們一開始就播完。 */
function bobOn(im){ im._bob=-(Math.random()*2.4).toFixed(2)+'s'; im.classList.add('eg-bob'); im.style.setProperty('--bob-d', im._bob); }
function bobOv(im, ov){ if(im._bob){ ov.classList.add('eg-bob'); ov.style.setProperty('--bob-d', im._bob); } return ov; }
function showMemberAnim(im){
  if(im._acting){ setTimeout(()=>{ if(im.isConnected) showMemberAnim(im); }, 120); return; }   // 待機片晚到、牠正在出手：等打完再接（12-29；不等的話攻擊格會被塞進待機的框，整隻壓扁）
  if(im.classList.contains('eg-down') || im.classList.contains('eg-leaving')) return;
  if(!im._ov){ const ov=document.createElement('img'); ov.className='eg-anim'; ov.alt=''; im.after(ov); im._ov=bobOv(im, ov); }
  placeOnLayer(im._ov, im, im._idle.j); im._ov.style.scale=im._idle.flip?'-1 1':''; putFrame(im._ov, im._idle.fr[0]); hideLayerFor(im, im._ov);
}
/* 成員的靜態層收／放只有這一支（12-20 A.L.「金髮女開槍會淡出」）：`.eg-guard` 身上的 opacity .45s 過渡是給倒地用的，
   動畫層接手／交還時要**當下換**，不准漸變 —— 不然開槍時疊一個淡掉的殘影、打完整個人從透明淡回來。
   收的那一邊等動畫層第一格解碼好才藏（不然會空一格）。 */
function setLayerOpacity(im, v){ im.style.transition='none'; im.style.opacity=v; void im.offsetWidth; im.style.transition=''; }
function hideLayerFor(im, ov){ const go=()=>{ if(im._ov===ov) setLayerOpacity(im, '0'); }; if(ov.decode) ov.decode().then(go, go); else go(); }
function dropMemberAnim(im){ if(im._ov){ im._ov.remove(); im._ov=null; } im._acting=false; setLayerOpacity(im, ''); }
let groupAnimT=0;
function startGroupAnim(){
  clearInterval(groupAnimT); groupAnimT=0;
  const G=groupCard && groupCard.group; if(!G || !(G.idle || GROUP_MEMBERS[G.dir] || compOf(G))) return;
  const t0=performance.now();
  groupAnimT=setInterval(()=>{ const g=$('enemyGroup'); if(!g || !groupCard){ clearInterval(groupAnimT); groupAnimT=0; return; }
    const t=performance.now()-t0;
    for(const im of g.querySelectorAll('.eg-guard')){ const c=im._idle; if(!c || !im._ov || im._acting) continue;
      putFrame(im._ov, c.fr[Math.floor(t*(c.j.fps||8)/1000+(+im.dataset.n||0)*3)%c.fr.length]); }
  }, 1000/12);
}
/* ══ 照原立繪生成的逐人動畫（ver -2623，卡耶爾；-2622 的 `group.acts` 併進來）══
   群戰的分層是「某一隻怪的立繪縮放、位移（可能左右翻）排上去的」，而逐隻的動畫是用**原立繪**生成的（box 是立繪畫布座標）。
   `script/group_members.js`（`tools/group_member_map.py` 比 alpha 量出來的，鐵律 7：一處算）告訴我們每一層是誰（stem）、
   怎麼換到分層畫布（map:[k,ox,oy,flip]）—— 載進來的那一刻就把 box 換好（mapClip），之後跟空賊那一套走同一條播放路。
   動作（A／D／M）一支到底：疊到**整組最上層**（撲向鏡頭時蓋過前排）、打到＝表上的 `hit`、播完切回待機
   （沒有待機的人播的時候才疊一張、播完拿掉）。表上 `rev:true` ＝播到底停一秒後倒放回中立（Ray 11-15「鐵衣 R＝倒放」）。
   ⚠ 點錯沒有 M 的人借 D（同單人的 clipFor）。 */
const MEMBER_ACTS=[['_atk', ENEMY_ATK], ['_dly', ENEMY_DELAY], ['_mis', ENEMY_MISS]];
const REV_HOLD_SEC=1;   // 交件單：片尾 B 有快剪補的停格約 1 秒 —— 倒放從停格之前那一格起算
function memberOf(G, n){ const t=GROUP_MEMBERS[G && G.dir]; return (t && t[n]) || null; }
function mapClip(c, M){
  const j=c.j, cv=j.canvas||[1024,1536], b=j.box||[0,0,cv[0],cv[1]], m=M.map, x=m[3] ? cv[0]-(b[0]+b[2]) : b[0];
  const B=[x*m[0]+m[1], b[1]*m[0]+m[2], b[2]*m[0], b[3]*m[0]];
  /* body＝怪本體（原立繪畫布那一塊）的中心在片框裡的比例（畫面上看到的位置，翻面已算進 B）—— 攻擊時拉到畫面中間用 */
  const body=[(m[1]+cv[0]*m[0]/2-B[0])/B[2], (m[2]+cv[1]*m[0]/2-B[1])/B[3]];
  return { fr:c.fr, flip:!!m[3], body, j:Object.assign({}, j, { canvas:M.canvas, box:B }) };
}
function memberActOnce(g, im, A){
  const J=A.j, N=A.fr.length, fps=J.fps||24, sp=A.spec||{};
  if(sp.issen && A===im._atk) return memberIssen(g, im, A);
  const hit=Math.max(0, Math.min(N-1, sp.strikes ? Math.max(...sp.strikes) : sp.hit!=null ? sp.hit : N-1));
  lastActIm=im; im._gp=null;   // 攻擊接手：防禦作廢（同單隻）
  const own=!im._ov; let ov=im._ov;
  if(own){ ov=document.createElement('img'); ov.className='eg-anim'; ov.alt=''; im._ov=bobOv(im, ov); }
  if(sp.stay) im.after(ov); else g.appendChild(ov);    // 最上層；`stay:true`（12-20 米夏親衛隊開槍）＝留在自己那一層、不拉到中間（前排的人照樣遮著他）
  im._acting=true; im._actJ=J; placeOnLayer(ov, im, J); ov.style.scale=A.flip?'-1 1':''; putFrame(ov, A.fr[0]); hideLayerFor(im, ov);
  /* 編組成員（`_pm`）預設攻擊**原地演**，勾了「攻擊時拉到中間」（`focus`）才拉（ver -2640，Ray：「全部預設不跑中」）；
     舊的分層群組（沒有 `_pm`）照舊一律拉。 */
  const fill = (!sp.stay && A===im._atk && (!im._pm || im._pm.focus)) ? attackFocusAnim(g, ov, N*1000/fps, hit*1000/fps, !!sp.fillFrame, A.body) : null;   // 只有攻擊 A 拉到中間（D／M 原地演）
  windupSe(sp.windupSe, sp.windupMs, ()=>groupCard && !im.classList.contains('eg-down'), sp.windupFit);
  stepSes(sp, fps, ()=>im._ov===ov && !!groupCard && !im.classList.contains('eg-down'));
  if(sp.retractSe && sp.retractAt!=null && !sp.rev) setTimeout(()=>{ if(im._ov===ov && groupCard && !im.classList.contains('eg-down')) windupSe(sp.retractSe); }, sp.retractAt*1000/fps);   // 片子自帶收回：收回音在那一格放（`retractAt`，ver -2720）
  if(sp.flame) setTimeout(()=>{ if(im._ov===ov && groupCard && !im.classList.contains('eg-down')) spawnFlame(ov, sp.flame, fps, ()=>im._ov===ov && !!groupCard); }, sp.flame.from*1000/fps);
  for(const f of (sp.fx||[])) setTimeout(()=>{ if(im._ov===ov && groupCard && !im.classList.contains('eg-down')) clipFx(f, ov); }, f.frame*1000/fps);   // 動作段的程式特效（`fx`，單隻那條已有；ver -2953 群戰也吃：鐵衣苦修者落地震動＋擊地煙）
  const fxKey = sp.hitFx || (A===im._atk ? cardAssaultKey() : null);   // 攻擊片（含代演 D／M）＝攻擊那一套受擊（ver -2678）
  if(fxKey){ actFx={ key:fxKey, im, at:performance.now()+hit*1000/fps };   // 這一擊用牠自己的受擊特效（見 showHitFx 上面）
    for(const f of (sp.strikes||[])) if(f<hit) setTimeout(()=>{ if(im._ov===ov && groupCard && !im.classList.contains('eg-down')) strikeFx(fxKey); }, f*1000/fps); }
  let i=0, dir=1;
  const end=()=>{ clearInterval(t); im._acting=false; im._actJ=null; if(fill) fill.cancel();
    if(own){ setLayerOpacity(im, ''); ov.remove(); im._ov=null; }
    else { im.after(ov); ov.style.scale=im._idle.flip?'-1 1':''; putFrame(ov, im._idle.fr[0]); placeOnLayer(ov, im, im._idle.j); } };
  const t=setInterval(()=>{
    if(im._ov!==ov || !groupCard || im.classList.contains('eg-down')){ clearInterval(t); return; }
    if(dir>0){ if(++i<N){ if(sp.skip && i===sp.skip[0]) i=sp.skip[1]; putFrame(ov, A.fr[i]); return; }   // `skip:[a,b]`＝播到 a 直接跳 b（剪掉片中段的定格，ver -2685）
      if(!sp.rev){ end(); return; }
      dir=-1; i=Math.max(0, N-1-Math.round(REV_HOLD_SEC*fps)); windupSe(sp.retractSe); }   // 收回音（`retractSe`，ver -2680）：倒放收回那一刻放
    if(--i>=0){ putFrame(ov, A.fr[i]); return; }
    end();
  }, 1000/fps);
  return Math.round(hit*1000/fps);
}
/* ══ 一閃（ENEMY_ATK 的 `issen:true`；ver -2641 起，-2646 Ray 命名：「以後這個攻擊模式就叫一閃」「歸位另算」）══
   一閃＝攻擊本身：① 原地播片（殘影消失，最後幾格主體全空）→ 這一層藏起來
   ② 一條刀斬的光線以隨機角度穿過敵人區中心，一閃就消失 —— 光線閃到滿的那一刻＝打到（回傳值，扣血照它延後）
      （Ray：「攻擊是一條光線閃過消失 像被刀斬」「線要一閃就消失 角度隨機 不要黑影 不要有其他的受擊特效」）
      ⇒ 這一擊打到時不放受擊特效／紅閃／受擊音，只留畫面震動（combat 問 `takeIssenHit()`，同卡上的 `hitPlain`）。
   **歸位另算**：一閃之後怎麼回到原位，看同一列的 `home`（表在 ISSEN_HOME；沒寫＝原地淡回）。
   · `home:'dive'` ＝ 從畫面上方略斜快速飛回、衝過原位一點再拉回，飛的時候翅膀照拍（待機加速播）
     （Ray：「要快速飛回 過頭 拉回」「飛回時翅膀也要拍」「統一從上面略斜飛回」）。 */
const ISSEN_GAP_MS=110, ISSEN_SLASH_MS=170, ISSEN_SLASH_IN=0.2, ISSEN_HIT_WIN=400;
const HOME_DIVE_MS=520, HOME_DIVE_OVER=0.22, HOME_FLAP=2, HOME_DIVE_TILT=[0.17, 0.42], HOME_FADE_MS=220;
let issenHitAt=0;
/* 這一擊是不是殘影瞬移的那一刀（打到那一刻 ±ISSEN_HIT_WIN 毫秒內，問一次就用掉）—— 被完美防禦掉的話窗口自己過期 */
export function takeIssenHit(){ const ok=issenHitAt && Math.abs(performance.now()-issenHitAt)<ISSEN_HIT_WIN; if(ok) issenHitAt=0; return !!ok; }
function memberIssen(g, im, A){
  const J=A.j, N=A.fr.length, fps=J.fps||24;
  const own=!im._ov; let ov=im._ov;
  if(own){ ov=document.createElement('img'); ov.className='eg-anim'; ov.alt=''; im._ov=bobOv(im, ov); }
  g.appendChild(ov);
  im._acting=true; im._actJ=J; placeOnLayer(ov, im, J); ov.style.scale=A.flip?'-1 1':''; putFrame(ov, A.fr[0]); hideLayerFor(im, ov);
  const tOut=N*1000/fps, ang=Math.random()*Math.PI*2, dir={ x:Math.cos(ang), y:Math.sin(ang) };
  const alive=()=> im._ov===ov && groupCard && !im.classList.contains('eg-down');
  let i=0;
  const t=setInterval(()=>{
    if(!alive()){ clearInterval(t); return; }
    if(++i<N){ putFrame(ov, A.fr[i]); return; }
    clearInterval(t); ov.style.visibility='hidden';
    setTimeout(()=>{ if(alive()){ issenSlash(g, ang); const se=(A.spec||{}).issenSe; if(se) SFX.play(asset(se), sfxGain(se)); } }, ISSEN_GAP_MS);   // `issenSe`＝刀光閃過那一刻的音（ver -2726，聖面鷲爪擊音）
    setTimeout(()=>{ if(alive()) issenHome(g, im, ov, own, A); }, ISSEN_GAP_MS+ISSEN_SLASH_MS);
  }, 1000/fps);
  const hit=Math.round(tOut+ISSEN_GAP_MS+ISSEN_SLASH_MS*ISSEN_SLASH_IN);   // 光線閃到滿的那一刻＝打到
  issenHitAt=performance.now()+hit;
  return hit;
}
/* 刀斬的光線：一條細亮線穿過畫面中心從入口那一端閃到出口那一端，滿了就變細、淡掉。
   外層繞畫面中心轉到那個角度，內層從入口端（左端）伸長 —— 兩件事分兩層才不會互相帶偏。 */
function issenSlash(g, ang){
  const gr=g.getBoundingClientRect(); if(!gr.width) return;
  const L=Math.hypot(gr.width, gr.height)*1.1, th=Math.max(3, gr.width*0.012);
  const w=document.createElement('div'); w.className='eg-anim eg-issen';
  w.style.cssText=`left:${gr.width/2-L/2}px;top:${gr.height/2-th/2}px;width:${L}px;height:${th}px;transform:rotate(${ang}rad);`;
  const ln=document.createElement('div'); ln.className='eg-slash'; w.appendChild(ln); g.appendChild(w);
  const a=ln.animate([{ transform:'scaleX(0) scaleY(1)', opacity:1, offset:0 }, { transform:'scaleX(1) scaleY(1)', opacity:1, offset:ISSEN_SLASH_IN },
    { transform:'scaleX(1) scaleY(0.15)', opacity:0, offset:1 }], { duration:ISSEN_SLASH_MS, easing:'ease-out', fill:'both' });
  a.onfinish=()=>w.remove(); setTimeout(()=>w.remove(), ISSEN_SLASH_MS+200);
}
/* 歸位：先把這一層換回待機的樣子放回原位（看得見），再照 `home` 演進場；演完接回待機。 */
const ISSEN_HOME={ dive:homeDive, fade:homeFade };
function issenHome(g, im, ov, own, A){
  let flapT=0;
  const end=()=>{ clearInterval(flapT); im._acting=false; im._actJ=null;
    if(own){ setLayerOpacity(im, ''); ov.remove(); im._ov=null; }
    else { im.after(ov); ov.style.scale=im._idle.flip?'-1 1':''; putFrame(ov, im._idle.fr[0]); placeOnLayer(ov, im, im._idle.j); } };
  if(im._idle){ putFrame(ov, im._idle.fr[0]); placeOnLayer(ov, im, im._idle.j); ov.style.scale=im._idle.flip?'-1 1':''; }
  else putFrame(ov, A.fr[0]);
  ov.style.visibility='';
  const gr=g.getBoundingClientRect();
  if(!ov.animate || !gr.width){ end(); return; }
  const a=(ISSEN_HOME[(A.spec||{}).home] || homeFade)(g, im, ov, gr, id=>{ flapT=id; });
  a.onfinish=a.oncancel=end;
}
function homeFade(g, im, ov){ return ov.animate([{ opacity:0 }, { opacity:1 }], { duration:HOME_FADE_MS }); }
/* dive：從上方略斜飛回 —— 起點＝原位沿 dir（正上方往左或往右偏 HOME_DIVE_TILT 弧度）推到畫面外；衝過原位 HOME_DIVE_OVER 個身長再拉回 */
function homeDive(g, im, ov, gr, setFlap){
  const tilt=(HOME_DIVE_TILT[0]+Math.random()*(HOME_DIVE_TILT[1]-HOME_DIVE_TILT[0]))*(Math.random()<0.5?-1:1), dir={ x:Math.sin(tilt), y:-Math.cos(tilt) };
  const br=ov.getBoundingClientRect(), D=Math.hypot(gr.width, gr.height)/2+Math.max(br.width, br.height), O=Math.max(br.width, br.height)*HOME_DIVE_OVER;
  const fx=String(ov.style.scale||'').trim().startsWith('-') ? -1 : 1;
  /* 翅膀照拍：待機那一支加速播（HOME_FLAP 倍） */
  if(im._idle){ const c=im._idle; let f=0; setFlap(setInterval(()=>{ f=(f+1)%c.fr.length; putFrame(ov, c.fr[f]); }, 1000/((c.j.fps||24)*HOME_FLAP))); }
  return ov.animate([
    { transform:`translate(${dir.x*D*fx}px, ${dir.y*D}px) scale(1.25)`, opacity:0.7, offset:0, easing:'cubic-bezier(.25,.8,.45,1)' },
    { transform:`translate(${-dir.x*O*fx}px, ${-dir.y*O}px) scale(0.97)`, opacity:1, offset:0.55, easing:'ease-in-out' },
    { transform:'none', opacity:1, offset:1 }], { duration:HOME_DIVE_MS });
}
/* ══ 攻擊時拉到畫面中間（ver -2625，Ray：「攻擊的怪要往畫面中間拉近」）＋放大到貼框（`fillFrame:true`，Ray：「出框的就讓敵在攻時放大到貼框」）══
   群戰成員演 A 的期間：把這一層的片框（box）中心移到敵人區（#top）的中心；表上寫 `fillFrame` 的，再放大到片框蓋滿敵人區
   （Kling 16:9 的片撲到鏡頭前會被片框切掉 ⇒ 硬邊落到畫面外；本來就蓋滿＝不放大）。位移與倍率都現算（鐵律 7）。
   時間：一開始就快速移過去（FOCUS_IN_MS），撐到片尾前 FOCUS_OUT_MS 再快速退回原位 —— 片頭片尾是中立，跟待機接得上。
   ⚠ 翻面用的 `scale` 屬性是在 transform 之後繞中心翻的 ⇒ 翻面那一層的水平位移要取反。 */
const FOCUS_IN_MS=260, FOCUS_OUT_MS=260;
function attackFocusAnim(g, ov, T, tHit, fill, body){
  const top=$('top'); if(!top || !T || !ov.animate) return null;
  const tr=top.getBoundingClientRect(), br=ov.getBoundingClientRect(); if(!br.width || !br.height) return null;
  /* 把「怪本體的中心」P 移到畫面中心 F：畫面上的映射 v → F + k(v−P)。fill 時 k 取「片框四邊都蓋過畫面邊」的最小值。 */
  const P={ x:br.left+br.width*(body?body[0]:0.5), y:br.top+br.height*(body?body[1]:0.5) }, F={ x:(tr.left+tr.right)/2, y:(tr.top+tr.bottom)/2 };
  const need=(f,o,b)=> (o-b)===0 ? 1 : (f-o)/(b-o);   // 要讓 F+k(b−P) 越過畫面邊 f
  const k = fill ? Math.max(1, need(tr.left-F.x+P.x, P.x, br.left), need(tr.right-F.x+P.x, P.x, br.right), need(tr.top-F.y+P.y, P.y, br.top), need(tr.bottom-F.y+P.y, P.y, br.bottom)) : 1;
  /* 換成繞元素中心 c 的 transform：d ＝ F − c − k(P − c) */
  const cx=(br.left+br.right)/2, cy=(br.top+br.bottom)/2, flip=String(ov.style.scale||'').trim().startsWith('-');
  const dx=(F.x-cx-k*(P.x-cx))*(flip?-1:1), dy=F.y-cy-k*(P.y-cy);
  if(Math.abs(dx)<1 && Math.abs(dy)<1 && k<1.001) return null;
  const Z=`translate(${dx}px, ${dy}px) scale(${k})`;
  ov.style.transformOrigin='50% 50%';
  /* 移過去、退回來都要快（Ray：「讓怪置中跟回退都加速」）：各 FOCUS_IN_MS／FOCUS_OUT_MS，移過去最慢也在打到那一格的一半到位 */
  const inAt=Math.min(0.45, Math.min(FOCUS_IN_MS, tHit*0.5)/T), outAt=Math.max(inAt+0.01, 1-FOCUS_OUT_MS/T);
  return ov.animate([{ transform:'none', offset:0, easing:'ease-out' }, { transform:Z, offset:inAt }, { transform:Z, offset:outAt, easing:'ease-in-out' }, { transform:'none', offset:1 }], { duration:T, fill:'none' });
}
const memberLive=im=>(!im._acting || !!im._gp) && !im.classList.contains('eg-down') && !im.classList.contains('eg-leaving');
const memberClipOf=(im, kind)=> kind==='atk' ? im._atk : kind==='miss' ? (im._mis || im._dly) : im._dly;
function groupHas(kind){ const g=$('enemyGroup'); return !!(g && [...g.querySelectorAll('.eg-guard')].some(im=>{ const c=memberClipOf(im, kind); return !!(c && c.spec); })); }   // 只算照原立繪生成的那幾支（空賊那一套照舊不算，行為不變）
/* ══ 誰出手：本職優先、倒了就遞補（ver -2649，Ray：「讓不同怪負責 adm 有競合就隨機」「負責 ADM 的怪死了 那就用遞補接上 由剩下的怪負責 ADM」）══
   · 本職＝手上有這個動作那一支片的怪（A＝攻擊片；D＝延時片；M＝點錯片，沒有就由有延時片的接 —— 同 -2623）。幾隻都有就隨機。
   · 本職還有人站著、只是都在演別的 ⇒ 這一次不演（不搶別人的工作）。
   · 本職**全倒**了 ⇒ 遞補：剩下還站著的怪裡隨機一隻，演牠手上最接近的那一支（ISSEN_SUB 的順序）。
     ⚠ 一閃（issen）的片只在沒有別人可遞補時才拿來代演 D／M —— 它的「打到不放受擊特效」只認攻擊那一刀。
   · 攻擊不連抽同一隻（ver -2650，Ray）：上一次出手攻擊的那隻，下一次攻擊先排除；只剩牠能出手時照樣由牠。
   · 先攻（ENEMY_ATK 的 `first:true`，ver -2652，Ray：「優先讓他先攻」）：這一組的**第一擊**優先由寫了 `first` 的本職出手（站著、空著的話）。
   ⚠ 只管照原立繪生成的那幾支（`spec`）；空賊那一套（分層＋程式火光）照舊（不連抽那一條兩邊都吃）。 */
let lastAtkIm=null;
const notLast=(arr, kind)=>{ if(kind!=='atk' || arr.length<2) return arr;
  if(!lastAtkIm){ const f=arr.filter(im=>{ const c=memberClipOf(im, 'atk'); return c && c.spec && c.spec.first; }); if(f.length) return f; }   // 這一組還沒有人攻擊過 ⇒ 先攻
  const r=arr.filter(im=>im!==lastAtkIm); return r.length ? r : arr; };
const SUB_ORDER={ atk:['_atk','_dly','_mis'], delay:['_dly','_mis','_atk'], miss:['_mis','_dly','_atk'] };
const memberStanding=im=>!im.classList.contains('eg-down') && !im.classList.contains('eg-leaving');
function memberSubClip(im, kind){ for(const k of SUB_ORDER[kind]){ const c=im[k]; if(c && c.spec) return c; } return null; }
/* ══ 輪流出手（ver -2785，Ray：「群戰怪不分 ADM 全部輪流攻擊」）══ 取代 -2649 的「本職優先、遞補」：
   不管這一下是攻擊、延時還是點錯，都照**隊伍順序輪下一隻**（還站著的），由牠演自己手上那一個動作的片
   （沒有那一支就演最接近的，SUB_ORDER）。輪到的那隻正在演別的 ⇒ 往後找下一隻空著的；全都在忙 ⇒ 這一下不演（受擊照舊，busyOwnerFx）。
   · 這一組的第一擊仍由寫了 `first:true` 的那隻先出手（-2652）；`lastAtkIm` 現在記的是「上一個出手的」（不分動作）。 */
function pickGroupActor(g, kind){
  const all=[...g.querySelectorAll('.eg-guard')].filter(memberStanding), able=im=>!!memberSubClip(im, kind);
  const clipOf=im=>{ const c=memberClipOf(im, kind); return (c && c.spec) ? c : memberSubClip(im, kind); };
  if(!all.some(able)) return null;
  if(!lastAtkIm){ const f=all.find(im=>memberLive(im) && im._atk && im._atk.spec && im._atk.spec.first && able(im)); if(f) return { im:f, clip:clipOf(f) }; }
  const i0=lastAtkIm ? all.indexOf(lastAtkIm) : -1;
  for(let k=1;k<=all.length;k++){ const im=all[(Math.max(i0,-1)+k+all.length)%all.length];
    if(able(im) && memberLive(im)) return { im, clip:clipOf(im) }; }
  return null;
}
/* ══ 群戰成員自己劈落／硬擋（12-20 帝都教廷衛士）══ 片子與規則同單隻那一套（ENEMY_DODGE 的 `guard`，鑰匙＝成員 stem；見 guardSlash／guardHeavy）。
   誰出手＝被打到的那一位（pickVictim）；他沒片或正在忙＝離落點最近的空著的劍士，在自己那一層原地演；攻擊輪到他時防禦讓位（_gp 作廢）。
   劈落：那個人還沒劈中（minMs）就繼續播、不重來。硬擋：已經有人架著刀就只延長，不換人。沒有人能演 → 回 false，spawnParry 照舊畫那一道刀光。 */
const guardOf=stem=>(ENEMY_DODGE[stem]||{}).guard||null;
function guardDirs(stem){ const g=guardOf(stem); return g ? [...(g.cuts||[]).map(c=>c.dir), ...(g.heavy ? [g.heavy.dir] : [])] : []; }
function groupGuard(kind, ms){
  const g=$('enemyGroup'); if(!g || state.over || state.enemyHp<=0) return false;
  const now=performance.now(), until=now+(+ms||0)+GUARD_TAIL;
  const clip=im=>{ const s=im._grd.spec; if(kind==='heavy') return s.heavy && im._grd[s.heavy.dir]; const L=s.cuts||[]; return L.length ? im._grd[L[im._grd.n%L.length].dir] : null; };
  const all=[...g.querySelectorAll('.eg-guard')].filter(im=>im._grd && im._idle && im._ov && memberStanding(im));
  if(kind==='heavy'){ const h=all.find(im=>im._gp && im._gp.hold && im._gp.i<=im._gp.hold[1]); if(h){ h._gp.until=Math.max(h._gp.until, until); return true; } }
  const able=all.filter(im=>memberLive(im) && clip(im)); if(!able.length) return false;
  const im=pickVictim(able);   // 子彈落在誰身上就是誰（同受擊、倒下的判定）；那一位沒有空＝離落點最近的劍士
  if(kind!=='heavy' && im._gp && (im._gp.hold || now<im._gp.free)) return true;
  const A=clip(im), s=im._grd.spec, dt=1000/(A.j.fps||24), p=im._gp={ i:0, hold:kind==='heavy' ? s.heavy.hold : null, until };
  if(kind!=='heavy'){ const c=s.cuts[im._grd.n++%s.cuts.length]; p.free=now+Math.max(s.minMs||120, (c.f+1)*dt+20); }
  else for(const k of ['se_bulletguard', s.heavy.se]){ const se=k && asset(k); if(se) SFX.play(se, sfxGain(k)); }
  const ov=im._ov; im._acting=true; im._actJ=A.j; im.after(ov); placeOnLayer(ov, im, A.j); ov.style.scale=A.flip ? '-1 1' : ''; putFrame(ov, A.fr[0]);
  const t=setInterval(()=>{
    if(im._gp!==p || im._ov!==ov || !groupCard || !im.isConnected || !memberStanding(im)){ clearInterval(t); if(im._gp===p) im._gp=null; return; }
    p.i++; if(p.hold && p.i===p.hold[1]+1 && performance.now()<p.until) p.i=p.hold[0];
    if(p.i<A.fr.length){ putFrame(ov, A.fr[p.i]); return; }
    clearInterval(t); im._gp=null; im._acting=false; im._actJ=null;
    ov.style.scale=im._idle.flip ? '-1 1' : ''; putFrame(ov, im._idle.fr[0]); placeOnLayer(ov, im, im._idle.j);
  }, dt);
  return true;
}
/* ══ 群戰：一人一圈（ver -3015，Ray：「群戰有幾個人就會有幾個攻擊圈，但是每個人出圈時間不一樣，要錯開」）══
   defense 每一次主動攻擊問這一支：場上**還站著的**成員各給一個出圈點（`#redDots` 的百分比，落在那個人的上半身），
   倒下的不給。不是群戰（也不是空戰編隊）＝null，defense 照舊走單隻那一套。
   ⚠ 成員的「人」在哪：分層是整張畫布大小，所以照它的 alpha 外框（縮小取樣一次、快取在 im._abox）＋ layerMap 換到畫面。 */
function alphaBox(im){
  if(im._abox!==undefined) return im._abox;
  let b=null;
  try{ const W=96, H=Math.max(1, Math.round(W*im.naturalHeight/im.naturalWidth)), c=document.createElement('canvas'); c.width=W; c.height=H;
    const x=c.getContext('2d', { willReadFrequently:true }); x.drawImage(im, 0, 0, W, H); const d=x.getImageData(0, 0, W, H).data;
    let x0=W, y0=H, x1=-1, y1=-1;
    for(let y=0;y<H;y++) for(let q=0;q<W;q++) if(d[(y*W+q)*4+3]>64){ if(q<x0)x0=q; if(q>x1)x1=q; if(y<y0)y0=y; if(y>y1)y1=y; }
    if(x1>=0) b=[x0/W, y0/H, (x1-x0+1)/W, (y1-y0+1)/H]; }catch(_){ b=null; }
  im._abox=b; return b;
}
function memberClientBox(im){
  if(!im.naturalWidth) return null;
  const g=$('enemyGroup'); if(!g) return null;
  const m=layerMap(im, im.naturalWidth, im.naturalHeight); if(!m) return null;
  const a=alphaBox(im) || [0.25, 0.1, 0.5, 0.8], gr=g.getBoundingClientRect();
  return { x:gr.left+m.ox+a[0]*m.dw, y:gr.top+m.oy+a[1]*m.dh, w:a[2]*m.dw, h:a[3]*m.dh };
}
export function groupRingSources(){
  const layer=$('redDots'); if(!layer) return null;
  let ms=null;
  if(flock) ms=flockAlive().map(m=>{ const r=m.im.getBoundingClientRect(); return { key:'f'+flock.ms.indexOf(m), box:{ x:r.left, y:r.top, w:r.width, h:r.height } }; });
  else if(groupCard && groupCard.group){ const g=$('enemyGroup'); if(!g) return null;
    ms=[...g.querySelectorAll('.eg-guard')].filter(memberStanding).map(im=>({ key:'g'+im.dataset.n, box:memberClientBox(im) })); }
  if(!ms) return null;
  const lr=layer.getBoundingClientRect(), cl=(v,a,b)=>Math.max(a, Math.min(b, v));
  return ms.map(m=>{ const b=m.box; if(!b || !b.w || !lr.width || !lr.height) return { key:m.key, lp:null, tp:null };
    return { key:m.key, lp:cl((b.x+b.w*0.5-lr.left)/lr.width*100, 14, 86), tp:cl((b.y+b.h*0.38-lr.top)/lr.height*100, 18, 78) }; });
}
/* 單隻敵人的出圈點（12-15 A.L.：「反擊圈都要從敵人所在位置出」）：看得見的那一層（動作片／待機／底圖）上
   隨機挑一格不透明的地方（偏身體中段），換成 #redDots 的百分比。牠正好不在畫面上（飛出去了）⇒ 夾回畫面邊；問不出來回 null。 */
const ringCells=new Map();
function ringCellsOf(el){
  const w0=el.naturalWidth||el.width, h0=el.naturalHeight||el.height; if(!w0||!h0) return null;
  const key=el.tagName==='IMG' ? (el.currentSrc||el.src) : null;
  if(key && ringCells.has(key)) return ringCells.get(key);
  let out=null;
  try{ const N=32, c=document.createElement('canvas'); c.width=c.height=N; const g=c.getContext('2d',{ willReadFrequently:true }); g.drawImage(el,0,0,N,N);
    const d=g.getImageData(0,0,N,N).data, L=[]; let sx=0, sy=0, clear=0;
    for(let y=0;y<N;y++) for(let x=0;x<N;x++){ if(d[(y*N+x)*4+3]>=170){ L.push([(x+0.5)/N,(y+0.5)/N]); sx+=(x+0.5)/N; sy+=(y+0.5)/N; } else clear++; }
    if(L.length>6 && clear>N*N*0.04){ const mx=sx/L.length, my=sy/L.length;   // 離身體重心近的那六成（不挑到尾巴尖、翅膀尖）
      L.sort((a,b)=>Math.hypot(a[0]-mx,a[1]-my)-Math.hypot(b[0]-mx,b[1]-my)); out={ cells:L.slice(0, Math.max(4, Math.ceil(L.length*0.6))), w:w0, h:h0 }; } }catch(_){}
  if(key){ if(ringCells.size>80) ringCells.clear(); ringCells.set(key,out); }
  return out;
}
export function enemyRingPoint(){
  const layer=$('redDots'); if(!layer) return null;
  const vis=e=>{ if(!e || !e.isConnected) return false; const s=getComputedStyle(e); return s.visibility!=='hidden' && s.display!=='none' && +s.opacity>0.05; };
  const el=[clipEl, idleEl, $('enemyImg')].find(e=>vis(e) && (e.naturalWidth||e.width)); if(!el) return null;
  const lr=layer.getBoundingClientRect(), r=groundShadow.pictureRect(el);   // 逐格裁邊的格要扣掉 padding（不然圈會偏離身體，12-29）
  if(!lr.width || !lr.height || !r.width || !r.height) return null;
  const K=ringCellsOf(el); if(!K) return null;                       // 沒去背的整張畫：照舊隨機帶
  const c=K.cells[(Math.random()*K.cells.length)|0], cs=getComputedStyle(el);
  /* object-fit 換算（同 randomBodyPoint 那把尺）；外框用實際畫出來的 rect ⇒ 縮放、漂移都算進去 */
  const fit=cs.objectFit, s=fit==='contain' ? Math.min(r.width/K.w, r.height/K.h) : fit==='cover' ? Math.max(r.width/K.w, r.height/K.h) : 0;
  const dw=s ? K.w*s : r.width, dh=s ? K.h*s : r.height, pos=(cs.objectPosition||'50% 50%').split(/\s+/), pc=(v,d)=>{ const m=/^(-?[\d.]+)%$/.exec(v||''); return m ? +m[1]/100 : d; };
  let flip=1; try{ const sc=(cs.scale||'').split(' ')[0]; if(parseFloat(sc)<0) flip=-1; const m=new DOMMatrix(cs.transform); if(m.a<0) flip=-flip; }catch(_){}
  const u=flip<0 ? 1-c[0] : c[0], px=pc(pos[0],0.5), x=r.left+(r.width-dw)*(flip<0 ? 1-px : px)+u*dw, y=r.top+(r.height-dh)*pc(pos[1],0.5)+c[1]*dh;
  const cl=(v,a,b)=>Math.max(a, Math.min(b, v));
  return { lp:cl((x-lr.left)/lr.width*100, 12, 88), tp:cl((y-lr.top)/lr.height*100, 14, 80) };
}
/* 這一圈的主人還站著嗎（倒下的成員：牠的圈當場收掉，不打人）。 */
export function ringOwnerAlive(key){
  if(!key) return true;
  if(key[0]==='f'){ const m=flock && flock.ms[+key.slice(1)]; return !!(m && !m.down); }
  const g=$('enemyGroup'); if(!g || !groupCard) return false;
  const im=g.querySelector('.eg-guard[data-n="'+key.slice(1)+'"]'); return !!(im && memberStanding(im));
}
/* 落下的那一圈是誰的 ⇒ 由那個人出手（defense 在 onAssaultLand 之前設、groupAttack 讀完即清）。 */
let ringActorKey=null;
export function setRingActor(key){ ringActorKey=key||null; }
function ringActor(g){
  const k=ringActorKey; ringActorKey=null; if(!k || k[0]!=='g') return null;
  const im=g.querySelector('.eg-guard[data-n="'+k.slice(1)+'"]'); return (im && memberLive(im)) ? im : null;
}
/* 延時／點錯（playActionClip 從這裡分流給群戰，ver -2623） */
/* 這一下沒有人能演（本職都在演別的）：受擊照樣用本職那一隻的那一套（ver -2682，Ray：「一體適用啊」）——
   不然就掉回群戰卡的通用受擊（鈍擊／em_smack），聽起來像換了一隻怪。打到＝現在（combat 收到 0 就立刻扣）。 */
function busyOwnerFx(g, kind){
  const all=[...g.querySelectorAll('.eg-guard')].filter(memberStanding);
  for(const im of all){ const c=memberClipOf(im, kind) || memberSubClip(im, kind); if(!c || !c.spec) continue;
    const key=c.spec.hitFx || (c===im._atk ? cardAssaultKey() : null); if(key){ actFx={ key, im, at:performance.now() }; lastActIm=im; return; } }
}
function groupAction(kind){
  const g=$('enemyGroup'); if(!g || !groupCard) return 0;
  const p=pickGroupActor(g, kind); if(p){ lastAtkIm=p.im; return memberActOnce(g, p.im, p.clip); }
  busyOwnerFx(g, kind); return 0;
}
function groupAttack(){
  const g=$('enemyGroup'), G=groupCard && groupCard.group; if(!g || !G) return 0;
  const own=ringActor(g);   // 一人一圈：落下的是誰的圈就由誰出手（ver -3015）
  if(own && memberSubClip(own, 'atk')){ const c=memberClipOf(own, 'atk'); lastAtkIm=own; return memberActOnce(g, own, (c && c.spec) ? c : memberSubClip(own, 'atk')); }
  if([...g.querySelectorAll('.eg-guard')].some(im=>memberSubClip(im, 'atk'))){ const p=pickGroupActor(g, 'atk'); if(!p){ busyOwnerFx(g, 'atk'); return 0; } lastAtkIm=p.im; return memberActOnce(g, p.im, p.clip); }
  const cand=notLast([...g.querySelectorAll('.eg-guard')].filter(im=>im._atk && im._ov && memberLive(im)), 'atk');
  if(!cand.length) return 0;
  const pick=(own && own._atk && own._ov && memberLive(own)) ? own : cand[(Math.random()*cand.length)|0]; lastAtkIm=pick;
  /* `group.muzzle:false`（ver -2620，空賊 v3）＝火光已畫在格子裡，程式不畫；打到＝攻擊的最後一格（每支格數不一定一樣）。 */
  const im=pick, A=im._atk, N=A.fr.length, fps=A.j.fps||16,
        ff = G.muzzle===false ? N-1 : Math.min(N-1, G.flashFrame!=null ? G.flashFrame : 5);
  im._acting=true; placeOnLayer(im._ov, im, A.j);
  let i=0, dir=1; putFrame(im._ov, A.fr[0]);
  const t=setInterval(()=>{
    if(!im._ov || !groupCard){ clearInterval(t); return; }
    i+=dir;
    if(dir>0 && i===ff && G.muzzle!==false) groupMuzzle(im, A.j);
    if(i>=N-1) dir=-1;
    /* ⚠ 先把圖換回待機再換框（ver -2620，Ray：「攻擊時人會縮一下」）—— 先換框的話攻擊那一格會被畫進待機的小框。 */
    if(i<=0 && dir<0){ clearInterval(t); im._acting=false; if(im._idle){ putFrame(im._ov, im._idle.fr[0]); placeOnLayer(im._ov, im, im._idle.j); } return; }
    putFrame(im._ov, A.fr[Math.max(0,Math.min(N-1,i))]);
  }, 1000/fps);
  return Math.round(ff*1000/fps);
}
/* 槍口火光（程式畫，Ray：「開槍火光用程式」）：卡上 `group.muzzle[n]`＝那個人槍口在分層畫布上的點；沒寫就畫在 A 那一格框的上半中段（暫代）。 */
function groupMuzzle(im, j){
  const g=$('enemyGroup'); if(!g) return;
  const G=groupCard.group, cv=j.canvas||[1254,1254], m=layerMap(im, cv[0], cv[1]); if(!m) return;
  const mz=(G.muzzle && G.muzzle[im.dataset.n]) || [j.box[0]+j.box[2]*0.5, j.box[1]+j.box[3]*0.35];
  const x=m.ox+mz[0]*m.k, y=m.oy+mz[1]*m.k, R=Math.max(14, m.k*90);
  const f=document.createElement('div'); f.className='eg-muzzle';
  f.style.cssText=`left:${x-R}px;top:${y-R}px;width:${R*2}px;height:${R*2}px;`;
  g.appendChild(f); setTimeout(()=>f.remove(), 200);
}
/* 取景變了（fit／視窗尺寸）就重擺每個人的影子。 */
function placeGroupShadows(){
  const g=$('enemyGroup'); if(!g || !groupCard) return;
  for(const im of g.querySelectorAll('.eg-guard')){ placeMember(im); if(im._sh) groundShadow.place(im, im._sh);
    if(im._ov){ const j=im._acting ? (im._actJ || (im._atk && im._atk.j)) : (im._idle && im._idle.j); if(j) placeOnLayer(im._ov, im, j); } }   // 待機／攻擊層跟著重擺（-2581）
}
try{ window.addEventListener('resize', ()=>placeGroupShadows()); }catch(_){}
/* ══ 群戰編輯器用（ver -2632，main.js 的「敵立繪編輯 → 群戰」分頁）══ */
export function groupEditInfo(){
  const g=$('enemyGroup'), G=groupCard && groupCard.group; if(!g || !G || compOf(G)) return null;   // 編組的群戰改用 tools/group_editor.html
  const t=GROUP_LAYOUT[G.dir]||{};
  return { dir:G.dir, members:[...g.querySelectorAll('.eg-guard')].map(im=>({ n:im.dataset.n, stem:(memberOf(G, im.dataset.n)||{}).stem||'', v:(im._placeLive||t[im.dataset.n]||[0,0,1]).slice() })) };
}
/* 螢幕上這一點（client 座標）壓在哪一層上：前排先問（同 pickVictim 的順序）。 */
export function groupMemberAt(cx, cy){
  const top=$('top'), g=$('enemyGroup'); if(!top || !g || !groupCard) return null;
  const tr=top.getBoundingClientRect(), x=cx-tr.left, y=cy-tr.top;
  const ims=[...g.querySelectorAll('.eg-guard')];
  for(let i=ims.length-1;i>=0;i--){ const im=ims[i], m=groupMasks[im.dataset.n], uv=toImageUV(x, y, im);
    if(m && uv && uv.u>=0 && uv.u<=1 && uv.v>=0 && uv.v<=1 && m.a[Math.min(m.h-1,(uv.v*m.h)|0)*m.w + Math.min(m.w-1,(uv.u*m.w)|0)] > 96) return im.dataset.n; }
  return null;
}
/* 拖的當下：v＝[左右, 上下, 縮放]（null＝放回存檔的值）。回傳這一層「螢幕 1px ＝ 畫布幾 px」。 */
export function setMemberPlace(n, v){
  const g=$('enemyGroup'); if(!g) return 1;
  const im=g.querySelector('.eg-guard[data-n="'+n+'"]'); if(!im) return 1;
  im._placeLive = v ? v.slice() : null;
  placeGroupShadows();
  const m=layerMap(im, im.naturalWidth||1536, im.naturalHeight||1024);
  return m ? 1/m.base : 1;
}
/* 編輯器選中的那一隻描金邊（null＝全部取消）。 */
export function markMember(n){ const g=$('enemyGroup'); if(!g) return;
  for(const im of g.querySelectorAll('.eg-guard')){ const el=im._ov||im; el.style.filter = (n!=null && im.dataset.n===String(n)) ? 'drop-shadow(0 0 3px #ffd36a) drop-shadow(0 0 1px #ffd36a)' : ''; } }
/* 存檔成功後：寫回記憶體裡那一份，拖的暫存清掉。 */
export function commitGroupLayout(dir, layout){ GROUP_LAYOUT[dir]=layout; const g=$('enemyGroup'); if(g) for(const im of g.querySelectorAll('.eg-guard')) im._placeLive=null; placeGroupShadows(); }
/* 最後一發子彈打在 `#top` 的哪一點（px，#top 相對）。combat 的 gunHitOnEnemy 每一發都記。 */
export function noteImpact(x, y){ lastImpact = (x!=null && y!=null) ? { x, y } : null; }
/* `#top` 上的一點 → 圖上的比例座標（照 object-fit:cover ＋ object-position 換算）。 */
/* ══ 分層畫布 → #enemyGroup 框內的位置（唯一一支，鐵律 7；ver -2581）══
   照那一層**實際的** object-fit（cover 或 contain，卡上 fit.mode 抄過來的）與 object-position 換算。
   ⚠ -2581 之前倒地與落點各自寫死 cover（Math.max）—— contain 的卡（紫月軍、空賊）倒地格與落點都會擺錯位置。 */
function layerMap(im, cw, ch){
  const g=$('enemyGroup'); if(!g) return null;
  const W=g.clientWidth, H=g.clientHeight, cs=getComputedStyle(im);
  /* 卡的取景（fit.mode／pos）記在 dataset（syncMemberFit）—— 被移過的那一層 object-fit 是 fill，不能讀它的 computed。 */
  const fit=im.dataset.fit || cs.objectFit, pos=im.dataset.pos || cs.objectPosition;
  if(im._pm){   // 編組的成員：畫布照卡的取景鋪進來，立繪再照它在畫布上的縮放與位置（ver -2635）
    const C=im._pm.cv, L=(fit==='contain') ? Math.min(W/C[0], H/C[1]) : Math.max(W/C[0], H/C[1]);
    const KW0={ center:0.5, top:0, left:0, bottom:1, right:1 };
    const q=String(pos||'50% 0%').split(/\s+/).map(v=>(v in KW0) ? KW0[v] : parseFloat(v)/100);
    const lox=(W-C[0]*L)*(isNaN(q[0])?0.5:q[0]), loy=(H-C[1]*L)*(isNaN(q[1])?0:q[1]), pk=L*im._pm.k;
    return { k:pk, dw:cw*pk, dh:ch*pk, ox:lox+im._pm.ox*L, oy:loy+im._pm.oy*L, base:L };
  }
  const k=(fit==='contain') ? Math.min(W/cw, H/ch) : Math.max(W/cw, H/ch), dw=cw*k, dh=ch*k;
  const KW={ center:0.5, top:0, left:0, bottom:1, right:1 };
  const p=String(pos||'50% 0%').split(/\s+/).map(v=>(v in KW) ? KW[v] : parseFloat(v)/100);
  const ox=(W-dw)*(isNaN(p[0])?0.5:p[0]), oy=(H-dh)*(isNaN(p[1])?0:p[1]);
  /* 編輯器擺的位置（GROUP_LAYOUT，ver -2632）：畫布上的點 p → 原點 + (p·s + d)·k */
  const P=memberPlaceOf(im);
  if(P){ const sc=P[2]||1; return { k:k*sc, dw:dw*sc, dh:dh*sc, ox:ox+P[0]*k, oy:oy+P[1]*k, base:k }; }
  return { k, dw, dh, ox, oy, base:k };
}
/* ══ 群戰成員的位置與大小（ver -2632，Ray：「讓各怪可以被滑鼠點選拖移縮放」）══
   資料在 `script/group_layout.js`（`[左右, 上下, 縮放]`，分層畫布像素）。被移過的那一層：圖框直接改成移動後的矩形、object-fit:fill
   （不用 transform —— 倒下的 translateY、淨化的 transform-origin 照舊作用在這個框上）；layerMap 讀同一份，所以命中、影子、
   待機／攻擊層全部跟著走（鐵律 7）。`im._placeLive` ＝編輯器拖的當下（還沒存檔）。 */
function memberPlaceOf(im){
  if(im._pm) return null;   // 編組的成員位置在 GROUP_COMPS，不吃這一份
  if(im._placeLive) return im._placeLive;
  const G=groupCard && groupCard.group, t=G && GROUP_LAYOUT[G.dir], v=t && t[im.dataset.n];
  return (v && (v[0] || v[1] || (v[2] && v[2]!==1))) ? v : null;
}
function syncMemberFit(im){
  const e=$('enemyImg');
  im.dataset.fit=(e && e.style.objectFit) || 'cover';
  im.dataset.pos=(e && e.style.objectPosition) || 'center top';
}
function placeMember(im){
  if(!im.naturalWidth) return;
  if(!im.dataset.fit) syncMemberFit(im);
  if(!im._pm && !memberPlaceOf(im)){ im.style.left=im.style.top=im.style.width=im.style.height=''; im.style.objectFit=im.dataset.fit; im.style.objectPosition=im.dataset.pos; return; }
  const m=layerMap(im, im.naturalWidth, im.naturalHeight); if(!m) return;
  im.style.left=m.ox+'px'; im.style.top=m.oy+'px'; im.style.width=m.dw+'px'; im.style.height=m.dh+'px'; im.style.objectFit='fill';
}
/* anim.json 的 box（分層畫布座標）擺到 el 上 */
function placeOnLayer(el, im, j){
  const cw=(j.canvas||[1024,1536])[0], ch=(j.canvas||[1024,1536])[1], b=j.box||[0,0,cw,ch], m=layerMap(im, cw, ch); if(!m) return;
  el.style.left=(m.ox+b[0]*m.k)+'px'; el.style.top=(m.oy+b[1]*m.k)+'px'; el.style.width=(b[2]*m.k)+'px'; el.style.height=(b[3]*m.k)+'px'; padMember(el);
}
function toImageUV(x, y, im){
  const g=$('enemyGroup'), top=$('top'); if(!g || !top || !im.naturalWidth) return null;
  const gr=g.getBoundingClientRect(), tr=top.getBoundingClientRect();
  x += tr.left-gr.left; y += tr.top-gr.top;          // 落點是 #top 相對 → 換成這一層的框
  const m=layerMap(im, im.naturalWidth, im.naturalHeight); if(!m) return null;
  return { u:(x-m.ox)/m.dw, v:(y-m.oy)/m.dh };
}
/* 反方向：圖上的比例座標 → `#top` 的百分比（BR 瞄準點用的座標系）。 */
function imageUVToTopPct(u, v, im){
  const g=$('enemyGroup'), top=$('top'); if(!g || !top || !im.naturalWidth) return null;
  const gr=g.getBoundingClientRect(), tr=top.getBoundingClientRect();
  const m=layerMap(im, im.naturalWidth, im.naturalHeight); if(!m) return null;   // ver -2632：讀唯一那一支（以前這裡自己算一次 cover，contain 的卡與被移過的成員都會偏）
  const x=gr.left-tr.left+m.ox+u*m.dw, y=gr.top-tr.top+m.oy+v*m.dh;
  if(x<0 || y<0 || x>tr.width || y>tr.height) return null;
  return { l:x/tr.width*100, t:y/tr.height*100 };
}
function standingGuards(){
  const g=$('enemyGroup'); if(!g || !groupCard) return [];
  return [...g.querySelectorAll('.eg-guard')].filter(im=>!im.classList.contains('eg-down') && !im.classList.contains('eg-leaving'));
}
/* BR 瞄準點（ver -2048，Ray：「br 時不要往已經沒人的地方射」）：只落在**還站著的人**身上。 */
function groupBodyPoint(){
  const alive=standingGuards().filter(im=>groupMasks[im.dataset.n] && groupMasks[im.dataset.n].pts.length);
  if(!alive.length) return null;
  const im=alive[(Math.random()*alive.length)|0], m=groupMasks[im.dataset.n];
  const k=m.pts[(Math.random()*m.pts.length)|0];
  return imageUVToTopPct(((k%m.w)+Math.random())/m.w, (((k/m.w)|0)+Math.random())/m.h, im);
}
/* 這一點（`#top` 的百分比）還壓在某個站著的人身上嗎？—— 不是群體敵人一律 true。 */
export function onStandingBody(l, t){
  if(!groupCard) return true;
  const top=$('top'); if(!top) return true;
  const tr=top.getBoundingClientRect(), x=l/100*tr.width, y=t/100*tr.height;
  return standingGuards().some(im=>{ const m=groupMasks[im.dataset.n], uv=toImageUV(x, y, im);
    return m && uv && uv.u>=0 && uv.u<=1 && uv.v>=0 && uv.v<=1
      && m.a[Math.min(m.h-1,(uv.v*m.h)|0)*m.w + Math.min(m.w-1,(uv.u*m.w)|0)] > 96; });
}
/* 留到最後才倒（ENEMY_ATK 的 `last:true`，ver -2655，Ray：「那隻怪留到最後死」）：還有別人站著就不挑牠。 */
const lastFaller=im=>!!(im._mem && (ENEMY_ATK[im._mem.stem]||{}).last);
function pickVictim(all){
  if(!all.length) return null;
  const alive = all.length>1 && all.some(im=>!lastFaller(im)) ? all.filter(im=>!lastFaller(im)) : all;
  if(lastImpact){
    /* ① 壓在誰身上：前排先問（order 是後→前，所以倒著找） */
    for(let i=alive.length-1;i>=0;i--){
      const im=alive[i], m=groupMasks[im.dataset.n], uv=toImageUV(lastImpact.x, lastImpact.y, im);
      if(!m || !uv || uv.u<0 || uv.u>1 || uv.v<0 || uv.v>1) continue;
      if(m.a[Math.min(m.h-1,(uv.v*m.h)|0)*m.w + Math.min(m.w-1,(uv.u*m.w)|0)] > 96) return im;
    }
    /* ② 落在背景上：離落點最近的那一個 */
    let best=null, bd=1e9;
    for(const im of alive){ const m=groupMasks[im.dataset.n], uv=toImageUV(lastImpact.x, lastImpact.y, im);
      if(!m || !uv) continue; const d=(uv.u-m.cx)**2+(uv.v-m.cy)**2; if(d<bd){ bd=d; best=im; } }
    if(best) return best;
  }
  return alive[alive.length-1];   // ③ 最前排
}
/* 群體敵人的受擊抖動（ver -2154，Ray：「震動只發生在受擊的怪身上，沒受擊的怪不要抖動」）——
   以前是整組一起抖（`#enemyImg.hit + #enemyGroup`）。現在只抖這一發打到的那一個（`pickVictim`，同倒下的判定，鐵律 7）。 */
export function groupHitFlash(){
  if(!groupCard) return false;
  const im=pickVictim(standingGuards()); if(!im) return true;
  im.classList.remove('eg-hit'); void im.offsetWidth; im.classList.add('eg-hit');
  clearTimeout(im._hitT); im._hitT=setTimeout(()=>im.classList.remove('eg-hit'), 180);
  memberHitFx(im);
  return true;
}
/* ══ 群戰的受擊（ver -2620，Ray：「受擊敵人也要閃動」「有倒地動畫的敵人受擊時都放倒地動畫的前兩格再倒放」）══
   ⚠ 有待機動檔的人，畫面上看到的是疊在分層上的 `.eg-anim`（`im._ov`），分層本身是 opacity:0 ——
     所以閃與倒地前兩格都要做在 `_ov` 上（`.eg-hit` 的抖動抖在看不見的那張上）。沒有 `_ov` 的人就閃分層本身。
   倒地前兩格：fall 的 frame 0 → 1 → 1 → 0（每格 42ms），播完換回待機；正在攻擊的那一個不打斷，只閃。 */
function memberHitFx(im){
  const el=im._ov || im;
  el.style.filter='brightness(2.6) saturate(.4)';
  clearTimeout(im._flT1); clearTimeout(im._flT2);
  im._flT1=setTimeout(()=>{ el.style.filter='brightness(1.6)'; }, 60);
  im._flT2=setTimeout(()=>{ el.style.filter=''; }, 140);
  const F=im._fallc;
  if(!im._ov || im._acting || !F || F.fr.length<2) return;
  im._acting=true;
  /* 先換圖再換框（同 groupAttack 收尾那一條）。 */
  putFrame(im._ov, F.fr[0]); placeOnLayer(im._ov, im, F.j);
  const seq=[1,1,0]; let k=0;
  const t=setInterval(()=>{
    if(!im._ov || !groupCard || im.classList.contains('eg-down')){ clearInterval(t); im._acting=false; return; }
    if(k<seq.length){ putFrame(im._ov, F.fr[seq[k++]]); return; }
    clearInterval(t); im._acting=false;
    if(im._idle){ putFrame(im._ov, im._idle.fr[0]); placeOnLayer(im._ov, im, im._idle.j); }
  }, 42);
}
/* ══ 群體裡的一隻禍魘被淨化（ver -2223，Ray：「禍魘大軍的怪被擊倒要跑淨化」）══
   死法與單隻同一套（CSS 的 `enemyPurge` 拉長抖動淡出 ＋ `spawnPurgeStars` 白光星芒，鐵律 8）—— 差別只在**對著哪裡**：
   · 每一層都是整張畫布大小（與背景同尺寸、疊上去就對位），所以 `transform-origin` 不能用 50% 100%（那是畫面底），
     要換成**這一隻的腳**（遮罩的重心 x、最低的不透明列 y），才會從牠自己腳下往上抽。
   · 星芒撒在**這一隻的輪廓框**裡，不是畫面正中央。
   ⚠ 判定照舊是 `isPurify()`（卡上的 kind／purgeFx），不另立欄位（鐵律 7）。 */
function guardBox(im){
  const m=groupMasks[im.dataset.n]; if(!m) return null;
  let u0=1, u1=0, v0=1, v1=0;
  for(let k=0;k<m.a.length;k++) if(m.a[k]>96){ const u=(k%m.w)/m.w, v=((k/m.w)|0)/m.h; if(u<u0)u0=u; if(u>u1)u1=u; if(v<v0)v0=v; if(v>v1)v1=v; }
  return u1>u0 ? { u0, u1, v0, v1, cx:m.cx } : null;
}
function purgeGuard(im){
  const g=$('enemyGroup'), b=guardBox(im);
  if(g && b && im.naturalWidth){
    const m=layerMap(im, im.naturalWidth, im.naturalHeight);   // ver -2632：同上，讀唯一那一支
    /* transform-origin 是元素內座標：被移過的那一層，元素框就是移過的畫布矩形 */
    if(m) im.style.transformOrigin=(m.ox-im.offsetLeft+b.cx*m.dw).toFixed(1)+'px '+(m.oy-im.offsetTop+b.v1*m.dh).toFixed(1)+'px';
    const a=imageUVToTopPct(b.u0, b.v0, im), z=imageUVToTopPct(b.u1, b.v1, im);
    if(a && z) spawnPurgeStars({ l:a.l, t:a.t, w:z.l-a.l, h:z.t-a.t, n:10 });
  }
  im.style.transition='none';
  im.classList.add('eg-purge','eg-down');   // eg-down＝其他判定（還站著幾個、BR 瞄準）照舊把牠當成倒下
  fallUntil=Math.max(fallUntil, Date.now()+450);
}
/* 倒下：**唯一的一支**（Ray：之後會有倒地動畫 —— 換的時候只改這裡）。 */
function fallGuard(im){
  const F=im._fall, film=!!(F && F.frames.length && F.frames.every(f=>f.complete && f.naturalWidth));
  if(!film) dropMemberAnim(im);   // 待機／攻擊那一層收掉，分層本身交給倒地（ver -2581）；有倒地片的由 playFall 在換格那一刻收（12-20：先收會露出沒補腳的分層 80ms）
  if(film) playFall(im, F);
  else if(isPurify()) purgeGuard(im);   // 禍魘大軍（ver -2223，Ray：「禍魘大軍的怪被擊倒要跑淨化」）
  else { im.classList.add('eg-down'); fallUntil=Math.max(fallUntil, Date.now()+500); }   // 沒有動畫／還沒載好 → 原本的下沉淡出
  if(im._sh) im._sh.classList.add('eg-down');
  try{ window.dispatchEvent(new CustomEvent('tivot:groupfall')); }catch(_){} }   // weapon 據此清掉落空的 BR 瞄準點
/* ══ 單人敵人的倒地（ver -2065，Ray：「man 戰閉棺也要等倒地播了才開始關」）══
   卡上 `fall:'<資料夾>/'`（同群戰的格式：anim.json＋frame_00..，box 是**立繪畫布**上的位置）。
   擊殺那一刻（combat.skipOverkill）立繪換成這幾格，播完停一下才閉棺 —— 沒寫 `fall` 的照舊立刻閉棺。 */
let singleFall=null;   // { key, j, frames }
function loadSingleFall(en){
  singleFall=null;
  const dir=en && !en.group && en.fall; if(!dir) return;
  const key=state.currentEnemyKey, rec={ key:null, j:null, frames:[] };
  fetch(dir+'anim.json').then(r=>r.ok?r.json():null).then(j=>{
    if(!j) return;
    rec.j=j; rec.frames=Array.from({length:j.frames||0},(_,i)=>{ const f=new Image(); f.src=dir+'frame_'+String(i).padStart(2,'0')+'.webp'; return f; });
  }).catch(()=>{});
  rec.card=en; singleFall=rec;
}
export function playKillFall(){
  const F=singleFall; if(!F || !F.j || !F.frames.length || !F.frames.every(f=>f.complete && f.naturalWidth)) return 0;
  const eImg=$('enemyImg'), top=$('top'); if(!eImg || !top || !eImg.offsetWidth) return 0;   // 沒掛底圖也照演（ver -3129）
  const en=F.card||{}, j=F.j, r=canvasBoxInTop(eImg, j); if(!r) return 0;
  stopIdleLoop();
  const el=document.createElement('img'); el.className='en-fall'; el.alt='';
  el.style.left=r.left+'px'; el.style.top=r.top+'px'; el.style.width=r.width+'px'; el.style.height=r.height+'px';
  el.src=F.frames[0].src; eImg.after(el);
  eImg.style.visibility='hidden';
  const ms=en.fallMs||500, hold=en.fallHold!=null?en.fallHold:600, n=F.frames.length;
  let i=0; const t=setInterval(()=>{ i++; if(i>=n){ clearInterval(t); return; } el.src=F.frames[i].src; }, ms/n);
  singleFall=null;
  const closeAt=ms/n*2;   // 播到第 3 格就開始閉棺（ver -2082，Ray：「倒到第三 F 開始閉就好」）
  fallUntil=Math.max(fallUntil, Date.now()+closeAt);
  return closeAt;
}
/* 倒地要等多久才閉棺（ver -2063 立；-2082 Ray：「倒地不用播完才閉棺，倒到第三 F 開始閉就好」）：最後一個人倒下時，combat 等到第 3 格出現就收尾。 */
let fallUntil=0;
export function fallPendingMs(){ return Math.max(0, fallUntil-Date.now()); }
/* 倒地動畫：分層換成 5 格依序播（每格等長，`group.fallMs` 總長，預設 500ms），**換上去那一刻就同時淡出**（ver -2127）。
   ⚠ 位置：格子貼在 anim.json 的 box（畫布座標），照分層同一套 cover＋object-position 換算到畫面（同 toImageUV 的反算）。
   ⚠ 疊層：`back`（掩體後往後倒、往下掉出視線）**改畫在掩體下面**，才會掉到掩體後；forward／prone 照舊在原位（掩體上面）。 */
function playFall(im, F){
  const g=$('enemyGroup'); if(!g || !groupCard) return;
  const G=groupCard.group, j=F.j;
  const el=document.createElement('img'); el.className='eg-fall'; el.alt='';
  placeOnLayer(el, im, j);
  putFrame(el, F.frames[0]);
  const cover=g.querySelector('.eg-cover');
  /* `group.fallLead`（ver -2070，帝都衛士／米夏親衛隊：「第 1 格就是原本那張分層」）＝中彈後原圖先停這麼久，才換成 5 格。
     先標成倒下（`eg-down` 的判定照舊立刻生效），只是畫面晚一拍換。 */
  const lead=+G.fallLead||0, n=F.frames.length, step=(G.fallMs||500)/n, hold=G.fallHold!=null?G.fallHold:600;
  fallUntil=Math.max(fallUntil, Date.now()+lead+step*2);   // 播到第 3 格就開始閉棺（ver -2082，Ray：「倒到第三 F 開始閉就好」）
  /* ⚠ ver -2127（Ray：「敵人被擊倒播放擊倒動畫同時就開始淡出」）：換成倒地那一刻**同時**開始淡出，
     淡出長度＝動畫長度（`fallMs`），播完剛好消失 —— 以前是播完、停 `fallHold`、再淡 0.4 秒。
     ⚠ `hold` 因此不再用在畫面上（欄位留著，卡上寫了也不會出錯）。 */
  const swap=()=>{
    dropMemberAnim(im);
    if(j.kind==='back' && cover) g.insertBefore(el, cover); else im.after(el);
    im.style.transition='none'; im.classList.add('eg-down');   // 分層當場換掉（不走淡出）
    const total=step*n;
    el.style.transition='opacity '+total+'ms linear';
    requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add('eg-gone')));   // 隔一幀才加，過場才會跑（同 story.veil 的理由）
    let i=0; const t=setInterval(()=>{ i++;
      if(i>=n){ clearInterval(t); setTimeout(()=>el.remove(), 60); return; }
      putFrame(el, F.frames[i]); }, step);
  };
  if(lead>0){ im.classList.add('eg-leaving'); setTimeout(swap, lead); } else swap();
}
/* 依現在的敵血決定該倒幾個（combat.updateBars 每次都叫，冪等）：還沒倒夠就再倒，每一個照落點挑。 */
export function syncGroup(){
  syncFlock();   // 空戰編隊（ver -2516）
  const g=$('enemyGroup'); if(!g || !groupCard) return;
  const G=groupCard.group, n=groupOrder(G).length, each=groupEach(G);
  const shouldStand=Math.max(holdLast(), Math.min(n, Math.ceil(Math.max(0,state.enemyHp)/each)));
  let alive=[...g.querySelectorAll('.eg-guard')].filter(im=>!im.classList.contains('eg-down') && !im.classList.contains('eg-leaving'));
  while(alive.length>shouldStand){ const v=pickVictim(alive); if(!v) break; fallGuard(v); alive=alive.filter(x=>x!==v); }
}
/* 這一場的敵人圖（群體＝每個人那一層；單隻＝#enemyImg）載完了沒（ver -2052）。
   給「次要的預熱」排隊用：搭檔 CI 動檔一開戰就丟上百張請求，會把衛士圖擠到後面（實測等了快 7 秒）。
   最多等 maxMs，到了照樣放行。 */
export function visualsReady(maxMs){
  maxMs = maxMs || 3000;
  return new Promise(res=>{
    const ok=()=>{ const ims = groupCard ? [...document.querySelectorAll('#enemyGroup .eg-guard')] : [$('enemyImg')];
      return ims.every(im=>!im || !im.getAttribute('src') || im.complete); };
    if(ok()) return res();
    const t0=Date.now(), iv=setInterval(()=>{ if(ok() || Date.now()-t0>maxMs){ clearInterval(iv); res(); } }, 80);
  });
}
/* 每個人幾血：`hpEach`（帝都衛士：一人 100）；或寫整群的 `hp`、平均分（惡棍群戰沿用原卡的總血，ver -2061）。 */
function groupEach(G){ return G.hpEach || ((G.hp||0)/(groupOrder(G).length||1)) || 100; }
export function groupHp(en){ return (en && en.group) ? (en.group.hp || groupOrder(en.group).length*groupEach(en.group)) : 0; }
export function loadEnemyPortrait(en){
  const eImg = $('enemyImg'); introQ=false;
  if(!eImg) return;
  /* 上一隻留下的動畫層先收掉（ver -2149，Ray：「帝都第一戰有米夏的聖徒化殘留」）—— 以前寫在群體敵人的 return 之後，
     於是「米夏 NI 待機循環 → 下一場是群體敵人（帝都衛士）」那一層就一直留在 #top 上。 */
  document.querySelectorAll('#top .en-fall').forEach(e=>e.remove());   // 上一隻的倒地動畫（ver -2065）
  stopIdleLoop();                                                       // 上一隻的待機循環（ver -2068）
  buildGroup(en);   // 群體敵人的每一層（沒有 group 的怪＝清空，ver -2043）
  /* 群體敵人：`#enemyImg` 不放圖（背景在 #top 的背景層，人在 #enemyGroup）——
     元素留著（命中閃縮改由 `groupHitFlash` 只抖被打中的那一個，ver -2154），但不畫。 */
  if(en && en.group){ eImg.removeAttribute('src'); eImg.style.visibility='hidden'; applyEnemyFit(en.fit); return; }
  eImg.style.visibility='';
  shadowCard = en || null;
  if(en && (castMode(en) || en.shadowFollow===1)) startShadowFollow();
  groundShadow.hide($('enemyShadow'));     // 換怪：新的腳量好之前不留上一隻的影子
  clearTimeout(riseT); riseT=0;
  clearTimeout(landT); landT=0;
  risePending=null;
  eImg.onload = null;
  eImg.classList.remove('enemy-rise','enemy-unpurge','enemy-purge','enemy-quake','enemy-airin','en-held');
  if(eImg._falling){ eImg._falling=false; if(eImg._fallAnim){ eImg._fallAnim.cancel(); eImg._fallAnim=null; } eImg.style.animation=''; eImg.style.transition=''; }   // 上一隻的斜下墜（deathFx:'skyfall'，ver -2456）
  /* ⚠⚠⚠ **換怪的第一件事是把上一張拔掉**（ver -1467）：`<img>` 在**新圖解碼完成
     之前不會重繪** —— 只設 `src` 的話，慢網下整段空窗畫面上站著的是**上一隻怪**，
     而且沒有任何錯誤訊息（Ray 在空戰看到地下聖徒的那一半就是這個）。
     ⚠ 這與 `setEnemy` 的 `noArt` 是**同一條規矩**（那裡的註解早就寫著「只是不載的話
       上一次留下的那張還掛在 `#enemyImg` 上」）—— 現在收成一處，每一條換怪的路
       都吃得到（鐵律 8）。
     ⚠ 只在**真的要換一張**時拔：同一張圖（重播降臨、同一隻怪再 setEnemy 一次）
       拔了會多一次空白閃爍。 */
  { const next = enemyImage(en);
    if(next && eImg.getAttribute('src') && eImg.getAttribute('src') !== next)
      eImg.removeAttribute('src'); }
  /* ⚠⚠ **演完要把 class 拿掉**（ver -598 修）：`enemy-rise` 帶 `both` 填充，
     留在身上等於 `#enemyImg` 永遠掛著 `animation:enemyRise`；而它與命中反應
     （`#enemyImg.hit`）specificity 相同、宣告在後面 —— **後面的贏**，
     於是「打中敵人」那一記從頭到尾播不出來（Ray 回報看不到命中效果）。
     ⚠ 用 `animationend` 而不是計時器：時長只寫在 CSS 一處（鐵律 7）。 */
  /* ⚠ 卡上 `riseStyle:'unpurge'` ＝降臨改成**淨化倒著放**（ver -1704，Ray：「降臨效果用淨化的
     倒放，並保留降臨時的圓圈」）—— 被打散的東西重新聚回原形。著地光環（landT）照舊。
     class 名由 `riseClass` 一支決定，收尾的 animationend 兩種名字都認。 */
  const riseCls = riseClass(en);
  const rise=()=>{ void eImg.offsetWidth;
    /* 12-06 Ray「降臨落地那一下位置沒擺對」：降臨（拉長→縮回）轉給待機層演時，待機層身上的 inline transform-origin 是遠景用的 50% 78%（applyFar），
       蓋掉 CSS 的 50% 100% ⇒ 拉長時腳往地面下伸、落地那一下不在定位。降臨期間把縮放中心釘在腳底（動檔 box 的下緣），演完還原。 */
    const ie=idleEl, ij=idleJ; let og0=null;
    if(ie && ij && ij.box && ij.canvas){ og0=ie.style.transformOrigin; ie.style.transformOrigin=`50% ${((ij.box[1]+ij.box[3])/ij.canvas[1]*100).toFixed(1)}%`;
      ie.addEventListener('animationend', function offO(e){ if(e.animationName!=='enemyRise' && e.animationName!=='enemyPurge') return; ie.removeEventListener('animationend', offO); if(idleEl===ie) ie.style.transformOrigin=og0; }); }
    eImg.classList.add(riseCls);
    /* ══ 著地（ver -640，見 CSS 的 `enemyRise` 78% 那一格）══
       落到定位的那一刻補兩件事：**一圈擴散的聖光**與**鏡頭一震**。
       ⚠ 鏡頭震動走 `api.screenShake`（combat 擁有的那一支，鐵律 8）——
         不要在這裡自己加 class，那會變成第二份實作。
       ⚠⚠ **卡上宣告了 `entranceBlast` 就改演迎面衝擊的模糊**（ver -1443，
         Ray：「龍吟的特效不應該是震動，應該是動態模糊，像被迎面衝擊那樣」）——
         空中戰那一張龍卡走的是降臨這一條，而牠照樣會龍吟；不接的話同一隻龍
         **兩個形態兩種特效**。⚠ 是「**改演**」不是「兩個都演」：兩個一起跑的話
         `transform` 會互相蓋掉（一個元素只有一份 transform）。
       ⚠ 時間點寫成 `LAND_AT`：它必須對上 CSS 那一格（0.9s × 78%），
         改一邊要改另一邊（鐵律 7 的但書，兩邊註解互指）。 */
    clearTimeout(landT);
    landT=setTimeout(()=>{
      /* 著地的聲音：`se_saint_install` **原音**（ver -649，Ray：「se_saintinstall
         不要降 key，用原 pitch」）。-641 的執行期變調與 -643 的降調檔案都已撤掉。
         ⚠ 增益問 `sfxGain`（全域響度階層，§6.6）。 */
      { /* 出場音效（ver -790，Ray 更正：「船戰登場特效音是每一個都有獨立的，跟陸戰
           禍魘分開」「原本放 se_saintinstall 的鐘聲變成受擊音了」）：
           · **船戰敵人**（羽蛇／蜈蚣／空賊船）＝卡上各自的 `entrance`（每隻獨立）。
           · **陸戰禍魘／聖徒**＝沒有 `entrance`，退回 `sfx_saint`（＝se_saintinstall
             鐘聲，ver -649 的原音）。
           ⚠ -773 曾把預設改成「自己的攻擊音 `sound.ult`」——但 `sound.ult` 正是玩家
             被那隻怪打到的**受擊音**，套到陸戰的登臨就變成受擊音（Ray 回報）。所以
             **拿掉那個 fallback**：船戰各自的登場音一律寫成卡上的 `entrance`（資料驅動，
             鐵律 1），陸戰一律鐘聲。 */
        playEntranceSe(state.curEnemyEntranceSe || 'sfx_saint');
        if(en && en.entranceAlso) playEntranceSe(en.entranceAlso); }   // 同時第二聲（ver -1703，卡上的 entranceAlso）
      if(en && en.entranceBlast && api.roarBlast){
        api.roarBlast();
        /* ⚠ ver -1881（Ray：「守墓者降臨時畫面要有震動效果」）：卡上開了 `riseFx`（守墓者、古墓那幾張）
           的，衝擊波過完再震一下 —— 兩個一起跑會互搶 `#app` 的 transform，所以接在後面。 */
        if(en.riseFx && api.screenShake) setTimeout(()=>{ try{ api.screenShake(); }catch(_){} }, 500);
      }
      else if(api.screenShake) api.screenShake();
      const top=$('top');
      if(top){
        const ring=document.createElement('div');
        ring.className='enemy-land';
        top.appendChild(ring);
        setTimeout(()=>ring.remove(), 700);
      }
    }, LAND_AT);
    eImg.addEventListener('animationend', function off(e){
      if(e.animationName!=='enemyRise' && e.animationName!=='enemyPurge') return;
      eImg.removeEventListener('animationend', off);
      eImg.classList.remove(riseCls);
      if((e.animationName==='enemyRise' || riseCls==='enemy-unpurge') && !idleEl) startCardIdle(en);   // 降臨演完才換成待機循環（ver -2075）；沒底圖的待機層一開始就在（ver -3129）
    }); };
  /* ══⚠⚠ **登場音只有一格**（ver -948，Ray：「entranceVo 跟 landSe 應該是同一時間
     發生，併為一格」）══ 卡上寫 `entrance`，播的**時機由這隻怪自己決定**：
       · 有降臨的（`isRise`＝`ENTRANCE_KINDS` 禍魘／聖徒／船，或卡上 `riseFx`）→ **著地那一刻**（見上面 landT）
       · 沒有降臨的（human…）      → **立繪出現那一刻**
     —— 兩者對玩家而言就是同一件事（「牠登場了」），所以資料上不該是兩格。
     ⚠ **走哪一軌是算出來的**（`playEntranceSe`）：路徑落在 `/vo/` 就走 `playVoice`
       （過 voiceChain、算 VO 那一層），否則走 `play`（SE 那一層）。
       §6.6 的命名規約本來就是 `vo_<角色>_<技能>`，所以不必再開一格「這是語音嗎」。
     ⚠ 沒寫＝有降臨的退回 `sfx_saint`（鐘聲），沒降臨的就沒有聲音。 */
  const playEntranceVo = (en && en.entrance)
    ? (()=>playEntranceSe(en.entrance)) : null;
  /* ⚠ 不在登場類就不演降臨（ver -657；-787 登場類含 ship）：立繪載到就直接在那裡。
     ⚠ 判定用**傳進來的這張卡**不是查 state：`setEnemy` 在寫
       `state.currentEnemyKey` 之前就可能叫到這裡，問 state 會問到上一隻。
     ⚠⚠⚠ **「不降臨」的規格（ver -1414，Ray 定案）：「槍棺開的時候就在那裡了，
       推上前就暖讀圖」** —— 它不是「少播一個動畫」，是**門一開牠已經站好**。
       兩件事撐起這句話，缺一個都會變成「空戰場，然後怪啪一聲貼上去」：
         ① **這一支立刻掛 `src`，不受 `riseHeld` 押住**（下面那個 `riseHeld` 分支
            只罩降臨那一條）—— 而 `holdRise()` 是在 `startGame` 之前叫的，
            所以掛上去的那一刻門還關著，時機天生就對。
         ② **圖要先暖好**：`combat.warmBattleImage`，由戰鬥那道門
            （`main.enterBattleAssets`）在**推棺之前**呼叫。 */
  if(!isRise(en)){
    /* ⚠⚠ **`entranceBlast:true` ＝牠一出現就來一記迎面衝擊**（ver -1433 立、
       **-1443 由震動改成動態模糊**，Ray：「龍吟的特效不應該是震動，應該是動態模糊，
       像被迎面衝擊那樣」）—— 龍是 `kind:'multi'`（不走降臨），而降臨那一條的
       著地演出掛在 `landT` 裡，這條路上沒有人演。
       ⚠⚠ 欄位跟著改名（`entranceShake` → `entranceBlast`）：**名字要說實話** ——
         留著舊名字的話，下一個人會以為它還是在震（同 `counterCount`→`counterFired`
         那次改名的理由，§「完美反擊」）。
       ⚠ 走 `api.roarBlast`（combat 擁有的那一支，鐵律 8）—— **不要**退回
         `screenShake`：那是「你被打到了」，這是「衝擊波撞上來」，兩件事。
       ⚠ 龍吟就是卡上的 `entrance`（登場音那一格）—— 不另開欄位。 */
    const air=isAirBio(en) || isAirShip(en);
    /* 出場動畫（ENEMY_ENTER，ver -2527）：門開那一刻播一次，播完才起待機；動檔還沒載好就直接站好。 */
    const enterC=clipFor('enter', en);
    if(enterC) loadClip(enterC.dir);
    /* 動檔還在載：人先藏著等（最多 2.5 秒），載到就播；等不到才直接站好。 */
    const enterNow=(play, t0)=>{ if(curCard()!==en) return;
      const L=clipCache[enterC.dir];
      if(play && !(L && L.fr) && performance.now()-(t0||performance.now())<2500){ const s0=t0||performance.now(); setTimeout(()=>enterNow(play, s0), 80); return; }
      eImg.style.opacity=''; eImg.classList.remove('en-held');
      if(play && L && L.fr){ playActionClip('enter', ()=>{ if(curCard()===en) startCardIdle(en); }); if(clipT) return; }
      startCardIdle(en); };
    const arrive=()=>{
      if(air && !enterC) airEnter(en, eImg, true);   // 有出場片的空中生物：出場片就是飛入（12-04 王座徘徊者覺醒態），程式飛入不疊上去
      if(enterC){ if(enterC.farIntro) farIntro(en, enterC.farIntro.ms||1600, ()=>enterNow(true)); else enterNow(true); }   // farIntro：先遠景黑影再飛入（12-04）
      if(playEntranceVo) playEntranceVo();
      if(en && en.entranceBlast && api.roarBlast) api.roarBlast();
    };
    /* ══⚠⚠⚠ **音與震要等門開**（ver -1441，Ray：「龍每次出場畫面都要震動，
       為什麼播了音就不震，震了就不播？」；-1443 起「震」改成迎面衝擊的模糊）══
       兩件事**一直都是一起發的**（就在上面那一支裡）—— 看不到震動的原因是**時機**：
       這一支跑在 `startGame` 那一刻，而那時 `#storyStage.on` 還蓋著，
       **`#app` 整層 `visibility:hidden`**（鐵律 10）—— 震動照樣跑完了，
       只是沒有人看得到；聲音不受 `visibility` 影響，所以「只聽得到聲音」。
       ⇒ 掛進既有的 `risePending`（＝門全開才放行的那一支，`releaseRise`）：
         **圖照舊立刻掛**（-1414 的「槍棺開的時候就在那裡了」不變），
         只有音與震延到門開的那一刻。
       ⚠ 已經放行了（`riseHeld` 是 false，例如不走門的路徑）就當場發，行為不變。 */
    /* ⚠ 被 `suppressRiseOnce` 壓掉的那一場：登場音與衝擊也不發（見 riseSuppressedNow）。 */
    const fire=()=>{ if(riseSuppressedNow){ if(air) airEnter(en, eImg, false); if(enterC) enterNow(false); return; } if(riseHeld) risePending=arrive; else arrive(); };
    const shown=()=>{ eImg.onload=null; fire(); if(!air && !enterC) startCardIdle(en); };   // 空中生物型／有出場動畫：待機等入場演完
    const bd=baseIdleDir(en);
    /* 不掛底圖（ver -3129／-3131）：一般怪待機層直接上；空中的待機層先建好、門開前藏著（en-held），飛入演在它身上；有出場動畫的照舊等出場演完才起待機。 */
    if(bd){ eImg.onload=null; eImg.removeAttribute('src'); eImg.style.opacity='';
      if(air) eImg.classList.add('en-held');
      if(!enterC) startCardIdle(en, bd);
      fire(); return; }
    if(air || enterC) eImg.style.opacity='0';   // 門開才進場（門開前那一格不能已經站著）   // 門開才由近到遠飛進來（門開前那一格不能已經站著）
    eImg.onload = shown;
    eImg.src = enemyImage(en);
    if(eImg.complete && eImg.naturalWidth) shown();
    return;
  }
  const arm=()=>{ eImg.onload=null; clearTimeout(riseT); riseT=setTimeout(rise, RISE_DELAY_MS);
                  if(playEntranceVo) playEntranceVo(); };
  const mount=()=>{
    const bd=baseIdleDir(en);
    if(bd){ eImg.onload=null; eImg.removeAttribute('src'); startCardIdle(en, bd);   // 不掛底圖，降臨演在待機層上（ver -3129）
      let go=false; const go1=()=>{ if(go) return; go=true; arm(); }; loadClip(bd).then(go1, go1); setTimeout(go1, 3000); return; }   // 12-06 Ray「守墓者第一次登場 降臨落地那一下位置沒擺對」：動檔還沒載好就降臨 ⇒ 降臨演在空的待機層上、落地後牠才突然冒出來 —— 等待機動檔載好（最多 3 秒）才降臨
    eImg.onload = arm;
    eImg.src = enemyImage(en);
    if(eImg.complete && eImg.naturalWidth) arm();
  };
  /* 押住＝連圖都先不掛（門開前那一格不能已經站著）；release 那一刻掛圖＋降臨。
     圖先在背景預熱（new Image），release 時大多已解碼完、rise 不會等載入。 */
  if(riseHeld){
    if(!baseIdleDir(en)) try{ const warm=new Image(); warm.src=enemyImage(en); }catch(_){}   // 有待機動畫就不暖底圖（ver -3129）
    risePending=mount;
    return;
  }
  mount();
}
/* ══ 淨化：血歸零那一刻把怪抹掉（ver -588）══
   ⚠ 演出在 CSS（`enemy-purge`：聖光漂白 → 由下往上抹除），這裡只負責掛上去。
   ⚠ **冪等**：overkill 期間 `enemyHp<=0` 會被判到好幾次，重複加 class 不會重播
     （沒有 remove/reflow），這正是要的 —— 淨化只演一次。
   ⚠ `both` 讓它停在最後一格（怪維持消失），不會在動畫結束後跳回來。 */
/* ══ 淨化的**白光星芒飄散**（ver -594，Ray：「拉長抖動還要白光星芒飄散」）══
   在怪的身上撒一把十字光斑，往上飄散開來。演出在 CSS 的 `.fx-star`／`purgeStar`，
   這裡只負責**撒**：每一顆的位置、大小、角度、飄散方向、壽命都在這裡擲。
   ⚠ 撒的範圍對著**立繪站的地方**（中間偏下的一塊），不是整個 `#top` ——
     怪在中央，星芒撒到畫面邊角會變成「畫面在發光」而不是「牠在散」。
   ⚠ 方向**偏上**（dy 一律往負、dx 左右各半）：怪同時在往上拉長，
     光往上飄才是同一件事的兩面；四面八方散開會把那個方向感抵消掉。
   ⚠ 逐顆給不同的 `delay` 與 `life`：同時出現同時消失讀起來是一次閃光，
     錯開才像「一直有東西在飄」。
   ⚠ 生命結束要自己移除（走既有的 `addFx`，它會定時 remove）。 */
const STAR_N = 18;
function spawnPurgeStars(box){
  const B=box||{ l:30, t:28, w:40, h:46, n:STAR_N };   // 預設＝立繪站的那一塊；群體淨化傳那一隻的輪廓框（ver -2223）
  for(let i=0;i<(B.n||STAR_N);i++){
    const d=document.createElement('div');
    d.className='fx fx-star';
    d.appendChild(document.createElement('i'));      // 中心光核
    const size = 14 + Math.random()*30;
    const life = 520 + Math.random()*420;
    const delay = Math.random()*260;
    d.style.left = (B.l + Math.random()*B.w) + '%';
    d.style.top  = (B.t + Math.random()*B.h) + '%';
    d.style.setProperty('--s', size.toFixed(0)+'px');
    d.style.setProperty('--r', (Math.random()*90).toFixed(0)+'deg');
    d.style.setProperty('--dx', ((Math.random()*2-1)*70).toFixed(0)+'px');
    d.style.setProperty('--dy', (-40 - Math.random()*110).toFixed(0)+'px');
    d.style.setProperty('--life', life.toFixed(0)+'ms');
    d.style.animationDelay = delay.toFixed(0)+'ms';
    addFx(d, life+delay+80);
  }
}
/* ══⚠⚠ **只有「禍魘」這一類用這個死法**（ver -594，Ray 指定）══════════════
   拉長抖動 ＋ 白光星芒是**淨化**的樣子 —— 禍魘被淨化才是那個畫面。
   人類（賞金獵人／魔女）、靶、船、獸、聖徒系列各有各的死法，不該共用這一套。
   ⚠ 判定看**敵人卡的 `kind`**（ver -423 就有的那一格，結算副標也是讀它）——
     不要另立一個「要不要播特效」的欄位，那是同一件事的第二個真相（鐵律 7）。
   ⚠ 其餘 kind 目前**沒有專屬死法**（維持原本的行為）；Ray 給了再照這裡加一支。 */
/* ══⚠⚠⚠ **它為什麼曾經「整個不見」**（ver -1007 查到／-1008 定案）══
   演出本身沒壞（class 掛得上、18 顆星芒也生得出來）—— 壞的是**可見性**：
   `combat.win()` 在這一支的**同一拍**就叫 `story.playKerberosClose`，而那一支開頭
   就 `#storyStage.on`，CSS 的 `body:has(#storyStage.on) #app{visibility:hidden}`
   （鐵律 10，ver -849）當場把整個戰鬥層藏起來、連動畫都 paused。
   ⚠ 只在**劇情／城鎮戰**成立（那條路才走槍棺關門）；試玩版「挑戰」走
     `playTransition`，`#app` 不會被藏 —— 所以那邊一直是好的，也因此一直沒被發現。
   ⚠ 修在 style.css：門開著的那幾秒（`#storyStage.kerb-open`）把戰鬥層露回來
     —— 那本來就是那一段 CSS 的原意（「縫裡要露出底下的戰鬥畫面」）。
   ⚠⚠ **不要改成「等淨化演完再關門」**（-1007 試過，Ray 退回）：怪一散開，
     卡上自帶背景的那幾隻就會露出一張空背景。淨化 600ms、兩扇合上 900ms，
     **同時演**本來就演得完。 */
/* ══⚠⚠ **`deathFx:'quake'` ＝血歸零了但「那東西沒死」**（ver -1700，Ray：「沒有淨化
   反應 那東西沒死的震動配 brickcrush」）══ 守墓者那一族（`gk_*`）用：牠只是古墓的
   算力投影，打散了還會再來 —— 所以**不淨化**（台詞「沒有淨化反應」要成立），
   改成整隻劇烈一震 ＋ 瓦礫崩落聲，讀起來是「牠被打回牆裡了」。
   ⚠ 掛在同一支（`purgeEnemy` 就是「一隻怪倒下的死法」的唯一入口，鐵律 8），
     優先於淨化判定 —— 卡上寫了它就不會同時淨化。
   ⚠ 聲音走 `story.playSe`（音效表只有那一份，鐵律 7；它自己擋 brickcrush 疊播）。
   ⚠ 冪等：同 `enemy-purge`，overkill 期間重複叫到不會重播。 */
/* 撤離（ENEMY_DOWN 的 `flyOut:{ms,scale}`，ver -3157）：倒地片停在最後一格之後，整張往上平移出畫面上緣、略縮小（往後飛遠）、越飛越快。
   只動 `translate`／`scale`（不碰 transform，受擊動畫不打架）；fill:forwards 停在框外，換怪時 stopIdleLoop 把整個元素收掉。 */
/* `slideOut:{dir}`（12-04，Ray 王座徘徊者覺醒態飛離：「最後留尾保持原幀數移出畫面」）：從 anim.json 的 tailFrom 那一格起，片子照原格數播，
   整張往 dir（left／right／up）加速推出敵窗，播完那一刻剛好整框出界。 */
function slideOutOf(el, so, ms){ const top=$('top'), tr=top && top.getBoundingClientRect(), r=el.getBoundingClientRect(); if(!tr || !(ms>0)) return;
  const d=so.dir||'left', dx=d==='left' ? -(r.right-tr.left)-20 : d==='right' ? (tr.right-r.left)+20 : 0, dy=d==='up' ? -(r.bottom-tr.top)-20 : 0;
  el.animate([{ translate:'0 0' },{ translate:`${dx.toFixed(0)}px ${dy.toFixed(0)}px` }], { duration:ms, easing:so.ease||'cubic-bezier(.45,0,.85,.5)', fill:'forwards' }); }
function flyOutUp(el, fo){ if(!el) return; const top=$('top'), tr=top && top.getBoundingClientRect(), r=el.getBoundingClientRect(); if(!tr) return;
  const k=parseFloat(el.style.scale)||1, dy=-(r.bottom - tr.top) - 20;
  el.style.transformOrigin='50% 50%';
  /* 蓄力（ver -3158，Ray：「撤離有點假 要蓄力一下 迅速上飛」）：先往下沉一點、壓扁一點停住（charge 毫秒），再一口氣彈上去出框（ms 毫秒、前段就很快） */
  const ch=fo.charge||0, T=ch+(fo.ms||700), c1=ch/T, dip=r.height*(fo.dip||0);
  el.animate([
    {translate:'0 0', scale:String(k), offset:0, easing: ch ? 'cubic-bezier(.3,.6,.4,1)' : 'cubic-bezier(.2,.9,.3,1)'},   /* 不蓄力＝直接用上飛那條曲線（ver -3158，Ray：「不蓄力了 直接用那個速度飛出」） */
    ...(ch ? [{translate:`0 ${dip}px`, scale:`${k*1.03} ${k*0.95}`, offset:c1*0.6, easing:'linear'},
              {translate:`0 ${dip}px`, scale:`${k*1.03} ${k*0.95}`, offset:c1, easing:'cubic-bezier(.2,.9,.3,1)'}] : []),
    {translate:`0 ${dy}px`, scale:String(k*(fo.scale||0.85)), offset:1}], { duration:T, fill:'forwards' });
  /* `afterSe`／`afterFx`（12-03，Ray 王座徘徊者：「飛出畫面後放碎瓦音 上方特效煙」）：整張飛出畫面上緣那一刻放音、跑特效（clipFx 的格式） */
  if(fo.afterSe || fo.afterFx){ const ox=r.left-tr.left+r.width/2;
    setTimeout(()=>{ if(fo.afterSe) playEntranceSe(fo.afterSe, true); [].concat(fo.afterFx||[]).forEach(f=>clipFx({ ...f, x:ox }, null)); }, T); } }
/* 被清盤爆擊打中的踉蹌（ver -3175，Ray 王座徘徊者：「被清盤爆擊也要踉蹌」）：ENEMY_DOWN 那一支寫了 `critStagger:true` ＝把它的 `pre`（擊敗前那段原地踉蹌）整段播一次，播完回待機。 */
export function playCritStagger(){ const b=clipFor('down'), c=b && (b.crit || b.pre); if(!(b && b.critStagger && c && clipCache[c.dir])) return 0; return playActionClip('down', null, { clip:c }); }   // `crit`（12-06 守墓者）：爆擊踉蹌另給一支、不當擊敗前的 pre；沒寫就沿用 pre（王座徘徊者）
let diveFor=null;   // deathFx:'dive' 演過的那一隻（冪等；換怪自然對不上）
let deathSeFor=null, dropFor=null;
export function purgeEnemy(){ skyHold(); larvaeClear(); bwClingClear(); bwSndStop(); fqUnblind(); document.querySelectorAll('.fq-flash').forEach(e=>e.remove());   // 囊冠飛魘的幼體跟著撤（12-13）
  const en = GAME_CONFIG.enemies[state.currentEnemyKey];
  /* `deathFx:'drop'`（12-14 A.L. 骨蕨懸刺者：「打死直接墜落 背景不要動」）：停在當下那一格、那個位置（爬牆的縮放位移照留），
     直接往下加速掉出敵窗；捲動背景照捲（skyHold，12-15），陪到閉棺才收。回傳毫秒數 ⇒ combat 等牠掉完才 win()。冪等。 */
  if(en && en.deathFx==='drop'){ if(dropFor===state.currentEnemyKey) return 0; dropFor=state.currentEnemyKey;
    if(en.deathSe){ deathSeFor=state.currentEnemyKey; const k=en.deathSe; SFX.play(asset(k), sfxGain(k)); }
    const vis=e=>e && e.isConnected && e.style.visibility!=='hidden' && e.getBoundingClientRect().width>0;
    const el=(vis(clipEl) && clipEl) || (vis(idleEl) && idleEl) || $('enemyImg'); if(!el) return 0;
    const keep={ scale:el.style.scale, translate:el.style.translate, origin:el.style.transformOrigin, filter:el.style.filter };
    const inD=suckOn || (!!clipT && (clipKind==='delay' || clipKind==='retract'));   // D 途中（撲襲／爪擊循環／被擊落）打死：不回待機、不播死亡片，停在當下那一格直接掉下去（12-14 A.L.）
    suckStop(); gasKill(); clearTimeout(clipT); clipT=0; clearInterval(idleT); idleT=0; stopAirDrift(false);
    el.style.scale=keep.scale; el.style.translate=keep.translate; el.style.transformOrigin=keep.origin; el.style.filter=keep.filter;   // stopAirDrift 會把爬牆的縮放位移歸零 —— 掉落要從牠當下的樣子開始
    for(const o of [idleEl, clipEl, $('enemyImg')]) if(o && o!==el) o.style.visibility='hidden';
    /* 剪好的死亡片（ENEMY_DOWN，12-14 A.L. 剪 14 格：片子自己往下掉出畫面）：原地播、停最後一格（空），不用程式掉落 */
    if(!inD){ const dc=clipFor('down', en), L=dc && clipCache[dc.dir]; if(L && L.fr){ if(idleEl){ idleEl.style.visibility=''; if(clipEl && clipEl!==idleEl) clipEl.style.visibility='hidden'; }   /* 片子播在待機層上（inPlace）：死在 D 滿版途中也要把待機層叫回來 */
        playActionClip('down', null, { hold:true, clip:dc }); downFor=state.currentEnemyKey;
        return Math.round(L.fr.length*1000/((L.j && L.j.fps)||24))+250; } }
    const H=($('top')||{}).clientHeight||400, sc=parseFloat(keep.scale)||1, ms=en.dropMs||900;
    el.style.animation='none'; el.style.transition='none';
    el._fallAnim=el.animate([{ transform:'none' }, { transform:`translateY(${Math.round(H*1.4/sc)}px)` }], { duration:ms, easing:'cubic-bezier(.55,0,1,.6)', fill:'forwards' });
    return ms+150; }
  if(en && en.deathSe && deathSeFor!==state.currentEnemyKey){ deathSeFor=state.currentEnemyKey; const k=en.deathSe; SFX.play(asset(k), sfxGain(k)); }   // 卡上 deathSe：擊敗那一聲（12-14 骨蕨懸刺者；overkill 期間重複叫到只響一次）
  stopAirDrift(false);   // 死亡就停在當下那一格（ver -2499）
  /* 倒地片（ENEMY_DOWN，ver -2858）：播一次、停在最後一格（opts.hold），不淨化、不回待機；換下一隻怪時 stopIdleLoop 收掉。
     冪等：overkill 期間重複叫到不重播。片子還沒載好（回 0）就退回原本的死法。 */
  if(clipFor('down', en)){ if(downFor===state.currentEnemyKey) return clipFor('down', en).hang!=null ? Math.max(0, Math.round(downEndAt-performance.now())) : undefined;   // 有 hang 的：重複叫到也要等演完，不提早閉棺（12-30）
    /* 依方向挑哪一支（ver -3167，Ray：「打完怪往左走就播左 反之播右 往上就播飛」）：`exits:{L,R}` 依 state.enemyExitDir（town 開打前算好）；沒有那一支就用本體（往上飛）。
       `pre`＝先播的那一段（「從 IDLE 微一踉嗆回到 IDLE」），播完才接撤離。片子還沒載好就跳過那一段。 */
    const base=clipFor('down', en), dc=(base.exits && base.exits[state.enemyExitDir]) || base, pp=dc.pre || base.pre, SR=(state.suckHold && suckCfg && suckCfg.rClip && clipKind!=='retract') ? { dir:suckCfg.r, hit:0, ...suckCfg.rClip } : null,   // 掐住時被打死（12-30 單翼米夏）：先播退回片再接擊敗片
      pre=SR && clipCache[SR.dir] ? SR : pp && clipCache[pp.dir] ? pp : null; if(SR){ suckOn=false; suckPushFn=null; suckClear(); state.suckHold=false; clearTimeout(clipT); clipT=0; clipKind=null; dropActQ(); }   // 撤離自己寫了 pre 就用它的（ver -3172：左右走從踉蹌第 52 格接，只播到那一格）
    const dur=c=>{ const L=c && clipCache[c.dir]; if(!(L && L.fr)) return 0; const fps=(L.j && L.j.fps)||24, fo=c.flyOut, T=L.fr.length*1000/fps;
      if(!fo) return T; const fly=(fo.charge||0)+(fo.ms||700); return fo.from!=null ? Math.max(T, fo.from*1000/fps+fly) : T+fly; };
    /* `loopDir`（12-30 單翼米夏跪地「48以後loop」）：播完接這一支一直循環到閉棺（stopIdleLoop／freezeOrStopIdle 清掉 clipT 就停） */
    const again=()=>playActionClip('down', again, { hold:true, clip:{ dir:dc.loopDir } });
    const runExit=()=>playActionClip('down', (dc.flyOut && dc.flyOut.from==null) ? el=>flyOutUp(el, dc.flyOut) : dc.loopDir ? again : null, { hold:true, clip:dc });
    /* 清盤先放手播退回片、同一下又打死（12-30 單翼米夏）：退回片播完才接擊敗片 */
    const rLeft=(state.suckHold && suckCfg && suckCfg.rClip && clipT && clipKind==='retract') ? Math.max(0, clipEndAt-performance.now()-20) : 0;
    if(rLeft>0){ downFor=state.currentEnemyKey; const key=downFor; suckTimers.push(setTimeout(()=>{ state.suckHold=false; if(state.currentEnemyKey===key){ runExit(); downFor=key; } }, rLeft));
      const ms=Math.round(rLeft+dur(dc)+(base.hang||0)); downEndAt=performance.now()+ms; return ms; }
    const ok = pre ? playActionClip('down', ()=>runExit(), { hold:true, clip:pre }) : runExit();
    if(ok){ downFor=state.currentEnemyKey;
      /* `flyOut`（撤離，ver -3157）：片子播完接著整張往上飛出畫面上緣 ⇒ 回傳總毫秒，combat 等它演完才閉棺 */
      /* `closeAfter`（ver -3173，Ray：「R播1秒後開始閉棺」）：撤離片開播多久就開始閉棺（不等它播完；閉棺時片子照樣在門縫裡演） */
      const ca=dc.closeAfter!=null ? dc.closeAfter : base.closeAfter, dd=dur(dc);
      const ms=Math.round((pre ? dur(pre) : 0) + (ca!=null ? Math.min(dd, ca) : dd)); if(base.hang!=null){ downEndAt=performance.now()+ms+base.hang; return ms+base.hang; }   // hang＝片子播完再等幾毫秒才閉棺（12-15 樹寄生龍：掉出畫面後龍吼還在往下遠去）
      return (pre || dc.flyOut || dc!==base) ? ms : undefined; } }
  /* `deathFx:'skyfall'`（ver -2456，樹寄生石龍；Ray：「龍被擊敗是斜下墜出畫面外」）：不淨化，
     整條龍（照舊播待機動檔，沒動檔就用靜態圖）往右下斜墜平移、加速掉出畫面。冪等（掛 _falling）。 */
  if(en && en.deathFx==='skyfall'){
    const el = idleEl || $('enemyImg'); if(!el || el._falling) return;
    el._falling = true; el.style.visibility=''; el.style.opacity='1'; el.style.clipPath='';
    if(sky && sky.lunge){ clearInterval(sky.lunge._sync); sky.lunge.remove(); sky.lunge=null; sky.vanishEl=null; }
    const top=$('top'), W=top.clientWidth, H=top.clientHeight;
    /* ⚠ 不能用 CSS transition：受擊的 `#enemyImg.hit + .en-idle{animation:…}` 那幾條動畫會蓋過 transform，
       動畫一結束就直接跳到終點（ver -2457 實測：一格就到底，沒有墜落的過程）⇒ 先關掉 CSS 動畫、改用 el.animate 跑完停在最後一格 */
    el.style.animation='none'; el.style.transition='none'; el.style.transformOrigin='50% 50%';
    /* -2458 Ray：「跟閉棺要同時發生，誰讓你轉暗了」：只斜下平移（不轉、不暗），與閉棺同時開始。
       -2459 Ray：「龍緩緩落下，不要像掉下去」：慢慢往右下沉（緩起緩停、不加速），閉棺蓋上時牠還在往下飄 */
    el._fallAnim = el.animate([{ transform:'none' }, { transform:`translate(${W*0.4}px, ${H*0.95}px)` }],
      { duration:2400, easing:'cubic-bezier(.45,.05,.55,.95)', fill:'forwards' });   // 900＝story.js 的 KERB_T.open（兩扇合上；story.js 有別人未提交的改動，先不去動它加 export）
    return;
  }
  /* `deathFx:'dive'`（ver -3066，Ray：「擊敗不要跑淨化，要讓它發動最後一次不扣血的劇情攻擊，由上往下然後消失在畫面，閉棺」）：
     用 A 的同一張俯視圖（ENEMY_ATK 的 sweepImg，鐵律 7）由上往下劃過、劃完就沒了；不扣血、不震。
     回傳毫秒數 ⇒ combat 等它劃完才 win()（閉棺）。冪等（overkill 期間重複叫到不重播）。 */
  if(en && en.deathFx==='dive'){
    if(diveFor===state.currentEnemyKey) return 0;
    const c=ENEMY_ATK[imgStem(en)], src=c && c.sweepImg;
    /* ver -3105（Ray：「羽蛇戰完出攻擊動作也要有音效 畫面要劇烈震動」）：劃出那一刻吼（卡上 assaultSe，同主動攻擊那支），
       衝過鏡頭那一刻重震（screenShake 'heavy'＋手機長震，combat 唯一那一支）。 */
    if(src){ diveFor=state.currentEnemyKey;
      [].concat(en.assaultSe || 'se_enemy_dragonroar').forEach(k=>playEntranceSe(k));
      setTimeout(()=>{ if(api.screenShake) api.screenShake('heavy'); }, TOP_SWEEP_MS*0.45);
      return airTopSweep(en, src, { ang:90, final:true }) || 0; }
  }
  freezeOrStopIdle();   // 死亡演出：有底圖演在底圖上（ver -2075）；沒底圖演在凍住的待機層上（ver -3129）
  if(en && en.deathFx==='quake'){
    const eImg = $('enemyImg');
    if(!eImg || eImg.classList.contains('enemy-quake')) return;
    eImg.classList.add('enemy-quake');
    try{ story.playSe('se_brickcrush'); }catch(_){}
    return;
  }
  if(!isPurify()) return;
  const eImg = $('enemyImg');
  if(eImg) eImg.classList.add('enemy-purge');
  spawnPurgeStars();
}

// UI 顯示名：一律隱藏「_」之後的內容（如 '地下聖徒_A' → '地下聖徒'）。
export function displayEnemyName(name){ return String(name==null?'':name).split('_')[0]; }

/* ---------- 換上指定敵人（開場、亂入、日後連戰共用）----------
 *  把該怪的數值寫入 state：
 *    3.2（combat-owned）敵血基準 → state.initEnemyHp() 具名 setter
 *    3.3（大絕大寫參數）        → 直接寫 state.*（CLAUDE.md 3.3 授權）
 *    3.7（enemy-owned）         → currentEnemyKey / curEnemyHitFx 直接寫 */
/* ⚠⚠⚠ `opts.noArt` ＝**只填資料，不載立繪**（ver -1321，Ray：「不進挑戰就不要
   跑那張圖」）。唯一的用途是開機那一次（`applyConfigToDOM`）——`bootIdle` 要的是
   盤面與血條，不是敵人立繪。
   ⚠⚠ 為什麼這件事會咬人：`#enemyImg` 住在 `#app`，而 `#app` **只靠別的層蓋著**
     才看不到（`#storyStage.on` 時 `visibility:hidden`）。任何「上一層收掉了、
     下一層還沒蓋滿」的空窗就會露出它 —— 實測讀取頁是**淡入**的，
     有 ~96ms 完全透明 ＋ 約 240ms 半透明。Ray 看到的「挑戰畫面的地下聖徒在
     讀取間隙一閃而過」就是這個。
   ⚠ 真的要打的時候照舊會載：`combat.startGame` 一定會再 `setEnemy()` 一次。 */
/* ══⚠⚠⚠ 敵人立繪的「身體遮罩」——破防瞄準點要落在**敵人身上**，不是背景
   （ver -1332，Ray：「準心要集中在敵人身上而不是背景」）════════════════════════
   作法：把 `#enemyImg` 縮到 40×40 畫進離屏畫布，讀 alpha —— **alpha 夠高的那些格
   就是敵人**（那批立繪是去背的）。挑一格、在格內隨機一點，再照 `object-fit` 換算成
   畫面上的百分比。

   ⚠⚠ **沒有 alpha 的圖（.jpg 那種整張都是畫的）回 null**：那種圖「哪裡是敵人」
     根本問不出來，硬挑會把點撒得到處都是。呼叫端自己退回中央帶（見 weapon）。
   ⚠ 遮罩**逐圖快取**（鑰匙＝`currentSrc`）：一場戰鬥會開好幾次窗，每次重畫一次
     canvas 是白花的；換敵人時 src 一變就自動失效。
   ⚠ canvas 被跨網域污染就放棄（同 `tone.js` 的作法）—— 不要讓它把整個窗口弄掛。
   ⚠ 換算要照 `object-fit`／`object-position` 走（現行是 `cover` ＋ `center top`）：
     圖是被裁切過的，直接拿 0~1 當螢幕比例會整個偏掉。 */
const BODY_N = 40;                 // 取樣格數（40×40）
let bodySrc = '', bodyCells = null;

function buildBodyMask(){
  const img = $('enemyImg');
  const src = (img && (img.currentSrc || img.src)) || '';
  if(!img || !src) return null;
  if(src === bodySrc) return bodyCells;          // 快取命中（含「這張沒 alpha」的 null）
  if(!img.complete || !img.naturalWidth) return null;   // 還沒載完 → 這一次先不用
  bodySrc = src; bodyCells = null;
  try{
    const c = document.createElement('canvas'); c.width = c.height = BODY_N;
    const g = c.getContext('2d', { willReadFrequently:true });
    g.drawImage(img, 0, 0, BODY_N, BODY_N);
    const d = g.getImageData(0, 0, BODY_N, BODY_N).data;
    const at = (x,y)=>{ const i=(y*BODY_N+x)*4; return [d[i],d[i+1],d[i+2],d[i+3]]; };
    const cells = []; let transparent = 0;
    for(let y=0; y<BODY_N; y++) for(let x=0; x<BODY_N; x++){
      const a = at(x,y)[3];
      if(a < 250) transparent++;
      if(a >= 200) cells.push([x, y]);
    }
    if(transparent > BODY_N*BODY_N*0.06 && cells.length > 20){
      bodyCells = cells;                    // 去背圖：alpha 就是答案（94 張裡有 75 張）
    }else{
      /* ══ 沒去背的那 19 張（jpg／船／蜈蚣那一族）══ alpha 問不出東西，改問**顏色**：
         取最外一圈當「背景色」，離它夠遠的格子就是主體。
         ⚠ 用「離背景多遠」不是「夠不夠亮」：亮度法只對「白怪配暗背景」成立，
           反過來（暗怪配亮背景）會把整片背景挑出來。 */
      let br=0,bg2=0,bb=0,n=0;
      for(let x=0;x<BODY_N;x++) for(const y of [0,1,BODY_N-2,BODY_N-1]){
        const p=at(x,y); br+=p[0]; bg2+=p[1]; bb+=p[2]; n++;
      }
      for(let y=2;y<BODY_N-2;y++) for(const x of [0,1,BODY_N-2,BODY_N-1]){
        const p=at(x,y); br+=p[0]; bg2+=p[1]; bb+=p[2]; n++;
      }
      br/=n; bg2/=n; bb/=n;
      /* ⚠⚠ 不是「超過門檻就算」，而是**取差距最大的那一撮**（前 25%）：
         像 `Saint_UG_CI.jpg` 那種「整幅畫」（地牢背景＋白色聖徒都在同一張 jpg 裡），
         連牆壁都比邊框亮一點 —— 只看門檻會把牆also挑進來，點就撒得到處都是。
         排序取頭段會集中在**真的最突出的那一塊**（那張圖就是聖徒本體）。 */
      const scored=[];
      for(let y=0;y<BODY_N;y++) for(let x=0;x<BODY_N;x++){
        const p=at(x,y);
        const dist=Math.hypot(p[0]-br,p[1]-bg2,p[2]-bb);
        if(dist > 60) scored.push([x,y,dist]);
      }
      scored.sort((a,b)=>b[2]-a[2]);
      const keep=Math.max(24, Math.round(scored.length*0.25));
      const far=scored.slice(0, keep).map(v=>[v[0],v[1]]);
      /* 太少（幾乎沒有主體）或**太多**都不可信 —— 後者的實例是蜈蚣與海盜船那一族：
         背景是**有雲的天空**，雲跟邊框差很遠，於是整片天都被判成主體（實測佔 59~63%）。
         上限收在 45%：聖徒 21%／槍之魔女 15％／貝琳達 34% 都留得住，
         那兩張天空的被擋掉 → 回去用隨機矩形（那種圖本來就是怪佔滿整幅，
         隨機撒也多半在怪身上）。 */
      /* ⚠⚠ 這個判斷要看**沒被削過的** `scored.length`（主體佔多大），不是 `far.length`
         —— `far` 已經是前 25%，拿它去比永遠都會過，天空那兩張就漏回來了。 */
      const tot=BODY_N*BODY_N;
      bodyCells = (scored.length > tot*0.04 && scored.length < tot*0.45) ? far : null;
    }
  }catch(_){ bodyCells = null; }
  return bodyCells;
}

/* 回一個落在敵人身上的點：`{l,t}` ＝ `#top` 的百分比；問不出來就回 null。 */
export function randomBodyPoint(){
  if(groupCard) return groupBodyPoint();   // 群體敵人：只挑還站著的人（ver -2048）
  { const p=aimSpot(), top=$('top'); if(p) return { l:p.x/top.clientWidth*100, t:p.y/top.clientHeight*100 }; }   // 只准打某個部位的怪
  const cells = buildBodyMask();
  const img = $('enemyImg');
  if(!cells || !cells.length || !img) return null;
  const W = img.clientWidth, H = img.clientHeight;
  const iw = img.naturalWidth, ih = img.naturalHeight;
  if(!W || !H || !iw || !ih) return null;
  const cs = getComputedStyle(img);
  const mode = cs.objectFit || 'cover';
  const scale = (mode === 'contain') ? Math.min(W/iw, H/ih)
              : (mode === 'none')    ? 1
              :                        Math.max(W/iw, H/ih);       // cover（預設）
  const dw = iw*scale, dh = ih*scale;
  /* object-position：computed 多半已經是百分比（"50% 0%"）；認不得就用 CSS 的預設
     `center top`（＝50% 0%）。 */
  const pos = (cs.objectPosition || '50% 0%').split(/\s+/);
  const pct = (v, d)=>{ const m = /^(-?[\d.]+)%$/.exec(v||''); return m ? +m[1]/100 : d; };
  const px = pct(pos[0], 0.5), py = pct(pos[1], 0);
  const offX = (W - dw)*px, offY = (H - dh)*py;
  const [cx, cy] = cells[(Math.random()*cells.length)|0];
  const u = (cx + Math.random())/BODY_N, v = (cy + Math.random())/BODY_N;
  const sx = offX + u*dw, sy = offY + v*dh;
  if(sx < 0 || sy < 0 || sx > W || sy > H) return null;   // 被裁掉的那一塊 → 這次不算
  return { l: sx/W*100, t: sy/H*100 };
}

let enemySeq=0, enterSeDone=-1;   // 每換一隻怪 +1；出場音放過的是哪一隻（ver -3002）
export function setEnemy(key, opts){ gasKill();
  state.farPhase=false; state.farBeaming=false; { const c=$('energyClasp'); if(c) c.classList.remove('far-lock'); }   // 遠影 D 是逐隻的狀態（12-03）：換怪就收
  enemySeq++;
  const en = GAME_CONFIG.enemies[key];
  if(!en) return;
  bwClingClear(); bwArm(en);   // 樹皮巢蜂的小蜂不跨怪；這一隻是巢蜂就開主蜂振翅循環（12-13）
  state.adSwap = !!en.adSwap && Math.random()<0.5;   // 12-06 Ray「守墓者聖印失效狀態有兩種模式 A跟D會互換」「以上兩個開場決定」：開場擲一次（M 翻面在 combat）
  if(!en.group) dropCardClips(curCard(), en);   // 換卡放掉上一張卡的動檔（12-04 效能副理）
  if(en.formPurge) purgeOtherForms(en);          // 守墓者三態：一態上場，前面所有態的動檔全放（12-08）
  clearFeathers(true);                          // 羽蛇的封窗羽毛不帶到下一隻（ver -2792）
  { const E=GAME_CONFIG.enemies[key]; if(E && E.atkClip && (E.atkClip.fx||[]).some(f=>f.type==='seedHit')) seed.warm(); if(E && E.seedDM) flower.warm(); }   // 寄生種子的圖先載
  suckArm(en); if(en.suck && en.suck.r) loadClip(en.suck.r);   // 吸血（12-12 吸根蚊）：上一隻的吸血全收、這一隻有就開 I 的嗡嗡聲、R 先載
  diveFor=null;                                 // 擊敗演出 deathFx:'dive' 的冪等鎖：每開一場／換一隻就放（ver -3066；同一隻怪重打要再演）
  if(en && en.featherBlock) loadFeathers(en);
  { const mc=ENEMY_MISS[imgStem(en)]; if(mc && (mc.fx||[]).some(f=>f.type==='bloodHand')) loadHands(); }   // 血手印圖（12-07）    // 羽毛圖在這一場開打時就抓（16 張小圖）
  portraitOverride=null;                        // 換了一隻（或重開一場）→ NI 鎖住的立繪放掉（ver -1965）
  loadSingleFall(en);                           // 單人的倒地動畫（ver -2065）：有寫 `fall` 就先抓
  stopSakura();                                 // 換了一隻怪 → 上一隻的櫻花與 Sturm 一起收（ver -899）
  stopHolyBurst();                              // 同上：放光也是全螢幕的層＋一支還在響的音（ver -1351）
  setSkyBattle(skyKeyOf(en));                         // 空戰的視差背景（ver -2444）：沒有 `sky` 的怪＝收掉上一隻的
  startDamageSmoke(en.damageSmoke);             // 受損冒黑煙（ver -2490）：沒寫的怪＝收掉上一隻的
  startWisps(en.wisps);                         // 細煙帶（ver -2976，裂肉獸管頂的白煙）：沒寫的怪＝收掉上一隻的
  clearSpawn(); preloadSpawn(en);               // 點錯生怪（ver -2980）：換怪收掉上一隻生出來的；有 missSpawn 的先把分離怪的出場／待機抓好
  startShipAir(en);                             // 空戰船的船底雲浪＋前景雲霧（ver -2865）：不是空戰船＝收掉上一隻的
  startFlock(en);                               // 空戰編隊（ver -2516）：沒寫 flock 的怪＝收掉上一隻的
  setEmpowered(0);                              // 換怪：上一隻的蓄力光與提示收掉（ver -2525）
  startAirDrift(en);                            // 戶外空戰生物型的接舷漂移（ver -2499）：不是的怪＝收掉上一隻的
  rollSmokeDir();                               // 船戰的煙往哪一邊飄：這一場擲一次（ver -1653）
  state.currentEnemyKey = key;                 // 3.7：記住目前怪 key，供 boardGridFor 查每盤格數
  state.enemyHitsTaken = 0;                     // 換了一隻怪 → 「這一隻」的受擊數歸零（九階「方舟」，ver -708）
  /* 這一局的出場帳（ver -921，Ray：「好感度給出場數最多的那一位全拿」）——
     記在**現在出場的那一位**頭上。⚠ 掛在這裡是因為 `setEnemy` 就是「一場」的
     唯一邊界（§0.5）：連戰換第二隻也走這一支，那確實是新的一場。 */
  addPartnerFight(state.pickedPartner);
  /* ══⚠⚠⚠ **stage 加成：唯一的計算點就在這裡**（ver -1584b，Ray：「stage 加成從
     stage8 開始算，每升一個 stage ×1.025」）══ 卡上存的永遠是**基準值**（＝S8 的值），
     加成在載入這一刻才乘上去 —— 烘進卡裡的話就再也分不出「這是基準還是加過的」
     （鐵律 7；同「卡上寫絕對值就存絕對值」那一條的理由）。
     ⚠ `stageScale` ＝這一隻吃多少（1＝標準、0＝完全不吃，給手動設製的那幾張）。
     ⚠ **每次換敵都算**（連戰換第二隻也走這一支），不要快取成模組常數。 */
  const SC = (GAME_CONFIG.tuning||{}).stageCurve || {};
  const _steps = Math.max(0, prog.getStage() - (SC.from||8));
  const _sScale = (en.stageScale != null) ? en.stageScale : 1;
  const stageMul = 1 + (Math.pow(SC.k || 1, _steps) - 1) * _sScale;
  /* ══⚠⚠ Boss 加成：HP 與攻擊 ×`rating.bossMul.stat`（ver -1878，Ray：「Boss=1 則
     全能力+20%」）—— 與 stage 加成同一個計算點（鐵律 7），卡上照舊存基準值。 */
  const _bm = (GAME_CONFIG.rating||{}).bossMul || {};
  const bossStat = (en.boss && _bm.stat > 0) ? _bm.stat : 1;
  const vsHp = +(((GAME_CONFIG.battles||{})[state.scriptBattleId]||{}).hpMul) || 1;   // 戰鬥卡 hpMul（12-22 新 BR 測試：敵血倍率）
  initEnemyHp(Math.round((en.hp||0) * stageMul * bossStat * vsHp));   // 3.2：敵血基準（載入時 setter）
  state.ASSAULT_DAMAGE = Math.round((en.attack||0) * stageMul * bossStat);   // 3.3：大絕單擊傷害
  /* 蓄力秒數。⚠ 卡上可以給**區間**（`[3,5]`，ver -423 的巨型蜈蚣）——
     那時候每次排程各自擲一次（見 `defense.scheduleAssault`），所以這裡存的是整個欄位。 */
  state.CHARGE_SECONDS = (en.atkInterval!=null) ? en.atkInterval : GAME_CONFIG.tuning.chargeSeconds;
  /* 這一隻的「打起來的手感」欄位（ver -423 的敵人卡）。⚠ 一律**每次換敵都寫**，
     沒寫要寫回預設 —— setEnemy 是連戰換敵也會走的（同下面那組絕對值的理由）。 */
  /* ══⚠⚠ **主武器（普攻）的增減傷改叫 `Ganymede`**（ver -949，Ray：「把原本的 resist
     換成 ganymede，把他拿去跟副武的系統放一起」）══ 它與三把副武器的 `weaponMod`
     是**同一排**：正＝增傷、負＝抗性減傷，一律加法。
     ⚠ 取代舊的 `resist{basic}`／`weak{basic}`：那一套的鑰匙是「傷害來源」，
       而玩家看得到的其實是「哪一把槍打得動牠」——同一件事用兩套表達（鐵律 7）。
     ⚠ 舊的 `weak{counter:1}`（不分槍、反擊一律加倍）已折進那三張卡的 weaponMod
       三把各 +1（-949 遷移），行為等值。 */
  state.enemyGanymede  = (en.Ganymede != null) ? en.Ganymede : 0;
  /* ══ 劈落（ver -1957，Ray：「普攻無效，射出的子彈會被銀色刀光擋下，該特效定義為『劈落』」）══
     卡上 `parryBasic:1` ＝普攻（`basic`）整發不計傷害，命中點改演刀光＋浮字 GUARD。
     ⚠ 與 `Ganymede:-1` 不是同一件事：抗性那一條至少留 1 點（`applyEnemyMods`），
       而且畫面上照樣噴槍火 —— 讀起來是「打不痛」不是「被擋下」。
     ⚠ 只擋普攻：反擊／雙槍破防／聖徒化追打照常（那些才是打得動牠的路）。 */
  state.enemyParry     = (en.parryBasic===true) ? 1 : (+en.parryBasic || 0);   // 機率（ver -2043：1＝每發都擋、0.5＝一半）
  /* 六角護罩（ver -2120，碼頭戰愛里歐）：卡上 `hexShield:true` ＝只吃清盤傷害（combat 的 shieldUp）。 */
  state.enemyHexShield = !!en.hexShield; state.shieldDown=false; state.shieldBank=0;
  state.enemyCounterImmune = !!en.counterImmune;   // 反擊完全免疫（ver -2131）：護罩期間反擊不記帳（combat.enemyDamage）
  state.enemyShieldClearPct = +en.shieldClearPct || 1;   // 清盤時把那一盤擋下的傷害打這個比例進去（ver -2122：沒寫＝全額）
  /* 卡上 `healOnFault:0.1` ＝玩家點錯／受擊／逾時，敵回最大 HP 的這一成（ver -1858，羅賽爾「慈愛殘像」）。 */
  state.enemyHealOnFault = +en.healOnFault || 0;
  /* 防禦型的 BR 增傷（ver -1584，Ray：「防禦型 BR 統一增傷 50%」）——
     卡上的 `brBonus` 由 `enemies_baseline.py` 依類型寫進去；沒寫＝0。 */
  state.enemyBrBonus   = (en.brBonus != null) ? en.brBonus : 0;
  /* 副武器調整（ver -796，Ray：一欄搞定）：`weaponMod:{ 類別:[傷害, 迴避] }` ——
     [0]傷害＝反擊增傷率（正）/抗性減傷率（負），加法；[1]迴避＝額外 miss 率(0~1)，加法。 */
  state.enemyWeaponMod = en.weaponMod || null;
  /* 疊圈（ver -1582，Ray：「改成疊圈，1 開 0 關，C 以下預設不疊圈」）——
   ⚠ **沒寫＝可疊**（＝ -1582 之前的行為）：漏寫不會改變既有那幾張卡的手感。 */
  state.enemyNoStack   = (en.stack != null) && !en.stack;
  /* 卡上 maxRings（同時最多幾顆圈）／enrage（血量掉到 hp% 以下縮圈時間 ×chargeMul）（ver -2459，樹寄生石龍；
     Ray：「半血以後縮圈速度加倍，畫面最多一次兩個圈」）。enrage 由 defense 在排程那一刻判、只套一次（enrageOn）。 */
  state.enemyMaxRings  = en.maxRings || 0;
  state.enemyEnrage    = en.enrage || null;
  state.enrageOn       = false;
  /* ⚠ ver -947 移除 `counterBuff` / `counterStun` / `dualBonus`（Ray 定案）：
     · 反擊後的普攻增益改成**全域一套**（3 秒 ×2，`tuning.atkBuffSeconds`）——
       逐卡再寫一份就是同一個量兩個計算點（鐵律 7），而且卡上的 `mult` 從來沒被讀過。
     · **反擊硬直（`counterStun`）整個拿掉**（Ray：「完美反擊後那隻 3 秒不出手，
       邏輯本身就不對，空戰要靠反擊打傷害，他不出手怎麼反擊？」）—— 獎勵不該
       把玩家的輸出來源關掉。
     · `dualBonus` 由卡上的欄位改成**船戰的規則**（見 combat.applyEnemyMods）。 */
  /* 反擊硬直（ver -495，Ray：「被反擊時延時歸零；預設為 1，0 的話就算被反擊
     延時計時也不會歸零」）。卡上沒寫＝1（會硬直）。判定在 defense 的反擊分支。 */
  state.enemyCounterStagger = (en.counterStagger!=null) ? en.counterStagger : 1;
  /* 普攻減延時（ver -2834，Ray：「1 是全清，0.8 是清當前延時條的 80%，預設都先用 0.8」）：
     卡上 tapDelayClear 優先，沒寫＝ tuning.tapDelayClear（預設只住在那裡，鐵律 7）。 */
  /* ver -3041（壓制力）：只留**怪卡自己的**比例（Ray：「那些本來就是比較強的敵人」），乘在主槍壓制力上；沒寫＝1。全域預設已拿掉。 */
  state.enemyTapDelayClear = (en.tapDelayClear!=null) ? +en.tapDelayClear : 1;
  /* ══ 主動攻擊三分（ver -801，Ray 定案）══
     · `assaultEvery:[min,max]`（秒）＝**頻率**（多久發一次；全卡必填）。
     · `assault:{ count, gap }`＝**一般主動攻擊**的形狀：一波幾顆、每顆間隔秒
       （取代舊的 Boss `ult:{shots,gapMs}`；沒寫＝1 顆）。
     · `ult:{ hp, count, gap, cd }`＝**血量門檻的特殊波**（hp% 以下改走它；沒有就 `{}`）。
     三者分開：頻率／一般形狀／門檻波。 */
  const asl = en.assault || {};
  const u   = en.ult || {};
  state.ASSAULT_SHOTS  = (asl.count!=null) ? asl.count : 1;
  state.ASSAULT_GAP_MS = (asl.gap!=null)   ? asl.gap*1000 : 0;
  const ue = Array.isArray(en.assaultEvery) ? en.assaultEvery : [4,8];   // 沒填＝退回 4~8 秒
  state.ASSAULT_MIN    = ue[0]*1000;
  state.ASSAULT_MAX    = ue[1]*1000;
  /* ══⚠⚠⚠ **大絕（`ult`）：每張卡都有，`on` 是總開關**（ver -939，Ray：「每張敵人卡
     都要有 ult 選項，先設 01 開關，為 1 再設定發動條件血量低於 %、幾個圈、
     每個圈 atk 多少、每個圈隔多久、cd 多久」）══
       `ult:{ on:0 }`                                        ＝這隻沒有大絕
       `ult:{ on:1, hp:40, count:4, atk:20, gap:0.4, cd:4 }`  ＝血 ≤40% 起，一波 4 顆、
         每顆隔 0.4 秒依次出現、**每顆打 20**、整波之間 CD 4 秒。
     ⚠⚠ **判斷看 `on` 不看「有沒有寫 hp」**（-939 之前是後者）：欄位現在每張卡都在，
       用「有沒有寫」判等於沒有開關 —— 填了數值忘了開、或關掉卻沒清欄位，兩種都會
       變成「看起來關著其實開著」（鐵律 9：狀態要有一個明確的擁有者，這裡就是 `on`）。
     ⚠ `cd` 沒寫＝照常規頻率（`assaultEvery`）。`act` 是具名波的舊路（ULT_ACTS），保留。
     ⚠ `atk` 由 defense 的 `ringDamage()` 讀（一個計算點）——這裡只搬過去。 */
  state.enemyUltAct = (u.on==1) ? {
    hp:    u.hp||0,
    act:   u.act||null,                          // 具名波（相容舊 ring4）；沒寫走 count/gap
    count: (u.count!=null) ? u.count : 4,
    atk:   (u.atk!=null)   ? u.atk   : 0,        // 0＝沒指定，退回這隻的一般攻擊力
    gapMs: (u.gap!=null)   ? u.gap*1000 : 0,
    cdMs:  (u.cd!=null)    ? u.cd*1000  : null,
  } : null;
  /* ══⚠⚠ 開場第一發**主動攻擊**的延遲（ver -795 立；**-931 由 `openUlt` 改名**）══
     Ray：「openUlt 全部改名為 openAssault」「**ult 歸 ult 不要混用**」
          「**assault 是普攻，ult 是特殊情形觸發的大絕**」
     —— 這一格排的是**一般主動攻擊**（`assault` 那一族）的第一發，不是門檻波，
     所以舊名 `openUlt` 從一開始就掛錯家族。卡上寫 `openAssault:[1,2]`（**秒**），
     沒寫＝預設 1~2 秒隨機；以前是全域寫死 0~3 秒（defense 的 ULT_OPEN_MS）。
     ⚠ ver -932 起**引擎內部也一起正名**（Ray：「全改吧，不然我手動改的時候常常疑惑」）：
       `ULT_*` → `ASSAULT_*`、`scheduleUlt` → `scheduleAssault`、`ultEvery` → `assaultEvery`…
       整條路上現在只剩**血量門檻的特殊波**還叫 ult（`enemyUltAct`／`ULT_ACTS`／
       卡上的 `ult:{hp,…}`）—— 那才是真的大絕。 */
  const oue = Array.isArray(en.openAssault) ? en.openAssault : null;
  state.ASSAULT_OPEN_MIN = oue ? oue[0]*1000 : 1000;
  state.ASSAULT_OPEN_MAX = oue ? oue[1]*1000 : 2000;
  const dp = en.delayPenalty || {};              // 3.3：延時懲罰縮放（Boss=0.5 / -1）
  state.DELAY_PENALTY_SCALE = dp.dmgScale!=null ? dp.dmgScale : 1;
  state.DELAY_TIME_DELTA    = dp.timeDelta!=null ? dp.timeDelta : 0;
  const wp = en.wrongPenalty || {};              // 3.3：按錯懲罰（只剩絕對值 `damage`，ver -947）
  /* 絕對值版（ver -375，敵人標準卡的寫法）：卡上有寫就蓋過上面那組縮放。
     ⚠ 沒寫要寫回 null，不能留上一隻怪的值 —— setEnemy 是連戰換敵也會走的。 */
  state.DELAY_SECONDS = dp.seconds!=null ? dp.seconds : null;
  state.DELAY_DAMAGE  = dp.damage !=null ? dp.damage  : null;
  state.WRONG_DAMAGE  = wp.damage !=null ? wp.damage  : null;
  /* 受擊音效（ver -1881，Ray：「受擊特效後面加一欄受擊音效」）：卡上 `hitSe` ＝**這一隻的受擊音一律用它**
     （四種受擊共用），留白＝照舊跟著 hitFx 的 type 走（config.HITFX，ver -800）。 */
  state.curEnemyHitSe = en.hitSe || null;
  state.curEnemyHitFx = en.hitFx || null;        // 3.7：本怪受擊特效三件套（音效綁在 type 上，見 config.HITFX；卡上不再有 sound，ver -800）
  /* 受擊特效的冷卻（秒，ver -1667）：卡上的 `hitFxCd`（Excel「受擊特效／CD秒」）。
     ⚠ 沒寫要清成 0 —— 同 setEnemy 的其他欄位，連戰換敵不能留上一隻的。 */
  state.curEnemyHitFxCd = (+en.hitFxCd || 0);
  state.curEnemyEntranceSe = en.entrance || null;     // 登場音（ver -948 併成一格；-949 欄名定為 entrance）
  // 名稱與立繪；取景（config fit.pos → object-position；未設＝回 CSS 預設 center top）
  const nameEl = $('enemyName');
  /* ══⚠⚠ **這一場要顯示別的名字**（ver -1671，Ray 的古墓稿：「祭壇終戰，最終型態。
     **怪名從守墓者換成「伊甸古墓」**」）══ 戰鬥卡上的 `enemyName`。
     ⚠⚠ 寫在**戰鬥卡**不寫在敵人卡：那一場用的就是 `gk_crypt`（Ray 指定），
       而「牠其實是古墓本身」是**那一場的揭露**，不是那隻怪的屬性 ——
       改敵人卡會讓追擊時遇到的同一張卡也跟著改名（鐵律 7：一個量一個計算點，
       而這裡本來就是兩個量）。
     ⚠ 沒寫就照舊讀敵人卡，所以既有 95 張卡一個字都不必動。 */
  { const bc = state.scriptBattleId && GAME_CONFIG.battles && GAME_CONFIG.battles[state.scriptBattleId];
    const nm = (bc && bc.enemyName) || en.name;
    if(nameEl) nameEl.textContent = displayEnemyName(nm); }
  const eImg = $('enemyImg');
  if(eImg){
    applyEnemyFit(en.fit);   // 取景（ver -1883 抽出：戰鬥中的「敵立繪」編輯面板也用這一支預覽）
  }
  /* 戰鬥背景（ver -375）：敵人卡的 `bg`。去背立繪身後不能是一片黑。
     ⚠ 沒寫要清掉 —— 同 setEnemy 的其他欄位，連戰換敵不能留上一隻的。 */
  /* ⚠⚠ **城鎮插入戰用「你站的那一格」的背景**（ver -592（-893 前用詞），Ray：「打完敵人應該會
     留在原背景，不要自動切背景」）：`state.battleBg` 有值就蓋過卡上的 `bg` ——
     不然打完一場，上半的圖會從卡上那張跳回節點原本那張，讀起來是換了個地方。
     ⚠ 覆寫存的是**檔名**（城鎮那邊真的載到的那一個，含副檔名與時段）；
       卡上的 `bg` 是**基底名**，要自己補 `.webp`。兩種寫法差在這裡，別搞混。
     ⚠ 沒寫要清掉 —— 同 setEnemy 的其他欄位，連戰換敵不能留上一隻的。 */
  /* ⚠ URL 走 `story.bgUrl`（唯一那一支，ver -905）：同名覆蓋的圖要帶 `?v=` ——
     這裡自己拼字串的話，戰鬥上半會吃到舊快取，而城鎮那半是新的（同一張圖兩個樣）。
     ⚠ `bgUrl` 自己會補副檔名，所以覆寫（含副檔名）與卡上的基底名都丟給它就好。 */
  const topEl = $('top');
  if(topEl){
    /* 卡上 `bgBand`（ver -2576，登艦戰甲板四時段）：基底名＋現在的時段（dawn／day／dusk／night，深夜用 night）。 */
    /* 登艦戰（ver -2868，Ray：「登艦戰的背景天色要跟對艦戰的時候一樣」）：boardingRun 換卡前記下對艦戰那張天空的時段（boardBand），這一次換上的卡吃它、用完即丟。 */
    const bb=boardBand; boardBand=null;
    const nm = battleBgNameOf(en, bb);
    /* 群體敵人的去人背景（ver -2043）：**它就是這一場的戰鬥背景**，蓋過城鎮那一格的（battleBg）。
       ⚠ 直接寫路徑（四張都叫 plate.webp，走 bgUrl 的資料夾表會撞名）。 */
    const plate = en.group && en.group.plate;
    /* 會動的戰鬥背景不放底圖（ver -3135，Ray：「所有會動的都不放底圖」）：有影片就不掛靜態圖，影片第一格出來前是黑的。
       名字記在 data-bg（battleBgName／skyBandNow 讀它）。 */
    /* 11-28：「會動」＝影片**或程式層**（story.bgMoves）—— 程式雲的戰鬥背景以前照樣先貼靜態圖、畫布再淡入 ⇒ 天空跳一下。
       程式層要的地面圖由 startBattleBgFx 自己載（不上畫面）；開門前的預熱（preloadBattleCard）照舊暖它。 */
    const bgMoves = !plate && !!nm && story.bgMoves(nm);
    topEl.dataset.bg = plate ? '' : nm ? story.bgUrl(nm) : '';
    const hasSky = !plate && !!((GAME_CONFIG.tuning||{}).skyBattle||{})[skyKeyOf(en)];   // 空戰有自己的捲動底圖：#top 不再掛卡上那一張（12-16：那張也是整條長捲軸，等於白解碼 37 MB）；名字照舊記在 data-bg
    topEl.style.backgroundImage = plate ? ('url("'+plate+'")') : (nm && !bgMoves && !hasSky) ? ('url("'+story.bgUrl(nm)+'")') : '';
    setBattleBgVideo(plate ? '' : nm);   // 動態背景（ver -2729，Ray：「戰鬥時要用動態背景」）：有對應影片就疊在靜態圖上播，沒有照舊
    /* plate 與人層是**同一張原圖拆出來的**：背景要照卡上的 `fit.pos` 對位，人才會落回原位（ver -2066，米夏親衛隊 35%）。
       縮放／上下偏移照舊只套在人那一組（applyEnemyFit）。不是 plate 的背景維持 CSS 原本的對位。 */
    topEl.style.backgroundPosition = plate ? (((en.fit||{}).pos)||'50% 50%') : '';
    { const on=!plate && !skyKeyOf(en) && /^sky_/i.test(nm); setSkyPan(on ? nm : null, on ? story.bgUrl(nm) : ''); }
    /* 前景切塊（卡上 `fgCut`，ver -2756，Ray：「取原背景的一部份疊上去…照地上殘磚的紋路切」）：
       同一張背景切出來的透明圖、跟背景一樣 center/cover ⇒ 自動對齊，疊在敵人上面（紫黑之爪：磚堆擋住黑翼根部） */
    setRiseVines(en); playEntryFilm(en);   // 12-14 A.L.：升降梯平台戰——後方樹蔓分層往下捲（平台在上升）
    { let fg=$('enFgCut'); if(en.fgCut){ if(!fg){ fg=document.createElement('div'); fg.id='enFgCut'; const vg=$('topVignette'); if(vg) topEl.insertBefore(fg, vg); else topEl.appendChild(fg); }   // 插在暗角之前：跟後景一起被壓暗，色調才一樣
        fg.style.backgroundImage='url("'+en.fgCut+'")'; } else if(fg) fg.remove(); }
  }
  /* ⚠ `noArt`：開機那一次不載圖，而且**把 src 整個拔掉** —— 只是不載的話
     上一次留下的那張還掛在 `#enemyImg` 上，空窗一樣會露出來。 */
  if(opts && opts.noArt){ const ei=$('enemyImg'); if(ei) ei.removeAttribute('src'); }
  else{ applyFar(en);   // 平時站遠（ver -2473）：降臨那一段就已經在遠處
        loadEnemyPortrait(en);
        placeEnemyShadow(); }      // 同一張圖不會再 load，但框可能變了（fit／scale）⇒ 影子重擺（ver -1702）
  /* 換了一隻怪（ver -693）：讓搭檔的「每隻怪一次」那一類被動重新上膛。
     ⚠ 這裡是那件事的唯一時刻 —— 開場、連戰換敵、Boss 亂入全部經過 setEnemy。 */
  if(api.onEnemySet) api.onEnemySet();
}

/* ---------- 連戰序列（局＝同場多敵）----------
 *  lineupIndex 為序列游標（§3.7 enemy 擁有）。開場載 lineup[0]、換敵時游標 +1 載下一隻。
 *  Boss 亂入（inIntruderFight）為單敵新場,不走 lineup → hasNextInLineup 恆 false。 */
/* ⚠⚠⚠ **`key` ＝這一場的怪由呼叫端指定**（ver -1467）——劇情插入戰走這一條。
   以前這一支**只認挑戰那一串**，而 `startGame` 又無條件叫它 ⇒ 每一場劇情戰都先把
   `GAME_CONFIG.currentEnemy`（挑戰的第一隻＝**地下聖徒**）整隻載上去，
   七十行之後才換成卡上真正的那一隻。網路慢的時候玩家就看著地下聖徒
   （`#enemyImg` 在新圖解碼完成前不會重繪）。見 combat.startGame 那一段的說明。
   ⚠ `lineupIndex` 照舊一律歸零 —— 那是「新的一局」的游標，與載哪一隻無關。 */
export function startLineup(key){
  /* 挑戰的 lineup／currentEnemy 退路已撤（ver -3133）：沒指定＝劇情版教學，載教學那一隻（startGame 稍後也會再設一次）。 */
  const first = key || (GAME_CONFIG.tutorial && GAME_CONFIG.tutorial.enemyKey);
  if(first) setEnemy(first);
}
/* 連戰換下一隻（hasNextInLineup／advanceToNextEnemy）與 Boss 亂入（triggerIntruder）已撤（ver -3133，挑戰回收）。 */

/* ---------- 開場：把 GAME_CONFIG 的圖/名稱套到畫面上 ---------- */
export function applyConfigToDOM(){
  const pn = GAME_CONFIG.partners[GAME_CONFIG.storyPartner];
  /* ══⚠⚠⚠ **開機不要掛任何一隻怪**（ver -1587，Ray：「faceless 是開機就掛在 `#app`
     上的挑戰用怪，別再掛了，把它拿掉」）══════════════════════════════════════
     以前這裡是 `setEnemy(GAME_CONFIG.currentEnemy, {noArt:true})` —— -1321 已經把
     **立繪**擋掉了，但**名字、血條、盤面格數**照樣被擺成「挑戰第一戰」那一隻。
     ⇒ 任何一瞬間 `#app` 露出來（讀取頁淡入的那 300ms、換場、飛行收掉的空窗），
       玩家看到的就是那隻怪 —— Ray 為這件事回報過三次（-576／-1321／-1587）。
     ⚠ 拿掉不會壞：`boardGridFor` 查不到怪就退回 `GAME_CONFIG.boards`（背景盤面照擺），
       而真的要打的時候 `startGame` → `enemy.startLineup()` 本來就會載。
     ⚠ 這也是鐵律 13 的同一條：**開機那一刻擺上去的東西，就是首頁的成本**。 */
  { const nm=$('enemyName'); if(nm) nm.textContent=''; }
  /* ⚠⚠⚠ **開機不預先掛 cut-in 的 src**（ver -1356，讀取分工）：`#cutinImg` 是
     `index.html` 裡本來就在的元素，這裡一設 `src`，**開機就會抓那張 cut-in**
     （實測 `Luna_CI_saint.jpg` 95 KB，initiator `img`）—— 而它要到**戰鬥裡**
     聖徒化降臨那一刻才看得到。
     ⚠ 拿掉不會壞：`saint.playCutin` 每次都自己設 `src`（每一張 CI 不同），
       而**開打時** `combat.warmPartnerCutins()`（ver -837）已經把這一場搭檔會用到的
       cut-in 全部抓下來解碼好了 —— 那才是它該被載的時候。
     ⚠ 同 `#claw` 那一條（§CLAUDE 鐵律 13）：**開機就在 DOM 上的元素，
       任何在開機那一刻給它的 `src`／CSS 背景，都會變成首頁的流量。** */
  const emb = $('homeEmblem');
  if(emb && !emb.src) emb.src = asset('home_emblem');   // 主畫面徽記
}
