export { checkAssembly } from './lib/checks';
export {
  type AssemblyRow,
  baseType,
  buildPlan,
  extraParts,
  isHingeSlot,
  isOwnScheme,
  planRows,
  widestDoor,
} from './lib/plan';
export { schemeGeometry } from './lib/scheme-geometry';
export {
  type Anchor,
  anchorMatches,
  panelLength,
  type PlacedPanel,
  type PlanPoint,
  pointOnPanel,
  showerLayout,
  type ShowerLayout,
  type Wall,
} from './lib/shower-layout';
export * from './model/assembly-store';
export type * from './model/types';
export { SchemeElevation } from './ui/scheme-elevation';
export { SchemePlanView } from './ui/scheme-plan-view';
