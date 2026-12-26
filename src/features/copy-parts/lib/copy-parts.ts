import type { SpecificationLine } from '@/entities/specification';
import { showToast } from '@/shared/ui';

const HEAD = ['Артикул', 'Покрытие', 'Название', 'Узел', 'Кол-во', 'Примечание'];

type Line = Omit<SpecificationLine, 'id'>;

/** Кладёт список в буфер так, чтобы Excel разложил его по столбцам */
export async function copyParts(lines: Line[]) {
  const rows = lines.map(({ sku, code, name, at = '', qty, note = '' }) =>
    [sku, code, name, at, qty, note].join('\t')
  );
  try {
    await navigator.clipboard.writeText([HEAD.join('\t'), ...rows].join('\n'));
    showToast('Скопировано, можно вставить в Excel');
  } catch {
    showToast('Браузер не дал скопировать');
  }
}
