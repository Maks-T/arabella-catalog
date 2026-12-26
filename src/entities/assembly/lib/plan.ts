import {
  codeOfFinish,
  fitsGlass,
  hasFinish,
  matchesFinish,
  type Part,
  type ShowerType,
  type TypeSlot,
} from '@/entities/catalog/@x/assembly';
import { doorWeight } from '@/entities/configuration/@x/assembly';

import type { AssemblyInput, ExtraPart, PlanItem } from '../model/types';

import { schemeToType } from './scheme-type';

export const isHingeSlot = ({ slot }: TypeSlot) => slot.startsWith('hinge');
export const isSealSlot = ({ slot }: TypeSlot) => slot.startsWith('seal');
export const isRodFixSlot = ({ slot }: TypeSlot) => slot.startsWith('rod_fix');

export const isOwnScheme = ({ assembly }: AssemblyInput) => assembly.baseId === 0;

/** Типовая душевая или своя схема */
export function baseType({ catalog, config, assembly }: AssemblyInput): ShowerType {
  return (
    catalog.types.find((type) => type.id === assembly.baseId) ??
    schemeToType(catalog, assembly.scheme, config.doorHeight)
  );
}

/** Ширина створки, у своей схемы самой широкой */
export function widestDoor(input: AssemblyInput) {
  if (!isOwnScheme(input)) return Number(input.config.doorWidth) || 0;
  const doors = input.assembly.scheme.panels.filter((panel) => panel.kind === 'door');
  return Math.max(0, ...doors.map((panel) => Number(panel.width) || 0));
}

const NO_EXTRAS: ExtraPart[] = [];
export const extraParts = ({ assembly }: Pick<AssemblyInput, 'assembly'>) =>
  assembly.extras[assembly.baseId] ?? NO_EXTRAS;

/** У гармошки петля к стене держит обе створки */
const leavesOn = (type: ShowerType, slot: TypeSlot) =>
  type.door_type_id === 'accordion_2glass' && slot.slot === 'hinge_wall' ? 2 : 1;

const canHold = (hinge: Part, load: number) =>
  !hinge.max_door_weight_kg || hinge.max_door_weight_kg >= load;

const NO_LIMIT_KG = 999;
const byWeightLimit = (a: Part, b: Part) =>
  (a.max_door_weight_kg ?? NO_LIMIT_KG) - (b.max_door_weight_kg ?? NO_LIMIT_KG);

function fitsRod(part: Part, rod?: Part) {
  if (!rod) return true;
  if (part.rod_shape !== rod.rod_shape) return false;
  if (!part.rod_size || !rod.rod_size) return true;
  return rod.rod_size.includes(part.rod_size) || part.rod_size.includes(rod.rod_size);
}

/** Сначала штанги, к которым есть все держатели, среди них сначала сами штанги */
function sortRods(rods: Part[], type: ShowerType, { catalog, config }: AssemblyInput) {
  const fixSlots = type.slots.filter(isRodFixSlot);
  const isComplete = (rod: Part) =>
    rod.type === 'kit' ||
    fixSlots.every(({ items }) =>
      items
        .map((id) => catalog.byId[id])
        .some(
          (part) =>
            fitsRod(part, rod) && fitsGlass(part, config.glass) && hasFinish(part, config.finish)
        )
    );
  const rank = (rod: Part) => Number(isComplete(rod)) * 2 + Number(rod.type === 'crossbar');
  return rods.sort((a, b) => rank(b) - rank(a));
}

/** Детали узла под выбранные цвет, стекло и вес, лучшая первой */
function slotOptions(input: AssemblyInput, type: ShowerType, slot: TypeSlot, rod?: Part) {
  const { catalog, config } = input;
  const byFinish = isSealSlot(slot) ? matchesFinish : hasFinish;
  const fitting = slot.items
    .map((id) => catalog.byId[id])
    .filter(
      (part) =>
        fitsGlass(part, config.glass) &&
        (!isRodFixSlot(slot) || fitsRod(part, rod)) &&
        byFinish(part, config.finish)
    );

  if (slot.slot === 'rod') {
    return { options: sortRods(fitting, type, input), load: 0, overloaded: false };
  }
  if (!isHingeSlot(slot)) return { options: fitting, load: 0, overloaded: false };

  const load = doorWeight(config, widestDoor(input)) * leavesOn(type, slot);
  const strong = fitting.filter((hinge) => canHold(hinge, load));
  return {
    options: (strong.length ? strong : fitting).sort(byWeightLimit),
    load,
    overloaded: fitting.length > 0 && !strong.length,
  };
}

/** Состав набора: деталь на каждый узел */
export function buildPlan(input: AssemblyInput): PlanItem[] {
  const { catalog, assembly } = input;
  const type = baseType(input);
  const keyOf = (slot: string) => `${assembly.baseId}:${slot}`;
  const plan: PlanItem[] = [];
  let rod: Part | undefined;

  for (const [index, slot] of type.slots.entries()) {
    // У готовой штанги держатели уже в комплекте, без штанги они не нужны
    if (isRodFixSlot(slot) && (rod?.type === 'kit' || assembly.skipped[keyOf('rod')])) continue;

    const key = keyOf(slot.slot);
    const { options, load, overloaded } = slotOptions(input, type, slot, rod);
    const selectedId = assembly.selected[key] as string | undefined;
    const selected = options.find((part) => part.id === selectedId);
    const part = selected ?? options[0];
    if (slot.slot === 'rod') rod = part;

    plan.push({
      key,
      number: index + 1,
      slot,
      part,
      options,
      qty: assembly.quantities[key] || slot.qty,
      skipped: !!assembly.skipped[key],
      replaced: !selected && selectedId ? catalog.byId[selectedId] : undefined,
      load,
      overloaded,
    });
  }
  return plan;
}

export interface AssemblyRow {
  part: Part;
  code: string;
  qty: number;
  /** Узел, где стоит деталь */
  place: string;
}

/** Набор строками для спецификации и копирования */
export function planRows(input: AssemblyInput, plan: PlanItem[]): AssemblyRow[] {
  const { catalog, config } = input;
  const codeOf = (part: Part) => codeOfFinish(catalog.finishCodes, part, config.finish);
  return [
    ...plan.flatMap(({ part, skipped, qty, slot, number }) =>
      part && !skipped
        ? [{ part, code: codeOf(part), qty, place: `${slot.label} (узел ${number})` }]
        : []
    ),
    ...extraParts(input).map(({ id, qty }) => {
      const part = catalog.byId[id];
      const code = codeOf(part) || (part.finishes?.[0] ?? '');
      return { part, code, qty, place: 'Добавлено вручную' };
    }),
  ];
}
