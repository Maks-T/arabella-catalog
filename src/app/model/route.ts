import { Bath, ClipboardList, Grid2x2, PanelsTopLeft, PencilRuler, ShowerHead } from 'lucide-react';
import { create } from 'zustand';

import { selectBase } from '@/entities/assembly';
import { type Catalog, getCatalog } from '@/entities/catalog';
import { selectType, typeById, useShower } from '@/entities/shower';
import { applyFixtureParams } from '@/features/filter-fixtures';
import { applyGlassParams } from '@/features/filter-glasses';
import { applyParams } from '@/features/filter-parts';
import { currentHash, currentParams, navigate } from '@/shared/lib/hash-route';

export const SECTIONS = [
  { id: 'showers', title: 'Душевые', icon: ShowerHead },
  { id: 'catalog', title: 'Детали', icon: Grid2x2 },
  { id: 'glass', title: 'Стёкла', icon: PanelsTopLeft },
  { id: 'sanitary', title: 'Сантехника', icon: Bath },
  { id: 'builder', title: 'Конструктор', icon: PencilRuler },
  { id: 'list', title: 'Спецификация', icon: ClipboardList, counter: true },
] as const;

export type SectionId = (typeof SECTIONS)[number]['id'];

interface RouteState {
  section: SectionId;
  /** Растёт, когда адрес ведёт к конкретной душевой и к ней нужно прокрутить */
  jump: number;
}

export const useRoute = create<RouteState>(() => ({ section: 'showers', jump: 0 }));

interface Target {
  section: SectionId;
  jump: boolean;
}

/** #shower-6: тип душевой. Типы без проектов из PDF собирают в конструкторе */
function openShower(catalog: Catalog, typeId: number): Target | null {
  const type = typeById(catalog, typeId);
  if (type && !type.kits.length) {
    navigate(`builder-${typeId}`);
    return null;
  }
  if (type) selectType(catalog, typeId);
  return { section: 'showers', jump: !!type };
}

/** #builder-6: типовая душевая в конструкторе, #builder-0: своя схема */
function openBuilder(catalog: Catalog, baseId: number): Target {
  const exists = baseId === 0 || !!typeById(catalog, baseId);
  if (exists) selectBase(baseId);
  return { section: 'builder', jump: exists };
}

/** #kit-…: проект из PDF. Если он есть у открытого типа, тип не меняется */
function openKit(catalog: Catalog, hash: string): Target {
  const shower = catalog.showers.find(({ id }) => id === hash);
  if (!shower?.kit_id) return { section: 'showers', jump: false };
  const hasKit = ({ kits }: Catalog['types'][number]) =>
    kits.some(({ id, form }) => id === shower.kit_id && form === shower.form);
  const current = typeById(catalog, useShower.getState().typeId)!;
  const type = hasKit(current) ? current : catalog.types.find(hasKit)!;
  selectType(catalog, type.id, shower.kit_id);
  return { section: 'showers', jump: true };
}

function resolve(catalog: Catalog, hash: string): Target | null {
  const numbered = /^(shower|builder)-(\d+)$/.exec(hash);
  if (numbered) {
    const id = Number(numbered[2]);
    return numbered[1] === 'shower' ? openShower(catalog, id) : openBuilder(catalog, id);
  }
  if (hash.startsWith('kit-')) return openKit(catalog, hash);
  return {
    section: SECTIONS.find(({ id }) => id === hash)?.id ?? 'showers',
    jump: false,
  };
}

/** Открывает то, на что указывает адрес */
export function applyRoute() {
  const catalog = getCatalog();
  const target = resolve(catalog, currentHash());
  if (!target) return;
  if (target.section === 'catalog') applyParams(catalog, currentParams());
  if (target.section === 'glass') applyGlassParams(currentParams());
  if (target.section === 'sanitary') applyFixtureParams(currentParams());
  useRoute.setState(({ jump }) => ({
    section: target.section,
    jump: target.jump ? jump + 1 : jump,
  }));
}
