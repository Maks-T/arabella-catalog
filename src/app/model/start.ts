import { checkSavedAssembly } from '@/entities/assembly';
import { getCatalog, useCatalogStore } from '@/entities/catalog';
import { checkSavedShower } from '@/entities/shower';
import { checkSavedSpecification } from '@/entities/specification';
import { onNavigate } from '@/shared/lib/hash-route';

import { applyRoute } from './route';

/** Загружает каталог, сверяет с ним сохранённое и открывает раздел по адресу */
export async function startCatalog() {
  await useCatalogStore.getState().load();
  if (useCatalogStore.getState().status !== 'ready') return;
  const catalog = getCatalog();
  checkSavedShower(catalog);
  checkSavedAssembly(catalog);
  checkSavedSpecification(catalog);
  applyRoute();
  onNavigate(applyRoute);
}
