# готовые рендеры -> webp для страницы
import os
from PIL import Image
P='/tmp/w/pic/';os.makedirs(P,exist_ok=True)
for d,x in(('sa',''),('sp','-f')):
  for f in os.listdir('/tmp/w/'+d):
    o=P+f[:-4]+x+'.webp';s=f'/tmp/w/{d}/{f}'
    if d=='sa' and os.path.exists('/tmp/w/sc/'+f): s='/tmp/w/sc/'+f  # чёрные с выбором цвета: основа для перекраски в хроме
    if f.endswith('.png') and (not os.path.exists(o) or os.path.getmtime(o)<os.path.getmtime(s)):
      try: im=Image.open(s);im.load()
      except Exception: continue
      if x!='': im=im.convert('RGB')
      im.save(o,quality=82,method=4)

# уменьшенные картинки для плитки: листы 5 x 6
import json,glob
pk=json.load(open('/tmp/w/packs.json'));T={};W,H=360,270;A='/tmp/w/ac/public/img/a%d.webp'
for g in glob.glob('/tmp/w/ac/public/img/a[0-9]*.webp'): os.remove(g)
for g in range(-(-len(pk)//30)):
  S=Image.new('RGBA',(5*W,6*H));n=0
  for j,i in enumerate(pk[g*30:g*30+30]):
    f=P+i+'.webp'
    if os.path.exists(f): x,y=j%5*W,j//5*H;S.paste(Image.open(f).convert('RGBA').resize((W,H),Image.LANCZOS),(x,y));T[i]=[f'a{g}',x,y,W,H,5*W,6*H];n+=1
  if n: S.save(A%g,quality=80,method=4)
json.dump(T,open('/tmp/w/thumbs.json','w'))
