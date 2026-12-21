# 2026-11-21 空戰動畫副理：空賊船 4、5 號船頭下方補雲浪（Ray：「船頭的下方浪花要再加，因為現在看起來船頭下緣不見了」）。
# 同螺旋槳那一套：VACE 只重畫船頭下方的固定框，第 0 格整格照抄；之後只把框內貼回 Ray 的剪法（框外像素不動）。
import os, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
PY = os.path.join(HERE, '..', '.venv', 'Scripts', 'python.exe')
JOBS = {'mon_pirateship_n4_side_v3enh': '0.054,0.741,0.482,0.941',
        'mon_pirateship_n4_side_v4air': '0.052,0.741,0.481,0.941',
        'mon_pirateship_n5_side_v3enh': '0.054,0.759,0.482,0.959',
        'mon_pirateship_n5_side_v4air': '0.054,0.759,0.482,0.959'}
PROMPT = ('Airship bow plowing through clouds, thick white cloud spray churning under the bow, '
          'cloud wake rolling back along the bottom of the hull, pure green background. Anime style, cel shading.')
env = {**os.environ, 'PYTHONIOENCODING': 'utf-8', 'TIVOT_GEN': '720x480'}
for name, box in JOBS.items():
    if os.path.exists(os.path.join(HERE, 'out', 'sky_ships_bow', f'{name}_bow_s7', 'meta.json')): continue
    subprocess.run([PY, '-X', 'utf8', os.path.join(HERE, 'tivot_vace_repaint.py'), os.path.join(HERE, 'in_prop', name, 'frame_*.webp'),
                    '--name', name + '_bow', '--prompt', PROMPT, '--rgba', '--box', box, '--out', os.path.join(HERE, 'out', 'sky_ships_bow')], env=env)
print('全部完成', flush=True)
