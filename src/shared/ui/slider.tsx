import { Slider as Radix } from 'radix-ui';

import s from './slider.module.css';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Как показать значение: «45°», «300 мм» */
  format: (value: number) => string;
  onChange: (value: number) => void;
}

export function Slider({ label, value, min, max, step = 1, format, onChange }: SliderProps) {
  return (
    <div className={s.field}>
      <span>{label}</span>
      <Radix.Root
        className={s.slider}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([next]) => onChange(next)}
      >
        <Radix.Track className={s.track}>
          <Radix.Range className={s.range} />
        </Radix.Track>
        <Radix.Thumb className={s.thumb} aria-label={label} aria-valuetext={format(value)} />
      </Radix.Root>
      <output>{format(value)}</output>
    </div>
  );
}
