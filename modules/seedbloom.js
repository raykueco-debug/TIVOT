/* ══ 寄生種子（12-15 A.L.，樹寄生龍平台戰 A）══ 種子、花藤、束藤都是 GPT 的圖，動態是程式（resources/effects/seedbloom/）。葉節點，不 import 別人。
   A.L.：「吼叫做成A 朝viewer高速射出像子彈一樣的種子」「被命中以後會扣hp 然後每點掉一格數字 演出窗畫面外就會長出荊棘藤蔓
   每點掉一格就長一些 上有花苞 點完最後一格花會完全綻開 下方數字盤被藤蔓綁住 上方攻擊圈也被擋住 打掉下方藤蔓 演出窗的花蔓才會枯掉退出」
   「纏住數字盤 蛛絲規則」（＝enemy.bindBoardShroud：蓋滿、吃點擊、點 10 下才散）。
   階段 phase：null → 'grow'（命中後，一格長一些）→ 'bloom'（清盤＝全開、擋攻擊圈）→ 綁盤打掉 → 'wither'（枯掉縮回畫面外）→ null */
const $ = id => document.getElementById(id), TAU = Math.PI*2, rnd = (a,b)=>a+Math.random()*(b-a), cl = v=>Math.max(0,Math.min(1,v));
let cv=null, cx=null, phase=null, cur=0, tgt=0, dry=0, left=0, raf=0, last=0, W=0, H=0;
export const active = () => !!phase;
export const blooming = () => phase==='bloom';
export const holding = () => phase==='grow' || phase==='bloom';   // 蔓生中（還沒枯）：這段期間的 D／M 記帳，枯掉瞬間一次算
export const seedImg = k => shots[k];

/* ── 種子：從嘴裡往鏡頭射（透視：離鏡頭越近越大、越散），打到畫面＝裂痕＋碎屑 ── */
export function shoot(at, ms, hitMs){
  const app=$('app'), top=$('top'); if(!app || !top) return; const ar=app.getBoundingClientRect(), tr=top.getBoundingClientRect();
  const w=ar.width, h=ar.height, dpr=Math.min(2, devicePixelRatio||1), c=document.createElement('canvas'), g=c.getContext('2d');
  c.width=w*dpr; c.height=h*dpr; c.className='seed-fx'; c.style.cssText=`position:fixed;left:${ar.left}px;top:${ar.top}px;width:${w}px;height:${h}px;pointer-events:none;z-index:60;`; document.body.appendChild(c);
  const ox=tr.left-ar.left+tr.width*at[0], oy=tr.top-ar.top+tr.height*at[1], N=190, S=[], fly=115, R=Math.hypot(w,h);
  for(let i=0;i<N;i++){ const a=rnd(0.02,0.98)*Math.PI*1.25-Math.PI*0.12, d=R*rnd(0.25,0.75);   // 大多往下、往兩側散開（鏡頭在龍的下前方）
    S.push({ t:Math.pow(i/N,0.85)*(ms||480)+rnd(0,10), x:ox+Math.cos(a)*d, y:oy+Math.sin(a)*d, sz:(i%9===0?rnd(0.24,0.34):rnd(0.09,0.18))*w, r:rnd(0,TAU), hit:i%2===0, v:(Math.random()*8)|0, sp:rnd(-9,9) }); }
  if(holding()) S.forEach((s,i)=>{ if(i%5<2){ s.x=tr.left-ar.left+tr.width*rnd(0.03,0.97); s.y=tr.top-ar.top+tr.height*rnd(0.04,0.96); s.hit=true; } });   // 有花藤擋著：四成直接打在藤上，打得千瘡百孔
  const t0=performance.now(), END=(ms||480)+fly+420;
  /* 整段掃射期間畫面一直被打得往後震（每 45ms 換一個方向，越到後面越重） */
  { const kf=[], n=Math.round((ms||480)/40); for(let k=0;k<n;k++){ const A=w*(0.008+0.016*k/n); kf.push({ translate:`${rnd(-A,A).toFixed(1)}px ${rnd(-A,A*1.3).toFixed(1)}px` }); } kf.push({ translate:'0 0' }); try{ app.animate(kf,{ duration:(ms||480)+80, easing:'linear' }); }catch(_){} }
  const seed=(x,y,s,ang,k)=>{ const im=shots[k]; if(!im || !im.naturalWidth) return; const w2=s*1.7, h2=w2*im.naturalHeight/im.naturalWidth;   // 尖頭朝右畫的圖，轉到飛的方向；往左飛的上下翻，光才不會倒
    g.save(); g.translate(x,y); g.rotate(ang); if(Math.cos(ang)<0) g.scale(1,-1); g.drawImage(im,-w2*0.6,-h2/2,w2,h2); g.restore(); };
  const tick=now=>{ if(!c.isConnected) return; const t=now-t0; if(t>END){ c.remove(); return; }
    g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,w,h);
    { const u=cl(t/(ms||480)); if(t<(ms||480)){ const r=w*(0.12+0.1*Math.random()), G=g.createRadialGradient(ox,oy,0,ox,oy,r); G.addColorStop(0,'rgba(255,236,196,.85)'); G.addColorStop(0.35,'rgba(214,180,130,.5)'); G.addColorStop(1,'rgba(150,120,84,0)'); g.fillStyle=G; g.beginPath(); g.arc(ox,oy,r,0,TAU); g.fill(); } }   // 嘴邊噴出的木屑粉
    for(const s of S){ const u=(t-s.t)/fly; if(u<0) continue; if(u>1 && !s.p){ s.p=1; if(s.hit) punch(ar.left+s.x-tr.left, ar.top+s.y-tr.top, s.sz*rnd(0.55,0.95)); }
      if(u<=1.12){ const z=u*u*u, zp=Math.max(0,u-0.34)**3, x=ox+(s.x-ox)*z, y=oy+(s.y-oy)*z, px=ox+(s.x-ox)*zp, py=oy+(s.y-oy)*zp, sz=3+s.sz*z*1.25, ang=Math.atan2(y-oy,x-ox);
        const nx=-Math.sin(ang), ny=Math.cos(ang); g.globalAlpha=0.36; g.fillStyle='#e6cfa6'; g.beginPath(); g.moveTo(px,py); g.lineTo(x+nx*sz*0.2,y+ny*sz*0.2); g.lineTo(x-nx*sz*0.2,y-ny*sz*0.2); g.closePath(); g.fill();   // 曳光
        g.globalAlpha=1; seed(x,y,sz,ang,(u<0.72 ? 0 : 8)+s.v); }   // 遠的用側面那 8 顆、衝到鏡頭前換透視那 8 顆
      else if(s.hit){ const v=cl((t-s.t-fly*1.12)/300); g.globalAlpha=1-v; g.strokeStyle='#efe0c4'; g.lineWidth=2.2*(1-v)+0.4;   // 打在鏡頭上：放射裂痕＋飛散的殼屑
        for(let k=0;k<9;k++){ const a=s.r+k*TAU/9+Math.sin(k*7)*0.25, r0=s.sz*0.12, r1=s.sz*(0.35+0.5*((k*37)%10)/10)*(0.5+v); g.beginPath(); g.moveTo(s.x+Math.cos(a)*r0,s.y+Math.sin(a)*r0); g.lineTo(s.x+Math.cos(a)*r1,s.y+Math.sin(a)*r1); g.stroke(); }
        g.fillStyle='#5a3721'; for(let k=0;k<6;k++){ const a=s.r+k*1.1, r=s.sz*(0.2+v*1.5); g.fillRect(s.x+Math.cos(a)*r,s.y+Math.sin(a)*r+v*v*40,4,7); } } }
    g.globalAlpha=1; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}

/* ── 花藤：GPT 的 16 格開花圖（A.L.「用九宮格生演出窗開花的全畫面 16f做兩組 左右翻轉就有四組」）──
   兩組 bloom_a／bloom_b，各再左右翻＝四種，輪著出、不連續重複。第 0～11 格是長藤（每點掉一格往前走一段）、12～15 是花開。
   整格換、不交叉淡化。素材由 tools/anim/seedbloom_build.py 出。 */
const DIR='resources/effects/seedbloom/', p2=k=>String(k).padStart(2,'0'), GROW=11, FULL=15;
const sets={ a:null, b:null }; let cur4=-1, IM=null, flip=false, shown=-1, used=false, born=0;
function load(g){ if(sets[g]) return sets[g]; return sets[g]=Array.from({ length:16 },(_,k)=>{ const im=new Image(); im.src=`${DIR}bloom_${g}_${p2(k)}.webp`; im.decode && im.decode().catch(()=>{}); return im; }); }
export function warm(){ if(cur4<0) cur4=(Math.random()*4)|0; load(cur4&1 ? 'b' : 'a'); if(!vines.length) for(let k=0;k<16;k++){ const im=new Image(); im.src=`${DIR}seed_${p2(k)}.webp`; im.decode && im.decode().catch(()=>{}); shots.push(im); }
  if(!vines.length) for(let k=0;k<16;k++){ const im=new Image(); im.src=`${DIR}vine_${p2(k)}.webp`; vines.push(im); } }   // 換到這隻怪時先載（只載下一次要用的那一組＋束藤）
const vines=[], shots=[];
/* 種子打穿花藤（12-15 A.L.「種要有射穿蔓生的效果 射完又長回去」）：在畫布上挖一個撕裂口，停一下，再從邊緣長回來 */
let holes=[]; const OPEN=480, HEAL=620;
function punch(x,y,r){ if(!holding() || !cv || performance.now()-born<300) return; const n=11; holes.push({ x, y, r:Math.max(9,r), t:performance.now()+rnd(0,90), e:Array.from({ length:n },()=>rnd(0.62,1.2)), a:rnd(0,TAU) }); if(holes.length>90) holes.shift(); kick(); }
function carve(now){ const d=cv.width/(cv.clientWidth||1); cx.setTransform(d,0,0,d,0,0);
  holes=holes.filter(o=>now-o.t<OPEN+HEAL);
  const path=(o,r)=>{ cx.beginPath(); o.e.forEach((e,i)=>{ const a=o.a+i*TAU/o.e.length, q=r*e; cx[i?'lineTo':'moveTo'](o.x+Math.cos(a)*q,o.y+Math.sin(a)*q); }); cx.closePath(); };
  for(const pass of [0,1]) for(const o of holes){ const t=now-o.t; if(t<0) continue; const r=o.r*(t<60 ? t/60 : t<OPEN ? 1 : 1-((t-OPEN)/HEAL)**0.8); if(r<1) continue;
    if(!pass){ cx.globalCompositeOperation='source-atop'; path(o,r*1.13); cx.fillStyle='#e0c89a'; cx.fill(); path(o,r*1.07); cx.fillStyle='#5b3a20'; cx.fill(); }   // 斷口：淺木芯＋深色焦邊
    else { cx.globalCompositeOperation='destination-out'; path(o,r); cx.fill(); } }
  cx.globalCompositeOperation='source-over'; }
function fit(){ const top=$('top'); if(!top) return false; W=top.clientWidth; H=top.clientHeight; const d=Math.min(2,devicePixelRatio||1);
  if(!cv || !cv.isConnected){ cv=document.createElement('canvas'); cv.className='seed-vines'; cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:10;transition:filter .42s linear;'; top.appendChild(cv); cx=cv.getContext('2d',{ willReadFrequently:true }); shown=-1; }   // z10：蓋過攻擊圈（#redDots 9）
  if(cv.width!==Math.round(W*d) || cv.height!==Math.round(H*d)){ cv.width=Math.round(W*d); cv.height=Math.round(H*d); shown=-1; } return W>0; }
function kick(){ if(!raf){ last=performance.now(); raf=requestAnimationFrame(tick); } }
function draw(k){ if(k===shown) return; const im=IM && IM[k]; if(!im || !im.complete || !im.naturalWidth) return; shown=k;
  cx.setTransform(1,0,0,1,0,0); cx.clearRect(0,0,cv.width,cv.height); if(flip) cx.setTransform(-1,0,0,1,cv.width,0); cx.drawImage(im,0,0,cv.width,cv.height); }
function tick(now){ raf=0; if(!cv || !cv.isConnected) return; const dt=Math.min(60,now-last); last=now;
  if(phase==='wither'){ dry+=dt; if(dry>380) cur=Math.max(-1,cur-dt/34); if(cur<=-1){ wipe(); return; } }   // 先枯成褐色，再一格格縮回畫面外
  else if(cur<tgt) cur=Math.min(tgt,cur+dt/(phase==='bloom' ? 75 : 55));
  fit(); const hot=holes.length; if(hot) shown=-1; if(cur>=0) draw(Math.min(FULL,Math.floor(cur+1e-6))); if(hot) carve(now);
  if(cur<tgt || phase==='wither' || shown<0 || hot) kick(); }   // 沒在動就不畫（發熱）
function wipe(){ if(raf) cancelAnimationFrame(raf); raf=0; if(cv) cv.remove(); holes=[]; cv=cx=null; IM=null; phase=null; cur=tgt=dry=0; shown=-1; document.body.classList.remove('seed-on'); }

/* 命中：開始寄生。remain＝這一盤還剩幾格（長滿剛好在最後一格）。已經寄生著＝不重來 */
export function infect(remain){ if(phase && phase!=='wither') return false; wipe(); if(!fit()) return false; if(used) cur4=(cur4+1+((Math.random()*3)|0))%4; else if(cur4<0) cur4=(Math.random()*4)|0; used=true; IM=load(cur4&1 ? 'b' : 'a'); flip=cur4>1;
  phase='grow'; born=performance.now(); left=Math.max(1,remain); cur=0; tgt=0.5; setTimeout(()=>{ load('a'); load('b'); },1500); document.body.classList.add('seed-on'); kick(); return true; }
export function tap(){ if(phase!=='grow') return false; tgt=Math.min(GROW, tgt+(GROW-tgt)/Math.max(1,left)); left--; kick(); return true; }
/* 長藤期間又被打中（A／D／M）：一次跳兩格（A.L. 12-15）。n＝這一盤幾格。剛寄生的那一發不算 */
export function surge(n){ if(phase!=='grow' || performance.now()-born<300) return false; tgt=Math.min(GROW, tgt+2*GROW/Math.max(1,n)); kick(); return true; }
export function cleared(){ if(phase!=='grow') return false; phase='bloom'; tgt=FULL; kick(); return true; }
export function wither(){ if(!phase || phase==='wither') return; phase='wither'; dry=0; tgt=0; if(cv) cv.style.filter='sepia(.75) saturate(.45) brightness(.62)'; kick(); }
export function clear(){ wipe(); document.querySelectorAll('.seed-fx').forEach(e=>e.remove()); }
/* 花藤擋不擋這一點（照畫出來的形狀） */
export function blocks(px,py){ if(!holding() || !cv) return false; const d=cv.width/(cv.clientWidth||1); try{ return cx.getImageData(Math.round(px*d),Math.round(py*d),1,1).data[3]>40; }catch(_){ return false; } }

/* 綁數字盤：16 段束藤圖 ×（左右、上下翻）＝64 種（A.L.「16格生素材拼 上下左右翻轉就有四倍可以用」）。洗牌發，一盤之內不重複 */
export function vineDeck(){ const D=[]; for(let k=0;k<64;k++) D.push({ src:`${DIR}vine_${p2(k&15)}.webp`, sx:k&16?-1:1, sy:k&32?-1:1, r:Math.random()+((k>>4)*0.25) }); return D.sort((a,b)=>a.r-b.r); }
export const CHIPS=['#6f5236','#4b3a28','#8a1f2a','#c4a476'];
