import { existsSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { GLASSES, glassPicture } from '@/entities/glass';
import { parseParams } from '@/shared/lib/hash-route';

import { filterGlasses, glassesHash, readGlassFilter } from './filter-store';

describe('стёкла', () => {
  it('у каждого есть картинка', () => {
    const missing = GLASSES.filter((glass) => !existsSync(`public/${glassPicture(glass)}`));
    expect(missing).toEqual([]);
  });

  it('фильтр читается из адреса и собирается обратно', () => {
    const filter = readGlassFilter(parseParams('kind=fluted,car,frosted'));
    expect(filterGlasses(filter)).toHaveLength(5);
    expect(glassesHash(filter)).toBe('glass?kind=frosted,fluted');
    expect(filterGlasses(readGlassFilter({}))).toHaveLength(GLASSES.length);
  });
});
