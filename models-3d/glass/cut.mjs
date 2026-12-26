// Режет атлас 23 (10 стёкол, 5 × 2, фон прозрачный) на public/glass/<id>.webp.
// Нужен пакет sharp: node models-3d/glass/cut.mjs 23-без-фона.png
import path from 'node:path';

import sharp from 'sharp';

const ROWS = [
  ['id_1', 'id_3', 'id_5', 'id_6', 'id_10'],
  ['id_2', 'id_4', 'id_7', 'id_8', 'id_9'],
];
/** Слабее первого порога: дымка вокруг стекла, сильнее второго: само стекло */
const [HAZE, SOLID] = [90, 235];
/** Одинаковый холст, чтобы плитки стояли ровно */
const CANVAS = { width: 290, height: 440 };

const out = path.join(import.meta.dirname, '..', '..', 'public', 'glass');
const source = sharp(process.argv[2]).ensureAlpha();
const { data, info } = await source.raw().toBuffer({ resolveWithObject: true });
for (let i = 3; i < data.length; i += 4) {
  const share = (data[i] - HAZE) / (SOLID - HAZE);
  data[i] = Math.round(255 * Math.min(1, Math.max(0, share)));
}

const cell = { width: Math.floor(info.width / 5), height: info.height / 2 };
const raw = { width: info.width, height: info.height, channels: 4 };
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
for (const [row, ids] of ROWS.entries()) {
  for (const [column, id] of ids.entries()) {
    const box = { left: column * cell.width, top: row * cell.height, ...cell };
    const piece = await sharp(data, { raw }).extract(box).png().toBuffer();
    const glass = await sharp(piece)
      .trim({ background: clear, threshold: 1 })
      .toBuffer({ resolveWithObject: true });
    const [dx, dy] = [CANVAS.width - glass.info.width, CANVAS.height - glass.info.height];
    if (dx < 0 || dy < 0) throw new Error(`${id}: ${glass.info.width} × ${glass.info.height}`);
    await sharp(glass.data)
      .extend({
        left: Math.floor(dx / 2),
        right: Math.ceil(dx / 2),
        top: Math.floor(dy / 2),
        bottom: Math.ceil(dy / 2),
        background: clear,
      })
      .webp({ quality: 92, alphaQuality: 100 })
      .toFile(path.join(out, `${id}.webp`));
    console.log(id, glass.info.width, glass.info.height);
  }
}
