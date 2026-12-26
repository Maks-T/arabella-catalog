import { type Part, useCatalog } from '@/entities/catalog/@x/part';

import { switchableFinishes, usePartFinish } from '../model/finish-choice';

export const finishFilterId = (finish: string) => `f-${finish}`;

/** Фильтр, который красит хромовую картинку в выбранный цвет */
export function useTint(part: Part) {
  const catalog = useCatalog();
  const finish = usePartFinish(part);
  if (finish === 'chrome' || !switchableFinishes(catalog, part).length) return undefined;
  return { filter: `url(#${finishFilterId(finish)})` };
}
