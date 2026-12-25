import json,os,re,io
from manual import ren,trim
from run import raster
from PIL import Image
S=340/72;K=595.3/500
import pickle
from PIL import ImageDraw
_c={}
def pg(p):
    if p not in _c:
        im=ren(p);d=ImageDraw.Draw(im)
        if p!=23:
            for w in pickle.load(open(f'pk/{p}.pkl','rb'))[0]:
                if 'Arial' in w[5] and (w[6]>10 or w[1]<305 and True): d.rectangle([(w[1]-1)*S,(w[2]-2)*S,(w[3]+1)*S,(w[4]+1)*S],fill='white')
        _c[p]=im
    return _c[p]
def crop(p,k,x0,y0,x1,y1,path):
    trim(pg(p).crop(tuple(int(v*K*S) for v in(x0-500*k,y0,x1-500*k,y1)))).save('out/'+path,quality=90)
P={ # страница 36 и 37: графика внутри вложенных объектов
 36:(1,[('A-825B-Z',55,137,548,616),('A-825B',162,250,548,618),('A-823L-R',265,358,548,616),('A-819',372,456,548,630),('A-OF-A-1',482,565,580,616),('A-SL-1106B',590,685,580,616)],720,965),
 37:(2,[('A-OF-A-5L-R',72,168,1062,1118),('A-OF-A-10',198,290,1050,1125),('A-OF-A-9',310,415,1050,1130),('A-OF-A-4B',432,528,1062,1112),('A-LHL-S01',565,685,1052,1142)],1235,1490)}
out={}
for p,(k,l,d0,d1) in P.items():
    for s,y0,y1,x0,x1 in l:
        c=f'{s}-p{p}';crop(p,k,x0,y0+(16 if s!='A-LHL-S01' else 2) if p==36 and s in('A-825B-Z',) else y0+(2),x1,y1,f'photo/{c}.jpg');crop(p,k,d0 if s!='A-SL-1106B' else 715,y0,d1,y1,f'drawing/{c}.png');out[c]=dict(photo=f'photo/{c}.jpg',drawing=f'drawing/{c}.png')
crop(23,0,388,72,460,160,'drawing/A-D-634A-p23.png');out['A-D-634A-p23']=dict(drawing='drawing/A-D-634A-p23.png')
# обрезка лишнего текста в двух чертежах
for c,fx in(('A-M-15-180-p133',.36),('A-HD-2850-p139',.5)):
    f=f'out/drawing/{c}.svg';s=open(f).read();im=Image.open(f'out/drawing/{c}.png').convert('RGB')
    if im.width<900: continue
    m=re.search(r'viewBox="([\d.\- ]+)" width="(\d+)" height="(\d+)"',s);x,y,w,h=map(float,m[1].split());a=int(im.width*fx)
    from PIL import ImageChops
    b=ImageChops.difference(im.crop((a,0,im.width,im.height)),Image.new('RGB',(im.width-a,im.height),'white')).getbbox();q=w/im.width
    nx,ny,nw,nh=x+(a+b[0])*q-2,y+b[1]*q-2,(b[2]-b[0])*q+4,(b[3]-b[1])*q+4
    s=s.replace(m[0],f'viewBox="{nx:.2f} {ny:.2f} {nw:.2f} {nh:.2f}" width="{int(nw*2)}" height="{int(nh*2)}"');open(f,'w').write(s);raster(s,f'out/drawing/{c}.png',4)
# карточки, где артикул нарисован кривыми или без отдельной карточки
KK=595.3/621
def cr(p,k,x0,y0,x1,y1,path): trim(pg2(p).crop(tuple(int(v*KK*S) for v in(x0-621*k,y0,x1-621*k,y1)))).save('out/'+path,quality=90)
_d={}
def pg2(p):
    if p not in _d: _d[p]=ren(p)
    return _d[p]
for p,k,c,ph,dr in [(128,1,'A-B-ST-4209',(705,96,815,215),(1030,82,1180,222)),
 (149,2,'A-PS-16',(1298,449,1378,538),(1420,440,1512,541)),(149,2,'A-PS-17',(1580,452,1680,536),(1735,448,1785,512)),(149,2,'A-PS-18C',(1300,582,1370,676),(1395,598,1530,662)),(149,2,'A-PS-23',(1586,582,1665,676),(1690,618,1835,666)),(149,2,'A-PS-25',(1282,718,1415,806),(1420,722,1550,802)),(149,2,'A-PS-30',(1590,717,1692,806),(1702,730,1805,802)),
 (16,0,'A-100-2',(116,226,196,272),(226,262,328,326)),(16,0,'A-100-4',(44,212,112,266),(355,258,465,324)),(16,0,'A-100-6',(74,278,126,332),(500,236,560,318))]:
    i=f'{c}-p{p}';cr(p,k,*ph,f'photo/{i}.jpg');cr(p,k,*dr,f'drawing/{i}.png');out[i]=dict(photo=f'photo/{i}.jpg',drawing=f'drawing/{i}.png')
# распашные комплекты: чертёж вместе с объёмным видом
def c3(p,x0,x1,i):
    q=595.3/615.5;trim(pg2(p).crop(tuple(int(v*q*S) for v in(x0,418,x1,832)))).save(f'out/drawing/{i}.png')
    if os.path.exists(f'out/drawing/{i}.svg'): os.remove(f'out/drawing/{i}.svg')
    out[i]=dict(drawing=f'drawing/{i}.png')
c3(162,45,545,'A-S012S-W2G-p162');c3(163,40,600,'A-S012S-G2G-p163')
json.dump(out,open('patch.json','w'))
