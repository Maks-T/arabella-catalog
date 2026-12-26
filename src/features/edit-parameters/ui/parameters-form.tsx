import { useCatalog } from '@/entities/catalog';
import { useConfiguration } from '@/entities/configuration';
import { glassById, GLASSES, hasThickness, thicknessText } from '@/entities/glass';
import { capitalize } from '@/shared/lib/format';
import { Field, Muted, type Option, Select, SizeInput } from '@/shared/ui';

import s from './parameters-form.module.css';

const GLASS = ['5', '6', '8', '10', '12'].map((mm): Option => [mm, `${mm} мм`]);

const GLASS_TYPES = GLASSES.map(({ id, short }): Option => [id, capitalize(short)]);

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
  const { finish, glass, glassType, doorWidth, doorHeight } = useConfiguration();
  const type = glassById(glassType);
  return (
    <div className={s.form}>
      <Field label="Цвет фурнитуры" className={s.wide}>
        <Select
          options={Object.entries(finishes).map(([id, [name]]) => [id, name])}
          value={finish}
          onChange={(value) => setState({ finish: value })}
        />
      </Field>
      <Field label="Вид стекла" className={s.wide}>
        <Select
          options={GLASS_TYPES}
          value={type.id}
          onChange={(value) => setState({ glassType: value })}
        />
      </Field>
      <Field label="Толщина стекла" className={s.field}>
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
      {!hasThickness(type, glass) && (
        <Muted small className={s.hint}>
          {type.name}: бывает {thicknessText(type)}.
        </Muted>
      )}
    </div>
  );
}
