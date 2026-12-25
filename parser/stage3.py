import json,re,os,sys,collections
from stage2 import R,S,PUB
from run import raster
KIT=['A-SF90-H','A-SF90-S']
# --- мелкие правки картинок
for cid,x0 in(('A-M-15-180-p133',None),('A-HD-2850-p139',None)):
    pass
FIN=[('CP','Хром полированный','chrome',1),('PSS','Нержавеющая сталь полированная','chrome',0),('30','Хром (код 30)','chrome',0),('416','Хром (код 416)','chrome',0),('SC','Хром матовый','chrome_matte',1),('SC(And)','Матовый хром / анодированный','chrome_matte',0),('SNP','Сатинированный никель','chrome_matte',0),('SSS','Нержавеющая сталь сатинированная','chrome_matte',0),('And','Анодированный','chrome_matte',0),('AL(And)','Алюминий анодированный','chrome_matte',0),('198','Код 198','chrome_matte',0),('112','Код 112','chrome_matte',0),
('BM','Чёрный матовый','black',1),('Br','Бронза','bronze',1),('Ti','Титан (золото)','gold',1),('PVD','PVD (золото)','gold',0),('Gld','Золото','gold',0),('BG','Матовое золото','gold_matte',1),('GB','Матовое золото (код GB)','gold_matte',0),('GG','Оружейная сталь','gunmetal_grey',1),('WM','Белый матовый','white',1),('RG','Розовое золото',None,1),('AL','Алюминий',None,0),('SB','Код SB, в памятке нет',None,0),('PVB','Код PVB, в памятке нет',None,0),('RAL','Покраска по RAL',None,0)]
FW={a:c for a,b,c,d in FIN}
# --- комплекты
KG={'A-SF90-H':'corner','A-SF90-S':'corner','A-SF180-P1':'straight','A-S001-180':'straight','A-B-EN-180':'straight','A-B-EN-90':'corner','A-S001S-180':'straight','A-S001S-90':'corner','A-SF180-A1':'swing','A-S012S W2G':'swing','A-S012S G2G':'swing','A-B-S-1':'both','A-B-S-2':'both','A-B-S-2/866A':'straight','A-B-S-4':'both','A-B-S-5':'both','A-S001-90':'corner','A-AL8620A-M01.1':'straight','A-AL8620A-M01.2':'corner','A-AL8620A-M01.3':'corner','A-BX-3100':'both','A-BX-3100.Set-1':'corner','A-BX-3100.Set-2':'straight','A-BX-3100.Set-3':'ushaped','A-BX-3100.Set-4':'corner'}
dump=open('kits.txt').read()
PG={int(m[1]):[(float(a),float(b),t) for a,b,t in re.findall(r'^(\d+),(\d+) (.*)$',m[2],re.M)] for m in re.finditer(r'===== (\d+)\n(.*?)(?=\n=====|\Z)',dump,re.S)}
def comp(t):
    t=t.strip().lstrip('- ').strip()
    m=re.match(r'^(.*?),?\s*(\d+)\s*шт\.?$',t)
    if not m: return None
    b=m[1].strip(' .,');q=int(m[2])
    c=r'(?:A-|S-?0|SA|AL8|OF-|SF-|PS-|E-N|LS-)[\w\-.()/,]*'
    x=re.match(rf'^(.*?) - ({c})(?: \((.*)\))?$',b)
    if x: return dict(name=x[1],sku=x[2],qty=q,**({'note':x[3]} if x[3] else {}))
    x=re.match(rf'^({c}),? ?(.*)$',b)
    if x: return dict(name=x[2].strip(', ') or None,sku=x[1].strip(','),qty=q)
    return dict(name=b,sku=None,qty=q)
def kit(r):
    s=r['sku'];L=PG[r['pdf_page']];t=[x for _,_,x in L];C=[];D=[]
    if s in('A-B-S-1','A-B-S-2','A-B-S-4','A-B-S-5'):
        last=None
        for x in t:
            if x.startswith('Материал'): break
            if s=='A-B-S-4' and x.startswith(('Труба','Уплотнитель','Профиль','- A-6915')): continue
            a=x.split('‖') if '‖' in x else re.split(r' (?=- A-B-LS-233\(2)',x)
            c=comp(a[0])
            if c: C.append(c);last=c['name']
            elif a[0].startswith('Профиль'): last='Профиль'
            if len(a)>1 and c is not None or a[0].startswith('Профиль'):
                d=comp(a[1]) if len(a)>1 else None
                if d: D.append(dict(d,name=last))
        if s=='A-B-S-4':
            C+=[dict(name='Труба',sku='A-B-ST-4200-1',qty=1),dict(name='Уплотнитель',sku='A-PS-13',qty=2),dict(name='Уплотнитель',sku='A-PS-10M',qty=1)]
            D+=[dict(name='Труба',sku='A-B-ST-4200-1',qty=1),dict(name='Уплотнитель',sku='A-PS-13',qty=1),dict(name='Уплотнитель',sku='A-PS-40M',qty=1),dict(name='Профиль',sku='A-6915',qty=1)]
        cfg=[dict(form='corner',components=C),dict(form='line',components=D)]
    else:
        for x in t:
            if '‖' in x: x=x.split('‖')[-1] if 'доводчик' in x else x
            c=comp(x)
            if c: C.append(c)
        if s=='A-SF180-P1': 
            i=t.index('Комплектация:');C=[dict(name=x.lstrip('- '),sku=None,qty=None) for x in t[i+1:] if x.startswith('-')]
        cfg=[dict(form={'corner':'corner','straight':'line','swing':'door','both':'line'}[KG[s]],components=C)]
    al=' '.join(t);n=lambda p:(lambda m:int(m[1]) if m else None)(re.search(p,al))
    r.update(group='shower_kit',type='sliding' if KG[s]!='swing' else 'swing',name={'corner':'Раздвижная душевая, угловая','straight':'Раздвижная душевая, прямая','swing':'Распашная душевая с подъёмом','both':'Раздвижная душевая, угловая и прямая'}[KG[s]],kit_form=KG[s],configurations=cfg if any(c['components'] for c in cfg) else [])
    r['max_door_weight_kg']=n(r'[Вв]ес двери: (?:до )?(\d+)') or r['max_door_weight_kg']
    fx=re.search(r'Цвет: ([A-Z, a-z]+?)(?= [А-Я]|$)',al)
    fs=[x for x in re.split(r'[ ,]+',fx[1]) if x in FW] if fx else ['PSS'] if 'PSS' in al else []
    if fs and not r['pdf_page'] in(170,171,172): r['finishes']=fs
    r['limits']=LIM[s]
    r['widget_glass']=[f'{g}mm' for g in(6,8,10) if r['glass_mm'] and r['glass_mm'][0]<=g<=r['glass_mm'][1]]
    lab={}
    for p in r.get('photos') or []:
        if p.get('label'): lab[p['label']]=p['file']
    r['component_photos']=lab
    r['formula_notes']=[x for x in t if x.startswith(('*','**','- 8мм','- 5мм','- 32мм','- 34мм','L=','При ','двери со'))]
    r['notes']=[];r['mount']=r['angle']=r['rod']=r['rod_size']=None
def lim(h=None,w=None,sides=None,**k): return dict(height_max_mm=h,width_max_mm=w,sides=sides,**k)
LIM={'A-SF90-H':lim(2000,None,'1100x1100'),'A-SF90-S':lim(2000,None,'1100x1100'),'A-SF180-P1':lim(2200,2000),'A-S001-180':lim(None,2200),'A-B-EN-180':lim(),'A-B-EN-90':lim(),'A-S001S-180':lim(None,2200),'A-S001S-90':lim(None,2200),'A-SF180-A1':lim(2100,None,door_width_max_mm=700,door_height_max_mm=2000),'A-S012S W2G':lim(2200,None,door_width_max_mm=700,door_height_max_mm=2170),'A-S012S G2G':lim(2200,None,door_width_max_mm=700,door_height_max_mm=2170),
'A-B-S-1':lim(2200,2000,'1100x1100'),'A-B-S-2':lim(2200,2000,'1100x1100'),'A-B-S-4':lim(2200,2000,'1100x1100'),'A-B-S-5':lim(2200,2000,'1100x1100'),'A-B-S-2/866A':lim(2200,2000),'A-S001-90':lim(None,None,'1100x1100'),'A-AL8620A-M01.1':lim(2500,2200),'A-AL8620A-M01.2':lim(2500,2200),'A-AL8620A-M01.3':lim(2500,2200),'A-BX-3100':lim(2500,3000,'1000x1000 / 1200x1200'),
'A-BX-3100.Set-1':lim(2500,None,'1000x1000 / 1200x1200'),'A-BX-3100.Set-2':lim(2500,3000,width_options_mm=[1500,2000,2200,3000]),'A-BX-3100.Set-3':lim(2500,1500),'A-BX-3100.Set-4':lim(2500,1500)}
M=json.load(open('manual.json'));NM={'A-V-5045':'Раздвижная система для дверей','A-V-8050':'Раздвижная система, скрытый рельс'}
base={k:None for k in PUB}
for m in M:
    p=m['pdf_page'];tx=m['text'];al=' '.join(tx)
    g=re.search(r'(?:стекла:?|толщиной|триплекса:)\s*(\d+)(?:\.+|-)?(\d+)?\s*мм',al);g=[int(g[1]),int(g[2] or g[1])] if g else None
    mt=re.search(r'Материал: ([^:]*?)(?= Цвет|$)',al)
    fs=['PSS','SSS','And'] if p in(81,82,83) and m['sku'].startswith(('A-600','A-700')) else ['PSS','And'] if m['sku']=='A-V-5045' else ['PSS'] if m['sku']=='A-V-8050' else []
    r=dict(base,**m);w=re.search(r'петель: (\d+)кг',al) or re.search(r'Вес двери: (?:до )?(\d+)кг',al)
    r.update(name=NM.get(m['sku']) or (tx[0].rstrip('.,') if tx else ''),section={81:'Комплект A-V-600',82:'Комплект A-V-600-M',83:'Комплект A-V-700',174:'Metalglas. Италия',175:'Metalglas. Италия',177:'A-V-5045. Metalglas. Италия',178:'A-V-8050. Metalglas. Италия',179:'Stremler. Франция',180:'Stremler. Франция',181:'Schlechtendahl. Германия',184:'Schlechtendahl. Германия'}[p],catalog_page=p+2,is_new=False,glass_mm=[6,12] if False else g,material=mt[1].strip() if mt else None,finishes=fs,max_door_weight_kg=int(w[1]) if w else None,notes=[],table=[],sizes=[],lengths_mm=[],cutout_holes_mm=[],cutout_radii_mm=[],drawing_labels=[],cutout_labels=[])
    if 'Set-' in m['sku']:
        n=int(m['sku'][-1]);C=[('Направляющая, комплект','A-BX-3100-C40/C43',1),('Кронштейн правый','A-BX-3100-C90 DX',1),('Кронштейн левый','A-BX-3100-C90 SX',1)]
        if n>2: C+=[('Кронштейн правый','A-BX-3100-C81 DX',1),('Кронштейн левый','A-BX-3100-C81 SX',1)]
        C+=[('Ролики, комплект','A-BX-3100-C10',4 if n==1 else 2)]
        if n==1: C+=[('Угловое соединение','A-BX-3100-C20',1)]
        C+=[('Доводчик','A-BX-3106',2 if n==1 else 1),('Направляющая нижняя','A-BX-3150',2 if n==1 else 1)]
        r.update(group='shower_kit',type='sliding',kit_form={2:'straight',3:'ushaped'}.get(n,'corner'),name='Раздвижная душевая, '+({2:'прямая',3:'П-образная'}.get(n,'угловая')),glass_mm=[8,8],widget_glass=['8mm'],material='алюминий',material_type_id='aluminium',finishes=['PSS','BM'],max_door_weight_kg=90,limits=LIM[m['sku']],configurations=[dict(form={2:'line',3:'ushaped'}.get(n,'corner'),components=[dict(name=None,sku=b,qty=q) for a,b,q in C])],text=['Ширина двери: 650мм','Профиль стена-стекло и напольный профиль с заглушкой приобретаются отдельно'],component_photos={},formula_notes=[])
        r['notes']=['Для деталей этого комплекта в каталоге указаны только артикулы и количество, без названий']
    R.append(r)
for r in R:
    if 152<r['pdf_page']<176 and r['sku'] in KG and 'Set-' not in r['sku']: kit(r)
    if r['sku']=='A-M-15-180': r['text']=[x for x in r['text']]+['Материал: алюминий']
    r['text']=[t for t in r['text'] if t not in('Фурнитура для раздвижных душевых кабин','Комплектация:')]
    r['table']=[{a:b for a,b in q.items() if a} for q in r['table'] or []]
    r['furniture_type_ids']=sorted({FW[f] for f in r['finishes'] or [] if FW.get(f)})
    r['price']=None;r['images'].pop('extra',None) if 'Set-' not in r['sku'] else None
    r['shower']=bool(r.get('group'))
SH=[r for r in R if r['shower']]
# --- особенности
def feats(r):
    t=' '.join(r['text']).lower()+' '+(r['name'] or '').lower();f=[]
    for k,p in(('с подъёмом',r'подъ[её]м'),('самозакрывание / доводчик',r'доводч|самозакр|доводк'),('скрытый крепёж',r'скрыт\w+ (?:система )?креп'),('без резки уплотнителя',r'без (?:резки|подрезки)|не требу\w+ (?:резки|подрезки)|резка уплотнителя не'),('регулируемая',r'регулир'),('без выреза в стекле',r'без (?:выреза|отверсти)')):
        if re.search(p,t): f.append(k)
    return f
for r in SH: r['features']=feats(r)
PUB2=PUB+['features','kit_form','limits','configurations','component_photos','formula_notes','shower']
if __name__=='__main__':
    print(len(R),len(SH));print(collections.Counter((r['type'],r['mount'],r['angle']) for r in SH if r['type'] in('hinge','clamp','clamp_no_cutout')))
    print(collections.Counter(x for r in SH for x in r['features']))
    for r in SH:
        if r['group']=='shower_kit': print(r['sku'],r['finishes'],r['glass_mm'],r['max_door_weight_kg'],r.get('limits'),[ (c['form'],[(x['name'],x['sku'],x['qty']) for x in c['components']]) for c in r.get('configurations') or []])
    print([(r['sku'],r['mount'],r['name']) for r in SH if r['type'] in('hinge','clamp') and r['angle'] is None and r['mount']=='glass-glass'])
    t=collections.Counter(w for r in SH for l in r['text'] for w in re.findall(r'[Рр]езк\w+.{0,30}|[Сс]крыт.{0,25}',l));print(t.most_common(15))
    import textwrap
