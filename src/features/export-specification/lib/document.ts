import type { Catalog } from '@/entities/catalog';
import { finishTitle } from '@/entities/catalog';
import {
  checkSpecification,
  type Cutout,
  glassCutouts,
  sourceText,
  type Specification,
  type SpecificationLine,
} from '@/entities/specification';
import { formatDate } from '@/shared/lib/format';
import type { Note } from '@/shared/lib/note';

export const TITLE = 'Спецификация фурнитуры';
export const CUTOUTS_TITLE = 'Вырезы в стекле для цеха';
export const CUTOUTS_HINT = 'Чертежи и размеры из каталога. Перед резкой сверьте их с поставщиком.';

/** Всё, что печатается в Excel и PDF, без оформления */
export interface SpecificationDocument {
  catalog: Catalog;
  head: [label: string, value: string][];
  lines: SpecificationLine[];
  cutouts: Cutout[];
  notes: Note[];
  finishTitle: (code: string) => string;
}

export function createDocument(
  catalog: Catalog,
  specification: Specification
): SpecificationDocument {
  const { lines, source, project } = specification;
  const head: [string, string][] = [
    ['Проект', project.name ?? ''],
    ['Адрес объекта', project.address ?? ''],
    ['Кто составил', project.author ?? ''],
    ['Дата', formatDate(new Date())],
    ['Конструкция', sourceText(catalog, source)],
  ];
  return {
    catalog,
    head: head.filter(([, value]) => value),
    lines,
    cutouts: glassCutouts(catalog, lines),
    notes: checkSpecification(catalog, specification),
    finishTitle: (code) => finishTitle(catalog.finishCodes, code),
  };
}

/** Имя файла по названию проекта, без знаков, которые не принимают системы */
export function fileName(projectName = '') {
  const name = projectName
    .trim()
    .replaceAll(/[\\/:*?"<>|]+/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .slice(0, 60);
  return name || TITLE;
}
