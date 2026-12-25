# Студийная картинка детали из её 3D-модели, рендер Blender Cycles на процессоре.
# pip install bpy, затем: python studio.py <GLB без сжатия> '<ракурс photo из models.json>' chrome out.png 1000 128
# Готовый PNG сохранить в WebP: site/m3d/pic/<артикул>.webp, в models.json добавить "pic": true.
import bpy,sys,json,math,time
from mathutils import Vector
src,view,mat,out,W,S=sys.argv[1],json.loads(sys.argv[2]),sys.argv[3],sys.argv[4],int(sys.argv[5]),int(sys.argv[6])
FIN={'chrome':((.80,.81,.82),.10),'chrome_matte':((.52,.54,.56),.38),'black':((.018,.019,.021),.42)}
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=src)
obs=[o for o in sc.objects if o.type=='MESH']
def bsdf(name,col,metal,rough,**k):
  m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
  b.inputs['Base Color'].default_value=(*col,1);b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough
  for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
  # мелкая фаска на кромках ловит свет
  if metal or name in('rubber','plastic'):
    t=m.node_tree;n=t.nodes.new('ShaderNodeBevel');n.samples=6;n.inputs['Radius'].default_value=.0004;t.links.new(n.outputs[0],b.inputs['Normal'])
  return m
c,r=FIN[mat]
M={'metal':bsdf('metal',c,1,r),'metal_face':bsdf('face',tuple(x*.92 for x in c),1,r+.04),'rubber':bsdf('rubber',(.012,.012,.013),0,.6),'plastic':bsdf('plastic',(.012,.012,.013),0,.35),
 'pvc':bsdf('pvc',(.86,.92,.97),0,.12,Transmission_Weight=.9,IOR=1.45),'pvc_grey':bsdf('grey',(.35,.37,.39),0,.5),'magnet':bsdf('magnet',(.03,.03,.033),0,.5)}
lo=Vector((1e9,)*3);hi=-lo
for o in obs:
  for s in o.material_slots: s.material=M.get(s.material.name.split('.')[0],M['metal'])
  for v in o.bound_box:
    p=o.matrix_world@Vector(v);lo=Vector(map(min,lo,p));hi=Vector(map(max,hi,p))
ctr=(lo+hi)/2;R=(hi-lo).length/2
# нормируем размер сцены: свет и камера одинаковы для любой детали
root=bpy.data.objects.new('root',None);sc.collection.objects.link(root)
for o in sc.objects:
  if o.parent is None and o is not root: o.parent=root
k=1/R;root.scale=(k,)*3;root.location=-ctr*k
floor=(lo.z-ctr.z)*k
# Фон: плавный переход пол-стена
n=40;vs=[];fs=[]
prof=[(-30,0),(6,0)]+[(6+5*math.sin(a*math.pi/2/n),5-5*math.cos(a*math.pi/2/n)) for a in range(1,n+1)]+[(11,30)]
d=Vector((view[0],-view[2],0)).normalized();side=Vector((-d.y,d.x,0))
for u,z in prof:
  for w in(-40,40): vs.append(-d*u+side*w+Vector((0,0,floor+z)))
fs=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(prof)-1)]
me=bpy.data.meshes.new('bg');me.from_pydata(vs,[],fs);[setattr(p,'use_smooth',True) for p in me.polygons]
bg=bpy.data.objects.new('bg',me);sc.collection.objects.link(bg);me.materials.append(bsdf('bgm',(.23,.29,.35),0,.55))
def area(pos,size,power,col=(1,1,1),sy=None):
  l=bpy.data.lights.new('a','AREA');l.energy=power;l.size=size;l.color=col
  if sy: l.shape='RECTANGLE';l.size_y=sy
  o=bpy.data.objects.new('a',l);sc.collection.objects.link(o);p=d*pos[0]+side*pos[1]+Vector((0,0,pos[2]));o.location=p
  o.rotation_euler=(-p).to_track_quat('-Z','Y').to_euler()
area((1.5,-4,5),3.5,520,(1,.985,.96))
area((1.2,5,2.2),1.2,170,(.93,.97,1),4)
area((-3.5,1.5,4.5),3,260)
# Тёмные щиты видны только в отражениях: без них хром сливается с фоном
blk=bsdf('blk',(.01,.012,.015),0,1)
def flag(pos,sx,sy):
  me=bpy.data.meshes.new('f');me.from_pydata([(-sx,-sy,0),(sx,-sy,0),(sx,sy,0),(-sx,sy,0)],[],[(0,1,2,3)]);me.materials.append(blk)
  o=bpy.data.objects.new('f',me);sc.collection.objects.link(o);p=d*pos[0]+side*pos[1]+Vector((0,0,pos[2]));o.location=p;o.rotation_euler=(-p).to_track_quat('Z','Y').to_euler()
  o.visible_camera=o.visible_diffuse=o.visible_shadow=o.visible_transmission=False
flag((5,1.2,.6),.9,4);flag((3,-6.5,.5),1.6,4);flag((-1,6,1.5),1.2,4);flag((2.2,0,8),4,1)
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.62,.7,1);w.node_tree.nodes['Background'].inputs[1].default_value=.45
cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co
cam.lens=85;cam.sensor_width=36
v=Vector((view[0],-view[2],view[1])).normalized()
# кадр 4:3 точно по углам детали
q=(v).to_track_quat('Z','Y');co.rotation_euler=q.to_euler();right=q@Vector((1,0,0));up=q@Vector((0,1,0))
pts=[]
bpy.context.view_layer.update()
for o in obs:
  mw=o.matrix_world
  for p in o.data.vertices: pts.append(mw@p.co)
t=math.tan(math.atan(18/85));ay=t*.75
def need(dist,off):
  mx=[ ((p-off).dot(right)/(dist-(p-off).dot(v)),(p-off).dot(up)/(dist-(p-off).dot(v))) for p in pts]
  xs=[a for a,_ in mx];ys=[b for _,b in mx];return min(xs),max(xs),min(ys),max(ys)
off=Vector((0,0,0));dist=6.
for _ in range(12):
  a,b,c1,d1=need(dist,off);off+=right*(a+b)/2*dist+up*(c1+d1)/2*dist
  dist*=max((b-a)/2/t,(d1-c1)/2/ay)/.76
off-=up*.02*dist*ay
co.location=off+v*dist
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=S;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.03;sc.cycles.use_denoising=True;sc.cycles.max_bounces=8
sc.render.resolution_x=W;sc.render.resolution_y=W*3//4;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
sc.render.image_settings.file_format='PNG';sc.render.filepath=out
t0=time.time();bpy.ops.render.render(write_still=True);print(src,'sec',round(time.time()-t0,1))
