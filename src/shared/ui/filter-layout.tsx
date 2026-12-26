import { SlidersHorizontal, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { NARROW_SCREEN, useMediaQuery } from '@/shared/lib/use-media-query';

import { Button, LinkButton } from './button';
import { Dialog, DialogFooter, DialogHeader } from './dialog';
import { Checkbox } from './form';
import { Muted } from './text';

import s from './filter-layout.module.css';

export interface ActiveFilter {
  key: string;
  label: string;
  onRemove: () => void;
}

interface FilterLayoutProps {
  /** Группы фильтров. На широком экране стоят слева, на телефоне выезжают снизу */
  filters: ReactNode;
  active: ActiveFilter[];
  onReset: () => void;
  /** «Найдено: 24» */
  found: string;
  /** Подпись главной кнопки в шторке: «Показать 24» */
  submitLabel: string;
  action?: ReactNode;
  children: ReactNode;
}

const ActiveFilters = ({ active, onReset }: Pick<FilterLayoutProps, 'active' | 'onReset'>) => (
  <div className={s.active}>
    {active.map(({ key, label, onRemove }) => (
      <button key={key} type="button" aria-label={`Убрать фильтр: ${label}`} onClick={onRemove}>
        {label}
        <X size={15} aria-hidden="true" />
      </button>
    ))}
    <LinkButton onClick={onReset}>Сбросить всё</LinkButton>
  </div>
);

/** Каталог с фильтрами: общий вид для всех каталогов сайта */
export function FilterLayout(props: FilterLayoutProps) {
  const { filters, active, onReset, found, submitLabel, action, children } = props;
  const narrow = useMediaQuery(NARROW_SCREEN);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className={s.layout}>
      {!narrow && (
        <aside className={s.side} aria-label="Фильтры">
          {filters}
        </aside>
      )}
      <div>
        <div className={s.bar}>
          {narrow && (
            <Button icon={SlidersHorizontal} onClick={() => setOpen(true)}>
              Фильтры{active.length > 0 && `: ${active.length}`}
            </Button>
          )}
          <Muted className={s.found} aria-live="polite">
            {found}
          </Muted>
          {action}
        </div>
        {active.length > 0 && <ActiveFilters active={active} onReset={onReset} />}
        {children}
      </div>
      {narrow && open && (
        <Dialog onClose={close}>
          <DialogHeader title="Фильтры" />
          <div className={s.sheet}>{filters}</div>
          <DialogFooter>
            {active.length > 0 && <Button onClick={onReset}>Сбросить</Button>}
            <Button variant="primary" onClick={close}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </Dialog>
      )}
    </div>
  );
}

interface FilterGroupProps {
  title: string;
  options: readonly (readonly [value: string, label: ReactNode])[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
}

/** Длинный список сначала свёрнут */
const SHORT_LIST = 8;

/** Группа галочек: внутри группы подходит любое из отмеченного */
export function FilterGroup({ title, options, selected, onChange }: FilterGroupProps) {
  const [expanded, setExpanded] = useState(false);
  if (!options.length) return null;
  // Отмеченное остаётся на виду и в свёрнутом списке
  const shown = options.filter(
    ([value], i) => expanded || i < SHORT_LIST || selected.includes(value)
  );
  const hidden = options.length - shown.length;
  const toggle = (value: string, on: boolean) =>
    onChange(on ? [...selected, value] : selected.filter((item) => item !== value));

  return (
    <fieldset className={s.group}>
      <legend>{title}</legend>
      {shown.map(([value, label]) => (
        <Checkbox
          key={value}
          label={label}
          checked={selected.includes(value)}
          onChange={(on) => toggle(value, on)}
        />
      ))}
      {hidden > 0 && <LinkButton onClick={() => setExpanded(true)}>Ещё {hidden}</LinkButton>}
    </fieldset>
  );
}
