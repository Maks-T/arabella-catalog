// node build.mjs: собирает GLB (метры, Y вверх, сжатие meshopt) и список товаров в public/sanitary
import fs from 'node:fs'; import path from 'node:path'; import * as T from 'three';
import { Document, NodeIO } from '@gltf-transform/core'; import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { weld, meshopt } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import { ITEMS } from './items.mjs'; import { META } from './meta.mjs';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const site = path.join(import.meta.dirname, '../../public/sanitary'), out = path.join(site, 'models'); fs.mkdirSync(out, { recursive: true });
const COLORS = ['chrome', 'chrome_matte', 'black', 'gold', 'bronze'];
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const LOOK = { metal: [[0.8, 0.8, 0.82, 1], 1, 0.12], nozzle: [[0.18, 0.18, 0.19, 1], 0, 0.6], dark: [[0.02, 0.02, 0.02, 1], 0, 0.7], acrylic: [[0.88, 0.88, 0.87, 1], 0, 0.3], ceramic: [[0.9, 0.9, 0.89, 1], 0, 0.08], plastic: [[0.9, 0.9, 0.89, 1], 0, 0.22] };
const list = [];
for (const [id, name, size, origin, part] of ITEMS) {
  const d = new Document(), b = d.createBuffer(), mesh = d.createMesh(id); let tris = 0, flipped = 0; const bb = new T.Box3();
  for (const k in part.m) {
    const s = part.m[k], [c, m, r] = LOOK[k], v = (i) => new T.Vector3().fromArray(s.p, i * 3), n = (i) => new T.Vector3().fromArray(s.n, i * 3), idx = [];
    for (let t = 0; t < s.i.length; t += 3) {
      const [i, j, l] = s.i.slice(t, t + 3), f = v(j).sub(v(i)).cross(v(l).sub(v(i))); if (f.length() < 1e-9) continue;
      const g = n(i).add(n(j)).add(n(l)); if (f.dot(g) < 0) { flipped++; idx.push(i, l, j); } else idx.push(i, j, l); }
    for (let i = 0; i < s.p.length / 3; i++) { const q = v(i); if (!isFinite(q.x + q.y + q.z + n(i).length())) throw new Error(id + ' NaN'); bb.expandByPoint(q); }
    tris += idx.length / 3;
    const acc = (type, a) => d.createAccessor().setType(type).setArray(a).setBuffer(b);
    mesh.addPrimitive(d.createPrimitive().setMaterial(d.createMaterial(k).setBaseColorFactor(c).setMetallicFactor(m).setRoughnessFactor(r))
      .setAttribute('POSITION', acc('VEC3', new Float32Array(s.p.map((x) => x / 1000)))).setAttribute('NORMAL', acc('VEC3', new Float32Array(s.n))).setIndices(acc('SCALAR', new Uint32Array(idx))));
  }
  d.createScene().addChild(d.createNode(id).setMesh(mesh));
  await d.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  const f = path.join(out, id + '.glb'); await io.write(f, d); const kb = fs.statSync(f).size / 1024;
  const { colored, ...meta } = META[id], box = bb.getSize(new T.Vector3()).toArray().map((x) => Math.round(x));
  list.push({ id, name, ...meta, finishes: colored ? COLORS : [], size, box, origin, triangles: tris, kb: Math.round(kb) });
  console.log(id.padEnd(26), String(tris).padStart(6), kb.toFixed(1).padStart(6) + ' KB', 'flip', flipped, JSON.stringify(box));
}
fs.writeFileSync(path.join(site, 'fixtures.json'), `[\n${list.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`);
console.log('всего', list.reduce((a, x) => a + x.kb, 0).toFixed(0), 'KB');
