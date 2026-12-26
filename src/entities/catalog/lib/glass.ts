import type { Part } from '../model/types';

export function fitsGlass(part: Part, glass: string) {
  if (!glass || !part.glass_mm) return true;
  if (part.glass_options && part.group === 'shower_sealant') {
    return part.glass_options.includes(Number(glass));
  }
  return part.glass_mm[0] <= Number(glass) && Number(glass) <= part.glass_mm[1];
}
