import { type TypeKit, useCatalog } from '@/entities/catalog';
import { Chips, Frame, Sku, Sprite } from '@/shared/ui';

import s from './kit-chips.module.css';

/** Проекты из PDF для выбранного типа */
export function KitChips({
  kits,
  currentId,
  onSelect,
}: {
  kits: TypeKit[];
  currentId: string;
  onSelect: (id: string) => void;
}) {
  const { byId } = useCatalog();
  return (
    <Chips className={s.chips} role="group" aria-label="Проекты из PDF">
      {kits.map(({ id }) => {
        const { sku, im } = byId[id];
        return (
          <button
            key={id}
            type="button"
            aria-pressed={id === currentId}
            onClick={() => onSelect(id)}
          >
            <Frame className={s.photo}>
              <Sprite sprite={im.photo ?? im.drawing} maxHeight={40} />
            </Frame>
            <Sku>{sku}</Sku>
          </button>
        );
      })}
    </Chips>
  );
}
