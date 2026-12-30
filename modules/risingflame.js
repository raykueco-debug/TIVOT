/* 升騰的紫燄氣流＋火花（葉節點，12-30 A.L. 單翼米夏掐脖：「吸血時畫面要有持續升騰紫燄特效」→「比較像無根的火花 紫燄氣流」
   →「要快 要碎 幀要低 要有一點弧度 以畫面中心下方為圓心」）
   risingFlame({ top, front, low, eyes })：畫布塞在 #top 裡（不蓋數字盤）；回傳 stop()（350ms 內淡掉、自己收）。
   · 路徑＝跟目光同一個角度：整片往畫面右上衝、越往前越往上翹一點（A.L.「把紫燄改成跟目光一樣的角度」）；兩側密，臉前面少。
   · 燄＝沿路徑捲動的稜線雜訊（真的燄形），「氣團」經過才燒、再切成碎片 ⇒ 沒有根。
   · 一格一格跳（FPS），不補間。火花＝發光小點拖短尾，走同一組路徑。   · eyes＝[[x,y]…]（#top 座標）：兩眼紅光拖出滑順的光帶（A.L.「幀數高一點 都往人物左眼方向偏上飄 不要閃 參考獵魔鋼彈」「透明度高一點 粗一點」）：
     常亮不閃、都往畫面右上飄、半透明；自己一張畫布、跟螢幕更新率跑，不吃紫燄的 12 幀。 */
const DIR=-.60;   // 目光與紫燄共用的方向：往畫面右上約 34 度
const SPEED=4.6;   // 紫燄與目光共用的速度：每秒跑幾個演出窗寬（A.L.「兩個同樣快 再快一點」；紫燄碎、一格一格跳，看起來比較慢 ⇒ 12-31「要跟赤眼一樣快」再乘 1.5、幀數 12→24）
const FPS=24, T=128, tex=new Float32Array(T*T), rnd=(a,b)=>a+Math.random()*(b-a); let made=false, dot=null, red=null;
function make(){ if(made) return; made=true;
  for(const [g,a] of [[8,.5],[16,.3],[32,.2]]){ const r=Array.from({length:g*g},()=>Math.random()), s=g/T;   // 可接縫的值雜訊
    for(let y=0;y<T;y++) for(let x=0;x<T;x++){ const u=x*s, v=y*s, i=u|0, j=v|0, f=u-i, h=v-j, p=f*f*(3-2*f), q=h*h*(3-2*h), I=(i+1)%g, J=(j+1)%g;
      tex[y*T+x]+=a*((r[j*g+i]*(1-p)+r[j*g+I]*p)*(1-q)+(r[J*g+i]*(1-p)+r[J*g+I]*p)*q); } }
  let lo=9, hi=-9; for(const v of tex){ if(v<lo) lo=v; if(v>hi) hi=v; } for(let k=0;k<tex.length;k++) tex[k]=(tex[k]-lo)/(hi-lo);
  dot=document.createElement('canvas'); dot.width=dot.height=32; const g=dot.getContext('2d'), q=g.createRadialGradient(16,16,0,16,16,16);
  for(const [a,b] of [[0,'#ffffff'],[.16,'#ffd0ff'],[.30,'rgba(205,70,255,.85)'],[.6,'rgba(140,30,255,.28)'],[1,'rgba(120,20,255,0)']]) q.addColorStop(a,b); g.fillStyle=q; g.fillRect(0,0,32,32);
  red=document.createElement('canvas'); red.width=red.height=64; const e=red.getContext('2d'), z=e.createRadialGradient(32,32,0,32,32,32);
  for(const [a,b] of [[0,'#fff2ec'],[.10,'#ff8a78'],[.22,'rgba(255,30,30,.85)'],[.5,'rgba(230,0,20,.30)'],[1,'rgba(200,0,20,0)']]) z.addColorStop(a,b); e.fillStyle=z; e.fillRect(0,0,64,64); }
/* 12-31 效能：取整數＋位元遮罩取代兩次浮點 %（同一個值，快三倍以上） */
const at=(x,y)=>{ const X=Math.floor(x), Y=Math.floor(y), f=x-X, h=y-Y, i=X&127, I=(X+1)&127, a=(Y&127)<<7, J=((Y+1)&127)<<7, p=tex[a+i], q=tex[J+i], m=p+(tex[a+I]-p)*f; return m+(q+(tex[J+I]-q)*f-m)*h; };
const BAND=[[.02,122,28,255,90],[.10,150,40,255,185],[.20,180,62,255,235],[.36,238,132,255,250],[.55,255,238,255,255]], EDGE=.04;   // [起點, r,g,b,a]
const LUT=new Uint8ClampedArray(1024*4);
for(let k=0;k<1024;k++){ const v=k/1023; let c=[110,20,240,0]; for(const b of BAND){ const m=Math.max(0,Math.min(1,(v-b[0])/EDGE)); if(m>0) c=c.map((o,n)=>o+(b[n+1]-o)*m); } LUT.set(c,k*4); }
export function risingFlame({ top, front, low, eyes }){
  make(); const W=top.clientWidth, H=top.clientHeight, s=low ? 3 : 2, w=Math.ceil(W/s), h=Math.ceil(H/s), d=low ? 1 : Math.min(1.5, window.devicePixelRatio||1), c=document.createElement('canvas'), lo=document.createElement('canvas');
  c.className='ground-burst'; c.width=W*d; c.height=H*d; front.after(c); lo.width=w; lo.height=h;
  const g=c.getContext('2d'), lg=lo.getContext('2d'), im=lg.createImageData(w,h), D32=new Uint32Array(im.data.buffer), L32=new Uint32Array(LUT.buffer);
  c.animate([{opacity:0},{opacity:1}],{duration:200});
  const K=240/W, UX=Math.cos(DIR), UY=Math.sin(DIR), ARC=.22/W;   // K＝每 px 幾個雜訊單位；ARC＝往前衝時往上翹多少
  /* 路徑座標：g＝沿著方向走多遠（從演出窗中心算）、c＝橫向哪一道 */
  const pos=(cr,al)=>{ const o=cr-ARC*al*al; return [W/2+UX*al-UY*o, H/2+UY*al+UX*o]; };
  /* 每個像素換成路徑座標：u＝哪一道（橫向）、v＝離圓心多遠、m＝這裡燒不燒得起來 */
  const N=w*h, U=new Float32Array(N), V=new Float32Array(N), M=new Float32Array(N);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const o=y*w+x, X=(x+.5)*s-W/2, Y=(y+.5)*s-H/2, al=X*UX+Y*UY, cr=-X*UY+Y*UX+ARC*al*al, e=Math.min(1,Math.abs(X)/(W*.5));
    U[o]=cr*K+400; V[o]=al*K+400; M[o]=.20*e*e-.30*(1-e)*Math.min(1,Math.max(0,(H*.12-Y)/(H*.25))); }
  const sp=(p,t)=>{ p.c=rnd(-.75,.75)*H; p.a=rnd(-.85,.55)*W; p.t0=t; p.life=rnd(.12,.30); p.v=rnd(.6,1.4)*SPEED*W; p.z=Math.pow(Math.random(),2)*6+3; };
  const S=Array.from({length:low?30:65},()=>{ const p={}; sp(p,0); p.t0=-rnd(0,p.life); return p; });
  /* 眼睛的光帶：從眼睛往右上飄，波紋順著帶子往尾端流，尾端淡掉；另有幾縷細光不斷從帶子上脫開飄走 */
  const EY=(eyes||[]).map(([x,y],i)=>({ x, y, k:i*1.7, B:Array.from({length:low?3:6},(_,n)=>({ p:n/(low?3:6), o:rnd(-1,1), v:rnd(.75,1.15) })) })), ec=EY.length ? document.createElement('canvas') : null, eg=ec && ec.getContext('2d');
  if(ec){ ec.className='ground-burst'; ec.width=W*d; ec.height=H*d; c.after(ec); ec.animate([{opacity:0},{opacity:1}],{duration:200}); }
  const LEN=W*.52, FL=SPEED*W/LEN;   // FL＝光帶上的波紋與粗細每秒跑幾個帶長（與紫燄同速；空間頻率別再調高，60 幀下會看成倒著跑）
  const mid=(E,q,t)=>{ const sw=(Math.sin((q-t*FL)*4.6+E.k)*.034+Math.sin((q-t*FL)*8+E.k*2)*.012)*W*q, lift=-.085*W*q*q; return [E.x+UX*LEN*q-UY*sw, E.y+UY*LEN*q+UX*sw+lift]; };
  /* 粗細：兩組鼓起的節沿光帶往尾端跑，細的地方收到四成、鼓的地方快兩倍 */
  const thick=(q,t,k)=>{ const a=.5+.5*Math.sin((q-t*FL)*7+k), b=.5+.5*Math.sin((q-t*FL)*12+k*3); return .40+1.15*a*a+.40*b*b*b; };
  const band=(E,t,q0,q1,wd,off,col)=>{ const n=22, L=[], R=[]; for(let i=0;i<=n;i++){ const u=i/n, q=q0+(q1-q0)*u, a=mid(E,q,t), b=mid(E,q+.01,t), dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1, e=wd*(q0>0 ? Math.sin(Math.PI*u) : Math.min(1,.55+u*4)*Math.pow(1-u,.85)*thick(u*(q1-q0),t,E.k)), o=off*q; L.push([a[0]-dy/l*(o+e),a[1]+dx/l*(o+e)]); R.push([a[0]-dy/l*(o-e),a[1]+dx/l*(o-e)]); }
    eg.fillStyle=col; eg.beginPath(); L.concat(R.reverse()).forEach((p,i)=>i?eg.lineTo(p[0],p[1]):eg.moveTo(p[0],p[1])); eg.closePath(); eg.fill(); };
  const eyeDraw=()=>{ if(dead || !ec.isConnected) return; requestAnimationFrame(eyeDraw); const t=(performance.now()-T0)/1000; eg.setTransform(d,0,0,d,0,0); eg.clearRect(0,0,W,H);
    for(const E of EY){ const G=(r,g_,b,a)=>{ const z=eg.createLinearGradient(E.x,E.y,E.x+UX*LEN,E.y+UY*LEN); z.addColorStop(0,`rgba(${r},${g_},${b},${a})`); z.addColorStop(.45,`rgba(${r},${g_},${b},${a*.62})`); z.addColorStop(1,`rgba(${r},${g_},${b},0)`); return z; };
      band(E,t,0,1,W*.040,0,G(255,20,36,.20)); band(E,t,0,.94,W*.026,0,G(255,16,32,.34)); band(E,t,0,.80,W*.013,0,G(255,70,70,.50)); band(E,t,0,.55,W*.005,0,G(255,205,195,.70));
      for(const b of E.B){ const q=(b.p+t*FL*b.v)%1.25; if(q>1) continue; band(E,t,q+.001,Math.min(1.15,q+.24),W*.0065*(1-q*.5),b.o*W*.10,`rgba(255,40,50,${(.42*(1-q)*Math.min(1,q*6)).toFixed(3)})`); }
      const R=W*.075; eg.globalAlpha=.85; eg.drawImage(red,E.x-R,E.y-R*.72,R*2,R*1.44); eg.globalAlpha=1; } };
  let dead=false, id=0; const T0=performance.now(), SPD=SPEED*1.5*W*K;   // 燄衝出去的速度（px/秒 × K）
  const draw=()=>{ if(dead || !c.isConnected) return; const t=(performance.now()-T0)/1000, z=t*SPD;
    /* 12-31 效能：打碎先算，剩下兩層稜線就算給到最大也燒不起來的像素直接跳過（稜線最多各加 .492／.13）；整格寫一次 32 位元。畫出來與原寫法逐像素相同（比過 20 萬像素、0 差） */
    const z2=z*.2, z3=z*.12, t11=t*11;
    for(let n=0;n<N;n++){ const u=U[n], q=V[n]-z, pf=(at(u*.26+17, q*.20)-.60+M[n])*2.0; if(pf<=-.2){ D32[n]=0; continue; }
      const k0=at(u*.9+9, (q-z3)*.50), b=(pf<.26?pf:.26)-(k0<.50 ? (.50-k0)*2.6 : 0); if(b+.622<=0){ D32[n]=0; continue; }   // k0＝打碎
      const X=u+(at(u*.3+t11, q*.16)-.5)*11, r1=1-Math.abs(at(X*.95, q*.17)*2-1), e=b+(r1*r1*r1-.40)*.82; if(e+.13<=0){ D32[n]=0; continue; }
      const r2=1-Math.abs(at(X*2.0+31, (q-z2)*.42)*2-1), v=e+(r2-.5)*.26; D32[n]=v<=0 ? 0 : L32[v>=1?1023:(v*1023)|0]; }
    lg.putImageData(im,0,0); g.setTransform(d,0,0,d,0,0); g.globalAlpha=1; g.globalCompositeOperation='source-over'; g.clearRect(0,0,W,H); g.drawImage(lo,0,0,W,H);
    g.globalCompositeOperation='lighter';
    for(const p of S){ let q=t-p.t0; if(q>=p.life){ sp(p,t); q=0; } const u=q/p.life; for(let i=0;i<4;i++){ const [x,y]=pos(p.c,p.a+p.v*(q-i*.010)), r=p.z*(1-u*.5)*(1-i*.2); g.globalAlpha=(1-u*u)*rnd(.6,1)*(1-i*.24); g.drawImage(dot,x-r,y-r,r*2,r*2); } } };
  if(ec) eyeDraw();
  draw(); id=setInterval(draw, 1000/FPS);
  const end=()=>{ if(dead) return; dead=true; clearInterval(id); c.remove(); if(ec) ec.remove(); };
  return ()=>{ for(const e of [c,ec]) if(e) e.animate([{opacity:1},{opacity:0}],{duration:e===ec?70:350,fill:'forwards'});   // 目光當場滅（頭已經被打開了）
    setTimeout(end, 360); }; }
