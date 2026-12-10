"""Hunyuan3D 2.1（單張圖 → 形狀）：丟給本機 ComfyUI 出 glb。

用法：python tools/sky3d/run_hy21.py <ComfyUI input 裡的圖檔名> [種子] [解析度]
  出 ComfyUI-master/output/mesh/hy21_<圖名>_000NN_.glb

模型：ComfyUI-master/models/checkpoints/hunyuan_3d_v2.1.safetensors（Comfy-Org 官方單檔包，12-10 裝）
  ⚠ ComfyUI 0.12 原生支援 2.1 的**形狀**；PBR 貼圖那一段（paintpbr）官方要約 21 GB 顯存，這台 12 GB 跑不動，沒裝。
工作流＝2mv 那支（run_hy.py）的單視角版：
  ImageOnlyCheckpointLoader → CLIPVisionEncode(crop none) → Hunyuan3Dv2Conditioning
  → EmptyLatentHunyuan3Dv2 → ModelSamplingAuraFlow(1.0) → KSampler(30 步, cfg 5, euler/normal)
  → VAEDecodeHunyuan3D(8000, 256) → VoxelToMesh(surface net, 0.6) → SaveGLB
⚠ GPU 與其他副理共用：送之前先看佇列（/queue）有沒有人在跑。
"""
import sys, json, time, os, urllib.request
sys.stdout.reconfigure(encoding='utf-8')

API = 'http://127.0.0.1:8188'


def wf(img, seed, res):
    stem = os.path.splitext(img)[0]
    return {
        "1": {"class_type": "ImageOnlyCheckpointLoader", "inputs": {"ckpt_name": "hunyuan_3d_v2.1.safetensors"}},
        "2": {"class_type": "LoadImage", "inputs": {"image": img}},
        "3": {"class_type": "CLIPVisionEncode", "inputs": {"clip_vision": ["1", 1], "image": ["2", 0], "crop": "none"}},
        "4": {"class_type": "Hunyuan3Dv2Conditioning", "inputs": {"clip_vision_output": ["3", 0]}},
        "5": {"class_type": "EmptyLatentHunyuan3Dv2", "inputs": {"resolution": res, "batch_size": 1}},
        "6": {"class_type": "ModelSamplingAuraFlow", "inputs": {"model": ["1", 0], "shift": 1.0}},
        "7": {"class_type": "KSampler", "inputs": {"model": ["6", 0], "positive": ["4", 0], "negative": ["4", 1], "latent_image": ["5", 0],
                                                    "seed": seed, "steps": 30, "cfg": 5.0, "sampler_name": "euler", "scheduler": "normal", "denoise": 1.0}},
        "8": {"class_type": "VAEDecodeHunyuan3D", "inputs": {"samples": ["7", 0], "vae": ["1", 2], "num_chunks": 8000, "octree_resolution": 256}},
        "9": {"class_type": "VoxelToMesh", "inputs": {"voxel": ["8", 0], "algorithm": "surface net", "threshold": 0.6}},
        "10": {"class_type": "SaveGLB", "inputs": {"mesh": ["9", 0], "filename_prefix": f"mesh/hy21_{stem}"}},
    }


def get(path):
    return json.load(urllib.request.urlopen(API + path))


def main(img, seed=12345, res=3072):
    q = get('/queue')
    if q['queue_running'] or q['queue_pending']:
        print('⚠ ComfyUI 佇列有人：running', len(q['queue_running']), 'pending', len(q['queue_pending']), '—— 照樣排在後面')
    req = urllib.request.Request(API + '/prompt', data=json.dumps({"prompt": wf(img, seed, res)}).encode(), headers={'Content-Type': 'application/json'})
    try:
        pid = json.load(urllib.request.urlopen(req))['prompt_id']
    except urllib.error.HTTPError as e:
        print('送出失敗', e.code, e.read().decode('utf-8', 'replace')[:800]); return
    print('queued', pid); t0 = time.time()
    while True:
        time.sleep(10)
        h = get('/history/' + pid)
        if pid in h:
            st = h[pid].get('status', {})
            print('done', st.get('status_str'), f'{time.time() - t0:.0f}s', json.dumps(h[pid].get('outputs'), ensure_ascii=False)[:400])
            if st.get('status_str') != 'success':
                print(json.dumps(st.get('messages'), ensure_ascii=False)[:1500])
            break


if __name__ == '__main__':
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 12345, int(sys.argv[3]) if len(sys.argv) > 3 else 3072)
