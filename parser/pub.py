import json,os,re,shutil,collections
from PIL import Image
import export
from export import out,FIN,LAB,O
items={q['id']:q for q in out};sh=[q for q in out if q['shower']]
def c(w4=0,cw=0,c90=0,h180=0,h90=0,h135=0,hw=0,gw=0,gg=0,hd=0,cf=0): return dict(hinge_wall=hw,hinge_180=h180,hinge_90=h90,hinge_135=h135,clamp_wall=cw,clamp_90=c90,clamp_floor=cf,rod_wall=gw,rod_glass=gg,handle=hd)
SL={'hinge_wall':('Петля к стене','shower_open_system'),'hinge_180':('Петля стекло-стекло 180°','shower_open_system'),'hinge_90':('Петля стекло-стекло 90°','shower_open_system'),'hinge_135':('Петля стекло-стекло 135°','shower_open_system'),'clamp_wall':('Крепёж стекла к стене','shower_clamp'),'clamp_90':('Крепёж стекло-стекло 90°','shower_clamp'),'clamp_floor':('Крепёж стекла к полу','shower_clamp'),'rod':('Штанга','shower_crossbar'),'rod_fix_wall':('Держатель штанги к стене','shower_crossbar'),'rod_fix_glass':('Держатель штанги к стеклу','shower_crossbar'),'handle':('Ручка','shower_handle'),'seal_magnetic':('Уплотнитель магнитный','shower_sealant'),'seal_bottom':('Уплотнитель под дверь','shower_sealant')}
T=[(1,'П-образная, одна дверь','ushaped','one_swing',c(cw=4,c90=4,h180=2,gg=1,hd=1),180,1),(2,'Угловая, дверь на неподвижном стекле','corner','one_swing',c(cw=4,c90=2,h180=2,gw=1,hd=1),180,1),(3,'Угловая, дверь от стены','corner','one_swing',c(hw=2,c90=2,cw=2,hd=1),180,1),(4,'П-образная, две двери','ushaped','two_swing',c(h90=4,cw=4,gg=1,hd=2),180,2),(5,'Две двери-гармошки в проём','door','accordion_2glass',c(hw=4,h180=4,hd=2),180,4),(6,'Прямая: дверь от стены и неподвижное стекло','line','one_swing',c(hw=2,cw=2,hd=1),180,1),(7,'Две распашные двери в проём','door','two_swing',c(hw=4,hd=2),180,2),(8,'Радиусная, одна дверь',None,'one_swing',c(cw=4,h180=2,gw=1,hd=1),180,1),(9,'Трапеция, две двери','trapezoid','two_swing',c(cw=4,h135=4,gg=1,hd=2),180,2),(10,'Прямая: дверь между двумя неподвижными стёклами','line','one_swing',c(cw=4,h180=2,hd=1),180,1),(11,'Трапеция, одна дверь','trapezoid','one_swing',c(cw=4,h135=2,gw=1,hd=1),135,1),(12,'Угловая: дверь от стены и боковое стекло','corner','one_swing',c(hw=2,cw=2,gw=1,hd=1),90,1),(13,'Неподвижная перегородка у стены','free','static',c(cw=2,gw=1),None,0),(14,'Отдельно стоящая перегородка','free','static',c(cf=2,gw=2),None,0),(15,'Одна распашная дверь в проём','door','one_swing',c(hw=2,hd=1),'wall',1),(16,'П-образная, дверь на боковом стекле','ushaped','one_swing',c(h90=2,c90=2,cw=4,gg=1,hd=1),180,1),(17,'Угловая, две двери','corner','two_swing',c(cw=4,h180=4,hd=2),90,2),(18,'Дверь-гармошка в проём','door','accordion_2glass',c(hw=2,h180=2,hd=1),'wall',2),(19,'Угловая рядом с ванной',None,'one_swing',c(hw=2,c90=2,cw=2,hd=1),180,1),(20,'Радиусная, две двери',None,'two_swing',c(cw=4,h180=4,gw=2,hd=2),180,2),(21,'Дверь и стекло рядом с ванной',None,'one_swing',c(hw=2,cw=2,gw=1,hd=1),90,1),(22,'Прямая, две двери','line','two_swing',c(cw=4,h180=4,hd=2),180,2)]
def comp(k,q,ang=None,curved=False):
    m,a,t,g=q['mount'],q['angle'],q['type'],q['group']
    if k=='hinge_wall': return g=='shower_open_system' and t=='hinge' and m=='glass-wall'
    if k[:6]=='hinge_': return g=='shower_open_system' and t=='hinge' and m=='glass-glass' and (a==int(k[6:]) or a is None and k=='hinge_180')
    if k in('clamp_wall','clamp_floor'): return g=='shower_clamp' and m=='glass-wall' and (k=='clamp_wall' or t=='clamp')
    if k=='clamp_90': return g=='shower_clamp' and m=='glass-glass' and a==90
    if k[:3]=='rod': return g=='shower_crossbar' and t in {'rod':('crossbar','kit'),'rod_fix_wall':('fix',),'rod_fix_glass':('fix_glass',)}[k]
    if k=='handle': return g=='shower_handle' and t!='sliding'
    if k=='seal_magnetic': return g=='shower_sealant' and t=='magnetic' and (ang=='wall' and q['sku'] in('A-PS-40M','A-P-016','A-PS-8M') or a==ang and q['sku']!='A-P-016' or q['sku']=='A-PS-42M' and isinstance(ang,int))
    if k=='seal_bottom': return g=='shower_sealant' and t=='bottom' or q['sku']=='A-PS-11'
types=[]
for n,t,form,door,cnt,close,leaf in T:
    s=[];gw,gg=cnt.pop('rod_wall'),cnt.pop('rod_glass')
    if gw+gg: cnt.update(rod=gw+gg,rod_fix_wall=gw,rod_fix_glass=gw+2*gg)
    if close: cnt=dict(cnt,seal_magnetic=2 if n==5 else 1,seal_bottom=leaf)
    for k,v in cnt.items():
        if not v: continue
        ids=[q['id'] for q in sh if comp(k,q,close)];assert ids,(n,k)
        s.append(dict(slot=k,label=SL[k][0]+(f' {close}°' if k=='seal_magnetic' and isinstance(close,int) else ''),product_type=SL[k][1],qty=v,recommended=k.startswith('seal'),items=ids))
    types.append(dict(id=n,title=t,image=f'types/image{n}.jpg',form_type=form,door_type_id=door,widget_supported=form is not None,slots=s))
# --- готовые комплекты каталога под типы: match same = та же схема, similar = похожая
LINE=['A-S001-180','A-S001S-180','A-B-EN-180','A-SF180-P1','A-B-S-1','A-B-S-2-p165','A-B-S-4','A-B-S-5','A-B-S-2-866A-p166','A-AL8620A-M01.1','A-BX-3100.Set-2']
CORN=['A-S001-90','A-B-EN-90','A-AL8620A-M01.2','A-BX-3100.Set-4']
CORN2=['A-B-S-1','A-B-S-5','A-B-S-2-p165','A-B-S-4','A-SF90-H','A-SF90-S','A-S001S-90','A-AL8620A-M01.3','A-BX-3100.Set-1']
K=lambda l,note,form,match='similar',qty=1:[dict(id=i,match=match,note=note,form=form,qty=qty) for i in l]
W2='A-S012S-W2G';G2='A-S012S-G2G';A1='A-SF180-A1'
KITS={1:K(['A-BX-3100.Set-3'],'Раздвижная дверь вместо распашной, одно неподвижное стекло на фасаде вместо двух.','ushaped'),
2:K(CORN,'Раздвижная дверь вместо распашной, одно неподвижное стекло на фасаде вместо двух.','corner'),
3:K(CORN,'Те же стёкла: дверь, неподвижное и боковое. Дверь раздвижная, а не распашная.','corner'),
4:K(['A-BX-3100.Set-3'],'Одна раздвижная дверь и неподвижное стекло вместо двух распашных дверей.','ushaped'),
6:K(LINE,'Те же стёкла: дверь и неподвижное. Дверь раздвижная, а не распашная.','line'),
7:K([A1,W2],'Комплект рассчитан на одну распашную дверь от стены, на две двери нужно два. Стык дверей посередине в каталоге не показан.','door',qty=2),
10:K(LINE,'Раздвижная дверь и одно неподвижное стекло вместо двух.','line'),
12:K([W2],'Распашная дверь от стены подходит, боковое неподвижное стекло и его крепёж в комплект не входят.','door')+K(CORN,'Раздвижная дверь и ещё одно неподвижное стекло на фасаде.','corner'),
15:K([W2,A1],'Одна распашная дверь от стены, с подъёмом при открывании.','door','same'),
16:K(['A-BX-3100.Set-3'],'Раздвижная дверь и неподвижное стекло вместо распашной двери на весь фасад.','ushaped'),
17:K(CORN2,'Те же стёкла: две двери у угла и два неподвижных. Двери раздвижные, а не распашные.','corner')+K([W2],'Две распашные двери прямо от стен, без неподвижных стёкол. На две двери нужно два комплекта.','door',qty=2),
19:K([G2],'Распашной экран на ванну: неподвижное стекло и створка в одну линию, без угла.','door'),
21:K([G2],'Распашной экран на ванну: неподвижное стекло и створка в одну линию, без угла.','door'),
22:K(LINE,'Одна раздвижная дверь и неподвижное стекло вместо двух распашных дверей.','line')}
kid={q['id']:q for q in sh if q['group']=='shower_kit'}
for t in types:
    t['kits']=KITS.get(t['id'],[])
    for k in t['kits']: assert k['id'] in kid,k['id']
# --- комплекты отдельно от деталей: вид, схемы, ссылки состава на артикулы, подходящие типы
HOM=str.maketrans('авснмхоретк','abchmxopetk')
def norm(s): return re.sub(r'[\s\-._]','',s.lower().replace('ё','е')).translate(HOM)
bysku={}
for q in out: bysku.setdefault(norm(q['sku']),q['id'])
def part_id(s):
    n=norm(re.sub(r'\(.*','',s or ''));return n and (bysku.get(n) or bysku.get('a'+n)) or None
def set_parts(q):
    r=[]
    for l in q['description']:
        m=re.match(r'- (?:(A-[\w\-]+), )?(.+?)[:,] (\d+)шт\.$',l)
        if m: r.append(dict(name=m[2],sku=m[1],qty=int(m[3])))
    return r
KIT=[q for q in sh if q['group']=='shower_kit'];in_kits=collections.defaultdict(list)
for q in KIT:
    if q['type']=='sliding_hardware_set':
        c=set_parts(q);assert len(c)==sum(l.startswith('- ') for l in q['description']),q['id']
        q['kit']=dict(limits={},configurations=[dict(form='set',components=c)])
    k=q['kit'];k['kind']='hardware_set' if q['type']=='sliding_hardware_set' else 'shower' if k['configurations'] else 'series'
    if k['kind']=='series': k['variants']=[x['id'] for x in KIT if x['sku'].startswith(q['sku']+'.')]
    k['forms']=[c['form'] for c in k['configurations']]
    k['types']=[dict(id=t['id'],match=m['match']) for t in types for m in t['kits'] if m['id']==q['id']]
    for c in k['configurations']:
        for x in c['components']:
            x['item_id']=part_id(x['sku'])
            if x['item_id'] and x['item_id']!=q['id'] and q['id'] not in in_kits[x['item_id']]: in_kits[x['item_id']].append(q['id'])
for q in KIT:
    if q['kit']['kind']=='series': q['kit']['forms']=sorted({f for v in q['kit']['variants'] for f in items[v]['kit']['forms']})
# --- душевые одним списком: 22 типа под сборку и готовые комплекты, комплект на две схемы даёт две записи
SCHEME={1:'ushaped',4:'ushaped',16:'ushaped',2:'corner',3:'corner',12:'corner',17:'corner',6:'line',10:'line',22:'line',5:'door',7:'door',15:'door',18:'door',19:'bath',21:'bath',8:'round',20:'round',9:'round',11:'round',13:'free',14:'free'}
OPENING={'one_swing':'swing','two_swing':'swing','accordion_2glass':'fold','static':'none'}
FORM_RU={'line':'прямая','corner':'угловая','ushaped':'П-образная','door':'в проём'}
showers=[dict(id=f"shower-{t['id']}",source='parts',type_id=t['id'],title=t['title'],scheme=SCHEME[t['id']],opening=OPENING[t['door_type_id']]) for t in types]
for q in KIT:
    if q['kit']['kind']!='shower': continue
    for f in q['kit']['forms']:
        bath=q['id']=='A-S012S-G2G';swing=q['type']=='swing'
        showers.append(dict(id='kit-'+re.sub(r'[^A-Za-z0-9]+','-',q['id'])+'-'+f,source='kit',kit_id=q['id'],form=f,title='Распашной экран на ванну' if bath else 'Распашная дверь с подъёмом, в проём' if swing else 'Раздвижная, '+FORM_RU[f],scheme='bath' if bath else f,opening='swing' if swing else 'sliding'))
assert len({x['id'] for x in showers})==len(showers)
for q in sh:
    if in_kits.get(q['id']): q['in_kits']=in_kits[q['id']]
NAMES={'ru':0}
fin=[dict(code=a,name=b,furniture_type_id=f,in_catalog_legend=bool(l)) for a,b,f,l in FIN]
FL={'chrome':('Хром','#E4E4E4'),'chrome_matte':('Хром матовый','#B9BDC1'),'black':('Чёрный','#1E1F21'),'bronze':('Бронза','#7A5636'),'gold':('Золото','#D9B048'),'gold_matte':('Золото матовое','#BFA267'),'gunmetal_grey':('Оружейная сталь','#55585E'),'white':('Белый','#FFFFFF')}
TL={'hinge':'Петля','clamp':'Крепёж','clamp_no_cutout':'Крепёж без выреза в стекле','knob':'Кноб','bracket':'Ручка-скоба','holder':'Ручка двухсторонняя','sliding':'Для раздвижной двери','profile':'Профиль','cap':'Крышка-заглушка','corner':'Уголок','joint':'Стык стёкол','end_cap':'Торцевая заглушка','floor_corner':'Уголок напольный','door_stop':'Профиль-упор','doorstep':'Порог','crossbar':'Штанга','fix':'Держатель к стене','fix_glass':'Держатель к стеклу','connector_t':'Т-соединитель','connector_straight':'Прямой соединитель','connector_corner':'Угловой соединитель','connector_angle':'Шарнирный соединитель','kit':'Готовая штанга','roller':'Ролик','carriage':'Каретка','rail_glass_fix':'Крепёж стекла к штанге','stopper':'Стопор','guide':'Напольная направляющая','guide_rod':'Пруток-направляющая','sliding_hardware_set':'Набор раздвижной фурнитуры','swing':'Распашная с подъёмом','magnetic':'Магнитный','bottom':'Нижний','slide':'Перекрытие стёкол','edge':'На кромку','gasket':'Вкладыш в профиль'}
def attr(name,key,label,param=None,hex=None,pt='string'): return dict(name=name,type='dictionary',param_type=pt,is_multiple=False,value=dict(key=key,label=label,param=key if param is None else param,meta=dict(hex=hex,icon=None,image=None)))
ST={'shower_clamp','shower_kit'}
def tl(q): return 'Притвор' if q['group']=='shower_sealant' and q['type']=='hinge' else 'Раздвижная' if q['group']=='shower_kit' and q['type']=='sliding' else TL[q['type']]
ML={'brass':'Латунь','zn':'Цинк','stainless':'Нержавеющая сталь','aluminium':'Алюминий','plastic':'Пластик'}
prods=[]
for q in sh:
    a={'type':attr('Тип компонента',q['type'],tl(q))}
    if q['group']=='shower_crossbar' and q['rod_shape']: a['crossbar_type_id']=attr('Форма штанги',q['rod_shape'],{'round':'Круглая','square':'Квадратная','rect':'Прямоугольная'}[q['rod_shape']])
    if q['mount']: a['mount']=attr('Крепление',q['mount'],{'glass-wall':'Стекло-стена','glass-glass':'Стекло-стекло','glass-glass-glass':'Три стекла'}[q['mount']])
    if q['angle']: a['angle']=attr('Угол',str(q['angle']),f"{q['angle']}°",q['angle'],pt='numeric')
    if q['glass_mm']: a['glass_range_mm']=dict(name='Толщина стекла, мм',type='range',value=q['glass_mm'])
    if q['max_door_weight_kg']: a['max_door_weight_kg']=dict(name='Вес двери на две петли, кг',type='number',value=q['max_door_weight_kg'])
    V=[]
    def v(suf,at): V.append(dict(sku=q['sku']+suf,name='',is_default=not V,stock=None,prices=dict(retail=None),preview_picture=q['images']['photo'],attributes=at))
    if q['group']=='shower_sealant' and not q['finishes']:
        for g in q['glass_options'] or [q['glass_mm'][0]]:
            for l in q['lengths_mm']:
                for cc in q['seal_colors'] or ['']:
                    at=dict(glass_thickness=attr('Толщина стекла',f'{g}mm',f'{g} мм',g,pt='numeric'),length_mm=attr('Длина',str(l),f'{l} мм',l,pt='numeric'))
                    if cc: at['seal_color']=attr('Цвет',cc,{'transparent':'Прозрачный','black':'Чёрный матовый'}[cc])
                    v(f"-{g}MM-{l}"+(f"-{cc.upper()}" if cc=='black' else ''),at)
    else:
        for f in q['finishes']:
            ft=next(x[2] for x in FIN if x[0]==f);at=dict(finish_code=attr('Код покрытия',f,next(x[1] for x in FIN if x[0]==f)))
            if ft: at['furniture_type_id']=attr('Цвет фурнитуры',ft,FL[ft][0],FL[ft][1],FL[ft][1])
            if q['material_type_id']: at['material_type_id']=attr('Материал',q['material_type_id'],ML[q['material_type_id']])
            v('-'+f,at)
    prods.append(dict(code=q['id'],external_code=q['id'],name=q['name'],catalog_type='product',product_type=q['group'],is_new_product_type=q['group'] in ST,short_description=q['name_note'],description='\n'.join(q['description']) or None,unit=dict(slug='pcs',name='Штука',symbol='шт'),price_from=None,preview_picture=q['images']['photo'],detail_picture=q['images']['photo'],drawing=(q['images']['drawing'] or {}).get('svg') or (q['images']['drawing'] or {}).get('png'),cutout_drawing=(q['images']['cutout'] or {}).get('svg') or (q['images']['cutout'] or {}).get('png'),pdf_page=q['pdf_page'],attributes=a,variants=V))
if __name__=='__main__':
    def dump(n,d):
        s=json.dumps(d,ensure_ascii=False,indent=1);open(f'{O}/{n}','w').write(s)
    META=dict(source='Broshure.pdf',supplier='Арабелла',catalog_date='08.12.2026',pdf_pages=184,prices='В PDF нет цен, поле price везде null',page_numbers='pdf_page = номер страницы в файле, catalog_page = номер, напечатанный на странице')
    dump('catalog-full.json',dict(meta=dict(META,count=len(out)),items=out));dump('shower-components.json',dict(meta=dict(META,count=len(sh),groups=LAB,types=TL),items=sh))
    dump('shower-parts.json',dict(meta=dict(META,note='Детали без комплектов. in_kits: комплекты, в состав которых входит деталь.',count=len(sh)-len(KIT)),items=[q for q in sh if q['group']!='shower_kit']))
    dump('shower-kits.json',dict(meta=dict(META,note='kit.kind: shower готовый комплект душевой, series общая карточка серии, hardware_set набор роликов и крепежа без чертежа душевой. kit.forms: line прямая, corner угловая, ushaped П-образная, door распашная в проём. kit.types: похожие типы душевых. item_id: деталь из каталога, null если её отдельной карточки нет.',count=len(KIT)),items=KIT))
    dump('showers.json',dict(meta=dict(note='Все душевые одним списком. source=parts: тип под сборку, узлы в shower-types.json по type_id. source=kit: готовый комплект, состав и пределы в shower-kits.json по kit_id и form. scheme: line прямая, corner угловая, ushaped П-образная, door в проём, bath у ванны, round радиус и трапеция, free перегородка. opening: swing, sliding, fold, none.',count=len(showers)),items=showers))
    dump('widget-products.json',dict(data=prods,meta=dict(META,total=len(prods),new_product_types=sorted(ST))))
    import nodes;nodes.apply(types)
    dump('shower-types.json',dict(meta=dict(note='Состав и количество прочитаны по картинкам need_type_showers. kits: готовые комплекты каталога, match=same та же схема, similar похожая, отличие в note; сопоставлены по фото и чертежам каталога. Уплотнители (recommended=true) подобраны по углу притвора и требуют проверки. points: места узла на схеме images/schemes/n<id>.webp, проценты от кадра. Готовая штанга (type=kit) идёт со своими держателями. Держатели к выбранной штанге подбираются по rod_shape и rod_size.'),slots={k:v[0] for k,v in SL.items()},types=types))
    dump('finishes.json',dict(finishes=fin,furniture_types={k:dict(label=a,hex=b) for k,(a,b) in FL.items()}))
    os.makedirs(f'{O}/images/types',exist_ok=True)
    for n in range(1,23): shutil.copy(f'types/image{n}.jpg',f'{O}/images/types/')
    json.dump(dict(types=types,showers=showers,fin=fin,FL=FL,LAB=LAB,TL=TL),open('ui.json','w'),ensure_ascii=False)
    print(len(prods),sum(len(p['variants']) for p in prods),[p['code'] for p in prods if not p['variants']])
    for t in types: print(t['id'],[(s['slot'],s['qty'],len(s['items'])) for s in t['slots']])
