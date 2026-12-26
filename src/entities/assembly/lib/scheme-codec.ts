import type { EdgeKind, Scheme } from '../model/types';

/** Формат, в котором схемы уже лежат в браузерах пользователей */
interface SavedScheme {
  l: EdgeKind;
  r: EdgeKind;
  rod: boolean;
  p: { k: 'fix' | 'door'; w: number | string; h: 'l' | 'r' }[];
  a: number[];
}

export const defaultScheme = (): Scheme => ({
  left: 'wall',
  right: 'wall',
  rod: false,
  panels: [
    { kind: 'fixed', width: 400, hinges: 'left' },
    { kind: 'door', width: 700, hinges: 'left' },
  ],
  angles: [180],
});

export function readScheme(saved: unknown): Scheme {
  const scheme = saved as SavedScheme | null;
  if (!Array.isArray(scheme?.p) || !scheme.p.length) return defaultScheme();
  return {
    left: scheme.l,
    right: scheme.r,
    rod: scheme.rod,
    panels: scheme.p.map(({ k, w, h }) => ({
      kind: k === 'door' ? 'door' : 'fixed',
      width: w,
      hinges: h === 'l' ? 'left' : 'right',
    })),
    angles: scheme.a,
  };
}

export const writeScheme = (scheme: Scheme): SavedScheme => ({
  l: scheme.left,
  r: scheme.right,
  rod: scheme.rod,
  p: scheme.panels.map(({ kind, width, hinges }) => ({
    k: kind === 'door' ? 'door' : 'fix',
    w: width,
    h: hinges === 'left' ? 'l' : 'r',
  })),
  a: scheme.angles,
});
