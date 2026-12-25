// 3D-просмотр детали в карточке товара. Одна сцена на страницу: при открытии карточки она переезжает в неё.
import * as T from './lib/three-viewer.min.js';

const get = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });
export const unpack = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
export const modelFile = async (file) => unpack((await get(`m3d/${file}.json`)).glb);
let profiles;
export const profile = async (file) => (await (profiles ??= get('m3d/profiles.json')))[file];

// Покрытие по furniture_type_id: цвет, шероховатость
const FIN = { chrome: ['#e4e4e4', 0.1], chrome_matte: ['#b9bdc1', 0.42], black: ['#1e1f21', 0.55], bronze: ['#7a5636', 0.3], gold: ['#d9b048', 0.16], gold_matte: ['#bfa267', 0.42], gunmetal_grey: ['#55585e', 0.3], white: ['#f4f4f2', 0.6] };

let v; // общая сцена
function setup() {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene();
  scene.environment = new T.PMREMGenerator(renderer).fromScene(new T.RoomEnvironment(), 0.02).texture;
  const sun = new T.DirectionalLight('#fff', 1.2); sun.position.set(-2, 3, 4); scene.add(sun);
  const cam = new T.PerspectiveCamera(28, 1, 0.001, 20);
  const orbit = new T.OrbitControls(cam, renderer.domElement);
  orbit.enableDamping = true;
  const mat = (o) => new T.MeshStandardMaterial(o);
  v = {
    renderer, scene, cam, orbit, need: 0,
    metal: mat({ metalness: 1 }),
    glass: mat({ color: '#8fd0cf', roughness: 0.05, transparent: true, opacity: 0.32, depthWrite: false }),
    own: { pvc_grey: mat({ color: '#9aa0a6', roughness: 0.6 }), pvc: mat({ color: '#8c9df0', roughness: 0.25, transparent: true, opacity: 0.6, side: T.DoubleSide, depthWrite: false }) },
  };
  orbit.addEventListener('change', draw);
}
// Кадр рисуется, только когда что-то меняется
const draw = () => { if (!v.need) v.need = requestAnimationFrame(() => { v.need = 0; if (v.orbit.update()) draw(); v.renderer.render(v.scene, v.cam); }); };

const cache = new Map();
async function load(file) {
  if (!cache.has(file)) {
    const p = modelFile(file).then((bin) => new T.GLTFLoader().parseAsync(bin.buffer, ''));
    cache.set(file, p);
    p.catch(() => cache.delete(file));
  }
  const { scene } = await cache.get(file);
  scene.traverse((o) => { if (o.isMesh && /^metal/.test(o.material.name)) o.material = v.metal; });
  return scene;
}
// Погонная деталь: разрез вытягивается на length мм, верхний срез в нуле
function extrude(parts, length) {
  const g = new T.Group();
  for (const { material, outline } of parts) {
    const raw = new T.ExtrudeGeometry(new T.Shape(outline.map(([x, z]) => new T.Vector2(x / 1000, -z / 1000))), { depth: length / 1000, bevelEnabled: false });
    raw.rotateX(-Math.PI / 2).translate(0, -length / 1000, 0);
    g.add(new T.Mesh(T.toCreasedNormals(raw, 0.25), v.own[material] ?? v.metal));
  }
  return g;
}
// Стекло 8 мм в плоскости Z = 0, размеры в мм
function makePane(spec, length) {
  if (!spec.pane) return null;
  const [x0, x1, y0, y1] = spec.profile ? [...spec.pane, -length, 0] : spec.pane;
  const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  if (spec.cut) { const [x, a, b] = spec.cut; pts.splice(2, 0, [x1, a], [x, a], [x, b], [x1, b]); }
  const s = new T.Shape(pts.map((p) => new T.Vector2(...p)));
  if (spec.hole) s.holes.push(new T.Path().absarc(...spec.hole, 0, Math.PI * 2, true));
  return new T.Mesh(new T.ExtrudeGeometry(s, { depth: 8, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -4).scale(0.001, 0.001, 0.001), v.glass);
}
// Виды для архива. Первые четыре идут в порядке, который ждут генераторы по нескольким видам
const VIEWS = [['1-front', [0, 0, 1]], ['2-left', [-1, 0, 0]], ['3-back', [0, 0, -1]], ['4-right', [1, 0, 0]], ['5-top', [0, 1, 0.001]], ['6-bottom', [0, -1, 0.001]]];

/** Показать деталь в host. Возвращает управление: finish, glass, length, angle, swing, home, snapshots, close */
export async function mount(host, spec) {
  if (!v) setup();
  let root = null, pane = null, len = 300, angle = 0, anim = 0, dead = false;
  const size = () => { const { clientWidth: w, clientHeight: h } = host; if (!w || !h) return; v.renderer.setSize(w, h); v.cam.aspect = w / h; v.cam.updateProjectionMatrix(); draw(); };
  const watch = new ResizeObserver(size);
  const free = (o) => { if (!o) return; o.removeFromParent(); if (spec.profile || o === pane) o.traverse((m) => m.geometry?.dispose()); };
  const stop = () => { cancelAnimationFrame(anim); anim = 0; };

  function look(dir, flat) {
    const { cam, orbit } = v, box = new T.Box3(), one = new T.Box3();
    cam.fov = flat ? 5 : 28;
    root.updateWorldMatrix(true, true);
    // Стекло в расчёт кадра не входит, чтобы деталь оставалась крупной
    root.traverse((o) => { if (o.isMesh && o !== pane) box.union(one.setFromObject(o)); });
    // У длинной детали смотрим на верхний срез, а вдоль оси нужен только ближний торец
    if (spec.profile) { if (dir[1] === -1) box.max.y = box.min.y + 0.001; else box.min.y = Math.max(box.min.y, dir[1] === 1 ? -0.001 : -0.1); }
    const c = box.getCenter(new T.Vector3()), r = box.getSize(new T.Vector3()).length() / 2;
    const d = (r * 1.12) / Math.sin((cam.fov * Math.PI) / 360) / Math.min(1, cam.aspect) / (spec.zoom && cam.aspect > 1.2 ? spec.zoom : 1);
    cam.position.copy(c).add(new T.Vector3(...dir).normalize().multiplyScalar(d));
    cam.near = d / 100; cam.far = d * 20; cam.updateProjectionMatrix();
    orbit.minDistance = r * 0.5; orbit.maxDistance = Math.max(d * 4, 8);
    orbit.target.copy(c); orbit.update(); draw();
  }
  const api = {
    finish(id) { const [c, r] = FIN[id] ?? FIN.chrome; v.metal.color.set(c); v.metal.roughness = r; v.metal.metalness = id === 'white' ? 0 : 1; draw(); },
    glass(on) { if (pane) pane.visible = on; draw(); },
    async length(mm) {
      len = mm;
      const { parts } = await profile(spec.file), on = pane?.visible ?? false;
      if (dead || mm !== len) return;
      free(root); free(pane);
      root = extrude(parts, mm); v.scene.add(root);
      pane = makePane(spec, mm); if (pane) { pane.visible = on; v.scene.add(pane); }
      draw();
    },
    // Дверь петли: узел door вращается вокруг своей оси Y
    angle(a) { stop(); turn(a); },
    swing(to, onStep) {
      stop();
      const from = angle, t0 = performance.now(), ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1100;
      const step = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); turn(from + (to - from) * k * k * (3 - 2 * k)); onStep(angle); anim = k < 1 ? requestAnimationFrame(step) : 0; };
      anim = requestAnimationFrame(step);
    },
    home: () => look(spec.photo),
    close() { if (dead) return; dead = true; stop(); watch.disconnect(); free(root); free(pane); v.renderer.domElement.remove(); },
    /** Виды детали [[имя, Uint8Array]]: матовый металл без бликов, ровный фон */
    async snapshots() {
      stop();
      const { renderer, scene, cam, orbit, metal } = v, out = [], was = angle, wasLen = len, on = pane?.visible;
      const old = { pos: cam.position.clone(), tgt: orbit.target.clone(), rough: metal.roughness, color: metal.color.clone(), ratio: renderer.getPixelRatio() };
      const snap = async (name, dir, flat) => {
        look(dir, flat); renderer.render(scene, cam);
        const b = await new Promise((r) => renderer.domElement.toBlob(r, 'image/png'));
        out.push([`${name}.png`, new Uint8Array(await b.arrayBuffer())]);
      };
      try {
        renderer.setPixelRatio(1); renderer.setSize(1024, 1024, false); cam.aspect = 1;
        scene.background = new T.Color('#eef0f2'); metal.roughness = 0.6; metal.color.set('#9ea3a9');
        if (spec.profile) await api.length(100);
        if (pane) pane.visible = false;
        if (spec.swing) turn(0);
        for (const [n, d] of VIEWS) await snap(n, d, true);
        await snap('7-three-quarter', spec.photo);
        if (spec.swing) for (const a of [45, 90, -90]) { turn(a); await snap(`door-${a < 0 ? 'minus-' : ''}${Math.abs(a)}`, spec.photo); }
      } finally {
        scene.background = null; metal.roughness = old.rough; metal.color.copy(old.color);
        if (spec.profile) await api.length(wasLen);
        if (pane) pane.visible = on;
        if (spec.swing) turn(was);
        renderer.setPixelRatio(old.ratio); size(); look(spec.photo);
        cam.position.copy(old.pos); orbit.target.copy(old.tgt); orbit.update(); draw();
      }
      return out;
    },
  };
  function turn(a) { angle = a; const d = root?.getObjectByName('door'); if (d) d.rotation.y = (a * Math.PI) / 180; draw(); }

  if (spec.profile) await api.length(300);
  else {
    const m = await load(spec.file);
    root = m; pane = makePane(spec);
    if (pane) pane.visible = false;
  }
  // Пока модель грузилась, карточку могли закрыть
  if (!host.isConnected) { dead = true; if (spec.profile) { free(root); free(pane); } return null; }
  if (!spec.profile) { v.scene.add(root); if (pane) ((spec.swing && root.getObjectByName('door')) || v.scene).add(pane); turn(0); }
  host.append(v.renderer.domElement); size(); watch.observe(host); look(spec.photo);
  return api;
}
