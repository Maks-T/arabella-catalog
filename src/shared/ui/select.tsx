import { Check, ChevronDown } from 'lucide-react';
import { Select as Radix } from 'radix-ui';

import { cx } from '@/shared/lib/format';
import { useTouch } from '@/shared/lib/use-media-query';

import form from './form.module.css';
import s from './select.module.css';

export type Option = readonly [value: string, label: string];

interface SelectProps {
  options: readonly Option[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
  'aria-label'?: string;
}

/** На телефоне открывается системный список, с мышью свой */
export function Select({ options, value, onChange, className, ...props }: SelectProps) {
  const touch = useTouch();
  const control = cx(form.control, s.trigger, className);

  if (touch) {
    return (
      <span className={cx(s.native, className)}>
        <select
          className={control}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          {...props}
        >
          {options.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <ChevronDown size={18} aria-hidden="true" />
      </span>
    );
  }

  return (
    <Radix.Root value={value} onValueChange={onChange}>
      <Radix.Trigger className={control} {...props}>
        <Radix.Value />
        <Radix.Icon asChild>
          <ChevronDown size={18} />
        </Radix.Icon>
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content className={s.list} position="popper" sideOffset={4} collisionPadding={8}>
          <Radix.Viewport className={s.viewport}>
            {options.map(([id, label]) => (
              <Radix.Item key={id} value={id} className={s.item}>
                <Radix.ItemText>{label}</Radix.ItemText>
                <Radix.ItemIndicator className={s.indicator}>
                  <Check size={16} />
                </Radix.ItemIndicator>
              </Radix.Item>
            ))}
          </Radix.Viewport>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
