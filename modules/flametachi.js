/* 紫燄太刀斬下（葉節點，12-30 A.L. 單翼米夏旋身斬：「紫燄太刀斬下用程式跑」）
   flameTachi({ top, front, ms, fade })：火刀由一點鐘方向斜劈到七點鐘，ms 內劈完，再 fade 毫秒燒散。回傳 stop()。
   · 片子裡「舉刀 → 劈完」中間那幾格 A.L. 剪掉了，跳接由刀身與火幕蓋過去 ⇒ fx 的 frame＋ms 要剛好落在劈完那一格（登記表那一列）。
   · 畫布在 #top 裡，不蓋數字盤。顏色與炎翼同一組：紫黑底、洋紅邊、白熱芯，硬邊平塗。 */
const seed=k=>{ const v=Math.sin(k*127.1+11.7)*43758.5453; return v-Math.floor(v); }, cl=v=>Math.max(0,Math.min(1,v));
const COL={ rim:'#b026ff', dark:'#1b0446', body:'#6a12d0', hot:'#ee7dff', core:'#ffffff' };
/* 刀路（A.L. 12-30「大約是由一點到七點方向斬下」）：演出窗正中、一點→七點那條斜線，往刃口那側（四點鐘方向）微鼓成弧；中段離鏡頭最近所以最寬。
   at(u,p)：進度 u（0＝一點、1＝七點）、橫向 p（1＝刃口那側、0＝刀背那側）的位置 —— 刀身、火幕、火舌全部問這一支。 */
const SN=0.5, CS=Math.sqrt(3)/2;
function path(W, H){ const R=H*0.80, B=H*0.62; return { R, at:(u,p)=>{ const v=cl(u), k=(u*2-1)*R, o=Math.sin(Math.PI*v)*H*0.10+(p-0.62)*B*(0.10+0.90*Math.pow(Math.sin(Math.PI*v),0.8)); return [W/2-SN*k+CS*o, H/2+CS*k+SN*o]; } }; }
/* 一道火舌：頭在進度 e、沿刀路往回拖 len，橫向位置 p，厚 h，兩端收尖、尾巴往刀背那側飄 */
function streak(g, Q, e, len, p, h, col, k, T){ const M=14, O=[], I=[];
  for(let i=0;i<=M;i++){ const u=i/M, w=Math.sin(Math.PI*Math.min(1,u*3.2+0.18)/2)*Math.pow(1-u,0.8), off=(Math.sin(u*9+k*2.3+T*0.012)*0.34*u-1.1*u*u)*h, [x,y]=Q.at(e-len*u,p);
    O.push([x+CS*(off+h*w/2), y+SN*(off+h*w/2)]); I.push([x+CS*(off-h*w/2), y+SN*(off-h*w/2)]); }
  g.beginPath(); O.concat(I.reverse()).forEach((q,i)=>i ? g.lineTo(q[0],q[1]) : g.moveTo(q[0],q[1])); g.closePath(); g.fillStyle=col; g.fill(); }
/* 刀身：反りのある太刀，刃在前進那一側（+y）；g 已轉到刀的方向 */
function blade(g, L, w, k, T){ const M=26, sori=x=>L*0.075*Math.sin(Math.PI*x)*1.25, prof=x=>(x<0.86 ? 0.72+0.28*x/0.86 : Math.pow(Math.max(0,1-(x-0.86)/0.14),0.6));
  const lay=(b,f,col,tongue)=>{ const E=[], B=[]; for(let i=0;i<=M;i++){ const x=i/M, X=L*x, c=sori(x), p=prof(x)*w; E.push([X, c+p*f]); const j=tongue ? (i%2 ? 1+tongue*(0.5+0.9*seed(i*3+k+Math.floor(T/42)*7)) : 0.8) : 1; B.push([X-(tongue&&i%2 ? w*0.5 : 0), c-p*b*j]); }
    g.beginPath(); E.concat(B.reverse()).forEach((q,i)=>i ? g.lineTo(q[0],q[1]) : g.moveTo(q[0],q[1])); g.closePath(); g.fillStyle=col; g.fill(); };
  lay(1.25,0.62,COL.rim,1.1); lay(1.0,0.52,COL.dark,0.95); lay(0.55,0.46,COL.body,0.6); lay(0.06,0.42,COL.hot,0); lay(-0.12,0.34,COL.core,0); }
/* 一個時間點的整張畫面（T＝開始後的毫秒）；審閱與自檢也呼叫這一支 */
export function drawTachi(g, W, H, T, ms, fade){
  const q=cl(T/ms), e=q*(0.62+0.38*q), z=cl((T-ms)/fade), Q=path(W,H), hd=e*1.06, tail=(0.12+0.95*e)*(1-0.75*z), al=1-z*z;
  g.save(); g.globalAlpha=al;
  /* 火幕：先鋪一片紫黑，再疊一道道火舌 —— 劈過去的那一刻人被蓋住，跳接就藏在這裡 */
  if(z<0.55){ g.globalAlpha=al*(1-z/0.55); const M=24, len=tail*0.92; g.beginPath(); for(let i=0;i<=M;i++){ const u=i/M, r=Q.at(hd-len*u, 0.94+0.05*(seed(i+Math.floor(T/42))-0.5)); g.lineTo(r[0],r[1]); }
    for(let i=M;i>=0;i--){ const u=i/M, r=Q.at(hd-len*u, 0.92-0.72*Math.min(1,u*2.6)-0.16*seed(i*3)*Math.min(1,u*4)); g.lineTo(r[0],r[1]); } g.closePath(); g.fillStyle=COL.dark; g.fill(); g.globalAlpha=al; }
  const N=28, S=[]; for(let k=0;k<N;k++) S.push([k, 0.02+0.94*(k+0.6*seed(k*5))/N, H*(0.030+0.050*seed(k*7+1))*(0.7+0.5*e)*(1-0.75*z), tail*(0.6+0.5*seed(k*11+3))]);
  const pass=(ok,l,h,col,dk)=>{ for(const [k,p,w,len] of S) if(ok(k)) streak(g, Q, hd-0.34*tail*(1-k/N)-0.05*seed(k*9)-z*0.10*seed(k), len*l, p-z*0.10, w*h, typeof col==='string' ? col : col(k), k+(dk||0), T); };
  pass(()=>1, 1.06, 1.7, COL.rim); pass(()=>1, 0.95, 1.15, k=>k%3 ? COL.dark : COL.body); pass(k=>k%2, 0.72, 0.62, k=>k%4===1 ? COL.hot : COL.body, 0.4); pass(k=>k%5===2, 0.5, 0.3, COL.core, 0.4);
  if(z<0.6){ const L=Q.R*2*(0.50+0.62*e), o=Q.at(hd,0.80); g.globalAlpha=al*(1-z/0.6); g.translate(o[0],o[1]); g.rotate(Math.PI*2/3); g.scale(1,-1); g.translate(-L,0); blade(g, L, H*(0.10+0.07*Math.sin(Math.PI*Math.min(1,e*0.8))), 3, T); }
  g.restore();
  /* 火星：掃過之後往外飛散 */
  if(T>ms*0.4){ const t=(T-ms*0.4)/(ms*0.6+fade); for(let k=0;k<46;k++){ const u=seed(k*3+2); if(u>e) continue; const o=Q.at(u, seed(k*13+5)), th=1.9+1.6*(seed(k*19+4)-0.5), v=H*0.34*t, px=o[0]+Math.cos(th)*v, py=o[1]+Math.sin(th)*v*0.8-H*0.06*t, s=W*(0.006+0.014*seed(k*17))*(1-t), cx=Math.cos(th), cy=Math.sin(th); if(s<=0.4) continue;
    g.fillStyle=k%3 ? COL.rim : COL.hot; g.beginPath(); g.moveTo(px-s*2.4*cx, py-s*2.4*cy); g.lineTo(px+s*0.7*cy, py-s*0.7*cx); g.lineTo(px+s*cx, py+s*cy); g.lineTo(px-s*0.7*cy, py+s*0.7*cx); g.closePath(); g.fill(); } } }
export function flameTachi({ top, front, ms=140, fade=300 }){
  const W=top.clientWidth, H=top.clientHeight, d=Math.min(1.5, window.devicePixelRatio||1), c=document.createElement('canvas');
  c.className='ground-burst'; c.width=W*d; c.height=H*d; front.after(c); const g=c.getContext('2d'); let dead=false, raf=0; const t0=performance.now(), stop=()=>{ dead=true; cancelAnimationFrame(raf); c.remove(); };
  const tick=()=>{ if(dead) return; const T=performance.now()-t0; if(T>ms+fade) return stop(); raf=requestAnimationFrame(tick); g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,c.width,c.height); g.setTransform(d,0,0,d,0,0); drawTachi(g, W, H, T, ms, fade); };
  tick(); return stop; }
