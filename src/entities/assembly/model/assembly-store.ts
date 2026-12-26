import { create } from 'zustand';

import { type Catalog, useCatalog } from '@/entities/catalog/@x/assembly';
import { useConfiguration } from '@/entities/configuration/@x/assembly';
import { persistFields } from '@/shared/lib/saved-state';

import { defaultScheme, readScheme, writeScheme } from '../lib/scheme-codec';

import type { AssemblyInput, AssemblyState, ExtraPart, PanelKind, Scheme } from './types';

const DEFAULT_BASE = 3;
const MAX_QTY = 99;
export const MAX_PANELS = 6;

export const useAssembly = create<AssemblyState>(() => ({
  baseId: DEFAULT_BASE,
  selected: {},
  skipped: {},
  quantities: {},
  extras: {},
  scheme: defaultScheme(),
  openSlot: '',
}));

persistFields(useAssembly, {
  baseId: 'b',
  selected: 'sel',
  skipped: 'skip',
  quantities: 'qty',
  extras: 'ex',
  scheme: { key: 'cp', read: readScheme, write: writeScheme },
  openSlot: 'open',
});

const { getState, setState } = useAssembly;

export function useAssemblyInput(): AssemblyInput {
  const catalog = useCatalog();
  const config = useConfiguration();
  const assembly = useAssembly();
  return { catalog, config, assembly };
}

function without<V>(record: Record<string, V>, key: string) {
  const { [key]: _, ...rest } = record;
  return rest;
}

export function selectBase(baseId: number) {
  if (getState().baseId !== baseId) setState({ baseId, openSlot: '' });
}

export const openSlot = (slot: string) => setState({ openSlot: slot });

export const toggleSlot = (slot: string) =>
  setState(({ openSlot: open }) => ({ openSlot: open === slot ? '' : slot }));

export const selectPart = (key: string, partId: string) =>
  setState(({ selected }) => ({ selected: { ...selected, [key]: partId } }));

export const toggleSkipped = (key: string) =>
  setState(({ skipped }) => ({
    skipped: skipped[key] ? without(skipped, key) : { ...skipped, [key]: 1 },
  }));

/** Количество по схеме отдельно не хранится */
export const setQuantity = (key: string, qty: number, byScheme: number) =>
  setState(({ quantities }) => ({
    quantities: qty === byScheme ? without(quantities, key) : { ...quantities, [key]: qty },
  }));

const updateExtras = (change: (extras: ExtraPart[]) => ExtraPart[]) =>
  setState(({ extras, baseId }) => ({
    extras: { ...extras, [baseId]: change(extras[baseId] ?? []) },
  }));

export const addExtra = (id: string) =>
  updateExtras((extras) =>
    extras.some((extra) => extra.id === id)
      ? extras.map((extra) =>
          extra.id === id ? { ...extra, qty: Math.min(MAX_QTY, extra.qty + 1) } : extra
        )
      : [...extras, { id, qty: 1 }]
  );

export const setExtraQuantity = (id: string, qty: number) =>
  updateExtras((extras) => extras.map((extra) => (extra.id === id ? { ...extra, qty } : extra)));

export const removeExtra = (id: string) =>
  updateExtras((extras) => extras.filter((extra) => extra.id !== id));

export const updateScheme = (change: Partial<Scheme>) =>
  setState(({ scheme }) => ({ scheme: { ...scheme, ...change } }));

export function updatePanel(index: number, change: Partial<Scheme['panels'][number]>) {
  const { panels } = getState().scheme;
  updateScheme({
    panels: panels.map((panel, i) => (i === index ? { ...panel, ...change } : panel)),
  });
}

export function addPanel(kind: PanelKind) {
  const { panels, angles } = getState().scheme;
  if (panels.length >= MAX_PANELS) return;
  const width = kind === 'door' ? 700 : 400;
  updateScheme({
    panels: [...panels, { kind, width, hinges: 'right' }],
    angles: [...angles, 180],
  });
}

export function removePanel(index: number) {
  const { panels, angles } = getState().scheme;
  if (panels.length < 2) return;
  const angle = Math.min(index, angles.length - 1);
  updateScheme({
    panels: panels.filter((_, i) => i !== index),
    angles: angles.filter((_, i) => i !== angle),
  });
}

/** Убирает из сохранённого то, чего больше нет в каталоге */
export function checkSavedAssembly(catalog: Catalog) {
  const { baseId, extras } = getState();
  setState({
    baseId: !baseId || catalog.types.some((type) => type.id === baseId) ? baseId : DEFAULT_BASE,
    extras: Object.fromEntries(
      Object.entries(extras).map(([base, parts]) => [
        base,
        parts.filter(({ id }) => id in catalog.byId),
      ])
    ),
  });
}
