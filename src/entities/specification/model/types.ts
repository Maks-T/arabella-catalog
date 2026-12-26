import type { Note } from '@/shared/lib/note';

export interface SpecificationLine {
  id: string;
  sku: string;
  name: string;
  /** Код покрытия */
  code: string;
  qty: number;
  /** Узлы, куда идёт деталь */
  at?: string;
  note?: string;
}

/** Душевая, из которой собрана спецификация */
export interface SpecificationSource {
  finish: string;
  glass: string;
  /** Нет у спецификаций, собранных до появления каталога стёкол */
  glassType?: string;
  doorWidth: string;
  doorHeight: string;
  /** 0: своя схема */
  typeId: number;
  kitId?: string;
  title: string;
  notes: Pick<Note, 'level' | 'text'>[];
}

export interface ProjectInfo {
  name?: string;
  address?: string;
  author?: string;
}

export interface Specification {
  lines: SpecificationLine[];
  source: SpecificationSource | null;
  project: ProjectInfo;
}
