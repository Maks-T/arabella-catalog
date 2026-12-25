import json,os
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment
from openpyxl.utils import get_column_letter as L
from openpyxl.drawing.image import Image as XI
from PIL import Image
import io
d=json.load(open('dist/shower-components.json'));full=json.load(open('dist/catalog-full.json'))['items'];ui=json.load(open('ui.json'));F={x['code']:x['name'] for x in ui['fin']}
wb=Workbook()
def sheet(t,h,rows,w):
    ws=wb.create_sheet(t);ws.append(h)
    for r in rows: ws.append(r)
    for c in ws[1]: c.font=Font(bold=True,color='FFFFFF');c.fill=PatternFill('solid',fgColor='007A90');c.alignment=Alignment(wrap_text=True,vertical='center')
    for r in ws.iter_rows(min_row=2):
        for c in r: c.alignment=Alignment(wrap_text=True,vertical='center')
    for i,x in enumerate(w): ws.column_dimensions[L(i+1)].width=x
    ws.freeze_panes='C2';ws.auto_filter.ref=ws.dimensions;return ws
M={'glass-wall':'стекло-стена','glass-glass':'стекло-стекло','glass-glass-glass':'три стекла'}
num=lambda v:', '.join(f'{x:g}' for x in v)
rng=lambda g:'' if not g else f'{g[0]}' if g[0]==g[1] else f'{g[0]}–{g[1]}'
def tl(q): return {'shower_sealant':{'hinge':'Притвор'},'shower_kit':{'sliding':'Раздвижная'}}.get(q['group'],{}).get(q['type']) or ui['TL'][q['type']]
def row(q): return ['',q['sku'],ui['LAB'][q['group']],tl(q),q['name'],M.get(q['mount'],''),q['angle'],rng(q['glass_mm']),q['material'],', '.join(q['finishes']),', '.join(ui['FL'][f][0] for f in q['furniture_type_ids']),q['max_door_weight_kg'],{'round':'круглая','square':'квадратная','rect':'прямоугольная'}.get(q['rod_shape'],''),q['rod_size'],num(q['lengths_mm']),'; '.join(' '.join(f'{k}={v}' for k,v in r.items()) for r in q['size_table']) or ', '.join(q['sizes']),q['hole_in_glass_mm'],num(q['cutout_holes_mm']),', '.join(q['features']),'\n'.join(q['notes']),None,q['pdf_page'],q['catalog_page'],q['images']['photo']]
H=['Фото','Артикул','Группа','Тип','Название','Крепление','Угол, °','Стекло, мм','Материал','Коды покрытий','Цвета виджета','Вес двери на 2 петли, кг','Форма штанги','Размер штанги, мм','Длины, мм','Размеры','Отверстие в стекле, мм','Отверстия в вырезе, ∅ мм','Особенности','Примечания','Цена','Стр. PDF','Стр. каталога','Файл фото']
it=d['items'];ws=sheet('Душевые комплектующие',H,[row(q) for q in it],[13,18,22,22,38,15,8,9,18,20,24,12,13,12,16,34,12,12,24,34,10,8,10,34])
for i,q in enumerate(it):
    ws.row_dimensions[i+2].height=62
    if q['images']['photo']:
        im=Image.open('dist/'+q['images']['photo']);im.thumbnail((150,150));b=io.BytesIO();im.save(b,'JPEG',quality=80);x=XI(b);k=min(82/im.width,76/im.height);x.width,x.height=int(im.width*k),int(im.height*k);ws.add_image(x,f'A{i+2}')
rows=[]
for q in it:
    if q['kit']:
        for c in q['kit']['configurations']:
            for x in c['components']: rows.append([q['sku'],q['name'],{'set':'набор фурнитуры','corner':'угловая','line':'прямая','door':'распашная','ushaped':'П-образная'}[c['form']],x.get('name'),x.get('sku'),x.get('qty'),x.get('note'),q['pdf_page']])
sheet('Состав комплектов',['Комплект','Название','Форма','Деталь','Артикул детали','Кол-во','Примечание','Стр. PDF'],rows,[20,38,12,44,24,8,24,9])
sheet('22 типа душевых',['№','Тип','form_type виджета','door_type_id','Слот','Кол-во','Подходит артикулов','Рекомендация, проверить'],[[t['id'],t['title'],t['form_type'] or 'нет в виджете',t['door_type_id'],s['label'],s['qty'],len(s['items']),'да' if s['recommended'] else ''] for t in ui['types'] for s in t['slots']],[6,44,20,20,32,8,12,14])
sheet('Комплекты по типам',['№','Тип','Комплект','Название комплекта','Совпадение','Отличие','Сколько комплектов','Стр. PDF'],[[t['id'],t['title'],*( [q['sku'],q['name'],'та же схема' if k['match']=='same' else 'похожая схема',k['note'],k['qty'],q['pdf_page']] if k else ['нет в каталоге'])] for t in ui['types'] for k in (t['kits'] or [None]) for q in [next((q for q in it if k and q['id']==k['id']),None)]],[6,44,22,36,16,60,12,9])
sheet('Покрытия',['Код каталога','Название','Цвет виджета','Есть в памятке каталога'],[[f['code'],f['name'],f['furniture_type_id'] or 'нет соответствия','да' if f['in_catalog_legend'] else 'нет'] for f in ui['fin']],[14,38,22,16])
sheet('Весь каталог',['Артикул','Раздел','Название','Стекло, мм','Материал','Покрытия','Размеры','Описание','Для душевых','Стр. PDF','Файл фото'],[[q['sku'],q['section'],q['name'],rng(q['glass_mm']),q['material'],', '.join(q['finishes']),'; '.join(' '.join(f'{k}={v}' for k,v in r.items()) for r in q['size_table']) or ', '.join(q['sizes']),'\n'.join(q['description']),'да' if q['shower'] else '',q['pdf_page'],q['images']['photo']] for q in full],[20,30,38,10,22,20,34,60,10,8,34])
del wb['Sheet'];wb.save('dist/shower-hardware.xlsx')
