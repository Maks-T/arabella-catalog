import { Copy, Images, Plus } from 'lucide-react';
import { type Ref, useRef } from 'react';
import { flushSync } from 'react-dom';

import {
  type AssemblyInput,
  baseType,
  buildPlan,
  checkAssembly,
  extraParts,
  isHingeSlot,
  isOwnScheme,
  openSlot,
  type PlanItem,
  planRows,
  useAssembly,
  useAssemblyInput,
  widestDoor,
} from '@/entities/assembly';
import { useCatalog } from '@/entities/catalog';
import { doorWeight } from '@/entities/configuration';
import { Tile, Tiles, TypeScheme } from '@/entities/shower';
import { openPicker, PartPicker } from '@/features/add-extra-part';
import { copyParts } from '@/features/copy-parts';
import { ParametersForm } from '@/features/edit-parameters';
import { SchemeEditor } from '@/features/edit-scheme';
import { openDrawings } from '@/features/view-drawings';
import { navigate } from '@/shared/lib/hash-route';
import { prefersReducedMotion } from '@/shared/lib/motion';
import { Actions, Button, IconButton, Notes, PageHeading, Workspace } from '@/shared/ui';

import { addAssemblyToSpecification, toLine } from '../lib/add-assembly';
import { planDrawings } from '../lib/plan-drawings';

import { ExtraRow } from './extra-row';
import { SchemeStage } from './scheme-stage';
import { SlotRow } from './slot-row';

import s from './builder-page.module.css';

/** Ширина, с которой чертёж и список стоят рядом */
const WIDE_SCREEN = 1000;

function BaseTiles() {
  const { types } = useCatalog();
  const baseId = useAssembly((state) => state.baseId);
  return (
    <Tiles current={baseId}>
      <Tile
        title="Своя схема с нуля"
        note="Из дверей и стёкол"
        picture={
          <span className={s.ownTile} aria-hidden="true">
            +
          </span>
        }
        current={baseId === 0}
        onSelect={() => navigate('builder-0')}
      />
      {types.map((type) => (
        <Tile
          key={type.id}
          title={type.title}
          picture={<TypeScheme type={type} />}
          current={type.id === baseId}
          onSelect={() => navigate(`builder-${type.id}`)}
        />
      ))}
    </Tiles>
  );
}

interface AssemblySideProps {
  input: AssemblyInput;
  plan: PlanItem[];
  onNodeSelect: (slot: string) => void;
}

function AssemblySide({ input, plan, onNodeSelect }: AssemblySideProps) {
  const own = isOwnScheme(input);
  const type = baseType(input);
  const hasDoor = own
    ? input.assembly.scheme.panels.some(({ kind }) => kind === 'door')
    : type.slots.some(isHingeSlot);
  const weight = doorWeight(input.config, widestDoor(input));

  return (
    <>
      <h2>{type.title}</h2>
      <SchemeStage input={input} plan={plan} onNodeSelect={onNodeSelect} />
      {own && <SchemeEditor />}
      <ParametersForm
        showWidth={!own && hasDoor}
        showHeight={own || hasDoor}
        heightLabel={own ? 'Высота стекла, мм' : undefined}
      />
      <Notes
        notes={checkAssembly(input, plan)}
        okText={
          hasDoor
            ? `Створка около ${weight.toFixed(0)} кг. Петли, которые её не держат, скрыты.`
            : undefined
        }
        onNodeClick={onNodeSelect}
      />
    </>
  );
}

/** «Конструктор»: типовая душевая или своя схема, детали подбираются по узлам */
export function BuilderPage({ workspaceRef }: { workspaceRef: Ref<HTMLDivElement> }) {
  const input = useAssemblyInput();
  const plan = buildPlan(input);
  const drawings = planDrawings(plan);
  const rows = useRef(new Map<string, HTMLDivElement>());

  const showSlot = (slot: string) => {
    // Строка раскрывается до прокрутки, иначе она окажется не на месте
    flushSync(() => openSlot(slot));
    rows.current.get(slot)?.scrollIntoView({
      block: innerWidth > WIDE_SCREEN ? 'center' : 'start',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  return (
    <section>
      <PageHeading
        title="Конструктор"
        hint="Начните с типовой душевой или соберите свою схему. Все детали из PDF."
      />
      <BaseTiles />
      <Workspace
        ref={workspaceRef}
        side={<AssemblySide input={input} plan={plan} onNodeSelect={showSlot} />}
      >
        {plan.map((item) => (
          <SlotRow
            key={item.key}
            ref={(element) => {
              if (!element) return;
              const { slot } = item.slot;
              rows.current.set(slot, element);
              return () => {
                rows.current.delete(slot);
              };
            }}
            item={item}
            open={input.assembly.openSlot === item.slot.slot}
          />
        ))}
        {extraParts(input).map((extra) => (
          <ExtraRow key={extra.id} extra={extra} />
        ))}
        <Button icon={Plus} className={s.add} onClick={openPicker}>
          Добавить деталь из PDF
        </Button>
        <Actions>
          <Button variant="primary" onClick={() => addAssemblyToSpecification(input, plan)}>
            Добавить в спецификацию
          </Button>
          {drawings.length > 0 && (
            <Button icon={Images} onClick={() => openDrawings(drawings)}>
              Чертежи деталей
            </Button>
          )}
          <IconButton
            icon={Copy}
            label="Скопировать список"
            onClick={() => void copyParts(planRows(input, plan).map(toLine))}
          />
        </Actions>
      </Workspace>
      <PartPicker />
    </section>
  );
}
