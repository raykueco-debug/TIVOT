/* 刀光編輯（12-16 A.L.：「資源頁上放刀光並讓我可以移動縮放旋轉」）：疊在米夏資源頁的劈落卡上。
   刀光＝modules/guardarc.js（遊戲同一支）；起點讀 config.js 的 ENEMY_DODGE.man_misha.guard.cuts。
   拖刀光＝移動；黃點＝旋轉；藍點＝縮放。每格「存檔」、整頁「提交」寫 resources/enemy/_review/misha_arc.json（套進遊戲由副理做）。 */
import { guardArcSvg, ARC_SWEEP, ARC_LIFE } from '/modules/guardarc.js';
import { NEW } from './guard_new.js';
const { ENEMY_DODGE } = await import('/config.js?t='+Date.now());
const KEY='misha_arc_v1', FILE='/resources/enemy/_review/misha_arc.json', VIEW='-500 -510 2100 2180', cuts=[...ENEMY_DODGE.man_misha.guard.cuts.filter(c=>c.arc), ...NEW.filter(n=>!ENEMY_DODGE.man_misha.guard.cuts.some(c=>c.dir===n.dir))];
let store={}; try{ store=JSON.parse(localStorage.getItem(KEY)||'{}'); }catch(e){}
document.head.insertAdjacentHTML('beforeend',`<style>.aw{position:relative;overflow:hidden}.aw svg{position:absolute;inset:0;width:100%;height:100%;display:block}.aw .ui{touch-action:none;cursor:move}.aw .ui circle{cursor:grab}.aw .arc{position:absolute;inset:0;pointer-events:none;filter:drop-shadow(0 0 3px #fff) drop-shadow(0 0 9px #9fc8ff)}
.ae{padding:8px 9px 4px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:14px}.ae label{display:flex;align-items:center;gap:3px}.ae input{width:62px;font:inherit;background:#12151b;color:#fff;border:1px solid #555;border-radius:5px;padding:3px 5px}.ae button{padding:3px 10px;font-size:14px}.ae .ok{background:#2e6b45}.ae i{font-style:normal;color:#e5a06a}
#aSub{background:#2e6b45}#aMsg{color:#8fe0a8}.ahint{color:#b9c2d0;font-size:14px;margin:0 0 8px}</style>`);
const ANY=C.some(c=>cuts.some(q=>q.dir.includes('/'+c.a.s+'/')));   // 這一頁沒有要調刀光的卡：按鈕不出
const hd=document.querySelector('header'); if(ANY) hd.insertAdjacentHTML('beforeend','<button id=aSub>提交刀光（全部）</button><span id=aMsg></span>');
const inX=v=>Math.max(-450,Math.min(1550,v)), inY=v=>Math.max(-460,Math.min(1620,v));   // 把手夾在框內，不會拉不到
const E=[], r1=v=>Math.round(v), NS='http://www.w3.org/2000/svg';
for(const c of C){ const i=cuts.findIndex(q=>q.dir.includes('/'+c.a.s+'/')); if(i<0) continue; make(c, cuts[i]); }
const big=document.querySelector('.g.big'); if(big && ANY) big.insertAdjacentHTML('beforebegin','<p class=ahint>「刃光起始格」＝動畫播到第幾格刃光出現（從 0 算，同 chk 的格號），一到那格整道刃光立刻出來，沒有延遲。把手隨時可以直接拖（一碰就自動停在起始格，調完按「播放」）：拖白色刀光或白點＝移動　黃點＝旋轉　藍點＝縮放。全部好了按最上面的「提交刀光」。</p>');
function make(c, cut){
  const id=c.a.s, base=cut.arc, sv=store[id], T=(sv && JSON.stringify(sv.base)===JSON.stringify(base)) ? {...sv.T} : {x:0,y:0,s:1,r:0,fx:0,fy:0};
  const card=c.v.parentNode, w=document.createElement('div'); w.className='aw'; card.prepend(w); w.append(c.v);
  const art=document.createElement('div'); art.className='arc'; w.append(art);
  const ui=document.createElementNS(NS,'svg'); ui.setAttribute('viewBox',VIEW); ui.setAttribute('class','ui'); w.append(ui);
  const bar=document.createElement('div'); bar.className='ae'; w.after(bar);
  bar.innerHTML='<button class=pl>播放</button><label>左右<input data-k=x type=number step=5></label><label>上下<input data-k=y type=number step=5></label><label>大小%<input data-k=s type=number step=2 min=10></label><label>角度<input data-k=r type=number step=1></label><label style="color:#ffe08a;font-weight:bold">刃光起始格<button class=f0>‹</button><input class=fi type=number min=0 step=1 style="width:46px"><button class=f1>›</button></label><span class=fn style="color:#9aa"></span><button class=fx>左右翻轉</button><button class=fy>上下翻轉</button><button class=rs>還原</button><button class="sv ok">存檔</button><i></i>';
  const e={ id, c, cut, base, T, saved:(sv && JSON.stringify(sv.base)===JSON.stringify(base) && sv.saved) || '', play:false, f:(sv && Number.isInteger(sv.f)) ? sv.f : cut.f, sf:(sv && Number.isInteger(sv.sf)) ? sv.sf : null }; E.push(e);
  const N=c.a.f.length;
  const cx=(base[0]+2*base[2]+base[4])/4, cy=(base[1]+2*base[3]+base[5])/4;   // 繞刀光的中心縮放旋轉
  e.arc=()=>{ const a=T.r*Math.PI/180, co=Math.cos(a)*T.s, si=Math.sin(a)*T.s, o=[]; for(let i=0;i<6;i+=2){ const x=(base[i]-cx)*(T.fx?-1:1), y=(base[i+1]-cy)*(T.fy?-1:1); o.push(r1(cx+T.x+x*co-y*si), r1(cy+T.y+x*si+y*co)); } return o; };
  const R0=Math.max(160, Math.min(330, Math.hypot(base[0]-base[4],base[1]-base[5])*.3));
  e.draw=()=>{ art.innerHTML=guardArcSvg(e.arc(), 'e'+id, VIEW); e.m=art.querySelector('mask path'); e.m.setAttribute('stroke-dashoffset', e.play?1:0);
    const X=cx+T.x, Y=cy+T.y, R=R0*T.s, a=T.r*Math.PI/180, rx=inX(X+Math.sin(a)*R), ry=inY(Y-Math.cos(a)*R), q=a+Math.PI/4, sx=inX(X+Math.cos(q)*R), sy=inY(Y+Math.sin(q)*R), Q=e.arc();
    ui.innerHTML=`<path data-h=m d="M${Q[0]} ${Q[1]} Q${Q[2]} ${Q[3]} ${Q[4]} ${Q[5]}" fill="rgba(255,255,255,.01)" stroke="rgba(255,255,255,.01)" stroke-width="130"/><circle data-h=m cx=${X} cy=${Y} r=${R} fill="none" stroke="#ffe08a" stroke-opacity=".45" stroke-width="5" stroke-dasharray="18 14" pointer-events="none"/><circle data-h=m cx=${X} cy=${Y} r=34 fill="#fff" fill-opacity=".85" stroke="#333" stroke-width="5"/><circle data-h=r cx=${rx} cy=${ry} r=40 fill="#f5c542" stroke="#333" stroke-width="5"/><circle data-h=s cx=${sx} cy=${sy} r=40 fill="#58a6ff" stroke="#333" stroke-width="5"/>`;
    bar.querySelectorAll('input').forEach(n=>{ if(n!==document.activeElement){ const k=n.dataset.k; n.value=k==='s'?r1(T.s*100):r1(T[k]*10)/10; } });
    bar.querySelector('.fx').classList.toggle('on',!!T.fx); bar.querySelector('.fy').classList.toggle('on',!!T.fy);
    const j=JSON.stringify(T), raw=!(T.x||T.y||T.r||T.fx||T.fy||T.s!==1) && e.f===cut.f; const fi=bar.querySelector('.fi'); if(fi!==document.activeElement) fi.value=e.f; bar.querySelector('i').textContent=j===e.saved&&e.f===e.sf?'已存檔':raw&&!e.saved?'':'未存檔';
    if(!raw||e.saved){ store[id]={ base, T:{...T}, arc:Q, dir:cut.dir, f:e.f, sf:e.sf, saved:e.saved }; localStorage.setItem(KEY,JSON.stringify(store)); } };   // 邊調邊留草稿，重新整理不會不見
  const pt=v=>{ const m=ui.getScreenCTM().inverse(), p=new DOMPoint(v.clientX,v.clientY).matrixTransform(m); return [p.x,p.y]; };
  let d=null;
  ui.onpointerdown=v=>{ const h=v.target.dataset.h; if(!h) return; v.preventDefault(); if(e.play) setPlay(false); ui.setPointerCapture(v.pointerId); const p=pt(v), X=cx+T.x, Y=cy+T.y; d={h,p,o:{...T},a:Math.atan2(p[1]-Y,p[0]-X),l:Math.hypot(p[0]-X,p[1]-Y)}; };
  ui.onpointermove=v=>{ if(!d) return; const p=pt(v), X=cx+d.o.x, Y=cy+d.o.y;
    if(d.h==='m'){ T.x=r1(d.o.x+p[0]-d.p[0]); T.y=r1(d.o.y+p[1]-d.p[1]); }
    else if(d.h==='r'){ let a=d.o.r+(Math.atan2(p[1]-Y,p[0]-X)-d.a)*180/Math.PI; a=((a+180)%360+360)%360-180; T.r=Math.round(a*2)/2; }
    else T.s=Math.max(.1, Math.round(d.o.s*Math.hypot(p[0]-X,p[1]-Y)/Math.max(1,d.l)*100)/100);
    e.draw(); };
  ui.onpointerup=ui.onpointercancel=()=>{ d=null; };
  const setF=n=>{ e.f=Math.max(0,Math.min(N-1,Math.round(n)||0)); if(!e.play) c.force=e.f; c.t=0; e.draw(); };   // 刃光起始格（0 起算，同 chk 的格號）
  bar.querySelector('.f0').onclick=()=>setF(e.f-1); bar.querySelector('.f1').onclick=()=>setF(e.f+1);
  bar.oninput=v=>{ if(v.target.classList.contains('fi')){ if(v.target.value!=='') setF(+v.target.value); return; } const k=v.target.dataset.k, n=parseFloat(v.target.value); if(!k || !isFinite(n)) return; T[k]=k==='s'?Math.max(.1,n/100):n; e.draw(); };
  const setPlay=on=>{ e.play=on; c.force=on?null:e.f; c.t=0; bar.querySelector('.pl').textContent=on?'停在起始格':'播放'; art.style.display=on?'none':''; e.draw(); };
  bar.querySelector('.pl').onclick=()=>setPlay(!e.play);
  bar.querySelector('.rs').onclick=()=>{ Object.assign(T,{x:0,y:0,s:1,r:0,fx:0,fy:0}); e.f=cut.f; if(!e.play) c.force=e.f; e.draw(); };
  for(const k of ['fx','fy']) bar.querySelector('.'+k).onclick=()=>{ T[k]=T[k]?0:1; e.draw(); };
  e.save=()=>{ e.sf=e.f; e.saved=JSON.stringify(T); e.draw(); };
  bar.querySelector('.sv').onclick=async()=>{ e.save(); await post(false); };
  /* 播放時不動 SVG（遮罩＋發光濾鏡每幀重算，七張一起就卡）：先烘成四張小圖，播的時候只換圖跟透明度。 */
  const pc=document.createElement('canvas'); pc.width=360; pc.height=374; pc.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none;background:none'; w.append(pc); const px=pc.getContext('2d'); let baked=null, key='';
  const bake=async()=>{ const k=JSON.stringify(T); if(k===key) return; key=k; const out=[]; for(const o of [.55,.22,.05,0]){ const t=document.createElement('div'); t.innerHTML=guardArcSvg(e.arc(),'b',VIEW); const g=t.querySelector('svg'); g.setAttribute('xmlns',NS); g.setAttribute('width',360); g.setAttribute('height',374); g.querySelector('mask path').setAttribute('stroke-dashoffset',o); const im=new Image(); im.src='data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(g)); await im.decode(); const q=document.createElement('canvas'); q.width=360; q.height=374; const y=q.getContext('2d'); y.shadowColor='#9fc8ff'; y.shadowBlur=9; y.drawImage(im,0,0); out.push(q); } baked=out; };
  let lastZ=-1; const fn=bar.querySelector('.fn'); let lk=-2; e.tick=()=>{ if(c.k!==lk){ lk=c.k; fn.textContent='現在第 '+Math.max(0,lk)+' 格／共 '+N+' 格（0～'+(N-1)+'）'; } if(!e.play){ if(pc.style.display!=='none') pc.style.display='none'; return; } bake(); if(!baked || c.u==null || !c.vis) return; const t=c.u-e.f*1000/c.a.fps; if(t<0||t>ARC_LIFE){ if(lastZ>=0){ lastZ=-1; pc.style.display='none'; } return; }
    const z=3, k=t/ARC_LIFE; if(z!==lastZ){ lastZ=z; px.clearRect(0,0,360,374); px.drawImage(baked[z],0,0); pc.style.display='block'; } pc.style.opacity=k<.35?1:1-(k-.35)/.65; };
  setPlay(true);
}
async function post(done){
  const body=JSON.stringify({ at:new Date().toLocaleString('zh-TW'), submitted:done, cuts:E.filter(e=>store[e.id]).map(e=>({ id:e.id, ...store[e.id] })) },null,1), m=document.getElementById('aMsg');
  try{ const r=await fetch('/__save'+FILE,{method:'POST',body}); if(!r.ok) throw r.status; m.textContent=(done?'已提交 ':'已存檔 ')+new Date().toLocaleTimeString('zh-TW'); }catch(x){ m.textContent='存檔失敗：'+x; }
}
if(ANY) document.getElementById('aSub').onclick=()=>{ E.forEach(e=>e.save()); post(true); };
(function loop(){ E.forEach(e=>e.tick()); requestAnimationFrame(loop); })();
window.arcE=E;
