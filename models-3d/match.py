import json,sys,os,numpy as np,cv2,trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
from scipy.fft import rfft2,irfft2,next_fast_len
from multiprocessing import Pool
cv2.setNumThreads(1)
# вид: ось взгляда, правый и верхний векторы
V={'z+':([1,0,0],[0,1,0]),'z-':([-1,0,0],[0,1,0]),'x+':([0,0,-1],[0,1,0]),'x-':([0,0,1],[0,1,0]),'y+':([1,0,0],[0,0,-1]),'y-':([1,0,0],[0,0,1])}
ROT=[np.array([[c,-s],[s,c]]) for c,s in((1,0),(0,1),(-1,0),(0,-1))]
ROT+=[R@np.diag([-1,1]) for R in ROT]
def views(d):
  A=np.array([s[:3] for s in d['seg']]);B=np.array([s[3:6] for s in d['seg']]);K=[np.array(s[6:]).reshape(-1,3) for s in d['seg']]
  T=np.array(d['tri']).reshape(-1,3);m=trimesh.Trimesh(T,np.arange(len(T)).reshape(-1,3),process=False);R=RayMeshIntersector(m);out={}
  for v,(r,u) in V.items():
    r,u=np.array(r,float),np.array(u,float);w=np.cross(r,u);J=[]
    for j,n in enumerate(K):
      if len(n)<2 or n[0]@n[1]<.9 or (n[0]@w)*(n[1]@w)<-1e-6: J.append(j)
    P=[]
    for j in J:
      a,b=A[j],B[j];l=np.hypot((b-a)@r,(b-a)@u)
      if l<.05: continue
      k=max(1,int(np.ceil(l/1.5)));t=np.linspace(0,1,k+1)[:,None];q=a+(b-a)*t;P.append(np.stack([q[:-1],q[1:]],1))
    P=np.concatenate(P);c=P.mean(1);dd=P[:,1]-P[:,0];s2=np.stack([dd@r,dd@u],1);s2/=np.linalg.norm(s2,axis=1)[:,None]+1e-9
    nn=(-s2[:,1:2]*r+s2[:,0:1]*u);vis=np.zeros(len(c),bool)
    for sg in(1,-1): vis|=~R.intersects_any(c+w*.08+nn*sg*.06,np.tile(w,(len(c),1)))
    out[v]=(np.stack([P@r,P@u],2),vis)
  return out
def pts(P,M,s,step):
  Q=(P@M.T)*s*np.array([1,-1]);n=max(1,int(np.ceil(1.5*s/step)));t=(np.arange(n)+.5)/n
  return (Q[:,0,None]+(Q[:,1]-Q[:,0])[:,None]*t[None,:,None]).reshape(-1,2)
def raster(lines,vb,r,pad):
  W,H=int(vb[2]*r)+2*pad,int(vb[3]*r)+2*pad;im=np.zeros((H,W),np.uint8)
  for l in lines: cv2.polylines(im,[np.round(((np.array(l[2])-[vb[0],vb[1]])*r+pad)*16).astype(np.int32)],False,255,1,cv2.LINE_8,4)
  return im
def split(d):
  ws=sorted({l[0] for l in d['lines']});thin=[l for l in d['lines'] if l[0]<.24 or l[1]];thick=[l for l in d['lines'] if not(l[0]<.24 or l[1])]
  return (thick,thin) if sum(len(l[2]) for l in thick)>12 else (d['lines'],[])
def cutmatch(d,vb,thick,thin):
  # контур стекла: кромка, вырез, отверстия; свой масштаб
  out=[]
  for c in d['cuts']:
    L=[]
    if c['p']: L.append(np.array(c['p'],float))
    for x,y,r,*k in c['h']:
      a=np.linspace(0,2*np.pi,50);k=k[0]/2 if k else 0;L.append(np.stack([x+r*np.cos(a),y+r*np.sin(a)+np.where(a<np.pi,k,-k)],1))
    if not L: continue
    yy=np.concatenate(L)[:,1];
    if c['h'] and not c['p']: L.append(np.array([[c['e'],yy.min()-6],[c['e'],yy.max()+6]]))
    P=np.concatenate([np.stack([l[:-1],l[1:]],1) for l in L]);S=[]
    for a,b in P:
      n=max(1,int(np.hypot(*(b-a))/1.5));t=np.linspace(0,1,n+1)[:,None];q=a+(b-a)*t;S.append(np.stack([q[:-1],q[1:]],1))
    P=np.concatenate(S);r=2.;pad=6;im=raster(thick+thin,vb,r,pad);G=np.clip(1-cv2.distanceTransform(255-im,cv2.DIST_L2,5)/2,0,1).astype(np.float32);H,W=G.shape
    FH,FW=next_fast_len(H*2),next_fast_len(W*2);FG=rfft2(G,(FH,FW));best=None
    for s in np.geomspace(.35,2.6,130):
      for oi,M in enumerate(ROT):
        if oi in(6,7): continue
        p=pts(P,M,s*r,1.);mn=p.min(0);sz=p.max(0)-mn
        if sz[0]>W-2 or sz[1]>H-2: continue
        q=np.round(p-mn).astype(int);T=np.zeros((H,W),np.float32);T[q[:,1],q[:,0]]=1;N=T.sum()
        if N<20: continue
        C=irfft2(FG*np.conj(rfft2(T,(FH,FW))),(FH,FW))[:H-int(sz[1]),:W-int(sz[0])];k=np.unravel_index(C.argmax(),C.shape);sc=C[k]/N*min(1,sz.max()/60)**.3
        if best is None or sc>best[0]: best=(float(sc),s,oi,np.array([k[1],k[0]])-mn-pad)
    if best: out.append((P,*best,r))
  return out
def run(i):
  i,_,fs=i.partition('=')
  d=json.load(open(f'/tmp/w/ov/{i}.json'));vb=d['vb'];E=views(d);thick,thin=split(d);r=1.;pad=6
  im=raster(thick,vb,r,pad);D=cv2.distanceTransform(255-im,cv2.DIST_L2,5);G=np.clip(1-D/1.6,0,1);H,W=G.shape
  if thin:
    t=raster(thin,vb,r,pad);G=np.maximum(G,.35*np.clip(1-cv2.distanceTransform(255-t,cv2.DIST_L2,5)/1.6,0,1))
  FH,FW=next_fast_len(H*2),next_fast_len(W*2);FG=rfft2(G.astype(np.float32),(FH,FW));best={};SC=np.array([float(fs)]) if fs else np.geomspace(.5,4.5,72)
  for s in SC:
    for a,(P,vis) in E.items():
      Pv=P[vis]
      for oi,M in enumerate(ROT):
        p=pts(Pv,M,s*r,1.);mn=p.min(0);sz=p.max(0)-mn
        if sz[0]>W-2 or sz[1]>H-2: continue
        q=np.round(p-mn).astype(int);T=np.zeros((H,W),np.float32);T[q[:,1],q[:,0]]=1;N=T.sum()
        if N<25: continue
        C=irfft2(FG*np.conj(rfft2(T,(FH,FW))),(FH,FW))[:H-int(sz[1]),:W-int(sz[0])]
        k=np.unravel_index(C.argmax(),C.shape);sc=C[k]/N*min(1,sz.max()/50)**.5*min(1,sz.min()/12+.5)*(.97 if oi>3 else 1)
        if (s,a[0]) not in best or best[s,a[0]][0]<sc: best[s,a[0]]=(float(sc),a,oi,int(k[1]),int(k[0]))
  tot={}
  for n,s in enumerate(SC):
    v=[]
    for a in 'zxy':
      c=[best[SC[k],a][0] for k in(n-1,n,n+1) if 0<=k<len(SC) and (SC[k],a) in best]
      if c: v.append(max(c))
    v.sort(reverse=True);tot[s]=sum(x*w for x,w in zip(v,(1,.6,.2)))
  s0=max(tot,key=tot.get);res=[];R=3.
  im=raster(thick,vb,R,20);im2=raster(thin,vb,R,20) if thin else im*0;D=cv2.distanceTransform(255-(im|im2),cv2.DIST_L2,5)
  for a in 'zxy':
    c=[best[s,a]+(s,) for s in SC if (s,a) in best and abs(np.log(s/s0))<.05]
    if not c: continue
    _,v,oi,x,y,s1=max(c);M=ROT[oi];P,vis=E[v];Pv=P[vis];p0=pts(Pv,M,s1*r,1.);ctr=((p0.min(0)+p0.max(0))/2+[x,y]-p0.min(0)-pad)*R+20;bs={}
    for s in s0*np.linspace(.94,1.06,49):
      p=pts(Pv,M,s*R,3.);o=ctr-(p.min(0)+p.max(0))/2
      for st in(4,2,1):
        while 1:
          c=None
          for dx,dy in((0,0),(st,0),(-st,0),(0,st),(0,-st)):
            q=np.round(p+o+[dx,dy]).astype(int);ok=(q[:,0]>=0)&(q[:,1]>=0)&(q[:,0]<D.shape[1])&(q[:,1]<D.shape[0])
            g=np.where(ok,np.clip(1-D[np.clip(q[:,1],0,D.shape[0]-1),np.clip(q[:,0],0,D.shape[1]-1)]/4,0,1),0).mean()
            if c is None or g>c[0]+1e-6: c=(g,dx,dy)
          if not(c[1] or c[2]): break
          o=o+[c[1],c[2]]
      bs[s]=(float(c[0]),float(s),o)
    res.append((v,bs,oi))
  def tw(s): return sum(x*w for x,w in zip(sorted((b[s][0] for _,b,_ in res),reverse=True),(1,.7,.4)))
  if res:
    sb=max(res[0][1],key=tw);res=[(v,b[sb],oi) for v,b,oi in res]
  import cairosvg
  png=cairosvg.svg2png(url=d['file'],output_width=int(vb[2]*R),output_height=int(vb[3]*R),background_color='white')
  bg=cv2.imdecode(np.frombuffer(png,np.uint8),1);cv=np.full((*im.shape,3),255,np.uint8);h,w=min(bg.shape[0],cv.shape[0]-20),min(bg.shape[1],cv.shape[1]-20);cv[20:20+h,20:20+w]=255-(255-bg[:h,:w])//2
  for v,(g,s,o),oi in res:
    if g<.35: continue
    col={'z':(0,0,255),'x':(220,90,0),'y':(0,150,0)}[v[0]];P,vis=E[v]
    Q=(P@ROT[oi].T)*s*R*np.array([1,-1])+o
    for l,k in zip(Q,vis):
      if k: cv2.line(cv,*[tuple(int(q) for q in np.round(z*16)) for z in l],col,1,cv2.LINE_AA,4)
  ct=cutmatch(d,vb,thick,thin)
  for P,sc,s,oi,off,r0 in ct:
    for l in (P@ROT[oi].T)*s*R*np.array([1,-1])+off/r0*R+20: cv2.line(cv,*[tuple(int(q) for q in np.round(z*16)) for z in l],(200,0,200),1,cv2.LINE_AA,4)
  cv2.putText(cv,i+' '+' '.join(f'{v}{"m" if oi>3 else ""}:{b[0]:.2f}@{b[1]:.3f}' for v,b,oi in res)+''.join(f' стекло' if 0 else f' G:{c[1]:.2f}@{c[2]:.3f}' for c in ct),(6,16),0,.5,(0,0,0),1,cv2.LINE_AA)
  cv2.imwrite(f'/tmp/w/ov/{i}.png',cv);return i,[(v,round(b[0],2),round(b[1],3)) for v,b,_ in res]+[('G',round(c[1],2),round(float(c[2]),3)) for c in ct]
if __name__=='__main__':
  with Pool(4) as p:
    for r in p.imap_unordered(run,sys.argv[1:]): print(*r,flush=True)
