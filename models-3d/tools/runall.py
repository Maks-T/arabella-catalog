import json,subprocess,os,sys
import cv2
M=json.load(open('/tmp/w/ac/public/m3d/models.json'))
twin=lambda i:i.replace('-R-right','-L-left')  # правая петля: зеркальный кадр левой
TW=json.load(open('/tmp/w/twins.json'))
ids=sorted([i for i in M if twin(i)==i and i not in TW],key=lambda i:(not i.startswith('A-30'),0))
L={q['id']:q for q in json.load(open('/mnt/project-files/catalog/shower-components.json'))['items']}
wall=lambda i:L[i].get('mount')=='glass-wall' or 'к стене' in (L[i].get('name') or '')
D=dict(alpha='sa',shower='ss',room='sr',photo='sp')
for a in range(0,len(ids),24):
  for mode in sys.argv[1].split(','):
    todo=[i for i in ids[a:a+24] if not os.path.exists(f'/tmp/w/{D[mode]}/{i}.png') and (mode!='shower' or M[i].get('pane') or wall(i))]
    if not todo: continue
    subprocess.run(['python3','jobs.py',f'jr.json',mode,*todo],check=True)
    subprocess.run(['blv/bin/python','ac/models-3d/'+('photo.py' if mode=='photo' else 'studio.py'),'jr.json'],env={**os.environ,'SAMPLES':'16' if mode=='alpha' else '8','NOISE':'.08' if mode=='alpha' else '.12'},stdout=open('run.log','a'),stderr=subprocess.STDOUT)
import shutil
for mode in sys.argv[1].split(','):
  for i,t in TW.items():
    f=f'/tmp/w/{D[mode]}/{t}.png'
    if os.path.exists(f): shutil.copy(f,f'/tmp/w/{D[mode]}/{i}.png')
  for i in M:
    f=f'/tmp/w/{D[mode]}/{i}.png';t=f'/tmp/w/{D[mode]}/{twin(i)}.png'
    if t!=f and os.path.exists(t): cv2.imwrite(f,cv2.imread(t,cv2.IMREAD_UNCHANGED)[:,::-1])
