import type { Part } from '@/entities/catalog';
import { loadSheet, type Sprite } from '@/shared/api';
import { findVector, releaseUrl, svgUrl } from '@/shared/lib/sprite-image';
import type { ZipFile } from '@/shared/lib/zip';

const DRAWING_PX = 2400;
/** Поле вокруг фото */
const PHOTO_MARGIN = 1.12;

/** PNG на белом фоне: генераторы 3D-моделей плохо понимают прозрачность */
async function paintPng(
  width: number,
  height: number,
  paint: (context: CanvasRenderingContext2D) => void
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  paint(context);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });
  if (!blob) throw new Error('png');
  return new Uint8Array(await blob.arrayBuffer());
}

/** Фото: квадрат на белом фоне, пиксели из PDF без увеличения */
async function photoFile([sheet, x, y, width, height]: Sprite) {
  const image = await loadSheet(sheet);
  const side = Math.round(Math.max(width, height) * PHOTO_MARGIN);
  const left = Math.round((side - width) / 2);
  const top = Math.round((side - height) / 2);
  return paintPng(side, side, (context) =>
    context.drawImage(image, x, y, width, height, left, top, width, height)
  );
}

/** Чертёж: исходный вектор и крупный PNG. Если вектора нет, остаётся картинка */
async function drawingFiles(name: string, sprite: Sprite): Promise<ZipFile[]> {
  const [sheet, x, y, width, height] = sprite;
  const svg = await findVector(sprite);
  if (!svg) {
    const image = await loadSheet(sheet);
    const png = await paintPng(width, height, (context) =>
      context.drawImage(image, x, y, width, height, 0, 0, width, height)
    );
    return [[`${name}.png`, png]];
  }

  const scale = DRAWING_PX / Math.max(width, height);
  const large = { width: Math.round(width * scale), height: Math.round(height * scale) };
  const url = svgUrl(
    svg.replace(
      /(<svg[^>]*?) width="[^"]*" height="[^"]*"/,
      `$1 width="${large.width}" height="${large.height}"`
    )
  );
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const png = await paintPng(large.width, large.height, (context) =>
      context.drawImage(image, 0, 0, large.width, large.height)
    );
    return [
      [`${name}.svg`, new TextEncoder().encode(svg)],
      [`${name}.png`, png],
    ];
  } finally {
    releaseUrl(url);
  }
}

/** Все фото и чертежи детали */
export async function partPictureFiles(part: Part, folder = ''): Promise<ZipFile[]> {
  const files: ZipFile[] = [];
  if (part.im.photo) files.push([`${folder}photo/1.png`, await photoFile(part.im.photo)]);
  for (const [i, [, sprite]] of part.ex.entries()) {
    if (sprite) files.push([`${folder}photo/${i + 2}.png`, await photoFile(sprite)]);
  }
  for (const kind of ['drawing', 'cutout', 'profiles'] as const) {
    const sprite = part.im[kind];
    if (sprite) files.push(...(await drawingFiles(`${folder}drawings/${kind}`, sprite)));
  }
  return files;
}
