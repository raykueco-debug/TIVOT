"""產生離線包清單 offline_list.json（給 offline.js 的「下載全部」用，ver -2256）。
收 git 有追蹤、Pages 會發布、遊戲執行會讀到的檔；底線開頭的資料夾、工具、文件不收。

⚠ ver -2842：`tools/bust.py` 每次都會叫 `write()` —— 清單以前要手動跑，停在 ver -2260
  一個多月沒人更新（1.6 GB，實際已經 3.1 GB），新素材斷網時全部抓不到。
⚠ 一行一個檔（不是整份擠成一行）：每一版都會重寫，擠成一行的話 git 每版多一筆 1.2 MB 的 diff。"""
import json, os, re, subprocess, sys
ROOTS = ('resources/', 'flight/', 'modules/', 'script/', 'i18n/', 'css/')
ROOT_FILES = {'index.html', 'style.css', 'manifest.webmanifest', 'audio.js', 'config.js', 'i18n.js',
              'main.js', 'orientation.js', 'state.js', 'telemetry.js', 'offline.js', 'sw.js',
              'build.js',   # 建置設定（ver -3073，試玩版旗標；dist/demo 打包時換成 demo:true）
              'apk_update.js'}   # Android 安裝版的版本自檢（ver -3136，index.html 直接載）
# 留在 repo、不進遊戲包的工作素材（ver -2853 之後，Ray：「收掉留著 不要進遊戲包」）：
#   resources/ci/layers/ ＝做 CI 影片用的 GPT 圖層／修補片／Wan 輸出／對位資料（365 MB），遊戲播的是 resources/ci/video/ 的成品，執行時一張都不讀。
SKIP_DIRS = ('resources/ci/layers/',)
# 零星的工作檔（Ray：「排除零星垃圾檔」）：檔名底線開頭（審閱拼圖、參考圖、預覽 gif…）／「未命名」／resources/si/old/ ——
#   **只有程式沒引用的才排除**（地圖的 _spots_／_layout_、飛行頁的 _rooms_map 這些底線檔是真的在讀的）。
#   判準：檔名（含或不含副檔名）與路徑都不出現在執行時的程式裡；config.js 裡版號工具自動產生的雜湊表那幾行不算引用。
STRAY = lambda f: os.path.basename(f).startswith('_') or '未命名' in f or f.startswith('resources/si/old/')
def _runtime_code(root):
    import glob
    out = []
    pats = ['config.js', 'main.js', 'index.html', 'style.css', 'modules/*.js', 'script/**/*.js', 'flight/*.js', 'flight/*.html', 'i18n/**/*.js']
    for pat in pats:
        for p in glob.glob(os.path.join(root, pat), recursive=True):
            t = open(p, encoding='utf-8', errors='ignore').read()
            if os.path.basename(p) == 'config.js' and os.path.dirname(p) == root:
                t = '\n'.join(l for l in t.split('\n') if not re.match(r"\s*'[^']+':\s*'[0-9a-f]{8}',?\s*$", l))
            t = re.sub(r'/\* BUST:FLIGHTAV START.*?BUST:FLIGHTAV END \*/', '', t, flags=re.S)   # 版號表不算引用
            out.append(t)
    return '\n'.join(out)
def _referenced(f, code):
    if f.startswith('resources/si/old/'): return 'si/old' in code
    b = os.path.basename(f)
    return b in code or os.path.splitext(b)[0] in code or f in code
SKIP_EXT = {'.md', '.py', '.xlsx', '.docx', '.pptx', '.psd', '.tsv', '.txt', '.sh', '.bat', '.log', '.kra', '.blend'}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# 執行時沒有人讀的素材（12-16 效能副理，地下古城瘦身）：檔案留在 repo，只是不下載。
#   · uc_room_<間>.webp 是長捲軸的來源，遊戲讀的是 tiles/ 那一組；*_lo.* 只有網址帶 ?drg3dlo 才讀。
#   ⚠ 哪天又要用其中一支，把那一列拿掉（動檔資料夾有程式引用時自動放行，見 _dead）。
DEAD_RE = re.compile(r'resources/background/undercity_skybattle/uc_room_\d+\.webp$'
                     r'|resources/effects/seedbloom/vine_\d+\.webp$'   # 藤綁數字盤已拿掉（12-30），檔案留著
                     r'|flight/enemy/fl[mh]_[^/]+/[^/]+_lo(\.glb|_ik\.json)$'
                     r'|flight/enemy/flm_uglake_spider/mon3d(_front120|_front150|_rig|_rig150|_rig2|_rig3|_rigF)?(_atlas)?\.(glb|webp)$')
DEAD_CLIPS = ('mon_tree_dragon_lift_idle_v1', 'mon_tree_dragon_lift_A_idle_v1', 'tree_dragon_lift_entry_v1', 'tree_dragon_lift_entry_v2',
              'tree_dragon_lift_entry_v3', 'tree_dragon_lift_A_entry_v1', 'mon_uglake_saccrown_side_spit_v2', 'mon_uglake_saccrown_side_miss_v1',
              'mon_uglake_rootgnat_suck_i_v1', 'mon_uglake_rootgnat_idle_sq_v1', 'mon_uglake_rootgnat_side_idle_v1',
              'mon_uglake_spider_front_silk_v1', 'mon_uglake_spider_front_silk_r_v1',
              # 12-18 米夏戰負載評估：米夏／夢魘米夏換掉的舊版（重剪前的衝臉斬 v1～v10、待機 v1～v4／s60、刺擊 v1、劈落／架刀舊批）
              'man_misha_cut8_dl_v1', 'man_misha_cut8_dr_v1', 'man_misha_cut8_ul_v1', 'man_misha_cut8_ur_v1', 'man_misha_cut8_ur_v2',
              'man_misha_guard_A2f_v1', 'man_misha_guard_A2f_v2', 'man_misha_guard_A2s_v1', 'man_misha_guard_A2s_v2', 'man_misha_guard_A3_v1',
              'man_misha_guard_A3_v2', 'man_misha_guard_A3s_v1', 'man_misha_guard_A3s_v2', 'man_misha_guard_B1_v1', 'man_misha_guard_B1_v2',
              'man_misha_guard_B2w_v1', 'man_misha_guard_B2w_v2', 'man_misha_guard_B3_v1', 'man_misha_ni_idle_s60', 'man_misha_ni_idle_v1',
              'man_misha_ni_idle_v2', 'man_misha_ni_idle_v3', 'man_misha_ni_idle_v4', 'man_misha_ni_rush_v1', 'man_misha_ni_rush_v2',
              'man_misha_ni_rush_v3', 'man_misha_ni_rush_v4', 'man_misha_ni_rush_v5', 'man_misha_ni_rush_v6', 'man_misha_ni_rush_v7',
              'man_misha_ni_rush_v8', 'man_misha_ni_rush_v9', 'man_misha_ni_rush_v10', 'man_misha_parry_dl_v1', 'man_misha_parry_dr_v1',
              'man_misha_parry_ul_v1', 'man_misha_parry_ur_v1', 'man_misha_parryw_dl_v1', 'man_misha_parryw_dr_v1', 'man_misha_parryw_ul_v1',
              'man_misha_parryw_ur_v1', 'man_misha_stab_v1',
              # 12-29 尼莫全系列：`_slim` 的原片（重剪從這裡開始）＋換掉的舊版
              'man_nemo14_atk_v1', 'man_nemo14_delay_v2', 'man_nemo14_dodgel_v1', 'man_nemo14_dodger_v1', 'man_nemo14_guard_v1',
              'man_nemo14_miss_v1', 'man_nemo_dream_atk_v4', 'man_nemo_dream_delay_v1', 'man_nemo_dream_dodgel_v1', 'man_nemo_dream_dodger_v2',
              'man_nemo_dream_guard_v2', 'man_nemo_dream_miss_v3', 'man_nemo_heavy_dodgel_back_v1', 'man_nemo_heavy_dodgel_back_v2', 'man_nemo_heavy_dodgel_v1',
              'man_nemo_heavy_dodgel_v2', 'man_nemo_heavy_dodger_back_v1', 'man_nemo_heavy_dodger_back_v2', 'man_nemo_heavy_dodger_v1', 'man_nemo_heavy_dodger_v2',
              'man_nemo_heavy_guard_v1', 'man_nemo_heavy_guard_v2', 'man_nemo_heavy_idle_v1', 'man_nemo_heavy_mg_v1', 'man_nemo_heavy_mg_v2',
              'man_nemo_heavy_mg_v3', 'man_nemo_heavy_rifle_v1', 'man_nemo_saint_chain_v1', 'man_nemo_saint_chain_v2', 'man_nemo_saint_chain_v3',
              'man_nemo_saint_chain_v4', 'man_nemo_saint_chain_v5', 'man_nemo_saint_idle_v1', 'man_nemo_saint_reload_v1', 'man_nemo_saint_rlcross_v1',
              'man_nemo_saint_rlhold_v1', 'man_nemo_saint_rlsnap_v1', 'man_nemo_saint_x_v1',
              # 12-29 卡耶爾谷／空賊隊：`_slim` 的原片（重剪從這裡開始）
              'man_skypirate_1_atk_v3', 'man_skypirate_1_hit_v3', 'man_skypirate_1_idle_v3', 'man_skypirate_2_atk_v3',
              'man_skypirate_2_hit_v3', 'man_skypirate_2_idle_v3', 'man_skypirate_3_atk_v3', 'man_skypirate_3_hit_v3',
              'man_skypirate_3_idle_v3', 'man_skypirate_4_atk_v3', 'man_skypirate_4_hit_v3', 'man_skypirate_4_idle_v3',
              'man_skypirate_5_atk_v3', 'man_skypirate_5_hit_v3', 'man_skypirate_5_idle_v3', 'man_skypirate_6_atk_v3',
              'man_skypirate_6_hit_v3', 'man_skypirate_6_idle_v3', 'man_skypirate_7_atk_v3', 'man_skypirate_7_hit_v3',
              'man_skypirate_7_idle_v3', 'man_skypirate_8_atk_v3', 'man_skypirate_8_hit_v3', 'man_skypirate_8_idle_v3',
              'mon_canyon_bellmite_dark_atk_v2', 'mon_canyon_bellmite_dark_idle_v1', 'mon_canyon_bellwyrm_dark_atk_v1', 'mon_canyon_bellwyrm_dark_idle_v1',
              'mon_canyon_bonecrab_dark_delay_v1', 'mon_canyon_bonecrab_dark_idle_v1', 'mon_canyon_bonecrow_dark_atk_v1', 'mon_canyon_bonecrow_dark_idle_v1',
              'mon_canyon_censer_dark_atk_v2', 'mon_canyon_censer_dark_idle_v1', 'mon_canyon_chainhound_dark_atk_v1', 'mon_canyon_chainhound_dark_idle_v1',
              'mon_canyon_coffinbeetle_dark_atk_v3', 'mon_canyon_coffinbeetle_dark_idle_v1', 'mon_canyon_colossus_dark_atk_v1', 'mon_canyon_colossus_dark_delay_v1',
              'mon_canyon_colossus_dark_miss_v1', 'mon_canyon_crawler_dark_atk_v2', 'mon_canyon_crawler_dark_idle_v1', 'mon_canyon_hanged_dark_atk_v2',
              'mon_canyon_hanged_dark_idle_v1', 'mon_canyon_houndbeast_atk_v2', 'mon_canyon_houndbeast_idle_v1', 'mon_canyon_ironpenitent_neutral_delay_v2',
              'mon_canyon_ironpenitent_neutral_idle_v1', 'mon_canyon_lanternimp_dark_atk_v2', 'mon_canyon_lanternimp_dark_idle_v1', 'mon_canyon_pilgrimmass_dark_idle_v1',
              'mon_canyon_pilgrimmass_dark_miss_v2', 'mon_canyon_ribcage_dark_atk_v2', 'mon_canyon_saintvulture_dark_atk_v1', 'mon_canyon_saintvulture_dark_idle_v1',
              'mon_canyon_stilt_neutral_idle_v1', 'mon_canyon_stilt_neutral_miss_v1')
def _dead(f, code):
    if DEAD_RE.search(f): return True
    m = re.match(r'resources/enemy/anim/([^/]+)/', f)
    if not m: return False
    slim = os.path.isdir(os.path.join(ROOT, 'resources', 'enemy', 'anim', m.group(1) + '_slim'))   # 有 `_slim` 的原片（12-30 起不必逐支列）：留在 repo 給重剪用，不下載
    return bool((slim or m.group(1) in DEAD_CLIPS) and not re.search(re.escape(m.group(1)) + r'(?![A-Za-z0-9_])', code()))   # 整個名字才算引用（<片>_slim 不算引用 <片>）

def build(root=ROOT):
    files = subprocess.run(['git', 'ls-files', '-z'], cwd=root, capture_output=True).stdout.decode('utf-8').split('\0')
    lfs = set(subprocess.run(['git', 'lfs', 'ls-files', '-n'], cwd=root, capture_output=True).stdout.decode('utf-8').split('\n'))
    out, total = [], 0
    code = None
    for f in files:
        if not f or f in lfs: continue
        if not (f in ROOT_FILES or f.startswith(ROOTS)): continue
        if f.startswith(SKIP_DIRS): continue
        if any(seg.startswith('_') or seg == 'reference' for seg in f.split('/')[:-1]): continue
        if os.path.splitext(f)[1].lower() in SKIP_EXT: continue
        p = os.path.join(root, f)
        if not os.path.isfile(p): continue
        if STRAY(f):
            if code is None: code = _runtime_code(root)
            if not _referenced(f, code): continue
        if _dead(f, lambda: code if code is not None else _runtime_code(root)): continue
        out.append(f); total += os.path.getsize(p)
    s = open(os.path.join(root, 'config.js'), encoding='utf-8').read()
    ver = re.search(r"export const VERSION = '([^']+)'", s).group(1)
    return {'version': ver, 'bytes': total, 'files': out, 'hash': _hashes(root, out)}

def _hashes(root, files):
    """每支檔的內容雜湊（ver -3078，離線版更新「雜湊不同才重抓」）：git 的 blob 雜湊前 10 碼。
    已提交／已暫存的讀索引（快）；工作區改過還沒 add 的現算（git hash-object），清單永遠對得上磁碟上的內容。"""
    idx = {}
    for row in subprocess.run(['git', 'ls-files', '-s', '-z'], cwd=root, capture_output=True).stdout.decode('utf-8').split('\0'):
        if '\t' in row:
            meta, path = row.split('\t', 1); idx[path] = meta.split()[1]
    dirty = set(subprocess.run(['git', 'diff', '--name-only', '-z'], cwd=root, capture_output=True).stdout.decode('utf-8').split('\0'))
    need = [f for f in files if f in dirty or f not in idx]
    if need:
        got = subprocess.run(['git', 'hash-object', '--stdin-paths'], cwd=root, input='\n'.join(need).encode('utf-8'),
                             capture_output=True).stdout.decode().split()
        idx.update(dict(zip(need, got)))
    return [idx.get(f, '')[:10] for f in files]

def dump(path, d):
    """寫一份清單（主程式與試玩版 dist 共用這一個格式，offline.js 只認這一種）。
    `hash`＝與 files 同順序的內容雜湊（ver -3078）；沒有這一欄的清單 offline.js 照舊能讀。"""
    body = ',\n'.join(json.dumps(f, ensure_ascii=False) for f in d['files'])
    hs = d.get('hash')
    hpart = (',\n"hash": [%s]' % ','.join(json.dumps(h) for h in hs)) if hs else ''
    txt = ('{"version": %s,\n"bytes": %d,\n"files": [\n%s\n]%s}\n'
           % (json.dumps(d['version'], ensure_ascii=False), d['bytes'], body, hpart))
    open(path, 'w', encoding='utf-8', newline='\n').write(txt)

def write(root=ROOT):
    d = build(root)
    dump(os.path.join(root, 'offline_list.json'), d)
    return d

if __name__ == '__main__':
    d = write()
    print(len(d['files']), 'files', round(d['bytes'] / 1e6), 'MB', d['version'])
