import { addExtra, extraParts, useAssembly } from '@/entities/assembly';
import {
  type Catalog,
  fitsGlass,
  groupById,
  matchesFinish,
  type Part,
  PART_GROUPS,
  useCatalog,
} from '@/entities/catalog';
import { type Configuration, useConfiguration } from '@/entities/configuration';
import { PartOption } from '@/entities/part';
import { searchWords } from '@/shared/lib/search';
import {
  Button,
  CardGrid,
  Checkbox,
  Dialog,
  DialogFooter,
  DialogHeader,
  Field,
  Muted,
  type Option,
  Select,
  showToast,
  TextInput,
} from '@/shared/ui';

import { closePicker, usePicker } from '../model/picker-store';

import s from './part-picker.module.css';

const GROUP_OPTIONS = PART_GROUPS.filter(({ id }) => id !== 'other').map(
  ({ id, title }): Option => [id, title]
);

function findParts(
  catalog: Catalog,
  config: Configuration,
  { group, query, fittingOnly }: { group: string; query: string; fittingOnly: boolean }
) {
  const words = searchWords(query);
  const { includes } = groupById(group);
  return catalog.parts.filter(
    (part) =>
      includes(part) &&
      words.every((word) => catalog.searchIndex[part.id].includes(word)) &&
      (!fittingOnly || (fitsGlass(part, config.glass) && matchesFinish(part, config.finish)))
  );
}

function addPart(part: Part) {
  addExtra(part.id);
  showToast(`${part.sku} добавлен`);
}

function PickerDialog() {
  const catalog = useCatalog();
  const config = useConfiguration();
  const assembly = useAssembly();
  const picker = usePicker();
  const parts = findParts(catalog, config, picker);
  const quantities = new Map(extraParts({ assembly }).map(({ id, qty }) => [id, qty]));
  const found = parts.length ? `Найдено: ${parts.length}` : 'Ничего не нашлось';

  return (
    <Dialog onClose={closePicker}>
      <DialogHeader title="Добавить деталь">
        <Muted>
          {found}. {catalog.finishes[config.finish][0]}, стекло {config.glass} мм. Нажмите на
          деталь, чтобы добавить.
        </Muted>
      </DialogHeader>
      <div className={s.body}>
        <div className={s.fields}>
          <Field label="Раздел">
            <Select
              options={GROUP_OPTIONS}
              value={picker.group}
              onChange={(group) => usePicker.setState({ group })}
            />
          </Field>
          <Field label="Артикул или название">
            <TextInput
              type="search"
              value={picker.query}
              onChange={(query) => usePicker.setState({ query })}
            />
          </Field>
          <Checkbox
            label="Только под выбранные цвет и стекло"
            checked={picker.fittingOnly}
            onChange={(fittingOnly) => usePicker.setState({ fittingOnly })}
          />
        </div>
        <CardGrid>
          {parts.map((part) => (
            <PartOption
              key={part.id}
              part={part}
              photoClassName={s.photo}
              onSelect={() => addPart(part)}
            >
              {quantities.has(part.id) && (
                <b className={s.added}>В наборе: {quantities.get(part.id)}</b>
              )}
            </PartOption>
          ))}
        </CardGrid>
      </div>
      <DialogFooter>
        <Button variant="primary" onClick={closePicker}>
          Готово
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/** Окно выбора детали из PDF для конструктора */
export function PartPicker() {
  const open = usePicker((state) => state.open);
  return open && <PickerDialog />;
}
