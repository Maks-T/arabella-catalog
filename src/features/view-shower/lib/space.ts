import { MathUtils, Vector3 } from 'three';

import type { PlanPoint } from '@/entities/assembly';

/** Модели и сцена в метрах, планы в миллиметрах */
export const MM = 0.001;

export const UP = new Vector3(0, 1, 0);

/** Направление на плане: 0 вправо, 90 к зрителю */
export const direction = (heading: number) => {
  const angle = MathUtils.degToRad(heading);
  return new Vector3(Math.cos(angle), 0, Math.sin(angle));
};

export const toScene = ({ x, z }: PlanPoint, y = 0) => new Vector3(x, y, z).multiplyScalar(MM);

/** Поворот вокруг вертикали, при котором ось X смотрит по направлению heading */
export const yawOf = (heading: number) => -MathUtils.degToRad(heading);
