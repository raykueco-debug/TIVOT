"""資源頁（12-28）：甲板戰＋聖徒尼莫甩鍊。重跑即更新。
頁面放在 tools/enemy_review/，用 8135（repo 根目錄）開；動檔與 chk 連結讀 8130（tivot_wan/out、/gameres/）。"""
import glob, json, os
O='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/'; W='http://localhost:8130/'
def clip(d,t,note='',a=0,b=None):
    f=[os.path.basename(x) for x in sorted(glob.glob(O+d+'/frame_*.webp'))]
    assert f, d
    b=len(f)-1 if b is None else b
    return dict(k='clip',t=f'{t}（{a}～{b}）' if (a or b<len(f)-1) else t,s=d,n=note,f=[W+d+'/'+x for x in f[a:b+1]],a=a,fps=24)
def img(p,t,note=''):
    assert os.path.exists(p), p
    return dict(k='img',t=t,s=p,n=note,f=['/'+p])
def vid(p,t,note=''):
    assert os.path.exists(p), p
    return dict(k='vid',t=t,s=p,n=note,f=['/'+p])
def page(name,title,S):
    for n,l in S: print(name,n,len(l))
    open('tools/enemy_review/'+name,'w',encoding='utf8').write(T.replace('%T%',title).replace('%S%',json.dumps(S,ensure_ascii=False)))
T='''<!doctype html><meta charset="utf-8"><title>%T%</title>
<style>body{margin:0;background:#14161c;color:#eee;font:16px/1.5 "Microsoft JhengHei",sans-serif;padding:0 14px 30px}header{position:sticky;top:0;background:#14161cf2;padding:10px 0;z-index:2;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
h1{font-size:20px;margin:0 10px 0 0}h2{font-size:17px;margin:20px 0 8px;color:#f0c674}button{font:inherit;padding:4px 14px;background:#2b303c;color:#eee;border:1px solid #555;border-radius:6px;cursor:pointer}button.on{background:#b8862d}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--w,380px),1fr));gap:10px}.c{background:#1e222b;border-radius:8px;overflow:hidden}.m{width:100%;aspect-ratio:1;object-fit:contain;display:block;background:#3d6e5a}
.c b{display:block;padding:6px 9px 0}.c small{display:block;padding:0 9px;color:#9aa;word-break:break-all}.c em{display:block;padding:2px 9px;color:#e5a06a;font-style:normal;font-size:14px}.c p{margin:0;padding:4px 9px 10px}.c a{color:#cfe3ff;background:#2d4468;border-radius:5px;padding:3px 9px;text-decoration:none;font-size:14px}</style>
<header><h1>%T%</h1><span id=sp></span><span id=sz></span><button id=pz>暫停</button></header><div id=m></div>
<script>const S=%S%;let sp=1,run=true;const C=[],$=i=>document.getElementById(i);
const pick=(el,a,d,fn)=>a.forEach(([t,v])=>{const b=document.createElement('button');b.textContent=t;b.className=v===d?'on':'';b.onclick=()=>{[...el.children].forEach(x=>x.className='');b.className='on';fn(v)};el.append(b,' ')});
pick($('sp'),[['正常速度',1],['半速',.5],['1/4 速',.25]],1,v=>{sp=v;document.querySelectorAll('video').forEach(x=>x.playbackRate=v)});pick($('sz'),[['小','260px'],['中','380px'],['大','620px']],'380px',v=>document.body.style.setProperty('--w',v));
$('pz').onclick=e=>{run=!run;e.target.textContent=run?'暫停':'播放';document.querySelectorAll('video').forEach(x=>run?x.play():x.pause())};
const io=new IntersectionObserver(es=>es.forEach(e=>{const c=e.target._c;c.vis=e.isIntersecting;if(c.vis&&!c.im)c.im=c.a.f.map(u=>{const i=new Image();i.src=u;return i})}),{rootMargin:'300px'});
for(const [n,l] of S){const h=document.createElement('h2');h.textContent=n;const g=document.createElement('div');g.className='g';$('m').append(h,g);
 for(const a of l){const d=document.createElement('div');d.className='c';let v;
  if(a.k==='vid'){v=document.createElement('video');v.src=a.f[0];v.muted=v.loop=v.autoplay=v.controls=true}
  else if(a.k==='img'){v=document.createElement('img');v.src=a.f[0];v.loading='lazy'}else{v=document.createElement('canvas')}
  v.className='m';d.append(v);const add=(q,t)=>{if(!t)return;const x=document.createElement(q);x.textContent=t;d.append(x);return x};
  add('b',a.t);add('small',a.s+(a.k==='clip'?'・'+a.f.length+' 格':''));add('em',a.n);const no=a.k==='clip'?add('small','第 0 格'):null;
  if(a.k!=='vid'){const p=document.createElement('p'),x=document.createElement('a');x.target='_blank';x.href=a.k==='clip'?'http://localhost:8130/player.html#'+a.s:a.f[0];x.textContent=a.k==='clip'?'chk 開這支':'開原圖';p.append(x);d.append(p)}
  g.append(d);if(a.k==='clip'){const c={a,v,x:v.getContext('2d'),t:0,k:-1,no};d._c=c;C.push(c);io.observe(d)}}}
let last=performance.now();function tick(now){const dt=Math.min(now-last,100)*sp;last=now;for(const c of C){if(!c.vis||!c.im)continue;if(run)c.t+=dt;const n=c.a.f.length,u=c.t%(n*1000/c.a.fps+450),k=Math.min(n-1,Math.floor(u*c.a.fps/1000)),i=c.im[k];if(k===c.k||!i.complete||!i.naturalWidth)continue;c.k=k;if(c.v.width!==i.naturalWidth){c.v.width=i.naturalWidth;c.v.height=i.naturalHeight}c.x.clearRect(0,0,c.v.width,c.v.height);c.x.drawImage(i,0,0);c.no.textContent='第 '+(k+c.a.a)+' 格'}requestAnimationFrame(tick)}requestAnimationFrame(tick);</script>'''
D='resources/ci/_anya_wings/deck_kf/'; V=D+'anim_1228/video/'; L='ci/kling45_k01-k06_onetake_v5'
page('rp_deck.html','甲板戰（安雅 vs 索菈娜）資源頁',[
 ('① 滾摔落地：現有那支',[clip('ci/k06_fall_roll_v1','滾摔落地 v1（可自己剪）','0～9 格可用；11～19 往鏡頭滑變大；23～27 像撐手；21 起胸帶變黑；60 後幾乎不動'),clip('ci/hw_k06_roll_v2_raw','HappyWan 不鎖尾格原片'),clip('ci/wan_k06_tumble2_raw','Wan 滾摔 2（你說可用）')]),
 ('② 擊飛剪點',[clip(L,'擊飛段','後面要接落地，剪點由你定',249,296),clip(L,'舊的落地','要換掉',297,320)]),
 ('③ 安雅轉眼',[clip(L,'v5 安雅轉眼','過不過？',145,176),clip('ci/wan_k03-k04_eye4_raw','轉眼原片 eye4'),clip('ci/wan_k03-k04_blink3_raw','眨眼原片 blink3')]),
 ('全長 v5（#1～#6 一鏡到底）',[clip(L,'全長 v5')]),
 ('④ 還沒做影片的 #7、#10、#11：現有關鍵格',[img(p,os.path.basename(p)[:-4]) for k in ('k07','k10','k11') for p in sorted(glob.glob(D+k+'_*sq*.png')) for p in [p.replace(os.sep,'/')]]),
 ('失敗的，留著對照',[vid(V+'kling45_tumble_v1.mp4','Kling 4.5 滾摔'),vid(V+'hw_tumble_v1.mp4','HappyWan 鎖尾格滾摔'),vid(V+'hw_roll_v1_lastframe.mp4','HappyWan 鎖尾格翻滾')])])
N='resources/enemy/_proposals/nemo_saint/chain_kf/'
page('rp_nemo_chain.html','聖徒尼莫 甩鍊 資源頁',[
 ('全畫幅重跑版',[clip('enemy_atk/nemo_saint_swing_full_v1','Wan 重跑 v1（全 25 格）','粗鍊第 24 格才突然出現'),clip('enemy_atk/nemo_saint_swing_full_v1','軟掉的那段','鍊子軟得像繩子',16,24)]),
 ('這支用的關鍵格',[img(N+'nemo_chaingrab_full_v1.png','起：拾起鐵鍊'),img(N+'nemo_chainswing_full_v3.png','尾：甩出（後手鍊照你畫的路徑）')]),
 ('甩出關鍵格的前幾版與你的畫板',[img(N+f'nemo_chainswing_full_v{i}.png',f'甩出 v{i}') for i in (1,2)]+[img(N+'board_swing_full_114701_comp.png','畫板 1'),img(N+'board_swing_full_v2_115045_comp.png','畫板 2')])])
