import { ToggleGroup } from 'radix-ui';
import type { HTMLAttributes, ReactNode } from 'react';

import { cx } from '@/shared/lib/format';

import s from './choice.module.css';

type ChoiceOption<T extends string> = readonly [value: T, title: ReactNode];

interface ChoiceProps<T extends string> {
  options: readonly ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

/** Выбор одного из нескольких. Повторное нажатие выбор не снимает */
function Choice<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: ChoiceProps<T> & { className: string }) {
  return (
    <ToggleGroup.Root
      type="single"
      className={className}
      aria-label={label}
      value={value}
      onValueChange={(next) => next && onChange(next as T)}
    >
      {options.map(([id, title]) => (
        <ToggleGroup.Item key={id} value={id}>
          {title}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

export function Segmented<T extends string>(props: ChoiceProps<T>) {
  return <Choice {...props} className={s.segmented} />;
}

/** Ряд крупных кнопок выбора, на телефоне прокручивается */
export function ChipChoice<T extends string>(props: ChoiceProps<T>) {
  return <Choice {...props} className={s.chips} />;
}

/** Такой же ряд со своими кнопками внутри */
export function Chips({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx(s.chips, className)} {...props} />;
}
