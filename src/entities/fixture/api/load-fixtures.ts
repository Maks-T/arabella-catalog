import { getJson } from '@/shared/api';

import type { Fixture } from '../model/types';

const FOLDER = 'sanitary';

export const loadFixtures = () => getJson<Fixture[]>(`${FOLDER}/fixtures.json`);

export const modelUrl = ({ id }: Fixture) => `${FOLDER}/models/${id}.glb`;

/** Картинка снята с модели, у каждого цвета металла своя */
export const pictureUrl = ({ id, finishes }: Fixture, finish: string) =>
  `${FOLDER}/img/${finishes.includes(finish) ? `${id}-${finish}` : id}.webp`;
