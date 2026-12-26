import { useCatalog } from '@/entities/catalog';
import { useConfiguration } from '@/entities/configuration';
import { Field, type Option, Select, SizeInput } from '@/shared/ui';

import s from './parameters-form.module.css';

const GLASS = ['5', '6', '8', '10', '12'].map((mm): Option => [mm, `${mm} мм`]);

const { setState } = useConfiguration;

/** Цвет, стекло и створка, общие для «Душевых» и «Конструктора» */
export function ParametersForm({
  showWidth = true,
  showHeight = true,
  heightLabel = 'Высота створки, мм',
}: {
  showWidth?: boolean;
  showHeight?: boolean;
  heightLabel?: string;
}) {
  const { finishes } = useCatalog();
  const { finish, glass, doorWidth, doorHeight } = useConfiguration();
  return (
    <div className={s.form}>
      <Field label="Цвет фурнитуры" className={s.field}>
        <Select
          options={Object.entries(finishes).map(([id, [name]]) => [id, name])}
          value={finish}
          onChange={(value) => setState({ finish: value })}
        />
      </Field>
      <Field label="Стекло" className={s.field}>
        <Select options={GLASS} value={glass} onChange={(value) => setState({ glass: value })} />
      </Field>
      {showWidth && (
        <Field label="Ширина створки, мм" className={s.field}>
          <SizeInput
            min={200}
            max={1500}
            value={doorWidth}
            onChange={(value) => setState({ doorWidth: value })}
          />
        </Field>
      )}
      {showHeight && (
        <Field label={heightLabel} className={s.field}>
          <SizeInput
            min={500}
            max={3000}
            value={doorHeight}
            onChange={(value) => setState({ doorHeight: value })}
          />
        </Field>
      )}
    </div>
  );
}
