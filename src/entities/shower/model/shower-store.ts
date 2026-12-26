import { create } from 'zustand';

import type { Catalog, Part, TypeKit } from '@/entities/catalog/@x/shower';
import { useCatalog } from '@/entities/catalog/@x/shower';
import { fitsGlass, hasFinish } from '@/entities/catalog/@x/shower';
import { useConfiguration } from '@/entities/configuration/@x/shower';
import { persistFields } from '@/shared/lib/saved-state';

export type ShowerPicture = 'drawing' | 'photo' | 'plan' | '3d';

interface ShowerState {
  typeId: number;
  /** Выбранный проект каждого типа */
  kitByType: Record<string, string>;
  picture: ShowerPicture | '';
  /** Раскрыты плитки всех форм, иначе видна одна строка */
  formsOpen: boolean;
}

/** Проект из PDF, показанный для типа душевой */
export interface CurrentKit extends TypeKit {
  part: Part;
}

const DEFAULT_TYPE = 3;

export const useShower = create<ShowerState>(() => ({
  typeId: 1,
  kitByType: {},
  picture: '',
  formsOpen: true,
}));

persistFields(useShower, { typeId: 't', kitByType: 'kit', picture: 'pic', formsOpen: 'forms' });

export const typeById = (catalog: Catalog, id: number) =>
  catalog.types.find((type) => type.id === id);

/** Сохранённого типа может не быть в новой версии каталога */
export function checkSavedShower(catalog: Catalog) {
  if (!typeById(catalog, useShower.getState().typeId)?.kits.length) {
    useShower.setState({ typeId: DEFAULT_TYPE });
  }
}

export function currentKit(
  catalog: Catalog,
  { typeId, kitByType }: Pick<ShowerState, 'typeId' | 'kitByType'>
): CurrentKit {
  const { kits } = typeById(catalog, typeId)!;
  const kit = kits.find(({ id }) => id === kitByType[typeId]) ?? kits[0];
  return { ...kit, part: catalog.byId[kit.id] };
}

export function useCurrentKit() {
  const catalog = useCatalog();
  return currentKit(catalog, useShower());
}

export const setShowerPicture = (picture: ShowerPicture) => useShower.setState({ picture });

export const showForms = (formsOpen: boolean) => useShower.setState({ formsOpen });

export const rememberKit = (typeId: number, kitId: string) =>
  useShower.setState(({ kitByType }) => ({ kitByType: { ...kitByType, [typeId]: kitId } }));

/** Выбирает проект и подгоняет под него цвет и стекло, если текущих у него нет */
export function selectKit(catalog: Catalog, kitId: string) {
  rememberKit(useShower.getState().typeId, kitId);
  const kit = catalog.byId[kitId];
  const { finish, glass } = useConfiguration.getState();
  if (!hasFinish(kit, finish) && kit.furniture_type_ids) {
    useConfiguration.setState({ finish: kit.furniture_type_ids[0] });
  }
  if (!fitsGlass(kit, glass)) useConfiguration.setState({ glass: String(kit.glass_mm![0]) });
}

/** Открывает тип и его проект. Без kitId остаётся выбранный раньше */
export function selectType(catalog: Catalog, typeId: number, kitId?: string) {
  useShower.setState({ typeId });
  selectKit(catalog, kitId ?? currentKit(catalog, useShower.getState()).id);
}
