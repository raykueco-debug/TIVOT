/* ══ 離線快取（ver -2256，Ray：「等等要去坐飛機沒網路，把主體遊戲打包成 iOS 能玩的」）══
   · 快取鑰匙**拿掉 ?v=**：程式與素材的網址都帶版本戳（bust.py），而「下載全部」
     存的是沒有戳的路徑 —— 兩邊對得上才查得到。
   · ⚠ iOS 播 <video>／<audio> 會送 Range 請求，回整包 200 會播不出來 —— 從快取切出那一段回 206。
   · 整包下載由 offline.js 在頁面裡跑（同一個 cache 名），這裡不做預載。

   ══ ver -3078（Ray：「下載後要變快、要自動變成離線版」，docs/OFFLINE_WEB_FINDINGS.md 第三節）══
   兩種模式，看快取裡有沒有 `__offline_ready__`（offline.js 下載完成時寫，內容＝版本號；鑰匙算法兩邊同一套）：
   · **沒下載**：網路優先、斷線讀快取（舊行為）。
   · **已下載＝離線版**：**快取優先** —— 快取有就直接回本機、不打網路；沒有才打網路（ver -3101 起不順手存，只有導覽頁存）。
     首頁與程式也一樣（程式與素材同一個版本，才不會對不上）。更新由首頁那顆鈕做（offline.js 比雜湊，只抓變了的）。
   例外（一律網路優先）：`offline_list.json`（要拿得到新版本號）、請求自己帶 `cache:'no-store'/'no-cache'/'reload'` 的
   （offline.js 下載與更新用的就是這個 —— 不然更新時會拿到快取裡的舊檔再存回去）。
   · 存快取之前看 Content-Type：Cloudflare Pages 缺檔回 200＋首頁 HTML，HTML 不准存成 .webp／.m4a。 */
const CACHE = 'tivot-offline-v1';

/* ══⚠⚠ 轉址過的回應不准交給頁面（ver -3112，Ray：Safari「response served by service worker has redirections」整頁打不開）══
   Cloudflare Pages 會把 .html 轉址（/index.html → 308 → /、/flight/index.html → /flight/）；fetch 跟著轉、拿到
   `redirected === true` 的回應。這種回應**拿去回應導覽請求，Safari 直接拒絕**。-3112 之前 offline.js 下載時把它原樣存進快取，
   下載完成（快取優先）之後開首頁就中。⇒ 從快取取出／存進快取／斷線退回首頁，一律先過 `clean`：重建一份乾淨的回應。 */
async function clean(res){
  if(!res || !res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}
self.addEventListener('install', e => { self.skipWaiting(); });
/* 啟用時把快取裡已經存壞的 html（轉址過的回應）原地改寫乾淨 —— 已經下載完的玩家不必重下 700 MB。 */
self.addEventListener('activate', e => { e.waitUntil((async () => {
  try{
    const cache = await caches.open(CACHE);
    for(const req of await cache.keys()){
      if(!/\.html$/i.test(new URL(req.url).pathname)) continue;
      const res = await cache.match(req);
      if(res && res.redirected) await cache.put(req, await clean(res));
    }
  }catch(_){}
  await self.clients.claim();
})()); });

function keyOf(url){
  const u = new URL(url);
  u.search = ''; u.hash = '';
  if(u.pathname.endsWith('/')) u.pathname += 'index.html';
  return u.href;
}
const scoped = p => new URL(p, self.registration.scope).href;

/* 離線版了沒（快取裡的旗標）—— 記在記憶體，offline.js 下載完成／自我檢查拔旗時 postMessage 叫這裡重讀。 */
let ready = null;
async function isReady(){
  if(ready === null){
    try{ const r = await (await caches.open(CACHE)).match(scoped('__offline_ready__')); ready = r ? (await r.text()) : ''; }
    catch(_){ ready = ''; }
  }
  return !!ready;
}
self.addEventListener('message', e => { if(e.data && e.data.type === 'offline-ready-changed'){ ready = null; newerSeen = false; e.waitUntil && e.waitUntil(isReady().then(dropOldVersioned)); } });

async function fromCache(req){
  const cache = await caches.open(CACHE);
  const hit = await clean(await cache.match(keyOf(req.url)));
  if(!hit) return null;
  const range = req.headers.get('range');
  if(!range) return hit;
  /* ⚠ ver -3101（Ray：iPhone 燙）：Range 一律用 Blob 切片 —— 以前整支 `arrayBuffer()` 讀進記憶體再 slice，
     iOS 播影片會一直送 Range，背景動畫／CI 影片每一段都把整支檔複製一次。Blob.slice 不複製資料。 */
  const buf = await hit.blob();
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const size = buf.size;
  let start = m[1] ? parseInt(m[1], 10) : 0;
  let end = m[2] ? parseInt(m[2], 10) : size - 1;
  if(!m[1] && m[2]){ start = Math.max(0, size - parseInt(m[2], 10)); end = size - 1; }
  end = Math.min(end, size - 1);
  return new Response(buf.slice(start, end + 1), {
    status: 206, statusText: 'Partial Content',
    headers: {
      'Content-Type': hit.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

/* 打網路。⚠ ver -3101（Ray：iPhone 燙）：**只有導覽頁（index.html）順手存**，素材一律不在這裡寫快取 ——
   以前「完整的 200 都 clone 一份存起來」：平常玩每抓一個檔就多寫一次儲存，而 offline.js 下載自己也會 put，
   它的請求（cache:'no-cache'）又會經過這裡 ⇒ 下載中每個檔寫兩次。寫快取只歸 offline.js 那一條（鐵律 8）。
   導覽頁照存：斷線時 indexFallback 要有東西可退。 */
async function fromNet(req){
  const res = await fetch(req);
  if(res.ok && res.status === 200 && req.mode === 'navigate'){
    const copy = res.clone();
    clean(copy).then(c2 => caches.open(CACHE).then(c => c.put(keyOf(req.url), c2))).catch(()=>{});
  }
  return clean(res);
}

async function indexFallback(req){
  if(req.mode !== 'navigate') return null;
  return clean(await (await caches.open(CACHE)).match(keyOf(scoped('index.html'))));
}

/* ══ ver -3183（Ray 12-03：「修」—— 更新沒跑完之前一直吃舊檔）══
   離線版（快取優先）下，**首頁本身也是快取優先** ⇒ 新版部署了，手機開遊戲拿到的還是快取裡的舊 index.html／舊程式，
   要等首頁那顆「更新」整輪跑完（可能很久）才吃得到新程式（東泊驛站的鎖看起來沒修就是這樣）。
   ⇒ 只動「程式」這一小撮，素材照舊快取優先（不逼重下 1.6 GB）：
   ① 導覽頁（index.html／flight/index.html）：**網路優先、限時 NAV_WAIT_MS**；斷網或太慢就退回快取（離線照樣能開）。
   ② 程式檔（js／css／html／json／webmanifest）帶 `?v=<版號>`（importmap／bust.py 蓋的）而且**版號 ≠ 已下載那一版**
      ＝ 新版首頁要的新程式 ⇒ 網路優先（同樣限時、斷網退快取），拿到就存進快取（只有程式檔、只有這種情況）——
      斷網後再開也是同一版，不會新首頁配舊模組。版號相同＝照舊快取優先（快）。
   ③ 程式檔沒帶版號（程式自己 fetch 的 json 之類）：這次執行看過「比已下載新」的版號才網路優先，否則快取優先。
   ⚠ 版號只認純數字（`?v=3183`）—— 素材的 `?v=<內容雜湊>` 不是版號，不吃這一條。
   ⚠ 寫快取原本只歸 offline.js（-3101）；這裡多一個例外，但只寫程式檔（總共約 11 MB）、而且只在版本不一致時。
     offline.js 之後比雜湊時發現對不上照樣重抓，不衝突。 */
const NAV_WAIT_MS = 3000;
const CODE_RE = /\.(js|mjs|css|html|json|webmanifest)$/i;
let newerSeen = false;   // 這次執行看過比已下載新的版號（③）
const readyShort = () => String(ready || '').split('-').pop();
/* 新版程式存在「帶版號」的鑰匙（`…/x.js?v=3183`），**不蓋掉**去參數的那一份（＝已下載那一版）：
   斷網時舊首頁照舊拿到整套舊程式、新首頁拿到它載過的新程式 —— 兩邊各自一致。
   更新跑完（offline-ready-changed）就把舊於現行版的帶版號副本清掉。 */
const vKey = (url, v) => keyOf(url) + '?v=' + v;
async function netThenCache(req, v){
  const net = fetch(req).then(async res => {
    if(v && res.ok && res.status === 200 && !(/text\/html/i.test(res.headers.get('Content-Type') || '') && !/\.html$/i.test(new URL(req.url).pathname))){
      const c2 = await clean(res.clone());
      caches.open(CACHE).then(c => c.put(vKey(req.url, v), c2)).catch(()=>{});
    }
    return clean(res);
  });
  const timer = new Promise(r => setTimeout(() => r(null), NAV_WAIT_MS));
  try{
    const first = await Promise.race([net, timer]);
    if(first) return first;
  }catch(_){ /* 斷網：直接退快取 */ }
  const vhit = v ? await clean(await (await caches.open(CACHE)).match(vKey(req.url, v)).catch(()=>null)) : null;
  const hit = vhit || await fromCache(req) || await indexFallback(req);
  if(hit) return hit;
  return net;   // 快取也沒有：只能等網路
}
async function dropOldVersioned(){
  try{
    const cur = Number(readyShort()) || 0;
    const cache = await caches.open(CACHE);
    for(const r of await cache.keys()){
      const v = new URL(r.url).searchParams.get('v');
      if(v && /^\d+$/.test(v) && Number(v) <= cur) await cache.delete(r);
    }
  }catch(_){}
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(url.origin !== self.location.origin) return;
  const netFirst = /\/offline_list\.json$/.test(url.pathname) || req.cache === 'no-store' || req.cache === 'no-cache' || req.cache === 'reload';
  e.respondWith((async () => {
    if(!netFirst && await isReady()){
      const code = req.mode === 'navigate' || CODE_RE.test(url.pathname);
      if(code){
        const v = url.searchParams.get('v');
        const stamped = v && /^\d+$/.test(v);
        if(stamped && v !== readyShort()) newerSeen = true;
        if(req.mode === 'navigate') return netThenCache(req, null);
        if(stamped ? v !== readyShort() : newerSeen) return netThenCache(req, stamped ? v : null);
      }
      const hit = await fromCache(req) || (req.mode === 'navigate' ? await indexFallback(req) : null);
      if(hit) return hit;
      return fromNet(req);
    }
    try{ return await fromNet(req); }
    catch(err){
      const hit = await fromCache(req) || await indexFallback(req);
      if(hit) return hit;
      throw err;
    }
  })());
});
