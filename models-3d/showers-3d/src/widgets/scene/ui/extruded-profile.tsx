import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

import { extrudeProfile, type ProfileSku } from '../lib/extrusion';

const OWN: Record<string, THREE.Material> = {
  magnet: new THREE.MeshStandardMaterial({ color: '#4b4c4e', roughness: 0.6 }),
  pvc_grey: new THREE.MeshStandardMaterial({ color: '#9aa0a6', roughness: 0.6 }),
  pvc: new THREE.MeshStandardMaterial({
    color: '#c9d2ff',
    roughness: 0.25,
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
  }),
};

interface Props {
  /** Артикул разреза из config/profiles.json */
  sku: ProfileSku;
  /** Отделка фурнитуры */
  material: THREE.Material;
  /** Плоскость стены и низ детали, м */
  x: number;
  bottom: number;
  /** Длина детали, м */
  height: number;
  /** 1 — стекло уходит в +X, -1 — в -X */
  side: 1 | -1;
}

/** Профиль или уплотнитель любой длины: разрез по чертежу, длина из высоты стекла */
export function ExtrudedProfile({ sku, material, x, bottom, height, side }: Props) {
  const parts = useMemo(() => extrudeProfile(sku, height, side), [sku, height, side]);
  useEffect(() => () => parts.forEach((p) => p.geometry.dispose()), [parts]);
  return (
    <group position={[x, bottom, 0]}>
      {parts.map((p, i) => (
        <mesh key={i} geometry={p.geometry} material={OWN[p.material] ?? material} castShadow />
      ))}
    </group>
  );
}
