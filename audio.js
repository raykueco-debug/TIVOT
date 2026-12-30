/* ============================================================================
 *  audio.js — 音效引擎（純輸出，不依賴其他模組；見 CLAUDE.md 第 2 節）
 *  ---------------------------------------------------------------------------
 *  兩條路：
 *    (1) 音檔播放（Web Audio 解碼成 buffer，播放時 new BufferSource → 可自由重疊）。
 *        反擊武器 SE、清盤換彈 Reload 走這條。呼叫端傳「已解析路徑」(asset(key))，
 *        本模組不 import config，維持葉節點。
 *    (2) 合成音（Web Audio 即時合成）。完防／格擋的「重擊感」走這條（heavyHit）。
 *  解鎖：unlock() 於首次使用者手勢呼叫（resume AudioContext）。
 *  ⚠ 其餘既有介面（gunshot/sniperShot/wrong/hit/clear/ultCharge/confirm/menuClick）
 *    本輪維持 no-op 佔位（合成音尚未逐一搬回），供各模組安全呼叫。
 * ========================================================================== */

let _ctx = null;
/* ══⚠⚠ **iPhone 靜音鍵**（ver -2085，Ray：「BGM 出不來的問題很嚴重…自從改過 bgm 的播放歸屬以後就常常聽不到首頁 bgm」）══
   iOS 的 Web Audio 預設走 ambient 類別 —— **側邊靜音鍵一開就整個消音**；純 `<audio>` 走 playback，不受靜音鍵管。
   -2015 以前 BGM 是純 `<audio>`（靜音鍵擋不住）；-2015 起 iOS 的 BGM 接進 Web Audio（bgmWire，為了音量拉桿），
   從此手機開著靜音鍵就聽不到 BGM。⇒ 宣告這一頁是 playback（iOS 17 起支援），回到 -2015 以前「靜音鍵不擋遊戲聲音」的行為。
   ⚠ 舊版 iOS 沒有 `audioSession` → 見 `VOL_LOCKED`：不接線，退回純 `<audio>`（音量拉桿無效，但至少有聲音）。 */
const HAS_AUDIO_SESSION = (()=>{ try{ return !!(navigator.audioSession && 'type' in navigator.audioSession); }catch(_){ return false; } })();
try{ if(HAS_AUDIO_SESSION) navigator.audioSession.type = 'playback'; }catch(_){}
let _needRebuild = false;   // 上次手勢 resume 沒生效（iOS 主畫面 App 常見）→ 下次手勢內重建 context
let _unlockChk = null;      // resume 生效檢查計時器
const _buffers = {};   // src → AudioBuffer（已解碼；AudioBuffer 不綁 context，重建後仍可播）
const _pending = {};   // src → Promise（解碼中，避免重複 fetch）
const _resident = new Set();   // releaseAudio 永遠不放的（見 SFX.addResident）

/* ── SFX 主匯流 limiter ──
 *  所有 SFX（音檔 + 合成音）先進 DynamicsCompressor 再到 destination：
 *  多音疊播（語音×增益 + SI_01 + 槍聲）總和超過 0 dBFS 時，原本在輸出端硬削波
 *  （聽感＝破/糊）；limiter 以 2ms attack 軟接峰值，疊播再多也不破音。
 *  參數為「透明限幅」取向：threshold -6dB 之下完全不動、ratio 12 近似 brickwall。
 *  context 可能被 unlock 重建（iOS）→ 依 context 快取，換 context 自動重建。 */
let _bus = null, _busCtx = null, _busMaster = null;
let _master = 1;   // 全域主音量（setMasterVolume；呼叫端於開機從 config 設定——本模組維持不讀 config）
function busOut(c){
  if(_bus && _busCtx === c) return _bus;
  try{
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -6;    // 總和 -6dB 以下完全透明
    lim.knee.value = 6;
    lim.ratio.value = 12;        // 近似 brickwall
    lim.attack.value = 0.002;    // 2ms：咬住瞬態不悶掉打擊感
    lim.release.value = 0.12;
    const mg = c.createGain();   // limiter 之後的主音量節（全 SFX/合成音統一縮放）
    mg.gain.value = _master;
    lim.connect(mg); mg.connect(c.destination);
    _bus = lim; _busCtx = c; _busMaster = mg;
    return lim;
  }catch(e){ return c.destination; }
}

/* ══ 分軌音量（ver -397，Ray：「音量分 BGM／SE／語音」）══════════════════
   ⚠ 分軌**要在 limiter 之前**：limiter 是所有聲音的共同入口（`busOut`），
     在它之後只有一顆總音量，切不開軌。所以每一軌各掛一顆 gain 接進 limiter，
     發聲端改連 `busIn(c, 軌)`。
   ⚠ context 會被 `unlock()` 重建（iOS）—— 節點跟著重建，所以用 `_layerCtx` 記住是哪一個。
   ⚠ BGM 不走這些軌節點（它是 HTMLAudio；iPhone 上另接一顆自己的增益，見 `bgmWire`），
     所以那一軌是在 `bgmTargetVol()` 乘進去的。
   ⚠ 這一層是**玩家的偏好**，與 `config` 那份「每一支音檔的實測增益」是兩回事：
     那份負責把三層拉齊（§6.6），這一層負責讓玩家再調整。兩者相乘。 */
const _layerVol = { bgm:1, se:1, vo:1 };
/* ⚠⚠ **分層基準**（ver -441，Ray：「語音 100%／音效 90%／音樂 80%」）——
   與上面那一組是**兩件事**：這一組是**設計**（三層之間的相對關係），
   上面那一組是**玩家的偏好**（設定裡的三支滑桿）。兩者相乘。
   ⚠ 為什麼不把 80% 乘進每一支音檔的增益：那等於把同一個數字寫 60 幾遍 ——
     日後要把音樂再壓 5% 就得整批重算（鐵律 7）。這裡乘一次就好。
   ⚠ 值由 main.js 開機時從 config 推進來（本模組維持葉節點不讀 config）。 */
const _layerBase = { bgm:1, se:1, vo:1 };
const layerGain = l => (_layerVol[l]!=null?_layerVol[l]:1) * (_layerBase[l]!=null?_layerBase[l]:1);
let _layerCtx = null, _layerNode = {};
/* 這一軌的音量變了 → 套到已經建好的節點上（BGM 那一軌走 HTMLAudio 的 volume）。
   ⚠ 只有一支（鐵律 8）：`setLayerVolume` 與 `setLayerBase` 都叫它，
     不然改基準時已經在響的那一軌不會跟著動。 */
function applyLayer(layer){
  const g=_layerNode[layer]; if(g) try{ g.gain.value=layerGain(layer); }catch(e){}
  if(layer==='bgm'){
    const el=_bgmEl;
    if(el && !el.paused && !el.__fade) setElVol(el, bgmTargetVol());
  }
}
function busIn(c, layer){
  const out = busOut(c);
  if(out === c.destination) return out;        // 建不出 limiter 的退路：不分軌
  if(_layerCtx !== c){ _layerCtx = c; _layerNode = {}; }
  if(!_layerNode[layer]){
    try{
      const g = c.createGain();
      g.gain.value = layerGain(layer);
      g.connect(out);
      _layerNode[layer] = g;
    }catch(e){ return out; }
  }
  return _layerNode[layer];
}
/* 這支音檔屬於哪一軌：走**資料夾**判（§6.6 的命名規約），不靠呼叫端記得傳。 */
function layerOf(src, voice){
  if(voice) return 'vo';
  const p = String(src||'');
  return /\/audio\/vo\//.test(p) ? 'vo' : 'se';
}
/* BGM 元素的目標音量：曲子自己的增益 × 主音量 × BGM 軌（分層基準 × 玩家偏好）。
   ⚠ `Math.min(1,…)` 是 HTMLAudio 的硬上限：母帶特別小聲的曲子（實測
     `bgm_flight` −26 LUFS）會被這一條夾住、拉不到目標 —— 那不是算錯，
     是那一支要重新做母帶才救得回來。 */
function bgmTargetVol(){ return Math.min(1, _bgmVol * _master * layerGain('bgm')); }

let _ctxRan = false;   // 這顆 context 有沒有真的跑起來過（ver -2077：iOS 第一下手勢要不要當場重建）
function ctx(){
  if(!_ctx){
    try{ _ctx = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ _ctx = null; }
    _ctxRan = false;
    if(_ctx){ try{ _ctx.addEventListener('statechange', ()=>{ if(_ctx && _ctx.state==='running') _ctxRan=true; }); }catch(e){} }
  }
  if(_ctx) idleWake();
  return _ctx;
}

/* ══⚠⚠⚠ **沒聲音就讓引擎睡**（ver -1817，Ray：「首頁靜置就算放音樂已經不熱了，但進遊戲還是熱」）══
   首頁只有 BGM（HTMLAudio），Web Audio 引擎還沒醒（HUD `ctx:suspended`）；進遊戲第一次點擊之後
   它就**一直 running**（連 limiter、分軌、語音鏈一起每秒算四萬多次），只有切背景才停 ——
   而「靜音就不熱」與「首頁不熱」兩個觀察都指向它。
   ⇒ 最後一個聲音結束後安靜 `IDLE_MS` 就 `suspend()`；任何要出聲的路徑都經過 `ctx()`，
     那裡叫醒（`resume()`）—— `playWhenRunning` 本來就會等到 running 才播。
   ⚠ 循環音（`playLoop`，瀑布那種）響著時不睡（`_idleLoops`）。
   ⚠⚠ **保險**：iOS 若拒絕在沒有手勢時 `resume()`，這一輪就**不再休眠**（`_idleOff`）——
     退回舊行為（一直醒著），寧可熱也不要沒聲音。 */
const IDLE_MS = 3000;
let _idleBusyUntil = 0, _idleT = 0, _idleLoops = 0, _idleSusp = false, _idleOff = false;
function idleWake(){
  if(_idleSusp && _ctx.state!=='running' && !_sfxOff && !document.hidden){
    _idleSusp = false;
    try{
      const p=_ctx.resume();
      if(p && p.then) p.then(()=>{}, ()=>{ _idleOff = true; });
      setTimeout(()=>{ if(_ctx && _ctx.state!=='running' && !document.hidden && !_sfxOff){
        _idleOff = true; console.warn('[audio] 休眠後叫不醒 —— 這一輪停用閒置休眠'); } }, 400);
    }catch(_){ _idleOff = true; }
  }
  idleBusy(1500);
}
function idleBusy(ms){
  _idleBusyUntil = Math.max(_idleBusyUntil, Date.now() + ms);
  clearTimeout(_idleT);
  _idleT = setTimeout(idleTry, Math.max(0, _idleBusyUntil - Date.now()) + IDLE_MS);
}
function idleTry(){
  if(_idleOff || _idleLoops>0 || !_ctx) return;
  /* BGM 接在這顆引擎上時（iOS，見 bgmWire）引擎一睡曲子就啞了 —— 播著就不睡，3 秒後再看一次。 */
  if(_bgmWire && _bgmWire.ctx===_ctx && _bgmEl && !_bgmEl.paused){ idleBusy(0); return; }
  /* ⚠ ver -2085：**曲子還在路上**也不睡 —— 熱啟動時一點就解鎖，但主選單曲要等音效解完、圖暖完才開始抓；
     那幾秒引擎先睡了，曲子到了以後的 resume() 在手勢外，iOS 常常叫不醒 ⇒ 元素在播、聲音流進睡著的引擎＝全啞，
     要等下一次手勢（按鈕出 SE）才有音樂。iOS 上 BGM 接在引擎上，所以「有想要的曲子」就不睡。 */
  if(VOL_LOCKED && _bgmSrc && !_bgmOff){ idleBusy(0); return; }
  if(Date.now() < _idleBusyUntil){ idleBusy(0); return; }
  if(_ctx.state==='running'){ try{ _ctx.suspend(); _idleSusp = true; }catch(_){} }
}

/* ⚠⚠⚠ **逐支逾時：一支請求停住不可以把整批鎖死**（ver -1354，Ray：
   「我每天都他媽的要修一次這個是為什麼?」「這跟團徽都跑不出來有個屁關係」）

   **這就是「卡首頁讀取／團徽跑不出來」的成因，而且它是「卡死」不是「慢」。**
   `SFX.preload` 是 `Promise.all(paths.map(load))`，而這一支以前是**沒有任何逾時**的
   `fetch()` —— 404 與解碼失敗都被 `catch` 接住了（那兩種會 settle），
   但**請求整個停住**（連線卡住、手機休眠醒來、基地台切換、連線數排隊排不到）
   會讓那個 promise **永遠 pending** ⇒ `Promise.all` 永遠不 resolve。
   而 §6.6 明寫開機的保底計時器**掛在音效那一段之後**（`sfxP.then(()=>setTimeout(…))`）
   —— 所以音效那一段卡住時**連保底都沒有**：讀取頁就停在那裡，
   首頁（＝那張團徽）永遠不會出現。
   ⚠ 憲法 §6.6 自己那行註解早就寫過：「不怕等太久…**真的無限等只有「請求整個停住」
     那一種**」—— 那個「只有」從來沒有人守。這一版就是去守它。

   ⚠⚠ **為什麼「每天」**：撞到的機率隨批次大小長。ver -1353 那一批是 **117 支**
     一起發出去，手機的並發連線只有 6 條 —— 排隊越長、越久，停住的機會越大。
     （ver -1354 的讀取分工已把開機那一批降到 4 支，那是降低機率；
      這一支是**把無限等這個失敗模式本身拿掉**。兩件事都要做：
      前者治「為什麼常常撞到」，後者治「撞到為什麼會死」。）

   ⚠⚠ **一定要 `abort()`，不能只是「不等它了」**：停住的請求**還佔著一條連線**，
     不砍掉的話它會繼續把後面排隊的東西餓死 —— 包含 `<img id="homeEmblem">`
     那張 555 KB 的團徽（它與音效搶同一個連線池）。
   ⚠ 逾時的結果是 `null`（**不是 reject**）：呼叫端一律當「這支還沒好」，
     而 `playSrc` 本來就會回頭 `load()` 一次或退回 HTMLAudio —— 失敗模式是
     「這一支晚一拍／這一次不響」，不是「整個遊戲開不起來」。
   ⚠ 逾時**不寫進 `_buffers`**、也把 `_pending` 清掉 → 下次呼叫會重試。
   ⚠ 這不牴觸 §6.6「音效不載完不放行」：那條要的是「**不要用固定秒數放行整批**」
     （-354 的坑）。這裡是**逐支**的斷路器 —— 正常的檔案照樣等到好，
     只有真的死掉的那一支被砍。 */
const LOAD_TIMEOUT_MS = 15000;
function load(src){
  if(!src) return Promise.resolve(null);
  if(_buffers[src]) return Promise.resolve(_buffers[src]);
  if(_pending[src]) return _pending[src];
  const c = ctx();
  if(!c) return Promise.resolve(null);
  const ac = (typeof AbortController!=='undefined') ? new AbortController() : null;
  let timer = null, done = false;
  const bail = () => {
    if(done) return null;
    /* 砍掉那條連線 —— 把 socket 還給後面排隊的請求（團徽就在那一排裡）。 */
    try{ if(ac) ac.abort(); }catch(_){}
    try{ console.warn('[audio] 逾時，放棄這一支（不擋整批）：', src); }catch(_){}
    delete _pending[src];
    return null;
  };
  const fin = v => { done = true; if(timer) clearTimeout(timer); return v; };
  const job = fetch(src, ac ? {signal:ac.signal} : undefined)
    .then(r => r.arrayBuffer())
    .then(ab => new Promise((res, rej) => c.decodeAudioData(ab, res, rej)))
    .then(buf => { _buffers[src] = buf; delete _pending[src]; return fin(buf); })
    .catch(() => { delete _pending[src]; return fin(null); });
  const guard = new Promise(res => { timer = setTimeout(() => res(bail()), LOAD_TIMEOUT_MS); });
  _pending[src] = Promise.race([job, guard]);
  return _pending[src];
}

/* ── 語音鏈（VO）────────────────────────────────────────────────────
 *  只有語音走這一條，音效與音樂不走。要解決的是**手機外放**的可懂度：
 *  同一支語音在耳機上與手機上根本不是同一個響度——手機單體 600 Hz 以下
 *  幾乎不發聲，而這幾支母帶有 45~92% 的能量落在 150~500 Hz。實測整層
 *  在耳機上齊平（落差 0.0 dB）、到手機上卻散開成 9.7 dB，最慘的一支
 *  掉到音效層以下 → 被槍聲蓋掉 → 聽起來就是「糊」。
 *
 *  鏈的順序（每一節都有它非在這裡不可的理由）：
 *    EQ   切掉手機放不出來的低頻、壓渾濁段、抬子音的存在感
 *    comp 把平均拉近峰值。⚠ 不是為了更大聲，是為了**不要去踩 SFX 匯流的
 *         limiter**（threshold −6 / ratio 12 / release 120ms）——峰值一過門檻，
 *         整句話會被壓住 120ms，那個 pumping 本身就是「悶、糊」。
 *    gain 逐檔的補償增益（呼叫端從 config 給），一定在 comp **之後**：
 *         comp 的門檻是絕對值，放前面等於每支檔案吃到不同的壓縮量。
 *    lim  收尾的峰值限幅，接住補償後仍然過頭的那 1~2 支。
 *
 *  ⚠ 參數由呼叫端（main.js）從 config 推進來——本模組維持葉節點不讀 config。
 *    沒設定時 _voice 為 null，語音就走一般路徑（不會整個掛掉）。 */
let _voice = null;
function setBq(b, spec){
  const [type, freq, q, gain] = spec;
  b.type = type; b.frequency.value = freq;
  if(q!=null) b.Q.value = q;
  if(gain!=null) b.gain.value = gain;
}
function setComp(cp, o){
  for(const k of ['threshold','knee','ratio','attack','release'])
    if(o[k]!=null) cp[k].value = o[k];
}
/* 建一條語音鏈，回傳 {head, tail}；tail 之後接匯流。 */
function voiceChain(c, vol){
  const V = _voice;
  let head = null, node = null;
  const push = n => { if(node) node.connect(n); else head = n; node = n; };
  try{
    for(const spec of (V.eq || [])) { const b = c.createBiquadFilter(); setBq(b, spec); push(b); }
    if(V.comp){ const cp = c.createDynamicsCompressor(); setComp(cp, V.comp); push(cp); }
    const g = c.createGain(); g.gain.value = (vol==null ? 1 : vol); push(g);
    if(V.lim){ const lm = c.createDynamicsCompressor(); setComp(lm, V.lim); push(lm); }
    return { head, tail: node };
  }catch(e){ return null; }
}

/* ⚠⚠ `src` **一定要傳進來**：`busIn` 要靠它判軌（`layerOf`）。
   ver -397 忘了加這個參數，於是這裡的 `src` 是未宣告的識別字 → ReferenceError →
   被下面那個 `catch(e){}` **靜靜吞掉** → **所有音效整個不見**（Ray 回報，ver -399 修）。
   ⚠ 那個空的 catch 是刻意的（音效壞掉不該讓遊戲停），但它也會把這種低級錯誤藏起來
     —— 動這一支之後**一定要真的聽一次**，不要只看 console。 */
/* 這支 buffer 裡「有聲音」的區間（秒）：任一聲道 |x| 超過 `LOOP_SIL` 的第一個與
   最後一個樣本。整支都低於門檻就回 null（照原樣循環）。 */
const LOOP_SIL = 0.004;
function loopRange(buf){
  const n=buf.length, ch=buf.numberOfChannels, sr=buf.sampleRate;
  let a=-1, b=-1;
  for(let c=0;c<ch;c++){
    const d=buf.getChannelData(c);
    let i=0; while(i<n && Math.abs(d[i])<LOOP_SIL) i++;
    let j=n-1; while(j>i && Math.abs(d[j])<LOOP_SIL) j--;
    if(i<n){ a = (a<0) ? i : Math.min(a,i); b = Math.max(b,j); }
  }
  if(a<0 || b<=a) return null;
  return [a/sr, (b+1)/sr];
}
function playBuffer(c, buf, vol, voice, handle, src){
  if(_sfxOff){ if(handle && handle.onEnd) handle.onEnd(); return; }   // 發熱排除中（ver -1805）：不排進暫停的引擎，免得恢復那一刻全部一起響
  try{
    const s = c.createBufferSource(); s.buffer = buf;
    /* 語音 → BGM 閃避（ver -847）：開播即壓、onended 放（來源一定會 ended，
       stop 也會 —— refcount 不會漏）。掛在真的 start 的那一刻，late-play 放棄的
       不會白壓。 */
    if(voice){ voDuckStart(); s.onended = ()=>{ try{ voDuckEnd(); }catch(_){} if(handle && handle.onEnd) handle.onEnd(); }; }   // onEnd：真的播完才放開（ver -3005，失誤語音一次一句）
    if(voice && _voice){
      const ch = voiceChain(c, vol);
      if(ch){ s.connect(ch.head); ch.tail.connect(busIn(c,'vo')); s.start(); return; }
    }
    if(handle && handle.rate) s.playbackRate.value = handle.rate;   // 變調（ver -2453：鱗片雨那一串子彈飛行音要有高低）
    const g = c.createGain(); g.gain.value = (vol==null ? 1 : vol);
    s.connect(g); g.connect(busIn(c, layerOf(src, voice)));
    if(handle && handle.loop){
      s.loop = true;   // ⚠ 一定要在 start() 之前（ver -1568）
      /* ══⚠⚠ **循環點夾在有聲音的那一段**（ver -1715，Ray：「瀑布底的 se_waterfall 應該要
         連續 loop 不要淡入淡出」）══ 聽起來像「每一圈淡一次」的其實是**編碼器留下的靜音**：
         AAC 每一支頭尾都帶 priming／padding（實測舊的 se_waterfall.m4a 頭 4.6ms、
         尾 25ms 全靜），BufferSource 的 `loop` 是樣本級接回 0，那兩段靜音就成了每一圈
         一次的空洞。這裡量出第一個／最後一個有聲的樣本，把 `loopStart`／`loopEnd`
         夾在那之間 —— 素材本身要不要無縫仍是素材的事，這裡只保證不多出一段靜音。
         ⚠ 只在 `loop` 那一條做：一次性音效的頭尾靜音是它自己的節奏。 */
      try{ const r=handle.range||loopRange(buf); if(r){ s.loopStart=r[0]; s.loopEnd=r[1]; } }catch(_){}
    }
    if(handle && handle.offset) s.start(0, Math.min(handle.offset, Math.max(0,(buf.duration||0)-0.01)));   // 從中段起播（12-05 棺封：撞擊峰值對齊落地）
    else s.start();
    /* 閒置休眠的記帳（ver -1817）：這一支響多久就忙多久；循環的另外計數，停了才放。 */
    if(s.loop){ _idleLoops++; s.addEventListener('ended', ()=>{ _idleLoops=Math.max(0,_idleLoops-1); idleBusy(0); }); }
    else idleBusy((buf.duration||0)*1000);
    /* 可中止的把手（playCue 用）：演出結束時要把還在響的機械聲收掉。
       ⚠ 直接 stop() 會有「喀」一聲 —— 一定要先把增益斜降到 0 再 stop。 */
    /* ⚠ `handle.loop` ＝這一支要**一直循環**（ver -1568，環境音）：
       要在 `start()` **之前**設 —— BufferSource 開跑之後 `loop` 就改不動了。
       （上面那一行已經 start 過，所以真正的設定在 playBuffer 進來之前，見下。） */
    if(handle){ handle.node=s; handle.gain=g; handle.ctx=c;
      /* `handle.swell:{ from, ms }`（ver -2140）＝開頭從 `from` 倍的音量斜升到正常（由遠到近）。 */
      if(handle.swell){ try{ const t=c.currentTime, full=g.gain.value;
        g.gain.setValueAtTime(full*Math.max(0.001, handle.swell.from||0.1), t);
        g.gain.linearRampToValueAtTime(full, t+Math.max(0.05,(handle.swell.ms||3000)/1000)); }catch(_){} }
      if(handle.stopAt!=null) handle.fade(handle.stopAt); }
  }catch(e){ if(handle && handle.onEnd) handle.onEnd(); }
}

// 補播時限：play() 當下未解碼 → 解碼完成若已超過此時限就放棄不播。
//   遲到的音效比沒播更糟——會在無關的場景突然冒出來（如揭幕音拖到進戰鬥才響）。
const LATE_PLAY_MS = 1500;

/* context 未 running（iOS 解鎖中/被中斷）時不盲目 s.start()——被排入的音源會卡到
 * 「下一次手勢 resume」才突然冒出（=延到下一幕才響）。改輪詢等 running，
 * LATE_PLAY_MS 內沒等到就放棄（遲到不亂響）。context 若中途重建，改用新 _ctx。 */
function playWhenRunning(buf, vol, t0, voice, handle, src){
  if(Date.now()-t0 > LATE_PLAY_MS){ if(handle && handle.onEnd) handle.onEnd(); return; }   // 放棄不播：把手也要放開（ver -3005）
  const c = _ctx; if(!c){ if(handle && handle.onEnd) handle.onEnd(); return; }
  if(c.state === 'running'){ playBuffer(c, buf, vol, voice, handle, src); return; }
  setTimeout(()=>playWhenRunning(buf, vol, t0, voice, handle, src), 60);
}

// 播放音檔（src＝已解析路徑）。已解碼→立即播；未解碼→限時補播（逾時放棄）。null/空→靜默略過。
const _fitCache = {};
function fitBuffer(c, buf, from, to, dur){
  try{
    const sr=buf.sampleRate, ch=buf.numberOfChannels, a0=Math.max(0,Math.round(from*sr)), a1=Math.min(buf.length, Math.round(to*sr));
    const N=Math.max(1, Math.round(dur*sr)), G=Math.round(0.06*sr), hopO=G>>1, ratio=(a1-a0)/N, hopI=hopO*ratio;
    const out=c.createBuffer(ch, N, sr), win=new Float32Array(G);
    for(let i=0;i<G;i++) win[i]=0.5-0.5*Math.cos(2*Math.PI*i/G);
    for(let q=0;q<ch;q++){ const src=buf.getChannelData(q), dst=out.getChannelData(q);
      for(let k=0;k*hopO<N;k++){ const ip=Math.round(a0+k*hopI), op=k*hopO;
        for(let i=0;i<G && op+i<N;i++){ const j=ip+i; if(j>=a1) break; dst[op+i]+=src[j]*win[i]; } } }
    return out;
  }catch(_){ return null; }
}
function playSrc(src, vol, voice, handle){
  if(!src) return;
  if(!ctx()) return;
  const t0 = Date.now();
  const buf = _buffers[src];
  if(buf){ playWhenRunning(buf, vol, t0, voice, handle, src); return; }
  load(src).then(b => { if(b) playWhenRunning(b, vol, t0, voice, handle, src); else if(handle && handle.onEnd) handle.onEnd(); });
}

let _shots = [];    // 普攻槍聲候選（已解析路徑，隨機播一支）
let _shotsVol = 1;  // 普攻槍聲音量（setShots 由呼叫端連同增益傳入——維持本模組不讀 config）

/* ── BGM（單一 HTMLAudio + Blob 全下載後播）───────────────────────────────────
 *  為什麼這樣：BGM 很長（如主選單 285 秒），整段 Web Audio 解碼 ≈100MB 會爆手機記憶體；
 *  而 HTMLAudio 直接串流（邊下載邊播）在手機上緩衝不足會斷斷續續。折衷：把整首 fetch 成 Blob
 *  （壓縮 mp3 留記憶體只有幾 MB）→ 從 blobURL 播（已完整在記憶體、不再走網路 → 不會串流卡頓）。
 *  單一元素：首次手勢解鎖後跨場景重用（換 src 即可，含 setTimeout 也能播）。loop、不交疊、切歌淡出。 */
/* 已經歷過使用者手勢？armOnly 用它判斷「現在還需不需要憋著」。
   ⚠ 沒有這個旗標會有競態：玩家在 blob 還沒上膛好之前就點下去 —— 那時 unlock()
     看到的 el.src 還是空的、什麼也沒播，而稍後上膛完成的那一刻又因為 armOnly
     直接 return → **BGM 永遠不會響**。有了旗標，上膛完成時若已解鎖就直接開火。 */
let _unlocked = false;
let _bgmEl = null;      // 單一 BGM 元素
let _bgmSrc = null;     // 目前/目標曲（邏輯路徑，非 blobURL）
/* ⚠⚠ `_bgmSrc`（**要播哪一首**）與 `_bgmPlaying`（**真的已經掛上元素的那一首**）
   是兩件事：換歌的那 0.9~1.9 秒之間，`_bgmSrc` 早就是新的一首了，元素上掛的還是舊的。
   同曲判斷一定要看後者 —— 看前者會在換歌的窗口裡把「重複請求同一首」誤判成
   「已經在播了」（見 playBgm 的說明，ver -391 的 bug）。 */
let _bgmPlaying = null;      // 真的已經掛上 el.src 的那一首
let _bgmSwitching = false;   // 換歌在路上（淡出中／等 delay／等 blob）
let _bgmVol = 0.7;      // 目標音量
let _bgmTimer = null;   // 切歌間隔/待播計時器
/* ══ 語音時 BGM 自動閃避（ver -847，Ray：「現在的語音全部被音樂壓住聽不見，
   調整響度讓語音清晰」）══ 語音一開播就把 BGM 壓到 level 倍（attack 快壓），
   語音結束 release 淡回。refcount：語音可能交疊（輪播／插話），最後一句結束才放。
   參數由 main 從 config 推進來（setVoiceDuck —— 本模組不讀 config 的慣例）。 */
let _duck = { level:0.35, attackMs:120, releaseMs:350 };
let _duckN = 0;
function voDuckStart(){
  _duckN++;
  const el=_bgmEl;
  if(el && !el.paused) bgmFade(el, bgmTargetVol()*_duck.level, _duck.attackMs);
}
function voDuckEnd(){
  _duckN = Math.max(0, _duckN-1);
  if(_duckN) return;
  const el=_bgmEl;
  if(el && !el.paused && !_bgmSwitching) bgmFade(el, bgmTargetVol(), _duck.releaseMs);
}
const _bgmBlob = {};    // path → objectURL（快取；壓縮 mp3，體積小可多留）
const _bgmPending = {}; // path → Promise（下載中；同曲併發呼叫去重，避免重複抓整首）
function bgmElem(){
  if(!_bgmEl){ _bgmEl = new Audio(); _bgmEl.loop = true; _bgmEl.muted = (_master<=0); }
  return _bgmEl;
}

/* ══⚠⚠⚠ **iPhone 上 BGM 的音量要走 Web Audio 的增益節點**（ver -2015，Ray：
   「手機版的語音總是被音樂壓過，電腦版沒這問題」）══
   病根：**iOS 的 HTMLAudio `volume` 是唯讀的（永遠 1）**。這一支所有寫 `el.volume` 的地方
   —— 分層 80%、逐檔增益、玩家的音樂滑桿、語音閃避、淡入淡出 —— 在 iPhone 上**一個都沒生效**，
   BGM 永遠全音量，而語音／音效走 Web Audio 照設定算 ⇒ 音樂蓋過語音。
   飛行頁的循環音 -1809 就是同一個病、同一個解法（`makeLoop`，兩邊註解互指）。
   ⇒ iOS（或偵測得到「volume 寫不進去」）才把元素接進 AudioContext（`createMediaElementSource` →
     GainNode → destination），音量一律改寫那顆節點。**桌機照舊寫 `volume`**（那裡本來就對，
     也不必為了 BGM 讓 Web Audio 引擎一直醒著 —— -1817 的發熱）。
   ⚠ 音量的讀寫只准走 `elVol`／`setElVol` 兩支（鐵律 8）：漏一處直接寫 `el.volume`，
     那一處在 iPhone 上就是靜靜失效，沒有任何錯誤訊息。
   ⚠ 一個元素一輩子只能 `createMediaElementSource` 一次，而且綁死在那一個 context ——
     `unlock()` 重建 context（iOS 主畫面 App）時，舊元素的聲音就只會流進一個關掉的 context。
     所以 context 換了就**換一顆元素**（同曲、同位置、同音量），不是重接。
   ⚠ 接上之後引擎睡著＝曲子啞掉：`idleTry` 在 BGM 播著時不睡；`bgmPlay` 經過 `ctx()` 叫醒。
   ⚠ 建不起 context 就什麼都不做 —— 退回現狀（iPhone 上全音量），不會比現在更糟。 */
/* ⚠⚠ **不能靠「寫進去再讀回來」偵測**（ver -2017，Ray 的 iPhone 實測 HUD：`lock×`）——
   新的 iOS 會把寫進去的值照樣讀回來，但**聲音完全不跟著變**（廢城那首目標 0.086，實際放 1）。
   所以 iOS／iPadOS 一律接線（iPad 會偽裝成 Mac：MacIntel ＋ 多點觸控），其他平台才看讀回值。
   `?vollock=1`：桌機上強制走這一條（驗證用）。 */
const IS_IOS = (()=>{ try{ const n=navigator; return /iPad|iPhone|iPod/.test(n.userAgent||'')
  || (n.platform==='MacIntel' && n.maxTouchPoints>1); }catch(_){ return false; } })();
/* ⚠ ver -2085：iOS 而且**沒有 audioSession**（iOS 16 以前）就不接線 —— 接了會被靜音鍵消音（見檔頭）。 */
const VOL_LOCKED = /[?&]vollock=1/.test(location.search) || (IS_IOS ? HAS_AUDIO_SESSION
  : (()=>{ try{ const a=new Audio(); a.volume=0.5; return Math.abs(a.volume-0.5)>0.01; }catch(_){ return false; } })());
let _bgmWire = null;    // {ctx, gain}：_bgmEl 目前接在哪一個 context 上
function bgmWire(){
  if(!VOL_LOCKED || !_bgmEl) return null;
  const c = ctx(); if(!c) return null;
  if(_bgmWire && _bgmWire.ctx === c) return _bgmWire.gain;
  if(_bgmWire){
    /* context 換了：換一顆元素，接在新的上面 */
    const old = _bgmEl, n = new Audio();
    n.loop = old.loop; n.muted = old.muted; n.__vol = old.__vol;
    clearInterval(old.__fade); old.__fade = null;
    const wasOn = !old.paused, t = old.currentTime || 0, s = old.getAttribute('src') || old.src;
    try{ old.pause(); old.removeAttribute('src'); old.load(); }catch(_){}
    if(s){ try{ n.src = s; n.currentTime = t; }catch(_){} }
    _bgmEl = n;
    if(wasOn){ try{ const p=n.play(); if(p&&p.catch) p.catch(()=>{}); }catch(_){} }
  }
  try{
    const g = c.createGain();
    g.gain.value = (_bgmEl.__vol!=null ? _bgmEl.__vol : 1);
    c.createMediaElementSource(_bgmEl).connect(g);
    g.connect(c.destination);
    _bgmWire = { ctx:c, gain:g };
    return g;
  }catch(e){ console.warn('[audio] BGM 接不上 Web Audio，退回 HTMLAudio 音量（iPhone 上會是全音量）', e); _bgmWire = null; return null; }
}
function elVol(el){ return (VOL_LOCKED && el.__vol!=null) ? el.__vol : el.volume; }
function setElVol(el, v){
  v = Math.max(0, Math.min(1, v));
  el.__vol = v;
  if(!VOL_LOCKED){ el.volume = v; return; }
  const g = (el === _bgmEl) ? bgmWire() : null;
  if(g) try{ g.gain.value = v; }catch(_){}
}
/* 起播只有這一支：先接線（iPhone）、叫醒引擎，再 play()。回傳 play() 的 promise。 */
/* ══ 手勢內「認證」BGM 元素（ver -2082，Ray：「首頁音樂還是沒解決」）══
   iPhone：一個 `<audio>` 從沒在使用者手勢裡 play() 過，之後在手勢外 play() 一律被擋。
   熱啟動時讀取頁一出現就能點，那一下手勢發生時主選單曲**還沒上膛**（blob 還在抓）——
   等它上膛後的 play() 已經在手勢外，被擋，要到下一次手勢（按鈕出 SE）才補播。
   ⇒ 每次 unlock（一定在手勢內）檢查：元素還沒認證、也沒掛曲子 → 先放一段 0.1 秒的無聲 WAV，
     放得動就算認證過了（WebKit 記在元素上），之後曲子上膛直接 play() 就過。換元素（bgmWire）時新元素沒有記號，會再認證一次。 */
let _silentUrl = null;
function silentUrl(){
  if(_silentUrl) return _silentUrl;
  const n=800, b=new ArrayBuffer(44+n*2), v=new DataView(b);
  const w=(o,str)=>{ for(let i=0;i<str.length;i++) v.setUint8(o+i, str.charCodeAt(i)); };
  w(0,'RIFF'); v.setUint32(4,36+n*2,true); w(8,'WAVE'); w(12,'fmt '); v.setUint32(16,16,true);
  v.setUint16(20,1,true); v.setUint16(22,1,true); v.setUint32(24,8000,true); v.setUint32(28,16000,true);
  v.setUint16(32,2,true); v.setUint16(34,16,true); w(36,'data'); v.setUint32(40,n*2,true);
  try{ _silentUrl = URL.createObjectURL(new Blob([b], {type:'audio/wav'})); }catch(_){ _silentUrl = ''; }
  return _silentUrl;
}
function blessBgmElem(){
  const el = bgmElem();
  if(!el || el.__blessed || !el.paused || el.getAttribute('src')) return;
  const u = silentUrl(); if(!u) return;
  try{
    el.src = u;
    const p = el.play();
    const done = ()=>{ el.__blessed = true;
      if(el.getAttribute('src') === u){ try{ el.pause(); el.removeAttribute('src'); el.load(); }catch(_){} } };   // 曲子已經接手了就不動它
    if(p && p.then) p.then(done, ()=>{ if(el.getAttribute('src') === u){ try{ el.removeAttribute('src'); el.load(); }catch(_){} } });
    else done();
  }catch(_){}
}
function bgmPlay(){
  bgmWire();
  const el = _bgmEl; if(!el) return null;
  return el.play();
}
/* ⚠ 淡入淡出**照經過的時間**算，不數次數（ver -2082，Ray：「飛行戰結束後戰鬥音樂與飛行音樂重疊」）：
   主執行緒忙的時候（例：飛行頁整頁重載）40ms 的計時器會被一路往後拖 —— 數 15 次的寫法實測把 600ms 的淡出
   拖成 6 秒，兩首疊在一起。照時間算的話，計時器晚到就直接跳到該有的音量，時間到就收尾。 */
function bgmFade(el, to, ms, done){
  if(!el) return;
  clearInterval(el.__fade);
  const from = elVol(el), t0 = Date.now(), dur = Math.max(1, ms||0);
  el.__fade = setInterval(()=>{
    const k = Math.min(1, (Date.now()-t0)/dur);
    setElVol(el, from + (to-from)*k);
    if(k>=1){ clearInterval(el.__fade); el.__fade=null; if(done) done(); }
  }, 40);
}
// 整首下載成 Blob（快取 objectURL）：完整在記憶體後播 → 不再串流 → 不卡頓
/* ⚠ ver -2085：比照 `load()` 的 LOAD_TIMEOUT_MS 加逾時 —— 以前這支沒有逾時，連線卡住時 promise 永遠 pending，
   `apply` 連「退回串流」那一條都走不到（整段安靜）。逾時就回 null → apply 改用串流播。 */
const BGM_BLOB_TIMEOUT_MS = 8000;
function ensureBlob(src){
  if(_bgmBlob[src]) return Promise.resolve(_bgmBlob[src]);
  if(_bgmPending[src]) return _bgmPending[src];
  const ac = (typeof AbortController!=='undefined') ? new AbortController() : null;
  let timer = null;
  const job = fetch(src, ac ? {signal:ac.signal} : undefined).then(r=>{ if(!r.ok) throw new Error(r.status); return r.blob(); })
    .then(b=>{ clearTimeout(timer); const u=URL.createObjectURL(b); _bgmBlob[src]=u; delete _bgmPending[src]; return u; })
    .catch(()=>{ clearTimeout(timer); delete _bgmPending[src]; return null; });
  const tmo = new Promise(res=>{ timer = setTimeout(()=>{
    try{ if(ac) ac.abort(); }catch(_){}
    try{ console.warn('[audio] BGM 整首下載逾時，改用串流：', src); }catch(_){}
    delete _bgmPending[src]; res(null); }, BGM_BLOB_TIMEOUT_MS); });
  _bgmPending[src] = Promise.race([job, tmo]);
  return _bgmPending[src];
}

export const SFX = {
  // 使用者手勢呼叫（每次按鈕/手勢都會進來）：喚醒 AudioContext + 補播被 autoplay 擋下的 BGM。
  //  iOS（尤其主畫面 App）resume() 會靜默失敗、context 卡 suspended/interrupted →
  //  三重保險：① 手勢內播 1-frame 無聲 buffer（WebKit 經典解鎖點火）② resume()
  //  ③ 400ms 後仍非 running → 標記下次手勢「整顆重建 context」（手勢內新建即為 running；
  //    已解碼的 AudioBuffer 不綁 context，重建後照播）。
  /* ══ 手勢內叫醒引擎，並撐住 `ms` 不休眠（ver -3120，Ray：「降落北泊音樂會不見」）══
     飛行期間主頁沒有曲子，引擎照閒置休眠睡著；降落是長按計時器＋降落過場＋讀取頁才放城鎮曲，
     那一刻已經不在手勢裡 —— iPhone 拒絕 resume，BGM 接在睡著的引擎上（bgmWire）＝全啞。
     ⇒ 由**真的手勢**（降落鈕按下，main 的 `bindFlightWake`）叫這一支：當場 unlock，
       並撐到城鎮曲接上（之後 `idleTry` 看到有想要的曲子就不睡）。 */
  holdAwake(ms){
    this.unlock();
    if(_ctx && !_sfxOff) idleBusy(Math.max(0, ms|0));
  },
  unlock(){
    if(_sfxOff) return;   // 發熱排除中（ver -1805）：手勢不准把引擎叫回來
    let c = ctx();
    /* ══ iPhone：開機時（手勢之前）建立、從沒跑起來過的 context，**第一下手勢就當場重建**（ver -2077，
       Ray：「首頁讀取完點一下照理說會啟動 BGM，為何現在無效？現在一定要點按鈕出 SE 以後才會放」）══
       -2015 起 iPhone 的 BGM 接進這顆 context（為了音量拉桿有效，bgmWire）—— 於是 BGM 要等 context 真的 running 才出聲。
       舊流程是「resume 失敗 → 400ms 後標記 → **下一次**手勢才重建」，那一下就是玩家去點的按鈕（所以先有 SE 才有音樂）。
       手勢之前建的 context 在 iOS 上 resume 常常失敗；手勢內新建的一定 running —— 所以第一下就重建，不必等。 */
    if(c && IS_IOS && c.state !== 'running' && !_ctxRan) _needRebuild = true;
    if(c && c.state !== 'running'){
      if(_needRebuild){
        try{ c.close(); }catch(e){}
        _ctx = null; _needRebuild = false;
        c = ctx();   // 手勢內重建：iOS 直接進 running
        if(_bgmWire) bgmWire();   // BGM 接在舊的 context 上 → 換一顆元素接到新的（見 bgmWire）
      }
      if(c){
        try{
          const b=c.createBuffer(1,1,22050), s=c.createBufferSource();
          s.buffer=b; s.connect(c.destination); s.start(0);   // 無聲點火
        }catch(e){}
        try{ const p=c.resume(); if(p&&p.catch) p.catch(()=>{}); }catch(e){}
        clearTimeout(_unlockChk);
        _unlockChk=setTimeout(()=>{ if(_ctx && _ctx.state !== 'running') _needRebuild = true; }, 400);
      }
    }
    _unlocked = true;
    /* 補播**只限「上膛待手勢」的那一首**（armOnly：src 已就位、等第一個手勢開火）——
       判斷看 `_bgmSrc`（「要播哪一首」的真相）。⚠ ver -501 修：`stopBgm` 之後元素是
       「暫停但 src 還掛著上一首」（例：戰鬥曲），舊寫法只看 `el.paused && el.src`，
       於是之後**任何**呼叫 unlock 的手勢（用道具、結帳…）都會把那首死曲子復活 ——
       Ray：「使用道具不知為何會播戰鬥音樂」就是這個。 */
    /* ══⚠⚠⚠ **只補播「元素上掛著的正好就是要播的那一首」**（ver -1658，Ray：
       「ios 版常常有點擊畫面才播音樂的問題…反而變成自播跟點播都發生，一次播兩個」）══
       `el.src` 掛的是 `_bgmPlaying`（**真的裝上去**的那一首），`_bgmSrc` 是
       **想要**的那一首。切歌的那 0.9~1.9 秒之間兩者不同（`_bgmSwitching`）——
       舊寫法只問 `_bgmSrc` 有沒有值，於是這段期間的任何一次手勢都會把
       **上一首**拉起來播，而新的那一首隨後才裝上去。玩家聽到的就是
       「點一下冒出另一首」。
       ⚠ 這與 ver -501 那次是同一個形狀（那次是 `stopBgm` 之後的死曲被復活），
         只是這次差在「正在切歌」而不是「已經停掉」—— 所以判準收成一句：
         **裝上去的 === 想要的，而且沒有在切歌**（鐵律 7：兩個變數各有各的語意，
         不要只問其中一個）。
       ⚠ 切歌中不補播不會漏掉：`switchTo` 自己會 `play()`，而那時元素已經解鎖過了。 */
    const el = _bgmEl;
    /* ⚠ ver -2089：`!_bgmOff` —— 起 main 的 primeAudio 改成每一下手勢都叫 unlock，發熱排除關掉的 BGM 不能被點回來。 */
    if(el && el.paused && el.src && _bgmSrc && !_bgmOff && !_bgmSwitching && _bgmPlaying===_bgmSrc){
      setElVol(el, bgmTargetVol()); const p=bgmPlay(); if(p&&p.catch) p.catch(()=>{});
    }
    blessBgmElem();   // 曲子還沒上膛：先在這一下手勢裡認證元素（ver -2082）
  },

  /* 切換 BGM：同一元素先淡出 →（可選 delayMs 空一拍）→ 換 blobURL 起播（預設不淡入）loop。
   *  同一首播放中 → 不重播。src 空 → 不動作。
   *  opts：fadeOutMs / delayMs / volume / fadeInMs（預設 0）/ armOnly。
   *
   *  ⚠ armOnly＝**只上膛不開火**：blob 抓好、el.src 就位、音量設好，但**不呼叫
   *    play()**，讓元素留在 paused。之後由 unlock() 在使用者手勢裡**同步**開火
   *    （見 unlock 尾端的 `el.paused && el.src` 那段）。
   *
   *    為什麼要這樣，而不是直接把 playBgm 搬到點擊處理器裡：真正的 el.play()
   *    在 `ensureBlob(src).then(...)` 內，那已經是下一個微任務 —— **脫離使用者
   *    手勢**，iOS 會擋掉。上膛/開火拆開，開火那一步才留在手勢的同步區段內。
   *
   *    為什麼不乾脆照舊「先 play()，被擋了再由 unlock 補播」：那在**政策寬鬆的
   *    瀏覽器上會直接播出來**（桌機 Chrome 就是），於是「要不要按了才有聲音」
   *    變成看瀏覽器臉色。Ray 指定統一成按下才播（ver -259）。 */
  /* 發熱排除（ver -1805，管理人選單）：整個音訊引擎暫停 —— context suspend＋BGM pause，
     關著時新的 playBgm 只記下曲名不起播。⚠ 診斷工具，玩家路徑不會碰到（只在 testmode 生效）。 */
  /* ver -1810：拆成兩半（Ray：「靜音後完全不熱」→ 要分出是音樂還是音效引擎）。
     `bgm` ＝只停 BGM 元素；`sfx` ＝只把 Web Audio 引擎休眠（音效＋語音＋合成音）。 */
  setAudioOff(off, part){
    off=!!off;
    if(part!=='sfx' && off!==_bgmOff){ _bgmOff=off;
      const el=_bgmEl;
      if(off){ try{ if(el && !el.paused) el.pause(); }catch(_){} }
      else{ try{ if(el && _bgmPlaying){ setElVol(el, bgmTargetVol()); const p=bgmPlay(); if(p&&p.catch) p.catch(()=>{}); } }catch(_){} } }
    if(part!=='bgm' && off!==_sfxOff){ _sfxOff=off;
      if(off){ try{ if(_ctx && _ctx.state==='running') _ctx.suspend(); }catch(_){} }
      else{ try{ if(_ctx) _ctx.resume(); }catch(_){} } }
  },
  playBgm(src, opts){
    opts = opts || {};
    if(!src) return;
    if(_bgmOff){ _bgmSrc=src; return; }   // 發熱排除中（ver -1805）
    const el = bgmElem();
    /* ══ 同曲判斷（ver -391 修，Ray：「BGM 不播下一首就停上一首」）══════════
       ⚠⚠ 舊寫法是 `if(src === _bgmSrc && !el.paused){ clearTimeout(_bgmTimer); return; }`
         —— 兩個錯疊在一起：
           ① `_bgmSrc` 一進 playBgm 就被設成**新的一首**，但舊的那首還在淡出，
              `el.paused` 仍然是 false。於是在換歌的那 0.9~1.9 秒裡，**再請求一次
              同一首**（`ensureBgm`／`riseCue`／場景切換都會這樣）就會被判成
              「已經在播了」而直接 return。
           ② 更糟的是它順手 `clearTimeout(_bgmTimer)` —— 那個 timer 正是
              「等一下把新的一首掛上去」的那一步。清掉之後：舊的淡到 0（聽起來像停了）、
              新的永遠沒播。
       正解：同曲要看**真的掛上去的那一首**（`_bgmPlaying`）；換歌在路上時
       （`_bgmSwitching`）收到同一首的請求就**讓它走完**，一個字都不要動。 */
    if(src === _bgmPlaying && !el.paused) return;          // 真的在播同一首：什麼都不做
    if(src === _bgmSrc && _bgmSwitching) return;           // 已經在切往這一首：別打斷它
    const fadeOut = opts.fadeOutMs!=null ? opts.fadeOutMs : 900;
    const fadeIn  = opts.fadeInMs!=null  ? opts.fadeInMs  : 0;   // 預設不淡入
    const delay   = opts.delayMs!=null   ? opts.delayMs   : 0;
    _bgmVol = opts.volume!=null ? opts.volume : 0.7;
    _bgmSrc = src;
    _bgmSwitching = true;
    clearTimeout(_bgmTimer); _bgmTimer=null;
    clearInterval(el.__fade); el.__fade=null;
    ensureBlob(src);   // 提早開始下載，切歌時多半已就緒
    /* ══⚠⚠⚠ **已經下載好就同步裝上去，不要繞 `.then()`**（ver -1658，Ray：
       「ios 版常常有點擊畫面才播音樂的問題」）══════════════════════════════
       iOS 只讓「使用者手勢**這一個 task 之內**」的 `play()` 過關。而這一支原本
       **一律**走 `ensureBlob(src).then(...)` —— 就算 blob 早就在快取裡，`play()`
       也被推到下一個 microtask／task 才跑 ⇒ **手勢已經花掉了** ⇒ 被擋 ⇒ 要等
       玩家再點一下（`unlock` 補播）才有聲音。那正是「點擊畫面才播音樂」。
       ⚠ 快取命中就走同步那一條，手勢原封不動地帶到 `el.play()`。
       ⚠ 沒命中（第一次抓那一首）照舊非同步 —— 那一趟本來就不可能留在手勢裡，
         它靠的是 `unlock()` 的補播與開機那一首的 `armOnly`。
       ⚠ 兩條路走**同一個 `apply`**（鐵律 8）：裝 src、記 `_bgmPlaying`、
         armOnly、淡入，只有一份。 */
    const apply = (url)=>{
      if(_bgmSrc !== src) return;        // 已被後續切歌取代（那一支自己會管旗標）
      const el = bgmElem();              // 現讀：iPhone 換 context 時元素會被換掉（bgmWire）
      _bgmSwitching = false;
      /* ⚠ 抓不到 blob 就**退回直接串流**（`el.src = src`）：整首下載失敗（離線、
         快取被清、CORS）不該讓整段變安靜 —— 串流播得動就播，播不動也只是同樣安靜。
         舊寫法是 `if(!url) return`，那會讓舊的一首停在音量 0、新的永遠不播。 */
      const u = url || src;
      try{ el.src = u; el.currentTime = 0; }catch(e){}
      _bgmPlaying = src;
      setElVol(el, fadeIn > 0 ? 0 : bgmTargetVol());
      // 只上膛：src 已就位、留在 paused，等 unlock() 於手勢內同步開火。
      // 若手勢**已經**發生過（玩家點得比 blob 快），就不必再憋 —— 直接開火。
      if(opts.armOnly && !_unlocked){ setElVol(el, bgmTargetVol()); return; }
      const p = bgmPlay();
      if(p && p.catch) p.catch(()=>{});   // 尚未解鎖 → 等 unlock 於手勢補播
      if(fadeIn > 0) bgmFade(el, bgmTargetVol(), fadeIn);
    };
    const switchTo = ()=>{
      _bgmTimer = null;
      if(_bgmSrc !== src) return;   // 已被後續切歌取代 → 放棄
      const cached = _bgmBlob[src];
      if(cached){ apply(cached); return; }        // 快取命中：同步，手勢還在（見 apply 上面）
      ensureBlob(src).then(url=>apply(url));
    };
    const afterOut = ()=>{ if(delay>0) _bgmTimer=setTimeout(switchTo, delay); else switchTo(); };
    if(!el.paused && el.src && elVol(el)>0.001) bgmFade(el, 0, fadeOut, afterOut);
    else afterOut();
  },
  /* 暫時把 BGM 讓開（ver -499，Ray：「播旅店睡覺音樂時原 bgm 要淡出，播完再淡入」）：
     淡到 0 但**不換曲、不清 _bgmSrc** —— unduck 再淡回目標音量，同一首接著播。
     與 stopBgm 是兩件事（那支會把曲子整個丟掉）。
     ⚠ unduck 淡的目標問 bgmTargetVol()（分軌音量／master 都吃到，鐵律 7）。 */
  duckBgm(fadeMs){ const el=_bgmEl; if(el && !el.paused) bgmFade(el, 0, fadeMs!=null?fadeMs:600); },
  unduckBgm(fadeMs){ const el=_bgmEl; if(el && !el.paused) bgmFade(el, bgmTargetVol(), fadeMs!=null?fadeMs:900); },
  // 停 BGM（淡出後停）
  stopBgm(fadeOutMs){
    clearTimeout(_bgmTimer); _bgmTimer=null;
    _bgmSrc = null; _bgmPlaying = null; _bgmSwitching = false;
    const el = _bgmEl;
    if(!el || el.paused) return;
    /* `stopBgm(0)` ＝當場停（不經計時器）：畫面已經被黑幕蓋住、下一頁馬上要放自己的曲子時用（ver -2082）。 */
    if(fadeOutMs===0){ clearInterval(el.__fade); el.__fade=null; try{ el.pause(); }catch(e){} return; }
    bgmFade(el, 0, fadeOutMs!=null ? fadeOutMs : 700, ()=>{ try{ el.pause(); }catch(e){} });
  },

  // 預載一批 SFX（Web Audio 解碼成 buffer）：回傳 Promise（全部解完）
  /* ⚠ 混進來的背景音樂（`/audio/bgm/`）只下載成 Blob、不解碼（12-29 效能副理）：playBgm 只吃 Blob，解成 PCM 沒有人用 ——
     戰鬥那一批的結算曲以前就是這樣白佔 26 MB。 */
  preload(srcs){ return Promise.all((srcs || []).filter(Boolean).map(s=>/\/audio\/bgm\//.test(s) ? ensureBlob(s) : load(s))); },
  /* 這支音檔**已經解碼好**了嗎。呼叫端據此決定要不要走自己的退路
     （劇情層在還沒解碼完時改用 HTMLAudio 串流，見 modules/story.js 的 playSeFallback）——
     因為 playSrc 的補播有 LATE_PLAY_MS 1.5 秒的時限，超過就乾脆不播。 */
  ready(src){ return !!(src && _buffers[src]); },
  /* 這支音檔有多長（毫秒）；還沒解碼就回 null（ver -430）。
     ⚠⚠ 存在的理由是**鐵律 7**：「淡出至黑要跟音檔一樣長」這種需求，
       如果把秒數抄一份寫在演出那邊，換一支音檔就會走鐘 —— 音檔自己就是那個真相，
       問它就好。呼叫端拿到 null 時要有自己的退路（音效可能還沒載完）。 */
  duration(src){ const b = src && _buffers[src]; return b ? b.duration*1000 : null; },
  // 預載一批 BGM（整首下載成 Blob，切歌即播不再下載）：回傳 Promise
  preloadBgm(srcs){ return Promise.all((srcs || []).filter(Boolean).map(ensureBlob)); },

  /* ══⚠⚠ 放掉上一個場景的音訊（ver -1296，Ray 的讀取分工：「每一個讀取頁都只讀
     接下來要用的資源，並且清空上一個場景的資源」）══════════════════════════
     ⚠⚠ **這是全專案唯一會真的把記憶體還回去的一支**（鐵律 8：所有轉場都呼叫它）。
       `_buffers` 與 `_bgmBlob` 在 -1295 之前**從頭到尾只增不減** ——
       `revokeObjectURL` 全專案零次呼叫，等於一輪玩下來把碰過的音訊全部留著。
     ⚠ 音效與圖不同，這裡是**真的**回收：兩張表是我們自己的物件，
       刪掉參照就沒人指著那塊 PCM 了（圖只能放掉參照，收不收由瀏覽器決定）。
     ⚠ `keep` ＝**接下來那一段要用的**（已解析路徑的陣列或 Set）；沒給就全清。
       正在播的那一首 BGM **一定不會被收**（`_bgmPlaying`）——
       收掉它等於當場斷音，而換曲是 `playBgm` 的事，不是這一支的。
     ⚠ 清了不等於要重抓：位元組還在 HTTP 快取裡，回頭進同一個場景只是重新解碼。
     ⚠ 解碼中的（`_pending`）不動：那是還沒完成的請求，刪了也省不到記憶體，
       而且它完成時會自己寫回 `_buffers`，反而變成收不掉的孤兒。 */
  releaseAudio(keep){
    const K = keep instanceof Set ? keep : new Set(keep || []);
    let sfxN = 0, bgmN = 0;
    for(const src in _buffers){
      if(K.has(src) || _pending[src] || _resident.has(src)) continue;
      delete _buffers[src]; sfxN++;
    }
    for(const src in _bgmBlob){
      if(K.has(src) || src === _bgmPlaying || src === _bgmSrc) continue;
      try{ URL.revokeObjectURL(_bgmBlob[src]); }catch(e){}
      delete _bgmBlob[src]; bgmN++;
    }
    /* 衍生的 buffer（playFit 時間伸縮／playMod 失真，ver -2945 效能副理實測漏放）：鑰匙開頭是原檔 src，原檔放掉它就跟著放。 */
    for(const k in _fitCache){ const src=k.split('|')[0];
      if(K.has(src) || _resident.has(src)) continue;
      delete _fitCache[k]; sfxN++;
    }
    return { sfx:sfxN, bgm:bgmN };
  },
  /* 現在留著多少（除錯用；`releaseAudio` 的驗收看這個）。
     ⚠ `sfxMB` 是**解碼後**的量：`長度 × 聲道 × 4 bytes`（Float32）——
       與檔案大小完全脫鉤（96kbps 的 m4a 解開來大約是 32 倍）。
       這一層就是為什麼「音效只有 5 MB」是錯覺（ver -1299 實測）。 */
  audioHeld(detail){
    let bytes = 0, fitB = 0; const list=[];
    for(const k in _buffers){ const b=_buffers[k];
      if(b){ const m=b.length * b.numberOfChannels * 4; bytes += m; if(detail) list.push([k.split('/').pop(), +(m/1048576).toFixed(2)]); } }
    for(const k in _fitCache){ const b=_fitCache[k]; if(b) fitB += b.length * b.numberOfChannels * 4; }
    const o={ sfx:Object.keys(_buffers).length, bgm:Object.keys(_bgmBlob).length,
             sfxMB:+(bytes/1048576).toFixed(1), fit:Object.keys(_fitCache).length, fitMB:+(fitB/1048576).toFixed(1) };
    if(detail) o.list=list.sort((a,b)=>b[1]-a[1]);
    return o;
  },

  // 播放音檔（src＝已解析路徑）。每次 new source → 可自由重疊、不限制、不打斷前一個。
  play(src, vol){ playSrc(src, vol); },
  /* 從 offset 秒起播一次（12-05 棺封：se_kerberos_pop 的撞擊峰值在 1.0 秒，落地那一刻從 0.9 秒起播）。 */
  playFrom(src, vol, offset){ playSrc(src, vol, false, { offset }); },
  /* 變調播一次（rate＞1 高、＜1 低；ver -2453）。 */
  playRate(src, vol, rate){ playSrc(src, vol, false, { rate }); },
  /* 變調＋失真播一次（ver -2765，Ray：心魘的 warpmagig「pitch 壓低一點帶點扭曲」）：
     drive＞0 時先把波形過一道 tanh 軟削波（算一次、依 (src,drive) 快取，原檔 buffer 不動），再照 rate 變調。 */
  playMod(src, vol, mod){
    if(!src || !ctx()) return;
    const rate=(mod&&mod.rate)||1, drive=(mod&&mod.drive)||0;
    if(!drive){ playSrc(src, vol, false, { rate }); return; }
    const k=src+'|drive|'+drive, c=ctx();
    const go=b=>{ if(!b) return; let o=_fitCache[k];
      if(!o){ try{ o=c.createBuffer(b.numberOfChannels, b.length, b.sampleRate); const n=Math.tanh(drive);
        for(let q=0;q<b.numberOfChannels;q++){ const a=b.getChannelData(q), d=o.getChannelData(q); for(let i=0;i<a.length;i++) d[i]=Math.tanh(a[i]*drive)/n; }
        _fitCache[k]=o; }catch(_){ o=null; } }
      if(o) playWhenRunning(o, vol, Date.now(), false, { rate }, src); };
    const buf=_buffers[src]; if(buf) go(buf); else load(src).then(go);
  },
  /* ══ 保持音高的時間伸縮（ver -2692，Ray：「音效用 dragonroar 時間壓縮到吼叫那幾格 pitch 保持低沉」
     「不要改原音效 個別怪播放時用原 se 進行的調整而已」）══
     取原檔 [from,to] 秒那一段，伸縮成 dur 秒播出：疊接法（OLA，60ms Hann 窗、輸出 50% 重疊），
     音高不變（playbackRate 會連音高一起拉高，所以不用它）。結果依 (src,from,to,dur) 快取，原檔的 buffer 不動。 */
  playFit(src, vol, fit){
    if(!src || !fit || !ctx()) return;
    const k=src+'|'+fit.from+'|'+fit.to+'|'+fit.dur, c=ctx();
    const go=b=>{ if(!b) return; let o=_fitCache[k];
      if(!o){ o=_fitCache[k]=fitBuffer(c, b, +fit.from||0, (fit.to!=null ? +fit.to : b.duration), +fit.dur); }
      if(o) playWhenRunning(o, vol, Date.now(), false, null, src); };
    const buf=_buffers[src]; if(buf) go(buf); else load(src).then(go);
  },
  /* 播一支**可中止**的音效，回傳把手：`.stop(fadeMs)` 收掉它。
     用途：演出用的機械聲（Kerberos 的齒輪）必須跟著動畫收尾，不能自己響完 ——
     素材 6.9 秒、動畫只有 1.6 秒，不收的話門都開完了齒輪還在轉。
     ⚠ 收的時候要**斜降增益再 stop**，直接 stop 會有一聲喀。
     ⚠ 把手在音檔還沒解碼完就可能被呼叫 stop（演出被跳過）→ 記下 stopAt，
       等真的播起來再補做，否則會漏收。 */
  /* ══⚠⚠ **循環的環境音**（ver -1568，Ray：「waterfall 在場景內要一直 loop」）══
     與 `playCue` 是**同一個把手**（`stop(fadeMs)` 收），差別只有 `loop`。
     ⚠⚠ 它**永遠不會自己停** —— 所以呼叫端一定要答得出「誰收它」
       （§6.5.4 那張檢查表）。現在唯一的擁有者是 `story.playAmb`／`stopAmb`。
     ⚠ 走 SE 那一軌（`layerOf`）：環境音是「世界的聲音」，不是音樂（§6.6 的 -436）。 */
  playLoop(src, vol, swell, range){   // range:[a,b]：從頭播一次，之後只在 a～b 秒循環（12-31 米夏吸血：前奏不重複）
    const h = this.playCue(src, vol, swell);   // swell：開頭由小漸大（ver -2140）
    h.loop = true; h.range = range||null;
    /* ⚠⚠ `playCue` 在**已經解碼**時是同步播的（`playBuffer` 當場跑完）——
       那時 `h.node` 已經在，`loop` 要直接補在節點上；**還在解碼**時
       `h.node` 還是 null，`playBuffer` 會讀 `h.loop`（它在 start 之前讀）。
       兩條路都要蓋到，漏一條就是「有時候會 loop、有時候不會」—— 最難查的那一種。 */
    if(h.node){ try{ h.node.loop = true; if(range){ h.node.loopStart=range[0]; h.node.loopEnd=range[1]; }
      /* 閒置休眠（ver -1817）：這條路 `playBuffer` 開播時還不知道要循環，計數補在這裡。 */
      _idleLoops++; h.node.addEventListener('ended', ()=>{ _idleLoops=Math.max(0,_idleLoops-1); idleBusy(0); });
    }catch(_){} }
    return h;
  },
  playCue(src, vol, swell, offset){   // offset：從第幾秒起播（12-18 米夏注視：心跳第一下提早對上峰值）
    const h = { node:null, gain:null, ctx:null, stopAt:null, swell:swell||null, offset:offset||0,
      fade(ms){
        const c=this.ctx, g=this.gain, n=this.node;
        if(!c||!g||!n) return;
        const t=c.currentTime, d=Math.max(0.02,(ms||160)/1000);
        try{ g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value,t);
             g.gain.linearRampToValueAtTime(0.0001, t+d); n.stop(t+d+0.02); }catch(e){}
      },
      stop(ms){ if(this.node) this.fade(ms); else this.stopAt = (ms||160); } };
    playSrc(src, vol, false, h);
    return h;
  },

  /* 播放**語音**：與 play 的差別是走語音鏈（見上方 voiceChain 的說明）。
     ⚠ 由呼叫端決定層別，不是由 audio.js 猜檔名 —— 這一層的成員就是
       config 的 tuning.voiceKeys 那一份名單，判斷歸屬是呼叫端的事。 */
  playVoice(src, vol){ playSrc(src, vol, true); },
  /* 同一類語音一次只放一句（ver -3005，Ray：「連續點錯不要連續放 miss VO，播出中不會播第二個」）：
     `tag` 那一類還在播就**直接略過**（不打斷、不排隊）；真的播完（BufferSource 的 ended）才放開，
     沒播成的（載入失敗、逾時放棄、引擎暫停）也會放開 —— 用播放的真實狀態判斷，不用固定秒數冷卻。回傳有沒有開播。 */
  playVoiceOnce(tag, src, vol){ if(!src) return false; if(!this._voOnce) this._voOnce={}; if(this._voOnce[tag]) return false;
    this._voOnce[tag]=true; const h={ onEnd:()=>{ this._voOnce[tag]=false; } }; playSrc(src, vol, true, h); return true; },
  voiceBusy(tag){ return !!(this._voOnce && this._voOnce[tag]); },

  /* 語音輪播（ver -837，Ray：「有編 1、2 的都是輪播」）：`voice` 欄位寫成陣列＝
     發動一次換下一支；單支照舊原樣回傳。**唯一的輪播實作**（鐵律 8）——
     以前 saint 的 coopVoIdx 與 partner 的 voRotIdx 各記一個游標，現在都走這一支。
     游標以整份清單為鍵（純演出，不進存檔）。 */
  pickRot(v){
    if(!Array.isArray(v)) return v;
    if(!this._rot) this._rot = new Map();
    const k = v.join('|');
    const i = this._rot.get(k) || 0;
    this._rot.set(k, i + 1);
    /* 巢狀＝分組輪播（12-03，安雅失誤語音：「同一句不要重覆出」）：外層換組、組內再輪播一次。 */
    const x = v[i % v.length];
    return Array.isArray(x) ? this.pickRot(x) : x;
  },
  /* 洗牌輪播（12-04，Ray：「miss cheer 都不要固定順序 但是一輪不要重覆」）：每一輪把整份清單洗過一次、
     抽完才重洗 —— 同一輪不會重複；換輪時新一輪的第一支避開上一輪最後那一支（接縫也不連出）。
     游標同 pickRot 以整份清單為鍵（純演出，不進存檔）；巢狀元素抽到再遞迴洗一次。 */
  pickShuffle(v){
    if(!Array.isArray(v)) return v;
    if(!this._bag) this._bag = new Map();
    const k = v.join('|');
    let b = this._bag.get(k);
    if(!b) b = { left:[], last:-1 };
    if(!b.left.length){
      const idx = v.map((_,i)=>i);
      for(let i=idx.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [idx[i],idx[j]]=[idx[j],idx[i]]; }
      if(idx.length>1 && idx[0]===b.last){ const j=1+Math.floor(Math.random()*(idx.length-1)); [idx[0],idx[j]]=[idx[j],idx[0]]; }
      b.left = idx;
    }
    const i = b.left.shift(); b.last = i; this._bag.set(k, b);
    const x = v[i];
    return Array.isArray(x) ? this.pickShuffle(x) : x;
  },

  /* 語音鏈參數（main.js 開機時從 config 的 tuning.voiceChain 推進來）。
     傳 null／不呼叫＝不裝鏈，語音走一般路徑。 */
  setVoiceChain(cfg){ _voice = cfg || null; },

  /* 語音閃避參數（ver -847，main 開機從 tuning.loudness.voiceDuck 推進來）。 */
  setVoiceDuck(cfg){ if(cfg) _duck = Object.assign({}, _duck, cfg); },

  // 設定普攻槍聲候選（傳已解析路徑陣列，gunshot 隨機播其一；vol＝播放增益，未傳＝1）
  setShots(srcs, vol){ _shots = (srcs || []).filter(Boolean); _shotsVol = (vol==null ? 1 : vol);
    for(const s of _shots) _resident.add(s); },
  // 全域主音量（0~1）：SFX/合成音經 limiter 後的主音量節縮放、BGM 於各寫入點乘上係數。
  //   呼叫端（main.js）開機時從 config（tuning.masterVolume）設定；本模組維持葉節點不讀 config。
  /* 分軌音量（ver -397）：`'bgm' | 'se' | 'vo'`，0~1。玩家的偏好，與 config 的
     每支增益相乘（那份負責把三層拉齊，這一層負責讓玩家再調）。 */
  setLayerVolume(layer, v){
    if(!(layer in _layerVol)) return;
    _layerVol[layer] = Math.max(0, Math.min(1, v==null ? 1 : v));
    applyLayer(layer);
  },
  /* 分層基準（ver -441）：`{vo,se,bgm}`，開機時由 main.js 從 config 推進來。
     ⚠ 與 `setLayerVolume` 是兩件事（見 `_layerBase` 的說明），兩者相乘。 */
  setLayerBase(obj){
    if(!obj) return;
    for(const l in _layerBase) if(obj[l]!=null){
      _layerBase[l] = Math.max(0, +obj[l] || 0);
      applyLayer(l);
    }
  },

  /* 主音量是不是 0（＝靜音）。HTMLAudio 的退路要問它（iOS 上 volume 無效，只能不播／muted）。 */
  isSilent(){ return _master<=0; },
  /* BGM 現在的音量真相（驗證 iPhone 那條路用）：locked＝volume 寫不進去、wired＝接在 Web Audio 上。 */
  bgmDebug(){ const el=_bgmEl; return { locked:VOL_LOCKED, wired:!!(_bgmWire && _bgmWire.ctx===_ctx),
    gain:_bgmWire ? +_bgmWire.gain.gain.value.toFixed(3) : null, vol:el ? +elVol(el).toFixed(3) : null,
    elVolume:el ? el.volume : null, paused:el ? el.paused : null, song:_bgmPlaying, ctx:_ctx ? _ctx.state : null,
    target:+bgmTargetVol().toFixed(3),
    session:HAS_AUDIO_SESSION ? navigator.audioSession.type : null, blessed:el ? !!el.__blessed : null,
    idle:_idleOff ? 'off' : (_idleSusp ? 'susp' : 'on') }; },

  setMasterVolume(v){
    _master = Math.max(0, Math.min(1, v==null ? 1 : v));
    if(_busMaster) _busMaster.gain.value = _master;
    /* ⚠⚠ ver -1808（Ray：「靜音鈕在手機無效」）：**iOS 的 HTMLAudio `volume` 是唯讀的（永遠 1）**，
       把 BGM 音量設 0 在 iPhone 上什麼都不會發生。靜音要走 `muted`（iOS 認得這一個）。
       Web Audio 那條（音效）靠 `_busMaster` 本來就有效。 */
    if(_bgmEl) _bgmEl.muted = (_master<=0);
    const el=_bgmEl;
    if(el && !el.paused && !el.__fade) setElVol(el, bgmTargetVol());   // 播放中即時套用（淡入淡出中不干預）
  },

  // 合成「重擊感」：完防／格擋用。短促低頻衝擊 + 高頻噪音瞬態（打擊質感）。可重疊。
  heavyHit(){
    const c = ctx();
    if(!c) return;
    try{
      const t = c.currentTime;
      // 低頻衝擊：方波 180→60Hz 快速下滑
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(180, t);
      o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g); g.connect(busIn(c,'se'));
      o.start(t); o.stop(t + 0.2);
      // 瞬態噪音：高通後的短脈衝，增加「敲擊」咬合感
      const len = Math.floor(c.sampleRate * 0.06);
      const nb = c.createBuffer(1, len, c.sampleRate);
      const d = nb.getChannelData(0);
      for(let i=0;i<len;i++){ d[i] = (Math.random()*2-1) * (1 - i/len); }
      const n = c.createBufferSource(); n.buffer = nb;
      const ng = c.createGain(); ng.gain.setValueAtTime(0.3, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 800;
      n.connect(hp); hp.connect(ng); ng.connect(busIn(c,'se'));
      n.start(t); n.stop(t + 0.08);
    }catch(e){}
  },

  // 普攻槍聲：由 setShots 候選中隨機播一支（正確點擊/雙槍/聖徒化的主武器射擊共用）。
  gunshot(/* heavy */){
    if(!_shots.length) return;
    playSrc(_shots[Math.floor(Math.random()*_shots.length)], _shotsVol);
  },

  /* overkillBell（Overkill 進場鈴）已拆（ver -495 清死碼）：合成好了但從未接線 ——
     Overkill 進場實際走 heavyHit（combat）。要找回來翻 git 這一版之前。 */

  // ツケ板（拍子木）二丁：Boss S 級獎勵演出（銭湯インストール）毛筆字寫完後「チョン、チョン」兩聲。
  //   一聲＝極短噪聲 click（敲擊瞬態）+ 三部分音快速衰減（木質共鳴）；第二聲略強、間隔 0.55s。
  tsuke(){
    const c = ctx();
    if(!c) return;
    try{
      const hit=(t, gain)=>{
        // 敲擊瞬態：30ms 噪聲、平方衰減包絡、highpass 去悶
        const nb=c.createBuffer(1, Math.floor(c.sampleRate*0.03), c.sampleRate);
        const d=nb.getChannelData(0);
        for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2);
        const n=c.createBufferSource(); n.buffer=nb;
        const nf=c.createBiquadFilter(); nf.type='highpass'; nf.frequency.value=1800;
        const ng=c.createGain();
        ng.gain.setValueAtTime(gain*0.9, t);
        ng.gain.exponentialRampToValueAtTime(0.0001, t+0.03);
        n.connect(nf); nf.connect(ng); ng.connect(busIn(c,'se')); n.start(t);
        // 木質共鳴：[頻率Hz, 峰值, 衰減秒]，每打微幅走音（±2%）避免機械感
        [[2450,0.5,0.07],[1150,0.35,0.10],[3600,0.2,0.045]].forEach(p=>{
          const o=c.createOscillator(), g=c.createGain();
          o.type='triangle'; o.frequency.value=p[0]*(0.98+Math.random()*0.04);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(gain*p[1], t+0.004);
          g.gain.exponentialRampToValueAtTime(0.0001, t+p[2]);
          o.connect(g); g.connect(busIn(c,'se'));
          o.start(t); o.stop(t+p[2]+0.02);
        });
      };
      const t=c.currentTime+0.02;
      hit(t, 0.9); hit(t+0.55, 1.0);
    }catch(e){}
  },

  // 既有介面：本輪維持 no-op（合成音尚未搬回），供各模組安全呼叫、不報錯。
  sniperShot(){},
  wrong(){},
  hit(){},
  clear(){},
  ultCharge(){},
  confirm(){},
  // 通用按鈕音：main.js 以 setMenuClick 注入檔案（GeneralClick_SE）——所有未指定
  //   音效的按鈕（bindBtn/選單/對話推進）皆經 menuClick 出聲；未注入前維持無聲。
  //   （本模組維持葉節點不讀 config，檔案路徑/增益由呼叫端解析注入。）
  setMenuClick(src, gain){ _menuClickSrc = src || null; _menuClickGain = (gain==null ? 1 : gain);
    if(_menuClickSrc) _resident.add(_menuClickSrc); },
  menuClick(){ if(_menuClickSrc) playSrc(_menuClickSrc, _menuClickGain); },
  /* ══ 常駐音效（ver -1866）══ `releaseAudio` 永遠不放的那幾支：**不屬於任何一個畫面**、
     到處都會響的（點擊音、普攻槍聲、槍棺）。登記不會載它 —— 載照舊由各畫面的門做，
     這裡只保證「載過一次就不會被下一道門放掉」。
     ⚠ 只准放**又短又到處都用**的東西：放進來就等於退出讀取分工（鐵律 13）。 */
  addResident(srcs){ for(const s of [].concat(srcs||[])) if(s) _resident.add(s); },
  residents(){ return [..._resident]; },
};
let _menuClickSrc = null, _menuClickGain = 1;

/* ══ 切到背景＝音訊全停（ver -852，Ray 實測：電池的「背景活動」有 16 分鐘 ——
   分頁凍結時 rAF 與計時器會停，但**正在播的 <audio> 不會**，程序被音訊保活著
   在背景繼續燒電（§6.10 -388 早記過「audio 會維持音量繼續播」，當時只在進戰鬥收，
   鎖屏／切 App 這條路沒人收）。鐵律 10 的音訊版：看不見＝不准出聲。
   飛行頁是另一個 document，同一條規矩在 flight/index.html 自己那份（兩邊註解互指）。══
   · hidden → BGM 暫停（記下「本來在播」）＋ AudioContext suspend（WebAudio 音源一併靜止）。
   · visible → ctx resume（iOS 可能靜默失敗，之後任何手勢的 unlock 會再補）；
     那首曲子還是現任（_bgmPlaying 沒被中途 stopBgm 清掉）才接著播，
     音量直接寫回目標值 —— 背景期間可能凍在淡入淡出的半路上，不重設會停在半音量。
     ⚠ 這也堵「解鎖後 iOS 自己恢復舊曲、與程式新換的曲疊播」那一族的雙 BGM。 */
let _hiddenBgmResume = false;
let _bgmOff = false, _sfxOff = false;   // 發熱排除（ver -1805／-1810 拆兩半，見 SFX.setAudioOff）
document.addEventListener('visibilitychange', ()=>{
  if(document.hidden){
    const el=_bgmEl;
    _hiddenBgmResume = !!(el && !el.paused && el.src);
    if(_hiddenBgmResume){ try{ el.pause(); }catch(_){} }
    try{ if(_ctx && _ctx.state==='running') _ctx.suspend(); }catch(_){}
  }else{
    if(!_sfxOff){ try{ if(_ctx) _ctx.resume(); }catch(_){} }   // 發熱排除中（ver -1805）：切回前景也不恢復
    const el=_bgmEl;
    if(_hiddenBgmResume && el && _bgmPlaying && !_bgmOff){
      try{ clearInterval(el.__fade); el.__fade=null;
           setElVol(el, bgmTargetVol()); const p=bgmPlay(); if(p&&p.catch) p.catch(()=>{}); }catch(_){}
    }
    _hiddenBgmResume = false;
  }
});
