import { describe, expect, it } from 'vitest';

import type { KitForm } from '@/entities/catalog';

import { SLIDING_SYSTEMS } from '../config/sliding-systems';

import { slidingLayout } from './sliding-layout';

const SIZE = { doorWidth: 700, doorHeight: 2000, glass: 8 };
const planOf = (id: string, form: KitForm) => slidingLayout(form, SLIDING_SYSTEMS[id]!, SIZE);

describe('раздвижные душевые', () => {
  it('ширина стёкол как в формулах PDF', () => {
    const [side] = planOf('A-S001-180', 'line').sides;
    expect(side.length).toBe(1400);
    expect(side.fixedSpan).toEqual([0, 720]);
    expect(side.doorSpan).toEqual([700, 1400]);
  });

  it.each(Object.keys(SLIDING_SYSTEMS))('%s: створка остаётся в проёме, ручка открыта', (id) => {
    for (const form of ['line', 'corner', 'ushaped'] as const) {
      for (const { doorSpan, fixedSpan, travel, length } of planOf(id, form).sides) {
        const [from, to] = doorSpan.map((edge) => edge + travel);
        expect(Math.abs(travel)).toBeGreaterThan(400);
        expect(from).toBeGreaterThan(0);
        expect(to).toBeLessThan(length);
        const open = travel < 0 ? to - fixedSpan[1] : fixedSpan[0] - from;
        expect(open).toBeGreaterThanOrEqual(110);
      }
    }
  });

  it('у угловой с одной створкой второе стекло боковое', () => {
    expect(planOf('A-S001-90', 'corner').sides).toHaveLength(1);
    expect(planOf('A-B-S-1', 'corner').sides).toHaveLength(2);
  });
});
