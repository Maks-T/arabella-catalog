import { create } from 'zustand';

import { loadCatalogFiles } from '../api/load-catalog';
import { buildCatalog } from '../lib/build-catalog';

import type { Catalog } from './types';

interface CatalogState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  progress: number;
  catalog?: Catalog;
  load: () => Promise<void>;
}

export const useCatalogStore = create<CatalogState>((set, get) => ({
  status: 'idle',
  progress: 0,
  async load() {
    if (get().status !== 'idle') return;
    set({ status: 'loading' });
    try {
      const { parts, ui, models } = await loadCatalogFiles((progress) => set({ progress }));
      set({ status: 'ready', catalog: buildCatalog(parts, ui, models) });
    } catch (error) {
      console.error(error);
      set({ status: 'error' });
    }
  },
}));

/** Каталог после загрузки: разделы показываются, только когда он готов */
export const useCatalog = () => useCatalogStore((state) => state.catalog)!;

export const getCatalog = () => useCatalogStore.getState().catalog!;
