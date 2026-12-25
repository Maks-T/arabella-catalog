import json,re,subprocess,os
import pdfplumber
from PIL import Image,ImageChops,ImageDraw
K=1.818
Q={81:(0,1),}
def T(k,row): return lambda X,Y:((X-332.7*k-2.6)*K,(Y-2.6-row*468.7)*K)
POS={174:(0,0),175:(1,0),177:(2,0),178:(3,0),179:(4,0),180:(5,0),181:(0,1),184:(1,1),81:(2,1),82:(3,1),83:(4,1)}
F6=['PSS','SSS','SNP']
IT=[]
def add(p,sku,y0,y1,ph=None,dr=None,tx=None,**k): IT.append(dict(p=p,sku=sku,y0=y0,y1=y1,ph=ph,dr=dr,tx=tx,**k))
D=dict(ph=(41,122),dr=(188,325),tx=(120,212))
for p,rows in {81:[('A-600',513,556),('A-201',562,607),('A-SP',610,650),('A-134',656,693)],82:[('A-600-M',513,556),('A-SPM',610,650),('A-600-M SB',722,770)],83:[('A-700',513,556),('A-509',656,693),('A-700-M',722,772)]}.items():
    for s,a,b in rows: add(p,s,a,b,**D)
D=dict(ph=(33,100),dy=14,dr=(101,325),tx=(98,225))
for s,a,b in [('4550.0',45,124),('4555.0',131,207),('4501.0',216,291),('4509.0',298,374),('4206.0',382,445)]: add(179,s,a,b,**D)
for s,a,b in [('4202.0',58,120),('4205.0',143,220),('4208.90.0',238,325)]: add(180,s,a,b,**(dict(D,ph=(33,106),dr=(107,325)) if s[:4]=='4208' else D))
D2=dict(ph=(33,95),dy=0,dr=(112,325),tx=(98,215));add(181,'PZ 20.206.0500',521,588,**D2)
add(184,'20.146.05.00',806,905,**dict(D,ph=(28,102),dr=(104,325)))
add(177,'A-V-5045',42,192,ph=(8,112),dr=(112,325),tx=(112,215));add(178,'A-V-8050',42,205,ph=(8,122),dr=(122,325),tx=(118,215))

BX={174:[('A-BX-3100.Set-1',0),('A-BX-3100.Set-2',213)],175:[('A-BX-3100.Set-3',0),('A-BX-3100.Set-4',213)]}
# Рамки чертежей наборов Set-1…Set-4 на странице, в точках при 90 dpi, и место подписи над ними
DR={'1':(444,279,722,532),'2':(455,758,722,1024),'3':(418,267,738,520),'4':(410,762,738,1018)}
CAP={'1':(422,271),'2':(405,748),'3':(422,271),'4':(422,741)}
# Рисунки деталей набора в левой колонке, в точках при 200 dpi; DX и SX нарисованы парой
SK={'A-BX-3100-C40/C43':(174,(155,268,240,334)),'A-BX-3100-C90 DX':(174,(150,394,268,466)),'A-BX-3100-C90 SX':(174,(150,394,268,466)),'A-BX-3100-C81 DX':(175,(150,480,258,546)),'A-BX-3100-C81 SX':(175,(150,480,258,546)),'A-BX-3100-C10':(174,(122,512,240,578)),'A-BX-3100-C20':(174,(180,618,240,674)),'A-BX-3106':(174,(150,713,268,782)),'A-BX-3150':(174,(180,817,245,882))}
USE={'A-BX-3100-C20':'1','A-BX-3100-C81 DX':'34','A-BX-3100-C81 SX':'34'}
def ren(p):
    f=f'pg/x{p}.png'
    if not os.path.exists(f): subprocess.run(['pdftoppm','-r','340','-f',str(p),'-l',str(p),'-singlefile','-png','b.pdf',f[:-4]],check=True)
    return Image.open(f).convert('RGB')
def trim(im,pad=8):
    b=ImageChops.difference(im,Image.new('RGB',im.size,'white')).convert('L').point(lambda v:255 if v>12 else 0).getbbox()
    return im.crop((max(0,b[0]-pad),max(0,b[1]-pad),min(im.width,b[2]+pad),min(im.height,b[3]+pad))) if b else im
def slug(s): return re.sub(r'[^A-Za-z0-9.]+','-',s).strip('-')
def manual():
    import pickle;out=[];S=340/72
    for i in IT:
        p=i['p'];k,row=POS[p];y0=(i['y0']-2.6-row*468.7)*K;y1=(i['y1']-2.6-row*468.7)*K
        im=ren(p);W=pickle.load(open(f'pk/{p}.pkl','rb'))[0]
        X=lambda t:((t[0]-2.6)*K,(t[1]-2.6)*K)
        tx=X(i['tx']);tw=[w for w in W if tx[0]<=w[1]<=tx[1] and y0-6<=w[2]<=y1 and w[5].startswith('Arial')]
        L={}
        for w in tw: L.setdefault(round(w[2]),[]).append(w)
        L=[sorted(L[y],key=lambda w:w[1]) for y in sorted(L)]
        txt=[' '.join(w[0] for w in l) for l in L];keep=[(l,t) for l,t in zip(L,txt) if re.search('[А-Яа-я]{2}',t) and not re.match(r'(Рельса|Прокладка|Стекло)',t)]
        im=im.copy();d=ImageDraw.Draw(im)
        for l,t in keep:
            for w in l: d.rectangle([(w[1]-1)*S,(w[2]-1)*S,(w[3]+1)*S,(w[4]+1)*S],fill='white')
        # значки покрытия и типа
        cid=slug(i['sku'])+f'-p{p}'
        def crop(t,path,y0=y0):
            a=X(t);c=trim(im.crop((int(a[0]*S),int(y0*S),int(a[1]*S),int(y1*S))));os.makedirs('out/'+path.split('/')[0],exist_ok=True);c.save('out/'+path,quality=90)
        crop(i['ph'],f'photo/{cid}.jpg',y0+i.get('dy',0)*K);nodr=i['sku'] in('A-201','A-SP','A-SPM')
        if not nodr: crop(i['dr'],f'drawing/{cid}.png')
        elif os.path.exists(f'out/drawing/{cid}.png'): os.remove(f'out/drawing/{cid}.png')
        out.append(dict(sku=i['sku'],card=cid,pdf_page=p,text=[t for _,t in keep],images=dict(photo=f'photo/{cid}.jpg',extra=[],drawing=None if nodr else f'drawing/{cid}.png',cutout=None)))
    for p,l in BX.items():
        im=ren(p)
        for s,dy in l:
            cid=slug(s)+f'-p{p}'
            def c(x0,y0,x1,y1,path): trim(im.crop(tuple(int(v*K*S) for v in(x0-2.6,y0+dy-2.6,x1-2.6,y1+dy-2.6)))).save('out/'+path,quality=90)
            c(78,43,182,172,f'photo/{cid}.jpg');c(184,43,325,128,f'photo/{cid}-2.jpg');c(14,146,105,217,f'cutout/{cid}.png')
            q=340/90;x0,y0,x1,y1=DR[s[-1]];dr=im.copy();a,b=CAP[s[-1]]
            ImageDraw.Draw(dr).rectangle([a*q,(b-9)*q,(a+130)*q,(b+7)*q],fill='white') # подпись «Комплектующие» над чертежом
            trim(dr.crop(tuple(int(v*q) for v in(x0,y0,x1,y1)))).save(f'out/drawing/{cid}.png')
            sk=[]
            for n,(l2,(sp,bx)) in enumerate((l2,b) for l2,b in SK.items() if s[-1] in USE.get(l2,'1234')):
                f2=f'photo/{cid}-s{n+1}.jpg';z=340/200;trim(ren(sp).crop(tuple(int(v*z) for v in bx)),14).save('out/'+f2,quality=92);sk.append(dict(file=f2,label=l2))
            out.append(dict(sku=s,card=cid,pdf_page=p,text=[],images=dict(photo=f'photo/{cid}.jpg',extra=[dict(file=f'photo/{cid}-2.jpg',label='Комплектующие')]+sk,drawing=f'drawing/{cid}.png',cutout=None,profiles=f'cutout/{cid}.png')))
    return out
if __name__=='__main__':
    M=manual()
    json.dump(M,open('manual.json','w'),ensure_ascii=False,indent=1)
    for m in M: print(m['sku'],m['text'][:6])
