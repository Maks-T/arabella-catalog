import { type KitComponent, type Part, partSummary, useCatalog } from '@/entities/catalog';
import { openPart, PartLink, PartRow } from '@/entities/part';
import { componentPhoto, type CurrentKit } from '@/entities/shower';
import { capitalize } from '@/shared/lib/format';
import { Button, Muted, Sku } from '@/shared/ui';

import s from './kit-parts.module.css';

function ComponentRow({ kit, component }: { kit: Part; component: KitComponent }) {
  const catalog = useCatalog();
  const { name, sku, qty, item_id: id } = component;
  const card = id ? catalog.byId[id] : undefined;
  const label = name ? capitalize(name) : sku;
  return (
    <PartRow
      photo={componentPhoto(catalog, kit, component)}
      photoAlt={name ?? sku ?? undefined}
      noPhoto="Без фото в PDF"
      partId={id}
      title={
        <>
          {label}
          {!!qty && <b> × {qty}</b>}
        </>
      }
      controls={id && <Button onClick={() => openPart(id)}>Чертёж</Button>}
    >
      {sku && name && (id ? <PartLink part={{ id, sku }} /> : <Sku>{sku}</Sku>)}
      {card && <Muted small>{[card.name, partSummary(card)].filter(Boolean).join(', ')}</Muted>}
    </PartRow>
  );
}

/** Состав проекта */
export function KitParts({ kit: { part, form } }: { kit: CurrentKit }) {
  const configuration = part.kit!.configurations.find((item) => item.form === form)!;
  return (
    <div>
      <h3 className={s.title}>
        Состав <Sku>{part.sku}</Sku>
      </h3>
      {configuration.components.map((component) => (
        <ComponentRow key={`${component.name}-${component.sku}`} kit={part} component={component} />
      ))}
    </div>
  );
}
