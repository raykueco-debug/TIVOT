/* ══ 攻擊演出中連點開槍減傷（2027-01-01，A.L.：「敵攻擊動畫中連點演出窗可以開槍減傷 數值先抓個大概 主線完成後做一次性調整」）══
   敵人的攻擊動畫（A／D／M）從出手到真的打到之間，點演出窗（#top）＝開一槍；每一槍讓**這一下**的傷害少一點。
   · 數字只在 `config.tuning.atkShoot`（⚠ 全部暫定）。槍只減傷，不扣敵人血、不算連擊、不給破防值、不動延時。
   · combat 在「扣血要等幾毫秒」的地方 `track()` 一筆，打到那一刻由它包著執行；真的扣血那一行問 `soften()`（唯一的計算點）。
   · 抓住型（卡上 `suck`：吸血、連砍）：抓住之後改算掙脫 —— 點滿 `hold` 下才鬆手，清盤不再鬆手；每點一下延時倒數重算（一直打就不會另外吃延時）。
   · 不收的時候：BR／聖徒化／夢魘化／共鬥／墓穴突襲／計時打靶／教學／演出暫停中、敵人已倒。 */
import { GAME_CONFIG } from '../config.js';
import { state } from '../state.js';
import { i18nT } from '../i18n/scriptTr.js';

let api={}, pend=[], mul=1, last=0, shown=false, grab=null;
const T=()=>(GAME_CONFIG.tuning||{}).atkShoot||{};
const SKIP='button,#redDots > *,#brAim > *,#barsBlock,#hud';   // 有自己點擊行為的東西：不當成開槍

export function init(a){ api=a||{};
  const top=document.getElementById('top'); if(top) top.addEventListener('pointerdown', onTap); }
/* 開一筆「還沒打到」的攻擊。回傳 { run, wait, drop }：打到時 run(fn)；wait(ms)＝預計幾毫秒後打到（逾時自動作廢，片子被打斷就不會留著）。 */
export function track(){ const p={ n:0, until:performance.now()+8000 }; pend.push(p);
  const drop=()=>{ const i=pend.indexOf(p); if(i>=0) pend.splice(i,1); };
  return { drop, wait:ms=>{ if(ms>0) p.until=performance.now()+ms+1500; else drop(); },
           run:fn=>{ drop(); withMul(mulOf(p.n), fn); } }; }
function mulOf(n){ const c=T(); return 1-Math.min(c.max||0, n*(c.per||0)); }
export function current(){ return mul; }
export function withMul(m, fn){ const m0=mul, s0=shown; mul=m; shown=false; try{ return fn(); } finally{ mul=m0; shown=s0; } }
/* 真的扣血那一行叫：乘上減傷（至少留 1），並跳一次字。 */
export function soften(dmg){ if(!(dmg>0) || mul>=1) return dmg;
  if(!shown){ shown=true; api.floatDmg(i18nT('減傷')+' '+Math.round((1-mul)*100)+'%', '50%', '58%', false); }
  return Math.max(1, Math.round(dmg*mul)); }
export function clear(){ pend=[]; grabEnd(); }
/* 抓住／鬆手（enemy 的 suckBegin／suckClear 叫） */
export function grabStart(hits){ grabEnd(); const el=document.createElement('div'); el.className='grab-count'; document.getElementById('fxTop').appendChild(el);
  grab={ left:hits||T().hold||16, el }; grabShow(); }
export function grabEnd(){ if(grab){ grab.el.remove(); grab=null; } }
function grabShow(){ grab.el.textContent=i18nT('連點掙脫')+' '+grab.left; }

function onTap(e){
  const now=performance.now(); pend=pend.filter(p=>p.until>now); const p=pend[0];
  if((!p && !grab) || now-last<(T().minMs||0)) return;
  if(state.over || state.cutinPlaying || !(state.enemyHp>0) || state.dualWield || state.saintMode || state.niMode || state.coopMode
     || state.cryptRush || state.timeAttack || state.tutorialActive) return;
  if(e.target.closest && e.target.closest(SKIP)) return;
  last=now; api.shoot(e.clientX, e.clientY);
  if(!grab){ p.n++; return; }
  api.resetIntervalDeadline();
  if(--grab.left>0) grabShow(); else { grabEnd(); api.grabBreak(e.clientX, e.clientY); }
}
