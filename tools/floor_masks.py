#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""tools/floor_masks.py —— 戰鬥背景的「地面遮罩」：盤點、標記、出檔（12-06）

    py -X utf8 tools/floor_masks.py            # 盤點 → 改寫 resources/background/_floor_list.md
    py -X utf8 tools/floor_masks.py --check    # 只印缺哪幾張；有缺就 exit 1（交新圖後跑）
    py -X utf8 tools/floor_masks.py --build    # 依 _floor_polys.jsonl 重出全部 <背景名>_floor.webp

⚠⚠⚠ 規矩（Ray 12-06）：「每張戰鬥用圖都要切地」「影子不要打到牆上 影子只能在地上」
  「把已經做好的標記 因為後面還會增加新圖 新圖也一律要做上」
  ⇒ **交任何新的戰鬥背景，同一批就要附遮罩**；交完跑一次本工具，清單要全 ✔。

遮罩規格：
  · 檔名 `<背景基底名>_floor.webp`，與背景**同資料夾、同尺寸**；地面 alpha 255（白），其餘全透明。
  · **一個地點一張**：同地點的時段差分（_Dawn/_Day/_Dusk/_night/_midnight）構圖相同，共用。
  · 天空／空戰背景（`sky_*`）不切。
  · 形狀的唯一真相是 `resources/background/_floor_polys.jsonl`（每行一張：0~1 正規化多邊形，
    `poly`／`polys`＋可選 `holes`）—— 要修邊就改那一行再 `--build`，**不要手修 webp**（鐵律 7）。
  · 做法是看圖手描多邊形；⛔ 不用非商用授權的分割模型（RMBG 那一族）。

「戰鬥用背景」怎麼算（與 modules/enemy.js 的 battleBgNameOf 同一套來源）：
  ① script/town.js：有 `siege`／`wildSpawn` 的城的每一格，或 acts 裡有 battle 的格（含 `rebuild.bg` 換圖）
  ② `winsmoor_siege` 守城戰的每一格
  ③ config.js 戰鬥卡與 script/enemies.js 敵人卡上的 `bg`
  ⚠ 寧可多切不可漏：多一張遮罩無害，漏一張就是影子打上牆。
"""
import io, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POLYS = os.path.join(ROOT, 'resources', 'background', '_floor_polys.jsonl')
LIST = os.path.join(ROOT, 'resources', 'background', '_floor_list.md')
BANDS = ['', '_day', '_dawn', '_dusk', '_night', '_midnight', '_dd']
EXT = ('.webp', '.png', '.jpg', '.jpeg')

NODE_JS = r"""
import { pathToFileURL } from 'url';
const m = await import(pathToFileURL(process.argv[1]+'/script/town.js').href);
const out=[];
for(const [tid,t] of Object.entries(m.TOWNS)){
  const townBattle = !!(t.siege||t.wildSpawn||t.defend);
  for(const [nid,n] of Object.entries(t.nodes||{})){
    const acts = JSON.stringify(n.acts||[])+JSON.stringify(n.encounters||'');
    if(!(townBattle || /"battle"|battles/.test(acts))) continue;
    const bgs=new Set(); if(n.bg) bgs.add(n.bg);
    if(t.rebuild&&t.rebuild.bg&&t.rebuild.bg[nid]) bgs.add(t.rebuild.bg[nid]);
    for(const b of bgs) out.push(tid+':'+nid+'\t'+b);
  }
}
console.log(out.join('\n'));
"""

def battle_bases():
    r = subprocess.run(['node', '--input-type=module', '-e', NODE_JS, ROOT.replace('\\', '/')],
                       capture_output=True, text=True, encoding='utf-8', timeout=120)
    if r.returncode: sys.exit('讀 script/town.js 失敗：' + r.stderr[-500:])
    bases = {}
    for ln in r.stdout.splitlines():
        if '\t' not in ln: continue
        src, b = ln.split('\t', 1)
        bases.setdefault(b.split('/')[-1], set()).add(src)
    for f in ('config.js', 'script/enemies.js'):
        txt = io.open(os.path.join(ROOT, f), encoding='utf-8').read()
        for b in re.findall(r"\bbg *: *['\"]([^'\"]+)['\"]", txt):
            bases.setdefault(b.split('/')[-1], set()).add('card')
    return {b: s for b, s in bases.items() if not b.lower().startswith('sky_')}

def file_index():
    idx = {}
    for top in ('resources/background', 'resources/enemy'):
        for dp, dn, fn in os.walk(os.path.join(ROOT, top)):
            dn[:] = [d for d in dn if not d.startswith('_')]
            for f in fn:
                st, ext = os.path.splitext(f)
                if ext.lower() in EXT:
                    idx.setdefault(st.lower(), []).append(os.path.relpath(os.path.join(dp, f), ROOT).replace('\\', '/'))
    return idx

def resolve(bases, idx):
    """→ [(基底名, 代表檔, 全部差分, 來源)]；代表檔＝有 _Day 用 _Day，否則第一張"""
    out, miss = [], []
    for b in sorted(bases, key=str.lower):
        fs = sorted({f for s in BANDS for f in idx.get((b + s).lower(), [])})
        if not fs: miss.append(b); continue
        rep = next((f for f in fs if os.path.splitext(f)[0].lower().endswith('_day')), fs[0])
        out.append((b, rep, fs, sorted(bases[b])))
    return out, miss

def mask_path(base, rep):
    return os.path.join(ROOT, os.path.dirname(rep), base + '_floor.webp')

def load_polys():
    d = {}
    if os.path.exists(POLYS):
        for ln in io.open(POLYS, encoding='utf-8'):
            ln = ln.strip()
            if ln: r = json.loads(ln); d[r['base'].lower()] = r
    return d

def build(rows):
    from PIL import Image, ImageDraw
    polys = load_polys(); n = 0
    for b, rep, fs, _ in rows:
        r = polys.get(b.lower())
        if not r: continue
        W, H = Image.open(os.path.join(ROOT, rep)).size
        m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m)
        for p in (r.get('polys') or ([r['poly']] if r.get('poly') else [])):
            if len(p) >= 3: d.polygon([(x * W, y * H) for x, y in p], fill=255)
        for p in r.get('holes', []):
            d.polygon([(x * W, y * H) for x, y in p], fill=0)
        im = Image.new('RGBA', (W, H), (255, 255, 255, 0)); im.putalpha(m)
        im.save(mask_path(b, rep), 'WEBP', lossless=True); n += 1
    print(f'出了 {n} 張遮罩')

def write_list(rows, miss):
    polys = load_polys()
    done = [r for r in rows if os.path.exists(mask_path(r[0], r[1]))]
    L = ['# 戰鬥背景地面遮罩清單（**自動產生**：`py -X utf8 tools/floor_masks.py`）', '',
         '規矩見 `tools/floor_masks.py` 檔頭。✔＝遮罩已交；⚠＝欠遮罩（新圖要補）。',
         '「無地面」＝遮罩全透明（整張沒有可站的地面，影子不畫）。', '',
         f'共 {len(rows)} 張（天空背景不切）：✔ {len(done)}／⚠ {len(rows) - len(done)}', '',
         '| 狀態 | 背景 | 遮罩 | 差分數 | 備註 | 用在 |', '|---|---|---|---|---|---|']
    for b, rep, fs, src in rows:
        ok = os.path.exists(mask_path(b, rep))
        note = (polys.get(b.lower()) or {}).get('note', '').replace('|', '／')
        mp = os.path.relpath(mask_path(b, rep), ROOT).replace('\\', '/') if ok else '—'
        where = '、'.join(src[:3]) + (f' 等 {len(src)} 處' if len(src) > 3 else '')
        L.append(f"| {'✔' if ok else '⚠ 欠'} | {b} | {mp} | {len(fs)} | {note} | {where} |")
    if miss:
        L += ['', '## 資料有寫、磁碟找不到圖的背景（不是遮罩的問題，供查）', '']
        L += [f'- {b}' for b in miss]
    io.open(LIST, 'w', encoding='utf-8', newline='\n').write('\n'.join(L) + '\n')
    print(f'清單：✔ {len(done)}／⚠ {len(rows) - len(done)}（{os.path.relpath(LIST, ROOT)}）')
    return len(rows) - len(done)

if __name__ == '__main__':
    rows, miss = resolve(battle_bases(), file_index())
    if '--build' in sys.argv:
        build(rows)
    if '--check' in sys.argv:
        lack = [r[0] for r in rows if not os.path.exists(mask_path(r[0], r[1]))]
        print(f'戰鬥背景 {len(rows)} 張，缺地面遮罩 {len(lack)} 張')
        for b in lack: print('  ⚠', b)
        sys.exit(1 if lack else 0)
    write_list(rows, miss)
