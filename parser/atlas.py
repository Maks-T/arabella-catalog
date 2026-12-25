import json,os,re,shutil
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
W='site';shutil.rmtree(W,ignore_errors=True);os.makedirs(W+'/img');os.makedirs(W+'/vec')
items=json.load(open('dist/catalog-full.json'))['items'];ui=json.load(open('ui.json'))
def load(f,mw,mh):
    im=Image.open('dist/'+f).convert('RGB');im.thumbnail((mw,mh),Image.LANCZOS);return im
def shelf(ims,w):
    x=y=h=0;pos=[]
    for im in ims:
        if x+im.width>w: x=0;y+=h+4;h=0
        pos.append((x,y));x+=im.width+4;h=max(h,im.height)
    return pos,y+h
def write(name,ims,w,q=82):
    pos,h=shelf(ims,w);A=Image.new('RGB',(w,h),'white')
    for im,p in zip(ims,pos): A.paste(im,p)
    A.save(f'{W}/img/{name}.webp',quality=q,method=4);return [[name,x,y,im.width,im.height,w,h] for im,(x,y) in zip(ims,pos)]
def job(a):
    n,cards=a;ims=[];keys=[]
    for q in cards:
        i=q['images']
        for k,f,b in [('photo',i['photo'],(620,620)),('drawing',(i['drawing'] or {}).get('png'),(1300,900)),('cutout',(i['cutout'] or {}).get('png'),(700,700)),('profiles',(i['profiles'] or {}).get('png'),(700,700))]+[(f'x{j}',e['file'],(260,260)) for j,e in enumerate(i['extra'])]:
            if f and (f,) and (q['cid'],k) not in keys: ims.append(load(f,*b));keys.append((q['cid'],k))
    o=sorted(range(len(ims)),key=lambda j:-ims[j].height);ims=[ims[j] for j in o];keys=[keys[j] for j in o]
    # вектор душевых для просмотра на весь экран: vec/<лист>.json, ключ x_y места картинки на листе
    r=list(zip(keys,write(f'd{n:02}',ims,2600)));V={};byc={q['cid']:q['images'] for q in cards};show={q['cid']:q['shower'] for q in cards}
    for (c,k),s in r:
        f=(byc[c].get(k) or {}).get('svg') if show[c] and k in('drawing','cutout','profiles') else None
        if f and os.path.getsize('dist/'+f)<8e5: V[f'{s[1]}_{s[2]}']=re.sub(r' d="[^"]*"',lambda m:re.sub(r'\.(\d{3})\d+',r'.\1',m[0]),open('dist/'+f,encoding='utf8').read())
    if V: json.dump(V,open(f'{W}/vec/d{n:02}.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
    return r
cards={}
for q in items:
    i=q['images'];q['cid']=(i['photo'] or (i['drawing'] or {}).get('png') or q['id']);cards.setdefault(q['cid'],q)
C=sorted(cards.values(),key=lambda q:(not q['shower'],q['pdf_page']))
G=[(k,C[j:j+13]) for k,j in enumerate(range(0,len(C),13))]
if __name__=='__main__':
    D={}
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(job,G):
            for (c,k),s in r: D.setdefault(c,{})[k]=s
    # миниатюры
    T=[q for q in C if q['images']['photo'] or q['images']['drawing']];TH={}
    for k,j in enumerate(range(0,len(T),120)):
        g=T[j:j+120];ims=[load(q['images']['photo'] or q['images']['drawing']['png'],230,200) for q in g]
        for q,s in zip(g,write(f't{k}',ims,2400,84)): TH[q['cid']]=s
    ty=write('types',[load(f'images/types/image{n}.jpg',720,480) for n in range(1,23)],2900,84)
    recs=[]
    for q in items:
        r={k:v for k,v in q.items() if v not in(None,[],'',False) and k not in('images','cid','price','material_type_id','cutout_radii_mm','is_new')}
        if q['is_new']: r['is_new']=1
        r['th']=TH.get(q['cid']);d=D.get(q['cid'],{});r['im']={k:v for k,v in d.items() if k[0]!='x'};r['ex']=[[e.get('label'),d[f'x{j}']] for j,e in enumerate(q['images']['extra']) if f'x{j}' in d]
        recs.append(r)
    open(W+'/items.json','w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in recs)+'\n]')
    for t,s in zip(ui['types'],ty): t['sp']=s
    json.dump(ui,open(W+'/ui.json','w'),ensure_ascii=False,separators=(',',':'))
