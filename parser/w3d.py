"""Детали для 3D-конфигуратора.
1. Размеры, напечатанные на чертеже и на чертеже выреза, в поля drawing_dims и cutout_dims.
2. dist/showers-3d-products.json: детали в форме public/mock/v1/shower/products.json виджета showers-3d.
Запускать после pub.py."""
import json,re,pickle,collections
from seg import *
O='dist'
load=lambda n:json.load(open(f'{O}/{n}'))
def save(n,d): open(f'{O}/{n}','w').write(json.dumps(d,ensure_ascii=False,indent=1))
def words(p):
    W=pickle.load(open(f'pk/{p}.pkl','rb'))[0]
    rot=sorted([list(w) for w in W if not w[7]],key=lambda w:(round(w[1]),-w[2]));out=[]
    for w in rot: # повёрнутый текст в PDF разбит по буквам, склеиваем снизу вверх
        if out and abs(out[-1][1]-w[1])<.8 and (-1<out[-1][2]-w[4]<w[6]*.75+.6 or (w[0][0] in ',.' or out[-1][0][-1] in ',.') and -2<out[-1][2]-w[4]<6): out[-1][0]+=w[0];out[-1][2]=w[2]
        else: out.append(w)
    return [list(w) for w in W if w[7]]+out
PG={}
NUM=re.compile(r'^\d{1,4}(?:[.,]\d{1,2})?$')
f=lambda s:(lambda v:int(v) if v==int(v) else v)(float(s.replace(',','.')))
def dims(img,p):
    if not img or not img.get('svg'): return None
    x,y,w,h=map(float,re.search(r'viewBox="([^"]+)"',open(f"{O}/{img['svg']}").read(600))[1].split())
    if p not in PG: PG[p]=words(p)
    r=collections.defaultdict(set)
    for t,x0,y0,x1,y1,font,size,up in PG[p]:
        cx,cy=(x0+x1)/2,(y0+y1)/2
        if not(x<=cx<=x+w and y<=cy<=y+h) or font.startswith(('Arial','Century')): continue
        t=t.strip()
        if '°' in t:
            if m:=re.match(r'^(\d+(?:[.,]\d+)?)°$',t): r['angle'].add(f(m[1]))
        elif NUM.match(t): r['horizontal' if up else 'vertical'].add(f(t))
        elif m:=re.match(r'^[ØФ⌀∅ф](\d+(?:[.,]\d+)?)',t): r['diameter'].add(f(m[1]))
        elif m:=re.match(r'^R(\d+(?:[.,]\d+)?)',t): r['radius'].add(f(m[1]))
        elif m:=re.match(r'^[MМ](\d+)',t): r['thread'].add('M'+m[1])
    return {k:sorted(r[k]) for k in('horizontal','vertical','diameter','radius','thread','angle') if r.get(k)} or None
comp=load('shower-components.json');by={}
for q in comp['items']:
    q['drawing_dims']=dims(q['images'].get('drawing'),q['pdf_page']);q['cutout_dims']=dims(q['images'].get('cutout'),q['pdf_page']);by[q['id']]=q
note='drawing_dims и cutout_dims: числа, напечатанные на чертеже, в мм. horizontal и vertical по направлению надписи, вид (спереди, сбоку, сверху) не различается.'
comp['meta']['dims']=note;save('shower-components.json',comp)
parts=load('shower-parts.json');parts['meta']['dims']=note
for q in parts['items']: q.update({k:by[q['id']][k] for k in('drawing_dims','cutout_dims')})
save('shower-parts.json',parts)
wp=load('widget-products.json')
for p in wp['data']: p.update({k:by[p['code']][k] for k in('drawing_dims','cutout_dims')})
save('widget-products.json',wp)
# --- форма showers-3d: только детали, у которых в конфигураторе есть место
A={p['code']:p for p in wp['data']}
def opt(name,items,multi=False):
    v=[dict(key=k,label=l,param=pr,meta=dict(hex=None,icon=None,image=None)) for k,l,pr in items]
    return dict(name=name,type='dictionary',param_type='string',is_multiple=multi,value=v if multi else v[0])
SW=[('one_swing','Одна распашная дверь'),('two_swing','Две распашные двери'),('one_swing_with_partition','Распашная дверь с неподвижным стеклом'),('accordion_2glass','Гармошка, 2 стекла'),('accordion_3glass','Гармошка, 3 стекла')]
SL=[('one_slide','Одна раздвижная дверь'),('two_slide','Две раздвижные двери')]
# slug, по которому build-shower-data.ts узнаёт соединители штанг
SLUG={'connector_t':'soedinitel-t-obraznyi','connector_angle':'soedinitel-proizvolnyi-ugol'}
def place(q):
    g,t=q['group'],q['type']
    if g=='shower_open_system': return t=='hinge' and 'openSystem.hinge'
    if g=='shower_handle': return 'handles'
    if g=='shower_crossbar': return {'crossbar':'crossbar.crossbar','kit':'crossbar.crossbar','fix':'crossbar.fix','fix_glass':'crossbar.fix_glass','connector_t':'crossbar.connector_t','connector_angle':'crossbar.connector_45'}.get(t)
    if g=='shower_sealant': return t in('magnetic','hinge','slide') and not q['finishes'] and 'sealant.'+t
    if g=='shower_profile': return t in('profile','cap','corner') and 'profile.'+t
    if g=='shower_doorstep': return t=='doorstep' and 'doorsteps'
data=[];pid=10000;vid=100000;skip=collections.Counter();cnt=collections.Counter()
for q in parts['items']:
    w=place(q)
    if not w: skip[q['group']+'/'+q['type']]+=1;continue
    cnt[w]+=1;p=json.loads(json.dumps(A[q['id']]));pid+=1;p['id']=pid;p['slug']=(SLUG.get(q['type'],'')+'-' if q['type'] in SLUG else '')+re.sub(r'[^a-z0-9]+','-',q['id'].lower()).strip('-')
    p['settings']=dict(is_public=True,is_settings_public=True);p.pop('is_new_product_type',None)
    if q['type']=='kit' and q['group']=='shower_crossbar': p['attributes']['type']=opt('Тип компонента',[('crossbar','Штанга','crossbar')])
    if q['group']=='shower_handle': p['attributes']['door_type_ids']=opt('Подходит к дверям',[(k,l,k) for k,l in(SL if q['type']=='sliding' else SW)],True)
    for v in p['variants']:
        vid+=1;v['id']=vid;v['external_code']=v['sku'];v['detail_picture']=v['preview_picture'];v['settings']=dict(is_public=True,is_settings_public=True)
        if q['group']=='shower_profile' and q['glass_mm'] and 'glass_thickness' not in v['attributes']: v['_g']=q['glass_mm']
    if q['group']=='shower_profile': # профиль конфигуратор ищет по цвету и толщине, раскладываем по толщинам
        V=[]
        for v in p['variants']:
            g=v.pop('_g',None)
            for t in [t for t in(6,8,10,12) if g and g[0]<=t<=g[1]] or [None]:
                n=json.loads(json.dumps(v))
                if t:
                    n['sku']+=f'-{t}MM';n['external_code']=n['sku'];n['attributes']['glass_thickness']=opt('Толщина стекла',[(f'{t}mm',f'{t} мм',t)])
                vid+=1;n['id']=vid;n['is_default']=not V;V.append(n)
        p['variants']=V
    if q['group']=='shower_sealant': # на толщину конфигуратор берёт одну вариацию, последнюю: цвета разводим по товарам, длины по возрастанию
        C=collections.defaultdict(list)
        for v in p['variants']: C[v['attributes'].get('seal_color',{}).get('value',{}).get('key','')].append(v)
        for n,(c,V) in enumerate(C.items()):
            r=json.loads(json.dumps(p));r['variants']=sorted(V,key=lambda v:(v['attributes']['glass_thickness']['value']['param'],v['attributes']['length_mm']['value']['param']))
            for i,v in enumerate(r['variants']): v['is_default']=not i
            if n: pid+=1;r['id']=pid
            if c=='black': r['code']+='-BLACK';r['external_code']=r['code'];r['slug']+='-black';r['name']+=', чёрный'
            data.append(r)
        continue
    data.append(p)
save('showers-3d-products.json',dict(data=data,links=dict(first=None,last=None,prev=None,next=None),meta=dict(current_page=1,last_page=1,per_page=-1,total=len(data),source='Broshure.pdf',note='Форма public/mock/v1/shower/products.json. id с 10001 и 100001, чтобы не пересечься с текущими. Цены null: движок посчитает их как 0. Пути картинок от папки data/. '+note,places=dict(cnt),not_included=dict(skip))))
if __name__=='__main__':
    P=parts['items'];print('в showers-3d',len(data),dict(cnt),'\nбез места',dict(skip));print('размеры на чертеже',sum(bool(q['drawing_dims']) for q in P),'из',len(P),'вырез',sum(bool(q['cutout_dims']) for q in P),'из',sum(bool(q['images']['cutout']) for q in P))
    print('без размеров:',[q['id'] for q in P if not q['drawing_dims']])
    for i in('A-301','A-725','A-SK-04','A-306','A-PS-8M'): print(i,by[i]['drawing_dims'],by[i]['cutout_dims'])
