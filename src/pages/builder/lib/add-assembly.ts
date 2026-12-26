import {
  type AssemblyInput,
  type AssemblyRow,
  checkAssembly,
  isOwnScheme,
  type PlanItem,
  planRows,
} from '@/entities/assembly';
import { addLine, setSource } from '@/entities/specification';
import { showToast } from '@/shared/ui';

/** «стекло 400 + дверь 700, высота 2000 мм» */
function schemeTitle({ assembly, config }: AssemblyInput) {
  const panels = assembly.scheme.panels.map(
    ({ kind, width }) => `${kind === 'door' ? 'дверь' : 'стекло'} ${width}`
  );
  return `${panels.join(' + ')}, высота ${config.doorHeight} мм`;
}

export const toLine = ({ part, code, qty, place }: AssemblyRow) => ({
  id: part.id,
  sku: part.sku,
  name: part.name,
  code,
  qty,
  at: place,
});

/** Кладёт набор в спецификацию вместе с параметрами и замечаниями */
export function addAssemblyToSpecification(input: AssemblyInput, plan: PlanItem[]) {
  setSource({
    ...input.config,
    typeId: input.assembly.baseId,
    title: isOwnScheme(input) ? schemeTitle(input) : '',
    notes: checkAssembly(input, plan).map(({ level, text }) => ({ level, text })),
  });
  for (const row of planRows(input, plan)) addLine(toLine(row));
  showToast('Набор добавлен в спецификацию');
}
