import { Color } from 'three';

import type { ZipFile } from '@/shared/lib/zip';

import type { Direction, PartView } from './part-view';

const SIZE = 1024;
const PROFILE_LENGTH = 100;
/** Матовый металл без бликов на ровном фоне: так форму видно лучше */
const METAL = { color: '#9ea3a9', roughness: 0.6 };
const BACKGROUND = '#eef0f2';

/** Первые четыре идут в порядке, который ждут генераторы по нескольким видам */
const VIEWS: [name: string, direction: Direction][] = [
  ['1-front', [0, 0, 1]],
  ['2-left', [-1, 0, 0]],
  ['3-back', [0, 0, -1]],
  ['4-right', [1, 0, 0]],
  ['5-top', [0, 1, 0.001]],
  ['6-bottom', [0, -1, 0.001]],
];

const DOOR_ANGLES = [45, 90, -90];

async function takeViews(view: PartView): Promise<ZipFile[]> {
  const { renderer, scene, camera } = view.stage;
  const { spec } = view;
  const files: ZipFile[] = [];

  const shoot = async (name: string, direction: Direction, flat = false) => {
    view.look(direction, flat);
    renderer.render(scene, camera);
    const blob = await new Promise<Blob | null>((resolve) => {
      renderer.domElement.toBlob(resolve, 'image/png');
    });
    files.push([`${name}.png`, new Uint8Array(await blob!.arrayBuffer())]);
  };

  for (const [name, direction] of VIEWS) await shoot(name, direction, true);
  await shoot('7-three-quarter', spec.photo);
  if (spec.swing) {
    const [min, max] = spec.range ?? [-90, 90];
    for (const angle of DOOR_ANGLES.filter((value) => value >= min && value <= max)) {
      view.turn(angle);
      await shoot(`door-${angle < 0 ? 'minus-' : ''}${Math.abs(angle)}`, spec.photo);
    }
  }
  return files;
}

/** Виды детали для архива. После съёмки сцена возвращается к тому, что было на экране */
export async function takeSnapshots(view: PartView): Promise<ZipFile[]> {
  view.stopSwing();
  const { renderer, scene, camera, orbit, metal, draw } = view.stage;
  const { angle, length, glassVisible, spec } = view;
  const before = {
    position: camera.position.clone(),
    target: orbit.target.clone(),
    roughness: metal.roughness,
    color: metal.color.clone(),
    pixelRatio: renderer.getPixelRatio(),
  };
  try {
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    camera.aspect = 1;
    scene.background = new Color(BACKGROUND);
    metal.roughness = METAL.roughness;
    metal.color.set(METAL.color);
    if (spec.profile) await view.setLength(PROFILE_LENGTH);
    view.showGlass(false);
    if (spec.swing) view.turn(0);
    return await takeViews(view);
  } finally {
    scene.background = null;
    metal.roughness = before.roughness;
    metal.color.copy(before.color);
    if (spec.profile) await view.setLength(length);
    view.showGlass(glassVisible);
    if (spec.swing) view.turn(angle);
    renderer.setPixelRatio(before.pixelRatio);
    view.resize();
    view.home();
    camera.position.copy(before.position);
    orbit.target.copy(before.target);
    orbit.update();
    draw();
  }
}
