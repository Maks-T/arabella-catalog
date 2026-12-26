import { DoorOpen, Plus, X } from 'lucide-react';

import {
  addPanel,
  type EdgeKind,
  type HingeSide,
  MAX_PANELS,
  type Panel,
  type PanelKind,
  removePanel,
  updatePanel,
  updateScheme,
  useAssembly,
} from '@/entities/assembly';
import {
  Actions,
  Button,
  Checkbox,
  IconButton,
  NumberBadge,
  type Option,
  Select,
  SizeInput,
} from '@/shared/ui';

import s from './scheme-editor.module.css';

const KINDS: Option[] = [
  ['fixed', 'Неподвижное'],
  ['door', 'Дверь'],
];
const HINGES: Option[] = [
  ['left', 'Петли слева'],
  ['right', 'Петли справа'],
];
const ANGLES: Option[] = [
  ['180', 'Стык 180°, прямо'],
  ['90', 'Стык 90°, угол'],
  ['135', 'Стык 135°'],
];

function EdgeSelect({ side, label }: { side: 'left' | 'right'; label: string }) {
  const edge = useAssembly((state) => state.scheme[side]);
  return (
    <div className={s.joint}>
      <Select
        aria-label={label}
        options={[
          ['wall', `${label}: стена`],
          ['free', `${label}: свободный`],
        ]}
        value={edge}
        onChange={(value) => updateScheme({ [side]: value as EdgeKind })}
      />
    </div>
  );
}

function AngleSelect({ index }: { index: number }) {
  const angles = useAssembly((state) => state.scheme.angles);
  return (
    <div className={s.joint}>
      <Select
        aria-label={`Стык стёкол ${index + 1} и ${index + 2}`}
        options={ANGLES}
        value={String(angles[index])}
        onChange={(value) =>
          updateScheme({
            angles: angles.map((angle, i) => (i === index ? Number(value) : angle)),
          })
        }
      />
    </div>
  );
}

function PanelFields({ panel, index, single }: { panel: Panel; index: number; single: boolean }) {
  const number = index + 1;
  return (
    <div className={s.panel}>
      <NumberBadge>{number}</NumberBadge>
      <Select
        aria-label={`Стекло ${number}`}
        options={KINDS}
        value={panel.kind}
        onChange={(value) => updatePanel(index, { kind: value as PanelKind })}
      />
      <SizeInput
        aria-label={`Ширина стекла ${number}, мм`}
        min={200}
        max={3000}
        value={panel.width}
        onChange={(width) => updatePanel(index, { width })}
      />
      <span className={s.hinges}>
        {panel.kind === 'door' && (
          <Select
            aria-label={`Петли двери ${number}`}
            options={HINGES}
            value={panel.hinges}
            onChange={(value) => updatePanel(index, { hinges: value as HingeSide })}
          />
        )}
      </span>
      <IconButton
        icon={X}
        label={`Убрать стекло ${number}`}
        disabled={single}
        onClick={() => removePanel(index)}
      />
    </div>
  );
}

/** Своя схема: стёкла слева направо, стыки между ними и края */
export function SchemeEditor() {
  const { panels, rod } = useAssembly((state) => state.scheme);
  const isFull = panels.length >= MAX_PANELS;
  return (
    <div className={s.editor}>
      <EdgeSelect side="left" label="Левый край" />
      {panels.flatMap((panel, i) => [
        // У стёкол нет своего id, порядок и есть их смысл
        <PanelFields key={`panel-${i}`} panel={panel} index={i} single={panels.length < 2} />,
        i < panels.length - 1 && <AngleSelect key={`angle-${i}`} index={i} />,
      ])}
      <EdgeSelect side="right" label="Правый край" />
      <Actions className={s.actions}>
        <Button icon={DoorOpen} disabled={isFull} onClick={() => addPanel('door')}>
          Добавить дверь
        </Button>
        <Button icon={Plus} disabled={isFull} onClick={() => addPanel('fixed')}>
          Добавить стекло
        </Button>
        <Checkbox label="Штанга" checked={rod} onChange={(value) => updateScheme({ rod: value })} />
      </Actions>
    </div>
  );
}
