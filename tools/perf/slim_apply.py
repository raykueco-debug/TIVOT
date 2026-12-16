# -*- coding: utf-8 -*-
"""把 Ray 在 slim_cmp.html 看過的候選（_review/slim_cmp/<名>/q88）換上線：原檔先備份到 resources/_originals/，同名覆蓋格圖、anim.json 補 res／rects。
用法：py -X utf8 tools/perf/slim_apply.py <動檔名>…"""
import json, os, shutil, sys
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'resources')); A = os.path.join(R, 'enemy', 'anim')
meta = json.load(open(os.path.join(A, '_review', 'slim_cmp', 'data.json'), encoding='utf8'))
for n in sys.argv[1:]:
    d = os.path.join(A, n); m = meta[n]; jp = os.path.join(d, 'anim.json'); j = json.load(open(jp, encoding='utf8'))
    if j.get('res'): print(n, '已瘦過，略過'); continue
    assert j['frames'] == m['frames'] == len(m['rects']) and j['px'] == m['px'], n
    bak = os.path.join(R, '_originals', 'enemy', 'anim', n); os.makedirs(bak, exist_ok=True); c = os.path.join(A, '_review', 'slim_cmp', n, 'q88')
    fs = ['frame_%02d.webp' % i for i in range(m['frames'])]
    for f in fs + ['anim.json']:
        if not os.path.exists(os.path.join(bak, f)): shutil.copy2(os.path.join(d, f), bak)
    for f in fs: shutil.copyfile(os.path.join(c, f), os.path.join(d, f))
    j['res'] = m['scale']; j['rects'] = m['rects']; json.dump(j, open(jp, 'w', encoding='utf8'), ensure_ascii=False)
    print(n, m['frames'], '格 OK')
