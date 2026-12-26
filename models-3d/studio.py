# Картинки детали из её 3D-модели, рендер Blender Cycles на процессоре: на прозрачном фоне, в интерьере и на стекле в душевой.
# pip install bpy pillow, затем: python studio.py jobs.json
# jobs.json: [{"src": "A-301.glb без сжатия", "spec": {запись из models.json}, "finish": "chrome",
#              "shower": "куда писать PNG на стекле", "wall": true, если деталь крепится к стене,
#              "alpha": "куда писать PNG без фона", "room": "куда писать PNG в интерьере"}], лишнее можно не указывать.
import bpy, sys, json, math, time, os
from mathutils import Vector, Matrix

FIN = {'chrome': ((.86, .87, .88), .045), 'chrome_matte': ((.55, .56, .57), .3), 'black': ((.016, .017, .018), .36),
       'gold': ((.83, .6, .24), .08), 'gold_matte': ((.62, .47, .25), .32), 'gunmetal_grey': ((.12, .125, .135), .24), 'bronze': ((.2, .11, .06), .28), 'white': ((.8, .8, .79), .4)}
HDR = os.path.join(bpy.utils.resource_path('LOCAL'), 'datafiles/studiolights/world/interior.exr')
SAMPLES = int(os.environ.get('SAMPLES', 36))
SIZE = {'alpha': (1000, 750), 'room': (1000, 750), 'shower': (720, 1080)}


def shader(name, col, metal, rough, bevel=0, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
    if bevel:  # мелкая фаска на кромках ловит свет
        n = t.nodes.new('ShaderNodeBevel'); n.samples = 4; n.inputs['Radius'].default_value = bevel; t.links.new(n.outputs[0], b.inputs['Normal'])
    return m


def stone():
    """Серый камень: пятна цвета и мелкий рельеф"""
    m = shader('stone', (.3, .3, .29), 0, .62); t = m.node_tree; N, L = t.nodes, t.links; b = N['Principled BSDF']
    co = N.new('ShaderNodeTexCoord')
    def noise(scale, detail, rough=.6):
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
        L.new(co.outputs['Object'], n.inputs['Vector']); return n
    ramp = N.new('ShaderNodeValToRGB'); L.new(noise(1.1, 9, .65).outputs[0], ramp.inputs[0])
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .3, .72
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (.012, .0125, .0135, 1), (.075, .077, .08, 1)
    L.new(ramp.outputs[0], b.inputs['Base Color'])
    h = N.new('ShaderNodeMath'); h.operation = 'ADD'; L.new(noise(2.2, 10, .62).outputs[0], h.inputs[0])
    f = N.new('ShaderNodeMath'); f.operation = 'MULTIPLY'; f.inputs[1].default_value = .12; L.new(noise(26, 6).outputs[0], f.inputs[0]); L.new(f.outputs[0], h.inputs[1])
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .9; bump.inputs['Distance'].default_value = .2
    L.new(h.outputs[0], bump.inputs['Height']); L.new(bump.outputs[0], b.inputs['Normal'])
    return m


def mesh(name, verts, faces, mat, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.materials.append(mat)
    for p in me.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o


def tiles(name, c0=(.6, .595, .58), wd=1.6, ht=.8):
    """Светлая плитка с тонким швом, размеры в единицах сцены, рисунок в осях X и Y сетки"""
    m = shader(name, c0, 0, .22); t = m.node_tree; b = t.nodes['Principled BSDF']; co = t.nodes.new('ShaderNodeTexCoord'); k = t.nodes.new('ShaderNodeTexBrick'); k.offset = 0
    for a, v in {'Scale': 1, 'Mortar Size': .011, 'Mortar Smooth': .3, 'Brick Width': wd, 'Row Height': ht}.items(): k.inputs[a].default_value = v
    k.inputs['Color1'].default_value = (*c0, 1); k.inputs['Color2'].default_value = (*[x * .97 for x in c0], 1); k.inputs['Mortar'].default_value = (.3, .29, .275, 1)
    t.links.new(co.outputs['Object'], k.inputs['Vector']); t.links.new(k.outputs[0], b.inputs['Base Color']); return m


def edges(spec, pts):
    """Какие из четырёх границ куска стекла настоящие кромки: деталь выходит за них. Остальные границы только обрезают показ"""
    x0, x1, y0, y1 = spec['pane'] if len(spec['pane']) == 4 else [*spec['pane'], -1e4, 1e4]
    a = math.radians(spec.get('turn', 0)); at = spec.get('at', [0, 0]); c, s = math.cos(a), math.sin(a)
    loc = [((x - at[0]) * c - (z - at[1]) * s, y) for x, y, z in pts if abs((x - at[0]) * s + (z - at[1]) * c) < 16]
    if not loc: return [False] * 4
    lo, hi = [min(p[i] for p in loc) for i in (0, 1)], [max(p[i] for p in loc) for i in (0, 1)]
    return [lo[0] < x0 - .3, hi[0] > x1 + .3 or bool(spec.get('cut') or spec.get('cutp')), lo[1] < y0 - .3, hi[1] > y1 + .3], lo, hi


def glass(spec, pts, clear, edge, full=0, top=False):
    """Кусок стекла 8 мм под деталь: вырез и отверстия те же, что в просмотре каталога. pts: точки детали в мм сцены glTF.
    full: показать стекло на столько мм дальше детали там, где у него нет кромки"""
    import bmesh
    x0, x1, y0, y1 = spec['pane'] if len(spec['pane']) == 4 else [*spec['pane'], -100, 0]
    a = math.radians(spec.get('turn', 0)); at = spec.get('at', [0, 0]); c, s = math.cos(a), math.sin(a)
    loc = [((x - at[0]) * c - (z - at[1]) * s, y, (x - at[0]) * s + (z - at[1]) * c) for x, y, z in pts]
    near = [p for p in loc if abs(p[2]) < 16 and x0 - 1 <= p[0] <= x1 + 1]
    if not near: return
    lo = [min(p[i] for p in near) for i in (0, 1)]; hi = [max(p[i] for p in near) for i in (0, 1)]
    x0, x1, y0, y1 = max(x0, lo[0] + .3), min(x1, hi[0] - .3), max(y0, lo[1] + .3), min(y1, hi[1] - .3)
    if x1 - x0 < 2 or y1 - y0 < 2: return
    if full:
        real, l, h = edges(spec, pts); P = spec['pane'] if len(spec['pane']) == 4 else [*spec['pane'], -1e4, 1e4]
        x0, x1, y0, y1 = [P[i] if real[i] else [l[0] - full, h[0] + full, l[1] - full, h[1] + full][i] for i in range(4)]
        if not any(real): x1 = h[0] + (h[0] - l[0]) * .8 + 12  # ручка у края двери
    if top: y1 = hi[1]  # стекло заканчивается вровень с торцом профиля
    def box(a0, a1, b0, b1, d): return [(x, y, z) for x in (a0, a1) for y in (b0, b1) for z in (-d, d)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = mesh('glass', *box(x0, x1, y0, y1, spec.get('pt', 8) / 2), clear); o.data.materials.append(edge); cut = []
    def prism(q):
        n = len(q); v = [(x, y, z) for z in (-9, 9) for x, y in q]
        cut.append(mesh('c', v, [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], edge))
    if spec.get('cutp'): q = spec['cutp']; prism([(x1 + 9, q[0][1]), *q, (x1 + 9, q[-1][1])])
    elif spec.get('cut'): k = spec['cut']; cut.append(mesh('c', *box(k[0], x1 + 9, k[1], k[2], 9), edge))
    holes = spec.get('holes') or ([spec['hole']] if spec.get('hole') else [])
    for hx, hy, r, *k in holes:  # четвёртое число: длина вертикальной прорези
        k = k[0] / 2 if k else 0
        prism([(hx + r * math.cos(6.28318 * i / 48), hy + r * math.sin(6.28318 * i / 48) + (k if i <= 24 else -k)) for i in range(48)])
    bpy.context.view_layer.update()
    for q in cut:
        d = o.modifiers.new('b', 'BOOLEAN'); d.object = q; d.operation = 'DIFFERENCE'; d.solver = 'EXACT'
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
    for q in cut: bpy.data.objects.remove(q)
    for p in me.polygons: p.material_index = 0 if abs(p.normal.z) > .9 else 1
    # glTF (x, y, z) -> Blender (x, −z, y)
    o.matrix_world = Matrix.Scale(.001, 4) @ Matrix(((1, 0, 0, at[0]), (0, 0, -1, -at[1]), (0, 1, 0, 0), (0, 0, 0, 1))) @ Matrix.Rotation(a, 4, 'Y')
    return o


def render(job, mode, out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; spec = job['spec']; room = mode == 'room'; shower = mode == 'shower'
    bpy.ops.import_scene.gltf(filepath=job['src'])
    obs = [o for o in sc.objects if o.type == 'MESH']
    c, r = FIN[job.get('finish', 'chrome')]
    mt = 0 if job.get('finish') == 'white' else 1  # белый: краска
    M = {'metal': shader('metal', c, mt, r, 0 if mode != 'alpha' else .00035), 'metal_face': shader('face', tuple(x * .93 for x in c), mt, r + .04, 0 if mode != 'alpha' else .0003),
         'rubber': shader('rubber', (.012, .012, .013), 0, .6), 'plastic': shader('plastic', (.012, .012, .013), 0, .35),
         'pvc': shader('pvc', (.86, .92, .95), 0, .12, Transmission_Weight=.9, IOR=1.45), 'pvc_grey': shader('grey', (.35, .37, .39), 0, .5), 'magnet': shader('magnet', (.03, .03, .033), 0, .5),
         'crystal': shader('crystal', (.55, .9, .8), 0, .0, Transmission_Weight=1, IOR=1.52)}
    pts = []; bpy.context.view_layer.update()
    for o in obs:
        for s in o.material_slots: s.material = M.get(s.material.name.split('.')[0], M['metal'])
        pts += [o.matrix_world @ v.co for v in o.data.vertices]
    part = list(pts)
    if shower and spec.get('profile'):  # погонная деталь: образец 100 мм тянется вниз
        zm = max(p.z for p in pts)  # верхний торец в кадре: видно сечение, вниз деталь уходит за край
        for o in obs:
            mw = o.matrix_world.copy(); im = mw.inverted()
            for v in o.data.vertices: q = mw @ v.co; q.z = (q.z - zm) * 14; v.co = im @ q
        part = [Vector((p.x, p.y, (p.z - zm) * .9 + .028)) for p in pts]; pts = [Vector((p.x, p.y, (p.z - zm) * 14)) for p in pts]
    if room or shower:
        clear = shader('clear', (.93, .985, .97) if room else (.96, .99, .98), 0, .0, Transmission_Weight=1, IOR=1.5 if room else 1.2)
        edge = shader('edge', (.16, .43, .36) if room else (.003, .055, .036), 0, .08 if room else .25, Transmission_Weight=.75 if room else .1, IOR=1.5)
        gp = [(p.x * 1000, p.z * 1000, -p.y * 1000) for p in pts]
        for s in (spec, spec.get('pane2'), spec.get('pane3')):
            if s and s.get('pane') and shower:
                o = glass(s, gp, clear, edge, 700, bool(spec.get('profile')))
                if o: o.visible_shadow = o.visible_diffuse = False
            elif s and s.get('pane') and (e := edges(s, gp)) and any(e[0]):
                o = glass(s, gp, clear, edge)
                if o: obs.append(o); bpy.context.view_layer.update(); pts += [o.matrix_world @ v.co for v in o.data.vertices]
    if shower: pts = part
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
    ctr = (lo + hi) / 2; k = 2 / (hi - lo).length
    # нормируем размер сцены: свет и камера одинаковы для любой детали
    root = bpy.data.objects.new('root', None); sc.collection.objects.link(root)
    for o in list(sc.objects):
        if o.parent is None and o is not root: w = o.matrix_world.copy(); o.parent = root; o.matrix_world = w
    root.scale = (k,) * 3; root.location = -ctr * k; floor = (lo.z - ctr.z) * k
    pts = [(p - ctr) * k for p in pts]
    view = job.get('view') or spec['photo']
    if shower: view = [-abs(view[0]) if job.get('wall') else view[0], view[1], view[2]]
    d = Vector((view[0], -view[2], 0)).normalized(); side = Vector((-d.y, d.x, 0))
    at = lambda q: d * q[0] + side * q[1] + Vector((0, 0, q[2]))

    def area(pos, size, power, col=(1, 1, 1), sy=None, refl=True):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.size = size; l.color = col
        if sy: l.shape = 'RECTANGLE'; l.size_y = sy
        o = bpy.data.objects.new('a', l); o.visible_glossy = refl; sc.collection.objects.link(o); o.location = at(pos); o.rotation_euler = (-at(pos)).to_track_quat('-Z', 'Y').to_euler()

    def flag(pos, sx, sy, mat):  # щит виден только в отражениях
        o = mesh('f', [(-sx, -sy, 0), (sx, -sy, 0), (sx, sy, 0), (-sx, sy, 0)], [(0, 1, 2, 3)], mat)
        o.location = at(pos); o.rotation_euler = (-at(pos)).to_track_quat('Z', 'Y').to_euler()
        o.visible_camera = o.visible_diffuse = o.visible_shadow = o.visible_transmission = False

    def dome(lo_, hi_, x=-.4):  # серый градиент перед деталью, виден только в отражениях: металл не сливается с белой плиткой
        m = bpy.data.materials.new('dome'); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; b = N['Principled BSDF']; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Specular IOR Level'].default_value = 0
        g = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); mr = N.new('ShaderNodeMapRange'); L.new(g.outputs['Position'], sp.inputs[0]); ad = N.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .45; L.new(sp.outputs[0], ad.inputs[0]); L.new(sp.outputs[2], ad.inputs[2]); L.new(ad.outputs[0], mr.inputs[0]); mr.interpolation_type = 'SMOOTHSTEP'
        mr.inputs[1].default_value, mr.inputs[2].default_value, mr.inputs[3].default_value, mr.inputs[4].default_value = -4.5, 5, lo_, hi_
        L.new(mr.outputs[0], b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = (.97, .985, 1, 1)
        n = 24; q = [at((x + 9 * math.cos(a), 9 * math.sin(a), z)) for z in (-9, 11) for a in [math.pi * (i / n - .5) * 1.15 for i in range(n + 1)]]
        o = mesh('dome', q, [(i, i + 1, n + 2 + i, n + 1 + i) for i in range(n)], m, True); o.visible_camera = o.visible_diffuse = o.visible_shadow = o.visible_transmission = False

    blk = shader('blk', (.01, .011, .012), 0, 1)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; t = w.node_tree; bgn = t.nodes['Background']
    dark = job.get('finish') in ('black', 'gunmetal_grey', 'bronze')
    if room or shower:
        env = t.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDR); env.interpolation = 'Cubic'
        mp = t.nodes.new('ShaderNodeMapping'); tc = t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Generated'], mp.inputs[0]); t.links.new(mp.outputs[0], env.inputs[0]); hs = t.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = .25; t.links.new(env.outputs[0], hs.inputs['Color']); t.links.new(hs.outputs[0], bgn.inputs[0])
        mp.inputs['Rotation'].default_value[2] = -math.atan2(d.y, d.x) + float(os.environ.get('ENV', 0)); bgn.inputs[1].default_value = float(os.environ.get('ENVK', 1))
    if shower:
        W = 7.; lim = (hi.x - ctr.x) * k + .002; bx = lim if job.get('wall') else -4.2 if d.x > 0 else 4.2; sgn = 1 if d.y < 0 else -1  # смотрим вдоль Y, задняя стена с другой стороны
        for nm, M3, loc in (('back', Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))), (0, sgn * 5.5, 0)), ('side', Matrix(((0, 0, -1), (1, 0, 0), (0, 1, 0))), (bx, 0, 0))):
            o = mesh(nm, [(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [(0, 1, 2, 3)], tiles(nm, wd=2.4, ht=1.2)); o.matrix_world = Matrix.Translation(loc) @ M3.to_4x4(); o.visible_glossy = False  # стены в металле не отражаются, иначе он белый на белом
        bgn.inputs[1].default_value = .6
        area((4.5, -4, 5), 4, 620 * (1.3 if dark else 1), (1, .99, .97), refl=False); area((5, 4.5, 1.5), 1.2, 220, (.95, .98, 1), 5); dome(float(os.environ.get('D0', .16)), float(os.environ.get('D1', 1)))
        flag((5, 1.9, .4), .22, 4, blk); flag((4.2, -3.4, .2), .25, 4, blk); flag((-2, 5, .3), .8, 4, blk); flag((1, 0, 7), 3, 1, blk)
    elif room:
        g = [(-4.2, -30), (30, -30), (30, 30), (-4.2, 30)]
        tb = mesh('table', [at((x, y, floor)) for x, y in g] + [at((x, y, floor - 1)) for x, y in g], [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (0, 3, 7, 4)], stone()); tb.visible_glossy = False; dome(.27, 1)  # металл отражает градиент, а не стол, и не сливается с ним
        # Светлая стена с тёмными рамами далеко за столом: в кадре она вне резкости
        def glow(x, a0, a1, z0, z1, col, k):
            m = bpy.data.materials.new('g'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Specular IOR Level'].default_value = 0
            b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = k
            mesh('g', [at((x, a0, z0)), at((x, a1, z0)), at((x, a1, z1)), at((x, a0, z1))], [(0, 1, 2, 3)], m)
        glow(-13, -30, 30, -12, 14, (.52, .55, .58), .75)
        for a0, a1, z0, z1 in ((-9.5, -1.6, -2.7, 9), (2.2, 9, -1.9, 9)):
            glow(-12.9, a0, a1, z0, z1, (.03, .032, .035), 1); glow(-12.8, a0 + .45, a1 - .45, z0 + .45, z1, (.93, .97, 1), 1.5)
        area((-2.5, -4, 4.5), 2.2, 380 * (1.5 if dark else 1), (1, .98, .95)); area((1, 5, 2.5), 1.4, 130, (.93, .97, 1), 3.5)
        area((5.5, -2.5, 3.4), 1.6, 120 * (2 if dark else 1), (1, 1, 1), 3); flag((4.5, 1.9, .8), .22, 3, blk); flag((3.8, -3.6, .5), .25, 3, blk)
    else:
        n = 40; prof = [(-30, 0), (6, 0)] + [(6 + 5 * math.sin(a * math.pi / 2 / n), 5 - 5 * math.cos(a * math.pi / 2 / n)) for a in range(1, n + 1)] + [(11, 30)]
        bg = mesh('bg', [at((-u, q, floor + z)) for u, z in prof for q in (-40, 40)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)], shader('bg', (.3, .31, .32), 0, .6), True)
        bg.visible_camera = False
        bgn.inputs[0].default_value = (.62, .64, .66, 1); bgn.inputs[1].default_value = .45
        p = 1.7 if dark else 1
        area((1.5, -4, 5), 3.5, 520 * p, (1, .985, .96)); area((1.2, 5, 2.2), 1.2, 190 * p, (.95, .98, 1), 4); area((-3.5, 1.5, 4.5), 3, 280 * p)
        flag((5, 1.2, .6), .9, 4, blk); flag((5.5, -2.6, .3), .55, 4, blk); flag((3, -6.5, .5), 1.6, 4, blk); flag((-1, 6, 1.5), 1.2, 4, blk); flag((2.2, 0, 8), 4, 1, blk)

    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 85 if not room else 70; cam.sensor_fit = 'HORIZONTAL'; cam.sensor_width = 36
    v = Vector((view[0], -view[2], view[1])).normalized()
    if shower:
        e = min(max(math.asin(v.z), math.radians(8)), math.radians(20)) if not spec.get('profile') else math.radians(30); v = d * math.cos(e) + Vector((0, 0, math.sin(e)))
    if room:
        e = min(max(math.asin(v.z), math.radians(17)), math.radians(26)); v = d * math.cos(e) + Vector((0, 0, math.sin(e)))
    q = v.to_track_quat('Z', 'Y'); co.rotation_euler = q.to_euler(); right = q @ Vector((1, 0, 0)); up = q @ Vector((0, 1, 0))
    tx = 18 / cam.lens; ty = tx * SIZE[mode][1] / SIZE[mode][0]; off = Vector((0, 0, 0)); dist = 6.
    for _ in range(14):
        P = [((p - off).dot(right) / (dist - (p - off).dot(v)), (p - off).dot(up) / (dist - (p - off).dot(v))) for p in pts]
        a, b, c1, d1 = min(x for x, _ in P), max(x for x, _ in P), min(y for _, y in P), max(y for _, y in P)
        off += right * (a + b) / 2 * dist + up * (c1 + d1) / 2 * dist; dist *= max((b - a) / 2 / tx / {'room': .7, 'shower': .8, 'alpha': .88}[mode], (d1 - c1) / 2 / ty / {'room': .7, 'shower': .68, 'alpha': .88}[mode])
    if room:
        off += up * .1 * dist * ty; cam.dof.use_dof = True; cam.dof.focus_distance = dist - .45; cam.dof.aperture_fstop = .55 * 1000 / 1000 * 1.0 / 1; cam.dof.aperture_fstop = float(os.environ.get('F', .35))
    if shower: cam.dof.use_dof = True; cam.dof.focus_distance = dist - .35; cam.dof.aperture_fstop = .55
    co.location = off + v * dist
    R, Y = sc.render, sc.cycles; R.engine = 'CYCLES'; Y.device = 'CPU'; Y.samples = SAMPLES if mode == 'alpha' else SAMPLES * 4 // 3; Y.use_adaptive_sampling = True; Y.adaptive_threshold = float(os.environ.get("NOISE", .06))
    Y.use_denoising = True; Y.max_bounces = 8; Y.transmission_bounces = 8; Y.caustics_reflective = Y.caustics_refractive = False; Y.sample_clamp_indirect = 4
    R.film_transparent = mode == 'alpha'; Y.film_transparent_glass = True
    R.resolution_x, R.resolution_y = SIZE[mode]; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = float(os.environ.get('EXP', .25)) if room else .25 if shower else .2
    R.image_settings.file_format = 'PNG'; R.image_settings.color_mode = 'RGBA' if mode == 'alpha' else 'RGB'; R.filepath = out
    t0 = time.time(); bpy.ops.render.render(write_still=True); print('OK', mode, os.path.basename(out), round(time.time() - t0, 1), 'сек', flush=True)


if __name__ == '__main__':
    for job in json.load(open(sys.argv[1])):
        for mode in ('alpha', 'room', 'shower'):
            if job.get(mode): render(job, mode, job[mode])
