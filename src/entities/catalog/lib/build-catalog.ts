import { normalize } from '@/shared/lib/search';

import type { Catalog, CatalogUi, Part, PartModel } from '../model/types';

import { typeLabel } from './labels';

const searchText = (part: Part, typeLabels: Catalog['typeLabels']) =>
  normalize(
    [
      part.sku,
      part.name,
      part.section,
      part.material,
      typeLabel(part, typeLabels),
      part.finishes?.join(' '),
      part.description?.join(' '),
    ].join(' ')
  );

export const buildCatalog = (
  parts: Part[],
  ui: CatalogUi,
  models: Record<string, PartModel>
): Catalog => ({
  parts,
  byId: Object.fromEntries(parts.map((part) => [part.id, part])),
  searchIndex: Object.fromEntries(parts.map((part) => [part.id, searchText(part, ui.TL)])),
  types: ui.types,
  showers: ui.showers,
  finishCodes: ui.fin,
  finishes: ui.FL,
  typeLabels: ui.TL,
  models,
});
