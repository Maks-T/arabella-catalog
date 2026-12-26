import { create } from 'zustand';

import type { Catalog } from '@/entities/catalog/@x/specification';
import { persistFields } from '@/shared/lib/saved-state';

import { readProject, readSource, writeProject, writeSource } from '../lib/codec';

import type { ProjectInfo, Specification, SpecificationLine, SpecificationSource } from './types';

export const useSpecification = create<Specification>(() => ({
  lines: [],
  source: null,
  project: {},
}));

persistFields(useSpecification, {
  lines: 'list',
  source: { key: 'src', read: readSource, write: writeSource },
  project: { key: 'pr', read: readProject, write: writeProject },
});

const { setState } = useSpecification;

/** Та же деталь в том же покрытии складывается в одну строку */
export function addLine(line: SpecificationLine) {
  setState(({ lines }) => {
    const known = lines.find(({ id, code }) => id === line.id && code === line.code);
    if (!known) return { lines: [...lines, line] };
    const isNewPlace = line.at && !known.at?.includes(line.at);
    const at = isNewPlace ? [known.at, line.at].filter(Boolean).join(', ') : known.at;
    const merged = { ...known, qty: known.qty + line.qty, at };
    return { lines: lines.map((item) => (item === known ? merged : item)) };
  });
}

export const setSource = (source: SpecificationSource) => setState({ source });

export const updateLine = (index: number, change: Partial<SpecificationLine>) =>
  setState(({ lines }) => ({
    lines: lines.map((line, i) => (i === index ? { ...line, ...change } : line)),
  }));

export const removeLine = (index: number) =>
  setState(({ lines, source }) => {
    const rest = lines.filter((_, i) => i !== index);
    return { lines: rest, source: rest.length ? source : null };
  });

export const clearSpecification = () => setState({ lines: [], source: null });

export const updateProject = (change: ProjectInfo) =>
  setState(({ project }) => ({ project: { ...project, ...change } }));

export const checkSavedSpecification = ({ byId }: Catalog) =>
  setState(({ lines }) => ({ lines: lines.filter(({ id }) => id in byId) }));
