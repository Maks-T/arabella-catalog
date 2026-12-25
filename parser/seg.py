from build import *
def near(a,b,g): return a[0]-g<=b[2] and b[0]-g<=a[2] and a[1]-g<=b[3] and b[1]-g<=a[3]
def cluster(bs,g):
    n=len(bs);par=list(range(n))
    def f(i):
        while par[i]!=i: par[i]=par[par[i]];i=par[i]
        return i
    o=sorted(range(n),key=lambda i:bs[i][0]);act=[]
    for i in o:
        act=[j for j in act if bs[j][2]+g>=bs[i][0]]
        for j in act:
            if near(bs[i],bs[j],g): par[f(i)]=f(j)
        act.append(i)
    c={}
    for i in range(n): c.setdefault(f(i),[]).append(i)
    return list(c.values())
ctr=lambda b:((b[0]+b[2])/2,(b[1]+b[3])/2)
def inside(b,B,g=0): x,y=ctr(b);return B[0]-g<=x<=B[2]+g and B[1]-g<=y<=B[3]+g
SKU_OVR={127:[('A-B-ST-4203',24,56),('A-B-ST-4204',24,240),('A-B-ST-4205',24,472),('A-B-ST-4206',24,648)]}
def lines(ws,tol=2.5):
    L=[]
    for w in sorted(ws,key=lambda w:(w[2],w[1])):
        for l in L:
            if abs(l[0][2]-w[2])<tol: l.append(w);break
        else: L.append([w])
    return [sorted(l,key=lambda w:w[1]) for l in L]
def analyse(p):
    P=Page(p)
    P.im2=[b for e,k,b in P.els if k=='image']
    if p==133: P.W=[w for w in P.W if w[6]<20]
    W=P.W
    seps=sorted({round(s[2],1) for s in P.sh if s[3]-s[1]>400 and abs(s[4]-s[2])<2 and 70<s[2]<825 and s[1]>20})
    if p==166: seps=[]
    heads=[w for w in W if w[5].startswith('CenturyGothic-B')]
    hl=[(l[0][2],l[0][4],' '.join(w[0] for w in l)) for l in lines(heads,4)]
    isk=lambda w:w[5]=='Arial-BoldMT' and w[6]>=12.9 and w[1]<520 and (w[1]<62 or p in(148,149,150) or (p==65 or p>=153 and p<176 and w[6]>20)) or (p in(148,149,150,151) and w[6]>=15 and w[5]=='Arial-BoldMT') 
    sl=[]
    for l in lines([w for w in W if w[5]=='Arial-BoldMT' and w[6]>=12.9]):
        cur=None
        for w in l:
            if cur and w[1]-cur[3]<9 and not re.match(r'^A[TXR]?-|^Set',w[0]): cur[0]+=' '+w[0];cur[3]=w[3]
            elif isk(w) or (cur and re.match(r'^A[TXR]?-',w[0]) and w[1]<230): 
                cur=[w[0],w[1],w[2],w[3],w[4],w];sl.append(cur)
            else: cur=None
    if p in SKU_OVR: sl=[[a,x,y,x+90,y+16,None] for a,x,y in SKU_OVR[p]]
    # polosy
    cuts=[47]+seps+[h[0]-2 for h in hl if h[0]>85]+[826]
    if len(seps)==0:
        prev=None
        for q in sorted(sl,key=lambda q:q[2]):
            if prev and q[2]-prev>40 : cuts.append(q[2]-6)
            prev=q[2]
    sy=sorted(sl,key=lambda q:q[2])
    for a,b_ in zip(sy,sy[1:]):
        if b_[2]-a[2]>60 and not any(a[2]<c<b_[2]+8 for c in cuts): cuts.append(b_[2]-6)
    cuts=sorted(set(cuts))
    items=[]
    for y0,y1 in zip(cuts,cuts[1:]):
        g=[q for q in sl if y0-4<=(q[2]+q[4])/2<y1-2]
        if not g: 
            continue
        cols=[]
        for q in sorted(g,key=lambda q:q[1]):
            for c in cols:
                if abs(c[0][1]-q[1])<60: c.append(q);break
            else: cols.append([q])
        for i,c in enumerate(cols):
            x0=0 if i==0 else c[0][1]-6; x1=596 if i==len(cols)-1 else cols[i+1][0][1]-6
            items.append(dict(page=p,skus=[q[0] for q in sorted(c,key=lambda q:q[2])],band=[x0,y0,x1,y1],skub=[q[1:5] for q in c]))
    # grafika
    skub=[q[1:5] for q in sl]
    fin=[w for w in W if w[1]<125 and w[6]<=9.5 and w[0].strip(';,') in FIN and not(w[1]>125)]
    G=[]
    T=[]
    for e,k,b in P.els:
        if b[3]<48 and b[1]<48 or b[1]>826: continue
        w_,h_=b[2]-b[0],b[3]-b[1]
        if k=='image': continue
        if k=='text': T.append((e,b));continue
        if k=='path' and w_>400 and h_<14 : continue
        if w_<9 and h_<9 and any(abs(b[3]-s_)<8 or abs(b[1]-s_)<8 for s_ in seps) and b[0]<70: continue
        if any(inside(f[1:5],b,1) for f in fin) and w_<34 and h_<34: continue
        if any(inside(b,s_,0) for s_ in skub) and h_<18: continue
        if p in SKU_OVR and b[0]<125 and any(0<=b[1]-s_[1]+6<26 for s_ in skub): continue
        if any(abs(h[0]-b[1])<16 and h_<16 for h in hl) and (b[0]<20 or b[2]>570 or w_>100): continue
        if k=='path' and e.tag==S+'path' and (e.get('d') or '').count('M')>=20 and not e.get('stroke') and w_>90 and b[0]<230 and p<152: continue
        if '100%, 100%, 100%' in (e.get('fill') or '') and e.get('stroke') is None: 
            pass
        G.append((e,k,b))
    cl=[[G[i] for i in c] for c in cluster([g[2] for g in G],2.5)] if G else []
    C=[]
    for c in cl:
        B=uni([g[2] for g in c]);ax=sum(1 for g in c if g[1]=='path' and (g[2][2]-g[2][0]<.9 or g[2][3]-g[2][1]<.9))
        ar=[w for w in W if w[7] and inside(w[1:5],B) and w[5].startswith(('Arial','Helvet')) and w[6]>=6]
        go=[w for w in W if inside(w[1:5],B) and w[5].startswith('GOST')]
        grid=p>=153 and sum(1 for i in P.im2 if inside(i,B))>=3
        tab=len(ar)>=4 and len(go)<=.3*len(ar) and ax/len(c)>.7 and not any(g[1]=='shade' for g in c)
        # текст, переведённый в кривые: много мелких залитых контуров
        outl=len(c)>=8 and all(g[1]=='path' and g[2][3]-g[2][1]<10.5 and (g[0].get('fill') or 'none')!='none' for g in c)
        C.append(dict(els=c,box=B,table=tab and not grid,outline=outl or grid))
    return P,items,C,T,fin,hl,seps
