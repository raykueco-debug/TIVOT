#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""tools/devserver.py —— 開發用靜態伺服器（ver -1498）

    PORT=8200 python3 tools/devserver.py

與 `python3 -m http.server` 的差別**只有一件**：它收得下
`POST /__save/<白名單裡的路徑>`，把 body 寫進專案裡的那個檔。

⚠⚠⚠ **為什麼要有它**（Ray：「換 port 不該不見，寫進去就寫進去了，
  我每次重開都要再重畫一次不是很蠢嗎？」）：
  地圖編輯的筆畫本來只存在 `localStorage`，而 localStorage 是**綁 origin 的
  （含 port）** —— 8123 畫的東西 8200 看不到，清一次網站資料就全沒，
  而且玩家的瀏覽器裡根本沒有那份資料。
  ⇒ 真相搬到**檔案**（`flight/map_edits.json`）：換 port 照樣在、進得了版控、
    玩家也吃得到。瀏覽器那一份從此只是離線時的備援。

⚠⚠ **只准寫白名單裡的路徑**（`SAVE_OK`）：這是開發機上的伺服器，
  但它照樣是一個「任何人 POST 就能寫檔」的洞 —— 白名單是那道門。
  ⚠ 路徑一律以專案根目錄為準並 `realpath` 比對，擋掉 `../` 那一族。
⚠ 只聽 **127.0.0.1**（不是 0.0.0.0）：同一個網段上的別台機器不該寫得動這裡的檔。
  ⚠ 要用手機連進來測就自己改成 `''`，但那時白名單就是唯一的防線了。

⚠ ThreadingHTTPServer：單執行緒版會被一條 keep-alive 連線卡住，backlog 填滿
  之後新連線一律 connection refused —— 症狀與「伺服器被回收」一模一樣
  （ver -1370 實測）。這一條是從 `.claude/launch.json` 那段內嵌 python 搬過來的。
⚠⚠ 那三個 config（tivot / tivot-ray / tivot-verify）本來**各自抄了一份**同樣的
  程式碼 —— 現在三個都指到這一支（鐵律 7：一份實作）。
"""
import functools
import http.server
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ⚠ 白名單：**只有這幾個檔**寫得進來。新增之前先想「這個檔被亂寫會怎樣」。
SAVE_OK = {
    'flight/map_edits.json',      # 地圖編輯的筆畫（見 flight/index.html 的 MAPEDIT）
    'script/uc_sky_tune.js',      # 地下古城空戰背景的逐間調整值（tools/uc_sky_edit.html）
    'flight/enemy/sky3d_tune.json',   # 空中怪 3D 的調整值（遭遇測試面板的「儲存」，flight/drg3d.js）
    'tools/sky3d/_mark.png',      # 空戰 3D「圈給我」：Ray 圈的畫面（flight/drg3d.js 的 markOpen）
    'tools/sky3d/_mark.json',     # 同上的備註
}


# ══⚠⚠ 立繪調整工具（ver -1812，Ray：「管理人模式下新增工具，劇情播放器期間可調整立繪位置與大小，
#   儲存確認後永久寫入」）══════════════════════════════════════════════════════
# `POST /__tune`，body＝`{"kind":"src"|"base", "key":"<那一張的路徑字串，原樣>", "set":{"cm":…, "yShift":…, "fxShift":…}}`
# ⇒ 在 `script/speakers.js` 裡找到**唯一**那個 `src:'<key>'`（或 `base:'<key>'`），改它所在那個物件的
#   **第一層**欄位（有就換值、沒有就補在 `{` 後面）。真相照舊只有 speakers.js 一份（鐵律 7）。
# ⚠ 只准動這三個欄位、只准動這一個檔（白名單的同一個道理）。
# ⚠ 找不到／不只一處 ⇒ 409，不猜。
import json
import re

TUNE_FILE = 'script/speakers.js'
# body 可以帶 `"file"`，只准這兩個。⚠ ver -1833 起飛行頁直接讀 speakers.js（不再有自己的取景表），
# 立繪調整只寫 speakers.js；flight/index.html 留在白名單裡是給舊請求不報錯用的。
TUNE_FILES = {'script/speakers.js', 'flight/index.html'}
TUNE_KEYS = {'cm': 1, 'standCm': 1, 'yShift': 1, 'fxShift': 3}
TUNE_ENUM = {'side': ('L', 'R'),   # ver -1892：站左／站右（這一張的 `side`，同 speakers.js 既有的差分 side）
             # ver -1938：眨眼節奏（modules/blink.js）。one＝一般單眨／oneTwo＝一、二拍輪流／twoOne＝二、一拍輪流／off＝不眨
             'blink': ('one', 'oneTwo', 'twoOne', 'off')}
# ⚠ ver -1959：`eyeFx`（立繪層的眼部特效）已拿掉 —— Ray：「半眨、瞳顫、淚眼…都是單獨標記在該拍，
#   不是將該表情全域改成特效」。改由 `/__line set key:'eyes'` 寫在那一拍上（EYES_NAMES）。
TUNE_BOOL = {'flip'}   # ver -1866：水平翻轉（這一張一律翻，同 speakers.js 既有的 `flip:true`；寫 false＝蓋掉角色層的 true）   # 欄位 → 小數位數（standCm：ver -1827，兩份取景的頭頂要同一個數字）


def _depth_map(text, start):
    """從 start（一個 `{`）往後掃，回傳 (end, top)：end＝對應的 `}`，top＝落在第一層（非字串、非註解）的索引集合。"""
    depth = 0
    i = start
    n = len(text)
    top = set()
    while i < n:
        c = text[i]
        if c in '\'"`':
            q = c
            i += 1
            while i < n and text[i] != q:
                i += 2 if text[i] == '\\' else 1
            i += 1
            continue
        if text.startswith('//', i):
            j = text.find('\n', i)
            i = n if j < 0 else j
            continue
        if text.startswith('/*', i):
            j = text.find('*/', i + 2)
            i = n if j < 0 else j + 2
            continue
        if c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                return i, top
        elif depth == 1:
            top.add(i)
        i += 1
    return -1, top


def tune_patch(text, kind, key, sets):
    """同一張圖在檔裡出現幾次就寫幾次（ver -1823）：別名鍵（awkward／awkwerd…）或兩份表指到同一張圖時，
    它們本來就該是同一組取景（§6.5「同一張立繪＝同一個結果」）。一處都沒有 ⇒ 409。"""
    needle = "%s:'%s'" % (kind, key)
    n = text.count(needle)
    if n < 1:
        raise ValueError('找不到 %s' % needle)
    # 由後往前改：前面的索引不會被後面的改動推移
    ats = []
    i = text.find(needle)
    while i >= 0:
        ats.append(i)
        i = text.find(needle, i + 1)
    for at in reversed(ats):
        text = _patch_at(text, at, needle, sets)
    return text



# ══ 戰鬥對白的站位（ver -1892，Ray：「立繪調整要可以決定人物站左或右」）══
# `POST /__castside`，body＝`{"who":"cecilie_x","side":"left"|"right"}` ⇒ 改 config.js 的
# `tutorial.cast` 裡**那一行** `<who>: { … side:'…' … }` 的 side。只准這一欄、這一檔；找不到／不只一行 ⇒ 409。
def castside_patch(req):
    who, side = req.get('who') or '', req.get('side')
    if side not in ('left', 'right') or not re.match(r'^[a-z0-9_]+$', who):
        raise ValueError('參數不對')
    dst = os.path.join(ROOT, 'config.js')
    with open(dst, 'r', encoding='utf-8') as f:
        text = f.read()
    a = text.find('    cast: {')
    b = text.find('\n    },', a)
    if a < 0 or b < 0:
        raise ValueError('找不到 tutorial.cast')
    blk = text[a:b]
    rx = re.compile(r"^(\s+" + who + r"\s*:\s*\{[^\n]*?side:')(left|right)(')", re.M)
    ms = list(rx.finditer(blk))
    if len(ms) != 1:
        raise ValueError('cast 裡 %s 的 side 有 %d 處' % (who, len(ms)))
    m = ms[0]
    blk = blk[:m.start(2)] + side + blk[m.end(2):]
    out = text[:a] + blk + text[b:]
    tmp = dst + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        f.write(out)
    os.replace(tmp, dst)
    return who + '→' + side

def _patch_at(text, at, needle, sets):
    # 往回找包住它的那個 `{`（同一層）
    depth = 0
    i = at - 1
    while i >= 0:
        if text[i] == '}':
            depth += 1
        elif text[i] == '{':
            if depth == 0:
                break
            depth -= 1
        i -= 1
    if i < 0:
        raise ValueError('找不到包住 %s 的物件' % needle)
    start = i
    end, top = _depth_map(text, start)
    if end < 0:
        raise ValueError('物件沒有收尾')
    body = text[start:end + 1]
    for k, v in sets.items():
        if (k not in TUNE_KEYS and k not in TUNE_BOOL and k not in TUNE_ENUM) or v is None:
            continue
        if k in TUNE_ENUM:
            if v not in TUNE_ENUM[k]:
                continue
            val = "'%s'" % v
            vre = r"'[A-Za-z]*'"
        elif k in TUNE_BOOL:
            val = 'true' if v else 'false'
            vre = r'(?:true|false)'
        else:
            val = ('%.' + str(TUNE_KEYS[k]) + 'f') % float(v)
            val = val.rstrip('0').rstrip('.') if '.' in val else val
            if val in ('', '-0'):
                val = '0'
            vre = r'-?[\d.]+'
        hit = None
        for m in re.finditer(r'\b' + k + r'\s*:\s*' + vre, body):
            if (start + m.start()) in top:
                hit = m
                break
        if hit:
            body = body[:hit.start()] + k + ':' + val + body[hit.end():]
        else:
            body = '{ ' + k + ':' + val + ',' + body[1:]
        # 重算第一層索引（長度變了）
        text2 = text[:start] + body + text[end + 1:]
        end2, top = _depth_map(text2, start)
        text, end = text2, end2
        body = text[start:end + 1]
    return text


# ══⚠⚠ 改某一拍的立繪（ver -1826，Ray：「管理者功能，對話、戰鬥中點立繪可以更改該拍的立繪」）══
# `POST /__beat`，body＝`{"text":台詞, "old":舊差分(null＝沒寫), "new":新差分, "field":"expr"|"img",
#                        "prev":上一拍台詞?, "next":下一拍台詞?}`
# 在腳本檔裡找**同一行**同時有 `'台詞'` 與舊差分的那一行；不只一行就用前後一拍的台詞（上下 6 行內）篩；
# 還是不只一行（或一行都沒有）⇒ 409，不猜。只改那一行的差分字面：
#   field=expr：`expr:'舊'` → `expr:'新'`，或輔助函式的第一個參數 `ren('舊',` → `ren('新',`（舊＝null 也吃）
#   field=img ：`img:'舊'` → `img:'新'`（戰鬥內對白）
# 前後一拍往外找幾行（ver -1866 由 6 放寬：拍子之間常隔著一大段註解，實測主線開場「啊！」與下一拍隔 11 行）。
NEAR = 20
BEAT_FILES = ['script/town.js', 'script/mainScript.js', 'script/uc_story.js', 'config.js', 'script/evaluation.js',
              'flight/talks.js', 'flight/index.html',   # 飛行對白（ver -1827）：field=who ⇒ `who:'renna/relief'`
              'i18n/zh.js']   # ver -1912（Ray：「有些台詞改不了」）：教學戰的台詞住在中文語言包（config.tutorial 由它覆寫），不在腳本檔


def _js_str(s):
    return "'" + str(s).replace('\\', '\\\\').replace("'", "\\'").replace('\n', '\\n') + "'"


_NOEXPR = r"""(?:null|''|"")"""   # 「沒寫表情」在腳本裡的三種寫法


def _beat_line_ok(line, text, old, field):
    if _js_str(text) not in line:
        return False
    if field == 'img':
        return ("img:" + _js_str(old)) in line.replace(' ', '')
    if field == 'who':
        return ("who:" + _js_str(old)) in line.replace(' ', '')
    if old is None or old == '':   # 沒寫表情：腳本裡可能是 null 也可能是 ''（ver -2361：蘿芮那一拍改不了就是這個）
        return bool(re.search(r"\b[a-zA-Z_]\w*\(\s*" + _NOEXPR + r"\s*,", line) or re.search(r"expr\s*:\s*" + _NOEXPR, line))
    return bool(re.search(r"expr\s*:\s*" + re.escape(_js_str(old)), line) or
                re.search(r"\b[a-zA-Z_]\w*\(\s*" + re.escape(_js_str(old)) + r"\s*,", line))


def _beat_replace(line, old, new, field):
    if field == 'img':
        return re.sub(r"img\s*:\s*" + re.escape(_js_str(old)), "img:" + _js_str(new), line, count=1)
    if field == 'who':
        return re.sub(r"who\s*:\s*" + re.escape(_js_str(old)), "who:" + _js_str(new), line, count=1)
    olit = _NOEXPR if (old is None or old == '') else re.escape(_js_str(old))
    out, n = re.subn(r"expr(\s*):(\s*)" + olit, lambda m: 'expr' + m.group(1) + ':' + m.group(2) + _js_str(new), line, count=1)
    if n:
        return out
    return re.sub(r"(\b[a-zA-Z_]\w*\(\s*)" + olit + r"(\s*,)", lambda m: m.group(1) + _js_str(new) + m.group(2), line, count=1)


def beat_patch(req):
    text, old, new = req.get('text') or '', req.get('old'), req.get('new')
    field = req.get('field') or 'expr'
    hits = []
    for rel in BEAT_FILES:
        path = os.path.join(ROOT, rel)
        with open(path, 'r', encoding='utf-8') as f:
            lines = f.read().split('\n')
        for i, ln in enumerate(lines):
            if _beat_line_ok(ln, text, old, field):
                hits.append((rel, i, lines))
    def near(h, t, lo, hi):
        if t is None:
            return True
        lit = _js_str(t)
        return any(lit in h[2][j] for j in range(max(0, h[1] + lo), min(len(h[2]), h[1] + hi + 1)) if j != h[1])
    if len(hits) > 1:
        hits = [h for h in hits if near(h, req.get('prev'), -NEAR, -1) and near(h, req.get('next'), 1, NEAR)]
    if len(hits) != 1:
        raise ValueError('找到 %d 行符合（要剛好一行）：台詞 %s／舊差分 %s' % (len(hits), _js_str(text), old))
    rel, i, lines = hits[0]
    newline = _beat_replace(lines[i], old, new, field)
    if newline == lines[i]:
        raise ValueError('那一行改不動：' + lines[i].strip()[:80])
    lines[i] = newline
    dst = os.path.join(ROOT, rel)
    tmp = dst + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))
    os.replace(tmp, dst)
    return '%s:%d' % (rel, i + 1)


# ══ 改某一拍的台詞（ver -1828，Ray：「對話框也插個編輯鈕改台詞」）══
# `POST /__text`，body＝`{"text":原台詞, "new":新台詞, "prev":上一拍?, "next":下一拍?}`
# 同 `/__beat` 的定位法（同一行有 `'原台詞'`；不只一行就用前後一拍篩），只把那一行的那個字串換掉。
def text_patch(req):
    text, new = req.get('text'), req.get('new')
    if text is None or new is None:
        raise ValueError('缺 text／new')
    lit = _js_str(text)
    hits = []
    for rel in BEAT_FILES:
        path = os.path.join(ROOT, rel)
        with open(path, 'r', encoding='utf-8') as f:
            lines = f.read().split('\n')
        for i, ln in enumerate(lines):
            if lit in ln:
                hits.append((rel, i, lines))
    def near(h, t, lo, hi):
        if t is None:
            return True
        l2 = _js_str(t)
        return any(l2 in h[2][j] for j in range(max(0, h[1] + lo), min(len(h[2]), h[1] + hi + 1)) if j != h[1])
    # `mark`＝這一拍同一行一定有的字面（差分名／img 鍵／who）—— 兩條支線同一句台詞時靠它分開。
    if len(hits) > 1 and req.get('mark'):
        mk = _js_str(req['mark'])
        hits = [h for h in hits if mk in h[2][h[1]]] or hits
    if len(hits) > 1:
        hits = [h for h in hits if near(h, req.get('prev'), -NEAR, -1) and near(h, req.get('next'), 1, NEAR)]
    if len(hits) != 1:
        # 退路（ver -2150，Ray 截圖：娜塔莉那段連續好幾句「……」，前後一拍也是「……」⇒ 六行篩不開）：
        # 改走整拍定位 `_find_beat`（前後各 80 拍的序列比對），只在那一拍的範圍裡換字串。
        if req.get('before') or req.get('after'):
            rel2, text2, s0, e0, _beats_, _b = _find_beat(req, BEAT_FILES)
            seg = text2[s0:e0 + 1]
            if seg.count(lit) != 1:
                raise ValueError('那一拍有 %d 處同樣的字串，不猜：%s' % (seg.count(lit), seg.strip()[:80]))
            _write_text(rel2, text2[:s0] + seg.replace(lit, _js_str(new), 1) + text2[e0 + 1:])
            return '%s:%d' % (rel2, _line_of(text2, s0) + 1)
        raise ValueError('找到 %d 行有這句（要剛好一行）：%s' % (len(hits), lit))
    rel, i, lines = hits[0]
    if lines[i].count(lit) != 1:
        raise ValueError('那一行有 %d 處同樣的字串，不猜：%s' % (lines[i].count(lit), lines[i].strip()[:80]))
    lines[i] = lines[i].replace(lit, _js_str(new), 1)
    dst = os.path.join(ROOT, rel)
    tmp = dst + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))
    os.replace(tmp, dst)
    return '%s:%d' % (rel, i + 1)


# ══ 插入／刪除一拍（ver -1866，Ray：「除了編輯對話，也加入插入、刪除對話功能」）══
# `POST /__line`，body＝`{"op":"insert"|"delete", "text":定位用的原台詞, "mark":差分?, "prev":?, "next":?,
#                        "where":"before"|"after", "beat":{"speaker","expr","text"}}`
# 定位同 `/__text`（原台詞＋差分＋前後一拍，要剛好一拍）。拍子可以跨多行：從台詞那一行開頭
#   （`{` 或 `ren(`）括號配對到結尾（`_beat_span`）；台詞不在拍子第一行、或配對不起來 ⇒ 409，不猜。
# ⚠ 只准動主線與城鎮兩支腳本（戰鬥對白／飛行閒聊的格式不同）。
LINE_FILES = ['script/town.js', 'script/mainScript.js', 'script/uc_story.js']   # uc_story：12-19，少了它深淵樹海那一段存什麼都 409


FX_NAME = re.compile(r'^[a-z]+$')


def _fx_literal(v):
    """對話框效果（ver -1870）：None／空 ⇒ None；一個 ⇒ 'fear'；多個 ⇒ ['fear','sweat']。"""
    vals = [x for x in ([v] if isinstance(v, str) else (v or [])) if isinstance(x, str) and FX_NAME.match(x)]
    if not vals:
        return None
    if len(vals) == 1:
        return _js_str(vals[0])
    return '[' + ','.join(_js_str(x) for x in vals) + ']'


SE_ARR = r"(?<![\w$.])se\s*:\s*\[[^\]]*\]"
FX_ANY = r"bubbleFx\s*:\s*(?:'[^']*'|\[[^\]]*\])"


def _beat_literal(b):
    sp = str(b.get('speaker') or 'NARRATION')
    if not re.match(r'^[A-Za-z_][A-Za-z0-9_]*$', sp):
        raise ValueError('speaker 不合法：' + sp)
    txt = b.get('text') or ''
    if sp == 'PLAYER' and not txt:
        fx = _fx_literal(b.get('bubbleFx'))   # ver -1872：空白框也帶得了效果
        return "{ speaker:'PLAYER', blank:true" + (", bubbleFx:" + fx if fx else '') + " },"
    out = "{ speaker:" + _js_str(sp) + ", text:" + _js_str(txt)
    ex = b.get('expr')
    if sp not in ('NARRATION', 'PLAYER'):
        out += ", portrait:{ char:" + _js_str(sp) + ", expr:" + ('null' if not ex else _js_str(ex)) + ", show:true }"
    fx = _fx_literal(b.get('bubbleFx'))
    if fx:
        out += ", bubbleFx:" + fx
    return out + " },"


BLANK_TAG = '\u0001B'
KEY_SEP = '\u0002'
_STR = r"'((?:[^'\\]|\\.)*)'"


def _js_unstr(s):
    return re.sub(r"\\(.)", lambda m: {'n': '\n', 't': '\t'}.get(m.group(1), m.group(1)), s)


HELPER_BEAT = r"\s*(?:Object\.assign\(\s*)*%s\("   # uc_story.js 的短寫：blank()＝主角空白框、beat()＝無台詞演出拍（12-19）


def _beat_key(chunk):
    """一拍在序列比對裡的鑰匙：空白框 ⇒ BLANK_TAG；有台詞 ⇒「台詞 + KEY_SEP + 差分」；其餘 ⇒ None（不比）。
    ⚠ 差分也要比（ver -1873）：同一段對白抄在兩個分支裡時，台詞常常一字不差、只有表情不同。
    ⚠ 與 story.js 的 edLocate 那一支 `key()` 是同一個格式，改一邊要改另一邊。"""
    if re.search(r"blank\s*:\s*true", chunk) or re.match(HELPER_BEAT % 'blank', chunk):
        return BLANK_TAG
    if re.match(HELPER_BEAT % 'beat', chunk):
        return KEY_SEP
    m = re.match(r"\s*(?:Object\.assign\(\s*)*[A-Za-z_]\w*\(\s*(null|" + _STR + r")\s*,\s*" + _STR, chunk)
    if m:
        return _js_unstr(m.group(3)) + KEY_SEP + (_js_unstr(m.group(2)) if m.group(2) is not None else '')
    m = re.search(r"\btext\s*:\s*" + _STR, chunk)
    if m:
        e = re.search(r"\bexpr\s*:\s*" + _STR, chunk)
        return _js_unstr(m.group(1)) + KEY_SEP + (_js_unstr(e.group(1)) if e else '')
    return None


def _scan(text):
    """整份檔掃一次（ver -1874）：回傳 (配對表 open→close, 陣列元素的起點清單)。
    元素起點＝字串／註解之外、前一個有意義的字元是 `[` 或 `,`，而且接著是 `{` 或 `名字(`。
    ⚠ 以前是「一拍＝從行首開始、結尾只剩逗號的那幾行」—— `ren(...) ],`（拍子後面同一行接陣列收尾）
      與 `meet:{ lines:[ { speaker:… },`（拍子從行中間開始）都認不出來，插入／刪除就「找到 0 拍」。"""
    n = len(text)
    match, stack, starts = {}, [], []
    prev_sig = '['          # 檔頭視為在陣列開頭之後（不會真的用到）
    i = 0
    while i < n:
        c = text[i]
        if c in '\'"`':
            q = c
            i += 1
            while i < n and text[i] != q:
                i += 2 if text[i] == '\\' else 1
            i += 1
            prev_sig = q
            continue
        if text.startswith('//', i):
            j = text.find('\n', i)
            i = n if j < 0 else j
            continue
        if text.startswith('/*', i):
            j = text.find('*/', i + 2)
            i = n if j < 0 else j + 2
            continue
        if c.isspace():
            i += 1
            continue
        if prev_sig in '[,' and (c == '{' or c.isalpha() or c in '_$'):
            if c == '{':
                starts.append(i)
            else:
                m = re.match(r'[A-Za-z_$][\w$.]*\(', text[i:i + 80])
                if m:
                    starts.append(i)
        if c in '([{':
            stack.append(i)
        elif c in ')]}':
            if stack:
                match[stack.pop()] = i
        prev_sig = c
        i += 1
    return match, starts


def _elements(text):
    """(起點, 結尾那個括號的位置) —— 起點是 `名字(` 就配對那個 `(`。"""
    match, starts = _scan(text)
    out = []
    for s in starts:
        o = s if text[s] == '{' else text.index('(', s)
        e = match.get(o)
        if e is not None:
            out.append((s, e))
    return out


def _is_beat(seg):
    if seg.startswith('{'):
        m = re.search(r"\bspeaker\s*:|\[", re.sub(FX_ANY + '|' + SE_ARR, '', seg))   # 多選效果與多支音效的 `[` 不算（它們在 speaker 前面）
        return bool(m) and m.group(0) != '['
    return bool(re.match(r"(Object\.assign\(\s*)*[A-Za-z_]\w*\(\s*(null|')", seg) or re.match(HELPER_BEAT % '(?:blank|beat)', seg))


def _beats(text):
    """這一份檔裡所有的拍（依位置排，最內層）：[(起點, 結尾, 鑰匙)]。"""
    els = sorted((s, e) for s, e in _elements(text) if _is_beat(text[s:e + 1]))
    out = []
    for k, (s, e) in enumerate(els):
        # 只留最內層的拍：元素是正確巢狀的，下一個拍的起點落在自己裡面 ⇒ 自己是外層
        if k + 1 < len(els) and els[k + 1][0] <= e:
            continue
        out.append((s, e, _beat_key(text[s:e + 1])))
    return out


def _line_of(text, off):
    return text.count('\n', 0, off)


def _find_beat(req, files):
    """原台詞（＋差分＋前後一拍＋前後序列）→ 剛好一拍：(rel, text, 起點, 結尾, beats, 第幾拍)。"""
    want = None if req.get('blank') else (req.get('text') or '')
    hits = []
    for rel in files:
        with open(os.path.join(ROOT, rel), 'r', encoding='utf-8') as f:
            text = f.read()
        beats = _beats(text)
        for b, (s, e, key) in enumerate(beats):
            if key is None:
                continue
            if want is None:
                ok = key == BLANK_TAG
            else:
                ok = key != BLANK_TAG and key.split(KEY_SEP, 1)[0] == want
            if ok:
                hits.append((rel, text, s, e, beats, b))

    def seg(h):
        return h[1][h[2]:h[3] + 1]

    def txt(h, k):
        b = h[5] + k
        if b < 0 or b >= len(h[4]):
            return None
        key = h[4][b][2]
        return key.split(KEY_SEP, 1)[0] if key and key != BLANK_TAG else None

    if len(hits) > 1 and req.get('mark'):
        mk = _js_str(req['mark'])
        hits = [h for h in hits if mk in seg(h)] or hits
    if len(hits) > 1 and (req.get('prev') is not None or req.get('next') is not None):
        narrowed = [h for h in hits
                    if (req.get('prev') is None or txt(h, -1) == req['prev'])
                    and (req.get('next') is None or txt(h, 1) == req['next'])]
        hits = narrowed or hits
    if len(hits) > 1 and (req.get('before') or req.get('after')):
        hits = _pick_by_seq(hits, req.get('before') or [], req.get('after') or [])
    if len(hits) != 1:
        raise ValueError('找到 %d 拍（要剛好一拍）：%s' % (len(hits), '（空白框）' if want is None else _js_str(want)))
    return hits[0]


def _pick_by_seq(hits, before, after):
    scored = []
    for h in hits:
        beats, b = h[4], h[5]
        score = 0
        for k, want in enumerate(before, 1):            # 由近到遠，連續對得上才加分
            if b - k < 0 or beats[b - k][2] != want:
                break
            if want is not None:
                score += 1
        for k, want in enumerate(after, 1):
            if b + k >= len(beats) or beats[b + k][2] != want:
                break
            if want is not None:
                score += 1
        scored.append((score, h))
    best = max(sc for sc, _ in scored)
    top = [h for sc, h in scored if sc == best]
    return top if best > 0 else hits


def _write_text(rel, text):
    dst = os.path.join(ROOT, rel)
    tmp = dst + '.tmp'
    with open(tmp, 'w', encoding='utf-8', newline='') as f:
        f.write(text)
    os.replace(tmp, dst)


_TOK = re.compile(r"'(?:[^'\\\n]|\\.)*'|\"(?:[^\"\\\n]|\\.)*\"|`(?:[^`\\]|\\.)*`|//[^\n]*|/\*.*?\*/", re.S)   # 一個字串或一段註解


def _val_end(text, i):
    """值從 i 開始 → 它結束的位置（同一層的 `,` `}` `]` `)` 之前，不含尾巴的空白與註解）。"""
    depth, end = 0, i
    while i < len(text):
        m = _TOK.match(text, i)
        if m:
            i = m.end()
            if m.group(0)[0] != '/':
                end = i
            continue
        c = text[i]
        if c in '([{':
            depth += 1
        elif c in ')]}':
            if not depth:
                break
            depth -= 1
        elif c == ',' and not depth:
            break
        i += 1
        if not c.isspace():
            end = i
    return end


def _key_span(seg, key):
    """`key:值` 在 seg 裡的 (起點, 值的起點, 結尾)；字串與註解裡的不算。沒有 ⇒ None。"""
    rx = re.compile(r"(?<![\w$.])" + key + r"\s*:\s*")
    i = 0
    while i < len(seg):
        m = _TOK.match(seg, i)
        if m:
            i = m.end()
            continue
        m = rx.match(seg, i)
        if m:
            return i, m.end(), _val_end(seg, m.end())
        i += 1
    return None


def _assign_obj(seg):
    """`Object.assign(…, { … })` 最後那個物件的 `{` 的位置；不是這種寫法 ⇒ None。"""
    if not seg.startswith('Object.assign('):
        return None
    i, last = len('Object.assign('), None
    while i < len(seg):
        while i < len(seg) and seg[i].isspace():
            i += 1
        last, i = i, _val_end(seg, i)
        while i < len(seg) and seg[i] != ',':
            i += 1
        i += 1
    return last if last is not None and seg[last:last + 1] == '{' else None


def _set_key_seg(seg, key, lit):
    """一拍的原始碼 seg → 把 `key` 設成 lit（原始碼字串；None＝拿掉）後的 seg。
    ⚠ 五個鍵（bubbleFx／eyes／shake／flip／se）都走這一支（鐵律 8）。12-19 前是四份一樣的正則，
      `se:[{…},{…}]` 這種巢狀的值會讓它把鍵塞進音效物件裡。"""
    sp = _key_span(seg, key)
    if sp:
        a, v, e = sp
        if lit:
            return seg[:v] + lit + seg[e:]
        m = re.match(r"\s*,", seg[e:])
        head = seg[:a].rstrip()
        if m:                                           # 後面還有鍵：連同逗號拿掉
            s2 = head + seg[e + m.end():]
        else:                                           # 最後一個鍵：拿掉前面的逗號
            s2 = (head[:-1].rstrip() if head.endswith(',') else head) + seg[e:]
        s2 = re.sub(r",\s*\{\s*\}\s*\)$", ')', s2)      # 變成空物件 ⇒ 一起拿掉
        m = re.match(r"^Object\.assign\((.*)\)$", s2, re.S)
        if m and _val_end(m.group(1), 0) == len(m.group(1).rstrip()):
            return m.group(1)                           # 只剩原本那一拍 ⇒ 拆掉包裝
        return s2
    if not lit:
        return seg
    if seg.startswith('{'):
        return '{ ' + key + ':' + lit + ',' + seg[1:]
    o = _assign_obj(seg)                                # 已經包過一層 ⇒ 塞進最後那個物件
    if o is not None:
        return seg[:o] + '{ ' + key + ':' + lit + ',' + seg[o + 1:]
    return 'Object.assign(' + seg + ', { ' + key + ':' + lit + ' })'


def _set_fx_seg(seg, value):
    return _set_key_seg(seg, 'bubbleFx', _fx_literal(value))


# ver -1959：這一拍的眼睛標記（modules/eyefx.js 的 MARKS，改一邊要改另一邊）。
EYES_NAMES = ('half', 'tremble', 'trembleslow', 'tear')


def _set_eyes_seg(seg, value):
    vals = [x for x in ([value] if isinstance(value, str) else (value or [])) if x in EYES_NAMES]
    return _set_key_seg(seg, 'eyes', None if not vals else (_js_str(vals[0]) if len(vals) == 1 else '[' + ','.join(_js_str(x) for x in vals) + ']'))


def _set_shake_seg(seg, value):
    """None＝拿掉；'bubble'＝只抖框；True＝全畫面（ver -1881，Ray：「讓我可以在編輯中拿掉」）。"""
    return _set_key_seg(seg, 'shake', None if value in (None, '', False) else ("'bubble'" if value == 'bubble' else 'true'))


def _set_bool_seg(seg, key, on):
    return _set_key_seg(seg, key, 'true' if on else None)


# ══ 這一拍的音效 `se`（12-19，A.L.：「編輯器加入音效欄 放個+號可以放複數音效」）══
#   值＝'名' ／ { n:'名', delay:毫秒, vol:倍率, … } ／ 以上的陣列（story.playSe 吃的那三種）。名字可帶副檔名（沒登記在音效表的檔）。
SE_NAME = re.compile(r'^\w+(?:\.(?:m4a|mp3)(?:\?v=\w+)?)?$')
SE_NUM = ('delay', 'vol', 'stopAfter', 'swell', 'swellFrom')


def _se_one(x):
    if isinstance(x, str):
        x = {'n': x}
    if not isinstance(x, dict) or not SE_NAME.match(str(x.get('n') or '')):
        raise ValueError('音效名不合法：%s' % (x,))
    out = []
    for k, v in x.items():
        if k == 'n':
            continue
        if k in SE_NUM and isinstance(v, (int, float)) and not isinstance(v, bool) and 0 <= v <= 600000:
            out.append('%s:%s' % (k, ('%.3f' % v).rstrip('0').rstrip('.')))
        elif k in ('dust', 'force') and (v is True or (isinstance(v, str) and re.match(r'^\w+$', v))):
            out.append(k + ':' + ('true' if v is True else _js_str(v)))
        else:
            raise ValueError('音效的欄位不合法：%s=%s' % (k, v))
    return '{ ' + ', '.join(['n:' + _js_str(x['n'])] + out) + ' }' if out else _js_str(x['n'])


def _set_se_seg(seg, value):
    xs = [_se_one(x) for x in (value if isinstance(value, list) else [value] if value else [])]
    return _set_key_seg(seg, 'se', None if not xs else xs[0] if len(xs) == 1 else '[' + ', '.join(xs) + ']')


def _se_names(val, text):
    """`se:` 的值（原始碼）→ 裡面的音效名。值是常數名（RELOADS）⇒ 到同一份檔裡找它的內容。"""
    m = re.match(r"^[A-Za-z_]\w*$", val)
    if m and val not in ('null', 'true', 'false'):
        d = re.search(r"\b" + val + r"\s*=\s*(?=['\[{])", text)
        val = text[d.end():_val_end(text, d.end())] if d else ''
    return re.findall(r"(?:^|[\[,]|\bn\s*:)\s*'(\w+(?:\.\w+)?)(?:\?v=\w+)?'", val)


def se_list():
    """編輯器「音效」頁的清單：{ used:{名:次數}, files:[se/…, vo/…] }。「用過」＝從腳本現數，不另外維護名單（鐵律 7）。"""
    used = {}
    def count(code, text):
        for m in re.finditer(r"(?<![\w$.])(?:se|seFollow|amb)\s*:\s*", code):
            for n in _se_names(code[m.end():_val_end(code, m.end())], text):
                used[n] = used.get(n, 0) + 1
    for rel in LINE_FILES + ['flight/index.html', 'flight/talks.js', 'config.js']:
        with open(os.path.join(ROOT, rel), 'r', encoding='utf-8') as f:
            text = _TOK.sub(lambda m: m.group(0) if m.group(0)[0] != '/' else ' ', f.read())
        if rel in LINE_FILES:
            count(text, text)
        else:                                           # 這幾份還有別的資料：只數對白拍
            for s, e in _wspans(text):
                if _wkey(text[s:e + 1]) is not None:
                    count(text[s:e + 1], text)
    files = [d + '/' + f for d in ('se', 'vo') for f in sorted(os.listdir(os.path.join(ROOT, 'resources/audio', d)))
             if SE_NAME.match(f) and '.' in f and not f.startswith('_')]
    return {'used': used, 'files': files}


def line_patch(req):
    op = req.get('op')
    if op not in ('insert', 'delete', 'set'):
        raise ValueError('op 只能是 insert／delete／set')
    rel, text, s, e, _, _ = _find_beat(req, LINE_FILES)
    ln = _line_of(text, s) + 1
    ls = text.rfind('\n', 0, s) + 1                     # 起點那一行的行首
    le = text.find('\n', e)
    le = len(text) if le < 0 else le                    # 結尾那一行的行尾
    if op == 'set':
        key = req.get('key')
        if key not in ('bubbleFx', 'shake', 'flip', 'eyes', 'se'):
            raise ValueError('set 只准改 bubbleFx／shake／flip／eyes／se')
        seg = text[s:e + 1]
        if key == 'eyes':
            new = _set_eyes_seg(seg, req.get('value'))
        elif key == 'flip':
            new = _set_bool_seg(seg, 'flip', bool(req.get('value')))
        else:
            new = {'bubbleFx': _set_fx_seg, 'shake': _set_shake_seg, 'se': _set_se_seg}[key](seg, req.get('value'))
        if new == seg:
            return '%s:%d 沒有變動' % (rel, ln)
        _write_text(rel, text[:s] + new + text[e + 1:])
        return '%s:%d' % (rel, ln)
    after = e + 1                                       # 拍子後面緊接的逗號算這一拍的
    m = re.match(r'[ \t]*,', text[after:le])
    comma = bool(m)
    if m:
        after += m.end()
    lead = text[ls:s]                                   # 同一行、拍子前面的東西
    tail = text[after:le]                               # 同一行、拍子（與它的逗號）後面的東西
    only_ws_lead = not lead.strip()
    tail_is_comment = (not tail.strip()) or tail.strip().startswith('//') or tail.strip().startswith('/*')
    if op == 'delete':
        gone = re.sub(r'\s+', ' ', text[s:e + 1])[:60]
        prev_nl = ls - 1                                # 上一行的行尾（換行字元的位置）
        prev_ls = text.rfind('\n', 0, prev_nl) + 1 if prev_nl >= 0 else 0
        prev_line = text[prev_ls:prev_nl] if prev_nl >= 0 else ''
        if only_ws_lead and tail_is_comment:
            new = text[:ls] + text[le + 1:]             # 整行（連同註解）都是這一拍 ⇒ 拿掉整行
        elif only_ws_lead and re.match(r'\s*[\]\})]', tail) and prev_nl >= 0 and '//' not in prev_line and '/*' not in prev_line:
            # 這一行只剩陣列收尾（`],`）⇒ 接回上一行，上一行多出來的逗號一併拿掉（插入時補的）
            head = prev_line.rstrip()
            head = head[:-1] if head.endswith(',') else head
            new = text[:prev_ls] + head + ' ' + tail.strip() + text[le:]
        elif not only_ws_lead and not tail.strip():
            # 拍子在行尾、前面還有別的（`lines:[ `）⇒ 下一行接回來
            nxt = re.match(r'\n[ \t]*', text[le:])
            new = text[:s] + text[le + (nxt.end() if nxt else 0):]
        else:
            new = text[:s] + text[after:].lstrip(' \t')   # 行裡還有別的 ⇒ 只拿掉這一拍
        _write_text(rel, new)
        return '%s:%d 刪除 %s' % (rel, ln, gone)
    ind = lead if only_ws_lead else ' ' * len(lead)
    lit = _beat_literal(req.get('beat') or {})
    if req.get('where') == 'before':
        if only_ws_lead:
            new = text[:ls] + ind + lit + '\n' + text[ls:]
        else:
            new = text[:s] + lit + '\n' + ind + text[s:]
        _write_text(rel, new)
        return '%s:%d 插入' % (rel, ln)
    if not comma:                                       # 這一拍原本是清單的最後一個 ⇒ 先補逗號
        text = text[:e + 1] + ',' + text[e + 1:]
        after, le = e + 2, le + 1
        tail = text[after:le]
        tail_is_comment = (not tail.strip()) or tail.strip().startswith('//') or tail.strip().startswith('/*')
    if tail_is_comment:
        new = text[:le] + '\n' + ind + lit + text[le:]
    else:
        new = text[:after] + '\n' + ind + lit + ' ' + tail.lstrip() + text[le:]
    _write_text(rel, new)
    return '%s:%d 插入' % (rel, ln + 1)


def beat_span_patch(req):
    """`/__beat` 的退路（ver -1866）：差分寫在拍子的另一行（跨多行的物件）時，以整拍為範圍換 `expr`。"""
    if (req.get('field') or 'expr') != 'expr':
        raise ValueError('只支援 expr')
    old, new = req.get('old'), req.get('new')
    rel, text, s, e, _, _ = _find_beat(req, BEAT_FILES)   # ver -1881：帶 mark／before／after（序列比對）
    olit = _NOEXPR if (old is None or old == '') else re.escape(_js_str(old))
    seg = text[s:e + 1]
    out, n = re.subn(r"expr(\s*):(\s*)" + olit, lambda m: 'expr' + m.group(1) + ':' + m.group(2) + _js_str(new), seg, count=1)
    if not n:
        raise ValueError('那一拍裡找不到 expr:%s' % ('null' if old is None else _js_str(old)))
    _write_text(rel, text[:s] + out + text[e + 1:])
    return '%s:%d' % (rel, _line_of(text, s) + 1)


# ══ 飛行／戰鬥對白的整拍編輯（12-15，A.L.：「飛行及戰鬥畫面的對話立繪調整走劇情編輯器一樣的格式」）══
# `POST /__wline`，body＝`{"fmt":"who"|"img", "op":"set"|"insert"|"delete", "who":, "img":, "text":, "blank":?,
#                         "before":[鑰匙…], "after":[鑰匙…], "key":, "value":, "where":, "beat":}`
#   fmt=who：飛行（`{ who:'renna/ask', text:i18nT('…') }`）；fmt=img：戰鬥內對白（`{ who:'anya', img:'tut_anya_nod', text:… }`）。
#   一拍＝一個「裡面沒有巢狀物件、而且有 who: 或 blank:true」的 `{…}`；定位＝台詞＋角色，不只一拍就比前後序列，仍不唯一 ⇒ 409，不猜。
# ⚠ 鑰匙的格式與 modules 那兩邊的 `wkey()` 一樣（本尊 id ＋ '\u0002' ＋ 台詞；空白框 '\u0001B'），改一邊要改另一邊。
WLINE_FILES = {'who': ['flight/index.html', 'flight/talks.js'], 'img': ['config.js', 'i18n/zh.js']}
_WSTR = r"'(?:[^'\\\n]|\\.)*'"
_SE_KEY = re.compile(r"(?<![\w$.])se\s*:\s*")
WOPEN = re.compile(r"\{\s*(?=[A-Za-z_]\w*\s*:)")


def _wspans(text):
    """所有「裡面沒有巢狀物件」的 `{…}`（`se:[{…}]` 例外，那是拍子自己的音效）：[(起點, 結尾那個 `}` 的位置)]。字串與註解裡的括號不算。"""
    out, n = [], len(text)
    for m in WOPEN.finditer(text):
        i = m.end()
        while i < n:
            c = text[i]
            if c == 's' and _SE_KEY.match(text, i):
                i = _val_end(text, _SE_KEY.match(text, i).end())
                continue
            if c in '\'"`':
                i += 1
                while i < n and text[i] != c and text[i] != '\n':
                    i += 2 if text[i] == '\\' else 1
            elif c == '/' and text[i + 1:i + 2] == '/':
                i = text.find('\n', i)
                if i < 0:
                    break
            elif c == '/' and text[i + 1:i + 2] == '*':
                i = text.find('*/', i + 2) + 1
                if i <= 0:
                    break
            elif c == '{':
                break
            elif c == '}':
                out.append((m.start(), i))
                break
            i += 1
    return out
WID = re.compile(r'^[A-Za-z0-9_]+(?:/[A-Za-z0-9_]+)?$')


def _wfield(seg, name):
    m = re.search(r"\b" + name + r"\s*:\s*(?:i18nT\(\s*)?(" + _WSTR + ")", seg)
    return _js_unstr(m.group(1)[1:-1]) if m else None


def _wkey(seg):
    if re.search(r"\bblank\s*:\s*true", seg):
        return BLANK_TAG
    who = _wfield(seg, 'who')
    if who is None:
        return None
    return who.split('/')[0] + KEY_SEP + (_wfield(seg, 'text') or '')


def _wset(seg, key, value):
    if key in ('bubbleFx', 'eyes', 'shake', 'se'):
        return {'bubbleFx': _set_fx_seg, 'eyes': _set_eyes_seg, 'shake': _set_shake_seg, 'se': _set_se_seg}[key](seg, value)
    if key == 'text':
        lit = _js_str(value)
        out, n = re.subn(r"(\btext\s*:\s*(?:i18nT\(\s*)?)" + _WSTR, lambda m: m.group(1) + lit, seg, count=1)
    elif key in ('who', 'img'):
        if not WID.match(str(value or '')):
            raise ValueError('%s 不合法：%s' % (key, value))
        out, n = re.subn(r"(\b" + key + r"\s*:\s*)" + _WSTR, lambda m: m.group(1) + _js_str(value), seg, count=1)
        if not n and key == 'img':        # 用角色預設圖的那一拍沒寫 img ⇒ 補在 who 後面
            out, n = re.subn(r"(\bwho\s*:\s*" + _WSTR + ")", lambda m: m.group(1) + ", img:" + _js_str(value), seg, count=1)
    else:
        raise ValueError('set 不准改 ' + str(key))
    if not n:
        raise ValueError('那一拍裡找不到 ' + key)
    return out


def _wliteral(fmt, b, i18n):
    sp, ex, txt = str(b.get('speaker') or ''), b.get('expr'), b.get('text') or ''
    if not WID.match(sp) or (ex and not WID.match(str(ex))):
        raise ValueError('角色或差分不合法：%s／%s' % (sp, ex))
    tl = ("i18nT(" + _js_str(txt) + ")") if (txt and i18n) else _js_str(txt)
    if fmt == 'who':
        out = "{ who:" + _js_str(sp + ('/' + ex if ex else '')) + ", text:" + tl
    elif sp == 'player':
        out = "{ blank:true"
    else:
        out = "{ who:" + _js_str(sp) + (", img:" + _js_str(ex) if ex else '') + ", text:" + tl
    fx = _fx_literal(b.get('bubbleFx'))
    return out + (", bubbleFx:" + fx if fx else '') + " }"


def wline_patch(req):
    fmt, op = req.get('fmt'), req.get('op')
    if fmt not in WLINE_FILES or op not in ('set', 'insert', 'delete'):
        raise ValueError('fmt／op 不對')
    want = BLANK_TAG if req.get('blank') else str(req.get('who') or '').split('/')[0] + KEY_SEP + (req.get('text') or '')
    hits = []
    for rel in WLINE_FILES[fmt]:
        with open(os.path.join(ROOT, rel), 'r', encoding='utf-8', newline='') as f:
            text = f.read()
        beats = []
        for s, e in _wspans(text):
            k = _wkey(text[s:e + 1])
            if k is not None:
                beats.append((s, e, k))
        hits += [(rel, text, s, e, beats, i) for i, (s, e, k) in enumerate(beats) if k == want]
    if len(hits) > 1 and (req.get('before') or req.get('after')):
        hits = _pick_by_seq(hits, req.get('before') or [], req.get('after') or [])
    if len(hits) > 1:                                    # 還分不出來：差分／圖也要一樣
        mk = req.get('img') if fmt == 'img' else req.get('who')
        hits = [h for h in hits if mk and _js_str(mk) in h[1][h[2]:h[3] + 1]] or hits
    if len(hits) != 1:
        raise ValueError('找到 %d 拍（要剛好一拍）：%s' % (len(hits), want.replace(KEY_SEP, '：') if want != BLANK_TAG else '（空白框）'))
    rel, text, s, e, _, _ = hits[0]
    seg, ln = text[s:e + 1], _line_of(text, s) + 1
    nl = '\r\n' if '\r\n' in text else '\n'
    if op == 'set':
        new = _wset(seg, req.get('key'), req.get('value'))
        if new == seg:
            return '%s:%d 沒有變動' % (rel, ln)
        _write_text(rel, text[:s] + new + text[e + 1:])
        return '%s:%d' % (rel, ln)
    ls = text.rfind('\n', 0, s) + 1
    le = text.find('\n', e)
    le = len(text) if le < 0 else le
    if text[le - 1:le] == '\r':
        le -= 1
    m = re.match(r'[ \t]*,', text[e + 1:le])
    after = e + 1 + (m.end() if m else 0)
    tail = text[after:le].strip()
    own = not text[ls:s].strip() and (not tail or tail.startswith('//') or (tail.startswith('/*') and tail.endswith('*/')))
    if op == 'delete':
        gone = re.sub(r'\s+', ' ', seg)[:60]
        if own:
            nxt = text.find('\n', le)
            new = text[:ls] + text[(nxt + 1 if nxt >= 0 else le):]
        else:
            new = text[:s] + text[after:].lstrip(' \t')
        _write_text(rel, new)
        return '%s:%d 刪除 %s' % (rel, ln, gone)
    lit = _wliteral(fmt, req.get('beat') or {}, 'i18nT(' in seg or (not req.get('text') and rel != 'i18n/zh.js'))
    ind = text[ls:s]
    if req.get('where') == 'before':
        new = (text[:s] + lit + ',' + nl + ind + text[s:]) if own else (text[:s] + lit + ', ' + text[s:])
        _write_text(rel, new)
        return '%s:%d 插入' % (rel, ln)
    if own:
        new = text[:e + 1] + ',' + text[after:le] + nl + ind + lit + ',' + text[le:]
    else:
        new = text[:e + 1] + ', ' + lit + text[e + 1:]
    _write_text(rel, new)
    return '%s:%d 插入' % (rel, ln + (1 if own else 0))


# ══ 敵人立繪的取景（ver -1883，Ray：「戰鬥中鎖血鈕取消，改成編輯敵立繪」）══
# `POST /__efit`，body＝`{"key":敵人卡鑰匙, "fit":{mode?,pos?,scale?,shiftY?,flip?}}`（flip：水平翻轉，ver -2131）
# 在 `script/enemies.js` 那一張卡裡把 `fit:{…}` 那一行換掉；沒有那一行就插在 `image:` 之後。
# ⚠ 只動那一行，卡上其他東西（註解）一個字都不碰（同 enemies_xlsx 的就地改值）。
EFIT_FILE = 'script/enemies.js'


def _efit_literal(fit):
    parts = []
    if fit.get('mode'):
        parts.append("mode:" + _js_str(fit['mode']))
    if fit.get('pos'):
        parts.append("pos:" + _js_str(fit['pos']))
    for k in ('scale', 'shiftY'):
        v = fit.get(k)
        if v is not None and float(v) != (1.0 if k == 'scale' else 0.0):
            parts.append("%s:%s" % (k, ('%.3f' % float(v)).rstrip('0').rstrip('.')))
    if fit.get('flip'):
        parts.append("flip:true")
    return '{ ' + ', '.join(parts) + ' }' if parts else '{}'


def efit_patch(req):
    key, fit = req.get('key') or '', req.get('fit') or {}
    if not re.match(r'^[A-Za-z_][A-Za-z0-9_]*$', key):
        raise ValueError('敵人卡鑰匙不合法：' + key)
    path = os.path.join(ROOT, EFIT_FILE)
    with open(path, 'r', encoding='utf-8', newline='') as f:
        text = f.read()
    m = re.search(r'^    ' + re.escape(key) + r': \{.*$', text, re.M)
    if not m:   # 衍生卡：`ENEMIES.<鑰匙> = Object.assign(…, { …fit:{…}…`（12-21 尼莫夢境戰）——只換那一行的 fit
        m1 = re.search(r'^ENEMIES\.' + re.escape(key) + r' = Object\.assign\([^\n]*?(fit:\{[^}\n]*\})', text, re.M)
        if not m1:
            raise ValueError('找不到敵人卡：' + key)
        lit = 'fit:' + _efit_literal(fit)
        _write_text(EFIT_FILE, text[:m1.start(1)] + lit + text[m1.end(1):])
        return '%s:%s %s' % (EFIT_FILE, key, lit)
    end = text.index('\n    },', m.start())
    blk = text[m.start():end]
    lit = 'fit:' + _efit_literal(fit) + ','
    m2 = re.search(r'^(      )fit\s*:\s*\{[^\n]*?\},?', blk, re.M)
    if m2:
        nb = blk[:m2.start()] + '      ' + lit + blk[m2.end():]
    else:
        m3 = re.search(r'^      image\s*:[^\n]*\n', blk, re.M)
        if not m3:
            raise ValueError('那張卡沒有 fit 也沒有 image 那一行：' + key)
        nb = blk[:m3.end()] + '      ' + lit + '   // ver -1883 敵立繪編輯面板\n' + blk[m3.end():]
    _write_text(EFIT_FILE, text[:m.start()] + nb + text[end:])
    return '%s:%s %s' % (EFIT_FILE, key, lit)



# ══ 戰鬥背景的地面上緣（ver -3004，Ray：「影子只會打在地上」）══
# `POST /__floor`，body＝`{"name":背景檔名鑰匙, "ratio":0~1 或 null}`：整段重寫 config.js 的 `/*FLOOR*/{…}/*END*/`（鑰匙排序），null＝刪掉那一筆。
def floor_patch(req):
    name, ratio = str(req.get('name') or ''), req.get('ratio')
    if not re.match(r'^[a-z0-9_.\-]+$', name):
        raise ValueError('背景鑰匙不合法：' + name)
    path = os.path.join(ROOT, 'config.js')
    with open(path, 'r', encoding='utf-8', newline='') as f:
        text = f.read()
    m = re.search(r'/\*FLOOR\*/(.*?)/\*END\*/', text, re.S)
    if not m:
        raise ValueError('config.js 找不到 /*FLOOR*/ 那一段')
    d = json.loads(m.group(1) or '{}')
    if ratio is None:
        d.pop(name, None)
    else:
        d[name] = round(max(0.0, min(1.0, float(ratio))), 4)
    lit = '{' + ', '.join('"%s":%s' % (k, d[k]) for k in sorted(d)) + '}'
    _write_text('config.js', text[:m.start(1)] + lit + text[m.end(1):])
    return 'config.js FLOOR_TOP %s=%s' % (name, d.get(name))


# ══ 點錯生怪的位置（ver -2982，Ray：「敵圖怎麼沒法調 SPAWN 怪」）══
# `POST /__espawn`，body＝`{"key":本體卡鑰匙, "spawn":{card,hp,side?,x?,y?,size?}}`：把那張卡的 `missSpawn:{…}` 那一行換掉（行尾註解保留）。
def espawn_patch(req):
    key, sp = req.get('key') or '', req.get('spawn') or {}
    if not re.match(r'^[A-Za-z_][A-Za-z0-9_]*$', key):
        raise ValueError('敵人卡鑰匙不合法：' + key)
    path = os.path.join(ROOT, EFIT_FILE)
    with open(path, 'r', encoding='utf-8', newline='') as f:
        text = f.read()
    m = re.search(r'^    ' + re.escape(key) + r': \{.*$', text, re.M)
    if not m:
        raise ValueError('找不到敵人卡：' + key)
    end = text.index('\n    },', m.start())
    blk = text[m.start():end]
    card = sp.get('card') or ''
    card_lit = ('[' + ','.join(_js_str(c) for c in card) + ']') if isinstance(card, list) else _js_str(card)   # 名單＝隨機挑一隻（ver -2989）
    parts = ["card:" + card_lit, "hp:%d" % int(sp.get('hp') or 100)]
    if sp.get('side'):
        parts.append("side:" + _js_str(sp['side']))
    if sp.get('max'):
        parts.append("max:%d" % int(sp['max']))
    fmt = lambda v: ('%.3f' % float(v)).rstrip('0').rstrip('.') or '0'
    if isinstance(sp.get('slots'), list):   # 兩個站位（ver -2990）
        parts.append("slots:[" + ", ".join(("{ x:%s, y:%s, size:%s" % (fmt(t.get('x', 0)), fmt(t.get('y', 0)), fmt(t.get('size', 0.62)))) + ((", z:%d" % int(t['z'])) if t.get('z') else "") + " }" for t in sp['slots']) + "]")   # z＝圖層（12-18）
    for k in ('x', 'y', 'size'):
        if sp.get(k) is not None:
            parts.append("%s:%s" % (k, fmt(sp[k])))
    lit = 'missSpawn:{ ' + ', '.join(parts) + ' },'
    m2 = re.search(r'^      missSpawn\s*:\s*\{', blk, re.M)
    if not m2:
        raise ValueError('那張卡沒有 missSpawn：' + key)
    # 括號配對找整段 missSpawn:{…} 的結尾（ver -2991：裡面有 slots:[{…}]，舊的非貪婪 \},? 停在第一個站位，每存一次就留一截殘尾）
    depth, k = 0, m2.end() - 1
    while k < len(blk):
        if blk[k] in '{[':
            depth += 1
        elif blk[k] in '}]':
            depth -= 1
            if depth == 0:
                break
        k += 1
    end2 = k + 1
    if end2 < len(blk) and blk[end2] == ',':
        end2 += 1
    nb = blk[:m2.start()] + '      ' + lit + blk[end2:]
    _write_text(EFIT_FILE, text[:m.start()] + nb + text[end:])
    return '%s:%s %s' % (EFIT_FILE, key, lit)


# ══ 群戰成員的位置與大小（ver -2632，Ray：「讓各怪可以被滑鼠點選拖移縮放」）══
# `POST /__glayout`，body＝`{"dir":群戰卡的 group.dir, "layout":{"<n>":[左右, 上下, 縮放], …}}`
# 只改 `script/group_layout.js` 裡 `/*GLAYOUT*/ … /*END*/` 那一段 JSON（整段重寫、鑰匙排序），其他字不碰。
GLAYOUT_FILE = 'script/group_layout.js'


def glayout_patch(req):
    d, lay = req.get('dir') or '', req.get('layout') or {}
    if not re.match(r'^resources/[A-Za-z0-9_/.\-]+/$', d):
        raise ValueError('group.dir 不合法：' + d)
    clean = {}
    for n, v in lay.items():
        if not re.match(r'^[0-9]+$', str(n)) or not isinstance(v, list) or len(v) != 3:
            raise ValueError('成員格式不合法：%s %r' % (n, v))
        x, y, k = float(v[0]), float(v[1]), float(v[2])
        if not (0.05 <= k <= 20):
            raise ValueError('縮放超出範圍：%s' % k)
        if abs(x) < 0.05 and abs(y) < 0.05 and abs(k - 1) < 0.0005:
            continue   # 原位：不寫
        clean[str(int(n))] = [round(x, 1), round(y, 1), round(k, 4)]
    path = os.path.join(ROOT, GLAYOUT_FILE)
    with open(path, 'r', encoding='utf-8', newline='') as f:
        text = f.read()
    a, b = text.index('/*GLAYOUT*/') + len('/*GLAYOUT*/'), text.index('/*END*/')
    data = json.loads(text[a:b] or '{}')
    if clean:
        data[d] = clean
    else:
        data.pop(d, None)
    body = json.dumps(data, ensure_ascii=False, sort_keys=True, indent=1)
    _write_text(GLAYOUT_FILE, text[:a] + body + text[b:])
    return '%s %s %s' % (GLAYOUT_FILE, d, json.dumps(clean))


# ══ 群戰編組（ver -2635，tools/group_editor.html）══
# `POST /__gcomp`，body＝`{"key":"canyon_mix2", "comp":{"canvas":[1536,1024], "members":[{stem,k,x,y,flip?,air?},…]}}`
# 只改 `script/group_comps.js` 裡 `/*GCOMP*/ … /*END*/` 那一段 JSON 的那一組（其他組原樣），整段重寫。
GCOMP_FILE = 'script/group_comps.js'


def gcomp_patch(req):
    key, comp = req.get('key') or '', req.get('comp') or {}
    if not re.match(r'^[A-Za-z_][A-Za-z0-9_]*$', key):
        raise ValueError('編組鑰匙不合法：' + key)
    cv = comp.get('canvas') or [1536, 1024]
    members = []
    for m in comp.get('members') or []:
        stem = str(m.get('stem') or '')
        if not re.match(r'^[A-Za-z0-9_]+$', stem):
            raise ValueError('立繪檔名不合法：' + stem)
        if not os.path.exists(os.path.join(ROOT, 'resources', 'enemy', stem + '.webp')):
            raise ValueError('找不到立繪：resources/enemy/%s.webp' % stem)
        k = float(m.get('k') or 0)
        if not (0.02 <= k <= 5):
            raise ValueError('縮放超出範圍：%s' % k)
        mm = {'stem': stem, 'k': round(k, 4), 'x': round(float(m.get('x') or 0), 1), 'y': round(float(m.get('y') or 0), 1)}
        if m.get('flip'): mm['flip'] = 1
        if m.get('air'): mm['air'] = 1
        if m.get('focus'): mm['focus'] = 1   # 攻擊拉到中間；沒寫＝原地（ver -2640，Ray：「全部預設不跑中」）
        members.append(mm)
    
    path = os.path.join(ROOT, GCOMP_FILE)
    with open(path, 'r', encoding='utf-8', newline='') as f:
        text = f.read()
    a, b = text.index('/*GCOMP*/') + len('/*GCOMP*/'), text.index('/*END*/')
    data = json.loads(text[a:b] or '{}')
    if members:
        data[key] = {'canvas': [int(cv[0]), int(cv[1])], 'members': members}
    else:
        data.pop(key, None)   # 一隻都沒有＝這一組拿掉（背景編組回到「照舊抽池子」）
    body = json.dumps(data, ensure_ascii=False, indent=1)
    _write_text(GCOMP_FILE, text[:a] + body + text[b:])
    return '%s %s：%d 隻' % (GCOMP_FILE, key, len(members))

class Handler(http.server.SimpleHTTPRequestHandler):
    def _fail(self, code, msg):
        body = msg.encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'text/plain; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path.split('?')[0] == '/__text':
            try:
                n = int(self.headers.get('Content-Length') or 0)
                req = json.loads(self.rfile.read(n).decode('utf-8'))
                sys.stderr.write('[devserver] text %s\n' % json.dumps(req, ensure_ascii=False))
                where = text_patch(req)
            except ValueError as e:
                return self._fail(409, str(e))
            except Exception as e:                        # noqa: BLE001
                return self._fail(500, '寫檔失敗：%s' % e)
            return self._fail(200, 'ok ' + where)
        if self.path.split('?')[0] == '/__castside':
            try:
                n = int(self.headers.get('Content-Length') or 0)
                req = json.loads(self.rfile.read(n).decode('utf-8'))
                sys.stderr.write('[devserver] castside %s\n' % json.dumps(req, ensure_ascii=False))
                where = castside_patch(req)
            except ValueError as e:
                return self._fail(409, str(e))
            except Exception as e:                        # noqa: BLE001
                return self._fail(500, '寫檔失敗：%s' % e)
            return self._fail(200, 'ok ' + where)
        if self.path.split('?')[0] == '/__efit':
            try:
                n = int(self.headers.get('Content-Length') or 0)
                req = json.loads(self.rfile.read(n).decode('utf-8'))
                sys.stderr.write('[devserver] efit %s\n' % json.dumps(req, ensure_ascii=False))
                where = efit_patch(req)
            except ValueError as e:
                return self._fail(409, str(e))
            except Exception as e:                        # noqa: BLE001
                return self._fail(500, '寫檔失敗：%s' % e)
            return self._fail(200, 'ok ' + where)
        if self.path.split('?')[0] == '/__floor':
            try:
                n = int(self.headers.get('Content-Length') or 0)
                req = json.loads(self.rfile.read(n).decode('utf-8'))
                where = floor_patch(req)
            except ValueError as e:
                return self._fail(409, str(e))
            except Exception as e:                        # noqa: BLE001
                return self._fail(500, '寫檔失敗：%s' % e)
            return self._fail(200, 'ok ' + where)
        if self.path.split('?')[0] == '/__espawn':
            try:
                n = int(self.headers.get('Content-Length') or 0)
                req = json.loads(self.rfile.read(n).decode('utf-8'))
                sys.stderr.write('[devserver] espawn %s\n' % json.dumps(req, ensure_ascii=False))
                where = espawn_patch(req)
            except ValueError as e:
                return self._fail(409, str(e))
            except Exception as e:                        # noqa: BLE001
                return self._fail(500, '寫檔失敗：%s' % e)
            return self._fail(200, 'ok ' + where)
        if self.path.split('?')[0] == '/__glayout':
            try:
                n = int(self.headers.get('Content-Length') or 0)
                req = json.loads(self.rfile.read(n).decode('utf-8'))
                sys.stderr.write('[devserver] glayout %s\n' % json.dumps(req, ensure_ascii=False))
                where = glayout_patch(req)
            except ValueError as e:
                return self._fail(409, str(e))
            except Exception as e:                        # noqa: BLE001
                return self._fail(500, '寫檔失敗：%s' % e)
            return self._fail(200, 'ok ' + where)
        if self.path.split('?')[0] == '/__gcomp':
            try:
                n = int(self.headers.get('Content-Length') or 0)
                req = json.loads(self.rfile.read(n).decode('utf-8'))
                sys.stderr.write('[devserver] gcomp %s\n' % req.get('key'))
                where = gcomp_patch(req)
            except ValueError as e:
                return self._fail(409, str(e))
            except Exception as e:                        # noqa: BLE001
                return self._fail(500, '寫檔失敗：%s' % e)
            return self._fail(200, 'ok ' + where)
        if self.path.split('?')[0] == '/__wline':
            try:
                n = int(self.headers.get('Content-Length') or 0)
                req = json.loads(self.rfile.read(n).decode('utf-8'))
                sys.stderr.write('[devserver] wline %s\n' % json.dumps(req, ensure_ascii=False))
                where = wline_patch(req)
            except ValueError as e:
                return self._fail(409, str(e))
            except Exception as e:                        # noqa: BLE001
                return self._fail(500, '寫檔失敗：%s' % e)
            return self._fail(200, 'ok ' + where)
        if self.path.split('?')[0] == '/__line':
            try:
                n = int(self.headers.get('Content-Length') or 0)
                req = json.loads(self.rfile.read(n).decode('utf-8'))
                sys.stderr.write('[devserver] line %s\n' % json.dumps(req, ensure_ascii=False))
                where = line_patch(req)
            except ValueError as e:
                return self._fail(409, str(e))
            except Exception as e:                        # noqa: BLE001
                return self._fail(500, '寫檔失敗：%s' % e)
            return self._fail(200, 'ok ' + where)
        if self.path.split('?')[0] == '/__beat':
            try:
                n = int(self.headers.get('Content-Length') or 0)
                req = json.loads(self.rfile.read(n).decode('utf-8'))
                sys.stderr.write('[devserver] beat %s\n' % json.dumps(req, ensure_ascii=False))
                try:
                    where = beat_patch(req)
                except ValueError as e1:        # 差分寫在拍子的另一行（跨多行）⇒ 以整拍為範圍再試一次
                    try:
                        where = beat_span_patch(req)
                    except ValueError:
                        raise e1
            except ValueError as e:
                return self._fail(409, str(e))
            except Exception as e:                        # noqa: BLE001
                return self._fail(500, '寫檔失敗：%s' % e)
            return self._fail(200, 'ok ' + where)
        if self.path.split('?')[0] == '/__tune':
            try:
                n = int(self.headers.get('Content-Length') or 0)
                req = json.loads(self.rfile.read(n).decode('utf-8'))
                sys.stderr.write('[devserver] tune %s\n' % json.dumps(req, ensure_ascii=False))
                rel = req.get('file') or TUNE_FILE
                if rel not in TUNE_FILES:
                    return self._fail(403, '不在白名單裡：' + rel)
                dst = os.path.join(ROOT, rel)
                with open(dst, 'r', encoding='utf-8') as f:
                    text = f.read()
                # 批次（ver -1825，「標準化」＝一個角色的所有立繪套同一組值）：`items:[{kind,key}]`，
                # 同一個檔只讀寫一次；找不到的那幾張跳過、回報數字（整批都找不到才算失敗）。
                if req.get('items'):
                    out, hit, miss = text, 0, []
                    for it in req['items']:
                        try:
                            out = tune_patch(out, it.get('kind'), it.get('key'), req.get('set') or {})
                            hit += 1
                        except ValueError:
                            miss.append(it.get('key'))
                    if not hit:
                        return self._fail(409, '一張都找不到（%d 張）' % len(miss))
                    tmp = dst + '.tmp'
                    with open(tmp, 'w', encoding='utf-8') as f:
                        f.write(out)
                    os.replace(tmp, dst)
                    return self._fail(200, 'ok %d/%d' % (hit, hit + len(miss)))
                out = tune_patch(text, req.get('kind'), req.get('key'), req.get('set') or {})
                tmp = dst + '.tmp'
                with open(tmp, 'w', encoding='utf-8') as f:
                    f.write(out)
                os.replace(tmp, dst)
            except ValueError as e:
                return self._fail(409, str(e))
            except Exception as e:                        # noqa: BLE001
                return self._fail(500, '寫檔失敗：%s' % e)
            return self._fail(200, 'ok')
        if not self.path.startswith('/__save/'):
            return self._fail(404, 'no such endpoint')
        rel = self.path[len('/__save/'):].split('?')[0].lstrip('/')
        if rel not in SAVE_OK:
            return self._fail(403, '不在白名單裡：' + rel)
        dst = os.path.realpath(os.path.join(ROOT, rel))
        if os.path.commonpath([dst, ROOT]) != ROOT:      # 擋 `../`
            return self._fail(403, '路徑跑到專案外面了')
        try:
            n = int(self.headers.get('Content-Length') or 0)
            data = self.rfile.read(n)
            # ⚠ 先寫暫存再 replace：寫到一半斷線不會留下半個檔
            #   （那個檔一壞，開機就沒有地形了，而且看不出為什麼）。
            tmp = dst + '.tmp'
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with open(tmp, 'wb') as f:
                f.write(data)
            os.replace(tmp, dst)
        except Exception as e:                            # noqa: BLE001
            return self._fail(500, '寫檔失敗：%s' % e)
        self._fail(200, 'ok %d bytes' % len(data))

    def do_GET(self):
        if self.path.split('?')[0] == '/__selist':        # 編輯器「音效」頁的清單（12-19）
            try:
                body = json.dumps(se_list(), ensure_ascii=False)
            except Exception as e:                        # noqa: BLE001
                return self._fail(500, '讀不到音效清單：%s' % e)
            return self._fail(200, body)
        return super().do_GET()

    def log_message(self, fmt, *args):
        # POST 要看得到（存檔有沒有進來）；GET 太吵，維持 http.server 的預設行為
        if args and str(args[0]).startswith('POST'):
            sys.stderr.write('[devserver] %s\n' % (fmt % args))


def main():
    port = int(os.environ.get('PORT', '8000'))
    h = functools.partial(Handler, directory=ROOT)
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), h)
    srv.daemon_threads = True
    print('serving on', port, '（可存檔：' + '、'.join(sorted(SAVE_OK)) + '）', flush=True)
    srv.serve_forever()


if __name__ == '__main__':
    main()
