import type { Part } from '../model/types';

export interface PartGroup {
  id: string;
  title: string;
  includes: (part: Part) => boolean;
}

export const isHinge = (part: Part) => part.group === 'shower_open_system' && part.type === 'hinge';

const isHardwareSet = (part: Part) =>
  part.group === 'shower_kit' && part.kit?.kind === 'hardware_set';

/** Готовая душевая целиком: её нельзя добавить в набор как деталь */
export const isWholeShower = (part: Part) => !!part.kit && part.kit.kind !== 'hardware_set';

export const PART_GROUPS: PartGroup[] = [
  {
    id: 'all',
    title: 'Все детали',
    includes: (part) => !!part.shower && (part.group !== 'shower_kit' || isHardwareSet(part)),
  },
  { id: 'hinge', title: 'Петли', includes: isHinge },
  { id: 'clamp', title: 'Крепёж стекла', includes: (part) => part.group === 'shower_clamp' },
  { id: 'handle', title: 'Ручки и кнобы', includes: (part) => part.group === 'shower_handle' },
  { id: 'rod', title: 'Штанги', includes: (part) => part.group === 'shower_crossbar' },
  {
    id: 'slide',
    title: 'Раздвижные детали',
    includes: (part) => part.group === 'shower_open_system' && part.type !== 'hinge',
  },
  { id: 'set', title: 'Наборы для раздвижных', includes: isHardwareSet },
  {
    id: 'prof',
    title: 'Профили и пороги',
    includes: (part) => part.group === 'shower_profile' || part.group === 'shower_doorstep',
  },
  { id: 'seal', title: 'Уплотнители', includes: (part) => part.group === 'shower_sealant' },
  { id: 'other', title: 'Не для душевых', includes: (part) => !part.shower },
];

export const groupById = (id: string) =>
  PART_GROUPS.find((group) => group.id === id) ?? PART_GROUPS[0];
