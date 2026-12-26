import type { Part } from '@/entities/catalog';

/** У этих артикулов на месте выреза в PDF другой рисунок */
const WRONG_CUTOUTS = new Set(['A-P-016', 'A-B-ST-4203']);

/** Чертёж одного стекла, без детали */
export const glassCutout = ({ id, im }: Part) => (WRONG_CUTOUTS.has(id) ? undefined : im.cutout);
