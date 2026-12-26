import {
  BoxGeometry,
  type BufferGeometry,
  EdgesGeometry,
  ExtrudeGeometry,
  LineSegments,
  MathUtils,
  Mesh,
  Shape,
  Vector3,
} from 'three';

import { type PlacedPanel, pointOnPanel } from '@/entities/assembly';

import type { GlassMaterials } from './glass-materials';
import { MM, toScene, yawOf } from './space';

/** Зазор между краем стекла и стыком, мм */
const EDGE_GAP = 4;
/** Стык гладких граней не рисуется линией */
const EDGE_ANGLE = 25;

/** Ширина полосы рифления, мм */
const RIB = 40;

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

/** Грани коробки: четыре торца, потом две стороны. У гнутого стекла торцы это верх и низ */
const BOX_FACES = [0, 0, 0, 0, 1, 1];
const ARC_FACES = [0, 1];

/** Стекло в координатах сцены: стороны, торцы и тонкая линия по кромке */
export function createGlass(panel: PlacedPanel, thickness: number, materials: GlassMaterials) {
  const build = panel.arc ? arcGeometry : straightGeometry;
  const geometry: BufferGeometry = build(panel, thickness, panel.top - panel.bottom);
  scaleToRibs(geometry, panel);
  // Начало координат в середине стекла: по нему сцена решает, какое стекло дальше
  geometry.computeBoundingBox();
  const center = geometry.boundingBox!.getCenter(new Vector3());
  geometry.translate(-center.x, -center.y, -center.z);

  const faces = panel.arc ? ARC_FACES : BOX_FACES;
  const [base, ...layers] = materials.sides.map(
    (side) =>
      new Mesh(
        geometry,
        faces.map((face) => (face ? side : materials.edge))
      )
  );
  // Торец рисуется один раз, вместе с первым слоем
  for (const layer of layers) {
    layer.material = layer.material.map((item) =>
      item === materials.edge ? materials.none : item
    );
  }
  base.add(...layers, new LineSegments(new EdgesGeometry(geometry, EDGE_ANGLE), materials.line));
  base.position.copy(center);
  return base;
}
