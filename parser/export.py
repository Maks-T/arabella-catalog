import json,os,re,shutil,collections
from stage3 import R,SH,FIN,FW
from run import slug
PA=json.load(open('patch.json'));O='dist';shutil.rmtree(O,ignore_errors=True);os.makedirs(O+'/images')
dupe={k for k,v in collections.Counter(r['sku'] for r in R).items() if v>1}
used=set()
def im(f,copy=True):
    if not f: return None
    if not os.path.exists('out/'+f): raise Exception(f)
    d=f'{O}/images/{f}'
    if copy and not os.path.exists(d): os.makedirs(os.path.dirname(d),exist_ok=True);os.link('out/'+f,d)
    return 'images/'+f
def pair(f):
    if not f: return None
    f=re.sub(r'\.(png|svg)$','',f);o={}
    for e in('svg','png'):
        if os.path.exists(f'out/{f}.{e}'): o[e]=im(f'{f}.{e}')
    return o or None
LAB={'shower_open_system':'Петли и раздвижные механизмы','shower_clamp':'Крепёж стекла','shower_profile':'Профили','shower_doorstep':'Порожки','shower_crossbar':'Штанги','shower_handle':'Ручки','shower_sealant':'Уплотнители','shower_kit':'Комплекты душевых'}
out=[]
for r in R:
    c=r['card'];i=dict(r['images'],**PA.get(c,{}));ph=r.get('photos') or []
    main=i.get('photo');ex=[p for p in ph if p['file']!=main]
    if 'extra' in i and i['extra'] and isinstance(i['extra'][0],dict): ex=i['extra']
    g=r.get('group')
    q=dict(id=slug(r['sku'])+(f"-{r['side']}" if r.get('side') else '')+(f"-p{r['pdf_page']}" if r['sku'] in dupe else ''),sku=r['sku'],side=r.get('side'),name=(r['name'] or '').strip(),
     shower=r['shower'],group=g,type=r.get('type') if g else None,mount=r.get('mount'),angle=r.get('angle'),glass_mm=r['glass_mm'],glass_options=[int(x[:-2]) for x in r.get('widget_glass') or []] if g else None,
     material=r['material'],material_type_id=r['material_type_id'],finishes=r['finishes'] or [],furniture_type_ids=r['furniture_type_ids'],max_door_weight_kg=r['max_door_weight_kg'],
     rod_shape=r.get('rod'),rod_size=r.get('rod_size'),lengths_mm=r.get('lengths_mm') or [],sizes=r.get('sizes') or [],size_table=r['table'],gap_mm=r.get('gap_mm'),seal_colors=r.get('seal_colors'),hole_in_glass_mm=r.get('hole_in_glass_mm'),cutout_holes_mm=r.get('cutout_holes_mm') or [],cutout_radii_mm=r.get('cutout_radii_mm') or [],
     features=r.get('features') or [],kit=dict(form=r['kit_form'],limits=r['limits'],configurations=r['configurations'],formula_notes=r['formula_notes']) if r.get('kit_form') else None,
     description=r['text'],notes=r.get('notes') or [],section=r['section'],pdf_page=r['pdf_page'],catalog_page=r['catalog_page'],is_new=bool(r['is_new']),price=None,
     images=dict(photo=im(main),extra=[dict(file=im(p['file']),label=p.get('label')) for p in ex],drawing=pair(i.get('drawing')),cutout=pair(i.get('cutout')),profiles=pair(i.get('profiles'))))
    for k in('curved_glass','adjustable','use'):
        if r.get(k): q[k]=r[k]
    out.append(q)
n=collections.Counter()
for q in out:
    if re.search('[а-я]',q['sku']): q['id']=f"p{q['pdf_page']}"
    n[q['id']]+=1
    if n[q['id']]>1: q['id']+=f"-{n[q['id']]}"

CUT=r'\s(?:Цвет|Внутренн|Крепёжный|Профиль|Уменьш|Материал|AX-|Анкер|Высота|Заход|Величина|Левозаход|Ручка|Возможн|Крепление|Петл|ВМ|Вид|Открыв|Ответная|Комплект).*$'
sec=None
for q in sorted(out,key=lambda q:q['pdf_page']):
    q['description']=[d.replace('\0','ё') for d in q['description'] if d.strip('\0 ') and d not in('с','Gld','ВМ')]
    m=q['material']
    if m:
        m=re.sub(CUT,'',re.sub(r'\s+',' ',m.replace('\0',''))).strip(' :,').replace('Нерж','нерж').replace('Алюм','алюм').replace('нержавеющая часть','нержавеющая сталь').replace('метал,','металл,')
        q['material']=m;l=m.lower()
        q['material_type_id']='brass' if l.startswith('латунь') else 'zn' if l.startswith('цинк') else 'aluminium' if l.startswith('алюм') else 'plastic' if 'пластик' in l else 'stainless' if re.search('сталь|aisi|sus',l) else None
    n=q['name']
    if q['sku']=='PZ 20.206.0500': n='Замок с четвертью, с ключом'
    if q['sku']=='A-SR-95': n='Штанга телескопическая'
    if q['sku']=='A-798': n='Труба круглая'
    if q['pdf_page']==51 and not n: n='Схема монтажа точечных креплений'
    if n.startswith('Комплект душевой'): n='Набор фурнитуры для раздвижной душевой'
    n=re.sub(r'\s*град\b\.?','°',n);n=n.replace('Крепеж','Крепёж').replace('стекло стена','стекло-стена').replace('(центр',' (центр').replace(' ш8мм',' ∅8мм');n=re.sub(r'(?<=\d)Х(?=\d)','×',n);n=re.sub(r'^(Петля|Крепление):','\\1',n);n=re.sub(r'(\d)[хx](\d)','\\1×\\2',n);n=re.sub(r'\s+ВМ\b.*','',n);n=re.sub(r' +',' ',n)
    n=re.split(r'\. |(?<=[а-я)]) (?=(?:Крепление на|Вариант|Клеится|Левая и|Центральное|Боковое|Крепление к)\b)',n)
    if not q['max_door_weight_kg']:
        m=re.search(r'[Вв]ес двери.{0,20}?(\d+)\s*кг',' '.join(q['description']));q['max_door_weight_kg']=int(m[1]) if m else None
    q['name'],q['name_note']=n[0].rstrip('.'),('. '.join(n[1:]).strip() or None)
    if q['section']: sec=q['section']
    else: q['section']=sec
ids=[q['id'] for q in out];assert len(set(ids))==len(ids),[k for k,v in collections.Counter(ids).items() if v>1]
json.dump(out,open('items.json','w'),ensure_ascii=False)
if __name__=='__main__':
    sh=[q for q in out if q['shower']];print(len(out),len(sh),sum(len(x) for _,_,x in os.walk(O+'/images')))
    print('noname',[q['id'] for q in out if not q['name']])
    print('glass opts empty',[(q['id'],q['glass_mm']) for q in sh if q['glass_mm'] and not q['glass_options']])
