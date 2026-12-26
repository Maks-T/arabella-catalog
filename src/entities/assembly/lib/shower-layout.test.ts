import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import type { CatalogUi } from '@/entities/catalog/@x/assembly';

import type { AssemblyInput } from '../model/types';

import { anchorMatches, showerLayout } from './shower-layout';

const { types } = JSON.parse(readFileSync('public/ui.json', 'utf8')) as CatalogUi;

const layoutOf = (baseId: number) =>
  showerLayout({
    config: { doorWidth: '700', doorHeight: '2000' },
    assembly: { baseId },
  } as AssemblyInput);

describe('3D-план типовых душевых', () => {
  it.each(types.map((type) => [type.id, type.title, type] as const))(
    'тип %i, %s: у каждого узла набора есть место, лишних мест нет',
    (id, _, { slots }) => {
      const { anchors } = layoutOf(id);
      const places = Object.fromEntries(
        slots.map(({ slot }) => [slot, anchors.filter((item) => anchorMatches(item, slot)).length])
      );
      const expected = Object.fromEntries(
        // Уплотнитель считают хлыстами, а стык у гармошки один
        slots.map(({ slot, qty }) => [slot, slot === 'seal_magnetic' ? 1 : qty])
      );
      expect(places).toEqual(expected);
      expect(anchors.every((anchor) => slots.some(({ slot }) => anchorMatches(anchor, slot)))).toBe(
        true
      );
    }
  );
});
