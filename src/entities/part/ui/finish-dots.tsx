import { type Part, useCatalog } from '@/entities/catalog/@x/part';
import { ColorDot, ColorDots } from '@/shared/ui';

import { chooseFinish, switchableFinishes, usePartFinish } from '../model/finish-choice';

export const FinishDot = ({ finish }: { finish: string }) => (
  <ColorDot color={useCatalog().finishes[finish][1]} />
);

/** Цвета детали. Если есть картинки с модели, кружочки переключают цвет */
export function FinishDots({ part, onChoose }: { part: Part; onChoose?: () => void }) {
  const catalog = useCatalog();
  const current = usePartFinish(part);
  const switchable = switchableFinishes(catalog, part).length > 0;
  if (!part.furniture_type_ids?.length) return null;

  const choose = (finish: string) => {
    chooseFinish(part.id, finish);
    onChoose?.();
  };
  return (
    <ColorDots
      colors={part.furniture_type_ids.map((finish) => [finish, ...catalog.finishes[finish]])}
      value={current}
      onChoose={switchable ? choose : undefined}
    />
  );
}
