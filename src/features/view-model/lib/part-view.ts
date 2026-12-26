import { Box3, MathUtils, type Mesh, type Object3D, Vector3 } from 'three';

import type { PartModel } from '@/entities/catalog';
import {
  createPanes,
  disposeGeometry,
  extrudeProfile,
  getStage,
  loadPartScene,
  paintMetal,
  type Stage,
} from '@/entities/part-scene';
import { loadProfile } from '@/shared/api';
import { prefersReducedMotion } from '@/shared/lib/motion';

export type Direction = readonly [number, number, number];

export const DEFAULT_LENGTH = 300;
const SWING_MS = 1100;
/** Угол обзора: обычный и почти без перспективы, для видов по осям */
const FOV = 28;
const FLAT_FOV = 5;
/** У длинной детали в кадр попадает только верхний конец, м */
const PROFILE_VISIBLE = 0.1;

/** Деталь на сцене: одна карточка, одна PartView */
export class PartView {
  readonly spec: PartModel;
  readonly stage: Stage;
  length = DEFAULT_LENGTH;
  angle = 0;
  glassVisible = false;
  private root!: Object3D;
  private panes: Mesh[] = [];
  private animation = 0;
  private closed = false;
  private readonly host: HTMLElement;
  private readonly resizeObserver = new ResizeObserver(() => this.resize());

  private constructor(host: HTMLElement, spec: PartModel) {
    this.host = host;
    this.spec = spec;
    this.stage = getStage();
  }

  /** Возвращает null, если карточку закрыли, пока модель грузилась */
  static async open(host: HTMLElement, spec: PartModel) {
    const view = new PartView(host, spec);
    if (spec.profile) await view.setLength(DEFAULT_LENGTH);
    else {
      view.root = await loadPartScene(spec, view.stage);
      view.panes = createPanes(spec, view.stage);
    }
    if (!host.isConnected) {
      view.dispose();
      return null;
    }
    if (!spec.profile) view.placeModel();
    host.append(view.stage.renderer.domElement);
    view.resize();
    view.resizeObserver.observe(host);
    view.home();
    return view;
  }

  private placeModel() {
    const { scene } = this.stage;
    const door = this.spec.swing ? this.root.getObjectByName('door') : undefined;
    this.showGlass(false);
    scene.add(this.root);
    for (const [i, pane] of this.panes.entries()) (i === 0 && door ? door : scene).add(pane);
    this.turn(0);
  }

  setFinish(finish: string) {
    paintMetal(this.stage, finish);
  }

  showGlass(visible: boolean) {
    this.glassVisible = visible;
    for (const pane of this.panes) pane.visible = visible;
    this.stage.draw();
  }

  async setLength(length: number) {
    this.length = length;
    const { parts } = await loadProfile(this.spec.file);
    if (this.closed || length !== this.length) return;
    this.removeObjects();
    this.root = extrudeProfile(parts, length, this.stage);
    this.panes = createPanes(this.spec, this.stage, length);
    this.showGlass(this.glassVisible);
    this.stage.scene.add(this.root, ...this.panes);
  }

  setAngle(angle: number) {
    this.stopSwing();
    this.turn(angle);
  }

  /** Плавно поворачивает дверь петли */
  swingTo(target: number, onStep: (angle: number) => void) {
    this.stopSwing();
    const from = this.angle;
    const start = performance.now();
    const duration = prefersReducedMotion() ? 1 : SWING_MS;
    const step = (time: number) => {
      const progress = MathUtils.clamp((time - start) / duration, 0, 1);
      this.turn(from + (target - from) * MathUtils.smoothstep(progress, 0, 1));
      onStep(this.angle);
      this.animation = progress < 1 ? requestAnimationFrame(step) : 0;
    };
    this.animation = requestAnimationFrame(step);
  }

  stopSwing() {
    cancelAnimationFrame(this.animation);
    this.animation = 0;
  }

  /** Узел door вращается вокруг своей оси Y */
  turn(angle: number) {
    this.angle = angle;
    const door = this.root.getObjectByName('door');
    if (door) door.rotation.y = MathUtils.degToRad(angle);
    this.stage.draw();
  }

  home() {
    this.look(this.spec.photo);
  }

  /** Ставит камеру так, чтобы деталь занимала кадр. Стекло в расчёт не входит */
  look(direction: Direction, flat = false) {
    const { camera, orbit } = this.stage;
    camera.fov = flat ? FLAT_FOV : FOV;
    const box = this.visibleBox(direction);
    const center = box.getCenter(new Vector3());
    const radius = box.getSize(new Vector3()).length() / 2;
    const zoom = this.spec.zoom && camera.aspect > 1.2 ? this.spec.zoom : 1;
    const distance =
      (radius * 1.12) /
      Math.sin(MathUtils.degToRad(camera.fov / 2)) /
      Math.min(1, camera.aspect) /
      zoom;

    camera.position
      .copy(center)
      .add(new Vector3(...direction).normalize().multiplyScalar(distance));
    camera.near = distance / 100;
    camera.far = distance * 20;
    camera.updateProjectionMatrix();
    orbit.minDistance = radius * 0.5;
    orbit.maxDistance = Math.max(distance * 4, 8);
    orbit.target.copy(center);
    orbit.update();
    this.stage.draw();
  }

  private visibleBox([, y]: Direction) {
    const box = new Box3();
    const part = new Box3();
    this.root.updateWorldMatrix(true, true);
    this.root.traverse((node) => {
      const mesh = node as Mesh;
      if (mesh.isMesh && !this.panes.includes(mesh)) box.union(part.setFromObject(mesh));
    });
    // У длинной детали смотрим на верхний срез, а вдоль оси нужен только ближний торец
    if (this.spec.profile) {
      if (y === -1) box.max.y = box.min.y + 0.001;
      else box.min.y = Math.max(box.min.y, y === 1 ? -0.001 : -PROFILE_VISIBLE);
    }
    return box;
  }

  resize() {
    const { clientWidth, clientHeight } = this.host;
    if (!clientWidth || !clientHeight) return;
    const { renderer, camera, draw } = this.stage;
    renderer.setSize(clientWidth, clientHeight);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    draw();
  }

  /** Модели из GLB остаются в памяти, вытянутые профили и стёкла строятся заново */
  private removeObjects() {
    for (const pane of this.panes) {
      pane.removeFromParent();
      disposeGeometry(pane);
    }
    this.panes = [];
    const root = this.root as Object3D | undefined;
    root?.removeFromParent();
    if (root && this.spec.profile) disposeGeometry(root);
  }

  dispose() {
    if (this.closed) return;
    this.closed = true;
    this.stopSwing();
    this.resizeObserver.disconnect();
    this.removeObjects();
  }

  close() {
    if (this.closed) return;
    this.dispose();
    this.stage.renderer.domElement.remove();
  }
}
