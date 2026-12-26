import json,sys,os
L={q['id']:q for q in json.load(open('/mnt/project-files/catalog/shower-components.json'))['items']}
m=json.load(open('/tmp/w/ac/public/m3d/models.json'));out=sys.argv[1];modes=sys.argv[2].split(',');J=[]
ov=json.load(open('/tmp/w/studio-views.json'))
for a in sys.argv[3:]:
  i,_,f=a.partition(':');v=(ov.get(i) or [None])[0]
  J.append({'src':f'/tmp/w/out3/view/{m[i]["file"]}.glb','spec':m[i],'view':v,'finish':f or (lambda t:'chrome' if not t or 'chrome' in t else t[0])(L[i].get('furniture_type_ids') or []),'wall':L[i].get('mount')=='glass-wall' or 'к стене' in (L[i].get('name') or ''),**{x:f'/tmp/w/{dict(alpha="sa",room="sr",shower="ss",photo="sp")[x]}/{i}{"-"+f if f else ""}.png' for x in modes}})
json.dump(J,open(out,'w'))
