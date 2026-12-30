# 把 human_play 錄到的逐格圖＋音效紀錄合成一支 mp4（1080×1920、60fps、含戰鬥曲）。
#   py -X utf8 tools/promo/human_mix.py <錄影資料夾> <輸出.mp4>
import sys, os, re, json, subprocess, tempfile
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
src, out = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]); os.chdir(ROOT)
cfg = open(os.path.join(ROOT, 'config.js'), encoding='utf-8').read()
FG = {}
for blk in re.findall(r'fileGain\s*:\s*\{(.*?)\n    \}', cfg, re.S):
    blk = re.sub(r'/\*.*?\*/', '', blk, flags=re.S); blk = re.sub(r'//.*', '', blk)
    for k, v in re.findall(r"['\"]?([\w\-]+)['\"]?\s*:\s*([\d.]+)", blk): FG[k.lower()] = float(v)
MASTER, LAYER = .49, {'vo': 1.0, 'se': .95, 'bgm': .95}
j = json.load(open(os.path.join(src, 'audio.json'), encoding='utf-8')); total = j['frames'] / j['fps']
ins, parts, labs, miss = [], [], [], set()
for e in j['audio']:
    rel = re.sub(r'^.*?/?resources/', 'resources/', e['src'].split('?')[0]); p = os.path.join(ROOT, rel); nm = os.path.splitext(os.path.basename(p))[0].lower()
    if not os.path.exists(p): miss.add(rel); continue
    if '/bgm/' in rel or e['t'] >= total: continue
    t = max(0, e['t']); dur = min(e.get('stop', 1e9), total) - t
    if dur < .03: continue
    k = len(ins) // 2; ins += ['-i', rel]   # 相對路徑：幾百支音效的絕對路徑會撐爆 Windows 指令長度
    if nm not in FG: miss.add('gain:' + nm)
    g = FG.get(nm, 1) * MASTER * LAYER['vo' if '/vo/' in rel else 'se']
    loop = 'aloop=loop=-1:size=2e9,' if e.get('loop') else ''
    parts.append('[%d:a]%satrim=start=%f:duration=%f,asetpts=PTS-STARTPTS,volume=%f,aresample=48000,aformat=channel_layouts=stereo,adelay=%d|%d[a%d]' % (k, loop, e.get('off', 0), min(dur, 60), g, t*1000, t*1000, k)); labs.append('[a%d]' % k)
bg = json.load(open(os.path.join(src, 'bgm.json'), encoding='utf-8')) if os.path.exists(os.path.join(src, 'bgm.json')) else None
if bg:
    p = os.path.join(ROOT, bg['src']); nm = os.path.splitext(os.path.basename(p))[0].lower(); k = len(ins) // 2; ins += ['-stream_loop', '-1', '-i', p]
    k = len([x for x in ins if x == '-i']) - 1
    parts.append('[%d:a]atrim=duration=%f,volume=%f,aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.6,afade=t=out:st=%f:d=1.5[a%d]' % (k, total, FG.get(nm, 1)*MASTER*LAYER['bgm'], total-1.5, k)); labs.append('[a%d]' % k)
graph = ';'.join(parts) + ';' + ''.join(labs) + 'amix=inputs=%d:normalize=0:dropout_transition=0,alimiter=limit=0.9,loudnorm=I=-14:TP=-1.0:LRA=11[m]' % len(labs)
gf = os.path.join(src, 'graph.txt'); open(gf, 'w', encoding='utf-8').write(graph)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(j['fps']), '-i', os.path.join(src, 'f%05d.jpg'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', os.path.join(src, 'v.mp4')], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y'] + ins + ['-filter_complex_script', gf, '-map', '[m]', '-ar', '48000', os.path.join(src, 'a.wav')], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(src, 'v.mp4'), '-i', os.path.join(src, 'a.wav'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', out], check=True)
print('done %.1fs, %d 音, 查不到：%s → %s' % (total, len(labs), sorted(miss), out))
