import { type CSSProperties, useState } from 'react';

import {
  type AssemblyInput,
  baseType,
  isOwnScheme,
  type PlanItem,
  SchemeElevation,
  schemeGeometry,
  SchemePlanView,
} from '@/entities/assembly';
import { ShowerViewer } from '@/features/view-shower';
import { sheetUrl } from '@/shared/api';
import { cx } from '@/shared/lib/format';
import { Segmented, Stage } from '@/shared/ui';

import s from './scheme-stage.module.css';

interface SlotNodeProps {
  item: PlanItem;
  /** Первая точка узла с номером, остальные маленькие */
  main: boolean;
  open: boolean;
  onSelect: (slot: string) => void;
  style?: CSSProperties;
}

function SlotNode({ item, main, open, onSelect, style }: SlotNodeProps) {
  const { slot, part, skipped, number } = item;
  return (
    <button
      type="button"
      className={cx(
        s.node,
        !main && s.secondary,
        open && s.open,
        skipped && s.skipped,
        !skipped && !part && s.missing
      )}
      style={style}
      title={part && !skipped ? `${slot.label}, ${part.sku}` : slot.label}
      aria-label={main ? `Узел ${number}: ${slot.label}` : undefined}
      aria-hidden={main ? undefined : true}
      tabIndex={main ? undefined : -1}
      onClick={() => onSelect(slot.slot)}
    >
      {main && number}
    </button>
  );
}

interface SchemeProps {
  input: AssemblyInput;
  plan: PlanItem[];
  onNodeSelect: (slot: string) => void;
}

/** Плоская схема с узлами. У своей схемы рядом план */
function Drawing({ input, plan, onNodeSelect }: SchemeProps) {
  const { assembly, config } = input;
  const type = baseType(input);
  const own = isOwnScheme(input);
  const view = schemeGeometry(assembly.scheme, config.doorHeight);
  const style = own ? { '--ratio': view.viewWidth / view.viewHeight } : undefined;

  return (
    <div className={cx(s.drawing, own && s.double)}>
      <div className={s.scheme} style={style as CSSProperties | undefined}>
        {own ? (
          <SchemeElevation scheme={assembly.scheme} height={config.doorHeight} />
        ) : (
          <img src={sheetUrl(`n${type.id}`)} alt={`Схема: ${type.title}`} />
        )}
        {plan.flatMap((item) =>
          item.slot.points.map(([x, y], i) => (
            <SlotNode
              key={`${item.key}-${x}-${y}`}
              item={item}
              main={i === 0}
              open={assembly.openSlot === item.slot.slot}
              style={{ left: `${x}%`, top: `${y}%` }}
              onSelect={onNodeSelect}
            />
          ))
        )}
      </div>
      {own && (
        <div className={s.plan}>
          <SchemePlanView scheme={assembly.scheme} />
        </div>
      )}
    </div>
  );
}

type ViewMode = 'scheme' | '3d';

const MODES: [ViewMode, string][] = [
  ['scheme', 'Схема'],
  ['3d', '3D'],
];

/** Душевая с узлами: плоская схема или 3D-вид */
export function SchemeStage(props: SchemeProps) {
  const { input, plan, onNodeSelect } = props;
  const [mode, setMode] = useState<ViewMode>('scheme');
  return (
    <Stage
      areaClassName={cx(mode === '3d' && s.scene)}
      bar={<Segmented label="Вид душевой" options={MODES} value={mode} onChange={setMode} />}
    >
      {mode === 'scheme' ? (
        <Drawing {...props} />
      ) : (
        <ShowerViewer
          input={input}
          plan={plan}
          renderNode={(item, main) => (
            <SlotNode
              item={item}
              main={main}
              open={input.assembly.openSlot === item.slot.slot}
              onSelect={onNodeSelect}
            />
          )}
        />
      )}
    </Stage>
  );
}
