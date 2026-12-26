import { type Catalog, codeOfFinish } from '@/entities/catalog';
import type { Configuration } from '@/entities/configuration';
import { checkKit, type CurrentKit, FORM_TITLES } from '@/entities/shower';
import { addLine, setSource } from '@/entities/specification';
import { showToast } from '@/shared/ui';

/** Кладёт проект в спецификацию вместе с его параметрами и замечаниями */
export function addKitToSpecification(
  catalog: Catalog,
  config: Configuration,
  typeId: number,
  kit: CurrentKit
) {
  const { part, form, qty } = kit;
  setSource({
    ...config,
    typeId,
    kitId: part.id,
    title: FORM_TITLES[form].toLowerCase(),
    notes: checkKit(catalog, kit, config),
  });
  const code = codeOfFinish(catalog.finishCodes, part, config.finish) || (part.finishes?.[0] ?? '');
  addLine({ id: part.id, sku: part.sku, name: part.name, code, qty, at: 'Проект' });
  showToast(`${part.sku}${qty > 1 ? ` × ${qty}` : ''} в спецификации`);
}
