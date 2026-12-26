import {
  ACESFilmicToneMapping,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Material,
  MeshStandardMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { METALS } from '../config/finishes';

export interface Stage {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  orbit: OrbitControls;
  metal: MeshStandardMaterial;
  glass: MeshStandardMaterial;
  /** Материалы погонных деталей по имени, остальное рисуется металлом */
  plastics: Partial<Record<string, Material>>;
  /** Просит кадр: сцена рисуется, только когда что-то меняется */
  draw: () => void;
  /** Вызывается после каждого кадра */
  afterDraw?: () => void;
}

/** Красит металл в цвет фурнитуры */
export function paintMetal({ metal, draw }: Stage, finish: string) {
  const { color, roughness, metalness = 1 } = METALS[finish] ?? METALS.chrome;
  metal.color.set(color);
  metal.roughness = roughness;
  metal.metalness = metalness;
  draw();
}

export interface GlassPaint {
  color: string;
  opacity: number;
  roughness: number;
  fluted?: boolean;
}

/** Одна полоса рифления: свет на выпуклой стороне, тень на вогнутой. Повторяется вдоль стекла */
function createRib() {
  const size = 32;
  const pixels = Uint8Array.from({ length: size * 4 }, (_, i) =>
    i % 4 === 3 ? 255 : 185 + 70 * Math.sin((2 * Math.PI * Math.floor(i / 4)) / size)
  );
  const rib = new DataTexture(pixels, size, 1);
  rib.wrapS = RepeatWrapping;
  rib.magFilter = LinearFilter;
  rib.minFilter = LinearMipmapLinearFilter;
  rib.generateMipmaps = true;
  rib.needsUpdate = true;
  return rib;
}

let rib: DataTexture | undefined;

/** Красит стекло. Полоса рифления занимает единицу развёртки по ширине */
export function paintGlass({ glass, draw }: Stage, paint: GlassPaint) {
  glass.color.set(paint.color);
  glass.opacity = paint.opacity;
  glass.roughness = paint.roughness;
  const map = paint.fluted ? (rib ??= createRib()) : null;
  if (glass.map !== map) {
    glass.map = map;
    glass.needsUpdate = true;
  }
  draw();
}

const createPlastics = () => ({
  crystal: new MeshStandardMaterial({
    color: '#a9ddd0',
    roughness: 0.03,
    transparent: true,
    opacity: 0.45,
    side: DoubleSide,
    depthWrite: false,
  }),
  magnet: new MeshStandardMaterial({ color: '#4b4c4e', roughness: 0.6 }),
  pvc_grey: new MeshStandardMaterial({ color: '#9aa0a6', roughness: 0.6 }),
  pvc: new MeshStandardMaterial({
    color: '#8c9df0',
    roughness: 0.25,
    transparent: true,
    opacity: 0.6,
    side: DoubleSide,
    depthWrite: false,
  }),
});

export function createStage(): Stage {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const scene = new Scene();
  scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.02).texture;
  const sun = new DirectionalLight('#fff', 1.2);
  sun.position.set(-2, 3, 4);
  scene.add(sun);

  const camera = new PerspectiveCamera(28, 1, 0.001, 20);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enableDamping = true;

  let frame = 0;
  const draw = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (orbit.update()) draw();
      renderer.render(scene, camera);
      stage.afterDraw?.();
    });
  };
  orbit.addEventListener('change', draw);

  const stage: Stage = {
    renderer,
    scene,
    camera,
    orbit,
    draw,
    metal: new MeshStandardMaterial({ metalness: 1 }),
    glass: new MeshStandardMaterial({
      color: '#8fd0cf',
      roughness: 0.05,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
    plastics: createPlastics(),
  };
  return stage;
}

let partStage: Stage | undefined;

/** Одна сцена на страницу: при открытии карточки она переезжает в неё */
export const getStage = () => (partStage ??= createStage());
