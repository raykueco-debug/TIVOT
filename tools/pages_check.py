"""手機網頁版（GitHub Pages）部署檢查：照 _config.yml 算出會上線的檔，遊戲要的檔有漏就報錯，順便印總量。
規則同 Jekyll 的 EntryFilter：底線／點／井號開頭、~ 結尾的檔與資料夾不上線，`include` 有列的例外；`exclude` 列的也不上線。
用法：py -X utf8 tools/pages_check.py（tools/script_lint.py 也會叫）"""
import fnmatch, json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def conf():
    out, k = {'include': [], 'exclude': []}, None
    for l in open(os.path.join(ROOT, '_config.yml'), encoding='utf-8'):
        m = re.match(r'(\w+):\s*$', l)
        if m: k = m.group(1); continue
        m = re.match(r'\s+-\s+"([^"]+)"', l)
        if m and k in out: out[k].append(m.group(1))
    return out
def deployed(p, C, memo={}):
    if p in memo: return memo[p]
    d, b = os.path.split(p); ok = deployed(d, C) if d else True
    if ok:
        hit = lambda L: any(fnmatch.fnmatchcase(x, g) for g in L for x in (p, b))
        ok = hit(C['include']) or not (b[:1] in '_.#~' or b.endswith('~') or any(fnmatch.fnmatchcase(p, g) or p.startswith(g) for g in C['exclude']))
    memo[p] = ok; return ok
def check():
    C = conf(); files = subprocess.run(['git', '-c', 'core.quotepath=off', 'ls-files'], cwd=ROOT, capture_output=True, text=True, encoding='utf-8').stdout.splitlines()
    F = set(files); need = set(json.load(open(os.path.join(ROOT, 'offline_list.json'), encoding='utf-8'))['files']) & F
    strip = lambda t: re.sub(r'(?m)(^|[\s;,{}()])//.*$', '', re.sub(r'/\*.*?\*/', '', t, flags=re.S))
    for p in files:   # 程式裡直接寫到的底線路徑（離線清單不收底線資料夾，這裡補）
        if re.search(r'\.(js|html|css)$', p) and (p.count('/') == 0 or re.match(r'(modules|script|flight|css|i18n)/', p)) and deployed(p, C) and os.path.exists(os.path.join(ROOT, p)):
            for m in re.finditer(r'(resources/[\w./\-]*?/_[\w\-]+/[\w./\-]+\.\w+)', strip(open(os.path.join(ROOT, p), encoding='utf-8', errors='ignore').read())): need |= {m.group(1)} & F
    up = [p for p in files if deployed(p, C)]
    return sorted(p for p in need if not deployed(p, C) and not os.path.basename(p).startswith('.git')), sum(os.path.getsize(os.path.join(ROOT, p)) for p in up if os.path.exists(os.path.join(ROOT, p))), len(up), up
if __name__ == '__main__':
    miss, size, n, up = check(); print(f'上線 {n} 支、{size/1e9:.2f} GB'); [print('❌ 手機會讀不到：', p) for p in miss[:40]]; sys.exit(bool(miss))
