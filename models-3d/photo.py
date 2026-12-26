# Предметное фото детали из её 3D-модели на светлом бумажном фоне. pip install bpy, затем: python photo.py jobs.json
# jobs.json как у studio.py, путь картинки в поле "photo"
import sys,math,os,time,json
import bpy,numpy as np
from mathutils import Vector,Matrix
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import studio as S

FL=float(os.environ.get('FL',.5))  # меньше 1: темнее отражение стола, для бледных кадров

def render(src,fin,out,view):
    yaw=-90-math.degrees(math.atan2(-view[2],view[0]));elev=24;tilt=0
    bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=src)
    obs=[o for o in sc.objects if o.type=='MESH'];c,r=S.FIN[fin]
    bpy.context.view_layer.update();q0=np.array([o.matrix_world@v.co for o in obs for v in o.data.vertices]);k=2/np.linalg.norm(q0.max(0)-q0.min(0))
    def metal(name,c,r,rad):
        m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;N,L=t.nodes,t.links;b=N['Principled BSDF']
        ao=N.new('ShaderNodeAmbientOcclusion');ao.samples=6;ao.inputs['Distance'].default_value=.0045*k;ar=N.new('ShaderNodeMapRange');ar.inputs[1].default_value=.25;ar.inputs[2].default_value=.85;ar.inputs[3].default_value=.1;L.new(ao.outputs['AO'],ar.inputs[0]);mx=N.new('ShaderNodeMix');mx.data_type='RGBA';mx.inputs[6].default_value=(*[x*.1 for x in c],1);mx.inputs[7].default_value=(*c,1);L.new(ar.outputs[0],mx.inputs[0]);L.new(mx.outputs[2],b.inputs['Base Color']);  # стыки и гнёзда винтов темнее, чтобы форма читалась
        b.inputs['Metallic'].default_value=1 if fin!='black' else .0
        if fin=='black': b.inputs['Coat Weight'].default_value=0;b.inputs['Specular IOR Level'].default_value=.45
        co=N.new('ShaderNodeTexCoord');n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=60;n.inputs['Detail'].default_value=6;L.new(co.outputs['Object'],n.inputs[0])
        mr=N.new('ShaderNodeMapRange');mr.inputs[3].default_value=r*.7;mr.inputs[4].default_value=r*1.4;L.new(n.outputs[0],mr.inputs[0]);L.new(mr.outputs[0],b.inputs['Roughness'])
        bv=N.new('ShaderNodeBevel');bv.samples=8;bv.inputs['Radius'].default_value=rad*k
        w=N.new('ShaderNodeTexNoise');w.inputs['Scale'].default_value=22 if fin!='black' else 2600;w.inputs['Detail'].default_value=1;L.new(co.outputs['Object'],w.inputs[0])
        bp=N.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.05 if fin!='black' else .12;bp.inputs['Distance'].default_value=.0008 if fin!='black' else .0001;L.new(w.outputs[0],bp.inputs['Height']);L.new(bv.outputs[0],bp.inputs['Normal']);L.new(bp.outputs[0],b.inputs['Normal']);return m
    if fin=='black': c,r=(.012,.0125,.0135),.42
    if fin in('chrome','gold'): r=.13  # слегка размытые отражения: зеркало прячет стыки
    M={'metal':metal('metal',c,r,.0004),'metal_face':metal('face',c,r,.0004),'rubber':S.shader('rubber',(.008,.008,.009),0,.5),'plastic':S.shader('plastic',(.008,.008,.009),0,.35),
       'pvc':S.shader('pvc',(.86,.92,.95),0,.12,Transmission_Weight=.9,IOR=1.45),'pvc_grey':S.shader('grey',(.35,.37,.39),0,.5),'magnet':S.shader('magnet',(.03,.03,.033),0,.5),'crystal':S.shader('crystal',(.55,.9,.8),0,0,Transmission_Weight=1,IOR=1.52)}
    bpy.context.view_layer.update()
    for o in obs:
        for s in o.material_slots:s.material=M.get(s.material.name.split('.')[0],M['metal'])
    root=bpy.data.objects.new('root',None);sc.collection.objects.link(root)
    P=lambda:np.array([o.matrix_world@v.co for o in obs for v in o.data.vertices])
    p=P();lo,hi=p.min(0),p.max(0);k=2/np.linalg.norm(hi-lo);ct=(lo+hi)/2
    for o in list(sc.objects):
        if o.parent is None and o is not root:w=o.matrix_world.copy();o.parent=root;o.matrix_world=w
    # камера смотрит вдоль +Y; деталь повёрнута на yaw и откинута назад на tilt
    root.matrix_world=Matrix.Rotation(math.radians(-tilt),4,'X')@Matrix.Rotation(math.radians(yaw),4,'Z')@Matrix.Scale(k,4)@Matrix.Translation(-Vector(ct));bpy.context.view_layer.update()
    p=P();fl=p[:,2].min();root.matrix_world=Matrix.Translation((0,0,-fl+0))@root.matrix_world;bpy.context.view_layer.update();p=P()
    def emit(name,vs,k,col=(1,1,1),cam=True):
        m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree.nodes;N.clear();e=N.new('ShaderNodeEmission');e.inputs[0].default_value=(*col,1);e.inputs[1].default_value=k;u=N.new('ShaderNodeOutputMaterial');m.node_tree.links.new(e.outputs[0],u.inputs[0])
        o=S.mesh(name,vs,[(0,1,2,3)],m);o.visible_camera=cam;return o
    rect=lambda x,y,z,w,h:[(x-w/2,y,z-h/2),(x+w/2,y,z-h/2),(x+w/2,y,z+h/2),(x-w/2,y,z+h/2)]
    def area(pos,to,size,power,col=(1,1,1),sy=None):
        l=bpy.data.lights.new('a','AREA');l.energy=power;l.size=size;l.color=col;l.shape='RECTANGLE';l.size_y=sy or size
        o=bpy.data.objects.new('a',l);sc.collection.objects.link(o);o.location=pos;o.rotation_euler=(Vector(pos)-Vector(to)).to_track_quat('Z','Y').to_euler();return o
    W=bpy.data.worlds.new('w');sc.world=W;W.use_nodes=True;bg=W.node_tree.nodes['Background']
    prof=[(-30,0),(5,0)]+[(5+7*math.sin(a*math.pi/60),7-7*math.cos(a*math.pi/60)) for a in range(1,31)]+[(12,40)]
    pm=S.shader('paper',(.5,.56,.64),0,.75);tr=pm.node_tree;nn=tr.nodes.new('ShaderNodeTexNoise');nn.inputs['Scale'].default_value=90;nn.inputs['Detail'].default_value=5;bp=tr.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.12;bp.inputs['Distance'].default_value=.01;co=tr.nodes.new('ShaderNodeTexCoord');tr.links.new(co.outputs['Object'],nn.inputs[0]);tr.links.new(nn.outputs[0],bp.inputs['Height']);tr.links.new(bp.outputs[0],tr.nodes['Principled BSDF'].inputs['Normal'])
    S.mesh('paper',[(x,y,z) for y,z in prof for x in(-40,40)],[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(prof)-1)],pm,True)
    if fin!='black':  # хром: софтбокс и чёрные щиты только в отражениях
        blk=S.shader('blk',(.01,.01,.011),0,.6)
        # серый переход на столе перед деталью: у плоских граней верх темнее низа, металл не выглядит белой краской
        o=emit('floor',[(-9,-9,.012),(9,-9,.012),(9,-1.1,.012),(-9,-1.1,.012)],1,(.93,.96,1),cam=False);o.visible_diffuse=o.visible_shadow=False
        t=o.data.materials[0].node_tree;ge=t.nodes.new('ShaderNodeNewGeometry');sx=t.nodes.new('ShaderNodeSeparateXYZ');mr=t.nodes.new('ShaderNodeMapRange');mr.interpolation_type='SMOOTHSTEP'
        t.links.new(ge.outputs['Position'],sx.inputs[0]);t.links.new(sx.outputs[1],mr.inputs[0]);mr.inputs[1].default_value,mr.inputs[2].default_value,mr.inputs[3].default_value,mr.inputs[4].default_value=-3.4,-1.1,.1*FL,.62*FL
        if FL<1:  # переход во все стороны от детали, а не только вперёд
            for v,q in zip(o.data.vertices,[(-9,-9),(9,-9),(9,4),(-9,4)]): v.co.x,v.co.y=q
            ln=t.nodes.new('ShaderNodeVectorMath');ln.operation='LENGTH';t.links.new(ge.outputs['Position'],ln.inputs[0]);t.links.new(ln.outputs['Value'],mr.inputs[0])
            for i,x in zip((1,2,3,4),(.5,2.8,.56,.15)): mr.inputs[i].default_value=x
        t.links.new(mr.outputs[0],[n for n in t.nodes if n.type=='EMISSION'][0].inputs[1])
        emit('card',[(-6.5,-9,2.2),(1.5,-9,2.2),(1.5,-6,9),(-6.5,-6,9)],1.5,cam=False);emit('card2',[(-9,-3,.6),(-9,4,.6),(-7,4,7),(-7,-3,7)],1.7,cam=False)
        for vs in ([(2.2,-8.5,-.0),(5.2,-7.5,-.0),(5.2,-7,9),(2.2,-7.5,9)],[(8,-3,0),(8,1.5,0),(7,1.5,8),(7,-3,8)],[(-7.6,-7,0),(-8.6,-4,0),(-8,-4,8),(-7,-7,8)]):
            o=S.mesh('flag',vs,[(0,1,2,3)],blk);o.visible_camera=o.visible_diffuse=o.visible_shadow=False
    area((-3.5,3.2,5.5),(0,0,.4),3.2,560,(1,.99,.97));area((5,-1.5,3.5),(0,0,.5),2.2,170,(.94,.97,1));area((-5,-4,2.2),(0,0,.5),1.6,70);bg.inputs[0].default_value=(.7,.78,.88,1);bg.inputs[1].default_value=.32
    cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co;cam.lens=75;cam.sensor_width=36
    e=math.radians(elev);v=Vector((0,-math.cos(e),math.sin(e)));q=v.to_track_quat('Z','Y');co.rotation_euler=q.to_euler();R_,U=q@Vector((1,0,0)),q@Vector((0,1,0))
    tx=18/75;ty=tx*.75;off=Vector((0,0,.6));dist=8.
    for _ in range(14):
        g=[((Vector(a)-off).dot(R_)/(dist-(Vector(a)-off).dot(v)),(Vector(a)-off).dot(U)/(dist-(Vector(a)-off).dot(v))) for a in p[::5]]
        a,b_=min(x for x,_ in g),max(x for x,_ in g);c1,d1=min(y for _,y in g),max(y for _,y in g);off+=R_*(a+b_)/2*dist+U*(c1+d1)/2*dist;dist*=max((b_-a)/2/tx,(d1-c1)/2/ty)/.66
    near=max((Vector(a)-off).dot(v) for a in p[::5])
    cam.dof.use_dof=True;cam.dof.focus_distance=dist-near*.62;cam.dof.aperture_fstop=1.0
    co.location=off+v*dist
    R=sc.render;Y=sc.cycles;R.engine='CYCLES';Y.device='CPU';Y.samples=int(os.environ.get('N',18));Y.use_adaptive_sampling=True;Y.adaptive_threshold=.09;Y.use_denoising=True;Y.max_bounces=8;Y.caustics_reflective=Y.caustics_refractive=False;Y.sample_clamp_indirect=6
    s=float(os.environ.get('Z',1));R.resolution_x,R.resolution_y=int(1000*s),int(750*s);sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.35 if fin=='black' else .08
    R.image_settings.file_format='PNG';R.filepath=out;t0=time.time();bpy.ops.render.render(write_still=True);print('OK',out,round(time.time()-t0),flush=True)

if __name__=='__main__':
    for j in json.load(open(sys.argv[1])): render(j['src'],j['finish'],j['photo'],j.get('view') or j['spec']['photo'])
