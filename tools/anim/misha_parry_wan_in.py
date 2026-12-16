"""米夏劈落 Wan 輸入：parry_long/（刀接長、對齊立繪）→ 縮框、存透明 PNG（tivot_wan 自己墊綠幕）。 用法：misha_parry_wan_in.py <輸出夾>
畫布座標＝立繪座標＋(640,600)；裁框 BOX → 832×864 生成、輸出 960×997。"""
import sys; from PIL import Image
S='resources/enemy/_misha_battle/parry_long/'; BOX=(340,335,2140,2204)
if __name__=='__main__':
    for f in ['idle','A1','A2','A3','A4','B1','B2','B3','B4']:
        im=Image.open(S+f+'.webp').convert('RGBA').crop(BOX).resize((1664,1728),Image.LANCZOS)
        for x in (0,im.width-1):
            for y in (0,im.height-1): im.putpixel((x,y),(0,255,0,255))   # 四角綠點：不讓 tivot_wan 裁到貼邊再放大（頭尾要同一個大小位置）
        im.save(f'{sys.argv[1]}/mishaP_{f}.png')
