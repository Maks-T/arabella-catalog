import type { MouseEvent } from 'react';

import { cx } from '@/shared/lib/format';

import s from './color-choice.module.css';

type ColorOption = readonly [id: string, name: string, color: string];

export const ColorDot = ({ color }: { color: string }) => (
  <span className={s.dot} style={{ background: color }} />
);

/** Кружочки цветов на плитке. С onChoose переключают цвет, не открывая карточку */
export function ColorDots({
  colors,
  value,
  onChoose,
}: {
  colors: readonly ColorOption[];
  value?: string;
  onChoose?: (id: string) => void;
}) {
  const choose = (id: string) => (event: MouseEvent) => {
    event.stopPropagation();
    onChoose?.(id);
  };
  return (
    <span className={cx(s.dots, onChoose && s.switchable)}>
      {colors.map(([id, name, color]) => (
        <span
          key={id}
          className={s.dot}
          title={name}
          style={{ background: color }}
          data-on={(onChoose && id === value) || undefined}
          onClick={onChoose && choose(id)}
        />
      ))}
    </span>
  );
}

/** Выбор цвета кнопками с названием */
export const ColorSwitch = ({
  colors,
  value,
  onChange,
}: {
  colors: readonly ColorOption[];
  value?: string;
  onChange: (id: string) => void;
}) => (
  <div className={s.switch} role="group" aria-label="Цвет">
    {colors.map(([id, name, color]) => (
      <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>
        <ColorDot color={color} />
        {name}
      </button>
    ))}
  </div>
);
