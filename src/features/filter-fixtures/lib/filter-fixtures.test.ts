import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import type { Fixture } from '@/entities/fixture';
import { parseParams } from '@/shared/lib/hash-route';

import { EMPTY_FIXTURE_FILTER, fixturesHash, readFixtureFilter } from '../model/filter-store';

import { availableValues, filterFixtures } from './filter-fixtures';

const fixtures = JSON.parse(readFileSync('public/sanitary/fixtures.json', 'utf8')) as Fixture[];
const COLORS = ['chrome', 'black'];
const read = (query: string) => readFixtureFilter(parseParams(query), COLORS);
const idsFor = (query: string) => filterFixtures(fixtures, read(query)).map(({ id }) => id);

describe('фильтры сантехники', () => {
  it('без фильтров показывает всё', () => {
    expect(idsFor('')).toHaveLength(fixtures.length);
  });

  it('внутри группы подходит любое значение, между группами все условия', () => {
    expect(idsFor('category=sink,bath&shape=round')).toEqual([
      'vanna-ovalnaya',
      'vanna-pristennaya',
      'rakovina-nakladnaya-kruglaya',
      'rakovina-napolnaya',
    ]);
  });

  it('ищет по названию, разделу и размеру', () => {
    expect(idsFor('q=1700')).toEqual(['vanna-ovalnaya', 'vanna-pryamougolnaya']);
    expect(idsFor(`q=${encodeURIComponent('унитаз бачком')}`)).toEqual(['unitaz-s-bachkom']);
  });

  it('отбрасывает незнакомое и собирает тот же адрес', () => {
    const filter = read('category=sink,car&finish=black,red&q=60');
    expect(filter).toEqual({
      ...EMPTY_FIXTURE_FILTER,
      category: ['sink'],
      finish: ['black'],
      query: '60',
    });
    expect(fixturesHash(filter)).toBe('sanitary?category=sink&finish=black&q=60');
  });

  it('предлагает только значения, которые что-то найдут', () => {
    expect([...availableValues(fixtures, read('category=bath'), 'mount')]).toEqual(['floor']);
  });
});
