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
import { useCatalog } from '@/entities/catalog';
import { useConfiguration } from '@/entities/configuration';
import { glassById, type GlassLook } from '@/entities/glass';
import { cx } from '@/shared/lib/format';
import { Dialog, HiddenDialogTitle, IconButton, Muted } from '@/shared/ui';

import { type SceneSpec, sceneSpec, type SlidingKit, slidingSceneSpec } from '../lib/scene-spec';
import type { NodePosition, ShowerView } from '../lib/shower-view';

import s from './shower-viewer.module.css';

/** Распашную дверь открывают на прямой угол, меньший угол подписан */
const FULL_ANGLE = 90;

const openLabel = (angle: number | null) =>
  angle !== null && angle < FULL_ANGLE ? `Открыть двери до ${angle}°` : 'Открыть двери';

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
  const [angle, setAngle] = useState<number | null>(null);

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
          onAngle: setAngle,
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

  return { view, failed, angle };
}

interface SceneProps {
  spec: SceneSpec;
  finish: string;
  glass: GlassLook;
  /** Артикулы деталей без 3D-модели, вместо них стоят простые формы */
  simplified?: string[];
  /** Кнопка узла. main: первое место узла, на нём стоит номер */
  renderNode?: (slot: string, main: boolean) => ReactNode;
}

function ShowerScene({
  spec,
  finish,
  glass,
  simplified = [],
  renderNode,
  big,
  onBigChange,
}: SceneProps & { big: boolean; onBigChange: (big: boolean) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const nodes = useRef<HTMLDivElement>(null);
  const { view, failed, angle } = useShowerView(host, nodes, !big);
  const [open, setOpen] = useState(false);
  const [numbered, setNumbered] = useState(true);

  // Описание сцены целиком в строке: эффект срабатывает, только когда она правда изменилась
  const signature = JSON.stringify(spec);

  useEffect(() => {
    void view?.show(JSON.parse(signature) as SceneSpec);
  }, [view, signature]);
  useEffect(() => view?.setFinish(finish), [view, finish]);
  useEffect(() => view?.setGlass(glass), [view, glass]);

  const hasDoor = spec.layout.panels.some(({ kind }) => kind === 'door');

  return (
    <div className={cx(s.scene, big && s.big)}>
      <div ref={host} className={s.canvas} />
      {view ? (
        <div ref={nodes} className={s.nodes} hidden={!numbered}>
          {spec.slots.map((slot, i) => (
            <span key={`${slot}-${i}`}>{renderNode?.(slot, spec.slots.indexOf(slot) === i)}</span>
          ))}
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
              label={open ? 'Закрыть двери' : openLabel(angle)}
              aria-pressed={open}
              onClick={() => {
                setOpen(!open);
                view.toggleDoors(!open);
              }}
            />
          )}
          {renderNode && (
            <IconButton
              icon={numbered ? Eye : EyeOff}
              label={numbered ? 'Скрыть номера узлов' : 'Показать номера узлов'}
              onClick={() => setNumbered(!numbered)}
            />
          )}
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
      {view && simplified.length > 0 && (
        <Muted small className={s.simplified}>
          Без 3D-модели, показано условно: {simplified.join(', ')}
        </Muted>
      )}
    </div>
  );
}

/** Вращение, приближение, двери. На весь экран открывается окном */
function ExpandableScene(props: SceneProps) {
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

/** Душевая конструктора: стёкла и выбранные в узлах детали */
export function ShowerViewer({
  input,
  plan,
  renderNode,
}: {
  input: AssemblyInput;
  plan: PlanItem[];
  renderNode: (item: PlanItem, main: boolean) => ReactNode;
}) {
  const simplified = plan.flatMap(({ part, skipped }) =>
    part && !skipped && !input.catalog.models[part.id] ? [part.sku] : []
  );
  return (
    <ExpandableScene
      simplified={simplified}
      spec={sceneSpec(input, plan)}
      finish={input.config.finish}
      glass={glassById(input.config.glassType).look}
      renderNode={(name, main) => {
        const item = plan.find(({ slot }) => slot.slot === name);
        return item && renderNode(item, main);
      }}
    />
  );
}

/** Раздвижная душевая из PDF */
export function SlidingViewer({ kit }: { kit: SlidingKit }) {
  const catalog = useCatalog();
  const config = useConfiguration();
  return (
    <ExpandableScene
      spec={slidingSceneSpec(catalog, config, kit)}
      finish={config.finish}
      glass={glassById(config.glassType).look}
    />
  );
}
