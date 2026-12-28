/* 戰鬥效能量測（效能副理 12-29，尼莫全系列）：在遊戲頁的 console 跑
     const B = await import('/tools/perf/battle_bench.js'); await B.run('nemo_saint', { dpr:3 });
   走管理人「對戰」那條路開場（門、讀取、離場都是真的），逐項記：
     · 進場：動檔／圖／影片／音效的請求數與位元組（Resource Timing，抓 decodedBodySize ⇒ 吃到快取也照算）
     · 記憶體：enemy.heldStats（動畫格點陣，上限估計）
     · 逐段（待機／每一支開播的片／BR）：fps、最長一幀、主執行緒每幀忙多久（rAF 起到這一幀的樣式／排版／繪製指令做完）
     · 離場後 heldStats 與 fxImg 剩多少
   ⚠ 分頁要在窗格前景（rAF 才是真的）；fps 是這台桌機的，手機不能照抄。`dpr` 只改遊戲讀到的倍率（決定動畫格縮多少），畫面仍照窗格輸出。 */
import * as enemy from '../../modules/enemy.js';
import * as combat from '../../modules/combat.js';
import * as defense from '../../modules/defense.js';
import * as weapon from '../../modules/weapon.js';
import { state } from '../../state.js';
import { GAME_CONFIG } from '../../config.js';
const $=id=>document.getElementById(id), sleep=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(f,ms)=>{ const t=performance.now(); while(performance.now()-t<ms){ if(f()) return true; await sleep(50); } return false; };
const errs=[]; window.addEventListener('error',e=>errs.push(String(e.message))); window.addEventListener('unhandledrejection',e=>errs.push('promise '+(e.reason&&e.reason.message||e.reason)));
let rec=null;
function recorder(){ const S={}; let last=0, seg='載入', on=true; const ch=new MessageChannel(); let t0=0; ch.port1.onmessage=()=>{ const s=S[seg]; if(s) s.busy.push(performance.now()-t0); };
  const f=t=>{ if(!on) return; requestAnimationFrame(f); const s=S[seg]||(S[seg]={ dt:[], busy:[] }); if(last) s.dt.push(t-last); last=t; t0=performance.now(); ch.port2.postMessage(0); };
  requestAnimationFrame(f);
  return { set:n=>{ seg=n; }, get:()=>seg, stop:()=>{ on=false; const o={}; for(const k in S){ const d=S[k].dt, b=S[k].busy.slice().sort((x,y)=>x-y); if(d.length<5) continue; const sum=d.reduce((a,x)=>a+x,0);
    o[k]={ s:+(sum/1000).toFixed(1), fps:+(d.length*1000/sum).toFixed(1), worst:Math.round(Math.max(...d)), over33:d.filter(x=>x>34).length, busyAvg:+(b.reduce((a,x)=>a+x,0)/b.length).toFixed(2), busyP95:+b[(b.length*0.95)|0].toFixed(1) }; } return o; } }; }
function net(){ const G={}; for(const e of performance.getEntriesByType('resource')){ const p=new URL(e.name).pathname; if(!/^\/resources\//.test(p)) continue;
    const k=/\/enemy\/anim\//.test(p)?'動檔':/\.(m4a|mp3|wav|ogg)$/.test(p)?'音效':/\.(mp4|webm|mov)$/.test(p)?'影片':'圖'; const g=G[k]||(G[k]={ n:0, MB:0 }); g.n++; g.MB+=(e.decodedBodySize||e.encodedBodySize||0)/1e6; }
  for(const k in G) G[k].MB=+G[k].MB.toFixed(2); return G; }
const cell=n=>state.cells.find(c=>+c.dataset.num===n);
const press=el=>{ if(!el) return; const r=el.getBoundingClientRect(), o={ bubbles:true, cancelable:true, clientX:r.left+r.width/2, clientY:r.top+r.height/2, pointerId:1, isPrimary:true, button:0 }; el.dispatchEvent(new PointerEvent('pointerdown',o)); el.dispatchEvent(new MouseEvent('mousedown',o)); el.dispatchEvent(new PointerEvent('pointerup',o)); el.dispatchEvent(new MouseEvent('click',o)); };
const ready=()=>!state.over && !state.transitioning && !state.cutinPlaying;
export async function run(key, opt){ opt=opt||{}; const out={ key }; errs.length=0;
  if(opt.dpr) Object.defineProperty(window,'devicePixelRatio',{ get:()=>opt.dpr, configurable:true });
  performance.setResourceTimingBufferSize(5000); performance.clearResourceTimings();
  if(opt.hide) for(const b of opt.hide) delete GAME_CONFIG.battles[b];   // 同一隻怪有好幾場時指定要量哪一場
  $('vsBtn').click(); if(!await until(()=>$('vsPicker'),2000)) return { key, fail:'沒有對戰選單' };
  $('vsLock').checked=true; $('vsBr').checked=false; const q=$('vsQ'); q.value=key; q.oninput();
  const b=[...document.querySelectorAll('#vsList button')].find(x=>x.querySelector('span').textContent.split('・')[0]===key); if(!b) return { key, fail:'找不到' };
  const T0=performance.now(); rec=recorder(); const R=rec, clips=[]; window.__actDbg=(a,k,n,dir)=>{ if(a==='開播'){ const s=String(dir).split('/').slice(-2)[0]; clips.push(k+':'+s); R.set(k+' '+s); } };
  b.click(); await until(()=>state.currentEnemyKey===key && state.cells.length && ready(),20000); out.openMs=Math.round(performance.now()-T0);
  /* 等動檔都到齊（格數不再增加） */
  await until(()=>!enemy.heldStats().loading,40000); out.readyMs=Math.round(performance.now()-T0);
  out.net=net(); out.held=enemy.heldStats(); out.vid=performance.getEntriesByType('resource').filter(e=>/\.(mp4|webm|mov)/.test(e.name)).map(e=>e.name.split('/').pop()+' '+Math.round(e.decodedBodySize/1e3)+'K');
  out.pics=performance.getEntriesByType('resource').filter(e=>/resources\/.*\.(webp|png|jpe?g)/.test(e.name)&&!/enemy\/anim/.test(e.name)).map(e=>e.name.split('/').pop()+' '+Math.round(e.decodedBodySize/1e3)+'K');
  const idleSeg=async ms=>{ R.set('待機'); await sleep(ms); };
  await idleSeg(3000);
  /* 等到 A、D、M 都演過：不點就會有 D 與 A，點錯一下出 M；鎖血並持續補滿 */
  const heal=setInterval(()=>{ state.hpLock=true; state.playerHp=state.playerMax; },200);
  const seen=k=>clips.some(c=>c.startsWith(k));
  const backIdle=setInterval(()=>{ if(/^(atk|delay|miss) /.test(R.get()) && !enemy.adPlaying() && !enemy.missPending()) R.set('待機'); },60);
  const t1=performance.now(); if(!enemy.hasActionClips()) opt.waitMs=8000; let wrongAt=0; while(performance.now()-t1<(opt.waitMs||45000) && !state.over && !(seen('atk') && seen('delay') && seen('miss') && !enemy.adPlaying())){
    if(seen('delay') && (seen('atk')||performance.now()-t1>30000) && !seen('miss') && ready() && !enemy.adBusy() && performance.now()-wrongAt>2500){ wrongAt=performance.now(); press(state.cells.find(c=>+c.dataset.num===state.expect+2 && !c.classList.contains('done'))||state.cells[state.cells.length-1]); }
    if(seen('delay') && !seen('atk') && ready() && !enemy.adBusy() && !enemy.missPending()){ defense.spawnThreat(); defense.releaseAssault(state.threats[state.threats.length-1]); await sleep(400); }   // D 比 A 先到，圈常被清掉：直接放一顆圈讓它走真的落下那條路（含 CI）
    await sleep(100); }
  /* 普攻 */
  R.set('普攻'); clearInterval(backIdle); { const t=performance.now(); while(performance.now()-t<(opt.tapMs||8000) && !state.over){ if(ready()) press(cell(state.expect)); await sleep(230); if(/^(atk|delay|miss) /.test(R.get())===false) R.set('普攻'); } }
  /* 破防彈雨／BRT */
  await until(ready,6000); await until(()=>!enemy.adBusy(),12000); if(!state.over){ R.set('BR'); state.energy=100; weapon.activateDual(); out.brStart=!!state.dualWield||!!state.cutinPlaying;
    const t=performance.now(); while(performance.now()-t<9000 && !state.over){ if(state.dualWield && !state.cutinPlaying){ const d=document.querySelector('.braim:not(.hit):not(.stolen)'); if(d) press(d); } await sleep(120); if(performance.now()-t>3000 && !state.dualWield && !state.cutinPlaying) break; } }
  out.heldPeak=enemy.heldStats(); out.clips=[...new Set(clips)]; clearInterval(heal);
  out.seg=R.stop(); out.errs=errs.slice();
  if(opt.stay) return out;
  /* 收尾：解鎖、打掉 */
  state.hpLock=false; const t2=performance.now(); while(!state.over && performance.now()-t2<40000){ state.playerHp=state.playerMax; if(ready()){ state.enemyHp=Math.min(state.enemyHp,3); press(cell(state.expect)); } await sleep(150); }
  out.won=state.over; out.endWait=await until(()=>enemy.heldStats().clips===0,15000); out.after=enemy.heldStats(); out.fxLeft=enemy.fxHeld ? enemy.fxHeld() : null; out.netAll=net(); out.errs=errs.slice();
  return out; }
