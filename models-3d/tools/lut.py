import numpy as np,json
from PIL import Image
g=lambda p:np.asarray(Image.open(p).convert('RGBA').resize((500,375)),dtype=np.uint8)
a=g('sa/A-301.png');m=a[...,3]>250;L=(a[...,:3]@np.array([.3,.59,.11]))/255;N=12;T={}
for f in 'chrome_matte black gold gold_matte gunmetal_grey bronze white'.split():
  b=g(f't/c-A-301-{f}.png');x=L[m];t=[]
  for c in range(3):
    y=b[...,c][m]/255.;A=np.maximum(0,1-np.abs(x[:,None]*(N-1)-np.arange(N)));D=np.diff(np.eye(N),2,axis=0)*8
    v=np.linalg.solve(A.T@A+D.T@D*len(x)/4000,A.T@y);t.append([round(float(q),3) for q in np.maximum.accumulate(np.clip(v,0,1))])
  T[f]=t
json.dump(T,open('lut.json','w'))
def ap(a,f):
  L=(a[...,:3]@np.array([.3,.59,.11]))/255;o=a.copy()
  for c in range(3):o[...,c]=np.interp(L,np.linspace(0,1,N),T[f][c])*255
  return o
S=Image.new('RGB',(7*280,4*210),(225,230,236));k=0
for i,F in(('A-301',list(T)),('A-B-S-002-1',['gold','black','bronze'])):
  for n,f in enumerate(F):
    try:r=Image.fromarray(g(f't/c-{i}-{f}.png')).resize((280,210))
    except Exception:continue
    t=Image.fromarray(ap(g(f'sa/{i}.png'),f)).resize((280,210));S.paste(r,(n*280,k),r);S.paste(t,(n*280,k+210),t)
  k+=420
S.save('z1.png')
