import json,re,os,shutil
exec(open('final.py').read().split("if __name__=='__main__'")[0])
R=res
import copy
def new(sku,p,name,text,fin=(),glass=None,icons=None,sec=None,mat=None,mid=None):
    r=copy.deepcopy(next(x for x in res if x['pdf_page']==p));r.update(sku=sku,side=None,card=f'{sku}-p{p}',name=name,text=text,section=sec or r['section'],is_new=False,glass_mm=glass,material=mat,material_type_id=mid,max_door_weight_kg=None,finishes=list(fin),furniture_type_ids=[],hole_in_glass_mm=None,cutout_holes_mm=[],cutout_radii_mm=[],lengths_mm=[],sizes=[],table=[],drawing_labels=[],cutout_labels=[],images=dict(photo=None,extra=[],drawing=None,cutout=None),raw_icons=icons,photos=[]);res.append(r)
new('A-B-ST-4209',128,'Крепёж штанги к стеклу',['Крепёж штанги к стеклу.','Материал: нержавеющая сталь','Толщина стекла: 8...10мм'],['PSS','BM','Ti'],[8,10],mat='нержавеющая сталь',mid='stainless')
for k,ic in {'A-PS-16':[['red'],['blue','orange'],[]],'A-PS-17':[['red'],['blue','orange'],['black']],'A-PS-18C':[['red','green','blue'],['blue','orange'],['black']],'A-PS-23':[['green'],['blue','orange'],[]],'A-PS-25':[['red','green'],['blue'],[]],'A-PS-30':[['red','blue'],['blue'],['black']]}.items(): new(k,149,'',[],icons=ic)
for k,f in {'A-100-2':['PSS','SSS','Ti'],'A-100-4':['SSS'],'A-100-6':['PSS','SSS']}.items(): new(k,16,'Ответная часть к замкам в пол и стену',['Ответные части к замкам в пол и стену'],f,sec='Маятниковая фурнитура / Петли и замки')
for r in R:
    r['drawing_labels']=[x.replace('⌀','∅') for x in r['drawing_labels']];r['cutout_labels']=[x.replace('⌀','∅') for x in r['cutout_labels']]
    r['sizes']=list(dict.fromkeys(r['sizes']));r['notes']=[]
    if r['finishes'] and 'GB' in r['finishes']: r['notes'].append('Код GB не описан в памятке каталога, принят как BG')
    for f in('SB','PVB','Gld'):
        if f in r['finishes']: r['notes'].append(f'Код покрытия {f} не описан в памятке каталога')
S={r['sku']:r for r in R if 90<r['pdf_page']<152}
def st(k,**a):
    for x in k.split('|'):
        assert x in S,x; S[x].update(a)
WG=lambda g:[f'{t}mm' for t in(6,8,10) if g and g[0]<=t<=g[1]]
for r in S.values():
    n=r['name'];p=r['pdf_page'];r.update(group=None,type=None,mount=None,angle=None,rod=None,rod_size=None)
    gg='стекло-стекло' in n;gw='стекло-стена' in n or 'стекло стена' in n
    m=re.search(r'стекло[- ](?:стекло|стена)[^.]*?\b(90|135|180)\s*(?:°|град)',n);ang=int(m[1]) if m else None
    if n.startswith('Петля'): r.update(group='shower_open_system',type='hinge')
    elif re.match(r'(Креп[её]ж|Коннектор|Крепление:?) стекло',n) or '3-х стёкол' in n: r.update(group='shower_clamp',type='clamp')
    if r['group']: r['mount']='glass-glass-glass' if '3-х' in n else 'glass-glass' if gg else 'glass-wall';r['angle']=ang
    if n.startswith('Кноб'): r.update(group='shower_handle',type='knob')
    if n.startswith('Ручка'): r.update(group='shower_handle',type='bracket')
st('A-H-626|A-DH-801|A-L-2850|A-HD-2850',type='holder')
st('A-B-LS-273|A-SF-04S|A-SKR-39',group='shower_handle',type='sliding',mount=None,angle=None)
st('A-L-2419',angle=180);S['A-L-2419']['notes'].append('Угол 180° взят с чертежа, в тексте не указан')
st('A-Z-8440',mount='glass-glass',angle=90);S['A-Z-8440']['notes'].append('В тексте каталога «стекло-стена», на фото и чертеже соединение двух стёкол под 90°')
st('A-SF-13D',angle=180);S['A-SF-13D']['notes'].append('По чертежу подходит и для 135°')
st('A-SF-02B',angle=180,curved_glass=True)
for k in('A-SH-S122','A-305DCR'): S[k]['type']='hinge';S[k]['group']='shower_open_system';S[k]['notes'].append('В каталоге назван крепежом, но по фото и весу двери это петля')
for k in ('A-Z-4639','A-Z-4649','A-Z-3100.39','A-Z-3100.49','A-GC-90-B1-CV','A-GC-90-B2-CV','A-L-5302','A-L-5305'): S[k]['notes'].append('Вес двери указан в каталоге, хотя это неподвижный крепёж')
st('A-65UR|A-65UL|A-SF-M010L|A-SF-M010R',group='shower_clamp',type='clamp_no_cutout',mount='glass-wall',angle=90)
P='shower_profile'
st('A-S-100|A-M-100',group=P,type='profile',use='wall');st('A-M-15',group=P,type='profile',use='wall+floor',glass_mm=[8,10])
S['A-M-15']['notes'].append('В тексте «8мм», но таблица размеров и строка длины дают 8 и 10 мм')
st('A-S-120|A-S-120L|A-500A225',group=P,type='profile',use='floor');st('A-S-130',group=P,type='cap')
st('A-M-15-90',group=P,type='corner',mount='glass-glass',angle=90,material='алюминий',material_type_id='aluminium');st('A-M-15-180',group=P,type='joint',mount='glass-glass',angle=180,material='алюминий',material_type_id='aluminium')
st('A-S-0/0|A-S-0/1|A-S-1/0|A-S-1/1',group=P,type='floor_corner',angle=90);st('A-S-10|A-M-15C/8|A-M-15C/10',group=P,type='end_cap')
S['A-M-15C/10']['notes'].append('Название «для профиля 10мм», а толщина стекла в тексте 8мм');st('A-M-15C/10',glass_mm=[10,10])
st('A-S-12|A-S-15',group='shower_open_system',type='guide')
D='shower_doorstep';st('A-69070',group=D,type='doorstep');st('A-69-90',group=D,type='corner',angle=90);st('A-69-135',group=D,type='corner',angle=135);st('A-69-L/R',group=D,type='end_cap')
st('A-6915|A-P-015',group=P,type='door_stop');st('A-P-016',group='shower_sealant',type='magnetic',angle=None)
C='shower_crossbar'
def rod(k,t,shape,**a): st(k,group=C,type=t,rod=shape,mount=None,**a)
rod('A-798','crossbar','round');rod('A-S 15x15','crossbar','square',rod_size='15x15');rod('A-S 19x19','crossbar','square',rod_size='19x19')
rod('A-B-ST-4200-1|AX-B-ST-4200-1','crossbar','rect',rod_size='30x10');rod('A-B-ST-4200-1L','connector_corner','rect',rod_size='30x10',angle=90)
rod('A-Z-SR-001S','kit','square',rod_size='15x15');rod('A-SR-001S SB','kit','square',rod_size='19x19');rod('A-SR-001S','kit','square',rod_size='15x15');rod('A-SR-95','kit','round')
rod('A-907|A-SC-1A-19|A-SC-1A-22|A-Z-5511|AX-921|AT-SC-1A-19','fix','round');rod('A-SC-8-19|A-SC-8-22|A-Z-5512','fix','round',angle=45);rod('A-SC-10-19|A-SC-10-22','fix','round',adjustable=True)
rod('A-914|A-SC-2B-19|A-SC-2B-22|A-Z-5514|A-914A|A-SC-2C-19|A-SC-2C-22|A-Z-5513|AX-914|AT-SC-2B-19|AX-914A|AT-SC-2C-19','fix_glass','round');rod('A-Z-5504','fix_glass','round',angle=90);rod('A-SC-11-19|A-SC-11-22','fix_glass','round',adjustable=True)
rod('A-901|A-SC-6-19|A-SC-6-22|A-Z-5501','connector_straight','round',angle=180);rod('A-902|A-SC-5-19','connector_t','round');rod('A-SC-4-19|A-SC-4-22','connector_corner','round',angle=90)
rod('A-915|A-SC-3A-19|A-SC-3A-22|A-Z-5515|AX-915|AT-SC-3A-19','connector_angle','round',adjustable=True)
rod('A-800FS-15|A-700FS','fix_glass','square',rod_size='15x15');rod('A-866-7S|A-800FS-19|A-914S|A-914AS','fix_glass','square',rod_size='19x19');rod('A-915SA','fix_glass','square',rod_size='19x19',adjustable=True)
rod('A-921S','fix','square',rod_size='19x19');rod('A-925S','fix','square',rod_size='19x19',angle=45);rod('A-915S','connector_angle','square',rod_size='19x19',adjustable=True);rod('A-921S+A-914S','connector_t','square',rod_size='19x19')
rod('A-B-ST-4209|A-B-ST-4203|A-B-ST-4201|A-B-ST-4213|A-B-ST-4207','fix_glass','rect',rod_size='30x10');rod('A-394-1-4','fix_glass','rect',rod_size='30x10');rod('A-B-ST-4202','fix_glass','rect',rod_size='30x10',angle=135)
rod('A-B-ST-4206','fix','rect',rod_size='30x10');rod('A-B-ST-4204|A-B-ST-4211','connector_corner','rect',rod_size='30x10',angle=90);rod('A-B-ST-4205|A-B-ST-4212','connector_corner','rect',rod_size='30x10',angle=135)
for r in S.values():
    if r['rod']=='round':
        A=next((x.get('A') for x in r['table'] if x.get('A')),None);r['rod_size']={'19':'19','22':'22'}.get((A or '')[:2]) or ('19' if r['sku'] in('A-902','A-SC-5-19') else '19 / 22' if r['sku']=='A-798' else None)
O='shower_open_system'
st('A-B-S-002-1|A-B-S-002-3',group=O,type='roller',mount=None);st('A-B-S-004-1|A-B-S-005-1',group=O,type='carriage',mount=None);st('A-B-S-002-2|A-B-S-005-3',group=O,type='rail_glass_fix',mount=None);st('A-B-LS-216|A-B-LS-217|A-SC-2A-19',group=O,type='stopper',mount=None)
st('A-B-LS-220|A-830-S5|A-830-S4',group=O,type='guide',mount=None);st('A-B-LS-233',group=O,type='guide_rod',mount=None)
st('A-B-S-2|A-OF-WS|A-B-S-2A|A-B-S-2/866A|A-B-S-2/866B',group='shower_kit',type='sliding_hardware_set',mount=None)
if 'A-OF-WS' in S: S['A-OF-WS']['notes'].append('В каталоге указан на той же карточке, что и A-B-S-2 Set')
S['A-B-S-2/866B']['notes'].append('Пометка каталога: «В настоящий момент редактируется»');S['A-B-S-2/866A']['notes'].append('Пометка каталога: «В настоящий момент редактируется»')
# уплотнители
SL={ # sku: (тип виджета, назначение, угол, зазор мм)
'A-PS-1':('hinge','притвор стекло-стекло',180,10),'A-PS-2':('hinge','притвор стекло-стекло',135,15),'A-PS-2C':('hinge','притвор стекло-стекло',135,15),'A-PS-3':('bottom','нижний, к полу',None,5),'A-PS-3C':('bottom','нижний, к полу',None,8),'A-PS-3G':('bottom','нижний, к полу',None,12),
'A-PS-6':('bottom','нижний, к полу',None,8),'A-PS-7':('bottom','нижний с отбойником воды',None,7),'A-PS-11':('hinge','универсальный трубчатый, к полу или стене',None,8),'A-PS-12':('hinge','притвор под 90°',90,6),'A-PS-13C':('slide','перекрытие стёкол',90,20),'A-PS-13G':('slide','перекрытие стёкол',90,25),'A-PS-13E':('slide','перекрытие стёкол',90,30),
'A-PS-15':('gasket','вкладыш стекла в профиль',None,None),'A-PS-16':('bottom','нижний трубчатый с отбойником воды',None,11),'A-PS-17':('edge','на кромку стекла',None,None),'A-PS-18C':('hinge','притвор стекло-стекло',180,18),'A-PS-23':('joint','стык неподвижных стёкол',180,22),'A-PS-25':('joint','гармошка между стёклами',None,35),'A-PS-30':('joint','стык стёкол под 90°',90,None),
'A-PS-8M':('magnetic','магнитный',180,None),'A-PS-8MC':('magnetic','магнитный',180,26),'A-PS-9M':('magnetic','магнитный',135,11),'A-PS-10M':('magnetic','магнитный',90,12),'A-PS-40M':('magnetic','магнитный',180,None),'A-PS-42M':('magnetic','магнитный, 90–180°',None,25),'A-PS-58M':('magnetic','магнитный на три стекла',90,31),
'A-PS-61(10мм)':('joint','стык стёкол, на плёнке',180,3),'A-PS-61(12мм)':('joint','стык стёкол, на плёнке',180,3),'A-PS-62M(8мм)':('magnetic','магнитный, на плёнке',180,26),'A-PS-44M-A(8мм)':('hinge','трубчатый, на плёнке',180,6)}
for r in S.values():
    if r['pdf_page']<148: continue
    t,u,a,g=SL[r['sku']];r.update(group='shower_sealant',type=t,name='Уплотнитель '+u+(f' {a}°' if a and '°' not in u else ''),angle=a,gap_mm=g,mount=None,material_type_id=None)
    ic=r['raw_icons'] or []
    L={'red':2200,'green':2500,'blue':3000};G={'blue':8,'orange':10}
    if r['sku']=='A-PS-13G': r['lengths_mm'],gl=[2200,2500],[8,10]
    elif r['sku']=='A-PS-13E': r['lengths_mm'],gl=[2200],[8]
    elif r['sku']=='A-PS-12': r['lengths_mm'],gl=[2200,2500],[8]
    elif ic and r['pdf_page']<151: r['lengths_mm']=sorted({L[x] for x in ic[0] if x in L});gl=sorted({G[x] for x in ic[1] if x in G})
    else: r['lengths_mm']=[2500];gl=[int(re.search(r'\((\d+)',r['sku'])[1])]
    r['glass_mm']=[gl[0],gl[-1]] if gl else None;r['glass_list_mm']=gl
    bl=any('black' in x for x in ic);r['seal_colors']=(['transparent','black'] if bl else ['transparent']) if r['pdf_page']<151 else None
    if r['sku'] in('A-PS-62M(8мм)','A-PS-44M-A(8мм)'): r['notes'].append('Длина 2,5 м взята из текста, цветной значок на странице показывает '+('2,2 м' if '62' in r['sku'] else '2,5 и 3 м'))
    r['furniture_type_ids']=[]
PUB=['sku','side','group','type','name','mount','angle','glass_mm','widget_glass','glass_list_mm','material','material_type_id','finishes','furniture_type_ids','max_door_weight_kg','rod','rod_size','adjustable','curved_glass','use','lengths_mm','sizes','gap_mm','seal_colors','hole_in_glass_mm','cutout_holes_mm','cutout_radii_mm','table','drawing_labels','cutout_labels','notes','text','section','pdf_page','catalog_page','is_new','price','images']
for r in S.values(): r['widget_glass']=[f'{x}mm' for x in r['glass_list_mm']] if r.get('glass_list_mm') else WG(r['glass_mm'])
if __name__=='__main__':
    import collections
    print([ (r['sku'],r['name']) for r in S.values() if not r['group']])
    print(collections.Counter((r['group'],r['type']) for r in S.values()))
    for r in S.values():
        if r['pdf_page']>147: print(r['sku'],r['raw_icons'],r['lengths_mm'],r['glass_list_mm'],r['seal_colors'])
    print([(r['sku'],r['cutout_holes_mm'],r['cutout_labels']) for r in S.values() if r['images']['cutout'] and not r['cutout_holes_mm'] and not r['cutout_radii_mm']])
    print({r['sku']:r['cutout_holes_mm'] for r in S.values() if r['cutout_holes_mm'] and r['cutout_holes_mm']!=[16.0]})
    dup=[k for k,v in collections.Counter(r['sku'] for r in R if 90<r['pdf_page']<152).items() if v>1];print('dup',dup)
