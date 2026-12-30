/* 紫燄太刀斬下（葉節點，12-30 A.L. 單翼米夏旋身斬：「紫燄太刀斬下用程式跑」）
   flameTachi({ top, front, x, y, ms, fade })：x,y＝舉刀那隻手（#top 座標）。火刀從右上劈過鏡頭前、收在左下，ms 內掃完，再 fade 毫秒燒散。回傳 stop()。
   · 片子裡「舉刀 → 劈完」中間那幾格 A.L. 剪掉了，跳接由刀身與火幕蓋過去 ⇒ fx 的 frame＋ms 要剛好落在劈完那一格（登記表那一列）。
   · 畫布在 #top 裡，不蓋數字盤。顏色與炎翼同一組：紫黑底、洋紅邊、白熱芯，硬邊平塗。 */
const A0=0.22, A1=2.62, seed=k=>{ const v=Math.sin(k*127.1+11.7)*43758.5453; return v-Math.floor(v); }, cl=v=>Math.max(0,Math.min(1,v));
const COL={ rim:'#b026ff', dark:'#1b0446', body:'#6a12d0', hot:'#ee7dff', core:'#ffffff' };
/* 一道沿弧線拖尾的火舌：頭在 a、尾在 a-len，半徑 r、厚 h，尾端撕尖、往外飄 */
function streak(g, a, len, r, h, col, k, T){ const M=14, O=[], I=[];
  for(let i=0;i<=M;i++){ const u=i/M, th=a-len*u, w=Math.sin(Math.PI*Math.min(1,u*3.2+0.18)/2)*Math.pow(1-u,0.8), wob=Math.sin(u*9+k*2.3+T*0.012)*h*0.34*u, ro=r+wob+h*0.9*u*u;
    O.push([Math.cos(th)*(ro+h*w*0.5), Math.sin(th)*(ro+h*w*0.5)]); I.push([Math.cos(th)*(ro-h*w*0.5), Math.sin(th)*(ro-h*w*0.5)]); }
  g.beginPath(); O.concat(I.reverse()).forEach((p,i)=>i ? g.lineTo(p[0],p[1]) : g.moveTo(p[0],p[1])); g.closePath(); g.fillStyle=col; g.fill(); }
/* 刀身：反りのある太刀，刃在前進那一側（+y）；g 已轉到刀的方向 */
function blade(g, L, w, k, T){ const M=26, sori=x=>-L*0.075*Math.sin(Math.PI*x)*1.25, prof=x=>(x<0.86 ? 0.72+0.28*x/0.86 : Math.pow(Math.max(0,1-(x-0.86)/0.14),0.6));
  const lay=(b,f,col,tongue)=>{ const E=[], B=[]; for(let i=0;i<=M;i++){ const x=i/M, X=L*x, c=sori(x), p=prof(x)*w; E.push([X, c+p*f]); const j=tongue ? (i%2 ? 1+tongue*(0.5+0.9*seed(i*3+k+Math.floor(T/42)*7)) : 0.8) : 1; B.push([X-(tongue&&i%2 ? w*0.5 : 0), c-p*b*j]); }
    g.beginPath(); E.concat(B.reverse()).forEach((q,i)=>i ? g.lineTo(q[0],q[1]) : g.moveTo(q[0],q[1])); g.closePath(); g.fillStyle=col; g.fill(); };
  lay(1.25,0.62,COL.rim,1.1); lay(1.0,0.52,COL.dark,0.95); lay(0.55,0.46,COL.body,0.6); lay(0.06,0.42,COL.hot,0); lay(-0.12,0.34,COL.core,0); }
/* 一個時間點的整張畫面（T＝開始後的毫秒）；審閱與自檢也呼叫這一支 */
export function drawTachi(g, W, H, x, y, T, ms, fade){
  const q=cl(T/ms), e=q*(0.62+0.38*q), a=A0+(A1-A0)*e, z=cl((T-ms)/fade), D=Math.hypot(W,H), L=D*(0.66+0.34*e), tail=(0.18+1.75*e)*(1-0.85*z), al=1-z*z;
  g.save(); g.translate(x-W*0.10*e, y+H*0.04*e); g.globalAlpha=al;
  /* 火幕：先鋪一整片紫黑，再疊一道道火舌 —— 掃過去的那一刻人被整個蓋住，跳接就藏在這裡 */
  if(z<0.55){ g.globalAlpha=al*(1-z/0.55); const M=24, R0=L*0.16, len=Math.min(tail,1.5)*(1-z*0.6); g.beginPath(); for(let i=0;i<=M;i++){ const u=i/M, th=a-len*u, r=L*(0.99+0.05*(seed(i+Math.floor(T/42))-0.5)); g.lineTo(Math.cos(th)*r, Math.sin(th)*r); }
    for(let i=M;i>=0;i--){ const u=i/M, th=a-len*u*0.92, r=R0+L*0.55*u*u; g.lineTo(Math.cos(th)*r, Math.sin(th)*r); } g.closePath(); g.fillStyle=COL.dark; g.fill(); g.globalAlpha=al; }
  const N=30, S=[]; for(let k=0;k<N;k++){ const r=L*(0.16+0.86*(k+0.6*seed(k*5))/N); S.push([k, r, L*(0.030+0.045*seed(k*7+1))*(1-0.75*z), tail*(0.55+0.6*seed(k*11+3))]); }
  for(const [k,r,h,l] of S) streak(g, a-z*0.25*seed(k), l*1.06, r+z*L*0.05, h*1.7, COL.rim, k, T);
  for(const [k,r,h,l] of S) streak(g, a-z*0.25*seed(k), l*0.95, r+z*L*0.05, h*1.15, k%3 ? COL.dark : COL.body, k, T);
  for(const [k,r,h,l] of S) if(k%2) streak(g, a-z*0.25*seed(k), l*0.72, r+z*L*0.05, h*0.62, k%4===1 ? COL.hot : COL.body, k+0.4, T);
  for(const [k,r,h,l] of S) if(k%5===2) streak(g, a-z*0.25*seed(k), l*0.5, r+z*L*0.05, h*0.3, COL.core, k+0.4, T);
  if(z<0.6){ g.globalAlpha=al*(1-z/0.6); g.rotate(a); blade(g, L*1.04, H*(0.10+0.09*e), 3, T); }
  g.restore();
  /* 火星：掃過之後往外飛散 */
  if(T>ms*0.5){ const t=(T-ms*0.5)/(ms*0.5+fade); g.fillStyle=COL.rim; for(let k=0;k<46;k++){ const th=A0+(A1-A0)*seed(k*3+2), r=D*(0.18+0.7*seed(k*13+5)), v=D*0.22*t, px=x+Math.cos(th)*r+Math.cos(th+1.1)*v, py=y+Math.sin(th)*r+Math.sin(th+1.1)*v-H*0.1*t, s=W*(0.006+0.014*seed(k*17))*(1-t); if(s<=0.4) continue;
    g.fillStyle=k%3 ? COL.rim : COL.hot; g.beginPath(); g.moveTo(px-s*2.4*Math.cos(th+1.1), py-s*2.4*Math.sin(th+1.1)); g.lineTo(px+s*0.7*Math.sin(th+1.1), py-s*0.7*Math.cos(th+1.1)); g.lineTo(px+s*Math.cos(th+1.1), py+s*Math.sin(th+1.1)); g.lineTo(px-s*0.7*Math.sin(th+1.1), py+s*0.7*Math.cos(th+1.1)); g.closePath(); g.fill(); } } }
export function flameTachi({ top, front, x, y, ms=140, fade=300 }){
  const W=top.clientWidth, H=top.clientHeight, d=Math.min(1.5, window.devicePixelRatio||1), c=document.createElement('canvas');
  c.className='ground-burst'; c.width=W*d; c.height=H*d; front.after(c); const g=c.getContext('2d'); let dead=false, raf=0; const t0=performance.now(), stop=()=>{ dead=true; cancelAnimationFrame(raf); c.remove(); };
  const tick=()=>{ if(dead) return; const T=performance.now()-t0; if(T>ms+fade) return stop(); raf=requestAnimationFrame(tick); g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,c.width,c.height); g.setTransform(d,0,0,d,0,0); drawTachi(g, W, H, x, y, T, ms, fade); };
  tick(); return stop; }
