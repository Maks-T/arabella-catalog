import type { PlanItem } from '@/entities/assembly';
import type { Drawing } from '@/features/view-drawings';

/** Чертежи деталей набора, каждая деталь один раз */
export function planDrawings(plan: PlanItem[]): Drawing[] {
  const drawings = new Map<string, Drawing>();
  for (const { part, skipped, slot } of plan) {
    if (!part || skipped || !(part.im.drawing ?? part.im.cutout)) continue;
    const image = part.im.drawing ? 'drawing' : 'cutout';
    // Место в списке от первого узла, подпись от последнего
    drawings.set(part.id, { part, image, title: slot.label });
  }
  return [...drawings.values()];
}
