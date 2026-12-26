import { Trash2 } from 'lucide-react';

import { type ExtraPart, removeExtra, setExtraQuantity } from '@/entities/assembly';
import { codeOfFinish, partSummary, useCatalog } from '@/entities/catalog';
import { useConfiguration } from '@/entities/configuration';
import { PartLink, PartRow } from '@/entities/part';
import { IconButton, Muted, QuantityInput } from '@/shared/ui';

import s from './slot-row.module.css';

/** Деталь, добавленная в набор вручную */
export function ExtraRow({ extra: { id, qty } }: { extra: ExtraPart }) {
  const { byId, finishCodes } = useCatalog();
  const finish = useConfiguration((state) => state.finish);
  const part = byId[id];
  return (
    <PartRow
      photo={part.th}
      photoAlt={part.sku}
      partId={id}
      title={part.name}
      controls={
        <>
          <label>
            шт.
            <QuantityInput
              className={s.quantity}
              max={99}
              value={qty}
              aria-label={`Количество ${part.sku}`}
              onCommit={(value) => setExtraQuantity(id, value)}
            />
          </label>
          <IconButton icon={Trash2} label={`Убрать ${part.sku}`} onClick={() => removeExtra(id)} />
        </>
      }
    >
      <PartLink part={part}> {codeOfFinish(finishCodes, part, finish)}</PartLink>
      <Muted small>{partSummary(part)}</Muted>
    </PartRow>
  );
}
