// Сцена для картинок каталога: прозрачный фон, свет как в 3D-просмотре
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const METALS = { chrome: ['#e4e4e4', 0.1, 1], chrome_matte: ['#b9bdc1', 0.42, 1], black: ['#1e1f21', 0.55, 1], gold: ['#d9b048', 0.16, 1], bronze: ['#7a5636', 0.3, 1] };
const [W, H] = [480, 400];
const gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
gl.setPixelRatio(2); gl.setSize(W, H); gl.toneMapping = T.ACESFilmicToneMapping;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, W / H, 0.001, 50), metal = new T.MeshStandardMaterial();
scene.environment = new T.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.02).texture;
const sun = new T.DirectionalLight('#fff', 1.2); sun.position.set(-2, 3, 4); scene.add(sun);

window.shoot = async (glb, photo, finishes) => {
  const { scene: root } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(atob(glb), (c) => c.charCodeAt(0)).buffer, '');
  root.traverse((o) => { if (o.isMesh && o.material.name === 'metal') o.material = metal; });
  scene.add(root);
  const box = new T.Box3().setFromObject(root), center = box.getCenter(new T.Vector3()), dir = new T.Vector3(...photo).normalize();
  camera.position.copy(center).add(dir); camera.lookAt(center);
  const q = camera.quaternion.clone().invert(), ty = Math.tan((camera.fov * Math.PI) / 360), tx = ty * camera.aspect; let d = 0;
  for (let i = 0; i < 8; i++) { const p = new T.Vector3(...[0, 1, 2].map((a) => (i & (1 << a) ? box.max : box.min).getComponent(a))).sub(center).applyQuaternion(q); d = Math.max(d, p.z + Math.abs(p.x) / tx, p.z + Math.abs(p.y) / ty); }
  camera.position.copy(center).addScaledVector(dir, d * 1.06);
  const small = Object.assign(document.createElement('canvas'), { width: W, height: H }), ctx = small.getContext('2d');
  const out = (finishes.length ? finishes : ['chrome']).map((f) => {
    const [color, roughness, metalness] = METALS[f]; metal.color.set(color); metal.roughness = roughness; metal.metalness = metalness;
    gl.render(scene, camera); ctx.clearRect(0, 0, W, H); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(gl.domElement, 0, 0, W, H);
    return small.toDataURL('image/webp', 0.82).split(',')[1];
  });
  scene.remove(root); return out;
};
