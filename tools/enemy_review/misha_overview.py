"""米夏動作總覽 → misha_overview.html（8135 開；候選片的圖讀 8130）。重跑即更新。一頁全部同時播、同一把尺（人一樣大）。"""
import json, os, glob
A='resources/enemy/anim/'; O='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/'; W='http://localhost:8130/'
VIEW=[-500,-510,2100,2180]; B1=[-300,-265,1800,1869]; B2=[-625,-586,2250,2250]
def game(d,t,view=None):
    j=json.load(open(A+d+'/anim.json')); return dict(t=t,s=d,f=[f'/{x}' for x in sorted(glob.glob(A+d+'/frame_*.webp'))],box=j['box'],fps=j['fps'],loop=j.get('loop'),view=view or VIEW)
def out(d,t,box,fps=24,loop=False,view=None):
    f=sorted(glob.glob(O+d+'/frame_*.webp'));
    if not f: print('沒有',d); return None
    return dict(t=t,s=d,f=[W+d+'/'+os.path.basename(x) for x in f],box=box,fps=fps,loop=loop,view=view or VIEW)
G='enemy_atk/misha_guard2h_'; M='enemy_atk/misha_mix_'; F=[0,0,1,1]
S=[('雙手格擋未剪原片',[out(G+'full','整段連播',B1),out(G+'out','① 待機 → 架刀',B1),out(G+'hold','② 硬擋、頂回去',B1),out(G+'ret','③ 收刀 → 待機',B1)]),
 ('雙手硬擋（遊戲中：反擊／暴擊／BR）',[game('man_misha_guard_heavy_v1','雙手硬擋')]),
 ('待機（遊戲中）',[game('man_misha_idle_v1','待機'),game('man_misha_ni_idle_v1','聖徒化待機',[0,0,1024,1536])]),
 ('劈落七刀（遊戲中，輪流出）',[game(f'man_misha_guard_{k}_v1',t) for k,t in (('A2s','第 1 刀 正手短劈'),('B2w','第 2 刀 反手大開'),('A3','第 3 刀 正手到底'),('B3','第 4 刀 反手到底'),('A3s','第 5 刀 正手到底（短）'),('B1','第 6 刀 反手上挑'),('A2f','第 7 刀 正手全劈'))]),
 ('劈落未剪全長（海螺出刀＋Wan 收刀，九支）',[out(M+k,t,B2) for k,t in (('1_A2','1 正手劈中'),('2_A1','2 正手舉刀'),('3_B2wide','3 反手大開'),('4_B4','4 反手橫架'),('5_A3','5 正手到底'),('6_B2','6 反手劈中'),('7_B1','7 反手舉刀'),('8_B3','8 反手到底'),('9_A4','9 正手橫架'))]),
 ('純 Wan 版劈落（沒採用，八支）',[out('enemy_atk/misha_wan_'+k,k,B1) for k in ('A1','A2','A3','A4','B1','B2','B3','B4')]),
 ('過場演出',[out('export/ci_misha_ni_burst77_cut','聖徒化 CI',F,24,True,F),out('export/mishasting_A_gpt5_ab7mfix_cut_2','突刺 CI',F,24,True,F)])]
S=[(n,[x for x in l if x]) for n,l in S]; print([(n,len(l)) for n,l in S])
open('tools/enemy_review/misha_overview.html','w',encoding='utf8').write('''<!doctype html><meta charset="utf-8"><title>米夏 動作總覽</title>
<style>body{margin:0;background:#14161c;color:#eee;font:16px/1.5 "Microsoft JhengHei",sans-serif;padding:0 14px 30px}header{position:sticky;top:0;background:#14161cf2;padding:10px 0;z-index:2;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
h1{font-size:20px;margin:0 10px 0 0}h2{font-size:17px;margin:20px 0 8px;color:#f0c674}button{font:inherit;padding:4px 14px;background:#2b303c;color:#eee;border:1px solid #555;border-radius:6px;cursor:pointer}button.on{background:#b8862d}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--w,270px),1fr));gap:10px}.c{background:#1e222b;border-radius:8px;overflow:hidden}canvas{width:100%;display:block;background:#3d6e5a}.c b{display:block;padding:5px 9px 0}.c small{display:block;padding:0 9px 7px;color:#9aa;word-break:break-all}</style>
<header><h1>米夏 動作總覽</h1><span id=sp></span><span id=sz></span><button id=pz>暫停</button></header><div id=m></div>
<script>const S='''+json.dumps(S,ensure_ascii=False)+''';let sp=1,run=true;const C=[];
const pick=(el,a,def,fn)=>a.forEach(([t,v])=>{const b=document.createElement('button');b.textContent=t;b.className=v===def?'on':'';b.onclick=()=>{[...el.children].forEach(x=>x.className='');b.className='on';fn(v)};el.append(b,' ')});
pick(document.getElementById('sp'),[['正常速度',1],['半速',.5],['1/4 速',.25]],1,v=>sp=v);pick(document.getElementById('sz'),[['小','200px'],['中','270px'],['大','420px']],'270px',v=>document.body.style.setProperty('--w',v));
document.getElementById('pz').onclick=e=>{run=!run;e.target.textContent=run?'暫停':'播放'};
const io=new IntersectionObserver(es=>es.forEach(e=>{const c=e.target._c;c.vis=e.isIntersecting;if(c.vis&&!c.im){c.im=c.a.f.map(u=>{const i=new Image();i.src=u+'?v='+Date.now();return i})}}),{rootMargin:'400px'});
for(const [n,l] of S){const h=document.createElement('h2');h.textContent=n+'　'+l.length+' 支';const g=document.createElement('div');g.className='g';document.getElementById('m').append(h,g);
 for(const a of l){const d=document.createElement('div');d.className='c';const v=document.createElement('canvas'),one=a.view[2]===1;v.width=520;v.height=one?520:Math.round(520*2180/2100);d.append(v);d.insertAdjacentHTML('beforeend',`<b>${a.t}</b><small>${a.s}・${a.f.length} 格・${a.fps} fps</small>`);g.append(d);const c={a,v,x:v.getContext('2d'),t:0,k:-1};d._c=c;C.push(c);io.observe(d)}}
let last=performance.now();function tick(now){const dt=Math.min(now-last,100)*sp;last=now;for(const c of C){if(!c.vis||!c.im)continue;if(run)c.t+=dt;const a=c.a,n=a.f.length,hold=a.loop?0:450,T=n*1000/a.fps+hold*2;const u=c.t%T;const k=a.loop?Math.floor(u*a.fps/1000)%n:Math.max(0,Math.min(n-1,Math.floor((u-hold)*a.fps/1000)));
 const i=c.im[k];if(k===c.k||!i.complete||!i.naturalWidth)continue;c.k=k;const W=c.v.width,H=c.v.height,w=a.view;c.x.clearRect(0,0,W,H);if(w[2]===1){const s=Math.min(W/i.naturalWidth,H/i.naturalHeight);c.x.drawImage(i,(W-i.naturalWidth*s)/2,(H-i.naturalHeight*s)/2,i.naturalWidth*s,i.naturalHeight*s)}else{const s=Math.min(W/w[2],H/w[3]),ox=(W-w[2]*s)/2,oy=(H-w[3]*s)/2,b=a.box;c.x.drawImage(i,ox+(b[0]-w[0])*s,oy+(b[1]-w[1])*s,b[2]*s,b[3]*s)}}requestAnimationFrame(tick)}requestAnimationFrame(tick);</script>''')
