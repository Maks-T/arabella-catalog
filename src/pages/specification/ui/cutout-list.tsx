import { useCatalog } from '@/entities/catalog';
import { openPart } from '@/entities/part';
import { glassCutouts, useSpecification } from '@/entities/specification';
import { capitalize } from '@/shared/lib/format';
import { Muted, Sku, Sprite } from '@/shared/ui';

import s from './cutout-list.module.css';

/** Карта вырезов в стекле по деталям спецификации */
export function CutoutList() {
  const lines = useSpecification((state) => state.lines);
  const cutouts = glassCutouts(useCatalog(), lines);
  if (!cutouts.length) return null;
  return (
    <>
      <h2 className={s.title}>Вырезы в стекле для цеха</h2>
      <Muted className={s.hint}>
        Чертежи и размеры из каталога. Перед резкой сверьте их с поставщиком.
      </Muted>
      <div className={s.list}>
        {cutouts.map(({ line, part, drawing, text }) => (
          <button key={`${line.id}-${line.code}`} type="button" onClick={() => openPart(part.id)}>
            <span className={s.drawing}>
              <Sprite sprite={drawing} maxHeight={170} alt={`Вырез под ${part.sku}`} />
            </span>
            <span className={s.text}>
              <Sku className={s.sku}>{part.sku}</Sku> × {line.qty} шт.
              <br />
              {capitalize(text)}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
