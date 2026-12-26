import { create } from 'zustand';

import { GLASS_KINDS, type GlassKind, GLASSES } from '@/entities/glass';
import { formatHash, type RouteParams, writeHash } from '@/shared/lib/hash-route';

export const GLASSES_HASH = 'glass';

export interface GlassFilter {
  kind: GlassKind[];
}

export const useGlassFilter = create<GlassFilter>(() => ({ kind: [] }));

export const glassesHash = ({ kind }: GlassFilter) => formatHash(GLASSES_HASH, { kind });

export function updateGlassFilter(kind: GlassKind[]) {
  useGlassFilter.setState({ kind });
  writeHash(glassesHash({ kind }), 'push');
}

/** Незнакомые значения из адреса отбрасываются */
export const readGlassFilter = ({ kind = [] }: RouteParams): GlassFilter => ({
  kind: GLASS_KINDS.map(([id]) => id).filter((id) => kind.includes(id)),
});

export const applyGlassParams = (params: RouteParams) =>
  useGlassFilter.setState(readGlassFilter(params));

export const filterGlasses = ({ kind: kinds }: GlassFilter) =>
  GLASSES.filter(({ kind }) => !kinds.length || kinds.includes(kind));
