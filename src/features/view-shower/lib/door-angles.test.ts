import { describe, expect, it } from 'vitest';

import { type AssemblyInput, showerLayout } from '@/entities/assembly';

import { type HingeRange, leafAxes, openAngles } from './door-angles';

const anglesOf = (baseId: number, range?: HingeRange) => {
  const layout = showerLayout({
    config: { doorWidth: '700', doorHeight: '2000' },
    assembly: { baseId },
  } as AssemblyInput);
  return [...openAngles(layout, leafAxes(layout.panels), () => range).values()];
};

const SWING = [1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 15, 16, 17, 19, 20, 21, 22];

describe('угол открытия дверей', () => {
  it.each(SWING)('тип %i: распашные двери без ограничений открываются на 90° наружу', (type) => {
    expect(anglesOf(type).map(Math.abs)).toEqual(anglesOf(type).map(() => 90));
  });

  it('дверь открывается не дальше хода петли', () => {
    expect(anglesOf(15, [-60, 5])).toEqual([-60]);
    expect(anglesOf(7, [-55, 55])).toEqual([-55, 55]);
  });

  it('дверь открывается внутрь, если петля наружу почти не ходит', () => {
    expect(anglesOf(15, [-5, 40])).toEqual([40]);
  });

  it('гармошка складывается внутрь, вторая петля поворачивается вдвое сильнее первой', () => {
    expect(anglesOf(18)).toEqual([45, -90]);
    expect(anglesOf(5)).toEqual([45, -90, -45, 90]);
  });
});
