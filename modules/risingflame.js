/* 持續升騰的紫燄（葉節點，12-30 A.L. 單翼米夏掐脖：「吸血時畫面要有持續升騰紫燄特效」）
   risingFlame({ top, front, low })：畫布塞在 #top 裡（不蓋數字盤），底部與兩側的火舌一直往上竄、中央留給臉；回傳 stop()（350ms 內淡掉、自己收）。
   · 火＝往上捲的雜訊依高度切成硬邊色階（跟他的炎翼同一組顏色：洋紅邊、紫黑底、亮紫、粉、白熱芯），半解析度畫、24 fps。
   · 火星＝細長的亮點往上飄。 */
const T=128, tex=new Float32Array(T*T); let made=false;
function make(){ if(made) return; made=true;
  for(const [g,a] of [[8,.5],[16,.3],[32,.2]]){ const r=Array.from({length:g*g},()=>Math.random()), s=g/T;   // 可接縫的值雜訊
    for(let y=0;y<T;y++) for(let x=0;x<T;x++){ const u=x*s, v=y*s, i=u|0, j=v|0, f=u-i, h=v-j, p=f*f*(3-2*f), q=h*h*(3-2*h), I=(i+1)%g, J=(j+1)%g;
      tex[y*T+x]+=a*((r[j*g+i]*(1-p)+r[j*g+I]*p)*(1-q)+(r[J*g+i]*(1-p)+r[J*g+I]*p)*q); } }
  let lo=9, hi=-9; for(const v of tex){ if(v<lo) lo=v; if(v>hi) hi=v; } for(let k=0;k<tex.length;k++) tex[k]=(tex[k]-lo)/(hi-lo); }
const at=(x,y)=>{ x=((x%T)+T)%T; y=((y%T)+T)%T; const i=x|0, j=y|0, f=x-i, h=y-j, I=(i+1)&127, J=((j+1)&127)*T, a=j*T; return (tex[a+i]*(1-f)+tex[a+I]*f)*(1-h)+(tex[J+i]*(1-f)+tex[J+I]*f)*h; };
const BAND=[[0,176,38,255,235],[.05,36,7,92,215],[.17,92,18,190,230],[.40,150,40,250,240],[.70,232,120,255,250],[.88,255,240,255,255]], EDGE=.022;   // [起點, r,g,b,a]
const LUT=new Uint8ClampedArray(1024*4);   // 0～1 的火勢 → 顏色（色階之間只留一小段抗鋸齒）
for(let k=0;k<1024;k++){ const v=k/1023; let c=[176,38,255,0]; for(const b of BAND){ const m=Math.max(0,Math.min(1,(v-b[0])/EDGE)); if(m>0) c=c.map((o,n)=>o+(b[n+1]-o)*m); } LUT.set(c,k*4); }
export function risingFlame({ top, front, low }){
  make(); const W=top.clientWidth, H=top.clientHeight, s=low ? 3 : 2, w=Math.ceil(W/s), h=Math.ceil(H/s), c=document.createElement('canvas');
  c.className='ground-burst'; c.width=w; c.height=h; front.after(c); const g=c.getContext('2d'), im=g.createImageData(w,h), D=im.data, F=120/w;
  c.animate([{opacity:0},{opacity:1}],{duration:300});
  const S=Array.from({length:low?14:30},()=>({ x:Math.random(), p:Math.random(), v:.45+Math.random()*.6, r:.6+Math.random()*1.3, a:Math.random()*7 }));
  let dead=false, id=0; const t0=performance.now();
  const draw=()=>{ if(dead || !c.isConnected) return; const t=(performance.now()-t0)/1000;
    for(let y=0;y<h;y++){ const up=1-y/h, y1=y*F*.30+t*46, y2=y*F*.62+t*92, y0=y*F*.11+t*15, thin=.55+up*.9;   // 越高越細
      for(let x=0;x<w;x++){ const o=(y*w+x)*4, e=Math.abs(x/w*2-1), env=.30+e*e*.40-up*(1.55-e*e*.85); if(env<-.85){ D[o+3]=0; continue; }
        const sway=(at(x*F*.22+t*3, y*F*.25+t*30)-.5)*16*(.35+up), X=x*F+sway, r1=1-Math.abs(at(X, y1)*2-1), r2=1-Math.abs(at(X*2.1+31, y2)*2-1);   // 稜線雜訊：火舌的尖就是稜線
        const v=env+(at(X*.45+70, y0)-.5)*.55+(r1*r1-.30)*thin*.75+(r2-.5)*.26; if(v<=0){ D[o+3]=0; continue; }
        const k=(v>=1?1023:(v*1023)|0)*4; D[o]=LUT[k]; D[o+1]=LUT[k+1]; D[o+2]=LUT[k+2]; D[o+3]=LUT[k+3]; } }
    g.putImageData(im,0,0);
    for(const q of S){ const u=(q.p+t*q.v)%1, a=Math.min(1,u*6)*(1-u), x=(q.x+Math.sin(q.a+t*3+u*5)*.025)*w, y=h*(1.02-u*1.05), l=q.r*(2.5+3*(1-u)); g.globalAlpha=a; g.fillStyle='#c04cff'; g.beginPath(); g.ellipse(x,y,q.r*1.1,l,0,0,7); g.fill(); g.fillStyle='#ffe9ff'; g.beginPath(); g.ellipse(x,y,q.r*.5,l*.6,0,0,7); g.fill(); }
    g.globalAlpha=1; };
  draw(); id=setInterval(draw, 1000/24);
  return ()=>{ if(dead) return; const a=c.animate([{opacity:1},{opacity:0}],{duration:350,fill:'forwards'}); a.onfinish=()=>{ dead=true; clearInterval(id); c.remove(); }; setTimeout(()=>{ dead=true; clearInterval(id); c.remove(); }, 500); }; }
