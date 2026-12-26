import type { Point } from '@/shared/api';

import type { Panel, Scheme } from '../model/types';

import { panelWidth } from './scheme-geometry';

export interface PlanSegment {
  panel: Panel;
  from: Point;
  to: Point;
  width: number;
  /** Направление стекла, радианы */
  direction: number;
  /** Петли и край открытой двери */
  door?: { hinge: Point; closed: Point; open: Point };
}

/** Вид сверху: на каждом стыке схема поворачивает на его угол */
export function schemePlan(scheme: Scheme): PlanSegment[] {
  let from: Point = [0, 0];
  let direction = 0;
  return scheme.panels.map((panel, i) => {
    const width = panelWidth(panel);
    const to: Point = [
      from[0] + Math.cos(direction) * width,
      from[1] + Math.sin(direction) * width,
    ];
    const segment: PlanSegment = { panel, from, to, width, direction };
    if (panel.kind === 'door') {
      const [hinge, closed] = panel.hinges === 'left' ? [from, to] : [to, from];
      const open: Point = [
        hinge[0] - Math.sin(direction) * width,
        hinge[1] + Math.cos(direction) * width,
      ];
      segment.door = { hinge, closed, open };
    }
    from = to;
    direction -= ((180 - (scheme.angles[i] || 180)) * Math.PI) / 180;
    return segment;
  });
}
