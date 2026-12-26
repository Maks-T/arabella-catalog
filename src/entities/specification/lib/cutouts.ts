import type { Catalog, Part } from '@/entities/catalog/@x/specification';
import type { Sprite } from '@/shared/api';

import type { SpecificationLine } from '../model/types';

export interface Cutout {
  line: SpecificationLine;
  part: Part;
  drawing?: Sprite;
  text: string;
}

/** Группы, где без своего чертежа выреза годится чертёж детали */
const DRAWING_GROUPS = new Set(['shower_kit', 'shower_open_system', 'shower_clamp']);

const needsCutout = (part: Part) =>
  !!part.im.cutout ||
  !!part.cutout_holes_mm ||
  !!part.hole_in_glass_mm ||
  (DRAWING_GROUPS.has(part.group ?? '') && part.type !== 'clamp_no_cutout' && !!part.im.drawing);

function cutoutText(part: Part) {
  const noDrawing =
    part.group === 'shower_kit'
      ? 'смотрите чертёж комплекта'
      : 'отдельного чертежа выреза нет, показан чертёж детали';
  return (
    [
      part.cutout_holes_mm && `отверстия Ø ${part.cutout_holes_mm.join(', ')} мм`,
      part.hole_in_glass_mm && `отверстие в стекле ${part.hole_in_glass_mm} мм`,
      !part.im.cutout && noDrawing,
    ]
      .filter(Boolean)
      .join(', ') || 'размеры на чертеже'
  );
}

/** Обработка стекла для цеха: только то, что напечатано в каталоге */
export const glassCutouts = ({ byId }: Catalog, lines: SpecificationLine[]): Cutout[] =>
  lines
    .map((line) => ({ line, part: byId[line.id] }))
    .filter(({ part }) => needsCutout(part))
    .map(({ line, part }) => ({
      line,
      part,
      drawing: part.im.cutout ?? part.im.drawing,
      text: cutoutText(part),
    }));
