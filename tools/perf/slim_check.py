# -*- coding: utf-8 -*-
"""敵人動檔瘦身檢查（12-30，A.L.「裁剪透明邊也要全做 之後還會加入新的敵人 所以做好的要標記」）。
做好的片＝anim.json 有 `slim`（tools/perf/slim_seq.py 寫：1＝12-30 以前瘦過的，2＝去重＋全部裁邊）。
這支列出「遊戲正在用、還沒標記」的動檔；tools/script_lint.py 每次也會叫它（只提醒，不擋）。
新敵人：py -X utf8 tools/perf/slim_seq.py --nogrow --big 600000 <動檔資料夾>…  → 生出 `<片>_slim/` → 登記表／敵人卡改指新的 → 再跑這支確認。
用法：py -X utf8 tools/perf/slim_check.py"""
import glob, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
def _code():
    out = []
    for pat in ('config.js', 'main.js', 'modules/*.js', 'script/**/*.js'):
        for p in glob.glob(os.path.join(ROOT, pat), recursive=True):
            t = open(p, encoding='utf-8', errors='ignore').read()
            t = re.sub(r'/\*.*?\*/', ' ', t, flags=re.S)
            out.append(re.sub(r'(^|[\s;,{}()])//[^\n]*', r'\1', t))
    return '\n'.join(out)
def pending():
    code = _code(); tok = set(re.findall(r'[A-Za-z0-9_]+', code)); A = os.path.join(ROOT, 'resources', 'enemy', 'anim'); bad = []
    for j in glob.glob(A + '/**/anim.json', recursive=True):
        rel = os.path.relpath(os.path.dirname(j), A).replace('\\', '/')
        if rel.startswith('_') or rel.split('/')[0] not in tok: continue
        if not json.load(open(j, encoding='utf-8')).get('slim'): bad.append(rel)
    return sorted(bad)
if __name__ == '__main__':
    b = pending(); print('用到但還沒瘦身：%d 支' % len(b)); [print('  ', x) for x in b]
