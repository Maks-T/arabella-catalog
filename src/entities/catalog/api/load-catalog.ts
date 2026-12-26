import { getJson, getJsonWithProgress } from '@/shared/api';

import type { CatalogUi, Part, PartModel } from '../model/types';

/** items.json около 650 КБ: по этому числу считается ход загрузки */
const ITEMS_BYTES = 650_000;

export async function loadCatalogFiles(onProgress: (percent: number) => void) {
  const [ui, parts] = await Promise.all([
    getJson<CatalogUi>('ui.json'),
    getJsonWithProgress<Part[]>('items.json', (bytes) =>
      onProgress(Math.min(100, (bytes / ITEMS_BYTES) * 100))
    ),
  ]);
  // Без 3D-моделей каталог остаётся рабочим
  const models = await getJson<Record<string, PartModel>>('m3d/models.json').catch(() => ({}));
  return { ui, parts, models };
}
