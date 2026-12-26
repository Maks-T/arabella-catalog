import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import PROFILES from '../config/profiles.json';

export type ProfileSku = keyof typeof PROFILES;

export interface ExtrudedPart {
  /** metal красится в отделку, остальные материалы свои */
  material: string;
  geometry: THREE.BufferGeometry;
}

/** Отрезок, на который ложится одна ячейка текстуры шлифовки, м */
const UV_STEP = 0.1;

/**
 * Погонная деталь нужной длины: разрез из profiles.json вытягивается вдоль Y от 0 до length.
 * Точки разреза в мм: X к стене, Y толщина стекла (стекло уходит в -X).
 * length в метрах; side = 1 разворачивает деталь стеклом в +X, как у WallProfile.
 */
export function extrudeProfile(sku: ProfileSku, length: number, side: 1 | -1 = -1): ExtrudedPart[] {
  const flat = (contour: number[][]) =>
    contour.map(([x = 0, z = 0]) => new THREE.Vector2((-side * x) / 1000, -z / 1000));
  return PROFILES[sku].parts.map((part) => {
    const { material, outline } = part;
    const shape = new THREE.Shape(flat(outline));
    // Труба и уплотнители с полостью: внутренние контуры
    if ('holes' in part && part.holes) shape.holes = part.holes.map((hole) => new THREE.Path(flat(hole)));
    const raw = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
    raw.rotateX(-Math.PI / 2);
    const geometry = toCreasedNormals(raw, 0.25);
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / UV_STEP, uv.getY(i) / UV_STEP);
    return { material, geometry };
  });
}
