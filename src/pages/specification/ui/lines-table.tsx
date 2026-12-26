import { Trash2 } from 'lucide-react';

import { finishTitle, useCatalog } from '@/entities/catalog';
import { PartLink } from '@/entities/part';
import {
  removeLine,
  type SpecificationLine,
  updateLine,
  useSpecification,
} from '@/entities/specification';
import { Frame, IconButton, Muted, QuantityInput, Sprite, TextInput } from '@/shared/ui';

import s from './lines-table.module.css';

function LineRow({ line, index }: { line: SpecificationLine; index: number }) {
  const { byId, finishCodes } = useCatalog();
  const { id, sku, name, code, qty, at, note } = line;
  return (
    <tr>
      <td className={s.photoCell}>
        <Frame className={s.photo}>
          <Sprite sprite={byId[id].th} maxHeight={56} alt={sku} />
        </Frame>
      </td>
      <td className={s.nameCell}>
        <PartLink part={line} />{' '}
        <Muted as="span" small>
          {finishTitle(finishCodes, code)}
        </Muted>
        <br />
        {name}
        {at && <Muted small>{at}</Muted>}
      </td>
      <td className={s.quantityCell}>
        <QuantityInput
          className={s.quantity}
          value={qty}
          max={Infinity}
          aria-label={`Количество ${sku}`}
          onCommit={(value) => updateLine(index, { qty: value })}
        />
      </td>
      <td className={s.noteCell}>
        <TextInput
          maxLength={200}
          value={note ?? ''}
          placeholder="Для монтажа"
          aria-label={`Примечание ${sku}`}
          onChange={(value) => updateLine(index, { note: value })}
        />
      </td>
      <td className={s.removeCell}>
        <IconButton icon={Trash2} label={`Убрать ${sku}`} onClick={() => removeLine(index)} />
      </td>
    </tr>
  );
}

export function LinesTable() {
  const lines = useSpecification((state) => state.lines);
  return (
    <table className={s.table}>
      <thead>
        <tr>
          <th>Фото</th>
          <th>Артикул и название</th>
          <th>Кол-во</th>
          <th>Примечание</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {lines.map((line, i) => (
          <LineRow key={`${line.id}-${line.code}`} line={line} index={i} />
        ))}
      </tbody>
    </table>
  );
}
