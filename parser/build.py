import pickle,re,sys,json,copy,io,base64
from lxml import etree
S='{http://www.w3.org/2000/svg}';XL='{http://www.w3.org/1999/xlink}href'
num=re.compile(r'-?\d+\.?\d*(?:e-?\d+)?')
HOM=str.maketrans('АВЕКМНОРСТХ','ABEKMHOPCTX')
FIN={'AL','CP','Br','BM','BG','RG','GG','PSS','SC','SC(And)','SNP','SSS','Ti','PVD','Ti/PVD','WM','And','Al','RAL','SB','GB','AC','AB','PB','Al(And)','AL(And)','BN','SN','198','112','416','426','30','CP/BM','Ti/BM','MW','GM','WHITE','BL'}
def pb(d,m=None):
    n=[float(x) for x in num.findall(d)]
    if len(n)<2: return None
    xs,ys=n[0::2],n[1::2];k=min(len(xs),len(ys))
    P=list(zip(xs[:k],ys[:k]))
    if m: a,b,c,dd,e,f=m; P=[(a*x+c*y+e,b*x+dd*y+f) for x,y in P]
    X=[p[0] for p in P];Y=[p[1] for p in P]
    return [min(X),min(Y),max(X),max(Y)]
def mat(e):
    t=e.get('transform')
    return [float(x) for x in num.findall(t[t.index('('):])] if t and 'matrix' in t else None
def uni(bs):
    bs=[b for b in bs if b]
    return [min(b[0] for b in bs),min(b[1] for b in bs),max(b[2] for b in bs),max(b[3] for b in bs)] if bs else None
def inter(a,b): 
    r=[max(a[0],b[0]),max(a[1],b[1]),min(a[2],b[2]),min(a[3],b[3])]
    return r if r[0]<=r[2] and r[1]<=r[3] else None
class Page:
    def __init__(s,p):
        s.p=p;s.root=etree.parse(f'svg/{p}.svg').getroot()
        s.defs={}
        for d in s.root.iter(S+'defs'):
            for e in d.iter():
                if isinstance(e.tag,str) and e.get('id'): s.defs[e.get('id')]=e
        W,s.sh,s.im=pickle.load(open(f'pk/{p}.pkl','rb'))
        rot=sorted([list(w) for w in W if not w[7]],key=lambda w:(round(w[1]),-w[2]));W=[list(w) for w in W if w[7]]
        out=[]
        for w in rot:
            if out and abs(out[-1][1]-w[1])<.8 and (-1<out[-1][2]-w[4]<w[6]*.75+.6 or (w[0][0] in ',.' or out[-1][0][-1] in ',.') and -2<out[-1][2]-w[4]<6): out[-1][0]+=w[0];out[-1][2]=w[2]
            else: out.append(w)
        s.W=[w for w in W+out if w[2]>47 and w[4]<826]
        s.els=[]
        for e in s.root:
            if e.tag==S+'defs' or not isinstance(e.tag,str): continue
            k,b=s.kind(e)
            if b and b[3]>0: s.els.append((e,k,b))
    def kind(s,e,clip=None):
        if e.tag==S+'path': return 'path',pb(e.get('d') or '',mat(e))
        if e.tag==S+'use':
            r=s.defs.get((e.get(XL) or '')[1:]);m=mat(e)
            if r is not None and r.tag==S+'image':
                w,h=float(r.get('width')),float(r.get('height'));return 'image',pb(f'0 0 {w} 0 {w} {h} 0 {h}',m)
            if r is not None and (e.get(XL)[1:]).startswith('glyph'):
                x,y=float(e.get('x',0)),float(e.get('y',0));g=pb(''.join(q.get('d') or '' for q in r.iter(S+'path')))
                return 'text',([g[0]+x,g[1]+y,g[2]+x,g[3]+y] if g else [x,y,x,y])
            return 'path',None
        if e.tag==S+'image': 
            w,h=float(e.get('width')),float(e.get('height'));return 'image',pb(f'0 0 {w} 0 {w} {h} 0 {h}',mat(e))
        if e.tag==S+'g':
            r=[s.kind(c) for c in e if isinstance(c.tag,str)]
            ks={k for k,b in r};b=uni([b for _,b in r])
            m=re.search(r'#([^)]+)',e.get('clip-path') or e.get('mask') or '')
            if m and e.get('clip-path') and m.group(1) in s.defs and b:
                c=pb(''.join(q.get('d') or '' for q in s.defs[m.group(1)].iter(S+'path')))
                if c: b=inter(b,c) or c
            k='image' if 'image' in ks else 'text' if ks=={'text'} else 'shade' if 'linear-pattern' in etree.tostring(e).decode() or 'radial-pattern' in etree.tostring(e).decode() else 'path'
            return k,b
        return 'path',None
    def svg(s,els,box,pad=3):
        x0,y0,x1,y1=box[0]-pad,box[1]-pad,box[2]+pad,box[3]+pad
        r=etree.Element(S+'svg',nsmap={None:S[1:-1],'xlink':XL[1:-5]})
        r.set('viewBox',f'{x0:.2f} {y0:.2f} {x1-x0:.2f} {y1-y0:.2f}');r.set('width',f'{(x1-x0)*2:.0f}');r.set('height',f'{(y1-y0)*2:.0f}')
        d=etree.SubElement(r,S+'defs')
        need=[];seen=set()
        for e in els: 
            r.append(copy.deepcopy(e))
        def refs(e): return set(re.findall(r'(?:url\(#|href="#)([^)"]+)',etree.tostring(e).decode()))
        todo=set().union(*[refs(e) for e in els]) if els else set()
        while todo:
            i=todo.pop()
            if i in seen or i not in s.defs: continue
            seen.add(i);c=copy.deepcopy(s.defs[i]);d.append(c);todo|=refs(c)
        t=etree.tostring(r).decode()
        return re.sub(r'(\d+\.\d{3})\d+',r'\1',t)
