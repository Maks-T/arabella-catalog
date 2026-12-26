import { Images } from 'lucide-react';

import { useCatalog } from '@/entities/catalog';
import { PartCard } from '@/entities/part';
import {
  activeFilters,
  FilterFields,
  filterParts,
  GroupChips,
  resetFilter,
  showMore,
  usePartFilter,
} from '@/features/filter-parts';
import { openDrawings } from '@/features/view-drawings';
import { Button, CardGrid, FilterLayout, IconButton } from '@/shared/ui';

import s from './parts-page.module.css';

function foundText(found: number, query: string) {
  if (!found) return 'Ничего не нашлось. Сбросьте фильтры или измените запрос.';
  return `${query ? 'Найдено во всём каталоге: ' : 'Найдено: '}${found}`;
}

/** «Детали»: список с фильтрами */
export function PartsPage() {
  const catalog = useCatalog();
  const filter = usePartFilter();
  const parts = filterParts(catalog, filter);
  const withDrawing = parts.filter((part) => part.im.drawing);

  const showDrawings = () =>
    openDrawings(
      withDrawing.map((part) => ({ part, image: 'drawing' as const, title: part.name }))
    );

  return (
    <section>
      <GroupChips />
      <FilterLayout
        filters={<FilterFields />}
        active={activeFilters(catalog, filter)}
        onReset={resetFilter}
        found={foundText(parts.length, filter.query)}
        submitLabel={parts.length ? `Показать ${parts.length}` : 'Ничего не нашлось'}
        action={
          withDrawing.length > 0 && (
            <IconButton icon={Images} label="Смотреть чертежи" onClick={showDrawings} />
          )
        }
      >
        <CardGrid>
          {parts.slice(0, filter.shown).map((part) => (
            <PartCard key={part.id} part={part} />
          ))}
        </CardGrid>
        {parts.length > filter.shown && (
          <Button className={s.more} onClick={showMore}>
            Показать ещё
          </Button>
        )}
      </FilterLayout>
    </section>
  );
}
