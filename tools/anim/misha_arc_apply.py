"""把資源頁提交的刀光（resources/enemy/_review/misha_arc.json）寫回 config.js 的 ENEMY_DODGE.man_misha.guard.cuts[].arc。"""
import json,re
d=json.load(open('resources/enemy/_review/misha_arc.json',encoding='utf8')); p='config.js'; s=open(p,encoding='utf8',newline='').read()
for c in d['cuts']:
    s,n=re.subn(r"(dir:'"+re.escape(c['dir'])+r"', f:\d+, arc:)\[[^\]]*\]",lambda m:m[1]+json.dumps(c['arc'],separators=(',',':')),s); assert n==1,c['id']
open(p,'w',encoding='utf8',newline='').write(s)
