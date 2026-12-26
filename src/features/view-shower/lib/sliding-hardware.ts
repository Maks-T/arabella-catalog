import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  MathUtils,
  Mesh,
  type Object3D,
  Vector3,
} from 'three';

import type { PartModel } from '@/entities/catalog';
import { extrudeProfile, loadPartScene, type Stage } from '@/entities/part-scene';
import { loadProfile } from '@/shared/api';

import type { SlidingPart, SlidingSystem } from '../config/sliding-systems';

import { fromBasis } from './hardware';
import type { SlidingLayout, SlidingSide } from './sliding-layout';
import { MM, toScene, yawOf } from './space';

export type SlidingModels = Partial<Record<SlidingPart, PartModel>>;

/** Детали одного фасада: неподвижные и те, что едут со створкой */
export interface SlidingParts {
  door: number;
  still: Object3D;
  moving: Object3D;
}

/** Точка фасада, мм: вдоль, вверх от пола, наружу */
type Place = readonly [along: number, up: number, out: number];

const RAIL_INSET = 100;
const HANDLE_INSET = 60;
const HANDLE_HEIGHT = 1000;
const BAR_HEIGHT = 30;
const BAR_THICKNESS = 10;
const TUBE_RADIUS = 12.5;
/** Уголок штанги: от наружного угла до оси */
const CORNER_AXIS = 8.5;
/** Стопор с упором вдоль штанги */
const STOPPER_LENGTH = 29;
/** Ось неподвижного стекла в модели крепежа со штангой */
const FIX_GLASS: Record<string, number> = { 'A-B-S-002-2': 4.5 };
/** Насколько ось штанги ниже начала модели стопора */
const STOPPER_AXIS: Record<string, number> = { 'A-B-LS-216': 20, 'A-B-LS-217': 8 };
/** Пруток над осью штанги */
const ROD_RISE = 53;
/** Ролик под штангой касается её снизу */
const UNDER_ROLLER = 27.5;
const CLAMP_SHARES = [0.87, 0.13];

const quarter = Math.PI / 2;

export class SlidingHardware {
  private readonly stage: Stage;
  private readonly system: SlidingSystem;
  private readonly models: SlidingModels;
  private readonly plan: SlidingLayout;
  private readonly glass: number;

  constructor(
    stage: Stage,
    system: SlidingSystem,
    models: SlidingModels,
    plan: SlidingLayout,
    glass: number
  ) {
    this.stage = stage;
    this.system = system;
    this.models = models;
    this.plan = plan;
    this.glass = glass;
  }

  build() {
    return Promise.all(this.plan.sides.map((side, i) => this.buildSide(side, i === 0)));
  }

  private async buildSide(side: SlidingSide, first: boolean): Promise<SlidingParts> {
    const still = new Group();
    const moving = new Group();
    for (const group of [still, moving]) {
      group.position.copy(toScene(side.start));
      group.rotation.y = yawOf(side.heading);
    }
    const { rail } = this.system;
    if (rail.kind === 'track') this.addTrack(still, side, first);
    else await this.addRod(still, side, first);
    await Promise.all([
      this.addRollers(moving, side),
      this.addHandle(moving, side),
      this.addGuide(still, side),
    ]);
    this.addClamps(still, side);
    return { door: side.door, still, moving };
  }

  private mesh(geometry: BoxGeometry | CylinderGeometry, [x, y, z]: Place) {
    const mesh = new Mesh(geometry.scale(MM, MM, MM), this.stage.metal);
    mesh.position.set(x * MM, y * MM, z * MM);
    return mesh;
  }

  private box(size: Place, center: Place) {
    return this.mesh(new BoxGeometry(...size), center);
  }

  /** Диск поперёк стекла */
  private disc(radius: number, depth: number, center: Place) {
    return this.mesh(new CylinderGeometry(radius, radius, depth, 32).rotateX(quarter), center);
  }

  /** Модель детали, если она есть. turn: поворот вокруг вертикали */
  private async model(part: SlidingPart, [x, y, z]: Place, turn = 0) {
    const model = this.models[part];
    if (!model) return null;
    const object = new Group().add(await loadPartScene(model, this.stage));
    object.position.set(x * MM, y * MM, z * MM);
    object.rotation.y = turn;
    return object;
  }

  /** Погонная деталь вдоль фасада */
  private async profile(part: SlidingPart, from: number, length: number, up: number, out: number) {
    const model = this.models[part];
    if (!model) return null;
    const { parts } = await loadProfile(model.file);
    const object = extrudeProfile(parts, length, this.stage);
    // Верхний срез в нуле, тело уходит вниз: кладём его вдоль фасада
    object.quaternion.copy(fromBasis(new Vector3(0, 0, -1), new Vector3(-1, 0, 0)));
    object.position.set(from * MM, up * MM, out * MM);
    return object;
  }

  private addTrack(group: Group, { length, ends }: SlidingSide, first: boolean) {
    const { rail } = this.system;
    if (rail.kind !== 'track') return;
    const { top, sideRail } = this.plan;
    const [low, high] = [-rail.inner, rail.outer];
    const up = top - rail.height / 2;
    // На углу трек продолжается до наружной грани второго
    const from = ends[0] === 'corner' ? -high : 0;
    const to = length + (ends[1] === 'wall' ? 0 : high);
    group.add(
      this.box([to - from, rail.height, high - low], [(from + to) / 2, up, (high + low) / 2])
    );
    if (!sideRail || !first) return;
    // Продолжение над боковым стеклом: фасад повёрнут на 90° от его начала
    const width = high - low;
    group.add(
      this.box(
        [width, rail.height, sideRail.length],
        [length + (high + low) / 2, up, -sideRail.length / 2]
      )
    );
  }

  private async addRod(group: Group, side: SlidingSide, first: boolean) {
    const { rail } = this.system;
    if (rail.kind === 'track') return;
    const { length, ends, fixedSpan } = side;
    const up = this.plan.top - rail.below;
    const out = -rail.inward;
    const from = ends[0] === 'corner' ? rail.inward : 0;
    const to = length - (ends[1] === 'corner' ? rail.inward : 0);

    group.add(
      (await this.profile('rail', from, to - from, up, out)) ??
        this.simpleRod(rail.kind, to - from, [(from + to) / 2, up, out])
    );
    const rod = await this.profile('rod', from + 40, to - from - 80, up + ROD_RISE, out);
    if (rod) group.add(rod);
    if (ends[0] === 'wall') group.add(await this.wallEnd([0, up, out], 1));
    if (ends[1] === 'wall') group.add(await this.wallEnd([length, up, out], -1));
    // Уголок один на две стороны
    if (first && ends[1] === 'corner') group.add(await this.cornerEnd(length, up, rail.inward));
    for (const along of [fixedSpan[0] + RAIL_INSET, fixedSpan[1] - RAIL_INSET]) {
      group.add(await this.railFix(along, up, rail.inward));
    }
    group.add(...(await this.stoppers(side, up, out)));
  }

  private simpleRod(kind: 'bar' | 'tube', length: number, center: Place) {
    if (kind === 'bar') return this.box([length, BAR_HEIGHT, BAR_THICKNESS], center);
    const tube = new CylinderGeometry(TUBE_RADIUS, TUBE_RADIUS, length, 28).rotateZ(quarter);
    return this.mesh(tube, center);
  }

  /** Крепёж штанги к стене. side: куда от стены идёт штанга */
  private async wallEnd(at: Place, side: 1 | -1) {
    const [along, up, out] = at;
    return (
      (await this.model('wall', at, side * quarter)) ??
      this.box([30, 40, 30], [along + side * 15, up, out])
    );
  }

  private async cornerEnd(length: number, up: number, inward: number) {
    const at = CORNER_AXIS - inward;
    return (
      (await this.model('corner', [length + at, up, at])) ??
      this.box([34, 34, 34], [length - inward, up, -inward])
    );
  }

  /** Стопоры стоят там, где ролики останавливаются в закрытом и открытом положении */
  private stoppers({ doorSpan, travel }: SlidingSide, up: number, out: number) {
    const { inset, radius } = this.system.roller;
    const reach = radius + STOPPER_LENGTH;
    const low = doorSpan[0] + inset + Math.min(0, travel) - reach;
    const high = doorSpan[1] - inset + Math.max(0, travel) + reach;
    const lift = STOPPER_AXIS[this.models.stopper?.file ?? ''] ?? 0;
    return Promise.all(
      [
        [low, quarter],
        [high, -quarter],
      ].map(
        async ([along, turn]) =>
          (await this.model('stopper', [along, up + lift, out], turn)) ??
          this.box([16, 46, 24], [along, up + 6, out])
      )
    );
  }

  /** Держатель штанги на неподвижном стекле */
  private async railFix(along: number, up: number, inward: number) {
    const file = this.models.railFix?.file ?? '';
    const part = await this.model('railFix', [along, up, -(FIX_GLASS[file] ?? 0)]);
    if (part) return part;
    if (inward === 0) {
      // Круглая труба лежит на опорах над самим стеклом
      const glassTop = this.plan.top - this.system.fixed.below;
      const height = up - glassTop + 30;
      return this.box([26, height, 26], [along, up + 14 - height / 2, 0]);
    }
    const face = this.glass / 2 + 5;
    return this.disc(16, inward + face, [along, up, (face - inward) / 2]);
  }

  private async addRollers(group: Group, { doorSpan, doorOffset }: SlidingSide) {
    const { roller, door, rail } = this.system;
    if (roller.hidden) return;
    const doorTop = this.plan.top - door.below;
    for (const along of [doorSpan[0] + roller.inset, doorSpan[1] - roller.inset]) {
      const part = await this.model('roller', [along, doorTop - roller.below, doorOffset]);
      if (part) group.add(part);
      else group.add(...this.simpleRollers(along, doorTop, doorOffset));
      if (rail.kind === 'track') continue;
      const under = this.plan.top - rail.below - UNDER_ROLLER;
      const lower = await this.model('underRoller', [along, under, doorOffset]);
      if (lower) group.add(lower);
    }
  }

  /** Шляпка с открытой стороны стекла, ось и сам ролик на рельсе */
  private simpleRollers(along: number, doorTop: number, doorOffset: number) {
    const { roller, rail, outside } = this.system;
    const face = doorOffset + (outside ? 1 : -1) * (this.glass / 2 + 5);
    const railAt = rail.kind === 'track' ? 0 : -rail.inward;
    const parts: Mesh[] = [];
    for (const below of [roller.below, roller.lower]) {
      if (below === undefined) continue;
      const up = doorTop - below;
      parts.push(this.disc(Math.min(18, roller.radius), 10, [along, up, face]));
      // У створки перед коробом ось не видна
      if (outside) continue;
      parts.push(this.disc(7, Math.abs(face - railAt), [along, up, (face + railAt) / 2]));
      if (rail.kind !== 'track') parts.push(this.disc(roller.radius, 16, [along, up, railAt]));
    }
    // Каретка: планка от ролика над стеклом до его отверстий
    if (roller.below < 0) {
      const [high, low] = [doorTop - roller.below, doorTop - (roller.lower ?? 0) - 45];
      parts.push(this.box([30, high - low, 6], [along, (high + low) / 2, face]));
    }
    return parts;
  }

  private async addHandle(group: Group, { doorSpan, doorOffset, travel }: SlidingSide) {
    const along = travel < 0 ? doorSpan[1] - HANDLE_INSET : doorSpan[0] + HANDLE_INSET;
    const at: Place = [along, HANDLE_HEIGHT, doorOffset];
    if (this.system.handle === 'bar') {
      group.add(this.box([25, 180, this.glass + 18], at));
      return;
    }
    group.add((await this.model('knob', at)) ?? this.disc(22, this.glass + 44, at));
  }

  /** Направляющая на полу держит низ створки у кромки неподвижного стекла */
  private async addGuide(group: Group, { fixedSpan, doorOffset, travel }: SlidingSide) {
    const along = travel < 0 ? fixedSpan[1] - 25 : fixedSpan[0] + 25;
    const part = await this.model('guide', [along, 0, doorOffset]);
    if (part) {
      group.add(part);
      return;
    }
    const wall = this.glass / 2 + 5;
    group.add(
      this.box([50, 4, wall * 2 + 6], [along, 2, doorOffset]),
      this.box([50, 26, 6], [along, 13, doorOffset - wall]),
      this.box([50, 26, 6], [along, 13, doorOffset + wall])
    );
  }

  /** Неподвижное стекло держат у стены две пластины. Одна сторона фасада всегда у неё */
  private addClamps(group: Group, { fixedSpan, length, ends }: SlidingSide) {
    const atEnd = fixedSpan[1] >= length - 1;
    if (ends[atEnd ? 1 : 0] !== 'wall') return;
    const height = this.plan.top - this.system.fixed.below;
    for (const share of CLAMP_SHARES) {
      group.add(this.box([45, 50, 24], [atEnd ? length - 22.5 : 22.5, height * share, 0]));
    }
  }
}

/** Боковые стёкла без створки держатся у задней стены такими же пластинами */
export function sideClamps({ layout, sides }: SlidingLayout, stage: Stage) {
  const group = new Group();
  const facades = new Set(sides.flatMap(({ door }) => [door, door - 1]));
  for (const [i, { start, end, heading, top }] of layout.panels.entries()) {
    if (facades.has(i)) continue;
    const back = start.z < end.z ? start : end;
    for (const share of CLAMP_SHARES) {
      const mesh = new Mesh(new BoxGeometry(0.045, 0.05, 0.024), stage.metal);
      mesh.position.copy(toScene({ x: back.x, z: back.z + 22.5 }, top * share));
      mesh.rotation.y = -MathUtils.degToRad(heading);
      group.add(mesh);
    }
  }
  return group;
}
