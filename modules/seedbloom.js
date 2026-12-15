/* ══ 寄生種子（12-15 A.L.，樹寄生龍平台戰 A）══ 全程式畫，沒有素材。葉節點：只 import state。
   A.L.：「吼叫做成A 朝viewer高速射出像子彈一樣的種子」「被命中以後會扣hp 然後每點掉一格數字 演出窗畫面外就會長出荊棘藤蔓
   每點掉一格就長一些 上有花苞 點完最後一格花會完全綻開 下方數字盤被藤蔓綁住 上方攻擊圈也被擋住 打掉下方藤蔓 演出窗的花蔓才會枯掉退出」
   「纏住數字盤 蛛絲規則」（＝enemy.bindBoardShroud：蓋滿、吃點擊、點 10 下才散）。
   階段 phase：null → 'grow'（命中後，一格長一些）→ 'bloom'（清盤＝全開、擋攻擊圈）→ 綁盤打掉 → 'wither'（枯掉縮回畫面外）→ null */
const $ = id => document.getElementById(id), TAU = Math.PI*2, rnd = (a,b)=>a+Math.random()*(b-a), cl = v=>Math.max(0,Math.min(1,v));
let cv=null, cx=null, V=[], phase=null, cur=0, tgt=0, bloom=0, dry=0, left=0, raf=0, last=0, W=0, H=0, onGone=null;
export const active = () => !!phase;
export const blooming = () => phase==='bloom';

/* ── 種子：從嘴裡往鏡頭射（透視：離鏡頭越近越大、越散），打到畫面＝裂痕＋碎屑 ── */
export function shoot(at, ms, hitMs){
  const app=$('app'), top=$('top'); if(!app || !top) return; const ar=app.getBoundingClientRect(), tr=top.getBoundingClientRect();
  const w=ar.width, h=ar.height, dpr=Math.min(2, devicePixelRatio||1), c=document.createElement('canvas'), g=c.getContext('2d');
  c.width=w*dpr; c.height=h*dpr; c.className='seed-fx'; c.style.cssText=`position:fixed;left:${ar.left}px;top:${ar.top}px;width:${w}px;height:${h}px;pointer-events:none;z-index:60;`; document.body.appendChild(c);
  const ox=tr.left-ar.left+tr.width*at[0], oy=tr.top-ar.top+tr.height*at[1], N=34, S=[], fly=190, R=Math.hypot(w,h);
  for(let i=0;i<N;i++){ const a=rnd(0.02,0.98)*Math.PI*1.25-Math.PI*0.12, d=R*rnd(0.25,0.75);   // 大多往下、往兩側散開（鏡頭在龍的下前方）
    S.push({ t:i/N*(ms||480)+rnd(0,14), x:ox+Math.cos(a)*d, y:oy+Math.sin(a)*d, sz:rnd(0.09,0.17)*w, r:rnd(0,TAU), hit:i%3===0, sp:rnd(-9,9) }); }
  const t0=performance.now(), END=(ms||480)+fly+420;
  const seed=(x,y,s,ang,alpha)=>{ g.save(); g.translate(x,y); g.rotate(ang); g.globalAlpha=alpha;   // 一顆：尖頭在前、帶螺紋的硬殼（像彈頭）
    g.beginPath(); g.moveTo(s*0.62,0); g.quadraticCurveTo(s*0.28,-s*0.3,-s*0.3,-s*0.23); g.quadraticCurveTo(-s*0.5,0,-s*0.3,s*0.23); g.quadraticCurveTo(s*0.28,s*0.3,s*0.62,0); g.closePath();
    g.fillStyle='#5a3721'; g.fill(); g.lineWidth=Math.max(1,s*0.045); g.strokeStyle='#1d0f08'; g.stroke(); g.clip();
    g.fillStyle='#9a6a3e'; g.beginPath(); g.ellipse(s*0.05,-s*0.15,s*0.42,s*0.11,0.12,0,TAU); g.fill();
    g.strokeStyle='rgba(29,15,8,.75)'; g.lineWidth=Math.max(1,s*0.03); for(let k=-1;k<3;k++){ g.beginPath(); g.moveTo(-s*0.3+k*s*0.2,-s*0.3); g.lineTo(-s*0.16+k*s*0.2,s*0.3); g.stroke(); }
    g.restore(); };
  const tick=now=>{ if(!c.isConnected) return; const t=now-t0; if(t>END){ c.remove(); return; }
    g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,w,h);
    { const u=cl(t/(ms||480)); if(t<(ms||480)){ const r=w*(0.07+0.05*Math.random()), G=g.createRadialGradient(ox,oy,0,ox,oy,r); G.addColorStop(0,'rgba(214,190,150,.5)'); G.addColorStop(1,'rgba(150,120,84,0)'); g.fillStyle=G; g.beginPath(); g.arc(ox,oy,r,0,TAU); g.fill(); } }   // 嘴邊噴出的木屑粉
    for(const s of S){ const u=(t-s.t)/fly; if(u<0) continue;
      if(u<=1.12){ const z=u*u*u, zp=Math.max(0,u-0.16)**3, x=ox+(s.x-ox)*z, y=oy+(s.y-oy)*z, px=ox+(s.x-ox)*zp, py=oy+(s.y-oy)*zp, sz=3+s.sz*z*1.25, ang=Math.atan2(y-oy,x-ox);
        const nx=-Math.sin(ang), ny=Math.cos(ang); g.globalAlpha=0.42; g.fillStyle='#d9c19a'; g.beginPath(); g.moveTo(px,py); g.lineTo(x+nx*sz*0.2,y+ny*sz*0.2); g.lineTo(x-nx*sz*0.2,y-ny*sz*0.2); g.closePath(); g.fill();   // 曳光
        seed(x,y,sz,ang,1); }
      else if(s.hit){ const v=cl((t-s.t-fly*1.12)/330); g.globalAlpha=1-v; g.strokeStyle='#efe0c4'; g.lineWidth=2.2*(1-v)+0.4;   // 打在鏡頭上：放射裂痕＋飛散的殼屑
        for(let k=0;k<9;k++){ const a=s.r+k*TAU/9+Math.sin(k*7)*0.25, r0=s.sz*0.12, r1=s.sz*(0.35+0.5*((k*37)%10)/10)*(0.5+v); g.beginPath(); g.moveTo(s.x+Math.cos(a)*r0,s.y+Math.sin(a)*r0); g.lineTo(s.x+Math.cos(a)*r1,s.y+Math.sin(a)*r1); g.stroke(); }
        g.fillStyle='#5a3721'; for(let k=0;k<6;k++){ const a=s.r+k*1.1, r=s.sz*(0.2+v*1.5); g.fillRect(s.x+Math.cos(a)*r,s.y+Math.sin(a)*r+v*v*40,4,7); } } }
    g.globalAlpha=1; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}

/* ── 花藤：每條一條折線（從畫面外往裡長），上面記好刺、葉、花苞的位置 ── */
function makeVine(x,y,ang,len,w0){
  const P=[[x,y]], n=34, st=len/n, bend=rnd(-0.035,0.035), wob=rnd(0.05,0.11), ph=rnd(0,TAU); let a=ang;
  for(let i=1;i<=n;i++){ a+=bend+Math.sin(i*0.42+ph)*wob+(i>n*0.75 ? Math.sign(bend||1)*0.11 : 0); x+=Math.cos(a)*st; y+=Math.sin(a)*st; P.push([x,y]); }
  const th=[], lf=[], fl=[];
  for(let i=2;i<n-1;i+=1.35+Math.random()*0.8) th.push({ i, s:Math.random()<0.5?1:-1, l:rnd(0.75,1.25) });
  for(let i=5;i<n-3;i+=rnd(4,7)) lf.push({ i, s:Math.random()<0.5?1:-1, l:rnd(1.3,2.1), a:rnd(0.5,1.0) });
  for(const i of [n*rnd(0.36,0.46), n*rnd(0.66,0.76), n]) fl.push({ i, r:rnd(0.088,0.128)*W*(i===n?1.12:1), a:rnd(0,TAU), d:rnd(0,0.25) });
  return { P, n, w0, th, lf, fl:fl.filter(f=>P[Math.round(f.i)][1]<H*0.74) };   // 花不蓋血條
}
function build(){
  V=[]; const L=Math.min(W,H), add=(x,y,a,l,w)=>V.push(Object.assign(makeVine(x,y,a,l,w),{ at:0 }));
  for(const v of [0.16,0.44,0.70]) add(-W*0.05, H*(v+rnd(-0.05,0.05)), rnd(-0.35,0.35), W*rnd(0.42,0.6), W*0.026);
  for(const v of [0.10,0.38,0.66]) add(W*1.05, H*(v+rnd(-0.05,0.05)), Math.PI+rnd(-0.35,0.35), W*rnd(0.42,0.6), W*0.026);
  for(const u of [0.2,0.5,0.8]) add(W*(u+rnd(-0.07,0.07)), -H*0.06, Math.PI/2+rnd(-0.4,0.4), H*rnd(0.36,0.52), W*0.024);
  V.sort(()=>Math.random()-0.5).forEach((v,i)=>{ v.at=i/V.length*0.42; });   // 先後長出來
}
const mix=(a,b,t)=>`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')})`;
function at(v,i){ const k=Math.min(v.n-1,Math.max(0,Math.floor(i))), f=i-k, a=v.P[k], b=v.P[k+1]; return [a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, Math.atan2(b[1]-a[1],b[0]-a[0])]; }
function petal(r,w){ cx.beginPath(); cx.moveTo(0,0); cx.bezierCurveTo(r*0.25,-w*1.05,r*0.8,-w*1.1,r,-w*0.12); cx.lineTo(r*0.93,0); cx.lineTo(r,w*0.12); cx.bezierCurveTo(r*0.8,w*1.1,r*0.25,w*1.05,0,0); cx.closePath(); }
function flower(x,y,ang,R,grow,b,d){   // b：0 花苞 → 1 全開；d：枯
  const r=R*(0.34+0.66*b)*grow; if(r<1) return; const ol=mix([36,6,14],[34,24,16],d); cx.save(); cx.translate(x,y); cx.lineJoin='round';
  cx.lineWidth=Math.max(1,R*0.03); cx.strokeStyle=ol;
  if(b<0.12){ cx.rotate(ang);   // 花苞：水滴＋綠萼
    petal(r*1.7,r*0.66); cx.fillStyle=mix([122,16,34],[92,66,44],d); cx.fill(); cx.stroke(); petal(r*1.3,r*0.26); cx.fillStyle=mix([206,62,78],[120,90,62],d); cx.fill();
    for(const s of [-1,0,1]){ cx.save(); cx.rotate(s*0.5); petal(r*0.82,r*0.24); cx.fillStyle=mix([74,98,44],[84,70,44],d); cx.fill(); cx.stroke(); cx.restore(); } cx.restore(); return; }
  cx.save(); cx.globalAlpha=0.38; cx.fillStyle='#000'; cx.beginPath(); cx.ellipse(r*0.1,r*0.16,r*0.98,r*0.94,0,0,TAU); cx.fill(); cx.restore();
  cx.rotate(ang+b*0.5);
  const ring=(n,rr,ww,c1,c2,off)=>{ for(let k=0;k<n;k++){ cx.save(); cx.rotate(off+k*TAU/n); petal(rr,ww); cx.fillStyle=c1; cx.fill(); cx.stroke(); cx.save(); cx.clip(); petal(rr*0.72,ww*0.5); cx.fillStyle=c2; cx.fill(); cx.restore(); cx.restore(); } };
  if(d<0.5) ring(5,r*1.08,r*0.2,mix([58,82,38],[84,70,44],d),mix([84,112,52],[96,80,52],d),0.3);
  ring(9,r,r*0.27,mix([84,8,24],[74,54,38],d),mix([122,16,36],[94,70,48],d),0);
  ring(9,r*0.82,r*0.22,mix([112,12,30],[84,62,42],d),mix([150,26,44],[102,76,52],d),0.35);
  ring(8,r*0.6,r*0.18,mix([140,20,40],[96,70,46],d),mix([178,44,58],[114,86,58],d),0.1);
  ring(6,r*0.38,r*0.13,mix([170,36,52],[110,82,56],d),mix([208,84,88],[128,98,68],d),0.4);
  cx.beginPath(); cx.arc(0,0,r*0.13,0,TAU); cx.fillStyle=mix([38,8,14],[40,30,20],d); cx.fill(); cx.fillStyle=mix([226,186,104],[120,96,60],d);   // 暗的花心＋一圈花蕊
  for(let k=0;k<9;k++){ const a=k*TAU/9; cx.beginPath(); cx.arc(Math.cos(a)*r*0.15,Math.sin(a)*r*0.15,r*0.028,0,TAU); cx.fill(); } cx.restore();
}
function drawVine(v,g,b,d){
  const m=v.n*g; if(m<0.6) return; const wd=i=>v.w0*(1-0.62*i/v.n)*Math.min(1,(m-i)/3+0.18)*(1-0.35*d), ol=mix([26,18,12],[30,24,18],d), q=m/Math.max(2,Math.ceil(m*1.5));
  const side=(s,k)=>{ const o=[]; for(let i=0;i<=m+1e-6;i+=q){ const [x,y,a]=at(v,Math.min(i,m)), w=wd(i)*k; o.push([x-Math.sin(a)*w*s,y+Math.cos(a)*w*s]); } return o; };
  const A=side(1,1), B=side(-1,1), body=()=>{ cx.beginPath(); A.forEach((p,i)=>i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1])); for(let i=B.length-1;i>=0;i--) cx.lineTo(B[i][0],B[i][1]); cx.closePath(); };
  cx.lineJoin='round'; cx.strokeStyle=ol; cx.lineWidth=Math.max(1.2,v.w0*0.2);
  for(const t of v.th){ if(t.i>m-0.8) continue; const [x,y,a]=at(v,t.i), w=wd(t.i), L=v.w0*1.25*t.l*cl((m-t.i)/3), n=a+Math.PI/2*t.s;   // 刺：往生長方向勾
    cx.beginPath(); cx.moveTo(x+Math.cos(n)*w*0.6-Math.cos(a)*w*0.75,y+Math.sin(n)*w*0.6-Math.sin(a)*w*0.75); cx.lineTo(x+Math.cos(n)*(w+L)+Math.cos(a)*L*0.45,y+Math.sin(n)*(w+L)+Math.sin(a)*L*0.45); cx.lineTo(x+Math.cos(n)*w*0.6+Math.cos(a)*w*0.75,y+Math.sin(n)*w*0.6+Math.sin(a)*w*0.75); cx.closePath(); cx.fillStyle=mix([196,164,118],[140,120,92],d); cx.fill(); cx.stroke(); }
  for(const t of v.lf){ if(t.i>m-1) continue; const [x,y,a]=at(v,t.i), L=v.w0*t.l*1.5*cl((m-t.i)/4)*(1-0.4*d); cx.save(); cx.translate(x,y); cx.rotate(a+t.s*(t.a+d*0.7)); petal(L,L*0.25); cx.fillStyle=mix([44,64,32],[104,82,48],d); cx.fill(); cx.stroke(); cx.save(); cx.clip(); cx.translate(0,-L*0.2); petal(L,L*0.14); cx.fillStyle=mix([72,96,46],[126,102,62],d); cx.fill(); cx.restore(); cx.restore(); }
  body(); cx.fillStyle=mix([84,62,40],[86,74,58],d); cx.fill(); cx.stroke();
  cx.save(); body(); cx.clip(); cx.lineWidth=v.w0*0.42; cx.strokeStyle=mix([126,98,62],[118,104,84],d); cx.beginPath(); side(0.55,1).forEach((p,i)=>i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1])); cx.stroke(); cx.restore();
  for(const f of v.fl){ if(f.i>m+0.01 && f.i<v.n) continue; if(f.i===v.n && g<0.45) continue; const [x,y,a]=at(v,Math.min(f.i,m-0.01)); flower(x,y,a+(f.i<v.n?0.9:0),f.r,f.i<v.n?cl((m-f.i)/5):cl((g-0.45)/0.4),cl((b-f.d)/(1-0.25)),d); }
}
function fit(){ const top=$('top'); if(!top) return false; W=top.clientWidth; H=top.clientHeight; const d=Math.min(2,devicePixelRatio||1);
  if(!cv || !cv.isConnected){ cv=document.createElement('canvas'); cv.className='seed-vines'; cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:10;'; top.appendChild(cv); cx=cv.getContext('2d'); }   // z10：蓋過攻擊圈（#redDots 9）
  if(cv.width!==Math.round(W*d) || cv.height!==Math.round(H*d)){ cv.width=Math.round(W*d); cv.height=Math.round(H*d); } cx.setTransform(d,0,0,d,0,0); return W>0; }
function kick(){ if(!raf){ last=performance.now(); raf=requestAnimationFrame(tick); } }
function tick(now){ raf=0; if(!cv || !cv.isConnected) return; const dt=Math.min(50,now-last); last=now;
  cur+=(tgt-cur)*Math.min(1,dt/90); if(Math.abs(tgt-cur)<0.002) cur=tgt;
  if(phase==='bloom') bloom=Math.min(1,bloom+dt/700);
  if(phase==='wither'){ dry=Math.min(1,dry+dt/450); if(dry>=1) tgt=0; if(dry>=1 && cur<=0.02){ wipe(); return; } }
  fit(); cx.clearRect(0,0,W,H); for(const v of V) drawVine(v, cl((cur-v.at)/(1-0.42)), bloom, dry);
  if(cur!==tgt || (phase==='bloom'&&bloom<1) || phase==='wither') kick(); }   // 沒在動就不畫（發熱）
function wipe(){ if(raf) cancelAnimationFrame(raf); raf=0; if(cv) cv.remove(); cv=cx=null; V=[]; phase=null; cur=tgt=bloom=dry=0; }

/* 命中：開始寄生。remain＝這一盤還剩幾格（長滿剛好在最後一格）。已經寄生著＝不重來 */
export function infect(remain){ if(phase && phase!=='wither') return false; wipe(); if(!fit()) return false; build(); phase='grow'; left=Math.max(1,remain); cur=0; tgt=0.16; kick(); return true; }
export function tap(){ if(phase!=='grow') return; tgt=Math.min(1, tgt+(1-tgt)/Math.max(1,left)); left--; kick(); }
export function cleared(){ if(phase!=='grow') return false; phase='bloom'; tgt=1; kick(); return true; }
export function wither(){ if(!phase || phase==='wither') return; phase='wither'; kick(); }
export function clear(){ wipe(); document.querySelectorAll('.seed-fx').forEach(e=>e.remove()); }
/* 花藤擋不擋這一點（照畫出來的形狀） */
export function blocks(px,py){ if(phase!=='bloom' || !cv) return false; const d=cv.width/(cv.clientWidth||1); try{ return cx.getImageData(Math.round(px*d),Math.round(py*d),1,1).data[3]>40; }catch(_){ return false; } }

/* 綁數字盤用的藤條圖（蛛絲規則那一套的皮）：畫一次、存成 dataURL */
let strips=null;
export function stripBgs(){ if(strips) return strips; const sv=[cv,cx,W,H]; strips=[];
  for(let k=0;k<8;k++){ const c=document.createElement('canvas'); c.width=900; c.height=110; cv=c; cx=c.getContext('2d'); W=420; H=420;
    for(const [y,a] of (k%2 ? [[40,0.02],[72,-0.02]] : [[55,0]])){ const v=makeVine(-20,y,a,940,17); v.P=v.P.map((p,i)=>[-20+940*i/v.n, y+Math.sin(i*0.5+k*2+y)*9]); v.w0=k%2?13:18; v.n=33; v.fl=[]; const g=0.999; const keep=v.P; v.P=keep; drawVine(Object.assign(v,{ lf:v.lf.filter(()=>Math.random()<0.45) }), g, 0, 0); }
    strips.push(c.toDataURL()); }
  [cv,cx,W,H]=sv; return strips; }
export const CHIPS=['#6f5236','#4e7030','#8a1f38','#c4a476'];
