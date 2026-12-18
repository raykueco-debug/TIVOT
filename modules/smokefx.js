/* 煙塵團的共用畫布（效能副理 12-04，王座徘徊者 M 的煙塵風暴）
   取代 enemy.js 裡 dustRush／groundDust／topSmoke 那三種「每一團一個 <i class=fx-smoke>（filter:blur(7px)）＋WAAPI」的寫法：
   一層 z 一張畫布、一支 rAF 畫全部；模糊預烘在貼圖裡（不再逐幀逐團算 blur）。
   ⚠ 參數的抽法（Math.random 的次數與順序）、關鍵影格、曲線照抄 DOM 版 —— 外觀要一樣，差的只有畫法。
   ⚠ WAAPI 的 `easing` 選項是套在整段 iteration 上，關鍵影格之間是線性：這裡照那個語意算（不是逐段套曲線）。
   12-18（A.L.「查所有固定演出的煙霧都改成畫布」）：enemy.js 的七種 DOM 煙（地面揚塵、上緣落煙、爆煙、煙塵風暴、毒氣團、火燒過的黑煙、香爐煙）全部改走這裡；
   模糊照 DOM 版「固定 px ÷ 團寬」換成比例（bf）烘進貼圖 —— CSS 的 blur 是套在元素本身、跟著 transform 一起放大，所以比例才對得上。 */

const DPR_MAX=2;

/* ── CSS cubic-bezier ─────────────────────────────────────────── */
const bezCache=new Map();
function bezier(x1,y1,x2,y2){
  const k=x1+','+y1+','+x2+','+y2; if(bezCache.has(k)) return bezCache.get(k);
  const bx=t=>3*(1-t)*(1-t)*t*x1+3*(1-t)*t*t*x2+t*t*t, by=t=>3*(1-t)*(1-t)*t*y1+3*(1-t)*t*t*y2+t*t*t;
  const f=x=>{ if(x<=0) return 0; if(x>=1) return 1; let t=x;
    for(let i=0;i<8;i++){ const d=(bx(t+1e-4)-bx(t))/1e-4 || 1; t-=(bx(t)-x)/d; t=Math.min(1,Math.max(0,t)); } return by(t); };
  bezCache.set(k,f); return f;
}

/* ── 貼圖 ──────────────────────────────────────────────────────
   煙團：等同 `.fx-smoke`（border-radius:50%＋radial-gradient 預設 farthest-corner＋filter:blur(7px)）。
   B＝元素盒的邊長（貼圖像素），模糊照「7px ÷ 平均團寬 ≈ 0.1」烘進去，四周留白讓模糊不被切掉。 */
const B=128;
const sprites=new Map();
/* rgb：一個 'r,g,b'（每一站同色）或每一站各自的 'r,g,b' 陣列；stops＝[α, 位置, α, 位置…]；bf＝模糊半徑÷團寬（預設 0.1，量化到 0.01） */
function puffSprite(rgb, stops, bf){
  bf=Math.round(Math.min(0.3, Math.max(0.02, bf||0.1))*100)/100;
  const key=[].concat(rgb).join(';')+'|'+stops.join(',')+'|'+bf; let c=sprites.get(key); if(c) return c;
  const BLUR=B*bf, PAD=Math.ceil(BLUR*2.5);
  c=document.createElement('canvas'); c.width=c.height=B+PAD*2; c._pad=PAD; const g=c.getContext('2d');
  try{ g.filter=`blur(${BLUR}px)`; }catch(_){}   // Safari 18 以前沒有 ctx.filter：退回不模糊（漸層本身已是軟邊）
  const R=B/2*Math.SQRT2;
  /* 先畫到一張沒模糊的暫存（裁成圓），再整張模糊貼上 —— 等同 CSS 的「先裁圓角、再套 filter」 */
  const t=document.createElement('canvas'); t.width=t.height=B; const tg=t.getContext('2d');
  tg.beginPath(); tg.arc(B/2,B/2,B/2,0,6.2832); tg.clip();
  const tgr=tg.createRadialGradient(B/2,B/2,0,B/2,B/2,R);
  for(let i=0;i<stops.length;i+=2) tgr.addColorStop(stops[i+1], `rgba(${Array.isArray(rgb)?rgb[i/2]:rgb},${stops[i]})`);
  tg.fillStyle=tgr; tg.fillRect(0,0,B,B);
  g.drawImage(t, PAD, PAD);
  sprites.set(key,c); return c;
}
/* 風痕：linear-gradient(90deg, C 0 → C .7 @60% → (235,225,205,.85))，兩端圓角。拉長貼上（長寬逐條不同）。 */
function streakSprite(rgb){
  const key='streak|'+rgb; let c=sprites.get(key); if(c) return c;
  c=document.createElement('canvas'); c.width=256; c.height=8; const g=c.getContext('2d');
  const gr=g.createLinearGradient(0,0,256,0);
  gr.addColorStop(0,`rgba(${rgb},0)`); gr.addColorStop(0.6,`rgba(${rgb},.7)`); gr.addColorStop(1,'rgba(235,225,205,.85)');
  g.fillStyle=gr; g.beginPath();
  if(g.roundRect) g.roundRect(0,0,256,8,4); else g.rect(0,0,256,8);
  g.fill(); sprites.set(key,c); return c;
}

/* ── 畫布層與迴圈 ─────────────────────────────────────────────
   一個 host（#top）× 一個 z ＝ 一張畫布。全部空了就收掉畫布、停 rAF。 */
const layers=[];   // { host, z, cv, ctx, list }
let raf=0;
function layerOf(host, z){
  let L=layers.find(l=>l.host===host && l.z===z);
  if(L && L.cv.isConnected) return L;
  if(L) layers.splice(layers.indexOf(L),1);
  const cv=document.createElement('canvas'); cv.className='smoke-cv';
  cv.style.cssText=`position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:${z};`;
  host.appendChild(cv); L={ host, z, cv, ctx:cv.getContext('2d'), list:[] }; layers.push(L); return L;
}
function lerpKf(kf, p){
  let i=0; while(i<kf.length-2 && p>kf[i+1].o) i++;
  const a=kf[i], b=kf[i+1], u=b.o>a.o ? Math.min(1,Math.max(0,(p-a.o)/(b.o-a.o))) : 1, m=(x,y)=>x+(y-x)*u;
  return { x:m(a.x,b.x), y:m(a.y,b.y), s:m(a.s,b.s), op:m(a.op,b.op) };
}
function tick(){
  raf=0; const now=performance.now();
  for(let li=layers.length-1; li>=0; li--){ const L=layers[li];
    if(!L.cv.isConnected){ layers.splice(li,1); continue; }
    L.list=L.list.filter(p=>now < p.t0+p.delay+p.life);
    if(!L.list.length){ L.cv.remove(); layers.splice(li,1); continue; }
    const W=L.host.clientWidth, H=L.host.clientHeight, dpr=Math.min(DPR_MAX, window.devicePixelRatio||1);
    const cw=Math.round(W*dpr), ch=Math.round(H*dpr), g=L.ctx;
    if(L.cv.width!==cw || L.cv.height!==ch){ L.cv.width=cw; L.cv.height=ch; }
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,cw,ch);
    for(const p of L.list){ const a=now-p.t0-p.delay; if(a<0) continue;   // fill:backwards 那一段＝第一格（透明度 0），不畫
      const k=lerpKf(p.kf, p.ease(Math.min(1, a/p.life))); if(k.op<=0.003) continue;
      g.globalAlpha=Math.min(1,k.op);
      if(p.streak){ /* rotate(deg) translateX(x) scaleX(s)，原點在左緣中線 */
        g.setTransform(dpr,0,0,dpr,0,0); g.translate(p.ox,p.oy); g.rotate(p.rot); g.translate(k.x,0); g.scale(k.s,1);
        g.drawImage(p.spr, 0, -p.h/2, p.w, p.h);
      } else { /* translate(x,y) scale(s)，原點在盒中心 */
        const w=p.w*k.s, h=p.h*k.s, cx=p.cx+k.x, cy=p.cy+k.y, sx=w/B, sy=h/B, PAD=p.spr._pad||0;
        g.setTransform(dpr,0,0,dpr,0,0);
        g.drawImage(p.spr, cx-w/2-PAD*sx, cy-h/2-PAD*sy, w+PAD*2*sx, h+PAD*2*sy);
      }
    }
    g.globalAlpha=1;
  }
  if(layers.length) raf=requestAnimationFrame(tick);
}
function add(host, z, parts){ const L=layerOf(host, z); L.list.push(...parts); if(!raf) raf=requestAnimationFrame(tick); }

/* ── 三種效果（參數照抄 enemy.js 的 DOM 版）──────────────────── */

/* 襲向鏡頭的煙塵風暴：從 (ox,oy) 往四周噴煙塵團＋風痕，越飛越快越大。 */
export function dustRush(top, ox, oy, f){
  const W=top.clientWidth, H=top.clientHeight, C=(f.col||[168,146,116]).join(','), N=f.n||26, S=f.streaks||16, ms=f.ms||520;
  const R=Math.hypot(W,H), now=performance.now(), spr=puffSprite(C,[.9,0,.6,.42,0,.70]), ease=bezier(.55,0,.85,.55), parts=[];
  for(let k=0;k<N;k++){ const sz=W*(0.12+Math.random()*0.14);
    const ang=Math.random()*6.283, dist=R*(0.55+Math.random()*0.45), tx=Math.cos(ang)*dist, ty=Math.sin(ang)*dist*0.75+H*0.12, life=ms*(0.75+Math.random()*0.5), delay=Math.random()*90;
    const s2=4+Math.random()*2;
    parts.push({ t0:now, delay, life, ease, spr, w:sz, h:sz, cx:ox, cy:oy,
      kf:[{o:0,x:0,y:0,s:.3,op:0},{o:.18,x:tx*0.12,y:ty*0.12,s:1,op:.85},{o:1,x:tx,y:ty,s:s2,op:0}] }); }
  const sspr=streakSprite(C), sease=bezier(.5,0,.9,.6);
  for(let k=0;k<S;k++){ const ang=Math.random()*6.283, len=W*(0.12+Math.random()*0.16), th=2+Math.random()*3;
    const dist=R*(0.5+Math.random()*0.4), life=ms*(0.5+Math.random()*0.3), delay=Math.random()*110;
    parts.push({ t0:now, delay, life, ease:sease, spr:sspr, streak:true, ox, oy, rot:ang, w:len, h:th,
      kf:[{o:0,x:W*0.04,y:0,s:.3,op:0},{o:.25,x:dist*0.2,y:0,s:1,op:.9},{o:1,x:dist,y:0,s:2.4,op:0}] }); }
  add(top, 8, parts);
}

/* 振翅揚塵：地面線 gy 上、從 ox 往左右兩邊貼地吹開。 */
export function groundDust(top, ox, gy, f){
  const W=top.clientWidth, H=top.clientHeight, C=(f.col||[176,160,138]).join(','), N=f.n||22, ms=f.ms||1100, sp=f.spread||0.55, SZ=f.size||1, RI=f.rise!=null?f.rise:1;   // size／rise 照 DOM 版（12-18 補）
  const now=performance.now(), spr=puffSprite(C,[.85,0,.55,.45,0,.72], 7/(W*0.13*SZ)), ease=bezier(.15,.7,.35,1), parts=[];
  for(let k=0;k<N;k++){ const side=k%2?1:-1, sz=W*(0.08+Math.random()*0.1)*SZ;
    const left=ox-sz/2+side*W*0.03*Math.random(), h=sz*0.7, topY=gy-sz*0.6;
    const dist=W*sp*(0.45+Math.random()*0.55), rise=-H*(0.02+Math.random()*0.07)*RI, life=ms*(0.75+Math.random()*0.5), delay=Math.random()*90;
    parts.push({ t0:now, delay, life, ease, spr, w:sz, h, cx:left+sz/2, cy:topY+h/2,
      kf:[{o:0,x:0,y:0,s:.4,op:0},{o:.15,x:side*dist*0.25,y:rise*0.2,s:1.1,op:.9},{o:1,x:side*dist,y:rise,s:2.2,op:0}] }); }
  add(top, 6, parts);
}

/* 上緣落煙：敵人區上緣 ox 附近噴一排煙往下垂。 */
export function topSmoke(top, ox, f){
  const W=top.clientWidth, H=top.clientHeight, C=(f.col||[150,140,128]).join(','), N=f.n||24, ms=f.ms||1600, sp=f.spread||0.7;
  const now=performance.now(), spr=puffSprite(C,[.9,0,.6,.45,0,.72]), ease=bezier(.2,.7,.4,1), parts=[];
  for(let k=0;k<N;k++){ const sz=W*(0.14+Math.random()*0.14), x=ox+(Math.random()-0.5)*W*sp;
    const fall=H*(0.12+Math.random()*0.22), drift=(Math.random()-0.5)*W*0.12, life=ms*(0.7+Math.random()*0.6), delay=Math.random()*140;
    parts.push({ t0:now, delay, life, ease, spr, w:sz, h:sz, cx:x, cy:-sz*0.55+sz/2,
      kf:[{o:0,x:0,y:0,s:.5,op:0},{o:.15,x:drift*0.3,y:fall*0.25,s:1.2,op:.95},{o:1,x:drift,y:fall,s:2.4,op:0}] }); }
  add(top, 7, parts);
}


/* 爆煙（enemy.js smokeBurst，裂肉獸）：從 (ox,oy) 炸開、整個敵人區罩住再慢慢散。 */
export function smokeBurst(top, ox, oy, f){
  const W=top.clientWidth, H=top.clientHeight, C=(f.col||[214,222,214]).join(','), N=f.n||34, ms=f.ms||2600;
  const now=performance.now(), spr=puffSprite(C,[.95,0,.7,.45,0,.72], 7/(W*0.33)), ease=bezier(0,0,.58,1), parts=[];
  for(let k=0;k<N;k++){ const sz=W*(0.22+Math.random()*0.22);
    const ang=Math.random()*6.283, dist=Math.sqrt(Math.random())*Math.max(W,H)*0.55, tx=Math.cos(ang)*dist, ty=Math.sin(ang)*dist*0.8-H*0.05, life=ms*(0.8+Math.random()*0.4);
    parts.push({ t0:now, delay:0, life, ease, spr, w:sz, h:sz, cx:ox, cy:oy,
      kf:[{o:0,x:0,y:0,s:.3,op:0},{o:.12,x:tx*0.7,y:ty*0.7,s:1.6,op:1},{o:.55,x:tx,y:ty,s:2.3,op:.95},{o:1,x:tx*1.1,y:ty*1.1-40,s:2.8,op:0}] }); }
  add(top, 8, parts);
}

/* 毒氣團（enemy.js gasPuffs，骨蕨懸刺者）：從嘴 (ox,oy) 往下噴、邊走邊脹。op＝第二格的不透明度（dim）。 */
export function gasPuffs(top, ox, oy, rgb, n, op){
  const W=top.clientWidth, H=top.clientHeight, C=(rgb||[132,178,70]).join(',');
  const now=performance.now(), spr=puffSprite(C,[.92,0,.65,.45,0,.72], 7/(W*0.15)), ease=bezier(.25,.6,.4,1), parts=[];
  for(let k=0;k<n;k++){ const sz=W*(0.10+Math.random()*0.10);
    const ang=(Math.random()-0.5)*1.3, dist=(H-oy)+H*(0.1+Math.random()*0.5), tx=Math.sin(ang)*dist, ty=Math.cos(ang)*dist, life=900+Math.random()*700, delay=Math.random()*160;
    parts.push({ t0:now, delay, life, ease, spr, w:sz, h:sz, cx:ox, cy:oy,
      kf:[{o:0,x:0,y:0,s:.35,op:0},{o:.18,x:tx*0.25,y:ty*0.25,s:1.4,op:op},{o:1,x:tx,y:ty,s:3.6,op:0}] }); }
  add(top, 10, parts);
}

/* 火燒過的地方冒一縷黑煙（enemy.js spawnFlame）：.fx-smoke 預設的深褐漸層、z9。 */
export function burnSmoke(top, x, y){
  const ss=60+Math.random()*70, sl=1400+Math.random()*900, dx=Math.random()*60-30, rise=120+Math.random()*120;
  const spr=puffSprite(['26,22,20','40,34,30','40,34,30'],[.85,0,.55,.45,0,.72], 7/95);
  add(top, 9, [{ t0:performance.now(), delay:0, life:sl, ease:bezier(0,0,.58,1), spr, w:ss, h:ss, cx:x, cy:y,
    kf:[{o:0,x:0,y:0,s:.5,op:0},{o:.2,x:dx*0.3,y:-20,s:1,op:.75},{o:1,x:dx,y:-rise,s:2.2,op:0}] }]);
}

/* 香爐煙（enemy.js spawnCenserSmoke）：疊在攻擊圈之上（盤面那一層、z10），淡入→停留→慢慢擴散淡出。位置大小照 DOM 版的百分比（寬高都對 host 寬）。 */
export function censer(host, fx){
  const W=host.clientWidth, H=host.clientHeight, T=(fx && fx.ms) || 5000, n=(fx && fx.n) || 9, now=performance.now(), parts=[];
  const spr=puffSprite(['205,200,190','180,175,165','160,155,148','160,155,148'],[.92,0,.75,.35,.35,.6,0,.72], 5/(W*0.49)), ease=bezier(0,0,.58,1);
  for(let i=0;i<n;i++){ const sz=(34+Math.random()*30)/100*W, x=Math.random()*100/100*W, y=(10+Math.random()*75)/100*H, d=Math.random()*180;
    const dx=+(Math.random()*40-20).toFixed(0), dy=+(-20-Math.random()*30).toFixed(0);
    parts.push({ t0:now, delay:d, life:T, ease, spr, w:sz, h:sz, cx:x, cy:y,
      kf:[{o:0,x:0,y:0,s:.6,op:0},{o:.08,x:0,y:0,s:1,op:1},{o:.7,x:dx*0.5,y:dy*0.5,s:1.1,op:.95},{o:1,x:dx,y:dy,s:1.35,op:0}] }); }
  add(host, 10, parts);
}
