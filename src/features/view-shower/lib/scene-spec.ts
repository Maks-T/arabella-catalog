import {
  anchorMatches,
  type AssemblyInput,
  baseType,
  type PlanItem,
  showerLayout,
  type ShowerLayout,
} from '@/entities/assembly';
import type { Catalog, KitForm, PartModel } from '@/entities/catalog';
import type { Configuration } from '@/entities/configuration';
import { glassById, type GlassLook } from '@/entities/glass';

import { type SlidingPart, SLIDING_SYSTEMS, type SlidingSystem } from '../config/sliding-systems';

import { slidingLayout, type SlidingLayout } from './sliding-layout';

/** Деталь узла: без model рисуется простой формой, null: узел пуст или исключён */
export interface SlotPart {
  model?: PartModel;
}

/** Всё, что нужно сцене. Сравнивается целиком: сцена строится заново, только если что-то изменилось */
export interface SceneSpec {
  layout: ShowerLayout;
  /** Узел и деталь для каждого места из layout.anchors */
  slots: string[];
  parts: (SlotPart | null)[];
  /** Толщина стекла, мм */
  glass: number;
  look: GlassLook;
  /** Пока форма та же, ракурс не сбрасывается */
  form: string;
  /** Раздвижная душевая из PDF: створки едут по треку, узлов у неё нет */
  sliding?: {
    system: SlidingSystem;
    plan: SlidingLayout;
    models: Partial<Record<SlidingPart, PartModel>>;
  };
}

export function sceneSpec(input: AssemblyInput, plan: PlanItem[]): SceneSpec {
  const { catalog, config, assembly } = input;
  const layout = showerLayout(input);
  const partOf = (slot: string) => {
    const item = plan.find(({ slot: { slot: name } }) => name === slot);
    if (!item?.part || item.skipped) return null;
    return { model: catalog.models[item.part.id] };
  };
  const names = baseType(input).slots.map(({ slot }) => slot);
  const slots = layout.anchors.map(
    (anchor) => names.find((name) => anchorMatches(anchor, name)) ?? anchor.slot
  );
  return {
    layout,
    slots,
    parts: slots.map(partOf),
    glass: Number(config.glass) || 8,
    look: glassById(config.glassType).look,
    form: `${assembly.baseId}:${layout.panels.map(({ kind, heading }) => kind + heading).join()}`,
  };
}

/** Проект из PDF, у которого есть 3D-вид */
export interface SlidingKit {
  id: string;
  form: KitForm;
}

export const hasSlidingView = ({ id }: SlidingKit) => !!SLIDING_SYSTEMS[id];

const MIN_WIDTH = 300;
const MIN_HEIGHT = 500;

export function slidingSceneSpec(
  catalog: Catalog,
  config: Configuration,
  { id, form }: SlidingKit
): SceneSpec {
  const system = SLIDING_SYSTEMS[id]!;
  const glass = Number(config.glass) || 8;
  const plan = slidingLayout(form, system, {
    doorWidth: Math.max(MIN_WIDTH, Number(config.doorWidth) || 700),
    doorHeight: Math.max(MIN_HEIGHT, Number(config.doorHeight) || 2000),
    glass,
  });
  const models = Object.fromEntries(
    Object.entries(system.models ?? {}).map(([part, partId]) => [part, catalog.models[partId]])
  );
  return {
    layout: plan.layout,
    slots: [],
    parts: [],
    glass,
    look: glassById(config.glassType).look,
    form: `${id}:${form}`,
    sliding: { system, plan, models },
  };
}
