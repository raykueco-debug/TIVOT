"""躍起 J 擺進與蹲低 L 同一個比例與地面：腰帶對齊 x=410、腰帶高 445（L 是 480），腳尖離地約 50px。"""
from PIL import Image
im=Image.open('in_nemo/nemo_dream_J0.png').convert('RGBA');s=883/1469.0
t=im.resize((round(1024*s),round(1536*s)),Image.LANCZOS);bg=Image.new('RGBA',(832,1104),(0,255,255,255))
layer=Image.new('RGBA',bg.size);layer.paste(t,(round(410-498*s),round(445-589*s)));bg.alpha_composite(layer);bg.save('in_nemo/nemo_dream_J7.png');print(layer.getchannel('A').point(lambda v:255*(v>40)).getbbox())
