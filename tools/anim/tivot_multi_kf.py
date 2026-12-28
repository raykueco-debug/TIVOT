"""TivotMultiKF（12-28）：一支 Wan I2V 裡鎖多張關鍵格，不必拆段。
frames＝逗號分隔的格號，對應 kf1、kf2…；第一張是 0、最後一張是 length-1，中間的要是 4 的倍數（潛空間一格＝4 張畫面）。"""
import torch, comfy.utils, comfy.model_management, node_helpers

class TivotMultiKF:
    @classmethod
    def INPUT_TYPES(cls):
        return {'required': {'positive': ('CONDITIONING',), 'negative': ('CONDITIONING',), 'vae': ('VAE',),
                             'width': ('INT', {'default': 960, 'min': 16, 'max': 4096}), 'height': ('INT', {'default': 960, 'min': 16, 'max': 4096}),
                             'length': ('INT', {'default': 29, 'min': 5, 'max': 4096}), 'frames': ('STRING', {'default': '0,28'})},
                'optional': {f'kf{i}': ('IMAGE',) for i in range(1, 13)}}
    RETURN_TYPES = ('CONDITIONING', 'CONDITIONING', 'LATENT'); FUNCTION = 'run'; CATEGORY = 'tivot'

    def run(self, positive, negative, vae, width, height, length, frames, **kf):
        fs = [int(x) for x in frames.split(',')]
        ims = [kf[f'kf{i + 1}'] for i in range(len(fs))]
        assert fs[0] == 0 and fs[-1] == length - 1 and all(f % 4 == 0 for f in fs), f'關鍵格要從 0 到 length-1、都是 4 的倍數：{fs} / {length}'
        n = (length - 1) // 4 + 1
        image = torch.ones((length, height, width, 3)) * 0.5
        mask = torch.ones((1, 1, n * 4, height // 8, width // 8))
        for f, im in zip(fs, ims):
            image[f] = comfy.utils.common_upscale(im[:1, ..., :3].movedim(-1, 1), width, height, 'bilinear', 'center').movedim(1, -1)[0]
            if f == 0: mask[:, :, :4] = 0
            else: mask[:, :, f + 3] = 0          # 與官方尾格同一種標法：該潛空間格的最後一張
        lat = vae.encode(image)
        mask = mask.view(1, n, 4, height // 8, width // 8).transpose(1, 2)
        v = {'concat_latent_image': lat, 'concat_mask': mask}
        out = torch.zeros([1, 16, n, height // 8, width // 8], device=comfy.model_management.intermediate_device())
        return (node_helpers.conditioning_set_values(positive, v), node_helpers.conditioning_set_values(negative, v), {'samples': out})

NODE_CLASS_MAPPINGS = {'TivotMultiKF': TivotMultiKF}
