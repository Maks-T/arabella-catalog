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

/** Модели появились позже снимка, без них фильтр «Только с 3D» сравнивается на тех же данных */
const LATER_MODELS = new Set(
  'A-321 A-606 A-615 A-722E A-B-ST-4213 A-DH-800E A-H-626 A-H-691 A-H-693 A-H-694 A-H-694S A-H-695 A-H-696 A-H-696S A-H-697 A-H-698 A-L-2401 A-L-2851 A-L-2852 A-PS-30 A-PS-58M A-SC-10-19 A-SC-10-22 A-SC-11-19 A-SC-11-22 A-SC-2A-19 A-SC-8-19 A-SC-8-22 A-SF-02B A-SF-09D A-SF-13D A-SGK-02 A-SGK-03 A-SH-S122 A-SK-01 A-SK-02 A-SK-04 A-SK-39 A-SK-40 A-SKR-39 A-SR-001S A-SR-95 A-T-35 A-Z-5103 A-Z-5512 A-Z-5515 A-Z-8411 AT-SK-01 AT-SK-09 AX-691 AX-696 AX-788'.split(
    ' '
  )
);

const readPublic = (file: string) => JSON.parse(readFileSync(`public/${file}`, 'utf8')) as unknown;

const levelCode = ({ level }: Pick<Note, 'level'>) => (level === 'error' ? 'er' : 'wa');
const notePair = (note: Pick<Note, 'level' | 'text'>) => [levelCode(note), note.text];
const round = (value: number) => Number(value.toFixed(3));

/** Результаты сняты со страницы до переноса на FSD: 80 случайных состояний */
describe('расчёты совпадают с прежней страницей', () => {
  let catalog: Catalog;

  beforeAll(() => {
    const models = Object.entries(readPublic('m3d/models.json') as Record<string, PartModel>);
    catalog = buildCatalog(
      readPublic('items.json') as Part[],
      readPublic('ui.json') as CatalogUi,
      Object.fromEntries(models.filter(([id]) => !LATER_MODELS.has(id)))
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
