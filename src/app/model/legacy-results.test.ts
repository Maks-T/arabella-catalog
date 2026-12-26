import { readFileSync } from 'node:fs';

import { beforeAll, describe, expect, it, vi } from 'vitest';

import { buildPlan, checkAssembly, planRows, useAssembly } from '@/entities/assembly';
import {
  buildCatalog,
  type Catalog,
  type CatalogUi,
  type Part,
  type PartModel,
} from '@/entities/catalog';
import { useConfiguration } from '@/entities/configuration';
import { checkKit, currentKit, useShower } from '@/entities/shower';
import {
  checkSpecification,
  glassCutouts,
  sourceText,
  useSpecification,
} from '@/entities/specification';
import { filterParts, usePartFilter } from '@/features/filter-parts';
import type { Note } from '@/shared/lib/note';
import { restoreState } from '@/shared/lib/saved-state';

import legacyResults from './legacy-results.json';

const readPublic = (file: string) => JSON.parse(readFileSync(`public/${file}`, 'utf8')) as unknown;

const levelCode = ({ level }: Pick<Note, 'level'>) => (level === 'error' ? 'er' : 'wa');
const notePair = (note: Pick<Note, 'level' | 'text'>) => [levelCode(note), note.text];
const round = (value: number) => Number(value.toFixed(3));

/** Результаты сняты со страницы до переноса на FSD: 80 случайных состояний */
describe('расчёты совпадают с прежней страницей', () => {
  let catalog: Catalog;

  beforeAll(() => {
    catalog = buildCatalog(
      readPublic('items.json') as Part[],
      readPublic('ui.json') as CatalogUi,
      readPublic('m3d/models.json') as Record<string, PartModel>
    );
  });

  it.each(legacyResults.map((result, i) => [i, result] as const))('состояние %i', (_, legacy) => {
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy.state) });
    restoreState();
    const config = useConfiguration.getState();
    const input = { catalog, config, assembly: useAssembly.getState() };
    const plan = buildPlan(input);

    expect(
      plan.map((item) => [
        item.number,
        item.slot.slot,
        item.part?.id ?? null,
        item.qty,
        item.skipped,
        item.options.map(({ id }) => id).join(' ').length,
        item.options.length,
        round(item.load),
        item.overloaded,
        item.slot.points.flat().map(round),
      ])
    ).toEqual(legacy.plan);
    expect(
      checkAssembly(input, plan).map((note) => [...notePair(note), note.node?.slot ?? null])
    ).toEqual(legacy.checks);
    expect(
      planRows(input, plan).map(({ part, code, qty, place }) => [part.id, code, qty, place])
    ).toEqual(legacy.rows);

    const kit = currentKit(catalog, useShower.getState());
    expect(kit.id).toBe(legacy.kit);
    expect(checkKit(catalog, kit, config).map(notePair)).toEqual(legacy.kitChecks);

    const specification = useSpecification.getState();
    expect(sourceText(catalog, specification.source)).toBe(legacy.source);
    expect(checkSpecification(catalog, specification).map(notePair)).toEqual(legacy.listChecks);
    expect(
      glassCutouts(catalog, specification.lines).map(({ part, text }) => [part.id, text])
    ).toEqual(legacy.cutouts);

    const found = filterParts(catalog, usePartFilter.getState()).map(({ id }) => id);
    expect([found.length, found.slice(0, 3)]).toEqual(legacy.found);
  });
});
