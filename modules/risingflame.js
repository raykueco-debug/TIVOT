/* 升騰的紫燄氣流＋火花（葉節點，12-30 A.L. 單翼米夏掐脖：「吸血時畫面要有持續升騰紫燄特效」→「比較像無根的火花 紫燄氣流」）
   risingFlame({ top, front, low })：畫布塞在 #top 裡（不蓋數字盤）；回傳 stop()（350ms 內淡掉、自己收）。
   · 沒有根：燄帶在半空中一片片冒出來、被往上的氣流拉長撕開、散掉；兩側多、臉前面少。
   · 氣流＝往上捲的稜線雜訊，只有「氣團」經過的地方才燒得起來 ⇒ 每一縷都是斷開的。半解析度算，火花全解析度疊上去。
   · 火花＝發光小點拖一截短尾，隨同一股氣流往上飛、忽明忽暗。 */
const T=128, tex=new Float32Array(T*T), rnd=(a,b)=>a+Math.random()*(b-a); let made=false, dot=null;
function make(){ if(made) return; made=true;
  for(const [g,a] of [[8,.5],[16,.3],[32,.2]]){ const r=Array.from({length:g*g},()=>Math.random()), s=g/T;   // 可接縫的值雜訊
    for(let y=0;y<T;y++) for(let x=0;x<T;x++){ const u=x*s, v=y*s, i=u|0, j=v|0, f=u-i, h=v-j, p=f*f*(3-2*f), q=h*h*(3-2*h), I=(i+1)%g, J=(j+1)%g;
      tex[y*T+x]+=a*((r[j*g+i]*(1-p)+r[j*g+I]*p)*(1-q)+(r[J*g+i]*(1-p)+r[J*g+I]*p)*q); } }
  let lo=9, hi=-9; for(const v of tex){ if(v<lo) lo=v; if(v>hi) hi=v; } for(let k=0;k<tex.length;k++) tex[k]=(tex[k]-lo)/(hi-lo);
  dot=document.createElement('canvas'); dot.width=dot.height=32; const g=dot.getContext('2d'), q=g.createRadialGradient(16,16,0,16,16,16);
  for(const [a,b] of [[0,'#ffffff'],[.16,'#ffd0ff'],[.30,'rgba(205,70,255,.85)'],[.6,'rgba(140,30,255,.28)'],[1,'rgba(120,20,255,0)']]) q.addColorStop(a,b); g.fillStyle=q; g.fillRect(0,0,32,32); }
const at=(x,y)=>{ x=((x%T)+T)%T; y=((y%T)+T)%T; const i=x|0, j=y|0, f=x-i, h=y-j, I=(i+1)&127, J=((j+1)&127)*T, a=j*T; return (tex[a+i]*(1-f)+tex[a+I]*f)*(1-h)+(tex[J+i]*(1-f)+tex[J+I]*f)*h; };
const BAND=[[.02,122,28,255,95],[.12,150,40,255,170],[.25,176,60,255,225],[.44,236,130,255,245],[.66,255,236,255,255]], EDGE=.05;   // [起點, r,g,b,a]：外圈是半透明的氣，越裡面越亮
const LUT=new Uint8ClampedArray(1024*4);
for(let k=0;k<1024;k++){ const v=k/1023; let c=[110,20,240,0]; for(const b of BAND){ const m=Math.max(0,Math.min(1,(v-b[0])/EDGE)); if(m>0) c=c.map((o,n)=>o+(b[n+1]-o)*m); } LUT.set(c,k*4); }
export function risingFlame({ top, front, low }){
  make(); const W=top.clientWidth, H=top.clientHeight, s=low ? 3 : 2, w=Math.ceil(W/s), h=Math.ceil(H/s), d=low ? 1 : Math.min(1.5, window.devicePixelRatio||1), c=document.createElement('canvas'), lo=document.createElement('canvas');
  c.className='ground-burst'; c.width=W*d; c.height=H*d; front.after(c); lo.width=w; lo.height=h;
  const g=c.getContext('2d'), lg=lo.getContext('2d'), im=lg.createImageData(w,h), D=im.data, F=120/w;
  c.animate([{opacity:0},{opacity:1}],{duration:300});
  const born=(p,t)=>{ const e=Math.random(); p.x=(e<.38 ? rnd(-.02,.28) : e<.76 ? rnd(.72,1.02) : rnd(.28,.72))*W; p.y=rnd(.25,1.05)*H; p.t0=t; p.k=Math.random()*7; };
  const S=Array.from({length:low?40:85},()=>{ const p={ life:rnd(.5,1.4), v:rnd(.30,1.05)*H, r:Math.pow(Math.random(),2)*6+4, j:rnd(-30,30) }; born(p,0); p.t0=-rnd(0,p.life); return p; });
  const pos=(p,q)=>{ const y=p.y-p.v*(q*.75+q*q*.25), t=p.t0+q; return [p.x+Math.sin(y*.013+t*2.1+p.x*.006)*22+Math.sin(y*.05-t*3+p.k)*5+p.j*q, y]; };
  let dead=false, id=0; const t0=performance.now();
  const draw=()=>{ if(dead || !c.isConnected) return; const t=(performance.now()-t0)/1000;
    for(let y=0;y<h;y++){ const yy=y*F, up=1-y/h, vb=Math.min(1,(1-up)*7)*Math.min(1,up*5+.25);   // 上下緣收掉：不從底邊長出來
      const y0=yy*.20+t*21, y1=yy*.24+t*34, y2=yy*.55+t*78;
      for(let x=0;x<w;x++){ const o=(y*w+x)*4, e=Math.abs(x/w*2-1), puff=(at(x*F*.42+17, y0)-.665+e*e*.24-(1-e)*.16*Math.min(1,up*1.6))*2.1; if(puff<=-.25){ D[o+3]=0; continue; }   // 氣團：沒有它的地方不燒
        const X=x*F+(at(x*F*.2+t*2, yy*.22+t*26)-.5)*22, r1=1-Math.abs(at(X*1.35, y1)*2-1), r2=1-Math.abs(at(X*2.8+31, y2)*2-1), v=(Math.min(.30,puff)+(r1*r1*r1-.42)*.85+(r2-.5)*.22)*vb;
        if(v<=0){ D[o+3]=0; continue; } const k=(v>=1?1023:(v*1023)|0)*4; D[o]=LUT[k]; D[o+1]=LUT[k+1]; D[o+2]=LUT[k+2]; D[o+3]=LUT[k+3]; } }
    lg.putImageData(im,0,0); g.setTransform(d,0,0,d,0,0); g.globalAlpha=1; g.globalCompositeOperation='source-over'; g.clearRect(0,0,W,H); g.drawImage(lo,0,0,W,H);
    g.globalCompositeOperation='lighter';
    for(const p of S){ let q=t-p.t0; if(q>=p.life){ born(p,t); q=0; } if(q<=0) continue; const u=q/p.life, f=Math.min(1,u*8)*(1-u*u)*(.7+.3*Math.sin(t*31+p.k*9)), r=p.r*(1-u*.45);
      for(let i=0;i<4;i++){ const a=pos(p,q-i*.014), z=r*(1-i*.2); g.globalAlpha=f*(1-i*.24); g.drawImage(dot,a[0]-z,a[1]-z,z*2,z*2); } } };
  draw(); id=setInterval(draw, 1000/30);
  const end=()=>{ if(dead) return; dead=true; clearInterval(id); c.remove(); };
  return ()=>{ c.animate([{opacity:1},{opacity:0}],{duration:350,fill:'forwards'}); setTimeout(end, 360); }; }
