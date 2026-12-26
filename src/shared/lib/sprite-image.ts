import { loadSheet, loadVectors, type Sprite } from '@/shared/api';

export interface RasterImage {
  url: string;
  width: number;
  height: number;
}

/** Вырезает картинку с листа на белый фон, большая сторона не длиннее max */
export async function cropSprite(sprite: Sprite, max: number): Promise<RasterImage> {
  const [sheet, x, y, width, height] = sprite;
  const image = await loadSheet(sheet);
  const scale = Math.min(1, max / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height);
  return { url: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
}

export async function findVector([sheet, x, y]: Sprite) {
  try {
    return (await loadVectors(sheet))[`${x}_${y}`] as string | undefined;
  } catch {
    return undefined;
  }
}

export const svgUrl = (svg: string) =>
  URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));

/** Адрес чертежа: вектор, а если его нет, картинка с листа */
export async function drawingUrl(sprite: Sprite) {
  const svg = await findVector(sprite);
  return svg ? svgUrl(svg) : (await cropSprite(sprite, 2000)).url;
}

/** Освобождает адрес, если он временный */
export const releaseUrl = (url: string) => {
  if (url.startsWith('blob:')) URL.revokeObjectURL(url);
};
