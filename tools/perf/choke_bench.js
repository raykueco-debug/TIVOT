/* 「掐住／循環」那一段的負載（效能副理 12-31，覺醒米夏）：在遊戲頁首頁跑
     const B=await import('/tools/perf/choke_bench.js'); await B.bench('misha_onewing')
   把 rAF／setInterval 的回呼包一層計時，分別量「待機 6 秒」「循環中 8 秒」：fps、主執行緒每秒花在程式上的毫秒、最久一次、動檔點陣 MB。 */
import * as enemy from '../../modules/enemy.js'; import * as combat from '../../modules/combat.js'; import { state } from '../../state.js'; import { GAME_CONFIG as C } from '../../config.js';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)), until=async(f,ms)=>{ const t=performance.now(); while(performance.now()-t<ms){ if(f()) return true; await sleep(50); } return false; };
let sum=0, max=0; const by={};
function wrap(){ if(window.__cb) return; window.__cb=1; const w=(f,k)=>{ const n=k+':'+(new Error().stack||'').split('\n').slice(3,4).join('').replace(/^.*\/([^\/?]+)(\?[^:]*)?:(\d+):\d+\)?$/,'$1:$3'); return function(){ const t=performance.now(); try{ return f.apply(this,arguments); } finally{ const d=performance.now()-t; sum+=d; if(d>max) max=d; by[n]=(by[n]||0)+d; } }; };
  const r=window.requestAnimationFrame.bind(window), s=window.setInterval.bind(window); window.requestAnimationFrame=f=>r(w(f,'raf')); window.setInterval=(f,ms,...a)=>s(typeof f==='function'?w(f,'int'):f,ms,...a); }
async function span(ms){ sum=0; max=0; for(const k in by) delete by[k]; const g=[]; let on=true, l=performance.now(); const t0=l; const tk=t=>{ if(!on) return; g.push(t-l); l=t; frame(tk); }; frame(tk); await sleep(ms); on=false; const T=performance.now()-t0; g.sort((a,b)=>a-b);
  return { fps:+(g.length*1000/T).toFixed(1), p95:+(g[(g.length*.95)|0]||0).toFixed(1), cpuPerSec:+(sum*1000/T).toFixed(1), longest:+max.toFixed(1), top:Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k,v])=>k+' '+(v*1000/T).toFixed(1)) }; }
const frame=window.requestAnimationFrame.bind(window);
export async function bench(k){ wrap(); const base=Object.values(C.battles).find(b=>b.enemy===k)||{}; C.battles.vs_battle=Object.assign({}, base, { enemy:k, hpLock:1, story:false, session:undefined, sessionEnd:true, talk:null, talkOnce:null });
  document.getElementById('home').classList.remove('on'); combat.startScriptBattle('vs_battle',{ story:false }); await until(()=>state.currentEnemyKey===k && state.cells.length && !state.transitioning,20000); await until(()=>!enemy.heldStats().loading,15000);
  const hp=setInterval(()=>{ state.playerHp=state.playerMax; state.enemyAtkSuppressUntil=Date.now()+4000; if(!enemy.suckLooping()) (state.intervalDeadline=Date.now()+6000); },60); await sleep(2500);
  const o={ v:document.title, held:enemy.heldStats().mb }; o.idle=await span(6000); enemy.playActionClip('atk'); o.looped=await until(()=>enemy.suckLooping(),4000); await sleep(800); o.loop=await span(8000); o.stillLoop=enemy.suckLooping(); clearInterval(hp); return o; }
