import json,re,collections
raw=json.load(open('raw.json'))
# ---- ручные правки по страницам, где текст в PDF переведён в кривые
T={'A-722':['Крепеж стекло стена 90град.','Для стекла толщиной 8-10мм','Материал: латунь'],'A-723':['Крепеж стекло стена 180град.','Для стекла толщиной 8-10мм','Материал: латунь'],
'A-H 724':['Крепеж стекло-стекло 180град.','Для стекла толщиной 8-10мм','Материал: латунь']}
T['A-H 723']=T['A-723'];T['A-724']=T['A-724AB']=T['A-H 724'];T['A-722AB']=T['A-722']
T['A-SC-2A-19']=['Ограничитель двери','Крепление к трубе','Материал: латунь'];T['A-SC-4-19']=['Угловой соединитель труб под 90 град.','Материал: латунь']
T['A-SC-10-19']=['Крепёж трубы с произвольным углом вращения. Крепление на стену.','Материал: латунь']
PRE={'A-GC90-E1':['Крепление стекло-стена']}
F={'A-B-ST-4203':'PSS Ti BM','A-B-ST-4204':'PSS Ti BM','A-B-ST-4205':'PSS','A-B-ST-4200-1':'PSS SSS Gld','AX-B-ST-4200-1':'PSS BM Ti BG WM','A-SK-39':'CP SNP BM GG','A-L-2850':'PSS BM','A-L-2855':'PSS PVB BM RG SB','A-L-2856':'PSS PVB BM RG SB','A-HD-2850':'PSS BM','A-840S':'PSS BM Ti','A-SR-95':'CP SNP SC(And)'}
TB={'A-SC-10-19':[['Артикул','A','B','C','L','T','Отделка'],['A-SC-10-19','19','25','35','55','63','CP;SC(And);SNP;Ti'],['A-SC-10-22','22','28','35','55','63','CP;SC(And)']]}
FIN=[ # код каталога, расшифровка из PDF, id отделки виджета, точное ли соответствие
('CP','хром полированный','chrome',1),('PSS','полированная сталь','chrome',0),('30','полированный хром (Stremler)','chrome',1),('416','полированный хром (Schlechtendahl)','chrome',1),
('SC','под шлифованную нержавейку','chrome_matte',0),('SC(And)','под анодированный алюминий','chrome_matte',0),('SNP','под шлифованную нержавейку','chrome_matte',0),('SSS','шлифованная сталь','chrome_matte',0),
('AL','необработанный алюминий',None,0),('AL(And)','анодированный алюминий','chrome_matte',0),('And','анодированный алюминий','chrome_matte',0),('198','шлифованная сталь (Schlechtendahl)','chrome_matte',0),('112','анодированный алюминий (Schlechtendahl)','chrome_matte',0),
('BM','чёрный матовый','black',1),('Br','покрытие под бронзу','bronze',1),('Ti','титановое покрытие под золото','gold',1),('PVD','титановое покрытие под золото','gold',1),('Gld','в памятке каталога нет; прочитано как золото','gold',0),
('BG','покрытие под золото, матовое','gold_matte',1),('GB','в памятке каталога нет; вероятно, опечатка BG','gold_matte',0),('RG','покрытие под розовое золото',None,0),('GG','графит серый','gunmetal_grey',1),('WM','белый матовый','white',1),
('SB','в памятке каталога нет',None,0),('PVB','в памятке каталога нет',None,0),('RAL','порошковая окраска по RAL',None,0)]
FM={f[0]:f[2] for f in FIN};ORD=[f[0] for f in FIN]
def nf(x):
    x=x.strip().replace('(and)','(And)');x={'Al':'AL','CP-':'CP','SC(And':'SC(And)','T':'Ti'}.get(x,x);return x
def fins(s): return [nf(x) for x in re.split(r'[;/,\s]+',re.sub(r'SNPSC','SNP;SC',s)) if nf(x) in FM]
nk=lambda s:re.sub(r'[\s\-]','',s.upper())
def name_of(tx):
    out=[]
    for l in tx:
        if re.match(r'(Толщина|Материал|Максимальн|Длина|Диаметр|Вес |Фиксац|Угол |Ширина|Отверстие|Резка|Регулир|Скрытая|Для стекла|для стекла|\*|Глухая|D x|\d+x\d|Монтаж |Размер|L -|Резьба|Крепление к полу|Самовозв|Мобильн|Открывающ|Прокладки|В комплект|Отделка|Рекоменд|Профиль клеится)',l): break
        out.append(l)
        if len(' '.join(out))>150: break
    s=' '.join(out);s=re.sub(r'\s*D x L.*','',s);return re.sub(r'\s+([.,])',r'\1',s).strip(' .:')
def rng(s):
    m=re.search(r'(?:[Тт]олщина стекла|для стекла(?: толщиной)?)\s*:?\s*(\d+)\s*(?:\.{2,3}|-|…)\s*(\d+)\s*мм',s,re.I)
    if m: return [int(m[1]),int(m[2])]
    m=re.search(r'(?:[Тт]олщина стекла|для стекла(?: толщиной)?)\s*:?\s*(\d+)(?:,\s*(\d+))?\s*мм',s,re.I)
    return [int(m[1]),int(m[2] or m[1])] if m else None
MAT=[('латун','brass'),('цинк','zn'),('нержав','stainless'),('SUS304','stainless'),('AISI','stainless'),('сталь','stainless'),('алюмин','aluminium'),('пластик','plastic')]
import math
from build import Page as _P
class _W(_P):
    def __init__(s,p):
        import pickle
        W=pickle.load(open(f'pk/{p}.pkl','rb'))[0];s.W=[w for w in W if w[2]>47]
_c={}
def diam(p,box):
    # подписи «∅N», в том числе наклонные, где PDF хранит каждую цифру отдельно
    if p not in _c: _c[p]=_W(p).W
    c=lambda w:((w[1]+w[3])/2,(w[2]+w[4])/2)
    W=[w for w in _c[p] if box[0]-4<=c(w)[0]<=box[2]+4 and box[1]-4<=c(w)[1]<=box[3]+4];out=set()
    for w in W:
        m=re.match(r'[∅Ф⌀](\d[\d,]*)$',w[0])
        if m: out.add(float(m[1].replace(',','.')));continue
        if w[0] in '∅Ф⌀':
            s='';cur=w;used={id(w)}
            while len(s)<4:
                n=[v for v in W if id(v) not in used and re.fullmatch(r'\d{1,2}|,',v[0]) and v[5]==w[5] and 0<math.dist(c(cur),c(v))<7.2 and (not s or math.dist(c(w),c(v))>math.dist(c(w),c(cur)))]
                if not n: break
                cur=min(n,key=lambda v:math.dist(c(cur),c(v)));used.add(id(cur));s+=cur[0]
            if s.strip(','): out.add(float(s.strip(',').replace(',','.')))
    return sorted(out)
res=[]
for i in raw:
    k=i['skus'][0]
    tx=T.get(k) or PRE.get(k,[])+i['text']
    while tx and tx[0] in('Дверь','Глухая Дверь','Set','Стекло Стёкла и'): tx=tx[1:]
    tables=[t for t in i['tables'] if t] or ([TB[k]] if k in TB else [])
    base=F[k].split() if k in F else [nf(f) for f in i['finishes'] if nf(f) in FM]
    if i['page']==133: base=[f for f in base]
    if k=='A-P-015': tx=[l for l in tx if not re.match(r'A-P-015',l)]
    for t in tables:
        if len(t)>1 and t[1][0]=='' and t[1][-1]=='X Y' or (len(t)>1 and 'X Y' in t[1]):
            t[0]=[t[0][0],'X, мм','Y, мм'];t[1:2]=[]
        for r in t:
            m=re.match(r'^(\d+) (SC;CP;Ti)$',r[2]) if len(r)==4 else None
            if m: r[2],r[3]=m[1],m[2]
    s=' '.join(tx);n=name_of(tx) or (tx[0] if tx else i['heading'] or '')
    m=re.search(r'[Мм]атериал:?\s*([^.\n]*?)(?:\.|$|Максим|Диаметр|Глухая|Толщина|Вес |L -|Размер|Длина|Рекоменд|Отверст|Резка|Отделка|Регулир|Скрыт|Сторона|S -|Пластина|\*|Угол|\d+x\d+)',s);mat=m[1].strip() if m else None
    mid=next((b for a,b in MAT if mat and a in mat),None)
    w=re.search(r'[Вв]ес двери(?: на (?:две|2) петли)?:?\s*(?:до\s*)?(\d+)\s*кг',s)
    dm=re.search(r'(?:Диаметр(?: отверстия)? в стекле|Отверстие в стекле)\s*:?\s*(\d+)\s*мм',s)
    ln=sorted({int(x) for q in re.findall(r'[Дд]лина(?: трубы| штанги)?:\s*((?:\d{3,4}(?:мм)?[, ]*(?:- [A-Z][^Д]*)?)+)',s) for x in re.findall(r'\b(\d{3,4})(?=\b|мм)',q) if int(x)>300})
    if not ln:
        q=re.search(r'Длина(?: трубы)?:\s*([\d, м]+)',s)
        if q: ln=sorted({int(float(x.replace(',','.'))*1000) for x in re.findall(r'(\d(?:,\d)?)м',q[1])})
    cd=i.get('cutout_dims',[]);holes=diam(i['page'],i['cutout_box']) if i.get('cutout') else []
    rad=sorted({float(x.replace(',','.')) for d in cd for x in re.findall(r'^R(\d+(?:,\d+)?)',d)})
    for j,sk in enumerate(i['skus']):
        sk0=re.sub(r'\s*\((левая|правая)\)','',sk);side='left' if 'левая' in sk else 'right' if 'правая' in sk else None
        fs=list(base);dims=[];
        for t in tables:
            h=t[0]
            if h[0] in('Артикул','','Маркировка') and len(t)>1:
                if h[0]=='' and h[-1]!='Внешний вид': dims+= [dict(zip(['параметр']+h[1:],r)) for r in t[1:]];continue
                rows=[dict(zip([re.sub(r'\s+','',x.replace(', мм','').replace(',мм','')) for x in h],r)) for r in t[1:]]
                key=re.sub(r'\s+','',h[0]);kk=nk(sk0)
                def hit(r):
                    a=nk(re.sub(r'\(.*','',r[key]));return a and (a==kk or a==kk.replace('AZ','Z',1) or a==kk.replace('AX','AX',1)+'A')
                mine=[r for r in rows if hit(r)]
                named=any(any(nk(re.sub(r'\(.*','',r[key])) in(nk(z),nk(z).replace('AZ','Z',1)) for z in i['skus']) for r in rows)
                use=mine if mine else ([] if (named and len(i['skus'])>1) else rows)
                if mine:
                    tf=sum([fins(r.get('Отделка',r.get('Внешнийвид',''))) for r in mine],[])
                    if tf: fs=tf+([f for f in base if f not in tf] if len(i['skus'])==1 else [])
                dims+=[{a:b for a,b in r.items() if b and b!='-' and a not in('Внешнийвид',)} for r in use]
            else:
                dims+=[dict(zip([x or '·' for x in h],r)) for r in t[1:]]
        # опечатка каталога: AX-303 → AX-304 в таблице AT-SHL-C
        kn=re.findall(r'\b(\d{2}x\d{2})\b',s) if re.search('Кноб',s) else []
        fs=sorted(set(fs),key=ORD.index)
        img=dict(photo=i['photos'][0]['file'] if i.get('photos') else None,extra=[p['file'] for p in i.get('photos',[])[1:]],drawing=i.get('drawing'),cutout=i.get('cutout'))
        res.append(dict(sku=sk0,side=side,card=i['id'],name=n,text=tx,section=i['heading'],pdf_page=i['page'],catalog_page=i['page']+2,is_new=i['new'],glass_mm=rng(s),material=mat,material_type_id=mid,max_door_weight_kg=int(w[1]) if w else None,
          finishes=fs,furniture_type_ids=sorted({FM[f] for f in fs if FM[f]}),hole_in_glass_mm=int(dm[1]) if dm else None,cutout_holes_mm=holes,cutout_radii_mm=rad,lengths_mm=ln,sizes=kn,table=dims,drawing_labels=i.get('drawing_dims',i['dims']),cutout_labels=cd,images=img,raw_icons=i.get('icons'),photos=i.get('photos')))
json.dump(res,open('stage1.json','w'),ensure_ascii=False)
if __name__=='__main__':
    for r in res:
        if 90<r['pdf_page']<152: print(r['pdf_page'],r['sku'],r['side'] or '','|',r['name'],'|',r['glass_mm'],r['material'],r['material_type_id'],r['max_door_weight_kg'],r['finishes'],r['hole_in_glass_mm'],r['cutout_holes_mm'],r['cutout_radii_mm'],r['lengths_mm'],r['sizes'],(r['table'][:2] or ''))
