/* ══ 夢魘米夏的法環／氣浪／眼光（12-18 A.L.「法環跟氣浪都讓程式來跑」）—— 唯一的畫法，葉節點 ══
   立繪與動畫只畫「人」；這裡畫三樣：
   ⚠ 待機時法環位置釘死（只有符文在轉；12-18 A.L.「I的時候法環固定不用動」），眼光跟著頭；動作片要環跟著頭就讓 pose 回 haloMove:true。
     法環＝一圈立著的符文（圓柱面），頭微仰 ⇒ 前緣在上、後緣從後腦後面穿過；符文數＝圓周 ÷ 字寬（半徑變大自動補滿）
     氣浪＝半透明的風勢，一口氣噴出去再散掉
     眼光＝兩眼的紅色微光
   兩張畫布夾著敵人：後面那張畫氣浪＋法環，前面那張畫少量前景氣浪＋眼光。
   ⚠ 數值 P 是 A.L. 在調整頁（ComfyUI-master/tivot_wan/out/ni_aura_demo）提交的那一組，改數值回那一頁調。
   ⚠ 座標一律用「設計稿座標」（調整頁那張 1254×1350 的畫布）；`pose` 給的是待機片框，這裡換算。
   立繪換了站姿：anim.json 的 `aura`＝{ frame（調整頁那個片框在立繪畫布的框，pose 用它換算）, at（法環跟著頭移多少）, ro（法環傾角）, eyes, eyeRo }，全是設計稿座標。
   聖徒尼莫（12-25 A.L.「眼睛改金光 配米夏同款氣浪」）：`aura` 多三格 —— `halo:false`（不畫法環）、`eyeCol:'gold'`（金色眼光）、`wx`（氣浪源頭橫移，設計稿座標）。沒寫＝米夏原樣。
   覺醒安雅（12-30 A.L.「加法環」）：`wind:false`（不要氣浪）、`haloFront:true`（法環畫在人前面 —— 翅膀跟人同一張圖，畫後面會被翅膀蓋掉）、`keep:true`。
   覺醒米夏（12-31 A.L. 在 onewing_halo_demo 提交）：`tl`（前後傾角，負＝從上往下看、近的那半圈在下緣）、`haloSplit:true`（近的半圈畫在人前、遠的半圈畫在人後）。
   接線：enemy.js 的待機 anim.json 寫 `fx:'niAura'` 就啟動；`pose()` 回 null＝正在播別的片（舊攻擊片自己畫了氣浪）⇒ 淡掉。 */
const P={ rr:265, th:1, hx:0, hy:0, tl:0.27, ro:11, rh:26, de:1, r:1, n:36, s:1, o:1.7, ey:1 };
const OY=100, Q=1.336, OX0=137.9-110*Q, OY0=246.9-130*Q;        // 片框 960×960 在設計稿裡的位置與倍率
const HX=OX0+664*Q, HY=OY0+198*Q;                                // 臉的中心
const R=(a,b)=>a+Math.random()*(b-a), PI2=Math.PI*2;
/* 符文＝幾筆直線（0/1/2 的格點），不靠字型 */
const G=['00-02,00-11,11-02','00-02,00-12,12-02','10-12,00-11,11-20','00-02,20-22,00-22','10-12,00-20','00-02,00-11,11-22','00-22,20-02','10-12,01-10,10-21','00-02,20-22,01-21','00-20,00-02,02-22,01-11','10-01,01-12,12-21,21-10','00-02,00-20,20-21,21-01','20-00,00-22,22-02','10-12,01-12,12-21']
  .map(g=>g.split(',').map(s=>[+s[0]/2,+s[1]/2,+s[3]/2,+s[4]/2]));
let SP=null;
const runes=()=>SP||(SP=G.map(g=>{ const t=document.createElement('canvas'); t.width=96; t.height=128; const x=t.getContext('2d'); x.translate(24,24); x.lineCap=x.lineJoin='round';
  /* 光暈用多層粗線疊，不用 ctx.filter（iOS Safari 沒有） */
  for(const [w,al,col] of [[17,.07,'#ff9a2a'],[12,.12,'#ff9a2a'],[8,.22,'#ffb040'],[5.5,.4,'#ffc04d'],[3.4,1,'#fff6d8']]){ x.globalAlpha=al; x.strokeStyle=col; x.lineWidth=w*P.th; x.beginPath(); for(const [a,b,c,d] of g){ x.moveTo(a*48,b*80); x.lineTo(c*48,d*80); } x.stroke(); }
  return t; }));
const at=(p,u)=>{ const z=Math.max(0,Math.min(.9999,u))*(p.length-1), i=z|0, m=z-i, a=p[i], b=p[i+1]; return [a[0]+(b[0]-a[0])*m, a[1]+(b[1]-a[1])*m]; };
function mk(wx){ const L=Math.random()<.5?-1:1, front=Math.random()<.18, low=Math.random()<.5; let x=870+(wx||0)+L*R(-60,110), y=OY+(low?R(1080,1180):R(560,1080)), a=low?(L>0?R(-.3,.05):Math.PI+R(-.05,.3)):(L>0?R(-1.2,-.4):Math.PI+R(.4,1.2));
  const len=R(650,1150)*(front?.7:1), turn=-L*R(1.1,3.2), p=[], N=32; for(let i=0;i<=N;i++){ const u=i/N; p.push([x,y]); a+=turn/N*(.35+1.9*u*u); x+=Math.cos(a)*len/N; y+=Math.sin(a)*len/N; }
  return { p, t:-R(0,.9), d:R(.55,.95), w:R(30,85)*(front?.6:1), front, fl:[0,1,2,3].map(()=>[R(-.42,.42),R(0,.25),R(.6,1)]) }; }
/* 每一幀幾百次，手機最吃這一段（12-29 效能）：曲線取樣直接算在迴圈裡、暫存用同一塊陣列，不逐點配新陣列。畫出來的座標與舊寫法逐點相同。 */
const RQ=new Float64Array(64);
function rib(C,b,s0,s1,wk,off,rise,n){ const p=b.p, L=p.length-1, BW=b.w*wk*1.7; let q=0; C.beginPath();
  for(let i=0;i<=n;i++){ const v=i/n, u=s0+(s1-s0)*v; let z=Math.max(0,Math.min(.9999,u))*L, k=z|0, m=z-k, a=p[k], c=p[k+1]; const x=a[0]+(c[0]-a[0])*m, y=a[1]+(c[1]-a[1])*m;
    z=Math.max(0,Math.min(.9999,u+.015))*L; k=z|0; m=z-k; a=p[k]; c=p[k+1]; let nx=-(a[1]+(c[1]-a[1])*m-y), ny=a[0]+(c[0]-a[0])*m-x; const h=Math.sqrt(nx*nx+ny*ny)||1; nx/=h; ny/=h;
    const w=BW*Math.pow(v,.7)*Math.pow(1-v,.45)/2, e=off*b.w*Math.sin(v*Math.PI), X=x+nx*(e+w), Y=y+ny*(e+w)-rise;
    if(i) C.lineTo(X,Y); else C.moveTo(X,Y); RQ[q++]=x+nx*(e-w); RQ[q++]=y+ny*(e-w)-rise; }
  for(let i=q-2;i>=0;i-=2) C.lineTo(RQ[i],RQ[i+1]); C.closePath(); C.fill(); }
function wave(C,b,A){ const g=b.t/b.d, hd=1-Math.pow(1-Math.min(1,g*1.7),3), tl=Math.pow(g,2.2)*.9, M=Math.min(1,g*9)*Math.pow(1-g,1.1)*P.o*A, sp=1+g*.9, up=g*g*26; if(hd-tl<.03) return;
  const [x0,y0]=at(b.p,tl), [x1,y1]=at(b.p,hd), gr=(a,c)=>{ const z=C.createLinearGradient(x0,y0,x1,y1); z.addColorStop(0,a+'00'); z.addColorStop(.55,a+'88'); z.addColorStop(1,c+'ff'); return z; }, al=v=>{ C.globalAlpha=Math.min(1,v); };
  C.globalCompositeOperation='lighter'; C.fillStyle=gr('#ff9a2a','#ffb84a'); al(.13*M); rib(C,b,tl,hd,2.1*sp,0,up,16); al(.2*M); rib(C,b,tl,hd,1.25*sp,0,up,16); C.fillStyle=gr('#ffc860','#ffe6a6'); al(.26*M); rib(C,b,tl,hd,.6*sp,.08,up,18);
  C.fillStyle=gr('#ffe9b0','#ffffff'); al(.5*M); for(const [e,a,z] of b.fl) rib(C,b,tl+(hd-tl)*a,tl+(hd-tl)*z,.085,e*sp,up,18); }
/* 小尺寸用的符文（逐次減半，直接從 96×128 縮到十幾 px 會碎成雜點）；筆劃先加粗 */
let SPS=null;
const runesS=()=>SPS||(SPS=runes().map(t=>{ let a=t; for(const w of [48,24]){ const b=document.createElement('canvas'); b.width=w; b.height=w*4/3; const x=b.getContext('2d'); x.imageSmoothingQuality='high'; x.globalCompositeOperation='lighter'; x.drawImage(a,0,0,b.width,b.height); if(w===24) x.drawImage(a,0,0,b.width,b.height); a=b; } return a; }));
function halo(C,now,ang,A,ro,U,only){ const sm=!!(U&&U.small), S=sm?runesS():runes(), TH=P.th*((U&&U.th)||1), rx=P.rr, ry=rx*(U&&U.tl!=null?U.tl:P.tl), up=ry>=0, h=(U&&U.rh)||P.rh, pul=(.9+.1*Math.sin(now*3.1))*A, NR=Math.max(8,Math.round(PI2*rx/(h*.92)*P.de));
  C.globalCompositeOperation='lighter'; C.translate(892+P.hx, OY+142+P.hy); C.rotate((ro!=null?ro:P.ro)*Math.PI/180);
  for(const front of only==null?[false,true]:[only]){ const dim=(front?1:.6)*pul;
    for(const y of [h*.72,-h*.72]){ C.beginPath(); C.ellipse(0,y,rx,Math.abs(ry),0,front===up?Math.PI:0,front===up?PI2:Math.PI); for(const [lw,a,col] of [[6,.13,'#ff9a2a'],[2.64,.3,'#ffc04d'],[1.2,.95,'#fff3cc']]){ C.lineWidth=lw*TH; C.globalAlpha=.9*a*dim; C.strokeStyle=col; C.stroke(); } }
    for(let i=0;i<NR;i++){ const t=ang+i/NR*PI2, z=Math.cos(t); if((z>=0)!==front) continue; const sz=h*(1+.12*z), w=sz*.6*z; C.globalAlpha=dim*Math.min(1,Math.abs(z)*3+.25); C.save(); C.translate(rx*Math.sin(t),-ry*z); C.scale(w/48,sz/80); C.drawImage(S[(i*5)%S.length],-48,-64,96,128); C.restore(); }
    for(let i=0;i<8;i++){ const t=ang+(i+.5)/8*PI2, z=Math.cos(t), q=Math.sin(t); if((z>=0)!==front) continue; const x=rx*1.03*q, y=-ry*1.03*z, X=rx*1.2*q, Y=-ry*1.25*z-h*.9, m=Math.hypot(X-x,Y-y)||1, nx=-(Y-y)/m, ny=(X-x)/m;
      for(const [w0,a,col] of [[6,.25,'#ff9a2a'],[2.6,.95,'#ffe9b0']]){ const w=w0*(sm?TH*.7:1); C.globalAlpha=a*dim; C.fillStyle=col; C.beginPath(); C.moveTo(x-(X-x)*.2,y-(Y-y)*.2); C.lineTo(x+(X-x)*.25+nx*w,y+(Y-y)*.25+ny*w); C.lineTo(X,Y); C.lineTo(x+(X-x)*.25-nx*w,y+(Y-y)*.25-ny*w); C.fill(); } } } }
const EYE={ red:[['rgba(255,30,30,1)','rgba(255,20,24,.55)','rgba(255,0,20,0)'],['rgba(255,40,40,.9)','rgba(255,20,24,.55)','rgba(255,0,20,0)'],['rgba(255,200,180,1)','rgba(255,20,24,.55)','rgba(255,0,20,0)']],
  gold:[['rgba(255,196,40,1)','rgba(255,170,20,.55)','rgba(255,150,0,0)'],['rgba(255,190,50,.9)','rgba(255,170,20,.55)','rgba(255,150,0,0)'],['rgba(255,248,210,1)','rgba(255,200,60,.55)','rgba(255,150,0,0)']] };
function eyes(C,now,A,U){ const e=P.ey*A*(.85+.15*Math.sin(now*2.2)), K=EYE[(U&&U.eyeCol)||'red']||EYE.red;
  for(const [x,y] of (U&&U.eyes)||[[857,332],[895,341]]){ C.save(); C.translate(x,y); C.rotate(U&&U.eyeRo!=null?U.eyeRo:.22);
    for(const [r0,sx,sy,al,k,op] of [[5.5,1.1,.8,.6,0,'source-over'],[17,1.5,.6,.3,1,'lighter'],[2.2,1,1,.7,2,'lighter']]){ C.save(); C.globalCompositeOperation=op; C.scale(sx,sy); const z=C.createRadialGradient(0,0,0,0,0,r0); z.addColorStop(0,K[k][0]); z.addColorStop(.35,K[k][1]); z.addColorStop(1,K[k][2]); C.globalAlpha=Math.min(1,al*e); C.fillStyle=z; C.beginPath(); C.arc(0,0,r0,0,7); C.fill(); C.restore(); }
    C.restore(); } }

let run=null;
/* top＝演出窗；img＝底圖元素（後層插在它前面）；pose()→{l,t,w,h,op,head:[dx,dy,deg]}（片框在演出窗內的 px）或 null；low＝低階機：氣浪減半、30fps */
export function start(top, img, pose, low){
  stop(); if(!top||!img) return;
  const mkc=c=>{ const e=document.createElement('canvas'); e.className='ni-aura '+c; e.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;'; return e; }, bk=mkc('back'), ft=mkc('front');
  top.insertBefore(bk,img); const me=run={ bk, ft }, cb=bk.getContext('2d'), cf=ft.getContext('2d'), B=[], N=low?Math.round(P.n/2):P.n; let last=0, ang=0, A=0, lp=null;
  const tick=T=>{ if(run!==me) return; me.raf=requestAnimationFrame(tick); if(low && T-last<30) return;
    const dt=Math.min(.05,(T-last)/1000), now=T/1000; last=T; const p=pose(); if(p) lp=p; A=p?Math.min(1,A+dt/.28):Math.max(0,A-dt/.1);
    if(!p && A<=0){ if(!me.off){ me.off=true; B.length=0; bk.style.display=ft.style.display='none'; } ang+=dt*.7*P.r; return; }   // 正在播別的片（掐住、出手）：淡完就整層收掉，不再每幀清兩張看不見的畫布（12-31 效能）
    if(me.off){ me.off=false; bk.style.display=ft.style.display=''; }
    const W=top.clientWidth, H=top.clientHeight, dpr=Math.min(low?1:1.5,window.devicePixelRatio||1), cw=Math.round(W*dpr), ch=Math.round(H*dpr);
    if(p){ const sib=top.querySelector(':scope > .en-idle'); if(sib && (ft.parentNode!==top || ft.previousElementSibling!==sib)) sib.after(ft); }
    for(const [e,c] of [[bk,cb],[ft,cf]]){ if(e.width!==cw||e.height!==ch){ e.width=cw; e.height=ch; } c.setTransform(1,0,0,1,0,0); c.globalAlpha=1; c.globalCompositeOperation='source-over'; c.clearRect(0,0,cw,ch); }
    ang+=dt*.7*P.r; if(A<=0||!lp){ B.length=0; return; }
    while(B.length<((lp.aura&&lp.aura.wind===false)?0:N)) B.push(mk(lp.aura&&lp.aura.wx)); for(let i=B.length-1;i>=0;i--) if((B[i].t+=dt*P.s)>=B[i].d) B.splice(i,1);
    const kx=lp.w/960/Q*dpr, ky=lp.h/960/Q*dpr, al=A*lp.op, hd=lp.head||[0,0,0], base=c=>c.setTransform(kx,0,0,ky,lp.l*dpr-OX0*kx,lp.t*dpr-OY0*ky), follow=c=>{ c.translate(HX+hd[0]*Q,HY+hd[1]*Q); c.rotate(hd[2]*Math.PI/180); c.translate(-HX,-HY); };
    base(cb); base(cf); for(const b of B) if(b.t>0) wave(b.front?cf:cb,b,al);
    const U=lp.aura; if(!U||U.halo!==false){ for(const [c,only] of U&&U.haloSplit?[[cb,false],[cf,true]]:[[U&&U.haloFront?cf:cb,null]]){ c.save(); if(lp.haloMove) follow(c); if(U&&U.at) c.translate(U.at[0],U.at[1]); halo(c,now,ang,al,U&&U.ro,U,only); c.restore(); } } cf.save(); follow(cf); eyes(cf,now,al,U); cf.restore(); };
  me.raf=requestAnimationFrame(t=>{ last=t; tick(t); }); }
export function stop(){ if(!run) return; cancelAnimationFrame(run.raf); run.bk.remove(); run.ft.remove(); run=null; }
