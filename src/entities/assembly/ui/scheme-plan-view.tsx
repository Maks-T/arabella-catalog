import type { Point } from '@/shared/api';

import { type PlanSegment, schemePlan } from '../lib/scheme-plan';
import type { Scheme } from '../model/types';

const ACCENT = '#2b5fc8';
const MARGIN = 230;
const WALL_HALF = 190;
const WALL_GAP = 30;

/** Отрезок стены поперёк стекла. side: -1 перед первым стеклом, 1 после последнего */
function WallView({ at, direction, side }: { at: Point; direction: number; side: 1 | -1 }) {
  const sin = Math.sin(direction);
  const cos = Math.cos(direction);
  const x = at[0] + side * cos * WALL_GAP;
  const y = at[1] + side * sin * WALL_GAP;
  return (
    <path
      d={`M${x - sin * WALL_HALF} ${y + cos * WALL_HALF}L${x + sin * WALL_HALF} ${y - cos * WALL_HALF}`}
      stroke="#8791a0"
      strokeWidth="50"
    />
  );
}

function SegmentView({ segment: { panel, from, to, width, door } }: { segment: PlanSegment }) {
  const isDoor = panel.kind === 'door';
  const sweep = panel.hinges === 'left' ? 1 : 0;
  return (
    <>
      <path
        d={`M${from.join(' ')}L${to.join(' ')}`}
        stroke={isDoor ? ACCENT : '#5b6472'}
        strokeWidth={isDoor ? 34 : 24}
      />
      {door && (
        <path
          d={`M${door.closed.join(' ')}A${width} ${width} 0 0 ${sweep} ${door.open.join(' ')}L${door.hinge.join(' ')}`}
          fill="none"
          stroke={ACCENT}
          strokeWidth="10"
          strokeDasharray="36 24"
        />
      )}
    </>
  );
}

/** План своей схемы, вид сверху */
export function SchemePlanView({ scheme }: { scheme: Scheme }) {
  const segments = schemePlan(scheme);
  const first = segments[0];
  const last = segments.at(-1)!;
  const points = segments.flatMap(({ from, to, door }) => [from, to, ...(door ? [door.open] : [])]);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const x = Math.min(...xs) - MARGIN;
  const y = Math.min(...ys) - MARGIN;

  return (
    <svg
      viewBox={`${x} ${y} ${Math.max(...xs) - x + MARGIN} ${Math.max(...ys) - y + MARGIN}`}
      role="img"
      aria-label="План своей схемы"
    >
      {segments.map((segment) => (
        <SegmentView key={segment.from.join()} segment={segment} />
      ))}
      {scheme.left === 'wall' && <WallView at={first.from} direction={first.direction} side={-1} />}
      {scheme.right === 'wall' && <WallView at={last.to} direction={last.direction} side={1} />}
    </svg>
  );
}
