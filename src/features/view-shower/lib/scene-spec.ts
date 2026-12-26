import {
  anchorMatches,
  type AssemblyInput,
  baseType,
  type PlanItem,
  showerLayout,
  type ShowerLayout,
} from '@/entities/assembly';
import type { PartModel } from '@/entities/catalog';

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
  glass: number;
  /** Пока форма та же, ракурс не сбрасывается */
  form: string;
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
    form: `${assembly.baseId}:${layout.panels.map(({ kind, heading }) => kind + heading).join()}`,
  };
}
