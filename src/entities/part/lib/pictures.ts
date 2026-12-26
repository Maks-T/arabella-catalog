import type { Catalog, Part } from '@/entities/catalog/@x/part';

/** Вид картинки: на камне (главная), студия, без фона, исходная из PDF */
export type PictureKind = 's' | 'f' | 'a' | 'pdf';
/** Картинки, снятые с модели. Лежат в m3d/p<номер>.json */
export type RenderedKind = Exclude<PictureKind, 'pdf'>;

export const PICTURE_TITLES: Record<PictureKind, string> = {
  s: 'На камне',
  f: 'Студия',
  a: 'Без фона',
  pdf: 'Из PDF',
};

const RENDERED = ['s', 'f', 'a'] as const;

const SUFFIX: Record<RenderedKind, string> = { s: '-s', f: '-f', a: '' };

/** Имя картинки в файле m3d/p<номер>.json */
export const pictureName = (part: Part, kind: RenderedKind) => part.id + SUFFIX[kind];

/** Картинки детали: сначала снятые с модели, последней всегда исходная из PDF */
export function partPictures(catalog: Catalog, part: Part): PictureKind[] {
  const rendered = RENDERED.filter((kind) => catalog.models[part.id]?.pic?.includes(kind));
  return part.im.photo ? [...rendered, 'pdf'] : rendered;
}
