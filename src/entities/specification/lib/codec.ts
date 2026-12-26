import type { ProjectInfo, SpecificationSource } from '../model/types';

/** Формат первой версии страницы: так спецификации уже лежат в браузерах */
interface SavedSource {
  pc: string;
  pg: string;
  gt?: string;
  w: string;
  h: string;
  t: number;
  kit?: string;
  title?: string;
  notes?: [level: 'er' | 'wa', text: string][];
}

interface SavedProject {
  name?: string;
  addr?: string;
  who?: string;
}

export function readSource(saved: unknown): SpecificationSource | null {
  if (!saved) return null;
  const { pc, pg, gt, w, h, t, kit, title = '', notes = [] } = saved as SavedSource;
  return {
    finish: pc,
    glass: pg,
    glassType: gt,
    doorWidth: w,
    doorHeight: h,
    typeId: t,
    kitId: kit,
    title,
    notes: notes.map(([level, text]) => ({ level: level === 'er' ? 'error' : 'warning', text })),
  };
}

export const writeSource = (source: SpecificationSource | null): SavedSource | null =>
  source && {
    pc: source.finish,
    pg: source.glass,
    gt: source.glassType,
    w: source.doorWidth,
    h: source.doorHeight,
    t: source.typeId,
    kit: source.kitId,
    title: source.title,
    notes: source.notes.map(({ level, text }) => [level === 'error' ? 'er' : 'wa', text]),
  };

export function readProject(saved: unknown): ProjectInfo {
  const { name, addr, who } = (saved ?? {}) as SavedProject;
  return { name, address: addr, author: who };
}

export const writeProject = ({ name, address, author }: ProjectInfo): SavedProject => ({
  name,
  addr: address,
  who: author,
});
