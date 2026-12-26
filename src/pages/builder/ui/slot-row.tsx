import { ChevronDown, ChevronUp } from 'lucide-react';
import type { Ref } from 'react';

import {
  type PlanItem,
  selectPart,
  setQuantity,
  toggleSkipped,
  toggleSlot,
} from '@/entities/assembly';
import { codeOfFinish, type Part, partSummary, typeLabel, useCatalog } from '@/entities/catalog';
import { useConfiguration } from '@/entities/configuration';
import { PartLink, PartRow } from '@/entities/part';
import {
  Button,
  Frame,
  LinkButton,
  Muted,
  NumberBadge,
  QuantityInput,
  Sku,
  Sprite,
  Warning,
} from '@/shared/ui';

import s from './slot-row.module.css';

function SlotOptions({ item }: { item: PlanItem }) {
  const { typeLabels } = useCatalog();
  const captionOf = (part: Part) => {
    if (part.max_door_weight_kg) return `до ${part.max_door_weight_kg} кг`;
    return part.type === 'kit' ? 'готовая штанга' : typeLabel(part, typeLabels);
  };
  return (
    <div className={s.options}>
      {item.options.map((part) => (
        <button
          key={part.id}
          type="button"
          aria-pressed={part === item.part}
          onClick={() => selectPart(item.key, part.id)}
        >
          <Frame className={s.photo}>
            <Sprite sprite={part.th} maxHeight={82} alt={part.sku} />
          </Frame>
          <span className={s.caption}>
            <Sku>{part.sku}</Sku>
            <br />
            {captionOf(part)}
          </span>
        </button>
      ))}
    </div>
  );
}

function SlotPart({ item, open }: { item: PlanItem; open: boolean }) {
  const { finishCodes } = useCatalog();
  const finish = useConfiguration((state) => state.finish);
  const { part, skipped, slot } = item;
  if (skipped) return <Muted>Исключено из набора</Muted>;
  if (!part) return <Warning>В этом цвете и для такого стекла в каталоге ничего нет.</Warning>;
  return (
    <>
      <PartLink part={part}> {codeOfFinish(finishCodes, part, finish)}</PartLink>
      <Muted small>{[part.name, partSummary(part)].filter(Boolean).join(', ')}</Muted>
      {slot.recommended && open && <Muted small>Рекомендация, проверьте на проекте.</Muted>}
    </>
  );
}

function SlotControls({ item, open }: { item: PlanItem; open: boolean }) {
  const { key, slot, part, skipped, qty, options } = item;
  return (
    <>
      {!skipped && part && (
        <Button
          icon={open ? ChevronUp : ChevronDown}
          aria-expanded={open}
          onClick={() => toggleSlot(slot.slot)}
        >
          {open ? 'Свернуть' : `Варианты: ${options.length}`}
        </Button>
      )}
      {!skipped && open && (
        <label>
          шт.
          <QuantityInput
            className={s.quantity}
            max={99}
            value={qty}
            aria-label={`Количество: ${slot.label}`}
            onCommit={(value) => setQuantity(key, value, slot.qty)}
          />
        </label>
      )}
      {(skipped || open || !part) && (
        <LinkButton className={s.skip} onClick={() => toggleSkipped(key)}>
          {skipped ? 'Вернуть' : 'Не нужно'}
        </LinkButton>
      )}
    </>
  );
}

/** Узел набора: подобранная деталь, а в открытом виде варианты и количество */
export function SlotRow({
  ref,
  item,
  open,
}: {
  ref?: Ref<HTMLDivElement>;
  item: PlanItem;
  open: boolean;
}) {
  const { part, skipped, number, slot, qty, options } = item;
  return (
    <>
      <PartRow
        ref={ref}
        photo={part?.th}
        photoAlt={part?.sku}
        noPhoto={part ? undefined : 'Нет'}
        partId={part?.id}
        open={open}
        off={skipped}
        title={
          <>
            <NumberBadge className={s.number}>{number}</NumberBadge>
            {slot.label}
            {!skipped && <b> × {qty}</b>}
          </>
        }
        controls={<SlotControls item={item} open={open} />}
      >
        <SlotPart item={item} open={open} />
      </PartRow>
      {open && !skipped && options.length > 1 && <SlotOptions item={item} />}
    </>
  );
}
