/* 升騰的紫燄氣流＋火花（葉節點，12-30 A.L. 單翼米夏掐脖：「吸血時畫面要有持續升騰紫燄特效」→「比較像無根的火花 紫燄氣流」
   →「要快 要碎 幀要低 要有一點弧度 以畫面中心下方為圓心」）
   risingFlame({ top, front, low })：畫布塞在 #top 裡（不蓋數字盤）；回傳 stop()（350ms 內淡掉、自己收）。
   · 路徑＝以畫面中心下方那一點為圓心往外、往上扇形衝，每一道往外側彎一點弧度；越靠兩側越密，臉前面少。
   · 燄＝沿路徑捲動的稜線雜訊（真的燄形），「氣團」經過才燒、再切成碎片 ⇒ 沒有根。
   · 一格一格跳（FPS），不補間。火花＝發光小點拖短尾，走同一組路徑。 */
const FPS=12, T=128, tex=new Float32Array(T*T), rnd=(a,b)=>a+Math.random()*(b-a); let made=false, dot=null;
function make(){ if(made) return; made=true;
  for(const [g,a] of [[8,.5],[16,.3],[32,.2]]){ const r=Array.from({length:g*g},()=>Math.random()), s=g/T;   // 可接縫的值雜訊
    for(let y=0;y<T;y++) for(let x=0;x<T;x++){ const u=x*s, v=y*s, i=u|0, j=v|0, f=u-i, h=v-j, p=f*f*(3-2*f), q=h*h*(3-2*h), I=(i+1)%g, J=(j+1)%g;
      tex[y*T+x]+=a*((r[j*g+i]*(1-p)+r[j*g+I]*p)*(1-q)+(r[J*g+i]*(1-p)+r[J*g+I]*p)*q); } }
  let lo=9, hi=-9; for(const v of tex){ if(v<lo) lo=v; if(v>hi) hi=v; } for(let k=0;k<tex.length;k++) tex[k]=(tex[k]-lo)/(hi-lo);
  dot=document.createElement('canvas'); dot.width=dot.height=32; const g=dot.getContext('2d'), q=g.createRadialGradient(16,16,0,16,16,16);
  for(const [a,b] of [[0,'#ffffff'],[.16,'#ffd0ff'],[.30,'rgba(205,70,255,.85)'],[.6,'rgba(140,30,255,.28)'],[1,'rgba(120,20,255,0)']]) q.addColorStop(a,b); g.fillStyle=q; g.fillRect(0,0,32,32); }
const at=(x,y)=>{ x=((x%T)+T)%T; y=((y%T)+T)%T; const i=x|0, j=y|0, f=x-i, h=y-j, I=(i+1)&127, J=((j+1)&127)*T, a=j*T; return (tex[a+i]*(1-f)+tex[a+I]*f)*(1-h)+(tex[J+i]*(1-f)+tex[J+I]*f)*h; };
const BAND=[[.02,122,28,255,90],[.10,150,40,255,185],[.20,180,62,255,235],[.36,238,132,255,250],[.55,255,238,255,255]], EDGE=.04;   // [起點, r,g,b,a]
const LUT=new Uint8ClampedArray(1024*4);
for(let k=0;k<1024;k++){ const v=k/1023; let c=[110,20,240,0]; for(const b of BAND){ const m=Math.max(0,Math.min(1,(v-b[0])/EDGE)); if(m>0) c=c.map((o,n)=>o+(b[n+1]-o)*m); } LUT.set(c,k*4); }
export function risingFlame({ top, front, low }){
  make(); const W=top.clientWidth, H=top.clientHeight, s=low ? 3 : 2, w=Math.ceil(W/s), h=Math.ceil(H/s), d=low ? 1 : Math.min(1.5, window.devicePixelRatio||1), c=document.createElement('canvas'), lo=document.createElement('canvas');
  c.className='ground-burst'; c.width=W*d; c.height=H*d; front.after(c); lo.width=w; lo.height=h;
  const g=c.getContext('2d'), lg=lo.getContext('2d'), im=lg.createImageData(w,h), D=im.data;
  c.animate([{opacity:0},{opacity:1}],{duration:200});
  const CX=W/2, CY=H*1.12, BEND=.26, K=240/W;   // 圓心：畫面中心下方；BEND＝往外側彎多少；K＝每 px 幾個雜訊單位
  const bend=r=>BEND*Math.pow(r/H,1.6);
  /* 每個像素換成路徑座標：u＝哪一道（橫向）、v＝離圓心多遠、m＝這裡燒不燒得起來 */
  const N=w*h, U=new Float32Array(N), V=new Float32Array(N), M=new Float32Array(N);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const o=y*w+x, X=(x+.5)*s-CX, Y=CY-(y+.5)*s, r=Math.hypot(X,Y), a=Math.atan2(X,Y), b=Math.sign(a)*(Math.abs(a)-bend(r)), e=Math.min(1,Math.abs(X)/(W*.5));
    U[o]=b*H*.62*K+200; V[o]=r*K; M[o]=.20*e*e-.19*(1-e)*Math.min(1,Y/(H*.55)); }
  const pos=(p,r)=>{ const a=p.a+bend(r)*Math.sign(p.a); return [CX+Math.sin(a)*r, CY-Math.cos(a)*r]; };
  const sp=(p,t)=>{ p.a=(Math.random()<.5?-1:1)*(.04+Math.pow(Math.random(),.8)*.62); p.r=rnd(.2,1.05)*H; p.t0=t; p.life=rnd(.22,.6); p.v=rnd(300,950); p.z=Math.pow(Math.random(),2)*6+3; };
  const S=Array.from({length:low?30:65},()=>{ const p={}; sp(p,0); p.t0=-rnd(0,p.life); return p; });
  let dead=false, id=0; const T0=performance.now(), SPD=620*K;   // 燄衝出去的速度（px/秒 × K）
  const draw=()=>{ if(dead || !c.isConnected) return; const t=(performance.now()-T0)/1000, z=t*SPD;
    for(let n=0,o=0;n<N;n++,o+=4){ const u=U[n], q=V[n]-z, pf=(at(u*.26+17, (q+z*.25)*.20)-.60+M[n])*2.0; if(pf<=-.2){ D[o+3]=0; continue; }
      const X=u+(at(u*.3+t*11, q*.16)-.5)*11, r1=1-Math.abs(at(X*.95, q*.17)*2-1), r2=1-Math.abs(at(X*2.0+31, (q-z*.2)*.42)*2-1), k0=at(u*.9+9, (q-z*.12)*.50);   // k0＝打碎
      const v=Math.min(.26,pf)+(r1*r1*r1-.40)*.82+(r2-.5)*.26-(k0<.50 ? (.50-k0)*2.6 : 0);
      if(v<=0){ D[o+3]=0; continue; } const k=(v>=1?1023:(v*1023)|0)*4; D[o]=LUT[k]; D[o+1]=LUT[k+1]; D[o+2]=LUT[k+2]; D[o+3]=LUT[k+3]; }
    lg.putImageData(im,0,0); g.setTransform(d,0,0,d,0,0); g.globalAlpha=1; g.globalCompositeOperation='source-over'; g.clearRect(0,0,W,H); g.drawImage(lo,0,0,W,H);
    g.globalCompositeOperation='lighter';
    for(const p of S){ let q=t-p.t0; if(q>=p.life){ sp(p,t); q=0; } const u=q/p.life; for(let i=0;i<4;i++){ const [x,y]=pos(p,p.r+p.v*(q-i*.010)), r=p.z*(1-u*.5)*(1-i*.2); g.globalAlpha=(1-u*u)*rnd(.6,1)*(1-i*.24); g.drawImage(dot,x-r,y-r,r*2,r*2); } } };
  draw(); id=setInterval(draw, 1000/FPS);
  const end=()=>{ if(dead) return; dead=true; clearInterval(id); c.remove(); };
  return ()=>{ c.animate([{opacity:1},{opacity:0}],{duration:350,fill:'forwards'}); setTimeout(end, 360); }; }
