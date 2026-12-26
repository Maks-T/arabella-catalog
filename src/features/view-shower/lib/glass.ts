import {
  BoxGeometry,
  type BufferGeometry,
  EdgesGeometry,
  ExtrudeGeometry,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  Shape,
} from 'three';

import { type PlacedPanel, pointOnPanel } from '@/entities/assembly';
import type { Stage } from '@/entities/part-scene';

import { MM, toScene, yawOf } from './space';

/** Зазор между краем стекла и стыком, мм */
const EDGE_GAP = 4;
/** Стык гладких граней не рисуется линией */
const EDGE_ANGLE = 25;

/** Ширина полосы рифления, мм */
const RIB = 24;

const edgeMaterial = new LineBasicMaterial({ color: '#3f8f95', transparent: true, opacity: 0.75 });

/** Сектор кольца на плане, вытянутый вверх */
function arcGeometry(panel: PlacedPanel, thickness: number, height: number) {
  const { start, heading, width, arc = 0 } = panel;
  const center = pointOnPanel({ ...panel, start, heading: heading - 90, arc: undefined }, width);
  const from = MathUtils.degToRad(heading + 90);
  const gap = EDGE_GAP / width;
  const to = from - MathUtils.degToRad(arc);
  const { x, z } = center.point;
  const shape = new Shape()
    .absarc(x, z, width + thickness / 2, from - gap, to + gap, true)
    .absarc(x, z, width - thickness / 2, to + gap, from - gap, false);
  return new ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 40 })
    .rotateX(Math.PI / 2)
    .translate(0, panel.top, 0)
    .scale(MM, MM, MM);
}

function straightGeometry(panel: PlacedPanel, thickness: number, height: number) {
  const { point } = pointOnPanel(panel, panel.width / 2);
  const middle = toScene(point, (panel.top + panel.bottom) / 2);
  return new BoxGeometry((panel.width - EDGE_GAP * 2) * MM, height * MM, thickness * MM)
    .rotateY(yawOf(panel.heading))
    .translate(middle.x, middle.y, middle.z);
}

/** Развёртка в полосах рифления: у прямого стекла она от 0 до 1, у гнутого в миллиметрах */
function scaleToRibs(geometry: BufferGeometry, { arc, width }: PlacedPanel) {
  const uv = geometry.getAttribute('uv');
  const scale = (arc ? 1 : width) / RIB;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * scale);
}

/** Стекло с обводкой по кромке, в координатах сцены */
export function createGlass(panel: PlacedPanel, thickness: number, stage: Stage) {
  const height = panel.top - panel.bottom;
  const build = panel.arc ? arcGeometry : straightGeometry;
  const geometry: BufferGeometry = build(panel, thickness, height);
  scaleToRibs(geometry, panel);
  const mesh = new Mesh(geometry, stage.glass);
  mesh.add(new LineSegments(new EdgesGeometry(geometry, EDGE_ANGLE), edgeMaterial));
  return mesh;
}
