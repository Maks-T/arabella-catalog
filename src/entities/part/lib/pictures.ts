import type { Catalog, Part } from '@/entities/catalog/@x/part';

/** Вид картинки: студия, без фона, исходная из PDF */
export type PictureKind = 'f' | 'a' | 'pdf';

export const PICTURE_TITLES: Record<PictureKind, string> = {
  f: 'Студия',
  a: 'Без фона',
  pdf: 'Из PDF',
};

const RENDERED = ['f', 'a'] as const;

/** Имя картинки в файле m3d/p<номер>.json */
export const pictureName = (part: Part, kind: 'f' | 'a') => part.id + (kind === 'f' ? '-f' : '');

/** Картинки детали: сначала снятые с модели, последней всегда исходная из PDF */
export function partPictures(catalog: Catalog, part: Part): PictureKind[] {
  const rendered = RENDERED.filter((kind) => catalog.models[part.id]?.pic?.includes(kind));
  return part.im.photo ? [...rendered, 'pdf'] : rendered;
}
