import { create } from 'zustand';

import { persistFields } from '@/shared/lib/saved-state';

/** Параметры душевой, общие для разделов. Размеры хранятся так, как набраны */
export interface Configuration {
  finish: string;
  glass: string;
  doorWidth: string;
  doorHeight: string;
}

export const useConfiguration = create<Configuration>(() => ({
  finish: 'chrome',
  glass: '8',
  doorWidth: '700',
  doorHeight: '2000',
}));

persistFields(useConfiguration, {
  finish: 'pc',
  glass: 'pg',
  doorWidth: 'w',
  doorHeight: 'h',
});
