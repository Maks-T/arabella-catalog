import { RotateCcw } from 'lucide-react';
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';

import type { PartModel } from '@/entities/catalog';
import type { ZipFile } from '@/shared/lib/zip';
import { Button, IconButton, Muted, Slider } from '@/shared/ui';

import type { PartView } from '../lib/part-view';

import s from './model-viewer.module.css';

const DEFAULT_RANGE = [-90, 90] as const;
const START_LENGTH = 300;
const MAX_LENGTH = 1000;
/** С этого угла дверь считается открытой */
const OPEN_ANGLE = 45;

export interface ModelViewerHandle {
  snapshots: () => Promise<ZipFile[]>;
}

/** Открывает модель в host и закрывает её вместе с карточкой */
function usePartView(host: RefObject<HTMLDivElement | null>, model: PartModel) {
  const [view, setView] = useState<PartView | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let opened: PartView | null = null;
    const open = async () => {
      try {
        const module = await import('../lib/open-view');
        if (cancelled) return;
        opened = await module.PartView.open(host.current!, model);
        if (cancelled) opened?.close();
        else setView(opened);
      } catch (error) {
        console.error(error);
        if (!cancelled) setFailed(true);
      }
    };
    void open();
    return () => {
      cancelled = true;
      opened?.close();
    };
  }, [host, model]);

  return { view, failed };
}

function SwingControls({ view, model }: { view: PartView; model: PartModel }) {
  const [angle, setAngle] = useState(0);
  const [min, max] = model.range ?? DEFAULT_RANGE;
  const isOpen = Math.abs(angle) > OPEN_ANGLE;
  const [openLabel, closeLabel] =
    model.swing === 'bend' ? ['Согнуть', 'Выпрямить'] : ['Открыть', 'Закрыть'];
  const openAngle = max > OPEN_ANGLE ? max : min;

  return (
    <>
      <Button onClick={() => view.swingTo(isOpen ? 0 : openAngle, setAngle)}>
        {isOpen ? closeLabel : openLabel}
      </Button>
      <Slider
        label="Угол"
        min={min}
        max={max}
        value={Math.round(angle)}
        format={(value) => `${value}°`}
        onChange={(next) => {
          setAngle(next);
          view.setAngle(next);
        }}
      />
    </>
  );
}

function LengthControl({ view, max }: { view: PartView; max: number }) {
  const [length, setLength] = useState(START_LENGTH);
  return (
    <Slider
      label="Длина"
      min={50}
      max={max}
      step={10}
      value={length}
      format={(value) => `${value} мм`}
      onChange={(next) => {
        setLength(next);
        void view.setLength(next);
      }}
    />
  );
}

function ViewerControls({ view, model }: { view: PartView; model: PartModel }) {
  const [glass, setGlass] = useState(false);
  return (
    <div className={s.controls}>
      {model.swing && <SwingControls view={view} model={model} />}
      {model.profile && <LengthControl view={view} max={model.max ?? MAX_LENGTH} />}
      {model.pane && (
        <Button
          aria-pressed={glass}
          onClick={() => {
            setGlass(!glass);
            view.showGlass(!glass);
          }}
        >
          Со стеклом
        </Button>
      )}
      <IconButton icon={RotateCcw} label="Исходный вид" onClick={() => view.home()} />
    </div>
  );
}

const Accuracy = ({ model }: { model: PartModel }) => (
  <details className={s.accuracy}>
    <summary>Точность модели</summary>
    <p>
      <b>По чертежу:</b> {model.dims.join('; ')}.
    </p>
    <p>
      <b>Принято, на чертеже размера нет:</b> {model.est.join('; ')}.
    </p>
  </details>
);

interface ModelViewerProps {
  model: PartModel;
  finish: string;
  hidden: boolean;
  areaClassName?: string;
  /** Нужен, чтобы снять виды модели для архива */
  handle: RefObject<ModelViewerHandle | null>;
  /** Стоит между сценой и настройками, виден и при скрытой сцене */
  children?: ReactNode;
}

/** 3D-просмотр детали: вращение, угол петли, длина профиля, стекло */
export function ModelViewer(props: ModelViewerProps) {
  const { model, finish, hidden, areaClassName, handle, children } = props;
  const host = useRef<HTMLDivElement>(null);
  const { view, failed } = usePartView(host, model);

  useEffect(() => view?.setFinish(finish), [view, finish]);

  useImperativeHandle(
    handle,
    () => ({
      snapshots: async () => (view ? (await import('../lib/open-view')).takeSnapshots(view) : []),
    }),
    [view]
  );

  return (
    <>
      <div ref={host} className={`${s.canvas} ${areaClassName ?? ''}`} hidden={hidden}>
        {!view && (
          <Muted className={s.message}>
            {failed ? 'Модель не загрузилась. Откройте карточку ещё раз.' : 'Загружаю модель'}
          </Muted>
        )}
      </div>
      {children}
      <div hidden={hidden || !view}>{view && <ViewerControls view={view} model={model} />}</div>
      {model.dims.length > 0 && (
        <div hidden={hidden}>
          <Accuracy model={model} />
        </div>
      )}
    </>
  );
}
