import {
  DoorClosed,
  DoorOpen,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';

import type { AssemblyInput, PlanItem } from '@/entities/assembly';
import { cx } from '@/shared/lib/format';
import { Dialog, HiddenDialogTitle, IconButton, Muted } from '@/shared/ui';

import { type SceneSpec, sceneSpec } from '../lib/scene-spec';
import type { NodePosition, ShowerView } from '../lib/shower-view';

import s from './shower-viewer.module.css';

/** Узлы едут за сценой каждый кадр, поэтому их двигают мимо React */
function moveNodes(container: HTMLElement | null, positions: NodePosition[]) {
  for (const [i, [x, y]] of positions.entries()) {
    const node = container?.children[i] as HTMLElement | undefined;
    if (node) node.style.transform = `translate(${x}px, ${y}px)`;
  }
}

function useShowerView(
  host: RefObject<HTMLDivElement | null>,
  nodes: RefObject<HTMLDivElement | null>,
  pageScroll: boolean
) {
  const [view, setView] = useState<ShowerView | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let opened: ShowerView | undefined;
    const open = async () => {
      try {
        const module = await import('../lib/shower-view');
        if (cancelled) return;
        opened = new module.ShowerView(host.current!, {
          pageScroll,
          onNodes: (positions) => moveNodes(nodes.current, positions),
        });
        setView(opened);
      } catch (error) {
        console.error(error);
        if (!cancelled) setFailed(true);
      }
    };
    void open();
    return () => {
      cancelled = true;
      opened?.close();
      setView(null);
    };
  }, [host, nodes, pageScroll]);

  return { view, failed };
}

interface SceneProps {
  input: AssemblyInput;
  plan: PlanItem[];
  /** Кнопка узла. main: первое место узла, на нём стоит номер */
  renderNode: (item: PlanItem, main: boolean) => ReactNode;
}

function ShowerScene({
  input,
  plan,
  renderNode,
  big,
  onBigChange,
}: SceneProps & { big: boolean; onBigChange: (big: boolean) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const nodes = useRef<HTMLDivElement>(null);
  const { view, failed } = useShowerView(host, nodes, !big);
  const [open, setOpen] = useState(false);
  const [numbered, setNumbered] = useState(true);

  const { finish } = input.config;
  const spec = sceneSpec(input, plan);
  // Описание сцены целиком в строке: эффект срабатывает, только когда она правда изменилась
  const signature = JSON.stringify(spec);

  useEffect(() => {
    void view?.show(JSON.parse(signature) as SceneSpec);
  }, [view, signature]);
  useEffect(() => view?.setFinish(finish), [view, finish]);

  const hasDoor = spec.layout.panels.some(({ kind }) => kind === 'door');

  return (
    <div className={cx(s.scene, big && s.big)}>
      <div ref={host} className={s.canvas} />
      {view ? (
        <div ref={nodes} className={s.nodes} hidden={!numbered}>
          {spec.slots.map((slot, i) => {
            const item = plan.find(({ slot: { slot: name } }) => name === slot);
            return (
              <span key={`${slot}-${i}`}>
                {item && renderNode(item, spec.slots.indexOf(slot) === i)}
              </span>
            );
          })}
        </div>
      ) : (
        <Muted className={s.message}>
          {failed ? '3D-вид не загрузился. Обновите страницу.' : 'Загружаю 3D-вид'}
        </Muted>
      )}
      {view && (
        <div className={s.tools}>
          <IconButton
            icon={big ? Minimize2 : Maximize2}
            label={big ? 'Свернуть' : 'На весь экран'}
            onClick={() => onBigChange(!big)}
          />
          {hasDoor && (
            <IconButton
              icon={open ? DoorOpen : DoorClosed}
              label={open ? 'Закрыть двери' : 'Открыть двери'}
              aria-pressed={open}
              onClick={() => {
                setOpen(!open);
                view.toggleDoors(!open);
              }}
            />
          )}
          <IconButton
            icon={numbered ? Eye : EyeOff}
            label={numbered ? 'Скрыть номера узлов' : 'Показать номера узлов'}
            onClick={() => setNumbered(!numbered)}
          />
          <IconButton icon={RotateCcw} label="Исходный вид" onClick={() => view.home()} />
          <IconButton
            className={s.zoom}
            icon={ZoomIn}
            label="Приблизить"
            onClick={() => view.zoom(true)}
          />
          <IconButton
            className={s.zoom}
            icon={ZoomOut}
            label="Отдалить"
            onClick={() => view.zoom(false)}
          />
        </div>
      )}
    </div>
  );
}

/** Душевая в 3D: вращение, приближение, двери. На весь экран открывается окном */
export function ShowerViewer(props: SceneProps) {
  const [big, setBig] = useState(false);
  const scene = <ShowerScene {...props} big={big} onBigChange={setBig} />;
  if (!big) return scene;
  return (
    <Dialog fullScreen onClose={() => setBig(false)}>
      <HiddenDialogTitle>Душевая в 3D</HiddenDialogTitle>
      {scene}
    </Dialog>
  );
}
