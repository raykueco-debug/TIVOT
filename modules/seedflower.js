/* ══ 地上妖花（12-15 A.L.，樹寄生龍平台戰 M）══ 圖是 GPT 的 16 格 ×3（resources/effects/seedflower/，tools/anim/groundflower_build.py 出），動態在這裡。葉節點，只 import 種子圖。
   A.L.：「Ｍ是仰天吼 天外射下種子在地長出一株花 帶獨立攻擊圈 沒點掉就會朝viewer噴射花粉造成普通傷害＋數字盤隨機汙損」
   一株：fall（種子從天外射下）→ grow（破土開花）→ idle（帶圈）→ 點掉＝die／圈縮完＝atk（噴花粉）→ die（枯掉縮回地裡） */
import { seedImg } from './seedbloom.js';
const $ = id => document.getElementById(id), TAU = Math.PI*2, rnd = (a,b)=>a+Math.random()*(b-a), cl = v=>Math.max(0,Math.min(1,v));
const DIR='resources/effects/seedflower/', p2=k=>String(k).padStart(2,'0'), IM={ grow:[], idle:[], atk:[], pollen:[] };
/* 站的位置（敵窗比例，y＝石板底）＋框寬／敵窗寬。A.L.：「花注意不要落在龍爪上」「畫面最多兩棵花」⇒ 兩格都在兩隻爪子中間：後一株小、前一株大 */
const SLOTS=[[0.37,0.80,0.40],[0.55,0.905,0.45]], HEAD=0.40;
const CLAW=[[0.03,0.60,0.30,0.79],[0.66,0.64,0.97,0.92]];   // 兩隻爪子佔的地（左上右下）：種子與地裂都避開
let host=null, floor=null, list=[], raf=0, last=0;
export function warm(){ if(IM.grow.length) return; for(const n in IM) for(let k=0;k<16;k++){ const im=new Image(); im.src=`${DIR}${n}_${p2(k)}.webp`; im.decode && im.decode().catch(()=>{}); IM[n].push(im); } }
export const count = () => list.length;
export const full = () => list.filter(o=>o.st!=='die').length>=SLOTS.length;

/* cfg：ringMs:[短,長]、paused()、alive()、onTap(圈元素,k)→這一下打掉幾成（0＝沒反擊到）、band(k)→0 黃 1 橘 2 紅、onHit()、se(鍵) */
export function plant(cfg){
  const top=$('top'); if(!top || full()) return false; warm();
  if(!host || !host.isConnected){ host=document.createElement('div'); host.className='seed-flowers'; host.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:8;overflow:hidden;'; top.appendChild(host); }
  const W=top.clientWidth, H=top.clientHeight, used=list.filter(o=>o.st!=='die').map(o=>o.slot), free=[0,1].filter(k=>!used.includes(k)), slot=free[(Math.random()*free.length)|0];
  const S=W*SLOTS[slot][2], x=W*SLOTS[slot][0], y=H*SLOTS[slot][1], d=Math.min(2,devicePixelRatio||1), c=document.createElement('canvas'), px=Math.min(400,Math.round(S*d));
  c.width=c.height=px; c.style.cssText=`position:absolute;left:${x-S/2}px;top:${y-S*0.93}px;width:${S}px;height:${S}px;z-index:${Math.round(y)};transition:filter .3s linear;`; host.appendChild(c);
  list.push({ c, g:c.getContext('2d'), px, slot, S, x, y, hx:x, hy:y-S*0.93+S*HEAD, st:'fall', t:0, k:0, hp:1, cfg, flip:Math.random()<0.5, shown:'' });
  seedFall(W,H,x,y-S*0.05,cfg); kick(); return true;
}
const BACK=[0.40,0.40];   // 龍身後的發射點（敵窗比例）
function seedFall(W,H,x,y,cfg){   // 種花的那一顆（12-15 A.L.：「種花種子是從龍的身後快速放射射出」）：從龍身後甩出一道弧線，插進地面濺碎石
  const im=seedImg((Math.random()*8)|0), s=W*0.13, X0=W*BACK[0], Y0=H*BACK[1], sd=x<W*0.5?-1:1, cx=x+sd*W*0.34, cy=-H*0.12;
  const w=document.createElement('div'); w.style.cssText='position:absolute;left:0;top:0;width:0;height:0;z-index:999;'; host.appendChild(w);
  w.innerHTML=`<i style="position:absolute;right:0;top:${-s*0.14}px;width:${s*4}px;height:${s*0.28}px;background:linear-gradient(90deg,rgba(230,207,166,0),rgba(240,222,186,.85));border-radius:50%"></i>`;
  if(im && im.naturalWidth){ const q=im.cloneNode(); q.style.cssText=`position:absolute;right:${-s*0.2}px;top:${-s*0.35}px;width:${s}px;height:${s*0.7}px;object-fit:contain;`; w.appendChild(q); }
  const kf=[]; let pa=0; for(let k=0;k<=14;k++){ const u=k/14, v=1-u, px=v*v*X0+2*u*v*cx+u*u*x, py=v*v*Y0+2*u*v*cy+u*u*y; let a=Math.atan2(2*v*(cy-Y0)+2*u*(y-cy),2*v*(cx-X0)+2*u*(x-cx)); while(a-pa>Math.PI) a-=TAU; while(a-pa<-Math.PI) a+=TAU; pa=a;
    kf.push({ transform:`translate(${px}px,${py}px) rotate(${a}rad) scale(${0.5+0.5*u})`, opacity:cl((u-0.06)*8) }); }
  w.animate(kf,{ duration:FALL, easing:'linear', fill:'forwards' }).onfinish=()=>{ w.remove(); cfg.se && cfg.se('land'); chips(x,y,W); };
}
const FALL=340;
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
export function clear(){ if(raf) cancelAnimationFrame(raf); raf=0; list=[]; if(host) host.remove(); host=null; if(floor) floor.remove(); floor=null; document.querySelectorAll('.pollen-fx,.pollen-stain').forEach(e=>e.remove()); }
function kick(){ if(!raf){ last=performance.now(); raf=requestAnimationFrame(tick); } }
function tick(now){ raf=0; if(!host || !host.isConnected){ list=[]; return; } const dt=Math.min(60,now-last); last=now;
  for(const o of list.slice()){ const C=o.cfg; if(o.st!=='die' && !C.alive()) die(o); if(C.paused() && o.st!=='die') continue; o.t+=dt;
    if(o.st==='fall'){ if(o.t>=FALL){ o.st='grow'; o.t=0; C.se && C.se('grow'); } }
    else if(o.st==='grow'){ const k=Math.floor(o.t/58); if(k>=16){ o.st='idle'; o.t=0; ring(o); } else frame(o,'grow',k); }
    else if(o.st==='idle'){ frame(o,'idle',Math.floor(o.t/95)%16); o.k=Math.min(1,o.t/o.ringMs); ringDraw(o); if(o.k>=1){ o.ring.remove(); o.ring=null; o.st='atk'; o.t=0; o.shot=false; } }
    else if(o.st==='atk'){ const k=Math.floor(o.t/62); if(k<=7) frame(o,'atk',k); if(k>=7 && !o.shot){ o.shot=true; spray(o); } if(o.t>7*62+420) frame(o,'atk',Math.min(15,13+Math.floor((o.t-7*62-420)/70))); if(o.t>7*62+420+260) die(o); }
    else if(o.st==='die'){ const k=15-Math.floor((o.t-260)/30); if(k<0){ o.c.remove(); list=list.filter(q=>q!==o); crack(o.x,o.y,o.S,o.flip); } else if(o.t>260) frame(o,'grow',Math.min(15,k)); } }
  if(list.length) kick(); else { host.remove(); host=null; } }

/* 地裂（12-15 A.L.：「種子地裂就算花沒了也要留下」）：花枯掉後原地留下裂開的石板；種子雨打到地上的也留小裂痕。換怪／收場才清 */
function crack(x,y,S,flip){ const top=$('top'), im=IM.grow[0]; if(!top || !im || !im.naturalWidth) return; if(!floor || !floor.isConnected){ floor=document.createElement('div'); floor.className='seed-cracks'; floor.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:7;overflow:hidden;'; top.appendChild(floor); }
  const q=im.cloneNode(); q.style.cssText=`position:absolute;left:${x-S/2}px;top:${y-S*0.93}px;width:${S}px;height:${S}px;${flip?'transform:scaleX(-1);':''}`; floor.appendChild(q);
  const same=[...floor.children].filter(e=>e!==q && e.style.left===q.style.left && e.style.top===q.style.top); same.forEach(e=>e.remove());
  while(floor.children.length>14) floor.firstChild.remove(); }
const onClaw=(x,y)=>CLAW.some(c=>x>c[0] && x<c[2] && y>c[1] && y<c[3]);

/* 種子雨（12-15 A.L.：「龍對天吼以後背後向上射出大量種子 然後雨點般落下 其中一棵長成花」）：
   12-15 再改：「種花種子是從龍的身後快速放射射出 種雨小而快」⇒ up 毫秒內從龍身後（墊在龍圖後面那層）往四周放射射完 → 雨馬上落下，顆粒小、速度快。回傳 {rain, hit}＝雨開始／打到人的毫秒 */
export function rain(cfg){ const app=$('app'), top=$('top'); if(!app || !top) return null; warm();
  const ar=app.getBoundingClientRect(), tr=top.getBoundingClientRect(), w=ar.width, h=ar.height, d=Math.min(2,devicePixelRatio||1), c=document.createElement('canvas'), g=c.getContext('2d'), cg=g;
  c.width=w*d; c.height=h*d; c.className='pollen-fx'; c.style.cssText=`position:fixed;left:${ar.left}px;top:${ar.top}px;width:${w}px;height:${h}px;pointer-events:none;z-index:60;`; document.body.appendChild(c);
  const TX=tr.left-ar.left, TY=tr.top-ar.top, TW=tr.width, TH=tr.height, UP=240, WAIT=420, FALLMS=1050, U=[], R=[];
  const bc=document.createElement('canvas'), bg=bc.getContext('2d'), OX=TW*BACK[0], OY=TH*BACK[1]; bc.width=TW*d; bc.height=TH*d; bc.className='pollen-fx'; bc.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;'; const ei=$('enemyImg'); if(ei) top.insertBefore(bc,ei);   // 墊在龍圖後面＝從身後竄出來
  for(let i=0;i<84;i++){ const a=i/84*TAU*1+rnd(-0.05,0.05), b=-Math.PI/2+(a/TAU-0.5)*Math.PI*1.5; U.push({ t:Math.pow(Math.random(),1.5)*UP, a:b, r0:TW*rnd(.02,.12), v:rnd(3.0,4.8)*TH, s:w*rnd(0.05,0.105), k:(Math.random()*8)|0 }); }
  const near=330, far=260; for(let i=0;i<near+far;i++){ const N=i<near, a=Math.PI/2+rnd(0.10,0.22); let X,Y;
    if(N){ X=w*rnd(-0.05,1.2); Y=h*1.15; } else { do{ X=rnd(0.02,0.98); Y=rnd(0.72,0.95); }while(onClaw(X,Y)); X=TX+TW*X; Y=TY+TH*Y; }
    R.push({ N, t:WAIT+Math.random()*FALLMS, a, X, Y, ms:N ? rnd(95,140) : rnd(120,165), s:w*(N ? rnd(0.02,0.048) : rnd(0.014,0.027)*(0.6+0.6*((Y-TY)/TH))), k:(N ? 8 : 0)+((Math.random()*8)|0), L:h*(N ? 1.35 : 0.75), r:rnd(0,TAU), hit:N && i%8===0, hx:w*rnd(0.05,0.95), hy:h*rnd(0.05,0.95) }); }
  const pre=[]; for(let k=0;k<16;k++){ const im=seedImg(k); if(!im || !im.naturalWidth) continue; const q=document.createElement('canvas'), W2=Math.min(im.naturalWidth,Math.round(w*(k<8?0.17:0.34)*d)); q.width=W2; q.height=Math.round(W2*im.naturalHeight/im.naturalWidth); q.getContext('2d').drawImage(im,0,0,q.width,q.height); pre[k]=q; }
  const draw=(x,y,s,a,k,tl,al,g0)=>{ const g=g0||cg, im=pre[k], q=Math.cos(a), z=Math.sin(a); g.globalAlpha=al; g.fillStyle='#e6cfa6'; g.beginPath(); g.moveTo(x-q*tl,y-z*tl); g.lineTo(x-z*s*0.2,y+q*s*0.2); g.lineTo(x+z*s*0.2,y-q*s*0.2); g.closePath(); g.fill(); g.globalAlpha=1;
    if(im){ const W2=s*1.6, H2=W2*im.height/im.width; g.save(); g.translate(x,y); g.rotate(a); if(q<0) g.scale(1,-1); g.drawImage(im,-W2*0.6,-H2/2,W2,H2); g.restore(); } };
  const t0=performance.now(), END=WAIT+FALLMS+560; let cracks=0;
  (function go(now){ if(!c.isConnected) return; const t=now-t0; if(t>END){ c.remove(); bc.remove(); return; } g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,w,h);
    if(bc.isConnected){ if(t>UP+420) bc.remove(); else { bg.setTransform(d,0,0,d,0,0); bg.clearRect(0,0,TW,TH); for(const u of U){ const e=(t-u.t)/1000; if(e<0 || e>0.42) continue; const r=u.r0+u.v*e; draw(OX+Math.cos(u.a)*r,OY+Math.sin(u.a)*r,u.s*(0.55+1.6*e),u.a,u.k,Math.min(r,TH*0.30),0.5,bg); } } }
    // 遠的整批一次裁在敵窗內，近的不裁（逐顆裁會掉幀）
    for(const pass of [0,1]){ if(!pass){ g.save(); g.beginPath(); g.rect(TX,TY,TW,TH); g.clip(); }
    for(const p of R){ if(p.N!==!!pass) continue; const e=(t-p.t)/p.ms; if(e<0) continue; const q=Math.cos(p.a), z=Math.sin(p.a);
      if(e<=1){ const r=(1-e)*p.L; draw(p.X-q*r,p.Y-z*r,p.s,p.a,p.k,p.s*(p.N?3.2:4.5),p.N?0.3:0.42); }
      else { const v=(t-p.t-p.ms)/260; if(v>1) continue; g.globalAlpha=1-v;
        if(!p.N){ if(!p.done){ p.done=1; if(cracks<5 && p.Y<TY+TH*0.89 && Math.random()<0.06){ cracks++; crack(p.X-TX,p.Y-TY+p.s*0.1,TW*rnd(0.09,0.14),Math.random()<.5); } }
          g.fillStyle='#a59aa0'; for(let k=0;k<5;k++){ const b=-Math.PI*(0.12+0.19*k), r=p.s*(0.3+v*1.5); g.fillRect(p.X+Math.cos(b)*r,p.Y+Math.sin(b)*r*0.8+v*v*p.s,3,3); } }
        else if(p.hit){ g.strokeStyle='#efe0c4'; g.lineWidth=2.2*(1-v)+0.4; for(let k=0;k<8;k++){ const b=p.r+k*TAU/8, r0=p.s*0.1, r1=p.s*(0.3+0.4*((k*37)%10)/10)*(0.5+v); g.beginPath(); g.moveTo(p.hx+Math.cos(b)*r0,p.hy+Math.sin(b)*r0); g.lineTo(p.hx+Math.cos(b)*r1,p.hy+Math.sin(b)*r1); g.stroke(); } }
        g.globalAlpha=1; } } if(!pass) g.restore(); }
    requestAnimationFrame(go); })(t0);
  { const kf=[]; for(let k=0;k<26;k++){ const A=w*0.011; kf.push({ translate:`${rnd(-A,A).toFixed(1)}px ${rnd(-A,A*1.3).toFixed(1)}px` }); } kf.push({ translate:'0 0' }); try{ app.animate(kf,{ duration:FALLMS, delay:WAIT+120, easing:'linear' }); }catch(_){} }
  return { up:UP, rain:WAIT, hit:WAIT+330, plant:30, end:WAIT+FALLMS }; }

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
    q.style.cssText=`position:absolute;left:${r.left-gr.left-grid.clientLeft+r.width/2-s/2}px;top:${r.top-gr.top-grid.clientTop+r.height/2-s/2}px;width:${s}px;height:${s}px;pointer-events:none;z-index:5;opacity:.75;`; grid.appendChild(q);
    const R=rnd(0,360); q.animate([{ transform:`rotate(${R}deg) scale(.2)`, opacity:0 },{ transform:`rotate(${R}deg) scale(1.12)`, opacity:.75, offset:.6 },{ transform:`rotate(${R}deg) scale(1)` }],{ duration:170, delay:i*35, fill:'both', easing:'ease-out' }); }); }
