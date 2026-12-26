import {
  AdditiveBlending,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  LineBasicMaterial,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  MultiplyBlending,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  type Texture,
  type WebGLRenderer,
} from 'three';

import type { GlassLook } from '@/entities/glass';

export interface GlassMaterials {
  /** Слои одной стороны стекла, по порядку */
  sides: Material[];
  edge: Material;
  line: LineBasicMaterial;
  none: Material;
}

const IOR = 1.52;

/** Высокие окна вокруг душевой: [угол, ширина, яркость]. Их отражения видны на стекле */
const WINDOWS: [angle: number, width: number, light: number][] = [
  [-160, 1.4, 5],
  [-125, 0.4, 4],
  [-95, 1.2, 5],
  [-64, 0.7, 5],
  [-54, 0.18, 4],
  [-30, 0.7, 6],
  [-19, 0.2, 5],
  [10, 1.1, 5],
  [22, 0.2, 4],
  [48, 1, 5],
  [84, 1.3, 5],
  [120, 0.4, 4],
  [140, 1.2, 5],
];
const DISTANCE = 6;

function createReflections(renderer: WebGLRenderer): Texture {
  const room = new Scene();
  room.background = new Color(0.3, 0.32, 0.35);
  for (const [angle, width, light] of WINDOWS) {
    const color = new Color(light, light, light);
    const window = new Mesh(new PlaneGeometry(width, 14), new MeshBasicMaterial({ color }));
    const turn = (angle * Math.PI) / 180;
    window.position.set(Math.sin(turn) * DISTANCE, 0, Math.cos(turn) * DISTANCE);
    window.lookAt(0, 0, 0);
    // Наклон отличает отражение от вертикальных стыков стёкол
    window.rotateZ(0.28);
    room.add(window);
  }
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(room, 0.006);
  generator.dispose();
  return texture;
}

const RIB_PIXELS = 64;

type Pixel = [r: number, g: number, b: number];

/** Полоса рифления повторяется вдоль стекла. pixel получает фазу от 0 до 2π */
function createRib(pixel: (phase: number) => Pixel) {
  const size = RIB_PIXELS;
  const pixels = new Uint8Array(size * 4);
  for (let i = 0; i < size; i++) pixels.set([...pixel((2 * Math.PI * i) / size), 255], i * 4);
  const rib = new DataTexture(pixels, size, 1);
  rib.wrapS = RepeatWrapping;
  rib.magFilter = LinearFilter;
  rib.minFilter = LinearMipmapLinearFilter;
  rib.generateMipmaps = true;
  rib.anisotropy = 8;
  rib.needsUpdate = true;
  return rib;
}

/** Наклон выпуклой линзы */
const ribNormal = (phase: number): Pixel => {
  const x = 0.45 * Math.sin(phase);
  return [128 + 127 * x, 128, 128 + 127 * Math.sqrt(1 - x * x)];
};

/** В ложбинке между линзами темнее: полосы видны и издалека, где наклон уже не различить */
const ribShade = (phase: number): Pixel => {
  const light = 255 - 80 * (0.5 - 0.5 * Math.cos(phase)) ** 3;
  return [light, light, light];
};

/**
 * Гладкое стекло из двух слоёв: первый умножает цвет того, что сзади, второй добавляет отражение.
 * Так видны и стёкла, стоящие друг за другом
 */
const smoothSides = (tint: string, envMap: Texture) => [
  new MeshBasicMaterial({
    color: tint,
    blending: MultiplyBlending,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  }),
  new MeshPhysicalMaterial({
    color: '#000',
    roughness: 0.02,
    ior: IOR,
    envMap,
    envMapIntensity: 0.17,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  }),
];

/** Матовое и рифлёное стекло размывает то, что за ним */
const diffusingSides = ({ tint, surface }: GlassLook, envMap: Texture) => [
  surface === 'frosted'
    ? new MeshPhysicalMaterial({
        color: tint,
        roughness: 0.5,
        transmission: 0.8,
        thickness: 0.02,
        ior: IOR,
        envMap,
        envMapIntensity: 1,
      })
    : new MeshPhysicalMaterial({
        color: tint,
        roughness: 0.2,
        transmission: 1,
        thickness: 0.06,
        ior: IOR,
        envMap,
        envMapIntensity: 0.25,
        normalMap: createRib(ribNormal),
        map: createRib(ribShade),
      }),
];

const cache = new Map<string, GlassMaterials>();
let reflections: Texture | undefined;

export function glassMaterials(look: GlassLook, renderer: WebGLRenderer): GlassMaterials {
  const key = JSON.stringify(look);
  const known = cache.get(key);
  if (known) return known;
  const envMap = (reflections ??= createReflections(renderer));
  const materials: GlassMaterials = {
    sides:
      look.surface === 'smooth' ? smoothSides(look.tint, envMap) : diffusingSides(look, envMap),
    edge: new MeshStandardMaterial({
      color: look.edge,
      roughness: 0.15,
      envMap,
      transparent: true,
      opacity: 0.85,
    }),
    line: new LineBasicMaterial({ color: look.edge, transparent: true, opacity: 0.55 }),
    none: new MeshBasicMaterial({ visible: false }),
  };
  cache.set(key, materials);
  return materials;
}
