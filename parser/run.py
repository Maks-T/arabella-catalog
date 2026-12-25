from seg import *
import pypdfium2 as pdfium, os, resvg_py
from PIL import Image, ImageChops
OUT='out'
os.makedirs(OUT+'/photo',exist_ok=True);os.makedirs(OUT+'/drawing',exist_ok=True);os.makedirs(OUT+'/cutout',exist_ok=True)
def norm(s):
    s=re.sub(r'\s+',' ',s.translate(HOM)).strip()
    return s
def slug(s): return re.sub(r'[^A-Za-z0-9.]+','-',s.replace('/','-')).strip('-')
def rgb(f): 
    m=re.findall(r'([\d.]+)%',f or '');return tuple(float(x) for x in m) if len(m)==3 else None
def raster(svg,path,scale=2):
    b=resvg_py.svg_to_bytes(svg_string=svg,zoom=scale,background='white');im=Image.open(io.BytesIO(bytes(b))).convert('RGB');im.save(path);return im.size
def main(ps):
    pdf=pdfium.PdfDocument('b.pdf');res=[]
    for p in ps:
        P,items,C,T,fin,hl,seps=analyse(p);W=P.W
        imgs=[(e,b) for e,k,b in P.els if k=='image' and b[3]>48 and b[1]<826 and b[2]-b[0]>8]
        pg=pdf[p-1]
        if imgs:
            for o in list(pg.get_objects(max_depth=1)):
                if o.type!=3: pg.remove_obj(o)
            sc=340/72;full=pg.render(scale=sc).to_pil().convert('RGB')
        for it in items:
            B=it['band'];sb=it.pop('skub');it['skus_raw']=it['skus'];it['skus']=[norm(s) for s in it['skus']]
            sid=slug(it['skus'][0]);it['id']=f"{sid}-p{p}"
            Cs=[c for c in C if inside(c['box'],B)]
            icons=[c for c in Cs if c['box'][3]-c['box'][1]<14 and c['box'][2]-c['box'][0]<26 and any(-3<(c['box'][1]+c['box'][3])/2-s[1]<19 and -2<c['box'][0]-s[2]<48 for s in sb)] if p in(148,149,150,151) else []
            Cs=[c for c in Cs if c not in icons and not(p in(148,149,150,151) and c['box'][3]<92)]
            tabs=[c for c in Cs if c['table']];dr=[c for c in Cs if not c['table'] and not c['outline']];it['outlined_text']=[[round(x) for x in c['box']] for c in Cs if c['outline']]
            dr=[c for c in dr if not(90<p<147 and c['box'][2]<78 and c['box'][2]-c['box'][0]<32 and c['box'][3]-c['box'][1]<15) and not(c['box'][3]<72 and c['box'][3]-c['box'][1]<16) and not(5<c['box'][3]-c['box'][1]<9 and 15<c['box'][2]-c['box'][0]<22 and (c['box'][2]<50 or c['box'][0]>535))]
            dr=[c for c in dr if max(c['box'][2]-c['box'][0],c['box'][3]-c['box'][1])>6 and not(p==127 and c['box'][2]<131)]
            f=[w for w in fin if inside(w[1:5],B)]
            fs=set();
            for w in sorted(f,key=lambda w:w[2]):
                if w[0].strip(';,')=='And':
                    # AND pod SC / AL
                    up=[v for v in f if abs(ctr(v[1:5])[0]-ctr(w[1:5])[0])<6 and 0<w[2]-v[2]<11 and v[0] in('SC','AL','Al')]
                    if up: fs.discard(up[0][0]) if not any(v[0]==up[0][0] and v is not up[0] for v in f) else None; fs.add(up[0][0]+'(And)')
                    else: fs.add('And')
                else: fs.add(w[0].strip(';,'))
            it['finishes']=sorted(fs)
            used=lambda w: w in fin or any(inside(w[1:5],s) for s in sb) or any(h[0]-1<=w[2]<=h[1] and w[5].startswith('CenturyG') for h in hl) or 'VinerHand' in w[5] or (w[5].startswith('CenturyG') and w[2]<92)
            bw=[w for w in W if inside(w[1:5],B) and not used(w)]
            tw=[w for w in bw if any(inside(w[1:5],t['box'],1) for t in tabs)]
            num_=lambda s:re.fullmatch(r'[∅ФR=≥±*\d.,°xх×\-–…]+(отв\.?|мм)?',s)
            lab=[w for w in bw if w not in tw and (w[5].startswith('GOST') or not w[7] or any(inside(w[1:5],c['box']) for c in dr) or (num_(w[0]) and any(inside(w[1:5],c['box'],12) for c in dr) and not any(v is not w and abs(v[2]-w[2])<2 and (abs(v[1]-w[3])<4 or abs(w[1]-v[3])<4) and re.search('[А-Яа-я]{3}',v[0]) for v in bw)))]
            iscl=lambda w:any(inside(w[1:5],c['box']) for c in dr)
            def cont(w):
                if not w[5].startswith('Arial') or not w[7] or p>=153: return False
                L=[v for v in bw if v[7] and v[5].startswith('Arial') and abs(v[2]-w[2])<1.5];ok={id(w)};ch=True;out=False;grp=[w]
                while ch:
                    ch=False
                    for v in L:
                        if id(v) not in ok and any(-1<v[1]-g[3]<4.5 or -1<g[1]-v[3]<4.5 for g in grp): ok.add(id(v));grp.append(v);ch=True
                return any(not iscl(v) for v in grp) and any(re.search('[А-Яа-я]{3}',v[0]) for v in grp)
            lab=[w for w in lab if not cont(w)]
            desc=[w for w in bw if w not in tw and w not in lab and not (p in(148,149,150,151) and w[2]<92)]
            it['text']=[' '.join(w[0] for w in l) for l in lines(desc)]
            it['tables']=[table([w for w in tw if inside(w[1:5],t['box'],1)]) for t in tabs]
            it['dims']=[w[0] for w in lab]
            it['new']=any('VinerHand' in w[5] and inside(w[1:5],B) for w in W)
            it['heading']=' / '.join(h[2] for h in hl if h[0]<100) or None
            gh=[h[2] for h in hl if 85<h[0]<=B[1]+4]
            if gh: it['heading']=gh[-1]
            if icons:
                A=dict(lengths_mm=set(),glass_mm=set(),colors=set())
                for k,c in enumerate(sorted(icons,key=lambda c:c['box'][0])):
                    cols=[rgb(e.get('fill')) for e,_,_ in c['els'] ]
                    for q in cols:
                        if not q: continue
                        r,g,b=q
                        kind='red' if r>70 and g<40 else 'orange' if r>80 and 40<g<75 else 'green' if g>45 and r<40 and b<50 else 'blue' if b>40 and r<50 and b>r+8 else 'white' if min(q)>95 else 'black' if max(q)<20 else '?'
                        c.setdefault('k',[]).append(kind)
                it['icons']=[c.get('k',[]) for c in sorted(icons,key=lambda c:c['box'][0])]
            # чертежи
            keep=[c for c in dr if (c['box'][2]-c['box'][0])*(c['box'][3]-c['box'][1])>30]
            lb=[w[1:5] for w in lab];no=[w[1:5] for w in W if w not in lab and (inside(w[1:5],B))]
            def emit(cs,kind):
                box=uni([c['box'] for c in cs]);tx=[(e,b) for e,b in T if (any(inside(b,l,1.5) or inside(l,b,1) for l in lb)) and min(keep,key=lambda c:dist(b,c['box'])) in cs and any(dist(b,c['box'])<13 for c in cs)]
                full_=[(e,b) for c in cs for e,_,b in c['els']]
                ids={id(e) for e,_ in full_+tx};els=[(e,b) for e,k,b in P.els if id(e) in ids]
                bb=uni([box]+[b for _,b in tx]);s=P.svg([e for e,_ in els],bb)
                fn=f"{kind}/{it['id']}";open(f'{OUT}/{fn}.svg','w').write(s);raster(s,f'{OUT}/{fn}.png')
                it[kind]=fn;it[kind+'_dims']=[w[0] for w in lab if min(keep,key=lambda c:dist(w[1:5],c['box'])) in cs and any(dist(w[1:5],c['box'])<13 for c in cs)];it[kind+'_box']=[round(x,1) for x in bb]
            if keep:
                emit(keep,'drawing')
                cu=[c for c in keep if any(k=='shade' and min(b[2]-b[0],b[3]-b[1])>24 for _,k,b in c['els'])] or (keep[:0] if p!=96 else [min(keep,key=lambda c:c['box'][0])])
                if cu and (90<p<134 or p==137 or 140<p<145): emit(cu,'cutout')
            ig=[b for e,b in imgs if inside(b,B)]
            if ig:
                gr=[uni([ig[i] for i in c]) for c in cluster(ig,0)]
                gr.sort(key=lambda b:b[0] if p<152 else -(b[2]-b[0])*(b[3]-b[1]))
                it['photos']=[]
                for n,b in enumerate(gr):
                    im=full.crop([int(b[0]*sc),int(b[1]*sc),int(b[2]*sc)+1,int(b[3]*sc)+1]);fn=f"photo/{it['id']}{'' if n==0 else '-'+str(n+1)}.jpg";im.save(f'{OUT}/{fn}',quality=92,dpi=(340,340));it['photos'].append(dict(file=fn,box=[round(x,1) for x in b],label=lbl(b,W) if p>=153 and n else None))
            res.append(it)
        P=None
    json.dump(res,open(f'{OUT}/part-{ps[0]}.json','w'),ensure_ascii=False)
    print(ps[0],len(res),flush=True)
def lbl(b,W):
    c=[w for w in W if w[7] and w[6]<8.5 and -6<w[2]-b[3]<26 and w[1]-3<ctr(b)[0]<w[3]+3 and re.search('[A-Z]',w[0])]
    return norm(min(c,key=lambda w:abs(w[2]-b[3]))[0]) if c else None
def dist(b,B):
    x,y=ctr(b);return max(B[0]-x,0,x-B[2])+max(B[1]-y,0,y-B[3])
def table(ws):
    L=[cells(l) for l in lines(ws)]
    L=[l for l in L if l]
    if not L: return []
    k=max(range(min(2,len(L))),key=lambda i:len(L[i]));H=L[k];out=[]
    for l in L:
        if len(l)>len(H): out.append([c[0] for c in l]);continue
        r=['']*len(H);
        for t,x0,x1 in l:
            j=min(range(len(H)),key=lambda j:0 if H[j][1]-1<=(x0+x1)/2<=H[j][2]+1 else min(abs(H[j][1]-x0),abs((H[j][1]+H[j][2]-x0-x1)/2)))
            r[j]=(r[j]+' '+t).strip()
        out.append(r)
    return out
def cells(l):
    r=[]
    for w in l:
        if r and w[1]-r[-1][2]<3.2: r[-1][0]+=' '+w[0];r[-1][2]=w[3]
        else: r.append([w[0],w[1],w[3]])
    return r
def tabrow(l):
    r=[];
    for w in l:
        if r and w[1]-r[-1][1]<3.2: r[-1][0].append(w[0]);r[-1][1]=w[3]
        else: r.append([[w[0]],w[3]])
    return [x[0] for x in r]
if __name__=='__main__': main([int(x) for x in sys.argv[1:]])
