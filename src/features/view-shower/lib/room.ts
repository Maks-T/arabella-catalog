import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Vector3 } from 'three';

import type { PlanPoint, ShowerLayout, Wall } from '@/entities/assembly';

import { direction, MM, toScene, yawOf } from './space';

const WALL_THICKNESS = 70;
/** Стена выше стекла, мм */
const WALL_EXTRA = 120;
const FLOOR_THICKNESS = 40;
const FLOOR_MARGIN = 250;
const BATH_RIM = 70;
/** Стена между камерой и душевой становится прозрачной */
const FADED = 0.22;

const floorMaterial = new MeshStandardMaterial({ color: '#d5d9de', roughness: 0.9 });
const bathMaterial = new MeshStandardMaterial({ color: '#c9d3dc', roughness: 0.4 });

function box(size: [number, number, number], center: Vector3, material: MeshStandardMaterial) {
  const mesh = new Mesh(new BoxGeometry(size[0] * MM, size[1] * MM, size[2] * MM), material);
  mesh.position.copy(center);
  return mesh;
}

export interface RoomWall {
  mesh: Mesh;
  outward: Vector3;
  material: MeshStandardMaterial;
}

function createWall({ from, to, outward }: Wall, height: number): RoomWall {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const middle = toScene({ x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 }, height / 2);
  const normal = direction(outward);
  const material = new MeshStandardMaterial({ color: '#eceef1', roughness: 0.95 });
  const mesh = box(
    [WALL_THICKNESS, height, length],
    middle.addScaledVector(normal, (WALL_THICKNESS / 2) * MM),
    material
  );
  mesh.rotation.y = yawOf(outward);
  return { mesh, outward: normal, material };
}

function createFloor(points: PlanPoint[]) {
  const xs = points.map(({ x }) => x);
  const zs = points.map(({ z }) => z);
  const [minX, maxX, minZ, maxZ] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...zs),
    Math.max(...zs),
  ];
  return box(
    [maxX - minX + WALL_THICKNESS * 2, FLOOR_THICKNESS, maxZ - minZ + FLOOR_MARGIN],
    toScene(
      { x: (minX + maxX) / 2, z: (minZ + maxZ + FLOOR_MARGIN) / 2 - WALL_THICKNESS },
      -FLOOR_THICKNESS / 2
    ),
    floorMaterial
  );
}

/** Ванна: дно и четыре борта */
function createBath({ from, to, height }: NonNullable<ShowerLayout['bath']>) {
  const [width, depth] = [to.x - from.x, to.z - from.z];
  const middle = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
  const rim = BATH_RIM / 2;
  const group = new Group();
  group.add(
    box([width, 120, depth], toScene(middle, 60), bathMaterial),
    ...[from.z + rim, to.z - rim].map((z) =>
      box([width, height, BATH_RIM], toScene({ x: middle.x, z }, height / 2), bathMaterial)
    ),
    ...[from.x + rim, to.x - rim].map((x) =>
      box([BATH_RIM, height, depth], toScene({ x, z: middle.z }, height / 2), bathMaterial)
    )
  );
  return group;
}

export function createRoom({ panels, walls, bath, height }: ShowerLayout) {
  const group = new Group();
  const roomWalls = walls.map((wall) => createWall(wall, height + WALL_EXTRA));
  const points = [
    ...panels.flatMap(({ start, end }) => [start, end]),
    ...walls.flatMap(({ from, to }) => [from, to]),
    ...(bath ? [bath.from, bath.to] : []),
  ];
  group.add(createFloor(points), ...roomWalls.map(({ mesh }) => mesh));
  if (bath) group.add(createBath(bath));
  return { group, walls: roomWalls };
}

/** Стены, которые закрывают душевую от камеры, почти исчезают. true: нужен новый кадр */
export function fadeWalls(walls: RoomWall[], camera: Vector3) {
  let changed = false;
  for (const { mesh, outward, material } of walls) {
    const hides = camera.clone().sub(mesh.position).dot(outward) > 0;
    if (material.transparent === hides) continue;
    material.transparent = hides;
    material.opacity = hides ? FADED : 1;
    material.depthWrite = !hides;
    material.needsUpdate = true;
    changed = true;
  }
  return changed;
}
