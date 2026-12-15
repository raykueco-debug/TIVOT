/* ══ 地上妖花（12-15 A.L.，樹寄生龍平台戰 M）══ 圖是 GPT 的 16 格 ×3（resources/effects/seedflower/，tools/anim/groundflower_build.py 出），動態在這裡。葉節點，只 import 種子圖。
   A.L.：「Ｍ是仰天吼 天外射下種子在地長出一株花 帶獨立攻擊圈 沒點掉就會朝viewer噴射花粉造成普通傷害＋數字盤隨機汙損」
   一株：fall（種子從天外射下）→ grow（破土開花）→ idle（帶圈）→ 點掉＝die／圈縮完＝atk（噴花粉）→ die（枯掉縮回地裡） */
import { seedImg } from './seedbloom.js';
const $ = id => document.getElementById(id), TAU = Math.PI*2, rnd = (a,b)=>a+Math.random()*(b-a), cl = v=>Math.max(0,Math.min(1,v));
const DIR='resources/effects/seedflower/', p2=k=>String(k).padStart(2,'0'), IM={ grow:[], idle:[], atk:[], pollen:[] };
const SLOTS=[[0.23,0.91],[0.79,0.89],[0.5,0.93]], SIZE=0.5, HEAD=0.40;   // 站的位置（敵窗比例，y＝石板底）、花的框寬／敵窗寬、花心在框高的哪裡
let host=null, list=[], raf=0, last=0;
export function warm(){ if(IM.grow.length) return; for(const n in IM) for(let k=0;k<16;k++){ const im=new Image(); im.src=`${DIR}${n}_${p2(k)}.webp`; im.decode && im.decode().catch(()=>{}); IM[n].push(im); } }
export const count = () => list.length;
export const full = () => list.filter(o=>o.st!=='die').length>=SLOTS.length;

/* cfg：ringMs:[短,長]、paused()、alive()、onTap(圈元素,k)→這一下打掉幾成（0＝沒反擊到）、band(k)→0 黃 1 橘 2 紅、onHit()、se(鍵) */
export function plant(cfg){
  const top=$('top'); if(!top || full()) return false; warm();
  if(!host || !host.isConnected){ host=document.createElement('div'); host.className='seed-flowers'; host.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:8;overflow:hidden;'; top.appendChild(host); }
  const W=top.clientWidth, H=top.clientHeight, used=list.filter(o=>o.st!=='die').map(o=>o.slot), free=[0,1,2].filter(k=>!used.includes(k)), slot=free[0]===2 || free.length===1 ? free[0] : free[(Math.random()*Math.min(2,free.filter(k=>k<2).length))|0];
  const S=W*SIZE, x=W*SLOTS[slot][0], y=H*SLOTS[slot][1], d=Math.min(2,devicePixelRatio||1), c=document.createElement('canvas'), px=Math.min(400,Math.round(S*d));
  c.width=c.height=px; c.style.cssText=`position:absolute;left:${x-S/2}px;top:${y-S*0.93}px;width:${S}px;height:${S}px;z-index:${Math.round(y)};transition:filter .3s linear;`; host.appendChild(c);
  list.push({ c, g:c.getContext('2d'), px, slot, S, x, y, hx:x, hy:y-S*0.93+S*HEAD, st:'fall', t:0, k:0, hp:1, cfg, flip:Math.random()<0.5, shown:'' });
  seedFall(W,H,x,y-S*0.05,cfg); kick(); return true;
}
function seedFall(W,H,x,y,cfg){   // 天外射下：一條斜光直插地面，落地濺碎石
  const im=seedImg((Math.random()*8)|0), s=W*0.13, dx=W*rnd(-0.28,0.28), L=Math.hypot(dx,H*1.1), ang=Math.atan2(H*1.1,-dx);
  const w=document.createElement('div'); w.style.cssText=`position:absolute;left:${x}px;top:${y}px;width:0;height:0;z-index:999;`; host.appendChild(w);
  w.innerHTML=`<i style="position:absolute;right:0;top:${-s*0.14}px;width:${s*4}px;height:${s*0.28}px;background:linear-gradient(90deg,rgba(230,207,166,0),rgba(240,222,186,.85));border-radius:50%"></i>`;
  if(im && im.naturalWidth){ const q=im.cloneNode(); q.style.cssText=`position:absolute;right:${-s*0.2}px;top:${-s*0.35}px;width:${s}px;height:${s*0.7}px;object-fit:contain;`; w.appendChild(q); }
  const R=`rotate(${ang}rad)`; w.animate([{ transform:`translate(${dx}px,${-H*1.1}px) ${R} scale(.5)` },{ transform:`translate(0,0) ${R} scale(1)` }],{ duration:FALL, easing:'linear', fill:'forwards' }).onfinish=()=>{ w.remove(); cfg.se && cfg.se('land'); chips(x,y,W); };
}
const FALL=210;
function chips(x,y,W){ if(!host) return; for(let k=0;k<16;k++){ const i=document.createElement('i'), s=W*rnd(0.012,0.035), a=rnd(-Math.PI*0.95,-Math.PI*0.05), r=W*rnd(0.08,0.3);
    i.style.cssText=`position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s*0.7}px;background:${['#8d858b','#6d666c','#5a3721','#a39ba0'][k&3]};clip-path:polygon(10% 0,100% 30%,70% 100%,0 70%);z-index:999;`; host.appendChild(i);
    const ex=Math.cos(a)*r, ey=Math.sin(a)*r; i.animate([{ transform:'translate(0,0)' },{ transform:`translate(${ex*0.7}px,${ey}px) rotate(200deg)`, offset:.45, easing:'ease-in' },{ transform:`translate(${ex}px,${W*0.05}px) rotate(420deg)`, opacity:0 }],{ duration:rnd(420,680), easing:'ease-out', fill:'forwards' }).onfinish=()=>i.remove(); } }

function frame(o,n,k){ const key=n+k; if(o.shown===key) return; const im=IM[n][k]; if(!im || !im.complete || !im.naturalWidth) return; o.shown=key;
  o.g.setTransform(1,0,0,1,0,0); o.g.clearRect(0,0,o.px,o.px); if(o.flip) o.g.setTransform(-1,0,0,1,o.px,0); o.g.drawImage(im,0,0,o.px,o.px); }
function ring(o){ const D=o.S*0.62, r=document.createElement('div'), v=document.createElement('i'); o.D=D; o.k=0; o.ringMs=rnd(...(o.cfg.ringMs||[3600,4600]));
  r.className='flower-ring'; r.style.cssText=`position:absolute;left:${o.hx-D/2}px;top:${o.hy-D/2}px;width:${D}px;height:${D}px;border-radius:50%;pointer-events:auto;cursor:crosshair;touch-action:none;z-index:2000;`;
  v.style.cssText='position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:block;border-radius:50%;pointer-events:none;'; r.appendChild(v); host.appendChild(r); o.ring=r; o.v=v;
  r.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); if(o.st!=='idle') return; const d=o.cfg.onTap(r,o.k); if(!r.isConnected) host.appendChild(r); if(!(d>0)) return; o.hp-=d; if(o.hp<=0.01) return die(o);   // 沒打完：閃白抖一下，圈留著繼續縮
    o.c.animate([{ filter:'brightness(3) saturate(.3)', transform:'translate(-5%,0) rotate(-5deg)' },{ filter:'brightness(1.6)', transform:'translate(4%,0) rotate(4deg)' },{ transform:'translate(-2%,0)' },{ transform:'none' }],{ duration:260 }); });
  for(const ty of ['click','touchstart','mousedown']) r.addEventListener(ty,e=>{ e.stopPropagation(); if(e.cancelable) e.preventDefault(); },{ passive:false }); }
function ringDraw(o){ const d=o.D*(1-0.55*o.k), c=['255,215,60','240,140,40','255,60,60'][o.cfg.band ? o.cfg.band(o.k) : 0], s=o.v.style; s.width=s.height=d+'px';
  s.background=`radial-gradient(circle,rgba(${c},.35),rgba(${c},.12) 60%,rgba(${c},0) 72%)`; s.border=`2px solid rgba(${c},.9)`; s.boxShadow=`0 0 18px rgba(${c},.8),inset 0 0 10px rgba(${c},.5)`; }
function die(o){ if(o.st==='die') return; if(o.ring){ o.ring.remove(); o.ring=null; } o.st='die'; o.t=0; o.c.style.filter='sepia(.75) saturate(.45) brightness(.6)'; o.cfg.se && o.cfg.se('die'); kick(); }
export function dieAll(){ list.forEach(die); }
export function clear(){ if(raf) cancelAnimationFrame(raf); raf=0; list=[]; if(host) host.remove(); host=null; document.querySelectorAll('.pollen-fx,.pollen-stain').forEach(e=>e.remove()); }
function kick(){ if(!raf){ last=performance.now(); raf=requestAnimationFrame(tick); } }
function tick(now){ raf=0; if(!host || !host.isConnected){ list=[]; return; } const dt=Math.min(60,now-last); last=now;
  for(const o of list.slice()){ const C=o.cfg; if(o.st!=='die' && !C.alive()) die(o); if(C.paused() && o.st!=='die') continue; o.t+=dt;
    if(o.st==='fall'){ if(o.t>=FALL){ o.st='grow'; o.t=0; C.se && C.se('grow'); } }
    else if(o.st==='grow'){ const k=Math.floor(o.t/58); if(k>=16){ o.st='idle'; o.t=0; ring(o); } else frame(o,'grow',k); }
    else if(o.st==='idle'){ frame(o,'idle',Math.floor(o.t/95)%16); o.k=Math.min(1,o.t/o.ringMs); ringDraw(o); if(o.k>=1){ o.ring.remove(); o.ring=null; o.st='atk'; o.t=0; o.shot=false; } }
    else if(o.st==='atk'){ const k=Math.floor(o.t/62); if(k<=7) frame(o,'atk',k); if(k>=7 && !o.shot){ o.shot=true; spray(o); } if(o.t>7*62+420) frame(o,'atk',Math.min(15,13+Math.floor((o.t-7*62-420)/70))); if(o.t>7*62+420+260) die(o); }
    else if(o.st==='die'){ const k=15-Math.floor((o.t-260)/30); if(k<0){ o.c.remove(); list=list.filter(q=>q!==o); } else if(o.t>260) frame(o,'grow',Math.min(15,k)); } }
  if(list.length) kick(); else { host.remove(); host=null; } }

/* 噴花粉：從花心朝鏡頭噴一大股金黃花粉漿，糊在演出窗上慢慢滑落；到臉上那一刻＝扣血＋數字盤汙損 */
function spray(o){ const app=$('app'), top=$('top'); if(!app || !top) return; o.cfg.se && o.cfg.se('spray');
  const ar=app.getBoundingClientRect(), tr=top.getBoundingClientRect(), w=ar.width, h=ar.height, d=Math.min(2,devicePixelRatio||1), c=document.createElement('canvas'), g=c.getContext('2d');
  c.width=w*d; c.height=h*d; c.className='pollen-fx'; c.style.cssText=`position:fixed;left:${ar.left}px;top:${ar.top}px;width:${w}px;height:${h}px;pointer-events:none;z-index:60;`; document.body.appendChild(c);
  const ox=tr.left-ar.left+o.hx, oy=tr.top-ar.top+o.hy, N=130, P=[], B=[], HIT=230;
  for(let i=0;i<N;i++){ const a=rnd(0,TAU), r=Math.hypot(w,h)*0.62*Math.sqrt(Math.random()); P.push({ t:rnd(0,300), x:ox+Math.cos(a)*r*0.9, y:oy+Math.sin(a)*r+h*0.08, s:w*rnd(0.012,0.05), c:Math.random() }); }
  for(let i=0;i<9;i++) B.push({ t:HIT+i*26, x:w*rnd(0.08,0.92), y:(tr.top-ar.top)+tr.height*rnd(0.08,0.9), s:w*rnd(0.34,0.62), k:(Math.random()*16)|0, r:rnd(0,TAU) });
  let hit=false; const t0=performance.now();
  (function go(now){ if(!c.isConnected) return; const t=now-t0; if(t>1650){ c.remove(); return; } g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,w,h);
    if(t<330){ const r=w*(0.1+0.16*cl(t/200)), G=g.createRadialGradient(ox,oy,0,ox,oy,r); G.addColorStop(0,'rgba(255,244,170,.95)'); G.addColorStop(.45,'rgba(250,196,50,.6)'); G.addColorStop(1,'rgba(220,150,20,0)'); g.fillStyle=G; g.beginPath(); g.arc(ox,oy,r,0,TAU); g.fill(); }
    for(const p of P){ const u=(t-p.t)/240; if(u<0 || u>1.15) continue; const z=u*u*u, zz=Math.max(0,u-0.22)**3, x=ox+(p.x-ox)*z, y=oy+(p.y-oy)*z, s=2+p.s*z*1.6, qx=ox+(p.x-ox)*zz, qy=oy+(p.y-oy)*zz, an=Math.atan2(y-qy,x-qx), nx=-Math.sin(an)*s/2, ny=Math.cos(an)*s/2;   // 一滴漿：圓頭、往花心收尖的尾巴
      g.fillStyle=p.c<0.2 ? '#a3243a' : p.c<0.6 ? '#f3bd1e' : '#ffe06a'; g.strokeStyle='rgba(96,44,12,.75)'; g.lineWidth=Math.max(0.6,s*0.07);
      g.beginPath(); g.moveTo(qx,qy); g.quadraticCurveTo((qx+x)/2+nx*0.35,(qy+y)/2+ny*0.35,x+nx,y+ny); g.arc(x,y,s/2,an+Math.PI/2,an-Math.PI/2,true); g.quadraticCurveTo((qx+x)/2-nx*0.35,(qy+y)/2-ny*0.35,qx,qy); g.fill(); if(s>5) g.stroke(); }
    for(const b of B){ const u=(t-b.t)/90; if(u<0) continue; const im=IM.pollen[b.k]; if(!im || !im.naturalWidth) continue; const e=cl(u), v=cl((t-900)/700), s=b.s*(0.5+0.5*e+(u<1.6 ? 0.1*Math.sin(cl(u-1)*Math.PI) : 0));
      g.globalAlpha=1-v; g.save(); g.translate(b.x,b.y+v*v*h*0.12); g.rotate(b.r); g.drawImage(im,-s/2,-s/2,s,s); g.restore(); g.globalAlpha=1; }
    if(!hit && t>=HIT){ hit=true; o.cfg.onHit(); stain(); }
    requestAnimationFrame(go); })(t0);
}
/* 數字盤隨機汙損：花粉漿糊住幾個數字（還點得到，只是看不見），換盤就沒了 */
export function stain(){ const grid=$('grid'); if(!grid) return; const cs=[...grid.querySelectorAll('.cell')], open=cs.filter(c=>!c.classList.contains('done')), n=Math.max(2,Math.round(cs.length/3)), gr=grid.getBoundingClientRect(); if(!gr.width) return;
  open.sort(()=>Math.random()-0.5).slice(0,n).forEach((c,i)=>{ const r=c.getBoundingClientRect(), s=r.width*rnd(1.25,1.55), q=document.createElement('img'); q.className='pollen-stain'; q.alt=''; q.src=IM.pollen[(Math.random()*16)|0].src;
    q.style.cssText=`position:absolute;left:${r.left-gr.left-grid.clientLeft+r.width/2-s/2}px;top:${r.top-gr.top-grid.clientTop+r.height/2-s/2}px;width:${s}px;height:${s}px;pointer-events:none;z-index:5;`; grid.appendChild(q);
    const R=rnd(0,360); q.animate([{ transform:`rotate(${R}deg) scale(.2)`, opacity:0 },{ transform:`rotate(${R}deg) scale(1.12)`, opacity:1, offset:.6 },{ transform:`rotate(${R}deg) scale(1)` }],{ duration:170, delay:i*35, fill:'both', easing:'ease-out' }); }); }
