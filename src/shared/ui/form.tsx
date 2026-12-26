import { Check } from 'lucide-react';
import { Checkbox as RadixCheckbox } from 'radix-ui';
import { type InputHTMLAttributes, type ReactNode, useEffect, useRef } from 'react';

import { clampQuantity, cx } from '@/shared/lib/format';

import s from './form.module.css';

export function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cx(s.field, className)}>
      {label}
      {children}
    </label>
  );
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  onChange: (value: string) => void;
};

export function TextInput({ onChange, className, ...props }: InputProps) {
  return (
    <input
      className={cx(s.control, className)}
      autoComplete="off"
      onChange={(event) => onChange(event.target.value)}
      {...props}
    />
  );
}

/** Размер в мм: хранится так, как набран, чтобы не мешать вводу */
export function SizeInput(props: InputProps) {
  return <TextInput type="number" inputMode="numeric" {...props} />;
}

interface QuantityInputProps {
  value: number;
  onCommit: (value: number) => void;
  max?: number;
  className?: string;
  'aria-label': string;
}

/** Количество применяется по окончании ввода: событие change браузера, а не каждая цифра */
export function QuantityInput({ value, onCommit, max, className, ...props }: QuantityInputProps) {
  const input = useRef<HTMLInputElement>(null);
  const commit = useRef(onCommit);

  useEffect(() => {
    commit.current = onCommit;
  }, [onCommit]);

  useEffect(() => {
    const element = input.current!;
    const onChange = () => {
      const next = clampQuantity(element.value, max);
      element.value = String(next);
      commit.current(next);
    };
    element.addEventListener('change', onChange);
    return () => element.removeEventListener('change', onChange);
  }, [max]);

  useEffect(() => {
    input.current!.value = String(value);
  }, [value]);

  return (
    <input
      ref={input}
      className={cx(s.control, className)}
      type="number"
      min={1}
      max={max}
      inputMode="numeric"
      defaultValue={value}
      {...props}
    />
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={s.checkbox}>
      <RadixCheckbox.Root
        className={s.box}
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
      >
        <RadixCheckbox.Indicator className={s.mark}>
          <Check size={16} strokeWidth={3} />
        </RadixCheckbox.Indicator>
      </RadixCheckbox.Root>
      {label}
    </label>
  );
}
