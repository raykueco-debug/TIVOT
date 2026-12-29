/* 掃場驗收（效能副理 12-29）：一批敵人逐場自動打，記下 ① 裁過邊的格有沒有放回原位（內容區長寬比＝圖的長寬比）② 開打後才去抓的動作音（漏預載）③ 有沒有錯誤、殺得死、離場還乾淨。
   在遊戲頁（管理人、首頁）：const S = await import('/tools/perf/battle_sweep.js'); S.sweep(['canyon_mix5','bg:canyon_bones','sky_pirate_3']) → 看 window.__sw
   `bg:<背景基底名>` ＝卡耶爾谷照背景取編組的那一種。 */
import * as enemy from '../../modules/enemy.js'; import * as combat from '../../modules/combat.js'; import * as story from '../../modules/story.js';
import { state } from '../../state.js'; import { GAME_CONFIG as C } from '../../config.js';
const $=id=>document.getElementById(id), sleep=ms=>new Promise(r=>setTimeout(r,ms)), until=async(f,ms)=>{ const t=performance.now(); while(performance.now()-t<ms){ if(f()) return true; await sleep(60); } return false; };
const press=el=>{ if(!el) return; const r=el.getBoundingClientRect(), o={ bubbles:true, cancelable:true, clientX:r.left+r.width/2, clientY:r.top+r.height/2, pointerId:1, isPrimary:true, button:0 }; el.dispatchEvent(new PointerEvent('pointerdown',o)); el.dispatchEvent(new MouseEvent('mousedown',o)); el.dispatchEvent(new PointerEvent('pointerup',o)); el.dispatchEvent(new MouseEvent('click',o)); };
const cell=n=>state.cells.find(c=>+c.dataset.num===n), ready=()=>!state.over && !state.transitioning && !state.cutinPlaying;
const errs=[]; addEventListener('error',e=>errs.push(String(e.message))); addEventListener('unhandledrejection',e=>errs.push('promise '+(e.reason&&e.reason.message||e.reason)));
async function one(k){ const o={ frames:0, clips:{}, bad:[] }; errs.length=0; performance.setResourceTimingBufferSize(6000); performance.clearResourceTimings();
  let key=k; if(k.startsWith('bg:')){ key='canyon_bgcomp'; C.enemies[key].group.comp='bg_'+k.slice(3); }
  const base=Object.values(C.battles).find(b=>b.enemy===key)||{}; C.battles.vs_battle=Object.assign({}, base, { enemy:key, hpLock:1, story:false, session:undefined, sessionEnd:true, wheelSeq:0, talk:null, partner:'nouvelle' });
  const t0=performance.now(), F=window.battleAudioDebug('vs_battle').files; o.au=F.length;
  story.loadScene({ dest:'battle', ses:F, bgms:[] }, ()=>{ story.close({ keepBgm:true }); combat.setBattleBg(null); combat.startScriptBattle('vs_battle', { story:false, ship:!!base.ship }); }, ()=>$('home').classList.remove('on'));
  if(!await until(()=>state.currentEnemyKey===key && state.cells.length && ready(),20000)) return Object.assign(o,{ fail:'沒開打' });
  await until(()=>!enemy.heldStats().loading,20000); await sleep(3500); const h=enemy.heldStats(), R=performance.now(); 
  let on=true; const chk=()=>{ if(!on) return; requestAnimationFrame(chk); for(const el of document.querySelectorAll('#enemyGroup .eg-anim, #enemyGroup .eg-fall')){ const f=el._f; if(!f || el.src!==f.src || !el.complete || !el.naturalWidth) continue; const s=getComputedStyle(el), w=el.offsetWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight), hh=el.offsetHeight-parseFloat(s.paddingTop)-parseFloat(s.paddingBottom);
      if(w<8 || hh<8) continue; o.frames++; const kx=w/f.naturalWidth, ky=hh/f.naturalHeight; if(f._rc) o.crop=(o.crop||0)+1; const full=f._rc && f._rc[1]; if(Math.abs(kx/ky-1)>0.05 || (full && Math.abs(el.offsetWidth/full[0]*f._rc[0][2]/w-1)>0.05)) if(o.bad.length<4) o.bad.push([el.className, el.src.split('/').slice(-3).join('/'), +kx.toFixed(3), +ky.toFixed(3), el.getAttribute('style'), JSON.stringify(f._rc), f.naturalWidth+'x'+f.naturalHeight, el.offsetWidth+'x'+el.offsetHeight, $('enemyGroup').clientWidth, Math.round(performance.now()-R)]); } }; chk();
  let wrong=0; while(performance.now()-R<13000 && !state.over){ state.playerHp=state.playerMax; if(ready() && performance.now()-wrong>3500){ wrong=performance.now(); press(cell(state.expect+3)); } else if(ready() && Math.random()<.35) press(cell(state.expect)); await sleep(160); }
  { const e=enemy.heldStats(); o.mb=e.mb+e.memberMb; o.h=e; }
  state.hpLock=false; const K=performance.now(); while(!state.over && performance.now()-K<25000){ state.playerHp=state.playerMax; if(ready()){ state.enemyHp=Math.max(1,Math.min(state.enemyHp, state.enemyHp-state.enemyMax*0.08)); press(cell(state.expect)); } await sleep(170); }
  o.won=state.over; await sleep(1500); on=false; if(!o.won) combat.goHome();
  o.late=performance.getEntriesByType('resource').filter(e=>/\/audio\//.test(e.name) && !/\/bgm\//.test(e.name) && e.startTime>R).map(e=>e.name.split('/').pop().split('?')[0]);
  for(let i=0;i<50 && !$('home').classList.contains('on');i++){ const b=[...document.querySelectorAll('#banner button')].find(x=>x.offsetParent); if(b && i%4===3) b.click(); await sleep(400); }
  await sleep(1200); const a=enemy.heldStats(); o.left=a.clips+a.members+a.fx; if(a.clips) o.leftDirs=a.dirs; o.errs=errs.slice(); o.s=Math.round((performance.now()-t0)/1000); delete o.clips; return o; }
export async function sweep(keys){ const S=window.__sw={ n:keys.length, cur:null, done:{} }; for(const k of keys){ S.cur=k; try{ S.done[k]=await one(k); }catch(e){ S.done[k]={ err:String(e), late:[], errs:[], bad:[] }; } } S.cur='END'; }
