# 產生 flight/world_sites_1900.json（1900 年城村座標＋鐵路幹線）。在 flight/ 底下跑：python -X utf8 ../tools/world_sites_1900.py
# 1900 年的聚落、產業、人造地標座標（提案；位置自動校正到「同國、陸上、離釘點與保護區夠遠」）
import numpy as np, json, sys
from PIL import Image
from scipy import ndimage
sys.path.insert(0,'.')
import build_world1908 as w
h=np.array(Image.open('silvermoon_heightmap.png')).astype(float)*520/255; land=h>44
t=np.array(Image.open('silvermoon_terrain.png')).astype(float); water=w.river_mask(t)&land
R=np.array(Image.open('region_map.png').resize((2152,1200),0)); J={q['id']:q['zh'] for q in json.load(open('region_map.json',encoding='utf8'))['regions']}
dm=ndimage.distance_transform_edt(land); dw=ndimage.distance_transform_edt(~water)
yy,xx=np.mgrid[0:1200,0:2152]
pins=[(n,x,y) for _,n,x,y in w.load_pins()]
E=json.load(open('map_edits.json',encoding='utf8')); E=E if isinstance(E,list) else next(v for v in E.values() if isinstance(v,list))
strokes=[]
for s in E:
  for p in (s.get('pts') or s.get('points') or [[s.get('x',0),s.get('y',0)]]):
    strokes.append((p[0],p[1]) if isinstance(p,(list,tuple)) else (p['x'],p['y']))
block=np.zeros((1200,2152),bool)
for n,x,y in pins: block|=np.hypot(xx-x,yy-y)<22
for x,y in strokes[::3]: block|=np.hypot(xx-x,yy-y)<10
block|=np.hypot(xx-402,yy-840)<45
for x,y in [(455.8,946.7),(507.8,1057.6)]: block|=np.hypot(xx-x,yy-y)<50
# (國id, 種類, 暫名, x, y, 需求)  需求：coast＝離岸 6~14、river＝離河 ≤6、inland＝離岸 ≥15、high＝高 ≥160、low＝高 ≤130
S=[
 # 薩梅爾帝國
 (1,'工業城','鋼鐵城（魯爾型）',830,530,'inland'),(1,'工業城','煤礦城（西里西亞型）',1160,470,'inland'),
 (1,'河港城','大河中游河港',1300,690,'river'),(1,'要塞城','南牆山口要塞',1235,735,'high'),
 (1,'城鎮','大學城',1120,600,'inland'),(1,'城鎮','溫泉療養鎮',880,720,'inland'),
 (1,'農村','北平原麥村',1000,500,'low'),(1,'農村','北平原麥村',1120,540,'low'),(1,'農村','西部農村',880,620,'low'),
 (1,'農村','河谷葡萄村',1350,740,'river'),(1,'農村','東部牧村',1450,640,'low'),(1,'農村','南麓村',960,740,'inland'),
 # 馬爾維恩
 (11,'國都','馬爾維恩國都',1560,450,'river'),(11,'農村','穀倉平原村',1470,480,'low'),(11,'農村','穀倉平原村',1650,430,'low'),(11,'城鎮','邊境市集鎮',1420,410,'inland'),
 # 法爾登
 (10,'國都','法爾登國都（百塔城）',1260,385,'inland'),(10,'工業城','玻璃與鋼鐵城',1200,330,'inland'),(10,'農村','盆地農村',1320,420,'low'),(10,'農村','盆地農村',1220,430,'low'),
 # 瓦爾士
 (2,'國都','瓦爾士大公都',1680,190,'inland'),(2,'城鎮','林業鎮',1400,130,'inland'),(2,'農村','森林木造村',1850,210,'inland'),(2,'農村','沼澤邊漁獵村',1780,290,'inland'),(2,'農村','黑土麥村',1950,280,'low'),
 # 諾爾維亞
 (4,'國都','諾爾維亞國都（湖都）',920,270,'river'),(4,'城鎮','林業鎮',800,200,'inland'),(4,'農村','湖畔村',1000,340,'inland'),(4,'農村','森林村',1050,230,'inland'),
 # 埃爾比斯
 (5,'礦業鎮','北方礦業鎮',690,350,'inland'),(5,'港村','峽灣漁村',470,160,'coast'),(5,'港村','海峽港',620,70,'coast'),(5,'農村','南方低地農村',650,420,'low'),
 # 伊斯維亞
 (3,'國都','伊斯維亞國都（大河平原）',420,330,'river'),(3,'工業城','北部紡織城',380,280,'inland'),(3,'農村','麥田平原村',300,420,'low'),(3,'農村','麥田平原村',360,500,'low'),
 (3,'農村','葡萄酒村',470,560,'inland'),(3,'港村','大西洋漁港',100,470,'coast'),
 # 瓦勒里亞
 (6,'城鎮','高原白牆鎮',710,900,'high'),(6,'農村','高原白牆村',760,1000,'high'),(6,'農村','橄欖村',660,700,'inland'),(6,'港市','殖民老港',632,1000,'coast'),(6,'城鎮','巨岩要塞鎮',690,1075,'coast'),
 # 羅賽爾
 (9,'國都','羅賽爾國都（預定地）',420,764,'inland'),(9,'港村','霧岸漁村',150,700,'coast'),(9,'農村','荒原牧村',280,820,'inland'),
 # 埃蘭
 (12,'國都','埃蘭國都（小港）',120,560,'coast'),(12,'農村','綠丘村',140,640,'inland'),
 # 阿斯佩里亞
 (13,'國都','阿斯佩里亞國都（預定地）',295,979,'river'),(13,'港市','海峽港',260,915,'coast'),(13,'工業城','紡織工業城（曼徹斯特型）',190,1000,'inland'),
 (13,'農村','高地牧羊村',140,1060,'inland'),(13,'農村','高地牧羊村',380,1060,'inland'),
 # 澤維利亞
 (7,'國都','澤維利亞國都（半島海岸）',2030,760,'coast'),(7,'農村','山村',1900,690,'inland'),(7,'農村','葡萄山村',1820,620,'inland'),(7,'港村','多島海漁港',2010,900,'coast'),
 # 瓦爾德尼亞
 (8,'國都','瓦爾德尼亞國都（盆地）',1650,620,'inland'),(8,'農村','河谷村',1580,700,'river'),(8,'農村','河谷村',1760,780,'river'),(8,'城鎮','喀斯特石灰鎮',1700,720,'inland'),
 (9,'港市','羅賽爾西港',95,770,'coast'),(9,'城鎮','石材鎮',350,715,'inland'),(9,'河港城','羅賽爾河港',470,810,'river'),
 (9,'農村','荒原村',230,690,'inland'),(9,'農村','荒原村',380,840,'inland'),(9,'農村','海岸村',300,860,'coast'),
 (13,'港市','南岸港',300,1100,'coast'),(13,'城鎮','東岸鎮',440,1040,'inland'),(13,'農村','谷地村',100,990,'inland'),(13,'農村','谷地村',230,1070,'inland'),(13,'港村','西岸漁村',70,1040,'coast'),
 (12,'港村','北岸漁村',95,525,'coast'),
 (6,'城鎮','高原大學城',610,830,'inland'),(6,'港市','南岸港',790,1080,'coast'),(6,'農村','高原白牆村',630,920,'high'),(6,'農村','高原白牆村',820,950,'high'),(6,'農村','河谷村',700,1040,'inland'),
 (3,'城鎮','南方山麓鎮',300,560,'inland'),(3,'農村','南方山麓村',290,620,'inland'),

]
# 面狀：麥田／葡萄園／牧場（中心、半徑）
AREAS=[(9,'牧場',330,760,25),(13,'牧場',300,1040,25),(6,'麥田',660,880,22),(1,'麥田',1060,520,40),(1,'麥田',1180,580,30),(11,'麥田（穀倉平原）',1530,470,45),(2,'黑土麥田',1930,300,35),(3,'麥田',330,460,40),
       (3,'葡萄園',470,580,18),(1,'葡萄園',1340,750,15),(6,'橄欖園',660,720,20),(7,'葡萄園',1830,630,15),(13,'牧場',170,1060,30),(9,'荒原牧場',280,800,25),(10,'麥田',1280,420,25)]
# 人造顯眼建築：(國, 在城/荒野, 名, x, y)
LANDMARKS=[
 (1,'城','帝國議會與皇宮圓頂（帝都）',1005,600),(1,'城','鋼鐵城高爐群與煙囪林',830,530),(1,'荒野','南牆山口要塞（稜堡）',1235,735),
 (1,'荒野','大河鐵橋（鐵門峽口）',1575,770),(10,'城','百塔城大教堂雙尖塔',1260,385),(6,'城','高原王宮修道院（埃斯科里亞型）',710,900),
 (6,'荒野','古代石造渡槽',740,840),(6,'荒野','海峽燈塔',685,1094),(13,'城','國會鐘塔',295,979),(13,'荒野','白堊斷崖上的古堡',335,905),
 (11,'荒野','百年戰爭殘破堡壘線',1500,420),(9,'荒野','列石荒原',300,780),(7,'荒野','岩柱修道院',2040,830),(5,'荒野','礦坑井架群',700,380),
 (2,'荒野','森林中的廢棄修道院',1550,110),(4,'荒野','湖心古堡',950,320),(3,'荒野','王家天文台廢墟（望月台）',250,470),(8,'荒野','古代石造拱橋廢墟',1660,760),
 (1,'荒野','舊帝國長城殘段',1420,560),(3,'城','國都凱旋門與大教堂',420,330)]
def fix(rid,x,y,req,r0=40):
  ok=(R==rid)&land&~block&~water
  if req=='coast': ok&=(dm>=6)&(dm<=14)
  elif req=='river': ok&=(dw<=6)&(dm>=12)
  elif req=='inland': ok&=dm>=15
  elif req=='high': ok&=(h>=160)&(dm>=10)
  elif req=='low': ok&=(h<=130)&(dm>=12)
  d=np.where(ok,np.hypot(xx-x,yy-y),1e9); j=np.unravel_index(d.argmin(),d.shape)
  return int(j[1]),int(j[0]),float(d[j])
out={'sites':[],'areas':[],'landmarks':[]}
taken=[]
for rid,k,n,x,y,req in S:
  if (x,y)==(632,1000) or (x,y)==(420,764) or (x,y)==(295,979): fx,fy,dd=x,y,0
  else:
    fx,fy,dd=fix(rid,x,y,req)
    for _ in range(5):
      if all(np.hypot(fx-a,fy-b)>=25 for a,b in taken): break
      block[max(0,fy-25):fy+25,max(0,fx-25):fx+25]=True; fx,fy,dd=fix(rid,x,y,req)
  taken.append((fx,fy))
  out['sites'].append({'country':J[rid],'kind':k,'name':n,'x':fx,'y':fy,'h':int(h[fy,fx]),'moved':round(dd,1)})
for rid,k,x,y,r in AREAS: out['areas'].append({'country':J[rid],'kind':k,'x':x,'y':y,'r':r,'landFrac':round(float(land[np.hypot(xx-x,yy-y)<=r].mean()),2)})
for rid,where,n,x,y in LANDMARKS: out['landmarks'].append({'country':J[rid],'where':where,'name':n,'x':x,'y':y,'onLand':bool(land[y,x])})
json.dump(out,open('world_sites_1900.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
bad=[s for s in out['sites'] if s['moved']>35]
print(len(out['sites']),'sites;',len(bad),'moved>35:',[(s['name'],s['moved']) for s in bad])
print('海上地標',[l['name'] for l in out['landmarks'] if not l['onLand']]); print('面狀陸比',[(a['kind'],a['landFrac']) for a in out['areas'] if a['landFrac']<0.9])

# ── 鐵路幹線（Ray：「鐵路要到各大城」）：先放主幹（帝都放射＋各國國鐵），沒接到的大城自動接到同一塊陸地上最近的那一站
MAJOR={'國都','工業城','港市','河港城','礦業鎮'}   # 要塞城不當鐵路站：它守的是鐵路經過的山口
EXIST=[('帝都',1005,600),('聖王廳',934,606),('薇拉馮德港',1366,936),('聖索菲亞城',559,562),('北方泊地',1516,150),('東方泊地',2003,590),('溫斯摩爾港',208,374),('雪都瓦恩霍姆',577,243)]
node={n:(x,y) for n,x,y in EXIST}
for s_ in out['sites']:
  if s_['kind'] in MAJOR:
    k=s_['name'] if s_['name'] not in node else s_['name']+'@'+s_['country']; node[k]=(s_['x'],s_['y'])
TRUNK=[('帝都','聖王廳'),('聖王廳','鋼鐵城（魯爾型）'),('鋼鐵城（魯爾型）','聖索菲亞城'),('帝都','大河中游河港'),('大河中游河港','瓦爾德尼亞國都（盆地）'),('瓦爾德尼亞國都（盆地）','東方泊地'),
 ('帝都','薇拉馮德港'),   # 南線不接山上的要塞：讓尋路自己找最低的山口（Ray：「有山就合理繞」）；要塞擺在線路翻越稜線的那一點
('帝都','煤礦城（西里西亞型）'),('煤礦城（西里西亞型）','法爾登國都（百塔城）'),('法爾登國都（百塔城）','北方泊地'),
 ('帝都','諾爾維亞國都（湖都）'),('鋼鐵城（魯爾型）','北方礦業鎮'),('北方礦業鎮','雪都瓦恩霍姆'),('大河中游河港','馬爾維恩國都'),('瓦爾士大公都','北方泊地'),
 ('伊斯維亞國都（大河平原）','溫斯摩爾港'),('伊斯維亞國都（大河平原）','北部紡織城'),('伊斯維亞國都（大河平原）','聖索菲亞城'),
 ('阿斯佩里亞國都（預定地）','海峽港'),('阿斯佩里亞國都（預定地）','紡織工業城（曼徹斯特型）'),('阿斯佩里亞國都（預定地）','南岸港'),
('羅賽爾國都（預定地）','羅賽爾河港'),('羅賽爾國都（預定地）','羅賽爾西港'),('羅賽爾河港','聖索菲亞城'),('聖索菲亞城','殖民老港'),('殖民老港','南岸港@瓦勒里亞王國')]
lab,_=ndimage.label(land)
isl=lambda n: lab[node[n][1],node[n][0]]
for a_,b_ in TRUNK: assert a_ in node and b_ in node,(a_,b_)
links=list(TRUNK); on={n for e in links for n in e}
rest=[n for n in node if n not in on]
while rest:
  best=None
  for r in rest:
    for c in on:
      if isl(r)!=isl(c): continue
      d=np.hypot(node[r][0]-node[c][0],node[r][1]-node[c][1])
      if best is None or d<best[0]: best=(d,r,c)
  if best is None: break
  links.append((best[1],best[2])); on.add(best[1]); rest.remove(best[1])
out['railNodes']={k:list(v) for k,v in node.items()}
out['rails']=[list(e) for e in links]
json.dump(out,open('world_sites_1900.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
print('rail nodes',len(node),'links',len(links),'auto',links[len(TRUNK):],'no-rail',rest)
