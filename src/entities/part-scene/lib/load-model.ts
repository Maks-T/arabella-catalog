import { type Material, Mesh, type Object3D } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import type { PartModel } from '@/entities/catalog/@x/part-scene';
import { loadBinary, loadModel } from '@/shared/api';
import { once } from '@/shared/lib/once';

import type { Stage } from './stage';

const packs = new Map<string, number>();

const parseScene = async ({ buffer }: Uint8Array<ArrayBuffer>) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return (await loader.parseAsync(buffer, '')).scene;
};

const loadScene = once(async (file: string) => parseScene(await loadModel(packs.get(file)!, file)));

const loadSceneByUrl = once(async (url: string) => parseScene(await loadBinary(url)));

function dress(scene: Object3D, stage: Stage) {
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const mesh = node as Mesh;
    // Общий металл без имени, поэтому после первой замены деталь узнаём по пометке
    mesh.userData.metal ??= (mesh.material as Material).name.startsWith('metal');
    if (mesh.userData.metal) mesh.material = stage.metal;
  });
  return scene;
}

/** Модель из GLB. Металл общий для всех деталей, чтобы менять покрытие */
export async function loadPartScene({ file, k, url }: PartModel, stage: Stage) {
  packs.set(file, k);
  const scene = await (url ? loadSceneByUrl(url) : loadScene(file));
  return dress(scene.clone(true), stage);
}
