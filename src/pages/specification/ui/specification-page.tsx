import { Copy, Trash2 } from 'lucide-react';

import { useCatalog } from '@/entities/catalog';
import {
  checkSpecification,
  clearSpecification,
  type ProjectInfo,
  sourceText,
  updateProject,
  useSpecification,
} from '@/entities/specification';
import { copyParts } from '@/features/copy-parts';
import { ExportButtons } from '@/features/export-specification';
import { Actions, AnchorButton, Field, IconButton, Muted, Notes, TextInput } from '@/shared/ui';

import { CutoutList } from './cutout-list';
import { LinesTable } from './lines-table';

import s from './specification-page.module.css';

const PROJECT_FIELDS: [name: keyof ProjectInfo, label: string, maxLength: number][] = [
  ['name', 'Проект', 120],
  ['address', 'Адрес объекта', 200],
  ['author', 'Кто составил', 120],
];

const EmptySpecification = () => (
  <>
    <Muted className={s.empty}>Пока пусто. Выберите душевую или добавьте отдельные детали.</Muted>
    <Actions>
      <AnchorButton href="#showers">Выбрать душевую</AnchorButton>
    </Actions>
  </>
);

function FilledSpecification() {
  const catalog = useCatalog();
  const specification = useSpecification();
  const { lines, source, project } = specification;
  return (
    <>
      <div className={s.fields}>
        {PROJECT_FIELDS.map(([name, label, maxLength]) => (
          <Field key={name} label={label}>
            <TextInput
              maxLength={maxLength}
              value={project[name] ?? ''}
              onChange={(value) => updateProject({ [name]: value })}
            />
          </Field>
        ))}
      </div>
      <Muted>{sourceText(catalog, source)}</Muted>
      <Actions className={s.actions}>
        <ExportButtons />
        <IconButton icon={Copy} label="Скопировать список" onClick={() => void copyParts(lines)} />
        <IconButton icon={Trash2} label="Очистить спецификацию" onClick={clearSpecification} />
      </Actions>
      <Notes
        notes={checkSpecification(catalog, specification)}
        okText={
          source
            ? undefined
            : 'Стекло и вес проверяются, когда набор добавлен из «Душевых» или «Конструктора».'
        }
      />
      <LinesTable />
      <CutoutList />
    </>
  );
}

/** «Спецификация»: список деталей, проверка, вырезы и выгрузка */
export function SpecificationPage() {
  const isEmpty = useSpecification((state) => !state.lines.length);
  return (
    <section>
      <h2>Спецификация</h2>
      {isEmpty ? <EmptySpecification /> : <FilledSpecification />}
    </section>
  );
}
