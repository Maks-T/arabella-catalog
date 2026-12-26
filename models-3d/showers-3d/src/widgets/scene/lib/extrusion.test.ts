import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import { extrudeProfile } from './extrusion';

const size = (length: number, side: 1 | -1) => {
  const box = new THREE.Box3();
  extrudeProfile('A-S-100', length, side).forEach((p) => {
    p.geometry.computeBoundingBox();
    box.union(p.geometry.boundingBox!);
  });
  return box;
};

describe('extrudeProfile', () => {
  it('меняет только длину, разрез 32 × 22 мм остаётся', () => {
    for (const length of [0.3, 2, 2.5]) {
      const s = size(length, 1).getSize(new THREE.Vector3());
      expect(s.y).toBeCloseTo(length, 5);
      expect(s.x).toBeCloseTo(0.032, 3);
      expect(s.z).toBeCloseTo(0.022, 3);
    }
  });

  it('стекло уходит в сторону side', () => {
    expect(size(1, 1).min.x).toBeCloseTo(0, 3);
    expect(size(1, -1).max.x).toBeCloseTo(0, 3);
  });

  it('грани смотрят наружу при любой стороне', () => {
    for (const side of [1, -1] as const) {
      const g = extrudeProfile('A-S-100', 1, side)[0].geometry;
      const p = g.getAttribute('position');
      const v = [0, 1, 2].map(() => new THREE.Vector3());
      let volume = 0;
      for (let i = 0; i < p.count; i += 3) {
        v.forEach((q, k) => q.fromBufferAttribute(p, i + k));
        volume += v[0].dot(v[1].clone().cross(v[2])) / 6;
      }
      expect(volume).toBeGreaterThan(0);
    }
  });

  it('у трубы A-798 остаётся отверстие', () => {
    const p = extrudeProfile('A-798', 1, 1)[0].geometry.getAttribute('position');
    let inner = Infinity;
    for (let i = 0; i < p.count; i++) inner = Math.min(inner, Math.hypot(p.getX(i), p.getZ(i)));
    expect(inner).toBeCloseTo(0.0085, 4);
  });
});
