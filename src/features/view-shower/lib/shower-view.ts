import { Box3, Color, Group, MathUtils, Object3D, type PerspectiveCamera, Vector3 } from 'three';

import type { Anchor, PlacedPanel, PlanPoint, ShowerLayout } from '@/entities/assembly';
import { createStage, disposeGeometry, paintMetal, type Stage } from '@/entities/part-scene';
import { prefersReducedMotion } from '@/shared/lib/motion';

import { type HingeRange, leafAxes, type LeafAxis, openAngles } from './door-angles';
import { createGlass } from './glass';
import { glassMaterials } from './glass-materials';
import { type PlacedPart, placePart, rodRiseOf } from './hardware';
import { createRoom, fadeWalls, type RoomWall } from './room';
import type { SceneSpec } from './scene-spec';
import { sideClamps, SlidingHardware } from './sliding-hardware';
import type { SlidingLayout } from './sliding-layout';
import { direction, MM, toScene } from './space';

const SWING_MS = 1300;
/** Ракурс как на схемах каталога: спереди справа и немного сверху */
const HOME = new Vector3(0.62, 0.42, 1.25);
const FILL = 0.94;
/** Номер ручки стоит выше неё, мм */
const HANDLE_NODE_RISE = 170;
const ZOOM_STEP = 1.35;
/** Самое сильное приближение, доля расстояния исходного вида */
const CLOSEST = 0.18;

interface Leaf {
  group: Group;
  /** Поворот открытой створки, градусы */
  openAngle: number;
  /** Сдвиг открытой раздвижной створки, м */
  slide?: Vector3;
}

let showerStage: Stage | undefined;

function getShowerStage() {
  if (!showerStage) {
    showerStage = createStage();
    // Мышь приближает то, что под курсором. Два пальца и так ведут сцену за собой
    showerStage.orbit.zoomToCursor = !matchMedia('(pointer: coarse)').matches;
    // Под пол камера не уходит
    showerStage.orbit.maxPolarAngle = MathUtils.degToRad(92);
  }
  return showerStage;
}

/** Точка узла на экране, px от угла сцены */
export type NodePosition = readonly [x: number, y: number];

/** Душевая целиком: стёкла, стены и выбранная фурнитура */
export class ShowerView {
  private readonly stage = getShowerStage();
  private readonly host: HTMLElement;
  private readonly onNodes: (positions: NodePosition[]) => void;
  private readonly onAngle: (angle: number | null) => void;
  private readonly resizeObserver = new ResizeObserver(() => this.resize());
  private readonly theme = matchMedia('(prefers-color-scheme: dark)');
  private root = new Group();
  private walls: RoomWall[] = [];
  private leaves = new Map<number, Leaf>();
  private hinges: { part: PlacedPart; door: number }[] = [];
  private nodes: Object3D[] = [];
  private form = '';
  private opened = 0;
  private animation = 0;
  private build = 0;

  constructor(
    host: HTMLElement,
    {
      pageScroll,
      onNodes,
      onAngle,
    }: {
      pageScroll: boolean;
      onNodes: (positions: NodePosition[]) => void;
      /** Наименьший угол, до которого открываются распашные створки */
      onAngle: (angle: number | null) => void;
    }
  ) {
    this.host = host;
    this.onNodes = onNodes;
    this.onAngle = onAngle;
    const { renderer, scene } = this.stage;
    scene.add(this.root);
    this.stage.afterDraw = () => this.placeNodes();
    host.append(renderer.domElement);
    // На телефоне палец вверх и вниз листает страницу, вбок вращает душевую, два пальца приближают
    renderer.domElement.style.touchAction = pageScroll ? 'pan-y' : 'none';
    this.paintBackground();
    this.theme.addEventListener('change', this.paintBackground);
    this.resize();
    this.resizeObserver.observe(host);
  }

  /** Стекло окрашивает то, что за ним, поэтому фон рисует сама сцена, цветом страницы */
  private readonly paintBackground = () => {
    const { backgroundColor } = getComputedStyle(this.host.parentElement!);
    this.stage.scene.background = new Color(backgroundColor);
    this.stage.draw();
  };

  /** Строит душевую заново. Стёкла видны сразу, фурнитура по мере загрузки */
  async show(spec: SceneSpec) {
    const build = ++this.build;
    const { stage } = this;
    const next = new Group();
    const room = createRoom(spec.layout);
    next.add(room.group);

    const { leaves, axes } = spec.sliding
      ? createSlides(spec.sliding.plan, next)
      : createLeaves(spec.layout.panels, next);
    const parentOf = (door?: number) => (door === undefined ? next : leaves.get(door)!.group);
    const materials = glassMaterials(spec.look, stage.renderer);
    for (const [i, panel] of spec.layout.panels.entries()) {
      attach(createGlass(panel, spec.glass, materials), parentOf(leaves.has(i) ? i : undefined));
    }
    const nodes = spec.layout.anchors.map((anchor) => {
      const node = new Object3D();
      node.position.copy(nodePosition(anchor));
      attach(node, parentOf(anchor.door));
      return node;
    });

    // Прежняя фурнитура остаётся на экране, пока новая не готова, если форма не изменилась
    const placed = Promise.all([this.loadParts(spec), this.loadSliding(spec)]);
    const sameForm = spec.form === this.form;
    if (sameForm) await placed;
    if (build !== this.build) return;

    this.clear();
    this.root = next;
    this.walls = room.walls;
    this.leaves = leaves;
    this.nodes = nodes;
    stage.scene.add(next);
    this.limitAngles(spec.layout, axes);
    this.turnLeaves(this.opened);
    if (!sameForm) {
      this.form = spec.form;
      this.home();
    }

    const [parts, sliding] = await placed;
    if (build !== this.build) return;
    this.setAngles(0);
    this.addParts(parts, spec.layout.anchors, parentOf);
    for (const { door, still, moving } of sliding) {
      next.add(still);
      attach(moving, parentOf(door));
    }
    if (spec.sliding) next.add(sideClamps(spec.sliding.plan, stage));
    this.limitAngles(spec.layout, this.seatLeaves(axes));
    this.turnLeaves(this.opened);
  }

  /** Переносит оси створок туда, где они у выбранных петель. Двери в этот момент закрыты */
  private seatLeaves(axes: LeafAxis[]): LeafAxis[] {
    const seat = (door: number, axis: PlanPoint) => {
      const hinge = this.hinges.find((item) => item.door === door);
      if (!hinge) return axis;
      const { x, z } = hinge.part.object.getWorldPosition(new Vector3());
      const { group } = this.leaves.get(door)!;
      const shift = group.worldToLocal(new Vector3(x, 0, z));
      group.position.add(shift);
      for (const child of group.children) child.position.sub(shift);
      group.updateMatrixWorld(true);
      return { x: x / MM, z: z / MM };
    };
    return axes.map((leaf) => ({
      ...leaf,
      axis: seat(leaf.door, leaf.axis),
      folded: leaf.folded && {
        ...leaf.folded,
        axis: seat(leaf.folded.door, leaf.folded.axis),
      },
    }));
  }

  private async loadSliding({ sliding, glass }: SceneSpec) {
    if (!sliding) return [];
    const { system, models, plan } = sliding;
    return new SlidingHardware(this.stage, system, models, plan, glass).build();
  }

  /** Створка открывается настолько, насколько позволяют её петли, стены и соседние стёкла */
  private limitAngles(layout: ShowerLayout, axes: LeafAxis[]) {
    const rangeOf = (door: number): HingeRange | undefined => {
      const ranges = this.hinges.flatMap(({ part, door: own }) =>
        own === door && part.leaf?.range ? [part.leaf.range] : []
      );
      if (!ranges.length) return undefined;
      return [Math.max(...ranges.map(([low]) => low)), Math.min(...ranges.map(([, high]) => high))];
    };
    const angles = openAngles(layout, axes, rangeOf);
    for (const [door, angle] of angles) this.leaves.get(door)!.openAngle = angle;
    this.onAngle(
      axes.length ? Math.min(...axes.map(({ door }) => Math.abs(angles.get(door)!))) : null
    );
  }

  private loadParts({ layout, parts }: SceneSpec) {
    const { stage } = this;
    const { anchors, panels } = layout;
    const fix = anchors.findIndex(({ kind }) => kind === 'rod-glass');
    return rodRiseOf(parts[fix], stage).then((rise) =>
      Promise.all(
        anchors.map(async (anchor, i) => {
          const part = parts[i];
          if (!part) return null;
          try {
            const panel = anchor.door === undefined ? undefined : panels[anchor.door];
            return await placePart(part, anchor, panel, rise, stage);
          } catch (error) {
            // Без одной модели остальная душевая остаётся на экране
            console.error(error);
            return null;
          }
        })
      )
    );
  }

  private addParts(
    parts: (PlacedPart | null)[],
    anchors: Anchor[],
    parentOf: (door?: number) => Object3D
  ) {
    this.hinges = [];
    for (const [i, part] of parts.entries()) {
      if (!part) continue;
      const { door } = anchors[i];
      if (part.leaf && door !== undefined) {
        // Корпус петли неподвижен, поворачивается только её узел door
        attach(part.object, this.leaves.get(door)!.group.parent!);
        this.hinges.push({ part, door });
      } else attach(part.object, parentOf(door));
    }
  }

  private setAngles(share: number) {
    for (const { group, openAngle, slide } of this.leaves.values()) {
      group.rotation.y = MathUtils.degToRad(openAngle * share);
      if (slide) group.position.copy(slide).multiplyScalar(share);
    }
    this.root.updateMatrixWorld(true);
  }

  private turnLeaves(share: number) {
    this.opened = share;
    this.setAngles(share);
    for (const { part, door } of this.hinges) {
      const { node, sign } = part.leaf!;
      node.rotation.y = this.leaves.get(door)!.group.rotation.y * sign;
    }
    this.stage.draw();
  }

  setFinish(finish: string) {
    paintMetal(this.stage, finish);
  }

  /** Плавно открывает или закрывает все двери */
  toggleDoors(open: boolean) {
    cancelAnimationFrame(this.animation);
    const from = this.opened;
    const target = open ? 1 : 0;
    const start = performance.now();
    const duration = prefersReducedMotion() ? 1 : SWING_MS;
    const step = (time: number) => {
      const progress = MathUtils.clamp((time - start) / duration, 0, 1);
      this.turnLeaves(from + (target - from) * MathUtils.smoothstep(progress, 0, 1));
      if (progress < 1) this.animation = requestAnimationFrame(step);
    };
    this.animation = requestAnimationFrame(step);
  }

  zoom(closer: boolean) {
    const { camera, orbit, draw } = this.stage;
    const offset = camera.position.clone().sub(orbit.target);
    const distance = MathUtils.clamp(
      offset.length() * (closer ? 1 / ZOOM_STEP : ZOOM_STEP),
      orbit.minDistance,
      orbit.maxDistance
    );
    camera.position.copy(orbit.target).add(offset.setLength(distance));
    orbit.update();
    draw();
  }

  home() {
    const { camera, orbit, draw } = this.stage;
    this.root.updateMatrixWorld(true);
    const size = new Box3().setFromObject(this.root);
    const center = size.getCenter(new Vector3());
    const look = HOME.clone().normalize();

    camera.position.copy(center).add(look);
    camera.lookAt(center);
    const distance = fittingDistance(size, camera);

    camera.position.copy(center).addScaledVector(look, distance);
    camera.near = distance / 100;
    camera.far = distance * 10;
    camera.updateProjectionMatrix();
    orbit.minDistance = distance * CLOSEST;
    orbit.maxDistance = distance * 2;
    // Душевую нельзя увести за край кадра
    orbit.cursor.copy(center);
    orbit.maxTargetRadius = size.getSize(new Vector3()).length() / 2;
    orbit.target.copy(center);
    orbit.update();
    draw();
  }

  private placeNodes() {
    const { camera, draw } = this.stage;
    if (fadeWalls(this.walls, camera.position)) draw();
    const { clientWidth, clientHeight } = this.host;
    this.onNodes(
      this.nodes.map((node) => {
        const { x, y } = node.getWorldPosition(new Vector3()).project(camera);
        return [((x + 1) / 2) * clientWidth, ((1 - y) / 2) * clientHeight] as const;
      })
    );
  }

  private resize() {
    const { clientWidth, clientHeight } = this.host;
    if (!clientWidth || !clientHeight) return;
    const { renderer, camera, draw } = this.stage;
    renderer.setSize(clientWidth, clientHeight);
    const aspect = clientWidth / clientHeight;
    const changed = Math.abs(aspect - camera.aspect) > 0.05;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    if (changed && this.form) this.home();
    draw();
  }

  private clear() {
    this.root.removeFromParent();
    disposeGeometry(this.root);
    this.hinges = [];
  }

  close() {
    this.build++;
    cancelAnimationFrame(this.animation);
    this.resizeObserver.disconnect();
    this.theme.removeEventListener('change', this.paintBackground);
    this.stage.afterDraw = undefined;
    this.clear();
    this.stage.renderer.domElement.remove();
  }
}

/** Створки вращаются вокруг петель, до загрузки петель ось примерная. Вторая створка гармошки висит на первой */
function createLeaves(panels: PlacedPanel[], root: Group) {
  const leaves = new Map<number, Leaf>();
  const axes = leafAxes(panels);
  const addLeaf = (door: number, axis: PlanPoint, parent: Object3D) => {
    const group = new Group();
    group.position.copy(toScene(axis));
    attach(group, parent);
    leaves.set(door, { group, openAngle: 0 });
    return group;
  };
  for (const { door, axis, folded } of axes) {
    const group = addLeaf(door, axis, root);
    if (folded) addLeaf(folded.door, folded.axis, group);
  }
  return { leaves, axes };
}

/** Раздвижные створки едут вдоль фасада */
function createSlides({ sides }: SlidingLayout, root: Group) {
  const leaves = new Map<number, Leaf>();
  for (const { door, heading, travel } of sides) {
    const group = new Group();
    root.add(group);
    leaves.set(door, {
      group,
      openAngle: 0,
      slide: direction(heading).multiplyScalar(travel * MM),
    });
  }
  return { leaves, axes: [] as LeafAxis[] };
}

/** С какого расстояния все углы коробки видны в кадре */
function fittingDistance(size: Box3, { aspect, fov, quaternion }: PerspectiveCamera) {
  const half = size.getSize(new Vector3()).divideScalar(2);
  const tan = Math.tan(MathUtils.degToRad(fov / 2)) * FILL;
  const toCamera = quaternion.clone().invert();
  const distances = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const sign = (bit: number) => (i & bit ? 1 : -1);
    const corner = new Vector3(half.x * sign(1), half.y * sign(2), half.z * sign(4));
    corner.applyQuaternion(toCamera);
    return Math.max(Math.abs(corner.x) / aspect, Math.abs(corner.y)) / tan + corner.z;
  });
  return Math.max(...distances);
}

/** Ставит объект, описанный в координатах сцены, внутрь группы */
function attach(object: Object3D, parent: Object3D) {
  parent.updateWorldMatrix(true, false);
  object.updateMatrix();
  object.matrix.premultiply(parent.matrixWorld.clone().invert());
  object.matrix.decompose(object.position, object.quaternion, object.scale);
  parent.add(object);
}

/** Номер уплотнителя стоит посередине стекла, а не у пола, номер ручки её не закрывает */
function nodePosition({ at, kind, length = 0 }: Anchor) {
  if (kind === 'handle') return toScene(at, at.y + HANDLE_NODE_RISE);
  return toScene(at, kind === 'joint' ? at.y + length * 0.72 : at.y);
}
