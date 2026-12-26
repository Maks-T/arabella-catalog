import { once } from '@/shared/lib/once';

import { getJson, request } from './http';
import type { PrintedDimensions, Profile } from './types';

export const sheetUrl = (name: string) => `img/${name}.webp`;

/** Лист картинок */
export const loadSheet = once(async (name: string) =>
  createImageBitmap(await (await request(sheetUrl(name))).blob())
);

/** Векторные чертежи листа: ключ «x_y», значение SVG */
export const loadVectors = once((sheet: string) =>
  getJson<Record<string, string>>(`vec/${sheet}.json`)
);

const loadModelPack = once((pack: number) => getJson<Record<string, string>>(`m3d/k${pack}.json`));

/** GLB отдельным файлом */
export const loadBinary = async (url: string) =>
  new Uint8Array(await (await request(url)).arrayBuffer());

/** GLB из файла, где модели лежат по 6 штук */
export async function loadModel(pack: number, file: string) {
  const models = await loadModelPack(pack);
  return Uint8Array.from(atob(models[file]), (char) => char.charCodeAt(0));
}

const loadPicturePack = once((pack: number) =>
  getJson<Record<string, string>>(`m3d/p${pack}.json`)
);

/** Картинка, снятая с 3D-модели */
export const loadPicture = async (pack: number, name: string) =>
  `data:image/webp;base64,${(await loadPicturePack(pack))[name]}`;

const loadProfiles = once((_: 'all') => getJson<Record<string, Profile>>('m3d/profiles.json'));

export const loadProfile = async (file: string) => (await loadProfiles('all'))[file];

const loadDimensions = once((_: 'all') => getJson<PrintedDimensions>('m3d/dims.json'));

export const loadPrintedDimensions = () => loadDimensions('all');
